import { currentBalance } from "@/lib/account";
import { accountOfTrade, accountsOf, MAIN, tradesOfAccount, viaAccount } from "@/lib/accounts";
import { guessSession } from "@/lib/session";
import type { BrokerZone, Direction, ExitType, MyfxbookLink, OpenPosition, TrackRecord, Trade, TradeExit, TraderAccount, TraderId } from "@/lib/types";
import { uid } from "@/lib/utils";
import type { MfxAccount, MfxAccountData, MfxHistoryTrade, MfxOpenTrade } from "./api";

/* Fonctions pures : trades Myfxbook + track record → nouveau track record. */

const round = (n: number) => Math.round(n * 100) / 100;
const MINUTE = 60_000;

/* ------------------------------- Heures ------------------------------- */

export const ZONE_LABELS: Record<BrokerZone, string> = {
  mt: "GMT+2 / +3 (MetaTrader)",
  utc: "UTC",
  paris: "Paris",
  newyork: "New York",
};

/** Les serveurs MetaTrader vivent à New York + 7 h : la bougie du jour y ferme à minuit, été comme hiver. */
const ZONES: Record<BrokerZone, { tz: string; ahead: number }> = {
  mt: { tz: "America/New_York", ahead: 7 },
  utc: { tz: "UTC", ahead: 0 },
  paris: { tz: "Europe/Paris", ahead: 0 },
  newyork: { tz: "America/New_York", ahead: 0 },
};

/** Décalage du fuseau à cet instant, en ms */
function offsetAt(tz: string, at: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - Math.floor(at / MINUTE) * MINUTE;
}

/** « 03/01/2010 13:39 » à l'heure du broker → ISO 8601, ou null si illisible */
export function brokerTime(raw: string, zone: BrokerZone): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})/.exec(raw ?? "");
  if (!m) return null;
  const { tz, ahead } = ZONES[zone];
  const wall = Date.UTC(+m[3], +m[1] - 1, +m[2], +m[4] - ahead, +m[5]);
  // Deux passes : la première estimation peut tomber de l'autre côté d'un changement d'heure
  const first = wall - offsetAt(tz, wall);
  return new Date(wall - offsetAt(tz, first)).toISOString();
}

/* ------------------------------ Lecture ------------------------------- */

const CURRENCIES = ["EUR", "USD", "GBP", "JPY", "CHF", "AUD", "NZD", "CAD", "XAU", "XAG", "SEK", "NOK", "DKK", "SGD", "HKD", "ZAR", "MXN", "TRY", "PLN", "HUF", "CZK", "CNH", "BTC", "ETH"];

/** « EURUSD.r », « EURUSDm » → EURUSD ; les autres symboles gardent leur nom */
export function cleanSymbol(symbol: string) {
  const s = symbol.toUpperCase();
  const pair = s.replace(/[^A-Z0-9]/g, "").slice(0, 6);
  if (CURRENCIES.includes(pair.slice(0, 3)) && CURRENCIES.includes(pair.slice(3))) return pair;
  return s.replace(/^[^A-Z0-9]+/, "").split(/[^A-Z0-9]/)[0];
}

/** Seules les positions comptent : ni ordres en attente ou annulés, ni dépôts et retraits */
function directionOf(action: string): Direction | null {
  const a = action.trim().toLowerCase();
  return a === "buy" ? "long" : a === "sell" ? "short" : null;
}

/** L'API ne donne pas de numéro de ticket : heure, symbole, sens et prix d'ouverture identifient la position. */
const stem = (mfxId: number, t: MfxOpenTrade) => `mfx|${mfxId}|${t.openTime}|${t.symbol}|${t.action.trim().toLowerCase()}`;
const keyOf = (mfxId: number, t: MfxOpenTrade) => `${stem(mfxId, t)}|${Number(t.openPrice)}`;
const stemOfKey = (key: string) => key.slice(0, key.lastIndexOf("|"));
const openTimeOfKey = (key: string) => key.split("|")[2] ?? "";

/** Lignes d'une même position (clôtures partielles) réunies */
function groupByKey<T extends MfxOpenTrade>(mfxId: number, rows: T[]) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    if (!directionOf(row.action)) continue;
    const k = keyOf(mfxId, row);
    groups.set(k, [...(groups.get(k) ?? []), row]);
  }
  return groups;
}

