import type { TrackRecord } from "@/lib/types";

/**
 * Contrat de persistance.
 *
 * L'UI ne parle JAMAIS directement au fichier : elle passe par le store
 * (`store.tsx`) qui délègue à un `TrackRecordRepository`.
 * Pour migrer vers Supabase, il suffit d'implémenter cette interface
 * (voir `supabase-repository.ts`) et de la fournir au store.
 */
export interface TrackRecordRepository {
  readonly kind: "file" | "memory" | "supabase";
  /** Libellé affiché dans la titlebar (ex : « mon-track.json ») */
  readonly label: string;
  /** true si `save` écrit sans interaction utilisateur (autosave possible) */
  readonly canAutoSave: boolean;
  load(): Promise<TrackRecord>;
  save(data: TrackRecord): Promise<SaveResult>;
  /**
   * Source partagée : relit les données si elles ont changé depuis la dernière lecture ou écriture.
   * `null` = rien de nouveau, « empty » = la source est vide. `force` : relit dans tous les cas.
   */
  pull?(force?: boolean): Promise<TrackRecord | "empty" | null>;
}

export type SaveResult =
  | { status: "saved" }
  | { status: "downloaded" }
  | { status: "cancelled" }
  | { status: "error"; message: string };
