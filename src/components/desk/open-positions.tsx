"use client";

import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { MoreHorizontal, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Button } from "@/components/ui/button";
import { DirectionTag } from "@/components/ui/direction";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { HoldMenuItem } from "@/components/ui/hold-button";
import { riskAmount } from "@/lib/account";
import { MAIN, accountsOf, filterAccount } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money } from "@/lib/format";
import type { OpenPosition, TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Point bleu qui pulse : « en direct ». */
function LiveDot() {
  return (
    <span aria-hidden className="relative flex size-2 shrink-0">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-info opacity-60 motion-reduce:hidden" />
      <span className="relative inline-flex size-2 rounded-full bg-info" />
    </span>
  );
}

/** Titre d'une section de trades en cours, le même sur toutes les pages. */
export function LiveHead({ title = "Trades en cours", count, hint, children }: { title?: string; count: number; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1">
      {count > 0 && <LiveDot />}
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <span className={cn("tabular rounded-md px-1.5 py-0.5 text-[12px] font-semibold", count > 0 ? "bg-info/15 text-info" : "bg-muted text-muted-foreground")}>{count}</span>
      {hint && <span className="text-[12px] text-muted-foreground">{hint}</span>}
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

/**
 * Trades en cours, une carte bleue chacun : ils ressortent du reste de la page, où rien d'autre n'a ce fond.
 * Largeur plafonnée : une position seule ne s'étire pas sur toute la page.
 * Un clic ouvre la fiche ; seul le membre actif peut modifier ou clôturer ses propres positions.
 */
export function LiveTrades({ positions, showTrader, deletable, fill }: { positions: OpenPosition[]; showTrader?: boolean; /** Ajoute le menu avec la suppression */ deletable?: boolean; /** Les cartes prennent toute la largeur de leur colonne */ fill?: boolean }) {
  const { data, trader: me, deletePosition } = useTrackRecord();
  const { setClosingPositionId, openEditPosition, openTradeSheet, sheetTradeId } = useUI();

  return (
    <ul className={cn("grid gap-3", fill ? "grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))]" : "grid-cols-[repeat(auto-fill,minmax(min(100%,320px),420px))]")}>
      {positions.map((p) => {
        const owner = data.traders.find((t) => t.id === p.traderId)!;
        const account = accountsOf(owner).find((a) => a.id === (p.accountId ?? MAIN))?.name;
        return (
          <li
            key={p.id}
            tabIndex={0}
            data-selected={sheetTradeId === p.id || undefined}
            onClick={() => openTradeSheet(p.id)}
            onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openTradeSheet(p.id)}
            className="relative flex cursor-pointer flex-col gap-3 overflow-hidden rounded-xl border border-info/40 bg-card bg-gradient-to-r from-info/[0.16] to-info/[0.05] py-3.5 pl-5 pr-3.5 transition-colors before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-info hover:border-info/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[selected]:border-info"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-[18px] font-semibold leading-none tracking-tight">{p.pair}</span>
              <DirectionTag value={p.direction} />
              {p.timeframe && <span className="text-[12px] text-cat">{p.timeframe}</span>}
              <span className="tabular ml-auto whitespace-nowrap text-[14px] font-semibold text-info">
                <span className="sr-only">Ouvert depuis </span>
                {formatDistanceToNowStrict(parseISO(p.date), { locale: fr })}
              </span>
            </div>
            <div className="flex min-h-8 items-center gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
                {showTrader && (
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <TraderAvatar trader={owner} size={18} /> {owner.name}
                  </span>
                )}
                {p.setup && <span className="text-cat">{p.setup}</span>}
                <span className="tabular whitespace-nowrap">{fdate(p.date, "d MMM · HH:mm")}</span>
                <span className="truncate">{account ?? "—"}</span>
              </div>
              {p.traderId === me ? (
                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {deletable ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger aria-label="Options" className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                        <MoreHorizontal className="size-4" strokeWidth={1.75} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEditPosition(p)}>Modifier</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <HoldMenuItem onConfirm={() => deletePosition(p.id)} />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button size="icon" variant="ghost" className="size-8 text-muted-foreground" aria-label="Modifier" onClick={() => openEditPosition(p)}>
                      <Pencil className="size-3.5" />
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setClosingPositionId(p.id)}>
                    Clôturer
                  </Button>
                </div>
              ) : (
                <span className="shrink-0 text-[12px] text-muted-foreground">lecture seule</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Trades en cours du Dashboard : ceux du membre affiché, ou des deux en vue binôme. Rien à afficher sans position. */
export function OpenPositions({ scope }: { scope: TraderFilter }) {
  const { data, accountFilter } = useTrackRecord();
  const router = useRouter();
  const list = filterAccount(data.openPositions, accountFilter)
    .filter((p) => scope === "all" || p.traderId === scope)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return null;
  const totalRisk = list.reduce((s, p) => s + riskAmount(data.traders.find((t) => t.id === p.traderId)!, data.trades), 0);

  return (
    <section>
      <LiveHead count={list.length} hint={`${money(totalRisk, data.currency)} en risque`}>
        <Button variant="ghost" size="sm" onClick={() => router.push("/desk")}>
          Desk
        </Button>
      </LiveHead>
      <LiveTrades positions={list} showTrader={scope === "all"} deletable />
    </section>
  );
}
