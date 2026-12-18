"use client";

import { useCallback, useEffect, useState, type SetStateAction } from "react";

/** Lit une valeur mémorisée (localStorage), ou `fallback` si absente / invalide. */
export function readStored<T>(key: string, fallback: T, valid?: (v: unknown) => v is T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const v = JSON.parse(raw) as unknown;
    return valid ? (valid(v) ? v : fallback) : (v as T);
  } catch {
    return fallback;
  }
}

/**
 * useState mémorisé entre deux visites (filtres, tris…).
 * La valeur est relue quand `key` change, et réécrite à chaque modification.
 */
export function usePersistentState<T>(key: string, initial: T, valid?: (v: unknown) => v is T) {
  const [state, setState] = useState<T>(() => readStored(key, initial, valid));
  const [loadedKey, setLoadedKey] = useState(key);
  if (loadedKey !== key) {
    setLoadedKey(key);
    setState(readStored(key, initial, valid));
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* stockage plein ou indisponible : on garde juste l'état en mémoire */
    }
  }, [key, state]);
  const set = useCallback((v: SetStateAction<T>) => setState(v), []);
  return [state, set] as const;
}

export const isOneOf =
  <T extends string>(...values: T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (values as string[]).includes(v);

export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
