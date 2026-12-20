/**
 * Photos of a customer form draft, kept in IndexedDB on this device (localStorage cannot hold files). Every
 * call swallows storage failures (private windows, full or blocked storage): the person only loses the draft.
 */
const DATABASE_NAME = 'rc-rascunhos';
const DATABASE_VERSION = 1;
const PHOTO_STORE = 'fotos';

/** The upload limit of the API per photo (RNF-20); a bigger file would be refused anyway. */
export const MAX_DRAFT_PHOTO_BYTES = 8 * 1024 * 1024;

interface StoredPhoto {
  readonly name: string;
  readonly type: string;
  readonly lastModified: number;
  readonly bytes: ArrayBuffer;
}

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(PHOTO_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function onPhotoStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await openDraftDatabase();
  try {
    return await settled(run(database.transaction(PHOTO_STORE, mode).objectStore(PHOTO_STORE)));
  } finally {
    database.close();
  }
}

/** Bytes travel better than File objects through every browser's IndexedDB, Safari included. */
async function storedPhotoOf(file: File): Promise<StoredPhoto> {
  const bytes = await file.arrayBuffer();
  return { name: file.name, type: file.type, lastModified: file.lastModified, bytes };
}

function isStoredPhoto(value: unknown): value is StoredPhoto {
  const photo = value as Partial<StoredPhoto> | null;
  return (
    typeof photo?.name === 'string' && typeof photo.type === 'string' && photo.bytes instanceof ArrayBuffer
  );
}

function withinLimits<T>(photos: readonly T[], sizeOf: (photo: T) => number, max: number): T[] {
  return photos.filter((photo) => sizeOf(photo) <= MAX_DRAFT_PHOTO_BYTES).slice(0, max);
}

function fileOf(photo: StoredPhoto): File {
  return new File([photo.bytes], photo.name, { type: photo.type, lastModified: photo.lastModified });
}

export async function removePhotoDraft(key: string): Promise<void> {
  try {
    await onPhotoStore('readwrite', (store) => store.delete(key));
  } catch {
    // Nothing to clean when storage is blocked.
  }
}

/** Keeps up to `max` photos within the size limit; an empty list drops the stored ones. */
export async function writePhotoDraft(key: string, files: readonly File[], max: number): Promise<void> {
  if (files.length === 0) return removePhotoDraft(key);
  try {
    const photos = await Promise.all(withinLimits(files, (file) => file.size, max).map(storedPhotoOf));
    await onPhotoStore('readwrite', (store) => store.put(photos, key));
  } catch {
    // The form keeps working; only the photos of the draft are lost.
  }
}

/** The stored photos as files, ignoring anything malformed or past the limits. */
export async function readPhotoDraft(key: string, max: number): Promise<File[]> {
  try {
    const stored: unknown = await onPhotoStore('readonly', (store) => store.get(key));
    const photos = Array.isArray(stored) ? stored.filter(isStoredPhoto) : [];
    return withinLimits(photos, (photo) => photo.bytes.byteLength, max).map(fileOf);
  } catch {
    return [];
  }
}
