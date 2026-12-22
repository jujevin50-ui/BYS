"use client";

import { CalendarRange, ChevronDown, Plus, Users, Wallet } from "lucide-react";
import { Fragment } from "react";
import { accountOptions } from "@/lib/accounts";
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
import { cn } from "@/lib/utils";
import { PERIOD_LABELS, type PeriodFilter } from "@/lib/types";
import { TraderDot } from "./trader-avatar";
import { filterTriggerClass } from "@/components/trades/filter-pill";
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

/** Filtre de compte de la page (chaque page garde le sien) */
export function AccountMenu({ size, bar }: { size?: "sm"; /** Intégré à une barre de filtres */ bar?: boolean }) {
  const { data, accountFilter, accountScope, setAccountFilter } = useTrackRecord();
  const options = accountOptions(data.traders, accountScope);
  const current = options.find((o) => o.value === accountFilter);
  const both = accountScope === "all";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {bar ? (
          <button type="button" aria-label="Filtrer par compte" className={filterTriggerClass}>
            Compte <span className={cn("max-w-[160px] truncate font-medium", current ? "text-info" : "text-foreground")}>{current?.label ?? "Tous"}</span>
            <ChevronDown className="size-3" />
          </button>
        ) : (
        <Button variant="secondary" size={size} aria-label="Filtrer par compte">
          {both && current ? <TraderDot id={current.trader.id} /> : <Wallet className="text-muted-foreground" />}
          <span className="max-w-[180px] truncate">{current?.label ?? "Tous les comptes"}</span>
          <ChevronDown className="!size-3.5 text-muted-foreground" />
        </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Compte</DropdownMenuLabel>
        <DropdownMenuCheckItem checked={!current} onSelect={() => setAccountFilter("all")}>
          Tous les comptes
        </DropdownMenuCheckItem>
        {data.traders.map((t) => {
          const own = options.filter((o) => o.trader.id === t.id);
          if (!own.length) return null;
          return (
            <Fragment key={t.id}>
              <DropdownMenuSeparator />
              {both && <DropdownMenuLabel>{t.name}</DropdownMenuLabel>}
              {own.map((o) => (
                <DropdownMenuCheckItem key={o.value} checked={o.value === accountFilter} onSelect={() => setAccountFilter(o.value)}>
                  {both && <TraderDot id={t.id} />}
                  {o.label}
                </DropdownMenuCheckItem>
              ))}
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Filtre de membre du Dashboard (le seul filtre de membre dans une page). */
export function DashboardScopeMenu() {
  const { dashboardScope: scope, setDashboardScope, data } = useTrackRecord();
  const current = scope === "all" ? "Binôme" : data.traders.find((t) => t.id === scope)?.name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          {scope === "all" ? <Users className="text-muted-foreground" /> : <TraderDot id={scope} />}
          <span className="text-muted-foreground">Vue :</span> {current}
          <ChevronDown className="!size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Afficher</DropdownMenuLabel>
        <DropdownMenuCheckItem checked={scope === "all"} onSelect={() => setDashboardScope("all")}>
          <Users className="text-muted-foreground" />
          Binôme (les deux)
        </DropdownMenuCheckItem>
        <DropdownMenuSeparator />
        {data.traders.map((t) => (
          <DropdownMenuCheckItem key={t.id} checked={scope === t.id} onSelect={() => setDashboardScope(t.id)}>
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
      <Kbd className="ml-1 hidden md:inline-flex border-white/25 bg-white/15 text-primary-foreground">N</Kbd>
    </Button>
  );
}

export function PageHeader({
  title,
  subtitle,
  period = true,
  scopeMenu = false,
  newTrade = false,
  accountMenu = false,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Affiche le sélecteur de période */
  period?: boolean;
  /** Filtre binôme / membre : uniquement sur le Dashboard */
  scopeMenu?: boolean;
  /** Bouton « + Trade » : uniquement dans le Trade log */
  newTrade?: boolean;
  /** Filtre de compte */
  accountMenu?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-6">
      <div className="min-w-0">
        <h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-1 truncate text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {accountMenu && <AccountMenu />}
        {period && <PeriodMenu />}
        {scopeMenu && <DashboardScopeMenu />}
        {newTrade && <NewTradeButton />}
      </div>
    </div>
  );
}
