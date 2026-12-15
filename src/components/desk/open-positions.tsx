"use client";

import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { MoreHorizontal, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { riskAmount } from "@/lib/account";
import { useTrackRecord } from "@/lib/data/store";
import { money } from "@/lib/format";
import type { TraderFilter } from "@/lib/types";

/**
 * Trades en cours (positions ouvertes) d'un membre (par défaut le membre actif), ou des deux
 * sur le Dashboard en vue binôme. Seul le membre actif peut gérer ses propres positions.
 */
export function OpenPositions({ compact = false, scope, title, bare = false }: { compact?: boolean; scope?: TraderFilter; title?: string; bare?: boolean }) {
  const { data, trader: me, deletePosition } = useTrackRecord();
  const trader = scope ?? me;
  const canAdd = trader === me;
  const { setClosingPositionId, openEditPosition, openNewTrade } = useUI();
  const router = useRouter();
  const list = data.openPositions
    .filter((p) => trader === "all" || p.traderId === trader)
    .sort((a, b) => b.date.localeCompare(a.date));
  const names = Object.fromEntries(data.traders.map((t) => [t.id, t.name]));
  const totalRisk = list.reduce((s, p) => s + riskAmount(data.traders.find((t) => t.id === p.traderId)!, data.trades), 0);

  if (bare)
    return (
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {list.length > 0 && <span className="size-1.5 animate-pulse rounded-full bg-orange-500" />}
          En cours <span className="tabular font-normal">· {list.length}</span>
        </h3>
        {list.length === 0 ? (
          <p className="text-[13px] text-muted-foreground/70">Aucune position ouverte</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
                <span className="font-semibold">{p.pair}</span>
                <Badge variant={p.direction}>{p.direction === "long" ? "Long" : "Short"}</Badge>
                <span className="truncate text-xs text-muted-foreground">{p.setup}</span>
                <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                  {formatDistanceToNowStrict(parseISO(p.date), { locale: fr })}
                </span>
                {p.traderId === me && (
                  <Button size="sm" variant="secondary" onClick={() => setClosingPositionId(p.id)}>
                    Clôturer
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          {title ?? "Trades en cours"}
          {list.length > 0 && (
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-500 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-orange-500" />
            </span>
          )}
        </span>
      }
      subtitle={
        list.length
          ? `${list.length} position${list.length > 1 ? "s" : ""} ouverte${list.length > 1 ? "s" : ""} · ${money(totalRisk, data.currency)} en risque`
          : "Aucune position ouverte"
      }
      contentClassName="px-0 pb-1"
      actions={
        compact ? (
          <Button variant="ghost" size="sm" onClick={() => router.push("/desk")}>
            Desk
          </Button>
        ) : canAdd ? (
          <Button variant="secondary" size="sm" onClick={() => openNewTrade(undefined, { mode: "open" })}>
            <Plus /> Position
          </Button>
        ) : undefined
      }
    >
      {list.length === 0 ? (
        <EmptyState
          compact
          title="Rien en cours"
          description={canAdd ? "Ouvre une position, ou déclenche-la depuis une fiche d'analyse." : undefined}
          action={
            canAdd ? (
              <Button size="sm" onClick={() => openNewTrade(undefined, { mode: "open" })}>
                Ouvrir une position
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b text-[11px] text-muted-foreground">
                <th className="h-8 pl-4 text-left font-medium">Paire</th>
                <th className="px-3 text-left font-medium">Sens</th>
                {!compact && <th className="hidden px-3 text-left font-medium md:table-cell">Stratégie</th>}
                <th className="px-3 text-right font-medium">Ouvert</th>
                <th className="w-px px-3 pr-4" />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                  <td className="py-2.5 pl-4">
                    <span className="flex items-center gap-2 font-medium">
                      {trader === "all" && <TraderDot id={p.traderId} />}
                      {p.pair}
                      {trader === "all" && <span className="hidden text-xs font-normal text-muted-foreground lg:inline">{names[p.traderId]}</span>}
                    </span>
                  </td>
                  <td className="px-3">
                    <Badge variant={p.direction}>{p.direction === "long" ? "Long" : "Short"}</Badge>
                  </td>
                  {!compact && <td className="hidden px-3 text-muted-foreground md:table-cell">{p.setup || "—"}</td>}
                  <td className="whitespace-nowrap px-3 text-right text-xs text-muted-foreground">
                    {formatDistanceToNowStrict(parseISO(p.date), { locale: fr })}
                  </td>
                  <td className="px-3 pr-4">
                    {p.traderId === me && (
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setClosingPositionId(p.id)}>
                        Clôturer
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger aria-label="Options" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                          <MoreHorizontal className="size-4" strokeWidth={1.75} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => openEditPosition(p)}>Modifier</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => confirm("Supprimer cette position sans l'enregistrer ?") && deletePosition(p.id)}>
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
