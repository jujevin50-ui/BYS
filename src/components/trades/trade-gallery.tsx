"use client";

import { ImageOff, Images } from "lucide-react";
import { useMemo } from "react";
import { useUI } from "@/components/app/ui-state";
import { DirectionTag } from "@/components/ui/direction";
import { MAIN, accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { exitLabel, type Analysis, type Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Captures d'un trade, la principale en premier (mêmes sources que la fiche du trade). */
function shotsOf(t: Trade, linked?: Analysis): string[] {
  const an = t.analysis ?? linked?.detail;
  const all = [
    an?.cover,
    t.screenshot,
    linked?.screenshot,
    an?.entry.screenshot,
    an?.htf.screenshot,
    an?.ltf.screenshot,
    ...(an?.managementShots ?? []),
    an?.close?.screenshot,
  ];
  return [...new Set(all.filter((s): s is string => !!s))];
}

/** Trade log en galerie : une carte par trade, la capture d'abord. Un clic ouvre la fiche. */
export function TradeGallery({ trades }: { trades: Trade[] }) {
  const { data } = useTrackRecord();
  const { openTradeSheet, sheetTradeId } = useUI();
  const linked = useMemo(() => new Map(data.analyses.filter((a) => a.tradeId).map((a) => [a.tradeId!, a])), [data.analyses]);
  const accountNames = useMemo(
    () => new Map(data.traders.flatMap((t) => accountsOf(t).map((a) => [`${t.id}:${a.id}`, a.name] as const))),
    [data.traders],
  );

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-x-5 gap-y-7 pt-5">
      {trades.map((t) => {
        const shots = shotsOf(t, linked.get(t.id));
        const account = accountNames.get(`${t.traderId}:${t.accountId ?? MAIN}`);
        return (
          <li key={t.id} className="min-w-0">
            <button
              type="button"
              onClick={() => openTradeSheet(t.id)}
              className="group flex h-full w-full flex-col rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <span
                className={cn(
                  "relative block aspect-video w-full overflow-hidden rounded-lg border bg-muted transition-colors group-hover:border-foreground/25",
                  sheetTradeId === t.id && "border-foreground/50 group-hover:border-foreground/50",
                )}
              >
                {shots.length ? (
                  // Capture entière, jamais rognée : le bord droit du graphique est le plus utile
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shots[0]}
                    alt={`Capture du trade ${t.pair}`}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-contain"
                  />
                ) : (
                  <span className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground/60">
                    <ImageOff className="size-5" strokeWidth={1.5} />
                    <span className="text-[11px]">Pas de capture</span>
                  </span>
                )}
                {shots.length > 1 && (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white tabular">
                    <Images className="size-3" /> {shots.length}
                  </span>
                )}
              </span>
              <span className="flex flex-1 flex-col gap-1.5 pt-3">
                <span className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold">{t.pair}</span>
                  <DirectionTag value={t.direction} />
                  <span className={cn("ml-auto text-[14px] font-semibold tabular", pnlClass(t.pnl))}>{money(t.pnl, data.currency, { sign: true })}</span>
                </span>
                <span className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                  <span className="tabular">{fdate(t.date, "d MMM yy · HH:mm")}</span>
                  <span className={cn("font-medium tabular", pnlClass(t.r))}>{rMultiple(t.r)}</span>
                </span>
                <span className="flex items-center justify-between gap-3 text-[12px] text-muted-foreground">
                  <span className="truncate">{account ?? "—"}</span>
                  <span className="shrink-0">{exitLabel(t)}</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
