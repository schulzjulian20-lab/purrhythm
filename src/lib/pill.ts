/**
 * Blister- & Pillen-Logik (21+7, 24+4, durchgehend).
 * Unterstützt 21+7 (Standard-Kombinationspille), 24+4 (niedrig dosiert)
 * und 28 (Minipille / durchgehende Einnahme).
 */

import { medicalOf } from "./content";
import { DE } from "./content/de";
import { addDays, diffDays, loggedKind, type DayKind, type PeriodDayInput, type PillRange } from "./cycle-engine";
import { dictOf, type Lang } from "./i18n";
import { parseTimeToMinutes } from "./time-of-day";

export type PillRegimen = "21+7" | "24+4" | "28";
export type PillStatus = "taken" | "late" | "missed";
/** Die Tage ohne Wirkstoff: Einnahmepause oder Tabletten ohne Wirkstoff (täglich). */
export type PillInactive = "pause" | "tablets";

/** Früherer Wert: galt für alle Tage vor `until`. */
export interface PillInactiveChange {
  until: string;
  inactive: PillInactive;
}

/** Ein früher genutztes Schema: gilt ab `packStart` bis zum Start des nächsten. */
export interface PillScheme {
  regimen: PillRegimen;
  packStart: string;
  inactive?: PillInactive;
  /** Frühere Werte von `inactive` innerhalb dieses Schemas, älteste zuerst. */
  inactiveBefore?: PillInactiveChange[];
  /** Erster Tag ohne Pille; fehlt die Angabe, läuft das Schema bis zum nächsten. */
  end?: string;
}

export interface PillPrefs {
  enabled: boolean;
  regimen: PillRegimen;
  /** YYYY-MM-DD Startdatum des aktuellen Blisters (Tag 1). */
  packStart: string | null;
  /** Fehlt die Angabe, gilt „Pause“. */
  inactive?: PillInactive;
  /** Frühere Werte von `inactive` im aktuellen Schema: ein Wechsel deutet alte Blister nicht um. */
  inactiveBefore?: PillInactiveChange[];
  reminderEnabled: boolean;
  /** "HH:MM" tägliche Erinnerungszeit. */
  reminderTime: string;
  /** Tag der letzten Änderung am Schema; Änderungen am selben Tag sind Korrekturen. */
  savedOn?: string;
  /** Nur bei abgeschalteter Pille: erster Tag ohne Pille. */
  endDate?: string;
  /** Frühere Schemata, älteste zuerst. */
  history?: PillScheme[];
}

export const DEFAULT_PILL_PREFS: PillPrefs = {
  enabled: false,
  regimen: "21+7",
  packStart: null,
  reminderEnabled: true,
  reminderTime: "21:00",
};

export const PILL_LATE_HELP = DE.pillLate.text;

export interface PillRegimenSpec {
  id: PillRegimen;
  activeDays: number;
  breakDays: number;
  packLength: number;
}

export const PILL_REGIMENS: Record<PillRegimen, PillRegimenSpec> = {
  "21+7": { id: "21+7", activeDays: 21, breakDays: 7, packLength: 28 },
  "24+4": { id: "24+4", activeDays: 24, breakDays: 4, packLength: 28 },
  "28": { id: "28", activeDays: 28, breakDays: 0, packLength: 28 },
};

export interface PillDayInfo {
  /** Tag im aktuellen Blister (1..packLength). */
  packDay: number;
  packLength: number;
  activeDays: number;
  breakDays: number;
  /** Tag ohne Wirkstoff: Einnahmepause oder Tablette ohne Wirkstoff (siehe `inactive`). */
  isBreak: boolean;
  /** Was an den Tagen ohne Wirkstoff an diesem Datum gilt. */
  inactive: PillInactive;
  /** An diesem Tag gibt es eine Tablette, deren Einnahme sich eintragen lässt. */
  loggable: boolean;
  /** Tag innerhalb der aktiven Phase (1..activeDays) oder innerhalb der Pause (1..breakDays). */
  dayInStage: number;
  daysUntilBreak: number;
  daysUntilNewPack: number;
  /** Startdatum des aktuell laufenden Blisters (kann mehrere Zyklen nach packStart liegen). */
  currentPackStart: string;
  nextPackStart: string;
  headline: string;
  subline: string;
}