/** Sortie déduite du prix de clôture : au TP, au SL (initial, à l'entrée ou remonté), sinon manuelle */
function exitOf(t: MfxHistoryTrade): ExitType {
  const near = (a: number, b: number) => b > 0 && Math.abs(a - b) <= b * 0.0002;
  if (near(t.closePrice, t.tp)) return "tp";
  if (near(t.closePrice, t.sl)) return near(t.sl, t.openPrice) ? "be" : t.profit > 0 ? "partial" : "sl";
  return "manual";
}

interface ClosedTrade {
  key: string;
  date: string;
  exitDate: string;
  pair: string;
  direction: Direction;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  gross: number;
  commission: number;
  swap: number;
  pnl: number;
  exit: ExitType;
  exits?: TradeExit[];
}

function closedTrades(mfxId: number, rows: MfxHistoryTrade[], zone: BrokerZone): ClosedTrade[] {
  const list: ClosedTrade[] = [];
  for (const [key, group] of groupByKey(mfxId, rows)) {
    const legs = group
      .flatMap((t) => {
        const at = brokerTime(t.closeTime, zone);
        return at ? [{ t, at }] : [];
      })
      .sort((a, b) => a.at.localeCompare(b.at));
    const last = legs.at(-1);
    const date = brokerTime(group[0].openTime, zone);
    if (!last || !date) continue;
    const total = (pick: (t: MfxHistoryTrade) => number) => round(legs.reduce((s, l) => s + (Number(pick(l.t)) || 0), 0));
    const gross = total((t) => t.profit);
    const swap = total((t) => t.interest);
    const commission = Math.abs(total((t) => t.commission));
    list.push({
      key,
      date,
      exitDate: last.at,
      pair: cleanSymbol(last.t.symbol),
      direction: directionOf(last.t.action)!,
      entry: Number(last.t.openPrice) || 0,
      stopLoss: Number(last.t.sl) || 0,
      takeProfit: Number(last.t.tp) || 0,
      gross,
      commission,
      swap,
      pnl: round(gross - commission + swap),
      exit: exitOf(last.t),
      exits: legs.length > 1 ? legs.map((l) => ({ pnl: round(Number(l.t.profit) || 0), exit: exitOf(l.t) })) : undefined,
    });
  }
  return list.sort((a, b) => a.exitDate.localeCompare(b.exitDate));
}

/* ------------------------------- Liaison ------------------------------ */

function patchAccount(d: TrackRecord, traderId: TraderId, accountId: string, fn: (a: TraderAccount) => TraderAccount): TrackRecord {
  return {
    ...d,
    traders: d.traders.map((t) => {
      if (t.id !== traderId) return t;
      if (accountId === MAIN) return { ...t, account: fn(t.account) };
      return { ...t, otherAccounts: t.otherAccounts?.map((a) => (a.id === accountId ? fn(a) : a)) };
    }) as TrackRecord["traders"],
  };
}

export function setLink(d: TrackRecord, traderId: TraderId, accountId: string, link: MyfxbookLink | undefined): TrackRecord {
  return patchAccount(d, traderId, accountId, (a) => ({ ...a, myfxbook: link }));
}

/** Comptes de l'app reliés à Myfxbook pour ce trader */
export function linkedAccounts(d: TrackRecord, traderId: TraderId) {
  return accountsOf(d.traders.find((t) => t.id === traderId)!).flatMap((a) => (a.myfxbook ? [{ accountId: a.id, link: a.myfxbook }] : []));
}

/** Après suppression d'un trade importé : le retient pour que la prochaine synchronisation ne le ramène pas. */
export function ignoreExternal(d: TrackRecord, removed?: Pick<Trade, "externalId" | "accountId" | "traderId">): TrackRecord {
  const key = removed?.externalId;
  if (!key) return d;
  return patchAccount(d, removed.traderId, accountOfTrade(removed), (a) =>
    a.myfxbook ? { ...a, myfxbook: { ...a.myfxbook, ignored: [...(a.myfxbook.ignored ?? []), key] } } : a,
  );
}

/**
 * Crée dans l'app le compte correspondant. Le capital de départ est déduit du solde Myfxbook et des trades
 * disponibles, pour que le solde affiché soit juste même si l'historique est tronqué.
 */
