"use client";

import { useCallback, useEffect, useState, type SetStateAction } from "react";

/**
 * Où mémoriser : « local » pour les réglages (gardés d'une visite à l'autre),
 * « session » pour la position dans une page (gardée tant que l'onglet est ouvert).
 */
type Area = "local" | "session";
const area = (a: Area) => (a === "session" ? sessionStorage : localStorage);

/** Lit une valeur mémorisée, ou `fallback` si absente / invalide. */
export function readStored<T>(key: string, fallback: T, valid?: (v: unknown) => v is T, where: Area = "local"): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = area(where).getItem(key);
    if (raw == null) return fallback;
    const v = JSON.parse(raw) as unknown;
    return valid ? (valid(v) ? v : fallback) : (v as T);
  } catch {
    return fallback;
  }
}

/** Mémorise une valeur et la renvoie. */
export function writeStored<T>(key: string, value: T, where: Area = "local"): T {
  try {
    area(where).setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou indisponible : on garde juste l'état en mémoire */
  }
  return value;
}

/**
 * useState mémorisé entre deux visites (filtres, tris…).
 * La valeur est relue quand `key` change, et réécrite à chaque modification.
 */
export function usePersistentState<T>(key: string, initial: T, valid?: (v: unknown) => v is T, where: Area = "local") {
  const [state, setState] = useState<T>(() => readStored(key, initial, valid, where));
  const [loadedKey, setLoadedKey] = useState(key);
  if (loadedKey !== key) {
    setLoadedKey(key);
    setState(readStored(key, initial, valid, where));
  }
  useEffect(() => {
    writeStored(key, state, where);
  }, [key, state, where]);
  const set = useCallback((v: SetStateAction<T>) => setState(v), []);
  return [state, set] as const;
}

export const isOneOf =
  <T extends string>(...values: T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (values as string[]).includes(v);

export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
