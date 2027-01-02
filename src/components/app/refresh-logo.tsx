"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { SjLogo } from "./logo";

/** Logo BYS cliquable : synchronise les deux traders avec le fichier partagé et réaffiche la page. */
export function RefreshLogo({ size = 26, className }: { size?: number; className?: string }) {
  const { refresh } = useStore();
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  const onClick = async () => {
    if (spinning) return;
    setSpinning(true);
    const minDelay = new Promise((r) => setTimeout(r, 650));
    await refresh();
    router.refresh();
    await minDelay;
    setSpinning(false);
  };

  return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Synchroniser les deux traders"
        aria-busy={spinning}
        className={cn(
          "group flex items-center gap-2 rounded-xl px-1.5 py-1 font-bold tracking-tight transition-[transform,background-color] duration-200 hover:bg-foreground/[0.05] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          className,
        )}
      >
        <span className={cn("inline-flex transition-transform duration-300 group-hover:-rotate-12", spinning && "logo-refresh")}>
          <SjLogo size={size} />
        </span>
        BYS
      </button>
  );
}
