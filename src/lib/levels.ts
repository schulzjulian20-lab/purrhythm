/**
 * Energie- & Schmerz-Skala (1–5): Texte und Auswertung für Verlauf und Arzt-Bericht.
 * Gespeichert wird nur die Zahl in `daily_logs.energy_level` / `pain_level`.
 */

import { dictOf, type Lang } from "./i18n";
import type { DailyLogRow } from "./types";

export type LevelKind = "energy" | "pain";

export const levelWords = (kind: LevelKind, lang: Lang = "de"): readonly string[] => dictOf(lang).levels[kind];

export const levelTitle = (kind: LevelKind, lang: Lang = "de"): string => dictOf(lang).levels.title[kind];

export function levelWord(kind: LevelKind, value: number | null | undefined, lang: Lang = "de"): string {
  if (typeof value !== "number" || value < 1 || value > 5) return "";
  return levelWords(kind, lang)[Math.round(value) - 1];
}

export interface LevelSummary {
  /** Durchschnitt (1 Nachkommastelle) oder null ohne Einträge. */
  avg: number | null;
  /** Anzahl Tage mit Angabe. */
  days: number;
  /** Tage mit Stufe ≥ 4 (bei Schmerzen: stark / sehr stark). */
  high: number;
}

const valueOf = (l: DailyLogRow, kind: LevelKind) => (kind === "energy" ? l.energy_level : l.pain_level);

/** Auswertung für den Zeitraum [from, to] (ISO-Daten, inklusiv). */
export function summarizeLevel(logs: readonly DailyLogRow[], kind: LevelKind, from: string, to: string): LevelSummary {
  const vals: number[] = [];
  for (const l of logs) {
    if (l.date < from || l.date > to) continue;
    const v = valueOf(l, kind);
    if (typeof v === "number" && v >= 1 && v <= 5) vals.push(v);
  }
  if (!vals.length) return { avg: null, days: 0, high: 0 };
  const avg = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  return { avg, days: vals.length, high: vals.filter((v) => v >= 4).length };
}

/** Trend gegenüber dem Vergleichszeitraum: Differenz der Durchschnitte (null, wenn eine Seite fehlt). */
export function levelTrend(current: LevelSummary, previous: LevelSummary): number | null {
  if (current.avg === null || previous.avg === null) return null;
  return Math.round((current.avg - previous.avg) * 10) / 10;
}

/** Werte der letzten `n` Tage bis einschließlich `to` (älteste zuerst), null = kein Eintrag. */
export function levelSeries(logs: readonly DailyLogRow[], kind: LevelKind, dates: readonly string[]): (number | null)[] {
  const map = new Map(logs.map((l) => [l.date, valueOf(l, kind) ?? null]));
  return dates.map((d) => {
    const v = map.get(d);
    return typeof v === "number" && v >= 1 && v <= 5 ? v : null;
  });
}

/** Füllstand des Mond-Bogens: Durchschnitt 1–5 → Anteil 0…1 (1 = ein Fünftel, 5 = voll); ohne Daten 0. */
export function levelShare(avg: number | null): number {
  if (avg === null || !Number.isFinite(avg)) return 0;
  return Math.min(1, Math.max(0, avg / 5));
}
