/**
 * Blister-Welt für den Verlauf im Pillen-Modus (rein, ohne React — komplett testbar):
 * - aktueller 4×7-Blister mit Status je Platz,
 * - Blister-Historie („Letzte Blister“),
 * - Einnahmetreue ab dem ersten Pillen-Log, aktuelle Serie und Pausen-Blutung,
 * - Zusammenfassung eines einzelnen Zyklus (antippbare Zyklus-Karte im natürlichen Modus).
 */

import { addDays, bleedingEpisodes, diffDays, isPillTime, type Cycle, type PeriodDayInput, type PillRange } from "./cycle-engine";
import { computePillDay, inactiveOn, PILL_REGIMENS, pillRanges, pillSchemes, type PillPrefs, type PillScheme, type PillStatus } from "./pill";
import type { DailyLogRow, PeriodDayRow } from "./types";
import { dictOf, type Lang } from "./i18n";


export interface BlisterSlot {
  date: string;
  /** Platz im Blister (1..packLength). */
  packDay: number;
  /** Pausen-Platz (bei `28 durch` nie). */
  isBreak: boolean;
  /** Tag ohne Wirkstoff, an dem trotzdem eine Tablette genommen wird. */
  tablets: boolean;
  isToday: boolean;
  isFuture: boolean;
  /** Eingetragener Pillen-Status des Tages (sonst null). */
  pillStatus: PillStatus | null;
  /** Blutung an diesem Tag (ohne Schmierblutung). */
  hasPeriod: boolean;
  /** Nur Schmierblutung an diesem Tag. */
  hasSpotting: boolean;
  symptomCount: number;
}

export interface TopCount {
  id: string;
  days: number;
}

export interface BlisterStats {
  /** Aktive (Pillen-)Tage bis heute. */
  activeDays: number;
  taken: number;
  late: number;
  missed: number;
  /** Aktive Tage ohne Eintrag (bis gestern; heute zählt erst mit Eintrag). */
  unlogged: number;
}

export interface BlisterSummary {
  /** Erster Tag (Platz 1) und letzter Tag des Blisters. */
  start: string;
  end: string;
  isCurrent: boolean;
  slots: BlisterSlot[];
  /** Tage mit Blutung innerhalb der Blister-Tage. */
  bleedingDays: number;
  bleedingDates: string[];
  /** Tage mit Schmierblutung, getrennt gezählt. */
  spottingDays: number;
  stats: BlisterStats;
  topSymptoms: TopCount[];
  /** Gibt es in diesem Blister überhaupt Einträge (Blutung, Log)? */
  hasData: boolean;
}

export interface PillBleeding {
  /** `break`: Abbruchblutung in der Pause (21+7, 24+4) · `breakthrough`: Zwischenblutungen (28 durch). */
  kind: "break" | "breakthrough";
  /** Ø Blutungstage je Blister; null ohne auswertbaren Blister. */
  avgDays: number | null;
  /** Anzahl ausgewerteter Blister. */
  blisters: number;
  totalDays: number;
}

export interface PillAdherence {
  /** Mindestens ein Pillen-Status wurde je eingetragen. */
  hasLogs: boolean;
  firstLogDate: string | null;
  taken: number;
  late: number;
  missed: number;
  /** Aktive Tage ab erstem Log mit Eintrag. */
  logged: number;
  /** Aktive Tage ab erstem Log ohne Eintrag (nicht gezählt, nur gezeigt). */
  unlogged: number;
  /** % pünktlich genommen (genommen / eingetragen); null ohne Logs. */
  onTimeRate: number | null;
  /** % überhaupt genommen (pünktlich + verspätet); null ohne Logs. */
  takenRate: number | null;
  /** Aufeinanderfolgende pünktlich genommene Pillen bis heute (Pausentage überspringen die Serie nicht). */
  streak: number;
  bleeding: PillBleeding;
}

export interface CycleDetail {
  start: string;
  /** Letzter Tag des Zyklus; null beim laufenden Zyklus. */
  end: string | null;
  length: number | null;
  periodLength: number;
  running: boolean;
  /** Tage mit mindestens einem Eintrag im Zyklus. */
  loggedDays: number;
  topSymptoms: TopCount[];
  topMoods: TopCount[];
  /** Ø Energie / Schmerz (1–5) auf eine Nachkommastelle; null ohne Angaben. */
  avgEnergy: number | null;
  avgPain: number | null;
}

