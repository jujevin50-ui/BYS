import type { Analysis, AnalysisFeedback, Confluence, Review, Strategy, TraderAccount, TrackRecord, Trader, TraderId } from "@/lib/types";

/**
 * Synchronisation à deux sur le même fichier.
 *
 * Chaque appareil garde ses données en mémoire et relit le fichier avant d'écrire : les deux versions
 * sont fusionnées élément par élément, la modification la plus récente l'emporte.
 * Un élément absent d'un côté n'est JAMAIS considéré comme supprimé, sauf si `deleted` le dit :
 * si le service de partage remplace le fichier par une version plus ancienne, rien n'est perdu.
 */

const COLLECTIONS = ["trades", "reviews", "strategies", "openPositions", "analyses"] as const;
type Collection = (typeof COLLECTIONS)[number];
type Item = { id: string; updatedAt: string };

const TOP_FIELDS = ["name", "currency", "pairs"] as const;
const TRADER_FIELDS = ["name", "account", "otherAccounts", "rules", "confluences", "strategyText", "strategyDocs"] as const;
const TRADERS: TraderId[] = ["a", "b"];

const items = (d: TrackRecord, c: Collection) => d[c] as Item[];
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const byId = (list: Item[]) => new Map(list.map((x) => [x.id, x]));
const tomb = (c: Collection, id: string) => `${c}:${id}`;
const fbKey = (analysisId: string, t: TraderId) => `feedback.${analysisId}.${t}`;
const traderKey = (t: TraderId, f: string) => `trader.${t}.${f}`;

/** Maintenant, mais toujours après `than` (les horloges des deux ordinateurs peuvent différer) */
function after(...than: (string | undefined)[]) {
  const last = Math.max(0, ...than.map((t) => (t ? Date.parse(t) || 0 : 0)));
  return new Date(Math.max(Date.now(), last + 1)).toISOString();
}

function setCollection(d: TrackRecord, c: Collection, list: Item[]): TrackRecord {
  if (c === "trades") list = [...list].sort((a, b) => (b as unknown as { date: string }).date.localeCompare((a as unknown as { date: string }).date));
  return { ...d, [c]: list };
}

/* ------------------------- Dater les modifications ------------------------- */

/** Même analyse, avis du binôme mis à part ? */
function sameExceptFeedback(a: Analysis, b: Analysis) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Analysis>;
  keys.delete("feedback");
  keys.delete("updatedAt");
  return [...keys].every((k) => same(a[k], b[k]));
}

/** Compare avant / après une action et date tout ce qui a changé (suppressions comprises). */
export function stampChanges(prev: TrackRecord, next: TrackRecord): TrackRecord {
  let out = next;
  const deleted = { ...prev.deleted };
  const stamps = { ...prev.stamps };

  for (const c of COLLECTIONS) {
    if (prev[c] === next[c]) continue;
    const before = byId(items(prev, c));
    const ids = new Set(items(next, c).map((x) => x.id));
    for (const x of before.values()) if (!ids.has(x.id)) deleted[tomb(c, x.id)] = after(x.updatedAt, deleted[tomb(c, x.id)]);

    const list = items(next, c).map((x) => {
      const old = before.get(x.id);
      if (old === x) return x;
      if (c === "analyses" && old) {
        const a = x as Analysis;
        const o = old as Analysis;
        for (const t of TRADERS) {
          const of = (l: AnalysisFeedback[]) => l.find((f) => f.traderId === t);
          if (!same(of(a.feedback), of(o.feedback))) stamps[fbKey(a.id, t)] = after(stamps[fbKey(a.id, t)], of(o.feedback)?.at);
        }
        // Un avis ne date pas la fiche : il ne doit pas masquer une modification de son auteur
        if (sameExceptFeedback(a, o)) return { ...a, updatedAt: o.updatedAt };
      }
      const floor = [old?.updatedAt, deleted[tomb(c, x.id)]];
      return floor.some((t) => t && t >= x.updatedAt) ? { ...x, updatedAt: after(...floor) } : x;
    });
    out = { ...out, [c]: list };
  }

  for (const f of TOP_FIELDS) if (!same(prev[f], next[f])) stamps[f] = after(stamps[f]);
  TRADERS.forEach((t, i) => {
    for (const f of TRADER_FIELDS) if (!same(prev.traders[i][f], next.traders[i][f])) stamps[traderKey(t, f)] = after(stamps[traderKey(t, f)]);
  });
  return { ...out, deleted, stamps };
}

