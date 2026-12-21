"use client";

import { Pencil, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useUI } from "@/components/app/ui-state";
import { FilterPill } from "@/components/trades/filter-pill";
import { TradeGallery } from "@/components/trades/trade-gallery";
import { TradeTable, type SortKey } from "@/components/trades/trade-table";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, num, pct, pnlClass } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { useFilteredTrades } from "@/lib/hooks";
import { MAIN, accountsOf, filterAccount } from "@/lib/accounts";
import { isOneOf, isStringArray, usePersistentState } from "@/lib/use-persistent-state";
import { computeMetrics } from "@/lib/stats";
import { PERIOD_LABELS, SESSION_LABELS, type PeriodFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

type Result = "win" | "loss" | "be";
const RESULT_LABELS: Record<Result, string> = { win: "Gagnants", loss: "Perdants", be: "Break-even" };
const PAGE = 50;
const SORTS: { value: `${SortKey}:${"asc" | "desc"}`; label: string }[] = [
  { value: "date:desc", label: "Plus récents" },
  { value: "date:asc", label: "Plus anciens" },
  { value: "pnl:desc", label: "Meilleur P&L" },
  { value: "pnl:asc", label: "Pire P&L" },
  { value: "r:desc", label: "Meilleur RR" },
  { value: "r:asc", label: "Pire RR" },
];

function TradesInner() {
  const { data, trader, period, setPeriod, accountFilter } = useTrackRecord();
  const params = useSearchParams();
  const { openNewTrade, openEditPosition, setClosingPositionId, openTradeSheet } = useUI();
  const { trades } = useFilteredTrades();
  const accountName = (p: { traderId: string; accountId?: string }) => {
    const tr = data.traders.find((t) => t.id === p.traderId);
    return (tr && accountsOf(tr).find((a) => a.id === (p.accountId ?? MAIN))?.name) ?? "—";
  };
  // Filtres et tri mémorisés entre deux visites (par membre)
  const [view, setView] = usePersistentState<"essential" | "detailed" | "gallery">("tr-trades-view", "essential", isOneOf("essential", "detailed", "gallery"));
  const [q, setQ] = usePersistentState(`tr-trades-q-${trader}`, "", (v): v is string => typeof v === "string");
  const [pairs, setPairs] = usePersistentState<string[]>(`tr-trades-pairs-${trader}`, [], isStringArray);
  const [setups, setSetups] = usePersistentState<string[]>(`tr-trades-setups-${trader}`, [], isStringArray);
  const [results, setResults] = usePersistentState<Result[]>(`tr-trades-results-${trader}`, [], isStringArray as (v: unknown) => v is Result[]);
  const [sort, setSort] = usePersistentState<{ key: SortKey; dir: "asc" | "desc" }>(
    "tr-trades-sort",
    { key: "date", dir: "desc" },
    (v): v is { key: SortKey; dir: "asc" | "desc" } =>
      !!v && typeof v === "object" && ["date", "pnl", "r"].includes((v as { key: string }).key) && ["asc", "desc"].includes((v as { dir: string }).dir),
  );
  // Nombre de trades dépliés : sans lui, on ne pourrait pas revenir au même endroit de la liste
  const [limit, setLimit] = usePersistentState<number>(`tr-trades-limit-${trader}`, PAGE, (v): v is number => typeof v === "number" && v >= PAGE, "session");

  // Lien « Voir les trades » depuis une stratégie : /trades?setup=Nom
  useEffect(() => {
    const s = params.get("setup");
    if (s) {
      setSetups([s]);
      setPeriod("all");
    }
  }, [params, setPeriod]);

  // Paires suivies (Paramètres), puis celles d'anciens trades hors liste
  const usedPairs = useMemo(() => [...new Set([...data.pairs, ...trades.map((t) => t.pair)])], [data.pairs, trades]);
  const usedSetups = useMemo(() => [...new Set(trades.map((t) => t.setup).filter(Boolean))].sort(), [trades]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = trades.filter((t) => {
      if (pairs.length && !pairs.includes(t.pair)) return false;
      if (setups.length && !setups.includes(t.setup)) return false;
      if (results.length) {
        const r: Result = t.pnl > 0 ? "win" : t.pnl < 0 ? "loss" : "be";
        if (!results.includes(r)) return false;
      }
      if (needle) {
        const hay = `${t.pair} ${t.setup} ${t.notes} ${t.tags.join(" ")} ${SESSION_LABELS[t.session]}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const mul = sort.dir === "desc" ? -1 : 1;
    return list.sort((a, b) => mul * (sort.key === "date" ? a.date.localeCompare(b.date) : a[sort.key] - b[sort.key]));
  }, [trades, q, pairs, setups, results, sort]);

  const openPos = useMemo(
    () => filterAccount(data.openPositions.filter((p) => p.traderId === trader), accountFilter).sort((a, b) => b.date.localeCompare(a.date)),
    [data.openPositions, trader, accountFilter],
  );
  const m = useMemo(() => computeMetrics(filtered), [filtered]);
  const activeFilters = pairs.length + setups.length + results.length + (q ? 1 : 0);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }));

  return (
    <>
      <PageHeader title="Trade log" subtitle={`${data.trades.filter((t) => t.traderId === trader).length} trades au total · ${data.traders.find((t) => t.id === trader)!.name}`} period={false} newTrade accountMenu />

      {openPos.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-500 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-orange-500" />
            </span>
            Trades en cours <span className="tabular font-normal">· {openPos.length}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {openPos.map((p) => (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => openTradeSheet(p.id)}
                onKeyDown={(e) => e.key === "Enter" && openTradeSheet(p.id)}
                className="group flex items-center gap-3 rounded-xl border border-orange-500/25 bg-card p-3.5 shadow-[inset_3px_0_0_rgb(249_115_22/0.7)] transition-all hover:-translate-y-0.5 hover:border-orange-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold">{p.pair}</span>
                    <Badge variant={p.direction}>{p.direction === "long" ? "Long" : "Short"}</Badge>
                    {p.timeframe && <span className="text-[11px] text-muted-foreground">{p.timeframe}</span>}
                  </div>
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    Ouvert {formatDistanceToNowStrict(parseISO(p.date), { locale: fr, addSuffix: true })} · {fdate(p.date, "d MMM · HH:mm")}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                    Compte : <span className="font-medium text-foreground">{accountName(p)}</span>
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 text-muted-foreground"
                  aria-label="Modifier"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditPosition(p);
                  }}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setClosingPositionId(p.id);
                  }}
                >
                  Clôturer
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input placeholder="Rechercher paire, note…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <FilterPill label="Paire" options={usedPairs.map((p) => ({ value: p, label: p }))} selected={pairs} onChange={setPairs} />
        <FilterPill
          label="Résultat"
          options={(Object.keys(RESULT_LABELS) as Result[]).map((r) => ({ value: r, label: RESULT_LABELS[r] }))}
          selected={results}
          onChange={(v) => setResults(v as Result[])}
        />
        <FilterPill
          label="Période"
          single
          options={(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
          selected={[period]}
          onChange={(v) => setPeriod((v[0] as PeriodFilter) ?? "all")}
          isDefault={period === "all"}
        />
        {/* Le tableau se trie par ses en-têtes ; la galerie n'en a pas */}
        {view === "gallery" && (
          <FilterPill
            label="Tri"
            single
            options={SORTS}
            selected={[`${sort.key}:${sort.dir}`]}
            onChange={([v]) => {
              const [key, dir] = v.split(":") as [SortKey, "asc" | "desc"];
              setSort({ key, dir });
            }}
            isDefault={sort.key === "date" && sort.dir === "desc"}
          />
        )}
        {activeFilters > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              setPairs([]);
              setSetups([]);
              setResults([]);
            }}
          >
            Réinitialiser
          </Button>
        )}
        <Segmented
          className="ml-auto"
          aria-label="Affichage des trades"
          value={view}
          onChange={setView}
          options={[
            { value: "essential", label: "Essentiel" },
            { value: "detailed", label: "Détaillé" },
            { value: "gallery", label: "Galerie" },
          ]}
        />
      </div>

      <Card className="overflow-hidden">
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
            <span>
              <span className="tabular font-semibold text-foreground">{filtered.length}</span> trades
            </span>
            <span>
              P&L <span className={cn("tabular font-semibold", pnlClass(m.netPnl))}>{money(m.netPnl, data.currency, { sign: true })}</span>
            </span>
            <span>
              Winrate <span className="tabular font-semibold text-foreground">{pct(m.winrate)}</span>
            </span>
            <span>
              Total <span className={cn("tabular font-semibold", pnlClass(m.totalR))}>{num(m.totalR, 1)}R</span>
            </span>
          </div>
        )}
        {filtered.length === 0 && (openPos.length === 0 || view === "gallery") ? (
          data.trades.length === 0 ? (
            <EmptyState
              title="Aucun trade pour l'instant"
              description="Chaque trade enregistré alimente le dashboard, le calendrier et les stats."
              action={<Button onClick={() => openNewTrade()}>Ajoute ton premier trade</Button>}
            />
          ) : (
            <EmptyState title="Aucun trade ne correspond" description="Essaie d'élargir la période ou de retirer des filtres." />
          )
        ) : (
          <>
            {view === "gallery" ? (
              <TradeGallery trades={filtered.slice(0, limit)} />
            ) : (
              <TradeTable trades={filtered.slice(0, limit)} sort={sort} onSort={onSort} detailed={view === "detailed"} />
            )}
            {filtered.length > limit && (
              <div className="flex justify-center border-t p-3">
                <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                  Afficher {Math.min(PAGE, filtered.length - limit)} de plus
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}

export default function TradesPage() {
  return (
    <Suspense>
      <TradesInner />
    </Suspense>
  );
}
