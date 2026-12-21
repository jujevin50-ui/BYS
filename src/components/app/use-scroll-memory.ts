import { useLayoutEffect, useRef, type RefObject } from "react";
import { readStored, writeStored } from "@/lib/use-persistent-state";

const STORE = "tr-scroll";
/** Temps laissé au contenu (graphiques, images) pour atteindre sa hauteur finale */
const SETTLE_MS = 1500;

const isScrollMap = (v: unknown): v is Record<string, number> =>
  !!v && typeof v === "object" && Object.values(v).every((n) => typeof n === "number");

/**
 * Mémorise le défilement de chaque page (`key`) et le rétablit quand on y revient.
 * Gardé tant que l'onglet est ouvert, rechargement compris.
 */
export function useScrollMemory(ref: RefObject<HTMLElement | null>, key: string, refreshKey: number) {
  const positions = useRef<Record<string, number> | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const map = (positions.current ??= readStored(STORE, {}, isScrollMap, "session"));
    const target = map[key] ?? 0;
    let restoring = true;
    let timer = 0;

    const stop = () => {
      if (!restoring) return;
      restoring = false;
      ro.disconnect();
      window.clearTimeout(timer);
    };
    const restore = () => {
      if (restoring) el.scrollTop = target;
    };
    // La page grandit pendant que les graphiques s'affichent : on se recale à chaque changement de hauteur
    const ro = new ResizeObserver(restore);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    timer = window.setTimeout(stop, SETTLE_MS);
    restore();

    const onScroll = () => {
      if (!restoring) map[key] = Math.round(el.scrollTop);
    };
    const persist = () => writeStored(STORE, map, "session");
    // Dès que l'utilisateur agit, c'est lui qui décide de la position
    const gestures = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    gestures.forEach((g) => window.addEventListener(g, stop, { passive: true, capture: true }));
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", persist);
    return () => {
      stop();
      persist();
      gestures.forEach((g) => window.removeEventListener(g, stop, { capture: true }));
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", persist);
    };
  }, [ref, key, refreshKey]);
}
