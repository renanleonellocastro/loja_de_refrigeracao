import type { Form } from '~/composables/useForm';
import { formDraftKey, mergeDraft, readFormDraft, removeFormDraft, writeFormDraft } from '~/utils/form-draft';

type Values = Record<string, unknown>;
type AuthStore = ReturnType<typeof useAuthStore>;

export interface FormDraftOptions<T extends Values> {
  /** Whether this person keeps a draft; the team picks a customer each time, so only customers do. */
  enabled: () => boolean;
  /** Fixes restored values that may have gone stale, such as visit days already past. */
  sanitize: (values: T) => T;
}

/** The draft of one form for the signed in person: restores, saves and drops it. */
class FormDraft<T extends Values> {
  readonly restored = ref(false);
  private readonly name: string;
  private readonly form: Form<T>;
  private readonly options: FormDraftOptions<T>;
  private readonly auth: AuthStore;

  constructor(name: string, form: Form<T>, options: FormDraftOptions<T>, auth: AuthStore) {
    this.name = name;
    this.form = form;
    this.options = options;
    this.auth = auth;
  }

  restore(): void {
    if (!this.active()) return;
    const blank = JSON.parse(JSON.stringify(this.form.values)) as T;
    const draft = this.options.sanitize(mergeDraft(blank, readFormDraft(this.key())));
    this.restored.value = JSON.stringify(draft) !== JSON.stringify(blank);
    if (this.restored.value) this.form.reset(draft);
  }

  save(values: T): void {
    if (this.active()) writeFormDraft(this.key(), values);
  }

  clear(): void {
    this.restored.value = false;
    if (this.active()) removeFormDraft(this.key());
  }

  private active(): boolean {
    return this.auth.signedIn && this.options.enabled();
  }

  private key(): string {
    return formDraftKey(this.name, this.auth.user!.id);
  }
}

/**
 * Keeps a half filled customer form on this device (booking and quote wizards), so a reload loses nothing.
 * The draft comes back when the page opens and is dropped once the form is sent. Photos are files and cannot
 * be kept, so the person picks them again.
 */
export function useFormDraft<T extends Values>(name: string, form: Form<T>, options: FormDraftOptions<T>) {
  const draft = new FormDraft(name, form, options, useAuthStore());
  onMounted(() => draft.restore());
  watch(form.values, (values) => draft.save(values as T), { deep: true });
  return { restored: draft.restored, clear: () => draft.clear() };
}
