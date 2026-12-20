import 'fake-indexeddb/auto';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { useForm } from '~/composables/useForm';
import { useFormDraft } from '~/composables/useFormDraft';
import { useAuthStore } from '~/stores/auth';
import { formDraftKey, readFormDraft, writeFormDraft } from '~/utils/form-draft';
import {
  MAX_DRAFT_PHOTO_BYTES,
  readPhotoDraft,
  removePhotoDraft,
  writePhotoDraft,
} from '~/utils/photo-draft';
import { session } from '../support/api';

const KEY = formDraftKey('fotos', 4);

const photo = (name: string, size = 3) => new File([new Uint8Array(size)], name, { type: 'image/jpeg' });

/** Lets the queued IndexedDB work of the draft finish. */
async function settleStorage(): Promise<void> {
  for (let round = 0; round < 5; round++) {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** A form with photos and a draft, like the booking wizard, exposing what the test needs to drive it. */
function draftedForm(enabled = true) {
  const files = ref<File[]>([]);
  const exposed: {
    form?: ReturnType<typeof useForm<{ name: string }>>;
    draft?: ReturnType<typeof useFormDraft>;
  } = {};
  const component = defineComponent({
    setup() {
      exposed.form = useForm({ name: '' });
      exposed.draft = useFormDraft('fotos', exposed.form, {
        enabled: () => enabled,
        sanitize: (values) => values,
        photos: { files, max: 2 },
      });
      return () => h('p', exposed.form!.values.name);
    },
  });
  return { component, exposed, files };
}

afterEach(async () => {
  await removePhotoDraft(KEY);
  localStorage.clear();
  useAuthStore().clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('photo draft storage', () => {
  it('keeps the photos within the count and size limits and gives them back as files', async () => {
    const big = photo('grande.jpg', MAX_DRAFT_PHOTO_BYTES + 1);
    await writePhotoDraft(KEY, [photo('a.jpg'), big, photo('b.jpg'), photo('c.jpg')], 2);
    const files = await readPhotoDraft(KEY, 5);
    expect(files.map((file) => [file.name, file.type, file.size])).toEqual([
      ['a.jpg', 'image/jpeg', 3],
      ['b.jpg', 'image/jpeg', 3],
    ]);
    expect(await readPhotoDraft(KEY, 1)).toHaveLength(1);
    await writePhotoDraft(KEY, [], 2);
    expect(await readPhotoDraft(KEY, 2)).toEqual([]);
  });

  it('ignores malformed stored values', async () => {
    const request = indexedDB.open('rc-rascunhos', 1);
    await new Promise((resolve) => (request.onsuccess = resolve));
    const transaction = request.result.transaction('fotos', 'readwrite');
    transaction.objectStore('fotos').put([{ name: 'a.jpg' }, null], KEY);
    transaction.objectStore('fotos').put('texto', `${KEY}:2`);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    request.result.close();
    expect(await readPhotoDraft(KEY, 2)).toEqual([]);
    expect(await readPhotoDraft(`${KEY}:2`, 2)).toEqual([]);
  });

  it('survives storage that is missing or refuses to open', async () => {
    const failing = {
      open: () => ({
        set onerror(handler: () => void) {
          setTimeout(handler, 0);
        },
      }),
    };
    vi.stubGlobal('indexedDB', failing);
    await expect(writePhotoDraft(KEY, [photo('a.jpg')], 2)).resolves.toBeUndefined();
    expect(await readPhotoDraft(KEY, 2)).toEqual([]);
    vi.stubGlobal('indexedDB', undefined);
    await expect(removePhotoDraft(KEY)).resolves.toBeUndefined();
  });

  it('survives a request the store refuses', async () => {
    await writePhotoDraft(KEY, [photo('a.jpg')], 2);
    // Adding over a key already stored fails inside the transaction, like a quota error would.
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      return this.add(value, key);
    });
    await expect(writePhotoDraft(KEY, [photo('b.jpg')], 2)).resolves.toBeUndefined();
    vi.restoreAllMocks();
    expect((await readPhotoDraft(KEY, 2)).map((file) => file.name)).toEqual(['a.jpg']);
  });
});

describe('useFormDraft with photos', () => {
  it('restores the photos, saves each change and drops them on clear', async () => {
    useAuthStore().apply(session());
    await writePhotoDraft(KEY, [photo('etiqueta.jpg')], 2);
    const { component, exposed, files } = draftedForm();
    await mountSuspended(component);
    await settleStorage();
    expect(files.value.map((file) => file.name)).toEqual(['etiqueta.jpg']);
    expect(exposed.draft!.restored.value).toBe(true);
    files.value = [...files.value, photo('defeito.jpg')];
    await settleStorage();
    expect((await readPhotoDraft(KEY, 2)).map((file) => file.name)).toEqual(['etiqueta.jpg', 'defeito.jpg']);
    exposed.draft!.clear();
    await settleStorage();
    expect(await readPhotoDraft(KEY, 2)).toEqual([]);
  });

  it('discards the values and the photos, starting the form over', async () => {
    useAuthStore().apply(session());
    writeFormDraft(KEY, { name: 'Ana' });
    const { component, exposed, files } = draftedForm();
    const wrapper = await mountSuspended(component);
    await settleStorage();
    expect(exposed.draft!.restored.value).toBe(true);
    files.value = [photo('a.jpg')];
    exposed.draft!.discard();
    await settleStorage();
    expect(wrapper.text()).toBe('');
    expect(files.value).toEqual([]);
    expect(exposed.draft!.restored.value).toBe(false);
    expect(await readPhotoDraft(KEY, 2)).toEqual([]);
  });

  it('keeps no photos when disabled', async () => {
    useAuthStore().apply(session());
    await writePhotoDraft(KEY, [photo('a.jpg')], 2);
    writeFormDraft(KEY, { name: 'Ana' });
    const { component, exposed, files } = draftedForm(false);
    await mountSuspended(component);
    await settleStorage();
    expect(files.value).toEqual([]);
    files.value = [photo('b.jpg')];
    exposed.draft!.discard();
    await settleStorage();
    expect((await readPhotoDraft(KEY, 2)).map((file) => file.name)).toEqual(['a.jpg']);
    expect(readFormDraft(KEY)).toEqual({ name: 'Ana' });
  });
});