const isActivePillDay = (isBreak: boolean) => !isBreak;
const round1 = (n: number) => Math.round(n * 10) / 10;

function logMap(dailyLogs: readonly DailyLogRow[]): Map<string, DailyLogRow> {
  return new Map(dailyLogs.map((l) => [l.date, l]));
}

function topCounts(counts: Map<string, number>, limit: number): TopCount[] {
  return [...counts.entries()]
    .map(([id, days]) => ({ id, days }))
    .sort((a, b) => b.days - a.days || a.id.localeCompare(b.id))
    .slice(0, limit);
}

function earliestDate(periodDays: readonly PeriodDayRow[], dailyLogs: readonly DailyLogRow[]): string | null {
  let min: string | null = null;
  for (const d of periodDays) if (min === null || d.date < min) min = d.date;
  for (const l of dailyLogs) if (min === null || l.date < min) min = l.date;
  return min;
}

/** Blutungstage und reine Schmierblutungstage getrennt. */
function bleedingSets(periodDays: readonly PeriodDayRow[]) {
  const periods = new Set(bleedingEpisodes([...periodDays]).flatMap((e) => e.days));
  return { periods, spotting: new Set(periodDays.map((d) => d.date).filter((d) => !periods.has(d))) };
}

interface Pack {
  start: string;
  end: string;
  regimen: PillPrefs["regimen"];
  scheme: PillScheme;
  /** Durch einen Schema-Wechsel vorzeitig beendet. */
  cut: boolean;
}

/** Alle Blister vom Pillenstart bis heute, je nach dem damals gültigen Schema. */
function packsUntil(pill: PillPrefs, today: string): Pack[] {
  const schemes = pillSchemes(pill);
  return schemes.flatMap((scheme, i) => {
    const stop = scheme.end ?? schemes[i + 1]?.packStart;
    const until = stop ? addDays(stop, -1) : null;
    const length = (PILL_REGIMENS[scheme.regimen] ?? PILL_REGIMENS["21+7"]).packLength;
    const packs: Pack[] = [];
    for (let start = scheme.packStart; start <= today && (until === null || start <= until); start = addDays(start, length)) {
      const full = addDays(start, length - 1);
      const cut = until !== null && until < full;
      packs.push({ start, end: cut ? until : full, regimen: scheme.regimen, scheme, cut });
    }
    return packs;
  });
}

function slotsFor(
  pack: Pack,
  today: string,
  periods: ReadonlySet<string>,
  spotting: ReadonlySet<string>,
  logs: ReadonlyMap<string, DailyLogRow>,
): BlisterSlot[] {
  const spec = PILL_REGIMENS[pack.regimen] ?? PILL_REGIMENS["21+7"];
  return Array.from({ length: diffDays(pack.start, pack.end) + 1 }, (_, i) => {
    const date = addDays(pack.start, i);
    const packDay = i + 1;
    const log = logs.get(date);
    return {
      date,
      packDay,
      isBreak: spec.breakDays > 0 && packDay > spec.activeDays,
      tablets: spec.breakDays > 0 && packDay > spec.activeDays && inactiveOn(pack.scheme, date) === "tablets",
      isToday: date === today,
      isFuture: date > today,
      pillStatus: log?.pill_status ?? null,
      hasPeriod: periods.has(date),
      hasSpotting: spotting.has(date),
      symptomCount: log?.symptoms.length ?? 0,
    };
  });
}

function summarize(slots: BlisterSlot[], isCurrent: boolean, logs: ReadonlyMap<string, DailyLogRow>): BlisterSummary {
  const stats: BlisterStats = { activeDays: 0, taken: 0, late: 0, missed: 0, unlogged: 0 };
  const symptoms = new Map<string, number>();
  const bleedingDates: string[] = [];
  let hasData = false;
  for (const s of slots) {
    if (s.hasPeriod) bleedingDates.push(s.date);
    const log = logs.get(s.date);
    if (s.hasPeriod || s.hasSpotting || log) hasData = true;
    if (log) for (const id of new Set(log.symptoms)) symptoms.set(id, (symptoms.get(id) ?? 0) + 1);
    if (!isActivePillDay(s.isBreak) || s.isFuture) continue;
    if (s.pillStatus === "taken") stats.taken++;
    else if (s.pillStatus === "late") stats.late++;
    else if (s.pillStatus === "missed") stats.missed++;
    else if (!s.isToday) stats.unlogged++;
    if (s.pillStatus || !s.isToday) stats.activeDays++;
  }
  return {
    start: slots[0].date,
    end: slots[slots.length - 1].date,
    isCurrent,
    slots,
    bleedingDays: bleedingDates.length,
    bleedingDates,
    spottingDays: slots.filter((s) => s.hasSpotting).length,
    stats,
    topSymptoms: topCounts(symptoms, 3),
    hasData,
  };
}

