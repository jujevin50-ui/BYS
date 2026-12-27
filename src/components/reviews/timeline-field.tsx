"use client";

import { format } from "date-fns";
import { Plus, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TimelineEntry } from "@/lib/types";

/** Déroulé de la journée en lecture : l'heure à gauche, ce qui a été fait à côté. */
export function TimelineList({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ul className="divide-y">
      {entries.map((e, i) => (
        <li key={i} className="flex gap-3 py-1.5 text-[13px] first:pt-0 last:pb-0">
          <span className="tabular w-11 shrink-0 font-semibold text-info">{e.time || "—"}</span>
          <span className="min-w-0 flex-1 whitespace-pre-line break-words">{e.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Déroulé de la journée : une ligne = une heure + ce que j'ai fait. Entrée ajoute la ligne suivante. */
export function TimelineField({
  value,
  onChange,
  isToday,
  readOnly,
}: {
  value: TimelineEntry[];
  onChange: (v: TimelineEntry[]) => void;
  /** Bilan d'aujourd'hui : une nouvelle ligne prend l'heure actuelle */
  isToday: boolean;
  readOnly: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const focusRow = useRef<number | null>(null);

  // Le curseur va dans la ligne qui vient d'être ajoutée : l'heure si elle est vide, sinon le texte
  useEffect(() => {
    if (focusRow.current === null) return;
    const row = list.current?.children[focusRow.current];
    focusRow.current = null;
    row?.querySelector<HTMLElement>(isToday ? "textarea" : "input")?.focus();
  }, [value.length, isToday]);

  const add = (after = value.length - 1) => {
    focusRow.current = after + 1;
    onChange([...value.slice(0, after + 1), { time: isToday ? format(new Date(), "HH:mm") : "", text: "" }, ...value.slice(after + 1)]);
  };
  const update = (i: number, patch: Partial<TimelineEntry>) => onChange(value.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  if (readOnly)
    return (
      <div className="space-y-1.5">
        <Label>Ce que j&apos;ai fait aujourd&apos;hui</Label>
        {value.length ? <TimelineList entries={value} /> : <p className="text-[13px] text-muted-foreground">—</p>}
      </div>
    );

  return (
    <div className="space-y-1.5">
      <Label>Ce que j&apos;ai fait aujourd&apos;hui</Label>
      <div ref={list} className="space-y-1.5 empty:hidden">
        {value.map((e, i) => (
          <div key={i} className="flex items-start gap-1.5">
            <Input
              type="time"
              aria-label={`Heure, ligne ${i + 1}`}
              value={e.time}
              onChange={(ev) => update(i, { time: ev.target.value })}
              className="tabular h-9 w-[92px] shrink-0"
            />
            <Textarea
              rows={1}
              aria-label={`Ce que j'ai fait, ligne ${i + 1}`}
              placeholder="Ce que j'ai fait"
              value={e.text}
              onChange={(ev) => update(i, { text: ev.target.value })}
              onKeyDown={(ev) => {
                if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing) {
                  ev.preventDefault();
                  if (e.text.trim()) add(i);
                }
              }}
              className="min-h-9 min-w-0 flex-1 resize-none [field-sizing:content]"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Supprimer la ligne ${i + 1}`}
              className="size-9 shrink-0 text-muted-foreground"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="secondary" size="sm" onClick={() => add()}>
        <Plus /> Ajouter une heure
      </Button>
    </div>
  );
}
