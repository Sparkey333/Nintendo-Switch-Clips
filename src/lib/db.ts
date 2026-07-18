// IndexedDB persistence for the clip library. Blobs and metadata live locally
// so the library survives reloads without any server.

import type { MediaKind } from "./switchAlbum.ts";

export interface ClipRecord {
  id: string;
  name: string;
  kind: MediaKind;
  gameHash: string | null;
  capturedAt: number | null;
  importedAt: number;
  size: number;
  mimeType: string;
  generation: "switch-1" | "switch-2" | "unknown";
  backedUpFileId: string | null;
  blob: Blob;
}

export type ClipMeta = Omit<ClipRecord, "blob">;

const DB_NAME = "switchclipse";
const STORE = "clips";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        t.oncomplete = () => db.close();
      }),
  );
}

export function putClip(record: ClipRecord): Promise<IDBValidKey> {
  return tx("readwrite", (s) => s.put(record));
}

export function deleteClip(id: string): Promise<undefined> {
  return tx("readwrite", (s) => s.delete(id));
}

export function getClip(id: string): Promise<ClipRecord | undefined> {
  return tx("readonly", (s) => s.get(id));
}

export async function listClips(): Promise<ClipRecord[]> {
  const all = await tx<ClipRecord[]>("readonly", (s) => s.getAll());
  return all.sort(
    (a, b) => (b.capturedAt ?? b.importedAt) - (a.capturedAt ?? a.importedAt),
  );
}

export function markBackedUp(id: string, driveFileId: string): Promise<void> {
  return getClip(id).then((rec) => {
    if (!rec) return;
    rec.backedUpFileId = driveFileId;
    return putClip(rec).then(() => undefined);
  });
}
