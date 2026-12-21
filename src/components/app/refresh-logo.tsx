"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tooltip } from "@/components/ui/tooltip";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { SjLogo } from "./logo";

/** Logo BYS cliquable : actualise la page (données relues, page réaffichée). */
export function RefreshLogo({ size = 26, className }: { size?: number; className?: string }) {
  const { refresh, repoLabel } = useStore();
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
    <Tooltip content="Actualiser la page" side="bottom">
      <button
        type="button"
        onClick={onClick}
        aria-label="Actualiser la page"
        aria-busy={spinning}
        title={repoLabel || undefined}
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
    </Tooltip>
  );
}