/**
 * Die Plätze des aktuellen Blisters (je Regime 28: 21+7, 24+4 oder 28 durch) — für die 4×7-Blister-Karte.
 * Leer, wenn die Pille aus ist oder kein Startdatum bekannt ist.
 */
export function buildCurrentBlister(
  pill: PillPrefs,
  periodDays: readonly PeriodDayRow[],
  dailyLogs: readonly DailyLogRow[],
  today: string,
): BlisterSlot[] {
  const day = computePillDay(pill, today);
  if (!day) return [];
  const { periods, spotting } = bleedingSets(periodDays);
  const pack = packsUntil(pill, today).at(-1) as Pack;
  return slotsFor(pack, today, periods, spotting, logMap(dailyLogs));
}

/**
 * Blister-Historie, neuester zuerst: vom Blister des frühesten Datenpunkts bis zum laufenden,
 * gekürzt auf die letzten `maxBlisters`. Ohne jeden Datenpunkt (oder ohne Pille) leer.
 */
export function buildBlisterHistory(
  pill: PillPrefs,
  periodDays: readonly PeriodDayRow[],
  dailyLogs: readonly DailyLogRow[],
  today: string,
  maxBlisters = 8,
): BlisterSummary[] {
  const running = computePillDay(pill, today) !== null;
  const earliest = earliestDate(periodDays, dailyLogs);
  if (earliest === null || earliest > today) return [];
  const { periods, spotting } = bleedingSets(periodDays);
  const logs = logMap(dailyLogs);
  // Ab dem Blister des frühesten Datenpunkts; vor dem Pillenstart gab es keine Blister
  const packs = packsUntil(pill, today).filter((p) => p.end >= earliest);
  return packs
    .reverse()
    .slice(0, Math.max(1, maxBlisters))
    .map((p, i) => summarize(slotsFor(p, today, periods, spotting, logs), running && i === 0, logs));
}

/**
 * Einnahmetreue ab dem ersten Pillen-Log (davor wird nichts gezählt), aktuelle pünktliche Serie
 * und die durchschnittlichen Blutungstage in der Pause (21+7, 24+4) bzw. Zwischenblutungen (28 durch).
 * Nur eingetragene Tage zählen für den Prozentwert — fehlende Einträge werden separat ausgewiesen.
 */