export const inactiveOn = (scheme: PillScheme, date: string): PillInactive =>
  scheme.inactiveBefore?.find((c) => date < c.until)?.inactive ?? scheme.inactive ?? "pause";

/** Gab oder gibt es Tage mit Tabletten ohne Wirkstoff? Dann heißen die Tage in Sammelansichten nicht „Pause“. */
export const usesTablets = (prefs: PillPrefs): boolean =>
  pillSchemes(prefs).some((s) => s.regimen !== "28" && [s.inactive, ...(s.inactiveBefore ?? []).map((c) => c.inactive)].includes("tablets"));

/**
 * Alle Schemata, älteste zuerst; `end` begrenzt ein Schema, sonst gilt es bis zum nächsten.
 * Abgeschaltet ohne Ende (alte Daten) ist das Ende unbekannt: das aktuelle Schema fällt weg.
 */
export function pillSchemes(prefs: PillPrefs): PillScheme[] {
  const start = prefs.packStart;
  if (!start) return [];
  const older = (prefs.history ?? []).filter((h) => h.packStart < start).sort((a, b) => a.packStart.localeCompare(b.packStart));
  const current: PillScheme = schemeOf(prefs, start);
  if (prefs.enabled) return [...older, current];
  if (prefs.endDate) return [...older, { ...current, end: prefs.endDate }];
  return older.map((h, i) => (i === older.length - 1 && !h.end ? { ...h, end: start } : h));
}

/** Das aktuelle Schema der Einstellungen als Verlaufseintrag. */
const schemeOf = (prefs: PillPrefs, packStart: string): PillScheme => ({
  regimen: prefs.regimen,
  packStart,
  inactive: prefs.inactive,
  ...(prefs.inactiveBefore?.length ? { inactiveBefore: prefs.inactiveBefore } : {}),
});

/** Die Pillen-Zeiten als zusammenhängende Abschnitte. */
export function pillRanges(prefs: PillPrefs): PillRange[] {
  const schemes = pillSchemes(prefs);
  const out: PillRange[] = [];
  schemes.forEach((s, i) => {
    const to = s.end ?? schemes[i + 1]?.packStart ?? null;
    const last = out.at(-1);
    if (last && (last.to === null || s.packStart <= last.to)) last.to = to;
    else out.push({ from: s.packStart, to });
  });
  return out;
}

/** Einstellungen aus der Einrichtung. `savedOn`: eine Änderung am selben Tag ist eine Korrektur. */
export function newPillPrefs(
  input: Pick<PillPrefs, "regimen" | "packStart" | "inactive" | "reminderEnabled" | "reminderTime">,
  today: string,
): PillPrefs {
  return { ...input, enabled: true, savedOn: today };
}

/**
 * Ändert Schema oder Startdatum, ohne alte Blister umzudeuten: Der bisherige Stand wandert in den
 * Verlauf. Ein Schema-Wechsel beginnt heute. Eine Änderung am selben Tag korrigiert nur.
 */
