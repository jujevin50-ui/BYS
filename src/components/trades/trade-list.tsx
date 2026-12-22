"use client";

import { ArrowDown, ArrowUp, Check, Pencil } from "lucide-react";
import { Fragment, useMemo } from "react";
import { useUI } from "@/components/app/ui-state";
import { DirectionTag } from "@/components/ui/direction";
import { MAIN, accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct as fpct, pnlClass, rMultiple } from "@/lib/format";
import { pnlPercentMap, setupScore } from "@/lib/score";
import { localDayKey } from "@/lib/stats";
import { exitLabel, type Trade, type Trader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ScoreBar } from "./score-bar";

export type SortKey = "date" | "pnl" | "r";
export type Sort = { key: SortKey; dir: "asc" | "desc" };

const signedPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fpct(Math.abs(v), 2)}`;
const td = "whitespace-nowrap px-3 py-2.5";
const isFollowed = (t: Trade) => t.followedStrategy !== false;

/** Jour en toutes lettres, avec une majuscule : « Mardi 22 décembre 2026 » */
const dayTitle = (iso: string) => {
  const s = fdate(iso, "EEEE d MMMM yyyy");
  return s[0].toUpperCase() + s.slice(1);
};

/** Entrée, puis sortie. Sous un titre de jour, la date déjà affichée n'est pas répétée. */
function Times({ trade: t, grouped }: { trade: Trade; grouped: boolean }) {
  const sameDay = t.exitDate && localDayKey(t.exitDate) === localDayKey(t.date);
  const exit = t.exitDate ? fdate(t.exitDate, sameDay ? "HH:mm" : "d MMM · HH:mm") : "—";
  return (
    <span className="tabular text-[12px] text-muted-foreground">
      <span className="text-foreground">{fdate(t.date, grouped ? "HH:mm" : "d MMM yy · HH:mm")}</span> → {exit}
    </span>
  );
}

/** Stratégie respectée ou non : se corrige d'un clic, sans ouvrir le trade. */
function PlanToggle({ trade }: { trade: Trade }) {
  const { updateTrade } = useTrackRecord();
  const followed = isFollowed(trade);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={followed}
      aria-label="Stratégie respectée"
      title={followed ? "Stratégie respectée" : "Hors plan"}
      onClick={(e) => {
        e.stopPropagation();
        updateTrade(trade.id, { followedStrategy: !followed });
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[12px] transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        followed ? "text-muted-foreground" : "text-warn",
      )}
    >
      {followed ? <Check className="size-3.5" strokeWidth={2.2} /> : "Hors plan"}
    </button>
  );
}

function EditButton({ trade }: { trade: Trade }) {
  const { openEditTrade } = useUI();
  return (
    <button
      type="button"
      aria-label="Modifier le trade"
      title="Modifier"
      onClick={(e) => {
        e.stopPropagation();
        openEditTrade(trade);
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <Pencil className="size-3.5" strokeWidth={1.9} />
    </button>
  );
}

function SortableTh({ children, k, sort, onSort, className }: { children: React.ReactNode; k: SortKey; sort: Sort; onSort: (k: SortKey) => void; className?: string }) {
  const active = sort.key === k;
  return (
    <th aria-sort={active ? (sort.dir === "desc" ? "descending" : "ascending") : undefined} className={cn(th, className)}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        {active && (sort.dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  );
}
const th = "h-9 whitespace-nowrap px-3 text-left text-[12px] font-medium text-muted-foreground";

/**
 * Liste du Trade log. Triée par date, elle est découpée par jour avec le total du jour ;
 * triée par P&L ou RR, elle est continue. Tableau sur ordinateur, lignes empilées sur téléphone.
 */
export function TradeList({
  trades,
  all,
  sort,
  onSort,
  detailed,
}: {
  /** Trades affichés */
  trades: Trade[];
  /** Tous les trades filtrés, y compris ceux pas encore dépliés : base des totaux */
  all: Trade[];
  sort: Sort;
  onSort: (k: SortKey) => void;
  /** Ajoute compte, confluences, frais, swaps et % P&L */
  detailed: boolean;
}) {
  const { data } = useTrackRecord();
  const { openTradeSheet, sheetTradeId } = useUI();
  const c = data.currency;
  const traders = useMemo(() => Object.fromEntries(data.traders.map((t) => [t.id, t])) as Record<string, Trader>, [data.traders]);
  const pct = useMemo(() => pnlPercentMap(data.trades, data.traders), [data.trades, data.traders]);
  const accounts = useMemo(() => new Map(data.traders.flatMap((t) => accountsOf(t).map((a) => [`${t.id}:${a.id}`, a.name] as const))), [data.traders]);
  const accountName = (t: Trade) => accounts.get(`${t.traderId}:${t.accountId ?? MAIN}`) ?? "—";

  const totals = useMemo(() => {
    let commission = 0, swap = 0, r = 0, net = 0, p = 0, followed = 0, score = 0;
    for (const t of all) {
      commission += t.commission ?? 0;
      swap += t.swap ?? 0;
      r += t.r;
      net += t.pnl;
      p += pct.get(t.id) ?? 0;
      score += setupScore(t.confluences, traders[t.traderId]).score;
      if (isFollowed(t)) followed++;
    }
    const n = Math.max(1, all.length);
    return {
      commission,
      swap,
      r,
      net,
      p,
      followed: `${Math.round((followed / n) * 100)} %`,
      score: (score / n).toLocaleString("fr-FR", { maximumFractionDigits: 1 }),
    };
  }, [all, pct, traders]);

  const grouped = sort.key === "date";
  const dayTotals = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of all) m.set(localDayKey(t.date), (m.get(localDayKey(t.date)) ?? 0) + t.pnl);
    return m;
  }, [all]);
  const groups = useMemo(() => {
    if (!grouped) return [{ day: "", trades }];
    const out: { day: string; trades: Trade[] }[] = [];
    for (const t of trades) {
      const day = localDayKey(t.date);
      if (out.at(-1)?.day === day) out.at(-1)!.trades.push(t);
      else out.push({ day, trades: [t] });
    }
    return out;
  }, [trades, grouped]);

  const dayTotal = (day: string) => {
    const v = dayTotals.get(day) ?? 0;
    return <span className={cn("tabular text-[12px] font-medium", pnlClass(v))}>{money(v, c, { sign: true })}</span>;
  };
  const rowProps = (t: Trade) => ({
    tabIndex: 0,
    onClick: () => openTradeSheet(t.id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter") openTradeSheet(t.id);
    },
    "data-selected": sheetTradeId === t.id || undefined,
  });
  const rowClass =
    "cursor-default border-b border-border/60 transition-colors duration-100 hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none data-[selected]:bg-accent/70";

  return (
    <>
      {/* Ordinateur */}
      <div className="hidden overflow-x-auto scrollbar-thin md:block">
        <table className="w-full border-collapse text-[13px]">
          <thead className="border-b">
            <tr>
              <SortableTh k="date" sort={sort} onSort={onSort}>Entrée / Sortie</SortableTh>
              <th className={th}>Paire</th>
              {detailed && <th className={th}>Compte</th>}
              {detailed && <th className={th}>Confluences</th>}
              <th className={th}>Score setup</th>
              <th className={th}>Sortie</th>
              <th className={cn(th, "text-center")}>Stratégie</th>
              {detailed && <th className={cn(th, "text-right")}>Commission</th>}
              {detailed && <th className={cn(th, "text-right")}>Swaps</th>}
              <SortableTh k="r" sort={sort} onSort={onSort} className="text-right">RR</SortableTh>
              <SortableTh k="pnl" sort={sort} onSort={onSort} className="text-right">Net P&L</SortableTh>
              {detailed && <th className={cn(th, "text-right")}>% P&L</th>}
              <th className="w-12"><span className="sr-only">Modifier</span></th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.day}>
                {g.day && (
                  <tr className="border-b border-border/60">
                    <th scope="rowgroup" colSpan={detailed ? 10 : 6} className="px-3 pb-2 pt-6 text-left text-[12px] font-medium text-muted-foreground">
                      {dayTitle(g.trades[0].date)}
                    </th>
                    <td className="px-3 pb-2 pt-6 text-right">{dayTotal(g.day)}</td>
                    <td colSpan={detailed ? 2 : 1} />
                  </tr>
                )}
                {g.trades.map((t) => {
                  const sc = setupScore(t.confluences, traders[t.traderId]);
                  return (
                    <tr key={t.id} {...rowProps(t)} className={rowClass}>
                      <td className={td}><Times trade={t} grouped={grouped} /></td>
                      <td className={td}>
                        <span className="flex items-center gap-2.5">
                          <span className="min-w-[60px] font-medium">{t.pair}</span>
                          <DirectionTag value={t.direction} />
                        </span>
                      </td>
                      {detailed && <td className={cn(td, "max-w-[160px] truncate text-muted-foreground")}>{accountName(t)}</td>}
                      {detailed && (
                        <td className={cn(td, "max-w-[200px] truncate text-muted-foreground")} title={sc.picked.map((x) => x.label).join(", ")}>
                          {sc.picked.length ? `${sc.picked[0].label}${sc.picked.length > 1 ? ` +${sc.picked.length - 1}` : ""}` : "—"}
                        </td>
                      )}
                      <td className={td}><ScoreBar {...sc} className="text-muted-foreground" /></td>
                      <td className={cn(td, "text-muted-foreground")}>{exitLabel(t)}</td>
                      <td className={cn(td, "py-1 text-center")}><PlanToggle trade={t} /></td>
                      {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{t.commission ? money(-t.commission, c) : "—"}</td>}
                      {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{t.swap ? money(t.swap, c, { sign: true }) : "—"}</td>}
                      <td className={cn(td, "text-right tabular", pnlClass(t.r))}>{rMultiple(t.r)}</td>
                      <td className={cn(td, "text-right tabular text-[14px] font-semibold", pnlClass(t.pnl))}>{money(t.pnl, c, { sign: true })}</td>
                      {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{signedPct(pct.get(t.id) ?? 0)}</td>}
                      <td className="py-1 pr-2 text-right"><EditButton trade={t} /></td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
          {all.length > 1 && (
            <tfoot>
              <tr className="border-t text-[12px] font-medium">
                <td className={cn(td, "py-3 text-muted-foreground")} colSpan={detailed ? 4 : 2}>Total · {all.length} trades</td>
                <td className={cn(td, "tabular text-muted-foreground")}>moy. {totals.score}</td>
                <td />
                <td className={cn(td, "text-center tabular text-muted-foreground")}>{totals.followed}</td>
                {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{money(-totals.commission, c)}</td>}
                {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{money(totals.swap, c, { sign: true })}</td>}
                <td className={cn(td, "text-right tabular", pnlClass(totals.r))}>{rMultiple(totals.r)}</td>
                <td className={cn(td, "text-right tabular font-semibold", pnlClass(totals.net))}>{money(totals.net, c, { sign: true })}</td>
                {detailed && <td className={cn(td, "text-right tabular text-muted-foreground")}>{signedPct(totals.p)}</td>}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Téléphone */}
      <div className="md:hidden">
        {groups.map((g) => (
          <section key={g.day}>
            {g.day && (
              <h3 className="flex items-baseline justify-between border-b border-border/60 pb-2 pt-6 text-[12px] font-medium text-muted-foreground">
                {dayTitle(g.trades[0].date)}
                {dayTotal(g.day)}
              </h3>
            )}
            <ul>
              {g.trades.map((t) => {
                const sc = setupScore(t.confluences, traders[t.traderId]);
                return (
                  <li key={t.id} {...rowProps(t)} className={cn(rowClass, "-mx-4 px-4 py-3")}>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-medium">{t.pair}</span>
                      <DirectionTag value={t.direction} />
                      <span className={cn("ml-auto tabular text-[14px] font-semibold", pnlClass(t.pnl))}>{money(t.pnl, c, { sign: true })}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <Times trade={t} grouped={grouped} />
                      <span className={cn("tabular text-[12px]", pnlClass(t.r))}>{rMultiple(t.r)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-[12px] text-muted-foreground">
                      <ScoreBar {...sc} />
                      <span className="truncate">{exitLabel(t)}</span>
                      <span className="ml-auto flex shrink-0 items-center gap-1">
                        <PlanToggle trade={t} />
                        <EditButton trade={t} />
                      </span>
                    </div>
                    {detailed && (
                      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                        <Fact label="Compte">{accountName(t)}</Fact>
                        <Fact label="% P&L">{signedPct(pct.get(t.id) ?? 0)}</Fact>
                        <Fact label="Commission">{t.commission ? money(-t.commission, c) : "—"}</Fact>
                        <Fact label="Swaps">{t.swap ? money(t.swap, c, { sign: true }) : "—"}</Fact>
                        <div className="col-span-2">
                          <Fact label="Confluences">{sc.picked.map((x) => x.label).join(", ") || "—"}</Fact>
                        </div>
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {all.length > 1 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 py-4 text-[12px]">
            <dt className="col-span-2 pb-1 font-medium text-muted-foreground">Total · {all.length} trades</dt>
            <Fact label="Net P&L">{money(totals.net, c, { sign: true })}</Fact>
            <Fact label="RR">{rMultiple(totals.r)}</Fact>
            <Fact label="Score moyen">{totals.score}</Fact>
            <Fact label="Stratégie">{totals.followed}</Fact>
            {detailed && (
              <>
                <Fact label="Commission">{money(-totals.commission, c)}</Fact>
                <Fact label="Swaps">{money(totals.swap, c, { sign: true })}</Fact>
                <Fact label="% P&L">{signedPct(totals.p)}</Fact>
              </>
            )}
          </dl>
        )}
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 justify-between gap-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="tabular truncate">{children}</dd>
    </div>
  );
}
