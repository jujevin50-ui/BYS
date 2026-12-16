"use client";

import * as React from "react";
import { Button } from "./button";
import { DropdownMenuItem } from "./dropdown-menu";
import { cn } from "@/lib/utils";

const HOLD_MS = 900;

/** Action déclenchée seulement après un appui maintenu (souris, doigt ou Entrée/Espace). */
export function useHold(onDone: () => void, ms = HOLD_MS) {
  const [progress, setProgress] = React.useState(0);
  const raf = React.useRef<number | null>(null);
  const done = React.useRef(onDone);
  done.current = onDone;

  const stop = React.useCallback(() => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
    setProgress(0);
  }, []);
  const begin = React.useCallback(() => {
    if (raf.current != null) return;
    const t0 = performance.now();
    const tick = (t: number) => {
      const v = Math.min(1, (t - t0) / ms);
      setProgress(v);
      if (v >= 1) {
        raf.current = null;
        setProgress(0);
        done.current();
      } else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [ms]);
  React.useEffect(() => () => { if (raf.current != null) cancelAnimationFrame(raf.current); }, []);

  const isKey = (e: React.KeyboardEvent) => e.key === "Enter" || e.key === " ";
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => e.button === 0 && begin(),
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (!isKey(e)) return;
      e.preventDefault();
      if (!e.repeat) begin();
    },
    onKeyUp: (e: React.KeyboardEvent) => isKey(e) && stop(),
    onClick: (e: React.MouseEvent) => e.preventDefault(),
  };
  return { progress, holding: progress > 0, handlers };
}

function Fill({ progress }: { progress: number }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 bg-loss/20"
      style={{ width: `${progress * 100}%`, transition: progress ? "none" : "width 150ms ease-out" }}
    />
  );
}

type ButtonProps = React.ComponentProps<typeof Button>;

/** Bouton « Supprimer » : il faut maintenir l'appui, une jauge se remplit. */
export function HoldButton({ onConfirm, children, className, ...props }: Omit<ButtonProps, "onClick"> & { onConfirm: () => void }) {
  const { progress, holding, handlers } = useHold(onConfirm);
  return (
    <Button
      type="button"
      title="Maintenir pour supprimer"
      {...props}
      {...handlers}
      className={cn("relative select-none overflow-hidden touch-none", className)}
    >
      <Fill progress={progress} />
      <span className="relative inline-flex items-center gap-[inherit]">{holding && props.size !== "icon" && props.size !== "icon-sm" ? "Maintenir…" : children}</span>
    </Button>
  );
}

/** Entrée de menu « Supprimer » à maintenir (le menu ne se ferme pas au simple clic). */
export function HoldMenuItem({ onConfirm, children = "Supprimer" }: { onConfirm: () => void; children?: React.ReactNode }) {
  const { progress, holding, handlers } = useHold(onConfirm);
  return (
    <DropdownMenuItem destructive onSelect={(e) => e.preventDefault()} {...handlers} className="relative select-none overflow-hidden">
      <Fill progress={progress} />
      <span className="relative">{holding ? "Maintenir…" : children}</span>
      <span className="relative ml-auto pl-3 text-[10px] text-muted-foreground">maintenir</span>
    </DropdownMenuItem>
  );
}
