/* Identifiants Myfxbook, chiffrés sur l'appareil. Ils ne vont jamais dans le fichier .json, partagé par le binôme. */

export interface MfxCredentials {
  email: string;
  password: string;
  session?: string;
}

const DB = "track-record-myfxbook";
const STORE = "vault";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Clé AES propre à cet appareil, non exportable. */
async function deviceKey(): Promise<CryptoKey> {
  const existing = await run<CryptoKey | undefined>("readonly", (s) => s.get("key"));
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await run("readwrite", (s) => s.put(key, "key"));
  return key;
}

export async function saveCredentials(owner: string, c: MfxCredentials) {
  const key = await deviceKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(c)));
  await run("readwrite", (s) => s.put({ iv, box }, `user:${owner}`));
}

export async function loadCredentials(owner: string): Promise<MfxCredentials | null> {
  try {
    const saved = await run<{ iv: Uint8Array<ArrayBuffer>; box: ArrayBuffer } | undefined>("readonly", (s) => s.get(`user:${owner}`));
    if (!saved) return null;
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: saved.iv }, await deviceKey(), saved.box);
    return JSON.parse(new TextDecoder().decode(plain)) as MfxCredentials;
  } catch {
    return null;
  }
}

export async function deleteCredentials(owner: string) {
  await run("readwrite", (s) => s.delete(`user:${owner}`));
}
