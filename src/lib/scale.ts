import { AMOUNT_MASK, areAmountsHidden, fdate } from "./format";

/** Graduations rondes (1, 2, 2,5 ou 5 × 10ⁿ) qui encadrent les valeurs. */
export function niceTicks(values: number[], count = 4, integer = false): number[] {
  const lo = Math.min(...values);
  let hi = Math.max(...values);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (hi === lo) hi = lo + Math.max(1, Math.abs(lo) * 0.1);
  const raw = (hi - lo) / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  let step = ([1, 2, 2.5, 5, 10].find((m) => m * pow >= raw - 1e-9) ?? 10) * pow;
  if (integer) step = Math.max(1, Math.ceil(step));
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Math.round((first + i) * step * 100) / 100);
}

/** Axe de montants : graduations rondes, toutes dans la même unité ($500, ou $5k dès 10 000). */
export function moneyScale(values: number[], currency: string, count?: number) {
  const ticks = niceTicks(values, count);
  const k = Math.max(...ticks.map(Math.abs)) >= 10_000;
  const symbol = currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  const hidden = areAmountsHidden();
  const tickFormatter = (v: number) => {
    if (hidden) return AMOUNT_MASK;
    const n = Math.abs(k ? v / 1000 : v).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + (k && v ? "k" : "");
    const sign = v < 0 ? "−" : "";
    return currency === "USD" ? `${sign}${symbol}${n}` : `${sign}${n} ${symbol}`;
  };
  return { ticks, domain: [ticks[0], ticks[ticks.length - 1]] as [number, number], tickFormatter, interval: 0 as const, width: 66 };
}

/** Axe de dates d'une série de trades : une graduation par libellé distinct, l'heure quand tout tient sur un jour. */
export function dateScale(days: string[]) {
  const first = days[0] ?? "";
  const last = days[days.length - 1] ?? "";
  const pattern = first.slice(0, 10) === last.slice(0, 10) ? "HH:mm" : +new Date(last) - +new Date(first) > 330 * 864e5 ? "MMM yy" : "d MMM";
  const labels = days.map((d) => (d ? fdate(d, pattern) : ""));
  return { ticks: labels.flatMap((l, i) => (l && l !== labels[i - 1] ? [i] : [])), tickFormatter: (i: number) => labels[i] ?? "" };
}
