"use client";

import { GripVertical, Plus, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Liste éditable : ajout par Entrée, suppression au clic. Mode « chips » ou « lignes ». */
export function ListEditor({
  value,
  onChange,
  placeholder = "Ajouter…",
  variant = "chips",
  suggestions,
  transform = (v) => v.trim(),
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  variant?: "chips" | "rows";
  suggestions?: string[];
  transform?: (v: string) => string;
}) {
  const [draft, setDraft] = useState("");
  const listId = suggestions ? `le-${placeholder.replace(/\W/g, "")}` : undefined;

  const add = () => {
    const v = transform(draft);
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft("");
  };

  const input = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
      className={cn("flex items-center gap-1.5", variant === "rows" && "px-3 py-1.5")}
    >
      <input
        value={draft}
        list={listId}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        placeholder={placeholder}
        className={cn(
          "min-w-0 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/70",
          variant === "chips" ? "h-6 w-28 rounded-full border border-dashed px-2.5 text-[12px] focus:border-ring" : "h-7 flex-1",
        )}
      />
      {variant === "rows" && (
        <button type="submit" aria-label="Ajouter" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
          <Plus className="size-3.5" />
        </button>
      )}
      {listId && (
        <datalist id={listId}>
          {suggestions!.filter((s) => !value.includes(s)).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </form>
  );

  if (variant === "rows") {
    return (
      <div className="divide-y rounded-lg border bg-card">
        {value.map((v) => (
          <div key={v} className="group flex items-center gap-2 px-3 py-2 text-[13px]">
            <GripVertical className="size-3.5 text-muted-foreground/40" />
            <span className="flex-1">{v}</span>
            <button
              type="button"
              aria-label={`Retirer ${v}`}
              onClick={() => onChange(value.filter((x) => x !== v))}
              className="rounded p-1 text-muted-foreground opacity-60 transition-opacity hover:bg-accent hover:text-loss group-hover:opacity-100"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {input}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((v) => (
        <span key={v} className="inline-flex h-6 items-center gap-1 rounded-full bg-secondary pl-2.5 pr-1 text-[12px] font-medium">
          {v}
          <button
            type="button"
            aria-label={`Retirer ${v}`}
            onClick={() => onChange(value.filter((x) => x !== v))}
            className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      {input}
    </div>
  );
}