export function createLinkedAccount(d: TrackRecord, traderId: TraderId, account: MfxAccount, payload: MfxAccountData, zone: BrokerZone) {
  const closed = closedTrades(account.id, payload.history, zone);
  const accountId = uid("acc");
  const first = closed.map((t) => t.date).sort()[0] ?? new Date().toISOString();
  const created: TraderAccount = {
    id: accountId,
    name: account.name,
    broker: account.server?.name ?? "",
    type: account.demo ? "demo" : "live",
    initialBalance: round(account.balance - closed.reduce((s, t) => s + t.pnl, 0)),
    riskPercent: d.traders.find((t) => t.id === traderId)!.account.riskPercent,
    startDate: first.slice(0, 10),
  };
  const data = {
    ...d,
    traders: d.traders.map((t) => (t.id === traderId ? { ...t, otherAccounts: [...(t.otherAccounts ?? []), created] } : t)) as TrackRecord["traders"],
  };
  return { data, accountId };
}

/** Change le fuseau du broker et recale les trades importés dont l'heure n'a pas été corrigée à la main. */
export function changeZone(d: TrackRecord, traderId: TraderId, accountId: string, zone: BrokerZone): TrackRecord {
  const link = linkedAccounts(d, traderId).find((l) => l.accountId === accountId)?.link;
  if (!link || link.zone === zone) return d;
  const shift = <T extends OpenPosition | Trade>(t: T): T => {
    if (!t.externalId || t.traderId !== traderId || accountOfTrade(t) !== accountId) return t;
    const raw = openTimeOfKey(t.externalId);
    const next = brokerTime(raw, zone);
    if (!next || t.date !== brokerTime(raw, link.zone)) return t;
    const delta = Date.parse(next) - Date.parse(t.date);
    return {
      ...t,
      date: next,
      session: guessSession(new Date(next)),
      exitDate: t.exitDate && new Date(Date.parse(t.exitDate) + delta).toISOString(),
    };
  };
  const next = { ...d, trades: d.trades.map(shift).sort((a, b) => b.date.localeCompare(a.date)), openPositions: d.openPositions.map(shift) };
  return setLink(next, traderId, accountId, { ...link, zone });
}

/* ------------------------------- Fusion ------------------------------- */

export interface SyncReport {
  /** Trades clôturés ajoutés */
  added: number;
  /** Positions ouvertes ajoutées */
  opened: number;
  /** Positions de l'app passées en trades clôturés */
  closed: number;
  /** Saisies manuelles reconnues et reliées */
  linked: number;
}

export const emptyReport = (): SyncReport => ({ added: 0, opened: 0, closed: 0, linked: 0 });
export const changesOf = (r: SyncReport) => r.added + r.opened + r.closed + r.linked;

/** Écart maximal entre l'heure saisie à la main et celle du broker pour une position en cours */
const OPEN_TOLERANCE = 90 * MINUTE;

/**
 * Ajoute les trades Myfxbook au compte relié. Ce qui a été saisi à la main n'est jamais remplacé :
 * un trade manuel reconnu est relié, et seuls ses champs vides sont complétés.
 */
