"use client";

import * as Popover from "@radix-ui/react-popover";
import { Command as Cmdk } from "cmdk";
import { Check, ChevronDown, Plus } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export type ComboOption = { value: string; label?: React.ReactNode; hint?: string; group?: string };

/**
 * Menu déroulant avec recherche. `creatable` : on peut taper une valeur qui n'est pas dans la liste.
 */
export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder = "Choisir…",
  creatable = true,
  upper = false,
  className,
  required,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: (string | ComboOption)[];
  placeholder?: string;
  creatable?: boolean;
  upper?: boolean;
  className?: string;
  required?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const opts: ComboOption[] = React.useMemo(() => {
    const seen = new Set<string>();
    return options
      .map((o) => (typeof o === "string" ? { value: o } : o))
      .filter((o) => o.value !== "" || o.label)
      .filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)));
  }, [options]);
  const current = opts.find((o) => o.value === value);
  const typed = upper ? q.trim().toUpperCase() : q.trim();
  const exists = opts.some((o) => o.value.toLowerCase() === typed.toLowerCase());
  const groups = [...new Set(opts.map((o) => o.group ?? ""))];
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };

  return (
    <Popover.Root open={open} onOpenChange={(o) => (setOpen(o), o || setQ(""))}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-required={required}
          className={cn(
            "flex h-8 w-full items-center justify-between gap-2 rounded-md border bg-card px-2.5 text-left text-[13px] shadow-sm transition-colors hover:border-foreground/20 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 data-[state=open]:border-ring",
            className,
          )}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value ? current?.label ?? value : placeholder}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-[60] w-[calc(var(--radix-popover-trigger-width)/var(--app-zoom,1))] min-w-[200px] overflow-hidden rounded-lg border bg-popover shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Cmdk loop>
            {(opts.length > 7 || creatable) && (
              <Cmdk.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                placeholder={creatable ? "Rechercher ou saisir…" : "Rechercher…"}
                className={cn("h-8 w-full border-b bg-transparent px-2.5 text-[13px] outline-none placeholder:text-muted-foreground", upper && "uppercase placeholder:normal-case")}
              />
            )}
            <Cmdk.List className="max-h-64 overflow-y-auto p-1 scrollbar-thin">
              <Cmdk.Empty className="px-2 py-3 text-center text-[12px] text-muted-foreground">{creatable ? "Entrée pour ajouter" : "Aucun choix"}</Cmdk.Empty>
              {groups.map((g) => (
                <Cmdk.Group
                  key={g}
                  heading={g || undefined}
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                  {opts
                    .filter((o) => (o.group ?? "") === g)
                    .map((o) => (
                      <Cmdk.Item
                        key={o.value || "__empty"}
                        value={`${o.value} ${typeof o.label === "string" ? o.label : ""}`}
                        onSelect={() => pick(o.value)}
                        className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-[13px] data-[selected=true]:bg-accent"
                      >
                        <Check className={cn("size-3.5 shrink-0", o.value === value ? "opacity-100" : "opacity-0")} />
                        <span className="truncate">{o.label ?? o.value}</span>
                        {o.hint && <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{o.hint}</span>}
                      </Cmdk.Item>
                    ))}
                </Cmdk.Group>
              ))}
              {creatable && typed && !exists && (
                <Cmdk.Item value={`__create ${typed}`} onSelect={() => pick(typed)} className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-primary data-[selected=true]:bg-accent">
                  <Plus className="size-3.5" /> Ajouter « {typed} »
                </Cmdk.Item>
              )}
            </Cmdk.List>
          </Cmdk>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export const TIMEFRAMES = ["M1", "M3", "M5", "M15", "M30", "H1", "H2", "H4", "D1", "W1"];
export const COMMON_PAIRS = [
  "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
  "EURGBP", "EURJPY", "GBPJPY", "EURCHF", "AUDJPY", "EURAUD", "GBPAUD", "CADJPY", "CHFJPY",
  "XAUUSD", "XAGUSD", "US30", "NAS100", "SPX500", "GER40", "BTCUSD",
];
/** Valeurs déjà utilisées d'abord (les plus fréquentes), puis la liste par défaut */
export function byUsage(used: (string | undefined)[], defaults: string[] = []): string[] {
  const n = new Map<string, number>();
  for (const u of used) if (u && u.trim()) n.set(u.trim(), (n.get(u.trim()) ?? 0) + 1);
  return [...[...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k), ...defaults];
}
