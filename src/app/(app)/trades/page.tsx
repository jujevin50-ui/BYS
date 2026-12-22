"use client";

import { Pencil, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { AccountMenu, PageHeader } from "@/components/app/page-header";
import { useUI } from "@/components/app/ui-state";
import { FilterPill } from "@/components/trades/filter-pill";
import { TradeGallery } from "@/components/trades/trade-gallery";
import { TradeList, type SortKey } from "@/components/trades/trade-list";
import { TradeSidePanel } from "@/components/trades/trade-sheet";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, num, pct, pnlClass } from "@/lib/format";
import { DirectionTag } from "@/components/ui/direction";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { useFilteredTrades, useMediaQuery } from "@/lib/hooks";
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
  const { openNewTrade, openEditPosition, setClosingPositionId, openTradeSheet, closeTradeSheet, sheetTradeId, setSheetDocked } = useUI();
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

  // Fiche à côté de la liste quand la place le permet (la vue détaillée a besoin de toute la largeur)
  const wide = useMediaQuery("(min-width: 1280px)");
  const docked = wide && view !== "detailed";
  useEffect(() => {
    setSheetDocked(docked);
    return () => setSheetDocked(false);
  }, [docked, setSheetDocked]);
  // En quittant la page ou en changeant de membre, la fiche ne suit pas
  useEffect(() => closeTradeSheet, [closeTradeSheet]);

  return (
    <div className="flex items-start gap-6">
      <div className="min-w-0 flex-1">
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
            <h2 className="border-b pb-2 text-[13px] font-medium">
              Trades en cours <span className="tabular font-normal text-muted-foreground">{openPos.length}</span>
            </h2>
            <ul>
              {openPos.map((p) => (
                <li
                  key={p.id}
                  tabIndex={0}
                  data-selected={sheetTradeId === p.id || undefined}
                  onClick={() => openTradeSheet(p.id)}
                  onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openTradeSheet(p.id)}
                  className="flex cursor-default items-center gap-3 border-b border-border/60 py-2 pl-3 transition-colors hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none data-[selected]:bg-info/[0.09]"
                >
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-info" />
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5 text-[12px] text-muted-foreground">
                    <span className="flex items-center gap-2.5">
                      <span className="text-[13px] font-medium text-foreground">{p.pair}</span>
                      <DirectionTag value={p.direction} />
                      {p.timeframe && <span className="text-cat">{p.timeframe}</span>}
                    </span>
                    <span>
                      Ouvert {formatDistanceToNowStrict(parseISO(p.date), { locale: fr, addSuffix: true })} · {fdate(p.date, "d MMM · HH:mm")}
                    </span>
                    <span className="truncate">{accountName(p)}</span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 shrink-0 text-muted-foreground"
                    aria-label="Modifier"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditPosition(p);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mr-2 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setClosingPositionId(p.id);
                    }}
                  >
                    Clôturer
                  </Button>
                </li>
              ))}
            </ul>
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
            onChange={(v) => {
              // La vue détaillée prend toute la largeur : la fiche ouverte à côté se ferme au lieu de la recouvrir
              if (v === "detailed") closeTradeSheet();
              setView(v);
            }}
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
      </div>
      {docked && <TradeSidePanel />}
    </div>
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
