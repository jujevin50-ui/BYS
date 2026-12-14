"use client";

import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useUI } from "@/components/app/ui-state";
import { FilterPill } from "@/components/trades/filter-pill";
import { TradeTable, type SortKey } from "@/components/trades/trade-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { useFilteredTrades } from "@/lib/hooks";
import { filterAccount } from "@/lib/accounts";
import { computeMetrics } from "@/lib/stats";
import { PERIOD_LABELS, SESSION_LABELS, type PeriodFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

type Result = "win" | "loss" | "be";
const RESULT_LABELS: Record<Result, string> = { win: "Gagnants", loss: "Perdants", be: "Break-even" };
const PAGE = 50;

function TradesInner() {
  const { data, trader, period, setPeriod, accountFilter } = useTrackRecord();
  const params = useSearchParams();
  const { openNewTrade } = useUI();
  const { trades } = useFilteredTrades(undefined, { byAccount: true });
  const [q, setQ] = useState("");
  const [pairs, setPairs] = useState<string[]>([]);
  const [setups, setSetups] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [limit, setLimit] = useState(PAGE);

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

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input placeholder="Rechercher paire, setup, note, tag…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <FilterPill label="Paire" options={usedPairs.map((p) => ({ value: p, label: p }))} selected={pairs} onChange={setPairs} />
        <FilterPill label="Stratégie" options={usedSetups.map((p) => ({ value: p, label: p }))} selected={setups} onChange={setSetups} />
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
        {filtered.length === 0 && openPos.length === 0 ? (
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
            <TradeTable trades={filtered.slice(0, limit)} open={openPos} sort={sort} onSort={onSort} />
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
