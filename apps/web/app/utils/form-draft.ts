type Values = Record<string, unknown>;

/** Draft of a customer form kept on this device, one per form and signed in person. */
export function formDraftKey(form: string, userId: number): string {
  return `rc:rascunho:${form}:${userId}`;
}

export function readFormDraft(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function writeFormDraft(key: string, values: Values): void {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Private windows and full storage only lose the draft; the form keeps working.
  }
}

export function removeFormDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to clean when storage is blocked.
  }
}

function isRecord(value: unknown): value is Values {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sameKind(blank: unknown, stored: unknown): boolean {
  if (Array.isArray(blank)) return Array.isArray(stored);
  return typeof blank === typeof stored && isRecord(blank) === isRecord(stored);
}

function mergeField(blank: unknown, stored: unknown): unknown {
  if (!sameKind(blank, stored)) return blank;
  return isRecord(blank) ? mergeDraft(blank, stored) : stored;
}

/**
 * The stored draft laid over the blank values: only fields the form has, of the same kind, so an old or
 * tampered draft can never put an unexpected value in the form.
 */
export function mergeDraft<T extends Values>(blank: T, stored: unknown): T {
  if (!isRecord(stored)) return blank;
  const entries = Object.entries(blank).map(([field, value]) => [field, mergeField(value, stored[field])]);
  return Object.fromEntries(entries) as T;
}
