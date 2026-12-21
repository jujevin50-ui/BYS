"use client";

import { ArrowDown, ArrowUp, Check, Pencil } from "lucide-react";
import { useMemo } from "react";
import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct as fpct, pnlClass, rMultiple } from "@/lib/format";
import { pnlPercentMap, setupScore } from "@/lib/score";
import { MAIN, accountsOf } from "@/lib/accounts";
import { exitLabel, type OpenPosition, type Trade, type TradeAnalysis } from "@/lib/types";

/** Vignette de l'analyse (capture principale) + nombre de captures */
import { ScoreRing } from "./score-ring";
import { cn } from "@/lib/utils";

/** Colonnes résultat en gris foncé, comme le bloc Résultat du formulaire */
const signedPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fpct(Math.abs(v), 2)}`;

export type SortKey = "date" | "pnl" | "r";

function Th({
  children,
  className,
  sortKey,
  sort,
  onSort,
}: {
  children: React.ReactNode;
  className?: string;
  sortKey?: SortKey;
  sort?: { key: SortKey; dir: "asc" | "desc" };
  onSort?: (k: SortKey) => void;
}) {
  const active = sortKey && sort?.key === sortKey;
  return (
    <th className={cn("h-9 px-3 text-left text-[11px] font-medium text-muted-foreground first:pl-4 last:pr-4", className)}>
      {sortKey && onSort ? (
        <button onClick={() => onSort(sortKey)} className="inline-flex items-center gap-1 hover:text-foreground">
          {children}
          {active && (sort!.dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function TradeTable({
  trades,
  compact = false,
  showTrader = false,
  sort,
  onSort,
  open = [],
  detailed = true,
}: {
  /** Colonnes secondaires (compte, confluences, frais, swaps, % P&L) : affichées en vue détaillée */
  detailed?: boolean;
  trades: Trade[];
  /** Positions en cours affichées en tête (Trade log) */
  open?: OpenPosition[];
  compact?: boolean;
  /** Colonne membre : uniquement sur le Dashboard en vue binôme */
  showTrader?: boolean;
  sort?: { key: SortKey; dir: "asc" | "desc" };
  onSort?: (k: SortKey) => void;
}) {
  const { data, updateTrade } = useTrackRecord();
  const traders = Object.fromEntries(data.traders.map((t) => [t.id, t])) as Record<string, (typeof data.traders)[number]>;
  const pct = useMemo(() => pnlPercentMap(data.trades, data.traders), [data.trades, data.traders]);
  const c = data.currency;
  const full = !compact;
  const det = full && detailed;
  /** Plus gros P&L absolu de la liste : sert à dimensionner les barres de P&L */
  const maxAbs = useMemo(() => Math.max(1, ...trades.map((t) => Math.abs(t.pnl))), [trades]);
  const totals = useMemo(() => {
    let commission = 0, swap = 0, r = 0, net = 0, p = 0, followed = 0;
    for (const t of trades) {
      commission += t.commission ?? 0;
      swap += t.swap ?? 0;
      r += t.r;
      net += t.pnl;
      p += pct.get(t.id) ?? 0;
      if (t.followedStrategy !== false) followed++;
    }
    return { commission, swap, r, net, p, followed };
  }, [trades, pct]);
  const { openTradeSheet, openEditTrade, openEditPosition, setClosingPositionId } = useUI();
  const names = Object.fromEntries(data.traders.map((t) => [t.id, t.name]));
  const td = "whitespace-nowrap px-3";
  /** Nom du compte du trade (ou de la position) */
  const accName = useMemo(() => {
    const m = new Map<string, string>();
    for (const tr of data.traders) for (const a of accountsOf(tr)) m.set(`${tr.id}:${a.id}`, a.name);
    return (x: { traderId: string; accountId?: string }) => m.get(`${x.traderId}:${x.accountId ?? MAIN}`) ?? "—";
  }, [data.traders]);

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full border-collapse text-[13px]">
        <thead className="border-b">
          <tr>
            <Th sortKey="date" sort={sort} onSort={onSort}>{full ? "Entrée / Sortie" : "Date"}</Th>
            {full && showTrader && <Th>Trader</Th>}
            <Th>Paire</Th>
            {det && <Th>Compte</Th>}
            <Th>Position</Th>
            {det && <Th>Confluences</Th>}
            {full && <Th className="text-right">Score setup</Th>}
            {full && <Th>Sortie</Th>}
            {det && <Th className="text-right">Commission</Th>}
            {det && <Th className="text-right">Swaps</Th>}
            <Th sortKey="r" sort={sort} onSort={onSort} className="text-right">RR</Th>
            <Th sortKey="pnl" sort={sort} onSort={onSort} className="text-right">{full ? "Net P&L" : "P&L"}</Th>
            {det && <Th className="text-right">% P&L</Th>}
            {full && <Th className="text-center">Stratégie</Th>}
            {full && <Th className="w-12"><span className="sr-only">Modifier</span></Th>}
          </tr>
        </thead>
        <tbody>
          {full && open.map((t) => {
            const sc = setupScore(t.confluences, traders[t.traderId]);
            return (
              <tr
                key={t.id}
                onClick={() => openEditPosition(t)}
                className="cursor-default border-b border-border/60 bg-orange-500/[0.05] transition-colors hover:bg-accent/40"
              >
                <td className={cn(td, "py-3 pl-4 tabular text-muted-foreground")}>
                  <span className="flex flex-col leading-tight">
                    <span className="text-foreground">{fdate(t.date, "d MMM yy · HH:mm")}</span>
                    <span className="text-[11.5px] font-medium text-orange-600 dark:text-orange-400">→ en cours</span>
                  </span>
                </td>
                {showTrader && <td className={td}>{names[t.traderId]}</td>}
                <td className="px-3 font-medium">{t.pair}</td>
                {det && <td className={cn(td, "max-w-[160px] truncate text-muted-foreground")}>{accName(t)}</td>}
                <td className="px-3"><Badge variant={t.direction}>{t.direction === "long" ? "Long" : "Short"}</Badge></td>
                {det && <td className="px-3 text-muted-foreground">{sc.picked.length ? `${sc.picked.length} conf.` : "—"}</td>}
                <td className={cn(td, "text-right")}><ScoreRing score={sc.score} ratio={sc.ratio} className="justify-end" /></td>
                <td className={td}>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-medium text-orange-600 dark:text-orange-400">
                    <span className="size-1.5 animate-pulse rounded-full bg-orange-500" />En cours
                  </span>
                </td>
                {det && <td className={td} />}
                {det && <td className={td} />}
                <td className={td} />
                <td className={td} />
                {det && <td className={td} />}
                <td className={cn(td, "text-right")} colSpan={2}>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setClosingPositionId(t.id); }}
                    className="rounded-md bg-foreground px-2.5 py-1 text-[12px] font-medium text-background hover:opacity-90"
                  >
                    Clôturer
                  </button>
                </td>
              </tr>
            );
          })}
          {trades.map((t) => {
            const trader = traders[t.traderId];
            const sc = setupScore(t.confluences, trader);
            const p = pct.get(t.id) ?? 0;
            const followed = t.followedStrategy !== false;
            return (
            <tr
              key={t.id}
              tabIndex={0}
              onClick={() => openTradeSheet(t.id)}
              onKeyDown={(e) => e.key === "Enter" && openTradeSheet(t.id)}
              className="cursor-default border-b border-border/60 transition-colors duration-100 last:border-0 hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none"
            >
              <td className={cn(td, "pl-4 tabular text-muted-foreground", compact ? "py-2" : "py-3")}>
                <span className="flex items-center gap-2">
                  {compact && showTrader && <TraderDot id={t.traderId} />}
                  {full ? (
                    <span className="flex flex-col leading-tight">
                      <span className="text-foreground">{fdate(t.date, "d MMM yy · HH:mm")}</span>
                      <span className="text-[11.5px]">{t.exitDate ? `→ ${fdate(t.exitDate, "d MMM yy · HH:mm")}` : "→ —"}</span>
                    </span>
                  ) : (
                    fdate(t.date, compact ? "d MMM" : "d MMM yy · HH:mm")
                  )}
                </span>
              </td>
              {full && showTrader && (
                <td className={td}>
                  <span className="flex items-center gap-2">
                    <TraderDot id={t.traderId} />
                    {names[t.traderId]}
                  </span>
                </td>
              )}
              <td className="px-3 font-medium">{t.pair}</td>
              {det && <td className={cn(td, "max-w-[160px] truncate text-muted-foreground")}>{accName(t)}</td>}
              <td className="px-3">
                <Badge variant={t.direction}>{t.direction === "long" ? "Long" : "Short"}</Badge>
              </td>
              {det && (
                <td className="px-3">
                  {sc.picked.length ? (
                    <span className="flex max-w-[200px] items-center gap-1" title={sc.picked.map((x) => x.label).join(", ")}>
                      <span className="truncate rounded-full bg-primary/10 px-1.5 py-px text-[11px] text-primary">{sc.picked[0].label}</span>
                      {sc.picked.length > 1 && (
                        <span className="shrink-0 rounded-full bg-muted px-1.5 py-px text-[11px] tabular text-muted-foreground">+{sc.picked.length - 1}</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/50">—</span>
                  )}
                </td>
              )}
              {full && (
                <td className={cn(td, "text-right")}>
                  <ScoreRing score={sc.score} ratio={sc.ratio} className="justify-end" />
                </td>
              )}
              {full && <td className={cn(td, "text-muted-foreground")}>{exitLabel(t)}</td>}
              {det && <td className={cn(td, "text-right tabular text-muted-foreground")}>{t.commission ? money(-t.commission, c) : "—"}</td>}
              {det && <td className={cn(td, "text-right tabular text-muted-foreground")}>{t.swap ? money(t.swap, c, { sign: true }) : "—"}</td>}
              <td className={cn(td, "text-right tabular font-medium", pnlClass(t.r))}>{rMultiple(t.r)}</td>
              <td className={cn(td, "text-right tabular font-semibold last:pr-4", pnlClass(t.pnl))}>
                {full ? (
                  <span className="ml-auto flex w-[96px] flex-col items-end gap-1">
                    <span className="text-[13.5px] leading-none">{money(t.pnl, c, { sign: true })}</span>
                    {/* Jauge proportionnelle au gain / à la perte */}
                    <span aria-hidden className="flex h-[3px] w-full justify-end overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn("h-full rounded-full", t.pnl >= 0 ? "bg-gain" : "bg-loss")}
                        style={{ width: `${Math.max(4, (Math.abs(t.pnl) / maxAbs) * 100)}%` }}
                      />
                    </span>
                  </span>
                ) : (
                  money(t.pnl, c, { sign: true })
                )}
              </td>
              {det && <td className={cn(td, "text-right tabular text-[12px] text-muted-foreground")}>{signedPct(p)}</td>}
              {full && (
                <td className="px-3 text-center">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={followed}
                    aria-label="Stratégie respectée"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrade(t.id, { followedStrategy: !followed });
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    className={cn(
                      "inline-flex size-[18px] items-center justify-center rounded-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      followed ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/30",
                    )}
                  >
                    {followed && <Check className="size-3" strokeWidth={3} />}
                  </button>
                </td>
              )}
              {full && (
                <td className="px-2 pr-4 text-right">
                  <button
                    type="button"
                    aria-label="Modifier le trade"
                    title="Modifier"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditTrade(t);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <Pencil className="size-3.5" strokeWidth={1.9} />
                  </button>
                </td>
              )}
            </tr>
            );
          })}
        </tbody>
        {full && trades.length > 1 && (
          <tfoot>
            <tr className="border-t bg-muted/30 text-[12px] font-medium">
              <td className={cn(td, "py-2.5 pl-4 text-muted-foreground")} colSpan={(showTrader ? 1 : 0) + (det ? 4 : 3)}>
                Σ {trades.length} trades
              </td>
              {det && <td />}
              <td className={cn(td, "text-right tabular text-muted-foreground")}>
                moy. {(trades.reduce((s, t) => s + setupScore(t.confluences, traders[t.traderId]).score, 0) / trades.length).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}
              </td>
              <td />
              {det && <td className={cn(td, "text-right tabular text-muted-foreground")}>{money(-totals.commission, c)}</td>}
              {det && <td className={cn(td, "text-right tabular text-muted-foreground")}>{money(totals.swap, c, { sign: true })}</td>}
              <td className={cn(td, "text-right tabular", pnlClass(totals.r))}>{rMultiple(totals.r)}</td>
              <td className={cn(td, "text-right tabular font-semibold", pnlClass(totals.net))}>{money(totals.net, c, { sign: true })}</td>
              {det && <td className={cn(td, "text-right tabular", pnlClass(totals.p))}>{signedPct(totals.p)}</td>}
              <td className={cn(td, "text-center tabular text-muted-foreground")}>{Math.round((totals.followed / trades.length) * 100)} %</td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
