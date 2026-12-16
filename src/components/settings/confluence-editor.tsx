"use client";

import { HoldButton } from "@/components/ui/hold-button";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Confluence } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

function Points({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex h-7 shrink-0 items-center rounded-md border bg-card">
      <button type="button" aria-label="Moins un point" onClick={() => onChange(value - 1)} className="flex h-full w-6 items-center justify-center text-muted-foreground hover:text-foreground">
        <Minus className="size-3" strokeWidth={2} />
      </button>
      <span className={cn("w-7 text-center text-[12px] font-semibold tabular", value > 0 ? "text-primary" : value < 0 ? "text-loss" : "text-muted-foreground")}>
        {value > 0 ? `+${value}` : value}
      </span>
      <button type="button" aria-label="Plus un point" onClick={() => onChange(value + 1)} className="flex h-full w-6 items-center justify-center text-muted-foreground hover:text-foreground">
        <Plus className="size-3" strokeWidth={2} />
      </button>
    </div>
  );
}

function Row({ c, onChange, onDelete }: { c: Confluence; onChange: (c: Confluence) => void; onDelete: () => void }) {
  const [label, setLabel] = useState(c.label);
  useEffect(() => setLabel(c.label), [c.label]);
  return (
    <li className="flex items-center gap-2 py-1.5">
      <input
        aria-label="Nom de la confluence"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={() => label.trim() && label.trim() !== c.label && onChange({ ...c, label: label.trim() })}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="h-7 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[13px] outline-none hover:bg-accent/60 focus:bg-card focus:ring-1 focus:ring-ring/40"
      />
      <Points value={c.points} onChange={(points) => onChange({ ...c, points })} />
      <HoldButton variant="ghost" size="icon-sm" aria-label={`Supprimer ${c.label}`} onConfirm={onDelete} className="text-muted-foreground hover:text-loss">
        <Trash2 className="size-3.5" strokeWidth={1.75} />
      </HoldButton>
    </li>
  );
}

/** Liste des confluences d'un trader avec leurs points (le score du setup en est la somme). */
export function ConfluenceEditor({ value, onChange }: { value: Confluence[]; onChange: (v: Confluence[]) => void }) {
  const [label, setLabel] = useState("");
  const [points, setPoints] = useState(1);
  const max = value.reduce((s, c) => s + Math.max(0, c.points), 0);
  const add = () => {
    if (!label.trim()) return;
    onChange([...value, { id: uid("c"), label: label.trim(), points }]);
    setLabel("");
    setPoints(1);
  };
  return (
    <div className="w-full space-y-2">
      {value.length > 0 && (
        <ul className="divide-y divide-border/60">
          {value.map((c) => (
            <Row
              key={c.id}
              c={c}
              onChange={(n) => onChange(value.map((x) => (x.id === c.id ? n : x)))}
              onDelete={() => onChange(value.filter((x) => x.id !== c.id))}
            />
          ))}
        </ul>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ajouter une confluence…" className="h-7 flex-1 text-[13px]" />
        <Points value={points} onChange={setPoints} />
        <Button type="submit" size="sm" variant="secondary" disabled={!label.trim()}>
          Ajouter
        </Button>
      </form>
      <p className="text-[11px] text-muted-foreground">
        Score maximum : <span className="font-medium tabular text-foreground">{max}</span> points. Une confluence négative (ex : « contre-tendance ») retire des points.
      </p>
    </div>
  );
}
