import type { TrackRecord } from "@/lib/types";
import type { SaveResult, TrackRecordRepository } from "./repository";
import { parseTrackRecord, serialize } from "./schema";

/* ---------- Typages minimaux de la File System Access API ---------- */
type PickerType = { description: string; accept: Record<string, string[]> };
interface FSAWindow {
  showOpenFilePicker?: (o?: { types?: PickerType[]; multiple?: boolean }) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (o?: { suggestedName?: string; types?: PickerType[] }) => Promise<FileSystemFileHandle>;
}
interface PermissionHandle {
  queryPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
}

const JSON_TYPES: PickerType[] = [
  { description: "Track record JSON", accept: { "application/json": [".json"] } },
];

export function supportsFileSystemAccess() {
  return typeof window !== "undefined" && "showSaveFilePicker" in window;
}

function isAbort(e: unknown) {
  return e instanceof DOMException && e.name === "AbortError";
}

function slug(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "track-record"
  );
}

export function downloadJson(data: TrackRecord, fileName?: string) {
  const blob = new Blob([serialize(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName ?? `${slug(data.name)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Persistance dans un fichier .json local.
 * - Avec la File System Access API (Chrome, Edge, Arc…) : écriture directe → autosave.
 * - Sinon (Safari, Firefox) : téléchargement d'une copie à chaque enregistrement manuel.
 */
export class FileRepository implements TrackRecordRepository {
  readonly kind = "file" as const;

  private constructor(
    private handle: FileSystemFileHandle | null,
    private fileName: string,
    private initial?: TrackRecord,
  ) {}

  get label() {
    return this.fileName;
  }

  get canAutoSave() {
    return this.handle !== null;
  }

  async load(): Promise<TrackRecord> {
    if (this.initial) return this.initial;
    if (!this.handle) throw new Error("Aucun fichier associé.");
    const file = await this.handle.getFile();
    return parseTrackRecord(JSON.parse(await file.text()));
  }

  async save(data: TrackRecord): Promise<SaveResult> {
    if (!this.handle) {
      downloadJson(data, this.fileName);
      return { status: "downloaded" };
    }
    try {
      const h = this.handle as FileSystemFileHandle & PermissionHandle;
      if (h.queryPermission && (await h.queryPermission({ mode: "readwrite" })) !== "granted") {
        const p = await h.requestPermission?.({ mode: "readwrite" });
        if (p !== "granted") return { status: "error", message: "Permission d'écriture refusée." };
      }
      const writable = await this.handle.createWritable();
      await writable.write(serialize(data));
      await writable.close();
      return { status: "saved" };
    } catch (e) {
      if (isAbort(e)) return { status: "cancelled" };
      return { status: "error", message: e instanceof Error ? e.message : String(e) };
    }
  }

  /* ------------------------------ Fabriques ----------------------------- */

  /**
   * Rouvre le dernier fichier utilisé (handle mémorisé dans IndexedDB).
   * `silent` : au lancement de l'app, sans geste de l'utilisateur. On ne fait que vérifier
   * la permission (le navigateur interdit de la demander sans clic) : si elle est déjà accordée
   * (« Autoriser à chaque visite », ou app installée), le fichier s'ouvre directement.
   */
  static async reopenLast(opts?: { silent?: boolean }): Promise<FileRepository | null> {
    const handle = await getLastHandle();
    if (!handle) return null;
    const h = handle as FileSystemFileHandle & PermissionHandle;
    const perm = opts?.silent
      ? await h.queryPermission?.({ mode: "readwrite" })
      : await h.requestPermission?.({ mode: "readwrite" });
    if (perm && perm !== "granted") return null;
    const repo = new FileRepository(handle, handle.name);
    repo.initial = await repo.load();
    return repo;
  }

  /** Ouvre un .json existant. Retourne null si l'utilisateur annule. */
  static async open(): Promise<FileRepository | null> {
    const w = window as unknown as FSAWindow;
    if (w.showOpenFilePicker) {
      try {
        const [handle] = await w.showOpenFilePicker({ types: JSON_TYPES, multiple: false });
        const repo = new FileRepository(handle, handle.name);
        repo.initial = await repo.load();
        void rememberHandle(handle);
        return repo;
      } catch (e) {
        if (isAbort(e)) return null;
        throw e;
      }
    }
    // Secours : <input type="file">
    const file = await pickFileFallback();
    if (!file) return null;
    const data = parseTrackRecord(JSON.parse(await file.text()));
    return new FileRepository(null, file.name, data);
  }

  /** Crée un nouveau fichier sur le disque (ou prépare un téléchargement). */
  static async create(data: TrackRecord): Promise<FileRepository | null> {
    const w = window as unknown as FSAWindow;
    const suggestedName = `${slug(data.name)}.json`;
    if (w.showSaveFilePicker) {
      try {
        const handle = await w.showSaveFilePicker({ suggestedName, types: JSON_TYPES });
        const repo = new FileRepository(handle, handle.name, data);
        await repo.save(data);
        void rememberHandle(handle);
        return repo;
      } catch (e) {
        if (isAbort(e)) return null;
        throw e;
      }
    }
    return new FileRepository(null, suggestedName, data);
  }
}

function pickFileFallback(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

/** Données en mémoire (mode démo) : rien n'est écrit tant qu'on ne fait pas « Enregistrer sous ». */
export class MemoryRepository implements TrackRecordRepository {
  readonly kind = "memory" as const;
  readonly canAutoSave = false;
  constructor(
    private data: TrackRecord,
    readonly label = "Démo · non enregistré",
  ) {}
  async load() {
    return this.data;
  }
  async save(data: TrackRecord): Promise<SaveResult> {
    this.data = data;
    return { status: "cancelled" };
  }
}

/* ------------- Mémorisation du dernier fichier (IndexedDB) ------------- */

const DB = "track-record";
const STORE = "handles";

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function rememberHandle(handle: FileSystemFileHandle) {
  try {
    const db = await idb();
    db.transaction(STORE, "readwrite").objectStore(STORE).put(handle, "last");
  } catch {
    /* non bloquant */
  }
}

export async function getLastHandle(): Promise<FileSystemFileHandle | null> {
  if (typeof indexedDB === "undefined" || !supportsFileSystemAccess()) return null;
  try {
    const db = await idb();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).get("last");
      req.onsuccess = () => resolve((req.result as FileSystemFileHandle) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}