/* ------------------------------ Annuler / rétablir ----------------------------- */

/** Rejoue sur `cur` la différence entre `from` et `to`, sans toucher à ce que le binôme a changé entre-temps. */
export function applyDiff(cur: TrackRecord, from: TrackRecord, to: TrackRecord): TrackRecord {
  let out = cur;
  for (const c of COLLECTIONS) {
    if (from[c] === to[c]) continue;
    const a = byId(items(from, c));
    const b = byId(items(to, c));
    const present = new Set(items(cur, c).map((x) => x.id));
    const list = items(cur, c).flatMap((x) => {
      if (a.get(x.id) === b.get(x.id)) return [x];
      const v = b.get(x.id);
      return v ? [v] : [];
    });
    const added = [...b.values()].filter((x) => !present.has(x.id) && a.get(x.id) !== x);
    out = setCollection(out, c, c === "strategies" ? [...list, ...added] : [...added, ...list]);
  }
  for (const f of TOP_FIELDS) if (from[f] !== to[f]) out = { ...out, [f]: to[f] };
  const traders = out.traders.map((t, i) => {
    const changed = TRADER_FIELDS.filter((f) => from.traders[i][f] !== to.traders[i][f]);
    return changed.length ? { ...t, ...Object.fromEntries(changed.map((f) => [f, to.traders[i][f]])) } : t;
  }) as TrackRecord["traders"];
  return { ...out, traders };
}

/* ----------------------------------- Fusion ----------------------------------- */

export interface MergeResult {
  data: TrackRecord;
  /** Le fichier contenait du nouveau */
  changedLocal: boolean;
  /** Le fichier n'a pas encore tout ce que contient `data` : il faut l'écrire */
  changedRemote: boolean;
}

/** Fusionne les données en mémoire et celles du fichier. Les éléments inchangés gardent leur référence. */
export function mergeRecords(local: TrackRecord, remote: TrackRecord): MergeResult {
  let changedLocal = false;
  let changedRemote = false;
  let data = local;

  const newest = (l: Record<string, string> = {}, r: Record<string, string> = {}) => {
    const out = { ...l };
    for (const [k, v] of Object.entries(r)) {
      if (!(k in l) || v > l[k]) {
        out[k] = v;
        changedLocal = true;
      }
    }
    for (const [k, v] of Object.entries(l)) if (!(k in r) || v > r[k]) changedRemote = true;
    return out;
  };
  const deleted = newest(local.deleted, remote.deleted);
  const stamps = newest(local.stamps, remote.stamps);

  /** Champ daté : 1 = garder le nôtre, -1 = prendre celui du fichier, 0 = identiques */
  const pick = (ls: string, rs: string, l: unknown, r: unknown): number => {
    if (same(l, r)) return 0;
    // À égalité, un ordre arbitraire mais identique des deux côtés, pour que les deux appareils tombent d'accord
    const mine = ls !== rs ? ls > rs : (JSON.stringify(l) ?? "") > (JSON.stringify(r) ?? "");
    if (mine) changedRemote = true;
    else changedLocal = true;
    return mine ? 1 : -1;
  };

  const mergeFeedback = (l: Analysis, r: Analysis, base: Analysis): Analysis => {
    const feedback: AnalysisFeedback[] = [];
    for (const t of TRADERS) {
      const lf = l.feedback.find((f) => f.traderId === t);
      const rf = r.feedback.find((f) => f.traderId === t);
      const k = fbKey(l.id, t);
      const keep = pick(local.stamps?.[k] ?? lf?.at ?? "", remote.stamps?.[k] ?? rf?.at ?? "", lf, rf) < 0 ? rf : lf;
      if (keep) feedback.push(keep);
    }
    const sort = (x: AnalysisFeedback[]) => [...x].sort((a, b) => a.traderId.localeCompare(b.traderId));
    return same(sort(base.feedback), feedback) ? base : { ...base, feedback };
  };

  for (const c of COLLECTIONS) {
    const theirs = byId(items(remote, c));
    const mine = byId(items(local, c));
    const alive = (x: Item) => !(deleted[tomb(c, x.id)] >= x.updatedAt);
    let touched = false;
    const list: Item[] = [];
    for (const l of mine.values()) {
      const r = theirs.get(l.id);
      let keep = l;
      if (!r) {
        if (alive(l)) changedRemote = true;
      } else {
        if (r.updatedAt > l.updatedAt) {
          keep = r;
          changedLocal = true;
        } else if (l.updatedAt > r.updatedAt) changedRemote = true;
        if (c === "analyses") keep = mergeFeedback(l as Analysis, r as Analysis, keep as Analysis);
      }
      if (!alive(keep)) {
        touched = changedLocal = true;
        if (r) changedRemote = true;
        continue;
      }
      if (keep !== l) touched = true;
      list.push(keep);
    }
    const added = [...theirs.values()].filter((r) => !mine.has(r.id)).filter((r) => {
      if (alive(r)) return true;
      changedRemote = true;
      return false;
    });
    if (added.length) touched = changedLocal = true;
    if (touched) data = setCollection(data, c, c === "strategies" ? [...list, ...added] : [...added, ...list]);
  }

  for (const f of TOP_FIELDS)
    if (pick(local.stamps?.[f] ?? "", remote.stamps?.[f] ?? "", local[f], remote[f]) < 0) data = { ...data, [f]: remote[f] };

  const traders = local.traders.map((l, i) => {
    const r = remote.traders[i];
    let out: Trader = l;
    for (const f of TRADER_FIELDS) {
      const k = traderKey(l.id, f);
      if (pick(local.stamps?.[k] ?? "", remote.stamps?.[k] ?? "", l[f], r[f]) < 0) out = { ...out, [f]: r[f] };
    }
    return out;
  }) as TrackRecord["traders"];
  if (traders.some((t, i) => t !== local.traders[i])) data = { ...data, traders };

  if (changedLocal) {
    const updatedAt = remote.updatedAt > local.updatedAt ? remote.updatedAt : local.updatedAt;
    data = { ...data, deleted, stamps, updatedAt };
  }
  return { data, changedLocal, changedRemote };
}