export function changeScheme(prefs: PillPrefs, patch: Partial<PillPrefs>, today: string): PillPrefs {
  if (prefs.enabled && patch.enabled === false) return stopPill(prefs, today);
  if (!prefs.enabled && patch.enabled === true) return startPill(prefs, patch, today);
  // Ein beendeter Abschnitt wird nicht nachträglich umgedeutet
  if (!prefs.enabled && prefs.endDate) return { ...prefs, ...patch, regimen: prefs.regimen, packStart: prefs.packStart, inactive: prefs.inactive };
  const merged = { ...prefs, ...patch };
  const switched = patch.regimen !== undefined && patch.regimen !== prefs.regimen;
  const moved = patch.packStart !== undefined && patch.packStart !== prefs.packStart;
  if (!prefs.packStart) return { ...merged, savedOn: today };
  if (!switched && !moved) return changeInactive(prefs, merged, today);
  const correction = prefs.savedOn === today;
  const packStart = patch.packStart ?? (correction ? prefs.packStart : today);
  const older: PillScheme[] = correction
    ? (prefs.history ?? [])
    : [...(prefs.history ?? []), schemeOf(prefs, prefs.packStart)];
  const start = packStart as string;
  const history = older.filter((h) => h.packStart < start).map((h) => (h.end && h.end > start ? { ...h, end: start } : h));
  const next: PillPrefs = { ...merged, packStart: start, savedOn: today, history };
  // Ein neues Schema beginnt ohne frühere Werte; eine Korrektur am selben Tag behält sie
  if (!correction) delete next.inactiveBefore;
  return next;
}

/** Wechsel Pause/Tabletten: gilt ab heute, der laufende Blister läuft weiter. */
function changeInactive(prefs: PillPrefs, next: PillPrefs, today: string): PillPrefs {
  const before = prefs.inactive ?? "pause";
  const after = next.inactive ?? "pause";
  if (before === after || !prefs.packStart) return next;
  let list = prefs.inactiveBefore ?? [];
  // Am Einrichtungs- oder Starttag ist es eine Korrektur
  const correction = prefs.savedOn === today || prefs.packStart >= today;
  if (list.at(-1)?.until !== today && !correction) list = [...list, { until: today, inactive: before }];
  if (list.at(-1)?.until === today && list.at(-1)?.inactive === after) list = list.slice(0, -1);
  return { ...next, inactiveBefore: list };
}

/** Ausschalten merkt sich das Ende. Am Starttag selbst ist es eine Korrektur: der Abschnitt verschwindet. */
function stopPill(prefs: PillPrefs, today: string): PillPrefs {
  if (!prefs.packStart) return { ...prefs, enabled: false };
  if (prefs.packStart < today) return { ...prefs, enabled: false, endDate: today };
  const history = [...(prefs.history ?? [])];
  const previous = history.pop();
  if (!previous) return { ...prefs, enabled: false, packStart: null };
  const { end, ...scheme } = previous;
  // Ohne `savedOn`: das alte Schema stammt nicht von heute, spätere Änderungen sind keine Korrektur
  return { ...prefs, ...scheme, savedOn: undefined, inactive: scheme.inactive, inactiveBefore: scheme.inactiveBefore, enabled: false, endDate: end ?? today, history };
}

/** Wieder einschalten beginnt eine neue Packung heute; die Lücke bleibt pillenfrei. */
function startPill(prefs: PillPrefs, patch: Partial<PillPrefs>, today: string): PillPrefs {
  const { endDate, ...rest } = prefs;
  // Aus und wieder an am selben Tag: nichts ist passiert; weitere Angaben gelten wie sonst
  if (endDate === today && prefs.packStart) {
    const other = { ...patch };
    delete other.enabled;
    return changeScheme({ ...rest, enabled: true }, other, today);
  }
  const history =
    endDate && prefs.packStart
      ? [...(prefs.history ?? []), { ...schemeOf(prefs, prefs.packStart), end: endDate }]
      : (prefs.history ?? []);
  return { ...rest, inactiveBefore: undefined, ...patch, enabled: true, packStart: patch.packStart ?? today, savedOn: today, history };
}

/**
 * Offene Pille auf Heute: Die eingestellte Uhrzeit ist vorbei und für heute steht noch nichts da.
 * Läuft nur auf dem Gerät. Wer „Vergessen“ eingetragen hat, hat geantwortet und wird nicht weiter erinnert.
 */
