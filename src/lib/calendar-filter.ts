/**
 * Filter des Tage-Finders: welche Tage passen zu den gewählten Chips (alle zugleich = Schnittmenge),
 * dazu die Zusammenfassung. Es zählen nur echte Einträge, keine Prognosen.
 * Rein und ohne React, damit die Zählung testbar ist.
 */

import type { DayKind } from "./cycle-engine";
import { dictOf, type Lang } from "./i18n";
import type { PillDayInfo } from "./pill";
import type { DailyLogRow } from "./types";

export type CalFilter = "period" | "pill-break" | "pill" | "symptoms";

export interface DayFacts {
  kind: DayKind;
  log?: DailyLogRow;
  pill?: PillDayInfo | null;
}

/** Ein real eingetragener Pillenstatus („genommen“ oder „später“) zählt immer als Pillentag. */
const takenLogged = (d: DayFacts) => d.log?.pill_status === "taken" || d.log?.pill_status === "late";

/** Bei „Symptome“ optional ein einzelnes Symptom: dann zählen nur Tage, an denen genau dieses eingetragen ist. */
export function matchesFilter(f: CalFilter, d: DayFacts, symptom?: string | null): boolean {
  switch (f) {
    case "period":
      return d.kind === "period";
    case "pill-break":
      // direkt aus dem Blister, nicht aus `kind`: so gilt es auch rückwirkend und zusammen mit „Periode“ (Abbruchblutung)
      return Boolean(d.pill?.isBreak);
    case "pill":
      return takenLogged(d) || Boolean(d.pill && !d.pill.isBreak);
    case "symptoms":
      return symptom ? Boolean(d.log?.symptoms.includes(symptom)) : (d.log?.symptoms.length ?? 0) > 0;
  }
}

/** Frühester Datenpunkt der Aufzeichnung (Blister-Start, ältester Periodentag, ältester Tageseintrag); null ohne jede Angabe. */
export function earliestData(...dates: readonly (string | null | undefined)[]): string | null {
  return dates.reduce<string | null>((m, d) => (d && (m === null || d < m) ? d : m), null);
}

/**
 * Blister-Info für einen vergangenen Tag im Finder: erst ab dem frühesten Datenpunkt.
 * Davor war die App nicht im Einsatz, eine zurückgerechnete Pille/Pause wäre erfunden.
 */
export function pillForFinder(iso: string, earliest: string | null, pillDayFor: (iso: string) => PillDayInfo | null): PillDayInfo | null {
  return earliest !== null && iso >= earliest ? pillDayFor(iso) : null;
}

/** Alle gewählten Filter müssen zutreffen („auf einen Nenner“). Ohne Filter passt kein Tag. */
export function matchesAll(filters: readonly CalFilter[], d: DayFacts, symptom?: string | null): boolean {
  return filters.length > 0 && filters.every((f) => matchesFilter(f, d, symptom));
}

/**
 * Das im Tage-Finder gewählte Einzel-Symptom, sofern es noch gilt: nur beim Filter „Symptome“
 * und nur, solange es unter den angebotenen Symptomen des Zeitraums steht (sonst: alle Symptome).
 */
export function activeSymptom(filter: CalFilter, picked: string | null, offered: readonly string[]): string | null {
  return filter === "symptoms" && picked !== null && offered.includes(picked) ? picked : null;
}

export interface RangeSummary {
  days: number;
  text: string;
}

/** „4 Tage im Dezember“ bzw. „Keine Einträge im Dezember“. */
export function summarize(
  filters: readonly CalFilter[],
  days: readonly string[],
  factsFor: (iso: string) => DayFacts,
  where: string,
  /** Einzel-Symptom (nur mit Filter „Symptome“) samt Anzeigename: „9 Tage in den letzten 3 Monaten · Kopfschmerzen“ */
  symptom?: { id: string; label: string } | null,
  lang: Lang = "de",
): RangeSummary {
  const t = dictOf(lang).finder;
  let n = 0;
  for (const iso of days) {
    if (matchesAll(filters, factsFor(iso), symptom?.id)) n++;
  }
  const parts = n === 0 ? [t.noEntries(where)] : [t.count(n, where)];
  // Das Symptom steht als eigener Teil („… · Krämpfe“): so entfällt jede Beugung („mit Krämpfen“, „mit Unreiner Haut“)
  if (symptom && filters.includes("symptoms")) parts.push(symptom.label);
  return { days: n, text: parts.join(" · ") };
}