/* ------------------- Importer une autre copie (fichiers séparés) ------------------ */

const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Les deux traders sont-ils inversés dans l'autre copie ? (d'après leurs prénoms) */
function isSwapped(cur: TrackRecord, other: TrackRecord) {
  const [ca, cb] = cur.traders.map((t) => norm(t.name));
  const [oa, ob] = other.traders.map((t) => norm(t.name));
  return oa !== ca && ob !== cb && (oa === cb || ob === ca);
}

function swapTraders(d: TrackRecord): TrackRecord {
  const flip = (t: TraderId): TraderId => (t === "a" ? "b" : "a");
  const swap = <T extends { traderId: TraderId }>(l: T[]) => l.map((x) => ({ ...x, traderId: flip(x.traderId) }));
  const [a, b] = d.traders;
  return {
    ...d,
    traders: [
      { ...b, id: "a", color: "amber" },
      { ...a, id: "b", color: "blue" },
    ],
    trades: swap(d.trades),
    reviews: swap(d.reviews),
    strategies: swap(d.strategies),
    openPositions: swap(d.openPositions),
    analyses: swap(d.analyses).map((x) => ({ ...x, feedback: swap(x.feedback) })),
  };
}

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Object.keys(v as object).length);

/** Deux bilans de la même période : le plus récent, complété par ce que seul l'autre contient */
function combineReviews(a: Review, b: Review): Review {
  const [recent, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a];
  const out = { ...recent } as Record<string, unknown>;
  for (const [k, v] of Object.entries(older)) if (isEmpty(out[k])) out[k] = v;
  return { ...(out as unknown as Review), id: a.id };
}

/** Le journal contient-il du travail (trades, bilans, positions, analyses) ? */
export const hasActivity = (d: TrackRecord) => !!(d.trades.length || d.reviews.length || d.openPositions.length || d.analyses.length);

/**
 * Ajoute à `cur` tout ce que contient une autre copie du journal (deux fichiers remplis chacun de leur côté).
 * Rien n'est supprimé ; ce qui est déjà là (même trade saisi des deux côtés) n'est pas doublé.
 */