export function pillCheckOpen(prefs: PillPrefs, today: string, minutesNow: number, status: PillStatus | null | undefined): boolean {
  if (!prefs.enabled || !prefs.reminderEnabled || status || !computePillDay(prefs, today)?.loggable) return false;
  return minutesNow >= parseTimeToMinutes(prefs.reminderTime, "21:00");
}

/**
 * Berechnet für ein beliebiges Datum (YYYY-MM-DD) den exakten Blister-Tag.
 * Funktioniert nahtlos über beliebig viele Monate/Jahre (modulo packLength).
 */
export function computePillDay(prefs: PillPrefs, date: string, lang: Lang = "de"): PillDayInfo | null {
  const t = dictOf(lang).pill;
  // Es gilt das Schema, das an diesem Tag galt; vor dem ersten Start gibt es keine Pillen-Angabe
  const schemes = pillSchemes(prefs);
  const index = schemes.findLastIndex((s) => s.packStart <= date);
  if (index < 0) return null;
  const scheme = schemes[index];
  if (scheme.end && date >= scheme.end) return null;
  const spec = PILL_REGIMENS[scheme.regimen] ?? PILL_REGIMENS["21+7"];
  const mod = diffDays(scheme.packStart, date) % spec.packLength;
  const packDay = mod + 1;
  const currentPackStart = addDays(date, -mod);
  const nextPackStart = addDays(currentPackStart, spec.packLength);

  const isBreak = spec.breakDays > 0 && packDay > spec.activeDays;
  const dayInStage = isBreak ? packDay - spec.activeDays : packDay;
  const daysUntilBreak = isBreak ? 0 : spec.breakDays > 0 ? spec.activeDays - packDay + 1 : 0;
  const daysUntilNewPack = spec.packLength - packDay + 1;
  const inactive = inactiveOn(scheme, date);
  const tablets = inactive === "tablets";

  let headline: string;
  let subline: string;
  if (spec.breakDays === 0) {
    headline = t.headline(packDay, spec.packLength);
    subline = daysUntilNewPack === 1 ? t.newPackTomorrow : t.continuous(daysUntilNewPack);
  } else if (isBreak) {
    headline = t.breakHeadline(tablets, dayInStage, spec.breakDays);
    subline = daysUntilNewPack === 1 ? t.nextPackTomorrow : t.breakSub(medicalOf(lang).forecast.withdrawal.text, daysUntilNewPack);
  } else {
    headline = t.headline(packDay, spec.activeDays);
    subline = daysUntilBreak === 1 ? (tablets ? t.tabletsTomorrow : t.pauseTomorrow) : t.activeLeft(daysUntilBreak - 1);
  }

  return {
    packDay,
    packLength: spec.packLength,
    activeDays: spec.activeDays,
    breakDays: spec.breakDays,
    isBreak,
    inactive,
    loggable: !isBreak || tablets,
    dayInStage,
    daysUntilBreak,
    daysUntilNewPack,
    currentPackStart,
    nextPackStart,
    headline,
    subline,
  };
}

/**
 * Art eines Kalendertags mit Pille (kein Eisprung, kein fruchtbares Fenster): echte Blutungen und eine
 * sanfte Pausen-Vorschau. Frühere Abschnitte bleiben Pillentage, auch wenn die Pille jetzt aus ist.
 * null: an dem Tag spielt die Pille keine Rolle, dann gilt die Zyklus-Rechnung.
 */
export function pillDayKind(prefs: PillPrefs, date: string, periodDays: PeriodDayInput[], today: string): DayKind | null {
  const day = computePillDay(prefs, date);
  if (day) {
    const logged = loggedKind(date, periodDays);
    if (logged) return logged === "spotting" ? "spotting" : "period";
    return date >= today && day.isBreak ? "pill-break" : "none";
  }
  // Vor dem Start oder in einer Lücke, während die Pille läuft: nur Eingetragenes, keine Vorhersage
  if (!prefs.enabled || !prefs.packStart) return null;
  return loggedKind(date, periodDays, pillRanges(prefs)) ?? "none";
}
