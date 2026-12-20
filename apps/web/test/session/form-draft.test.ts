import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { useForm } from '~/composables/useForm';
import { useFormDraft } from '~/composables/useFormDraft';
import { useAuthStore } from '~/stores/auth';
import { formDraftKey, mergeDraft, readFormDraft, removeFormDraft, writeFormDraft } from '~/utils/form-draft';
import { session } from '../support/api';

const KEY = formDraftKey('teste', 4);

/** A form with a draft, like the booking wizard, exposing what the test needs to drive it. */
function draftedForm(enabled = true) {
  const exposed: {
    form?: ReturnType<typeof useForm<{ name: string }>>;
    draft?: ReturnType<typeof useFormDraft>;
  } = {};
  const component = defineComponent({
    setup() {
      exposed.form = useForm({ name: '' });
      exposed.draft = useFormDraft('teste', exposed.form, {
        enabled: () => enabled,
        sanitize: (values) => values,
      });
      return () => h('p', exposed.form!.values.name);
    },
  });
  return { component, exposed };
}

beforeEach(() => localStorage.clear());

afterEach(() => {
  useAuthStore().clear();
  vi.restoreAllMocks();
});

describe('form draft storage', () => {
  it('keeps only fields of the form with the same kind of value', () => {
    const blank = { name: '', count: 0, tags: [] as string[], address: { cep: '' } };
    expect(mergeDraft(blank, null)).toBe(blank);
    expect(
      mergeDraft(blank, { name: 'Ana', count: '2', tags: ['a'], address: { cep: '13800061' }, extra: 1 }),
    ).toEqual({
      name: 'Ana',
      count: 0,
      tags: ['a'],
      address: { cep: '13800061' },
    });
    expect(mergeDraft(blank, { tags: 'a', address: [] })).toEqual(blank);
  });

  it('reads, writes and removes drafts and survives blocked or broken storage', () => {
    writeFormDraft(KEY, { name: 'Ana' });
    expect(readFormDraft(KEY)).toEqual({ name: 'Ana' });
    removeFormDraft(KEY);
    expect(readFormDraft(KEY)).toBeNull();
    localStorage.setItem(KEY, '{broken');
    expect(readFormDraft(KEY)).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => writeFormDraft(KEY, { name: 'Ana' })).not.toThrow();
    expect(() => removeFormDraft(KEY)).not.toThrow();
  });
});

describe('useFormDraft', () => {
  it('restores the draft of the signed in person, saves each change and drops it when cleared', async () => {
    useAuthStore().apply(session());
    writeFormDraft(KEY, { name: 'Ana' });
    const { component, exposed } = draftedForm();
    const wrapper = await mountSuspended(component);
    expect(wrapper.text()).toBe('Ana');
    expect(exposed.draft!.restored.value).toBe(true);
    exposed.form!.values.name = 'Ana Lúcia';
    await flushPromises();
    expect(readFormDraft(KEY)).toEqual({ name: 'Ana Lúcia' });
    exposed.draft!.clear();
    expect(readFormDraft(KEY)).toBeNull();
    expect(exposed.draft!.restored.value).toBe(false);
    exposed.form!.values.name = 'Bia';
    exposed.draft!.discard();
    await flushPromises();
    expect(wrapper.text()).toBe('');
  });

  it('does not keep drafts when disabled or signed out', async () => {
    useAuthStore().apply(session());
    writeFormDraft(KEY, { name: 'Ana' });
    const disabled = draftedForm(false);
    await mountSuspended(disabled.component);
    expect(disabled.exposed.form!.values.name).toBe('');
    disabled.exposed.form!.values.name = 'Bruno';
    await flushPromises();
    disabled.exposed.draft!.clear();
    expect(readFormDraft(KEY)).toEqual({ name: 'Ana' });
    useAuthStore().clear();
    const signedOut = draftedForm();
    await mountSuspended(signedOut.component);
    expect(signedOut.exposed.draft!.restored.value).toBe(false);
  });

  it('says nothing was restored when the stored draft equals the blank form', async () => {
    useAuthStore().apply(session());
    writeFormDraft(KEY, { name: '' });
    const { component, exposed } = draftedForm();
    await mountSuspended(component);
    expect(exposed.draft!.restored.value).toBe(false);
  });
});