export function mergeAccount(d: TrackRecord, traderId: TraderId, accountId: string, balance: number | undefined, payload: MfxAccountData): { data: TrackRecord; report: SyncReport } {
  const report = emptyReport();
  const link = linkedAccounts(d, traderId).find((l) => l.accountId === accountId)?.link;
  if (!link || link.id !== payload.id) return { data: d, report };

  const now = new Date().toISOString();
  const ignored = new Set(link.ignored);
  const base = viaAccount(d.traders.find((t) => t.id === traderId)!, accountId);
  const mine = (t: Pick<Trade, "traderId" | "accountId">) => t.traderId === traderId && accountOfTrade(t) === accountId;
  const gap = (t: { date: string }, date: string) => Math.abs(Date.parse(t.date) - Date.parse(date));
  const appAccountId = accountId === MAIN ? undefined : accountId;
  const pairs = new Set(d.pairs);
  let trades = [...d.trades];
  let positions = [...d.openPositions];

  const stillOpen = groupByKey(link.id, payload.openTrades);
  const nearestManual = <T extends OpenPosition | Trade>(list: T[], ref: { pair: string; direction: Direction; date: string }, ok: (t: T) => boolean) =>
    list
      .filter((t) => mine(t) && !t.externalId && t.pair === ref.pair && t.direction === ref.direction && ok(t))
      .sort((a, b) => gap(a, ref.date) - gap(b, ref.date))[0];

  /* Trades clôturés, du plus ancien au plus récent (le risque se calcule sur le solde du moment) */
  for (const c of closedTrades(link.id, payload.history, link.zone)) {
    // Clôture partielle : on attend que toute la position soit fermée
    if (ignored.has(c.key) || stillOpen.has(c.key) || trades.some((t) => t.externalId === c.key)) continue;
    pairs.add(c.pair);

    const position =
      positions.find((p) => mine(p) && p.externalId === c.key) ??
      positions.find((p) => mine(p) && p.externalId && !stillOpen.has(p.externalId) && stemOfKey(p.externalId) === stemOfKey(c.key)) ??
      nearestManual(positions, c, (p) => gap(p, c.date) <= OPEN_TOLERANCE);

    const manual = position
      ? undefined
      : nearestManual(trades, c, (t) => gap(t, c.date) <= 10 * MINUTE || (gap(t, c.date) <= 12 * 60 * MINUTE && Math.abs(t.pnl - c.pnl) <= Math.max(0.5, Math.abs(c.pnl) * 0.01)));
    if (manual) {
      trades = trades.map((t) =>
        t.id === manual.id
          ? {
              ...t,
              externalId: c.key,
              entry: t.entry || c.entry,
              stopLoss: t.stopLoss || c.stopLoss,
              takeProfit: t.takeProfit || c.takeProfit,
              exitDate: t.exitDate ?? c.exitDate,
              updatedAt: now,
            }
          : t,
      );
      report.linked++;
      continue;
    }

    const before = tradesOfAccount(trades, traderId, accountId).filter((t) => (t.exitDate ?? t.date) < c.exitDate);
    const risk = currentBalance(base, before) * ((position?.riskPercent ?? base.account.riskPercent) / 100);
    const result = {
      externalId: c.key,
      exitDate: c.exitDate,
      gross: c.gross,
      pnl: c.pnl,
      r: risk > 0 ? round(c.pnl / risk) : 0,
      commission: c.commission || undefined,
      swap: c.swap || undefined,
      exit: c.exit,
      exits: c.exits,
      updatedAt: now,
    };
    if (position) {
      const { analysisId: _analysisId, ...rest } = position;
      void _analysisId;
      trades.push({
        ...rest,
        ...result,
        entry: rest.entry || c.entry,
        stopLoss: rest.stopLoss || c.stopLoss,
        takeProfit: rest.takeProfit || c.takeProfit,
      });
      positions = positions.filter((p) => p.id !== position.id);
      report.closed++;
    } else {
      trades.push({
        ...result,
        id: uid("t"),
        date: c.date,
        traderId,
        accountId: appAccountId,
        pair: c.pair,
        direction: c.direction,
        setup: "",
        session: guessSession(new Date(c.date)),
        entry: c.entry,
        stopLoss: c.stopLoss,
        takeProfit: c.takeProfit,
        notes: "",
        tags: [],
        createdAt: now,
      });
      report.added++;
    }
  }

  /* Positions en cours */
  for (const [key, [t]] of stillOpen) {
    const date = brokerTime(t.openTime, link.zone);
    if (!date || ignored.has(key) || trades.some((x) => x.externalId === key)) continue;
    const pair = cleanSymbol(t.symbol);
    const direction = directionOf(t.action)!;
    const levels = { entry: Number(t.openPrice) || 0, stopLoss: Number(t.sl) || 0, takeProfit: Number(t.tp) || 0 };
    pairs.add(pair);

    const known = positions.find((p) => mine(p) && p.externalId === key);
    const match = known ?? nearestManual(positions, { pair, direction, date }, (p) => gap(p, date) <= OPEN_TOLERANCE);
    if (match) {
      positions = positions.map((p) =>
        p.id === match.id
          ? { ...p, externalId: key, entry: p.entry || levels.entry, stopLoss: p.stopLoss || levels.stopLoss, takeProfit: p.takeProfit || levels.takeProfit }
          : p,
      );
      if (!known) report.linked++;
      continue;
    }
    positions.unshift({
      ...levels,
      id: uid("t"),
      externalId: key,
      date,
      traderId,
      accountId: appAccountId,
      pair,
      direction,
      setup: "",
      session: guessSession(new Date(date)),
      notes: "",
      tags: [],
      createdAt: now,
      updatedAt: now,
    });
    report.opened++;
  }

  const merged: TrackRecord = {
    ...d,
    trades: trades.sort((a, b) => b.date.localeCompare(a.date)),
    openPositions: positions,
    pairs: [...pairs],
    updatedAt: now,
  };
  return { data: setLink(merged, traderId, accountId, { ...link, balance, lastSyncAt: now }), report };
}
