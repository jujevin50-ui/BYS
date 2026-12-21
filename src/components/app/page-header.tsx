"use client";

import { CalendarRange, ChevronDown, Plus, Users, Wallet } from "lucide-react";
import { accountsOf } from "@/lib/accounts";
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

/** Filtre de compte du membre actif (Stats, Calendrier, Trade log) */
export function AccountMenu() {
  const { data, trader, accountFilter, setAccountFilter } = useTrackRecord();
  const me = data.traders.find((t) => t.id === trader)!;
  const accounts = accountsOf(me);
  const current = accountFilter === "all" ? "Tous les comptes" : accounts.find((a) => a.id === accountFilter)?.label ?? "Tous les comptes";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">
          <Wallet className="text-muted-foreground" />
          {current}
          <ChevronDown className="!size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Compte</DropdownMenuLabel>
        <DropdownMenuCheckItem checked={accountFilter === "all"} onSelect={() => setAccountFilter("all")}>
          Tous les comptes
        </DropdownMenuCheckItem>
        <DropdownMenuSeparator />
        {accounts.map((a) => (
          <DropdownMenuCheckItem key={a.id} checked={accountFilter === a.id} onSelect={() => setAccountFilter(a.id)}>
            {a.label}
          </DropdownMenuCheckItem>
        ))}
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
      <Kbd className="ml-1 border-white/25 bg-white/15 text-primary-foreground">N</Kbd>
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