export function pillAdherenceStats(
  pill: PillPrefs,
  periodDays: readonly PeriodDayRow[],
  dailyLogs: readonly DailyLogRow[],
  today: string,
): PillAdherence {
  const spec = PILL_REGIMENS[pill.regimen] ?? PILL_REGIMENS["21+7"];
  const kind = spec.breakDays > 0 ? "break" : "breakthrough";
  const empty: PillAdherence = {
    hasLogs: false,
    firstLogDate: null,
    taken: 0,
    late: 0,
    missed: 0,
    logged: 0,
    unlogged: 0,
    onTimeRate: null,
    takenRate: null,
    streak: 0,
    bleeding: { kind, avgDays: null, blisters: 0, totalDays: 0 },
  };
  if (!computePillDay(pill, today)) return empty;

  const logs = logMap(dailyLogs);
  const { periods } = bleedingSets(periodDays);

  // Erster Pillen-Log eines aktiven Tages (Einträge an Pausentagen oder in der Zukunft zählen nicht)
  let firstLogDate: string | null = null;
  for (const l of dailyLogs) {
    if (!l.pill_status || l.date > today) continue;
    if (computePillDay(pill, l.date)?.isBreak !== false) continue;
    if (firstLogDate === null || l.date < firstLogDate) firstLogDate = l.date;
  }

  const result: PillAdherence = { ...empty, firstLogDate, hasLogs: firstLogDate !== null };
  if (firstLogDate !== null) {
    for (let date = firstLogDate; date <= today; date = addDays(date, 1)) {
      if (computePillDay(pill, date)?.isBreak !== false) continue;
      const st = logs.get(date)?.pill_status;
      if (st === "taken") result.taken++;
      else if (st === "late") result.late++;
      else if (st === "missed") result.missed++;
      else if (date !== today) result.unlogged++;
    }
    result.logged = result.taken + result.late + result.missed;
    if (result.logged > 0) {
      result.onTimeRate = Math.round((result.taken / result.logged) * 100);
      result.takenRate = Math.round(((result.taken + result.late) / result.logged) * 100);
    }
  }

  // Serie: rückwärts ab heute über aktive Tage; heute ohne Eintrag unterbricht nicht
  for (let date = today, steps = 0; steps < 4000; date = addDays(date, -1), steps++) {
    if (firstLogDate === null || date < firstLogDate) break;
    const day = computePillDay(pill, date);
    if (!day) break; // die Serie reicht nicht über eine Zeit ohne Pille
    if (day.isBreak) continue;
    const st = logs.get(date)?.pill_status ?? null;
    if (st === "taken") result.streak++;
    else if (date === today && st === null) continue;
    else break;
  }

  // Blutung: ab dem Blister des frühesten Datenpunkts
  const earliest = earliestDate(periodDays, dailyLogs);
  if (earliest !== null && earliest <= today) {
    // Nur Blister derselben Art wie das aktuelle Schema, angebrochene Pausen zählen nicht
    const packs = packsUntil(pill, today).filter((p) => p.end >= earliest);
    if (packs.length > 0) {
      let totalDays = 0;
      let blisters = 0;
      for (const pack of packs) {
        const own = PILL_REGIMENS[pack.regimen] ?? PILL_REGIMENS["21+7"];
        if ((own.breakDays > 0 ? "break" : "breakthrough") !== kind) continue;
        if (kind === "break") {
          if (pack.cut) continue;
          const from = addDays(pack.start, own.activeDays);
          if (pack.end >= today) continue; // Pause noch nicht abgeschlossen: sonst würde der Ø zu früh sinken
          // Beginnen die Daten erst nach Pausenbeginn, ist die Pause nicht vollständig erfasst
          if (earliest > from) continue;
          // Eine in der Pause begonnene, zusammenhängende Blutung zählt ganz zu dieser Pause
          let days = 0;
          let running = false;
          for (let d = from; d <= pack.end || (running && periods.has(d) && d <= today); d = addDays(d, 1)) {
            running = periods.has(d);
            if (running) days++;
          }
          totalDays += days;
          blisters++;
        } else {
          if (pack.end >= today) continue; // nur abgeschlossene Blister
          let days = 0;
          for (let d = pack.start < earliest ? earliest : pack.start; d <= pack.end; d = addDays(d, 1)) if (periods.has(d)) days++;
          totalDays += days;
          blisters++;
        }
      }
      result.bleeding = { kind, blisters, totalDays, avgDays: blisters > 0 ? round1(totalDays / blisters) : null };
    }
  }
  return result;
}

export interface PillReport {
  /** `to`: letzter Tag des Schemas; fehlt, solange es läuft. */
  schemes: { from: string; to?: string; label: string }[];
  intake: { taken: number; late: number; missed: number; unlogged: number };
  /** Zusammenhängende Blutungen, eingeordnet nach dem Tag, an dem sie begannen. */
  bleedings: { start: string; end: string; days: number; where: "after" | "break" | "active" }[];
  spottingDays: string[];
}

/** Tage für „Schmerz an Periodentagen“ (echte Perioden) und, mit Pille, an Blutungstagen. Ohne Schmierblutung. */
export function painDays(periodDays: readonly PeriodDayInput[], pill: readonly PillRange[]): { period: Set<string>; pill: Set<string> } {
  const flow = new Set(periodDays.filter((d) => d.flow_intensity !== "spotting").map((d) => d.date));
  const of = (status: "period" | "pill") =>
    new Set(bleedingEpisodes([...periodDays], pill).filter((e) => e.status === status).flatMap((e) => e.days).filter((d) => flow.has(d)));
  return { period: of("period"), pill: of("pill") };
}

