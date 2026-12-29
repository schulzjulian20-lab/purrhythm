/**
 * Auswertungen für den Verlauf: frei wählbarer Zeitraum, Vergleichszeitraum, Zeitscheiben (Wochen/Monate)
 * und die Zahlen der Intimitäts-Karte. Rein und ohne React, damit alles testbar ist.
 */

import { isIsoDate } from "./backup";
import { addDays, diffDays, monthsRange } from "./cycle-engine";
import type { DailyLogRow } from "./types";

export interface DateRange {
  from: string;
  to: string;
}

export type RangePreset = "30d" | "3m" | "12m" | "custom";

export const PRESETS: { id: Exclude<RangePreset, "custom">; days: number }[] = [
  { id: "30d", days: 30 },
  { id: "3m", days: 90 },
  // `days` nur als Näherung für die Reihenfolge; der echte Zeitraum kommt aus `monthsRange`
  { id: "12m", days: 365 },
];

/** Längster frei gewählter Zeitraum (2 Jahre). */
export const MAX_CUSTOM_DAYS = 731;


/** Anzahl Tage inklusive beider Grenzen. */
export const rangeLength = (r: DateRange) => diffDays(r.from, r.to) + 1;

export const inRange = (iso: string, r: DateRange) => iso >= r.from && iso <= r.to;

/** Die letzten `days` Tage bis einschließlich heute. */
export const presetRange = (days: number, today: string): DateRange => ({ from: addDays(today, -(days - 1)), to: today });

export { monthsRange };

/** Gleich langer Zeitraum direkt davor. */
export function previousRange(r: DateRange): DateRange {
  const n = rangeLength(r);
  return { from: addDays(r.from, -n), to: addDays(r.from, -1) };
}

/**
 * Eigener Zeitraum aus zwei Eingaben: ungültig oder „von“ nach „bis“ → null;
 * „bis“ nach heute wird auf heute gekürzt; über 2 Jahre wird von hinten abgeschnitten.
 */
export function clampCustom(from: string, to: string, today: string): DateRange | null {
  if (!isIsoDate(from) || !isIsoDate(to)) return null;
  const end = to > today ? today : to;
  if (from > end) return null;
  const start = diffDays(from, end) + 1 > MAX_CUSTOM_DAYS ? addDays(end, -(MAX_CUSTOM_DAYS - 1)) : from;
  return { from: start, to: end };
}

export function rangeFor(preset: RangePreset, today: string, custom: DateRange | null): DateRange {
  if (preset === "custom" && custom) return custom;
  if (preset === "12m") return monthsRange(12, today);
  const days = PRESETS.find((p) => p.id === preset)?.days ?? 90;
  return presetRange(days, today);
}

/* ── Zeitscheiben ── */

export type BucketUnit = "week" | "month";

/** Bis ca. zwei Monate pro Woche, darüber pro Kalendermonat. */
export const bucketUnit = (r: DateRange): BucketUnit => (rangeLength(r) <= 62 ? "week" : "month");

export interface Bucket extends DateRange {
  unit: BucketUnit;
}

