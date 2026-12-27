import type { TimelineEntry } from "./types";

/** Retire les lignes sans texte et range par heure ; les lignes sans heure restent à la fin. */
export function cleanTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  return entries
    .map((e) => ({ time: e.time, text: e.text.trim() }))
    .filter((e) => e.text)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
}

/** Aperçu sur une ligne : « 08:30 Analyse · 10:15 Entrée EURUSD » */
export function timelineText(entries: TimelineEntry[] | undefined): string {
  return (entries ?? []).map((e) => [e.time, e.text].filter(Boolean).join(" ")).join(" · ");
}
