"use client";

import { CalendarRange, ChevronDown, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/command";
import { useTrackRecord } from "@/lib/data/store";
import { PERIOD_LABELS, type PeriodFilter } from "@/lib/types";
import { TraderDot } from "./trader-avatar";
import { useUI } from "./ui-state";

const PERIOD_SHORT: Record<PeriodFilter, string> = {
  "7d": "7 jours",
  "30d": "30 jours",
  "90d": "90 jours",
  ytd: "Année",
  all: "Tout",
};

export function PeriodMenu() {
  const { period, setPeriod } = useTrackRecord();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          <CalendarRange className="text-muted-foreground" />
          {PERIOD_SHORT[period]}
          <ChevronDown className="!size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Période</DropdownMenuLabel>
        {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((p) => (
          <DropdownMenuCheckItem key={p} checked={p === period} onSelect={() => setPeriod(p)}>
            {PERIOD_LABELS[p]}
          </DropdownMenuCheckItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TraderMenu() {
  const { trader, setTrader, data } = useTrackRecord();
  const current = trader === "all" ? "Binôme" : data.traders.find((t) => t.id === trader)?.name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          {trader === "all" ? <Users className="text-muted-foreground" /> : <TraderDot id={trader} />}
          <span className="text-muted-foreground">Espace :</span> {current}
          <ChevronDown className="!size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Espace de travail</DropdownMenuLabel>
        <DropdownMenuCheckItem checked={trader === "all"} onSelect={() => setTrader("all")}>
          <Users className="text-muted-foreground" />
          Binôme (les deux)
        </DropdownMenuCheckItem>
        <DropdownMenuSeparator />
        {data.traders.map((t) => (
          <DropdownMenuCheckItem key={t.id} checked={trader === t.id} onSelect={() => setTrader(t.id)}>
            <TraderDot id={t.id} />
            {t.name}
          </DropdownMenuCheckItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NewTradeButton({ defaultDate }: { defaultDate?: Date }) {
  const { openNewTrade } = useUI();
  return (
    <Button onClick={() => openNewTrade(defaultDate)}>
      <Plus />
      Trade
      <Kbd className="ml-1 border-white/25 bg-white/15 text-primary-foreground">N</Kbd>
    </Button>
  );
}

export function PageHeader({
  title,
  subtitle,
  period = true,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Affiche le sélecteur de période (l'espace trader est toujours affiché) */
  period?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-5">
      <div className="min-w-0">
        <h1 className="truncate text-[22px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {period && <PeriodMenu />}
        <div className="hidden md:block">
          <TraderMenu />
        </div>
        <NewTradeButton />
      </div>
    </div>
  );
}