export function importCopy(cur: TrackRecord, source: TrackRecord): TrackRecord {
  const other = isSwapped(cur, source) ? swapTraders(source) : source;
  const activity = (d: TrackRecord, t: TraderId) =>
    [d.trades, d.reviews, d.openPositions, d.analyses].reduce((n, l) => n + (l as { traderId: TraderId }[]).filter((x) => x.traderId === t).length, 0);

  // Profil de chaque trader : celui de la copie où il a le plus travaillé
  const confMap = new Map<string, string>();
  const traders = cur.traders.map((c, i) => {
    const o = other.traders[i];
    const mine = activity(cur, c.id) >= activity(other, c.id);
    const [main, extra] = mine ? [c, o] : [o, c];
    const confluences: Confluence[] = [...main.confluences];
    for (const x of extra.confluences) {
      const twin = confluences.find((y) => y.id === x.id || norm(y.label) === norm(x.label));
      if (!twin) confluences.push(x);
      else if (twin.id !== x.id) confMap.set(`${c.id}:${x.id}`, twin.id);
    }
    const accounts: TraderAccount[] = [...(main.otherAccounts ?? [])];
    for (const x of extra.otherAccounts ?? []) if (!accounts.some((y) => y.id === x.id)) accounts.push(x);
    const docs = [...(main.strategyDocs ?? [])];
    for (const x of extra.strategyDocs ?? []) if (!docs.some((y) => y.id === x.id)) docs.push(x);
    return { ...main, name: c.name, confluences, otherAccounts: accounts, strategyDocs: docs, strategyText: main.strategyText || extra.strategyText };
  }) as TrackRecord["traders"];
  const remap = <T extends { traderId: TraderId; confluences?: string[] }>(x: T): T =>
    x.confluences?.some((id) => confMap.has(`${x.traderId}:${id}`))
      ? { ...x, confluences: x.confluences.map((id) => confMap.get(`${x.traderId}:${id}`) ?? id) }
      : x;

  const twinKey = (t: TrackRecord["trades"][number]) => [t.traderId, t.pair, t.direction, t.date.slice(0, 16), t.pnl, t.accountId ?? "main"].join("|");
  const known = new Map(cur.trades.map((t) => [twinKey(t), t.id]));
  const trades = other.trades.filter((t) => (known.get(twinKey(t)) ?? t.id) === t.id);

  // Même période déjà remplie, ou stratégie du même nom : on complète l'existant au lieu de le doubler
  let reviews = cur.reviews;
  const newReviews = other.reviews.filter((r) => {
    const twin = reviews.find((x) => x.id !== r.id && x.traderId === r.traderId && x.period === r.period && x.periodKey === r.periodKey);
    if (!twin) return true;
    reviews = reviews.map((x) => (x === twin ? combineReviews(twin, r) : x));
    return false;
  });
  let strategies = cur.strategies;
  const richness = (s: Strategy) => s.description.length + s.timeframe.length + s.pairs.length + s.checklist.join("").length;
  const newStrategies = other.strategies.filter((s) => {
    const twin = strategies.find((x) => x.id !== s.id && x.traderId === s.traderId && x.name === s.name);
    if (!twin) return true;
    if (richness(s) > richness(twin)) strategies = strategies.map((x) => (x === twin ? { ...s, id: twin.id } : x));
    return false;
  });

  const base: TrackRecord = {
    ...cur,
    traders,
    reviews,
    strategies,
    trades: cur.trades.map(remap),
    openPositions: cur.openPositions.map(remap),
    analyses: cur.analyses.map(remap),
  };
  const merged = mergeRecords(base, {
    ...other,
    name: cur.name,
    currency: cur.currency,
    pairs: [...new Set([...cur.pairs, ...other.pairs])],
    traders,
    stamps: { ...cur.stamps, pairs: after(cur.stamps?.pairs) },
    trades: trades.map(remap),
    reviews: newReviews,
    strategies: newStrategies,
    openPositions: other.openPositions.map(remap),
    analyses: other.analyses.map(remap),
  }).data;
  // Position clôturée dans une des copies : elle n'est plus en cours
  const closed = new Set(merged.trades.map((t) => t.id));
  return { ...merged, openPositions: merged.openPositions.filter((p) => !closed.has(p.id)) };
}
