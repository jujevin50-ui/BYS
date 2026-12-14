/**
 * Squelette pour une future migration vers Supabase.
 * Aucune dépendance n'est installée : décommente et installe
 * `@supabase/supabase-js` le jour J.
 *
 * Schéma SQL suggéré :
 *
 *   create table track_records (
 *     id uuid primary key default gen_random_uuid(),
 *     name text not null,
 *     currency text not null default 'USD',
 *     traders jsonb not null,          -- prénom, compte, règles de chaque trader
 *     pairs text[] not null,
 *     created_at timestamptz default now(), updated_at timestamptz default now()
 *   );
 *   create table trades (
 *     id uuid primary key, track_record_id uuid references track_records on delete cascade,
 *     date timestamptz not null, trader_id text not null, pair text not null,
 *     direction text not null, setup text, session text,
 *     entry numeric, stop_loss numeric, take_profit numeric, r numeric, pnl numeric,
 *     notes text, screenshot_path text, rating int, tags text[],
 *     created_at timestamptz, updated_at timestamptz
 *   );
 *   create table strategies ( ... mêmes champs que le type Strategy ... );
 *   create table reviews ( ... mêmes champs que le type Review ... );
 *   create table open_positions ( ... mêmes champs que le type OpenPosition ... );
 *   create table analyses ( ... mêmes champs que le type Analysis, feedback en jsonb ... );
 *
 * Les captures d'écran iraient dans Supabase Storage (bucket `screenshots`)
 * plutôt qu'en base64 dans la ligne.
 */

import type { TrackRecord } from "@/lib/types";
import type { SaveResult, TrackRecordRepository } from "./repository";

export class SupabaseRepository implements TrackRecordRepository {
  readonly kind = "supabase" as const;
  readonly canAutoSave = true;

  constructor(
    private trackRecordId: string,
    readonly label = "Supabase",
  ) {}

  async load(): Promise<TrackRecord> {
    // const { data: tr } = await supabase.from("track_records").select("*").eq("id", this.trackRecordId).single();
    // const { data: trades } = await supabase.from("trades").select("*").eq("track_record_id", this.trackRecordId);
    // const { data: reviews } = await supabase.from("reviews").select("*").eq("track_record_id", this.trackRecordId);
    // return mapRowsToTrackRecord(tr, trades, reviews);
    throw new Error(`SupabaseRepository non implémenté (id ${this.trackRecordId}).`);
  }

  async save(_data: TrackRecord): Promise<SaveResult> {
    // Idéalement : upsert par entité modifiée plutôt que réécriture complète.
    // await supabase.from("trades").upsert(_data.trades.map(mapTradeToRow));
    return { status: "error", message: "SupabaseRepository non implémenté." };
  }
}
