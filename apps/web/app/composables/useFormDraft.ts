import type { Ref } from 'vue';
import type { Form } from '~/composables/useForm';
import { formDraftKey, mergeDraft, readFormDraft, removeFormDraft, writeFormDraft } from '~/utils/form-draft';
import { readPhotoDraft, removePhotoDraft, writePhotoDraft } from '~/utils/photo-draft';

type Values = Record<string, unknown>;
type AuthStore = ReturnType<typeof useAuthStore>;

/** The photos picked in the form and how many of them the API takes. */
export interface DraftPhotos {
  files: Ref<File[]>;
  max: number;
}

export interface FormDraftOptions<T extends Values> {
  /** Whether this person keeps a draft; the team picks a customer each time, so only customers do. */
  enabled: () => boolean;
  /** Fixes restored values that may have gone stale, such as visit days already past. */
  sanitize: (values: T) => T;
  /** Photos kept with the draft, in IndexedDB. */
  photos?: DraftPhotos;
}

/** The draft of one form for the signed in person: restores, saves and drops it, photos included. */
class FormDraft<T extends Values> {
  readonly restored = ref(false);
  private readonly name: string;
  private readonly form: Form<T>;
  private readonly options: FormDraftOptions<T>;
  private readonly auth: AuthStore;
  private blank: T | null = null;
  /** Photo writes and removals run one after the other, so an older write never lands after a removal. */
  private photoQueue: Promise<void> = Promise.resolve();

  constructor(name: string, form: Form<T>, options: FormDraftOptions<T>, auth: AuthStore) {
    this.name = name;
    this.form = form;
    this.options = options;
    this.auth = auth;
  }

  async restore(): Promise<void> {
    if (!this.active()) return;
    this.blank = JSON.parse(JSON.stringify(this.form.values)) as T;
    const draft = this.options.sanitize(mergeDraft(this.blank, readFormDraft(this.key())));
    this.restored.value = JSON.stringify(draft) !== JSON.stringify(this.blank);
    if (this.restored.value) this.form.reset(draft);
    if (await this.restorePhotos()) this.restored.value = true;
  }

  save(values: T): void {
    if (this.active()) writeFormDraft(this.key(), values);
  }

  savePhotos(files: readonly File[], max: number): void {
    if (!this.active()) return;
    const key = this.key();
    this.enqueue(() => writePhotoDraft(key, files, max));
  }

  clear(): void {
    this.restored.value = false;
    if (!this.active()) return;
    const key = this.key();
    removeFormDraft(key);
    this.enqueue(() => removePhotoDraft(key));
  }

  /** Starts the form over: the blank values, no photos and no draft on this device. */
  discard(): void {
    if (this.blank) this.form.reset(this.blank);
    if (this.options.photos) this.options.photos.files.value = [];
    this.clear();
  }

  private async restorePhotos(): Promise<boolean> {
    const photos = this.options.photos;
    if (!photos) return false;
    const files = await readPhotoDraft(this.key(), photos.max);
    if (files.length > 0) photos.files.value = files;
    return files.length > 0;
  }

  private enqueue(operation: () => Promise<void>): void {
    this.photoQueue = this.photoQueue.then(operation);
  }

  private active(): boolean {
    return this.auth.signedIn && this.options.enabled();
  }

  private key(): string {
    return formDraftKey(this.name, this.auth.user!.id);
  }
}

/**
 * Keeps a half filled customer form on this device (booking and quote wizards), so a reload loses nothing:
 * the values in localStorage and the chosen photos in IndexedDB. The draft comes back when the page opens and
 * is dropped once the form is sent or the person discards it.
 */
export function useFormDraft<T extends Values>(name: string, form: Form<T>, options: FormDraftOptions<T>) {
  const draft = new FormDraft(name, form, options, useAuthStore());
  onMounted(() => draft.restore());
  watch(form.values, (values) => draft.save(values as T), { deep: true });
  const photos = options.photos;
  if (photos) watch(photos.files, (files) => draft.savePhotos(files, photos.max));
  return { restored: draft.restored, clear: () => draft.clear(), discard: () => draft.discard() };
}
