import { format as dfFormat, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Montants masqués à l'écran : réglé par le store, lu par `money` et `moneyScale`. */
let amountsHidden = false;
export const setAmountsHidden = (v: boolean) => void (amountsHidden = v);
export const areAmountsHidden = () => amountsHidden;
/** Longueur fixe : ne laisse pas deviner l'ordre de grandeur */
export const AMOUNT_MASK = "••••";

export function money(value: number, currency = "USD", opts?: { sign?: boolean; compact?: boolean; /** Toujours lisible (total d'une saisie en cours) */ reveal?: boolean }) {
  const abs = Math.abs(value);
  const symbol = currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  const body = amountsHidden && !opts?.reveal
    ? AMOUNT_MASK
    : opts?.compact && abs >= 10_000
      ? `${(abs / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}k`
      : abs >= 1000
        ? nf0.format(abs)
        : nf2.format(abs).replace(/,00$/, "");
  const sign = value < 0 ? "−" : opts?.sign && value > 0 ? "+" : "";
  return currency === "USD" ? `${sign}${symbol}${body}` : `${sign}${body} ${symbol}`;
}

export function rMultiple(r: number) {
  const sign = r > 0 ? "+" : r < 0 ? "−" : "";
  return `${sign}${Math.abs(r).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}R`;
}

export function pct(value: number, digits = 1) {
  return `${(value * 100).toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: digits })} %`;
}

export function num(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "∞";
  return value.toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function price(value: number) {
  const digits = value > 50 ? 3 : 5;
  return value.toFixed(digits);
}

export function fdate(iso: string | Date, pattern = "d MMM yyyy") {
  const d = typeof iso === "string" ? parseISO(iso) : iso;
  return dfFormat(d, pattern, { locale: fr });
}

/** Profit factor : favorable à partir de 1 (les gains couvrent les pertes) */
export function pfClass(v: number) {
  return v >= 1 ? "text-gain" : "text-loss";
}

/** Part de trades dans la stratégie (≥ 80 %, ≥ 50 %) */
export function planClass(ratio: number) {
  return ratio >= 0.8 ? "text-gain" : ratio >= 0.5 ? "text-warn" : "text-loss";
}

/** Discipline sur 5, mêmes couleurs que dans le bilan du jour */
export function disciplineClass(v: number) {
  return v >= 3.5 ? "text-gain" : v >= 2.5 ? "text-warn" : "text-loss";
}

export function pnlClass(v: number) {
  return v > 0 ? "text-gain" : v < 0 ? "text-loss" : "text-muted-foreground";
}
