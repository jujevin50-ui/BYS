"use client";

import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Filtre en pilule : multi-sélection (ou simple avec `single`). */
export function FilterPill({
  label,
  options,
  selected,
  onChange,
  single,
  isDefault,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
  single?: boolean;
  isDefault?: boolean;
}) {
  const active = single ? !isDefault : selected.length > 0;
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
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          active ? "border-primary/30 bg-primary/10 text-primary" : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        {label}
        {active && summary && <span className="max-w-[120px] truncate font-semibold">: {summary}</span>}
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
