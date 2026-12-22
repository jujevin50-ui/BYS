"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuCheckItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
/** Déclencheur d'un filtre de barre : libellé discret, valeur choisie en clair */
export const filterTriggerClass =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

/** Filtre de barre : multi-sélection (ou simple avec `single`). */
export function FilterPill({
  label,
  options,
  selected,
  onChange,
  single,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
  single?: boolean;
}) {
  const active = !single && selected.length > 0;
  const summary = single
    ? options.find((o) => o.value === selected[0])?.label
    : selected.length === 1
      ? options.find((o) => o.value === selected[0])?.label
      : selected.length > 1
        ? `${selected.length}`
        : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={filterTriggerClass}
      >
        {label}
        {(single || active) && summary && <span className={cn("max-w-[160px] truncate font-medium", active ? "text-info" : "text-foreground")}>{summary}</span>}
        <ChevronDown className="size-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
        {options.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <DropdownMenuCheckItem
              key={o.value}
              checked={checked}
              onSelect={(e) => {
                if (!single) e.preventDefault(); // garde le menu ouvert en multi-sélection
                onChange(single ? [o.value] : checked ? selected.filter((s) => s !== o.value) : [...selected, o.value]);
              }}
            >
              {o.label}
            </DropdownMenuCheckItem>
          );
        })}
        {!single && selected.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange([])}>Effacer</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