/** Pillenteil des Arztberichts: nur Abschnitte, die den Zeitraum berühren. null, wenn keiner. */
export function buildPillReport(
  pill: PillPrefs,
  periodDays: readonly PeriodDayRow[],
  dailyLogs: readonly DailyLogRow[],
  range: { start: string; end: string },
  lang: Lang = "de",
): PillReport | null {
  const t = dictOf(lang).pill;
  const all = pillSchemes(pill);
  const touching = all
    .map((s, i) => ({ ...s, stop: s.end ?? all[i + 1]?.packStart }))
    .filter((s) => s.packStart <= range.end && (!s.stop || s.stop > range.start));
  if (touching.length === 0) return null;
  const ranges = pillRanges(pill);
  const within = (d: string) => d >= range.start && d <= range.end;
  // Je Schema ein Abschnitt, bei einem Wechsel Pause/Tabletten einer je Wert
  const schemes = touching.flatMap((s) => {
    const spec = PILL_REGIMENS[s.regimen] ?? PILL_REGIMENS["21+7"];
    const changes = spec.breakDays === 0 ? [] : (s.inactiveBefore ?? []).filter((c) => c.until > s.packStart && (!s.stop || c.until < s.stop));
    const starts = [s.packStart, ...changes.map((c) => c.until)];
    return starts.flatMap((from, i) => {
      const stop = starts[i + 1] ?? s.stop;
      if (from > range.end || (stop && stop <= range.start)) return [];
      const rest = spec.breakDays === 0 ? "" : inactiveOn(s, from) === "tablets" ? t.reportTablets : t.reportPause;
      return [{ from, ...(stop ? { to: addDays(stop, -1) } : {}), label: `${t.regimens[spec.id].label}${rest}` }];
    });
  });

  const logs = logMap(dailyLogs);
  const intake = { taken: 0, late: 0, missed: 0, unlogged: 0 };
  // Gezählt wird ab dem allerersten Eintrag an einem Wirkstofftag, auch wenn er vor dem Zeitraum liegt
  const firstLog = dailyLogs
    .filter((l) => l.pill_status && l.date <= range.end && computePillDay(pill, l.date)?.isBreak === false)
    .map((l) => l.date)
    .sort()[0];
  for (let d = firstLog && firstLog < range.start ? range.start : firstLog; d !== undefined && d <= range.end; d = addDays(d, 1)) {
    if (computePillDay(pill, d)?.isBreak !== false) continue;
    const st = logs.get(d)?.pill_status;
    if (st) intake[st]++;
    else if (d !== range.end) intake.unlogged++;
  }

  const bleedings = bleedingEpisodes([...periodDays], ranges)
    .filter((e) => e.status === "pill" && within(e.start))
    .map((e) => {
      const day = computePillDay(pill, e.start);
      const where = !day ? "after" : day.isBreak ? "break" : "active";
      return { start: e.start, end: e.end, days: e.length, where } as PillReport["bleedings"][number];
    });
  const { spotting } = bleedingSets(periodDays);
  return { schemes, intake, bleedings, spottingDays: [...spotting].filter((d) => within(d) && isPillTime(d, ranges)).sort() };
}

/** Häufigste Symptome und Stimmungen eines Zyklus — für die antippbare Zyklus-Detailkarte. */
export function cycleDetailSummary(cycle: Cycle, dailyLogs: readonly DailyLogRow[]): CycleDetail {
  const running = cycle.nextStart === null;
  const end = cycle.nextStart === null ? null : addDays(cycle.nextStart, -1);
  const symptoms = new Map<string, number>();
  const moods = new Map<string, number>();
  let loggedDays = 0;
  let energySum = 0;
  let energyN = 0;
  let painSum = 0;
  let painN = 0;
  for (const l of dailyLogs) {
    if (l.date < cycle.start || (end !== null && l.date > end)) continue;
    loggedDays++;
    for (const id of new Set(l.symptoms)) symptoms.set(id, (symptoms.get(id) ?? 0) + 1);
    for (const id of new Set(l.moods)) moods.set(id, (moods.get(id) ?? 0) + 1);
    if (l.energy_level != null) {
      energySum += l.energy_level;
      energyN++;
    }
    if (l.pain_level != null) {
      painSum += l.pain_level;
      painN++;
    }
  }
  return {
    start: cycle.start,
    end,
    length: cycle.nextStart === null ? null : diffDays(cycle.start, cycle.nextStart),
    periodLength: cycle.periodLength,
    running,
    loggedDays,
    topSymptoms: topCounts(symptoms, 3),
    topMoods: topCounts(moods, 3),
    avgEnergy: energyN ? round1(energySum / energyN) : null,
    avgPain: painN ? round1(painSum / painN) : null,
  };
}
