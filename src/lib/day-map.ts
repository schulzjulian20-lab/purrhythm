/**
 * Punktkarte des Tage-Finders: ordnet jeden Tag eines Zeitraums einem Rasterplatz zu
 * und fasst einen Tag in kurzen Tags zusammen. Rein und ohne React, damit alles testbar ist.
 */

import { labelFor, sexActivityById } from "./catalog";
import type { DayFacts } from "./calendar-filter";
import { addDays, diffDays } from "./cycle-engine";
import { dictOf, type Lang } from "./i18n";
import { rangeLength, type DateRange } from "./insights";
import type { WeekStart } from "./view-prefs";

/**
 * `weeks`: eine Zeile pro Woche, Spalten nach Wochentag (kurze Zeiträume)
 * `columns`: eine Spalte pro Woche, Zeilen nach Wochentag (einige Monate)
 * `months`: eine Zeile pro Monat, Spalten 1–31 (lange Zeiträume)
 */
export type DayMapKind = "weeks" | "columns" | "months";

export interface DayCell {
  iso: string;
  /** 0-basiert */
  col: number;
  row: number;
}

export interface DayMapMonth {
  /** Erster Tag des Monats, der im Zeitraum liegt. */
  from: string;
  /** „2026-12“ */
  key: string;
  /** Beginn und Länge auf der Monatsachse (Spalten bei `columns`, Zeilen sonst). */
  at: number;
  span: number;
}

export interface DayMap {
  kind: DayMapKind;
  cols: number;
  rows: number;
  cells: DayCell[];
  months: DayMapMonth[];
}

/** Bis 6 Wochen als Wochenzeilen, bis ein halbes Jahr als Wochenspalten, darüber Monatszeilen. */
export function dayMapKind(r: DateRange): DayMapKind {
  const n = rangeLength(r);
  return n <= 42 ? "weeks" : n <= 184 ? "columns" : "months";
}

/** Platz eines Tages in der Woche: 0 ist der Wochenstart (Montag oder Sonntag), 6 der letzte Tag. */
export const weekdayOf = (iso: string, start: WeekStart = "mon"): number => (new Date(`${iso}T00:00:00Z`).getUTCDay() + (start === "sun" ? 0 : 6)) % 7;

export function dayMap(r: DateRange, start: WeekStart = "mon"): DayMap {
  const kind = dayMapKind(r);
  const lead = weekdayOf(r.from, start);
  const month0 = Number(r.from.slice(0, 4)) * 12 + Number(r.from.slice(5, 7));
  const cells = Array.from({ length: diffDays(r.from, r.to) + 1 }, (_, i): DayCell => {
    const iso = addDays(r.from, i);
    if (kind === "months") {
      return { iso, col: Number(iso.slice(8)) - 1, row: Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - month0 };
    }
    const week = Math.floor((lead + i) / 7);
    const wd = (lead + i) % 7;
    return kind === "weeks" ? { iso, col: wd, row: week } : { iso, col: week, row: wd };
  });

  const last = cells[cells.length - 1];
  const cols = kind === "months" ? 31 : kind === "weeks" ? 7 : last.col + 1;
  const rows = kind === "columns" ? 7 : last.row + 1;

  const axis = (c: DayCell) => (kind === "columns" ? c.col : c.row);
  const months: DayMapMonth[] = [];
  for (const c of cells) {
    const key = c.iso.slice(0, 7);
    if (months[months.length - 1]?.key !== key) months.push({ from: c.iso, key, at: axis(c), span: 1 });
  }
  const end = kind === "columns" ? cols : rows;
  months.forEach((m, i) => (m.span = (months[i + 1]?.at ?? end) - m.at));
  return { kind, cols, rows, cells, months };
}

/* ── Tags einer Trefferzeile ── */

export type DayTagTone = "per" | "fert" | "sex" | "sym";

export interface DayTag {
  id: string;
  label: string;
  tone: DayTagTone;
}

/** Kurze Tags für einen Tag: Periode, Pillenpause, Sex, Symptome; ab `max` zusammengefasst als `more`. Nur echte Einträge, keine Prognose. */
export function dayTags(d: DayFacts, max = 4, lang: Lang = "de"): { tags: DayTag[]; more: number } {
  const t = dictOf(lang).finder;
  const all: DayTag[] = [];
  if (d.kind === "period") all.push({ id: "period", label: t.period, tone: "per" });
  if (d.kind === "spotting") all.push({ id: "spotting", label: t.spotting, tone: "per" });
  if (d.kind === "bleeding") all.push({ id: "bleeding", label: t.bleeding, tone: "per" });
  if (d.pill?.isBreak) all.push({ id: "pill-break", label: d.pill.inactive === "tablets" ? dictOf(lang).pill.inactiveShort : t.pillBreak, tone: "per" });
  for (const id of d.log?.sex_activities ?? []) all.push({ id, label: sexActivityById(id, lang)?.short ?? id, tone: "sex" });
  for (const id of d.log?.symptoms ?? []) all.push({ id, label: labelFor(id, lang), tone: "sym" });
  return { tags: all.slice(0, max), more: Math.max(0, all.length - max) };
}