const lastOfMonth = (iso: string) => {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

/**
 * Teilt den Zeitraum lückenlos auf: Wochenblöcke rückwärts von „bis“ (neueste voll, älteste ggf. kürzer)
 * oder Kalendermonate (erster und letzter ggf. angeschnitten). Älteste zuerst.
 */
export function bucketsOf(r: DateRange): Bucket[] {
  const unit = bucketUnit(r);
  const out: Bucket[] = [];
  if (unit === "week") {
    let end = r.to;
    while (end >= r.from) {
      const start = addDays(end, -6) < r.from ? r.from : addDays(end, -6);
      out.unshift({ from: start, to: end, unit });
      end = addDays(start, -1);
    }
    return out;
  }
  let start = r.from;
  while (start <= r.to) {
    const monthEnd = lastOfMonth(start);
    const end = monthEnd < r.to ? monthEnd : r.to;
    out.push({ from: start, to: end, unit });
    start = addDays(end, 1);
  }
  return out;
}

export function countPerBucket(logs: readonly DailyLogRow[], r: DateRange, pred: (l: DailyLogRow) => boolean): (Bucket & { count: number })[] {
  const hits = logs.filter((l) => inRange(l.date, r) && pred(l)).map((l) => l.date);
  return bucketsOf(r).map((b) => ({ ...b, count: hits.filter((d) => d >= b.from && d <= b.to).length }));
}

/* ── Intimität ── */

const act = (l: DailyLogRow) => l.sex_activities ?? [];

/** Sex mit Partner:in (geschützt, ungeschützt oder Kondom); „Solo“ zählt separat. */
export const isPartnerDay = (l: DailyLogRow) => act(l).some((a) => a === "sex_geschuetzt" || a === "sex_ungeschuetzt" || a === "kondom");
/** Geschützt: ausdrücklich so eingetragen oder Kondom ohne „ungeschützt“. */
export const isProtectedDay = (l: DailyLogRow) => isPartnerDay(l) && !act(l).includes("sex_ungeschuetzt");

export interface IntimacyStats {
  /** Tage mit Sex (mit Partner:in). */
  partnerDays: number;
  protectedDays: number;
  /** Tage mit „ungeschützt“ (bei Widerspruch zu „Kondom“ gilt ungeschützt). */
  unprotectedDays: number;
  condomDays: number;
  orgasmDays: number;
  soloDays: number;
  /** Tage mit irgendeinem Eintrag zu Sex oder Solo. */
  anyDays: number;
  libido: { low: number; normal: number; high: number; days: number };
}

export function intimacyStats(logs: readonly DailyLogRow[], r: DateRange): IntimacyStats {
  const s: IntimacyStats = {
    partnerDays: 0,
    protectedDays: 0,
    unprotectedDays: 0,
    condomDays: 0,
    orgasmDays: 0,
    soloDays: 0,
    anyDays: 0,
    libido: { low: 0, normal: 0, high: 0, days: 0 },
  };
  for (const l of logs) {
    if (!inRange(l.date, r)) continue;
    const a = act(l);
    if (a.length) s.anyDays++;
    if (isPartnerDay(l)) {
      s.partnerDays++;
      if (isProtectedDay(l)) s.protectedDays++;
      else s.unprotectedDays++;
    }
    if (a.includes("kondom")) s.condomDays++;
    if (a.includes("orgasmus")) s.orgasmDays++;
    if (a.includes("solo")) s.soloDays++;
    if (l.libido === "low" || l.libido === "normal" || l.libido === "high") {
      s.libido[l.libido]++;
      s.libido.days++;
    }
  }
  return s;
}

/* ── Symptome, Stimmungen ── */

/** Tage pro Symptom im Zeitraum, häufigste zuerst. */
export function symptomDays(logs: readonly DailyLogRow[], r: DateRange): { symptom: string; days: number }[] {
  const map = new Map<string, number>();
  for (const l of logs) {
    if (!inRange(l.date, r)) continue;
    for (const s of new Set(l.symptoms)) map.set(s, (map.get(s) ?? 0) + 1);
  }
  return [...map].map(([symptom, days]) => ({ symptom, days })).sort((a, b) => b.days - a.days || a.symptom.localeCompare(b.symptom));
}

export const countDays = (logs: readonly DailyLogRow[], r: DateRange, pred: (l: DailyLogRow) => boolean) =>
  logs.reduce((n, l) => (inRange(l.date, r) && pred(l) ? n + 1 : n), 0);

/** Unterschied zum Vergleichszeitraum: Richtung und Betrag (null, wenn es dort keine Daten gab). */
export function delta(current: number, previous: number): { dir: "up" | "down" | "same"; n: number } | null {
  if (previous === 0 && current === 0) return null;
  const n = current - previous;
  return { dir: n > 0 ? "up" : n < 0 ? "down" : "same", n: Math.abs(n) };
}
