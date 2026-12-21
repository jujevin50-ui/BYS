"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { usePersistentState } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";

/**
 * Section repliable : l'information avancée reste à un clic, sans encombrer la page.
 * L'état ouvert / fermé est mémorisé (par `storageKey`).
 */
export function Disclosure({
  title,
  hint,
  storageKey,
  defaultOpen = false,
  children,
  className,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  storageKey: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = usePersistentState<boolean>(`tr-disclosure:${storageKey}`, defaultOpen, (v): v is boolean => typeof v === "boolean");
  const id = useId();
  // Monté au premier dépliage puis conservé : le repli reste animé, et rien n'est calculé tant que c'est fermé
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  return (
    <section className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-center gap-3 rounded-lg py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <span className="text-[13px] font-medium text-foreground/90">{title}</span>
        {hint && <span className="hidden truncate text-[12px] text-muted-foreground sm:inline">{hint}</span>}
        <span className="h-px flex-1 bg-border" />
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors group-hover:border-foreground/15 group-hover:text-foreground">
          {open ? "Masquer" : "Afficher"}
          <ChevronDown className={cn("size-3.5 transition-transform duration-300", open && "rotate-180")} />
        </span>
      </button>
      <div id={id} className="collapse-grid" data-open={open} inert={!open}>
        <div>
          <div className="pt-3">{mounted && children}</div>
        </div>
      </div>
    </section>
  );
}
