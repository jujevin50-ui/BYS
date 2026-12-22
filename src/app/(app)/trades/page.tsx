"use client";

import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { AccountMenu, PageHeader } from "@/components/app/page-header";
import { useUI } from "@/components/app/ui-state";
import { LiveHead, LiveTrades } from "@/components/desk/open-positions";
import { FilterPill } from "@/components/trades/filter-pill";
import { TradeGallery } from "@/components/trades/trade-gallery";
import { TradeList, type SortKey } from "@/components/trades/trade-list";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { useFilteredTrades } from "@/lib/hooks";
import { filterAccount } from "@/lib/accounts";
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
  const { openNewTrade, closeTradeSheet, setSheetOrder } = useUI();
  const { trades } = useFilteredTrades();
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

  // La fiche passe d'un trade à l'autre dans l'ordre de la liste
  useEffect(() => {
    setSheetOrder(filtered.map((t) => t.id));
    return () => setSheetOrder([]);
  }, [filtered, setSheetOrder]);
  // En quittant la page ou en changeant de membre, la fiche ne suit pas
  useEffect(() => closeTradeSheet, [closeTradeSheet]);

  return (
    <>
      <PageHeader
        title="Trade log"
        subtitle={`${data.trades.filter((t) => t.traderId === trader).length} trades au total · ${data.traders.find((t) => t.id === trader)!.name}`}
        period={false}
        newTrade
      />

      <section aria-label="Résumé" className="flex flex-wrap items-end gap-x-10 gap-y-4 pb-7">
        <div>
          <p className="text-[12px] text-muted-foreground">Net P&L · {PERIOD_LABELS[period]}</p>
          <p className={cn("num-hero mt-2 text-[36px]", pnlClass(m.netPnl))}>{money(m.netPnl, data.currency, { sign: true })}</p>
        </div>
        <dl className="flex gap-8">
          <Stat label="Trades">{filtered.length}</Stat>
          <Stat label="Winrate" className="text-info">{pct(m.winrate)}</Stat>
          <Stat label="Total R" className={pnlClass(m.totalR)}>{num(m.totalR, 1)}R</Stat>
        </dl>
      </section>

      {openPos.length > 0 && (
        <section className="pb-7">
          <LiveHead count={openPos.length} />
          <LiveTrades positions={openPos} />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 border-b pb-3">
        <div className="relative w-full sm:mr-2 sm:w-56">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input placeholder="Rechercher paire, note…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <FilterPill
          label="Période"
          single
          options={(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
          selected={[period]}
          onChange={(v) => setPeriod((v[0] as PeriodFilter) ?? "all")}
        />
        <AccountMenu bar />
        <FilterPill label="Paire" options={usedPairs.map((p) => ({ value: p, label: p }))} selected={pairs} onChange={setPairs} />
        <FilterPill
          label="Résultat"
          options={(Object.keys(RESULT_LABELS) as Result[]).map((r) => ({ value: r, label: RESULT_LABELS[r] }))}
          selected={results}
          onChange={(v) => setResults(v as Result[])}
        />
        {/* Le tableau se trie par ses en-têtes ; la galerie et le téléphone n'en ont pas */}
        <div className={cn(view !== "gallery" && "md:hidden")}>
          <FilterPill
            label="Tri"
            single
            options={SORTS}
            selected={[`${sort.key}:${sort.dir}`]}
            onChange={([v]) => {
              const [key, dir] = v.split(":") as [SortKey, "asc" | "desc"];
              setSort({ key, dir });
            }}
          />
        </div>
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
          className="ml-auto max-sm:w-full max-sm:[&>button]:flex-1"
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

      {filtered.length === 0 ? (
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
            <TradeList trades={filtered.slice(0, limit)} all={filtered} sort={sort} onSort={onSort} detailed={view === "detailed"} />
          )}
          {filtered.length > limit && (
            <div className="flex justify-center p-4">
              <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                Afficher {Math.min(PAGE, filtered.length - limit)} de plus
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Stat({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className={cn("tabular mt-1 text-[18px] font-medium", className)}>{children}</dd>
    </div>
  );
}

export default function TradesPage() {
  return (
    <Suspense>
      <TradesInner />
    </Suspense>
  );
}
