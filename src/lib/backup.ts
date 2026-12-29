/**
 * Sicherung (JSON): Profil, Periodentage und Tageseinträge.
 * Rein und ohne IndexedDB, damit die Prüfung ungültiger Dateien vollständig testbar ist.
 * Zettel liegen auf dem Server und gehören nicht in die Sicherung.
 */

import { cleanViewPrefs } from "./view-prefs";
import { dictOf, isLang, type Lang } from "./i18n";
import { MIN_VALID_CYCLE, MAX_VALID_CYCLE } from "./cycle-engine";
import { cleanLibido, cleanSexActivities } from "./catalog";
import type { FlowIntensity } from "./cycle-engine";
import { DEFAULT_PILL_PREFS, PILL_REGIMENS, type PillInactive, type PillInactiveChange, type PillPrefs, type PillRegimen, type PillScheme } from "./pill";
import { DEFAULT_APP_PROFILE, DEFAULT_REMINDER_PREFS, type DailyLogRow, type PeriodDayRow, type Profile, type ThemeMode } from "./types";
import { validTimeZone } from "./reminders";

export const BACKUP_VERSION = 1;
/** Obergrenzen gegen kaputte oder riesige Dateien (≈ 50 Jahre tägliche Einträge). */
const MAX_ROWS = 20_000;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export interface AppBackup {
  app: "cycle";
  version: number;
  exported_at: string;
  profile: Profile | null;
  period_days: PeriodDayRow[];
  daily_logs: DailyLogRow[];
}

export type BackupResult = { ok: true; data: AppBackup } | { ok: false; error: string };

const FLOWS: readonly FlowIntensity[] = ["spotting", "light", "medium", "heavy"];
const THEMES: readonly ThemeMode[] = ["auto", "dark", "light"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const m = ISO.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const ts = (v: unknown, fallback: string) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : fallback);
const intIn = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const ids = (v: unknown): string[] | null => {
  if (!Array.isArray(v) || v.length > 50) return null;
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== "string" || !x || x.length > 40) return null;
    if (!out.includes(x)) out.push(x);
  }
  return out;
};

function parseChanges(v: unknown): PillInactiveChange[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 200)
    .flatMap((c) => (isObj(c) && isIsoDate(c.until) && (c.inactive === "tablets" || c.inactive === "pause") ? [{ until: c.until, inactive: c.inactive as PillInactive }] : []))
    .sort((a, b) => a.until.localeCompare(b.until));
}

function parseSchemes(list: unknown[]): PillScheme[] {
  return list.slice(0, 200).flatMap((h) => {
    if (!isObj(h) || typeof h.regimen !== "string" || !(h.regimen in PILL_REGIMENS) || !isIsoDate(h.packStart)) return [];
    // Ein Ende vor dem Start ist ein kaputter Eintrag
    if (isIsoDate(h.end) && h.end <= h.packStart) return [];
    const inactive = h.inactive === "tablets" || h.inactive === "pause" ? h.inactive : undefined;
    const before = parseChanges(h.inactiveBefore);
    return [{ regimen: h.regimen as PillRegimen, packStart: h.packStart, ...(inactive ? { inactive } : {}), ...(before.length ? { inactiveBefore: before } : {}), ...(isIsoDate(h.end) ? { end: h.end } : {}) }];
  });
}

function parseProfile(v: unknown, now: string, lang: Lang): Profile | null {
  if (v === null || v === undefined) return null;
  if (!isObj(v)) throw new Error(dictOf(lang).backup.errors.profile);
  const d = DEFAULT_APP_PROFILE;
  const rp = isObj(v.reminder_prefs) ? v.reminder_prefs : {};
  const pp = isObj(v.pill_prefs) ? v.pill_prefs : {};
  const pill_prefs: PillPrefs = {
    enabled: typeof pp.enabled === "boolean" ? pp.enabled : DEFAULT_PILL_PREFS.enabled,
    regimen: typeof pp.regimen === "string" && pp.regimen in PILL_REGIMENS ? (pp.regimen as PillRegimen) : DEFAULT_PILL_PREFS.regimen,
    packStart: isIsoDate(pp.packStart) ? pp.packStart : DEFAULT_PILL_PREFS.packStart,
    ...(pp.inactive === "tablets" || pp.inactive === "pause" ? { inactive: pp.inactive } : {}),
    ...(Array.isArray(pp.inactiveBefore) ? { inactiveBefore: parseChanges(pp.inactiveBefore) } : {}),
    ...(isIsoDate(pp.savedOn) ? { savedOn: pp.savedOn } : {}),
    ...(isIsoDate(pp.endDate) && !(isIsoDate(pp.packStart) && pp.endDate <= pp.packStart) ? { endDate: pp.endDate } : {}),
    ...(Array.isArray(pp.history) ? { history: parseSchemes(pp.history) } : {}),
    reminderEnabled: typeof pp.reminderEnabled === "boolean" ? pp.reminderEnabled : DEFAULT_PILL_PREFS.reminderEnabled,
    reminderTime: typeof pp.reminderTime === "string" && HHMM.test(pp.reminderTime) ? pp.reminderTime : DEFAULT_PILL_PREFS.reminderTime,
  };
  return {
    display_name: (str(v.display_name, 40) ?? d.display_name).trim() || d.display_name,
    avg_cycle_length: intIn(v.avg_cycle_length, MIN_VALID_CYCLE, MAX_VALID_CYCLE) ?? d.avg_cycle_length,
    avg_period_length: intIn(v.avg_period_length, 1, 14) ?? d.avg_period_length,
    luteal_phase_length: intIn(v.luteal_phase_length, 8, 20) ?? d.luteal_phase_length,
    show_fertile: v.show_fertile !== false,
    theme_mode: THEMES.includes(v.theme_mode as ThemeMode) ? (v.theme_mode as ThemeMode) : d.theme_mode,
    day_start: typeof v.day_start === "string" && HHMM.test(v.day_start) ? v.day_start : d.day_start,
    night_start: typeof v.night_start === "string" && HHMM.test(v.night_start) ? v.night_start : d.night_start,
    onboarding_completed: true,
    reminder_prefs: {
      enabled: typeof rp.enabled === "boolean" ? rp.enabled : DEFAULT_REMINDER_PREFS.enabled,
      time: typeof rp.time === "string" && HHMM.test(rp.time) ? rp.time : DEFAULT_REMINDER_PREFS.time,
      daysBeforePeriod: intIn(rp.daysBeforePeriod, 0, 7) ?? DEFAULT_REMINDER_PREFS.daysBeforePeriod,
      onPeriodStart: typeof rp.onPeriodStart === "boolean" ? rp.onPeriodStart : DEFAULT_REMINDER_PREFS.onPeriodStart,
      fertileWindow: typeof rp.fertileWindow === "boolean" ? rp.fertileWindow : DEFAULT_REMINDER_PREFS.fertileWindow,
      pmsHint: typeof rp.pmsHint === "boolean" ? rp.pmsHint : DEFAULT_REMINDER_PREFS.pmsHint,
    },
    pill_prefs,
    ...(validTimeZone(v.time_zone) ? { time_zone: v.time_zone as string } : {}),
    ...(isLang(v.language) ? { language: v.language } : {}),
    ...(isObj(v.view_prefs) ? { view_prefs: cleanViewPrefs(v.view_prefs) } : {}),
    updated_at: now,
  };
}

/** Prüft eine eingelesene Datei (bereits per JSON.parse) und liefert eine bereinigte Sicherung oder eine verständliche Fehlermeldung. */
export function parseBackup(raw: unknown, now = new Date().toISOString(), lang: Lang = "de"): BackupResult {
  const err = dictOf(lang).backup.errors;
  try {
    if (!isObj(raw) || raw.app !== "cycle") return { ok: false, error: err.foreign };
    const version = typeof raw.version === "number" ? raw.version : NaN;
    if (!Number.isInteger(version) || version < 1) return { ok: false, error: err.format };
    if (version > BACKUP_VERSION) return { ok: false, error: err.newer };
    if (!Array.isArray(raw.period_days) || !Array.isArray(raw.daily_logs)) return { ok: false, error: err.missing };
    if (raw.period_days.length > MAX_ROWS || raw.daily_logs.length > MAX_ROWS) return { ok: false, error: err.huge };

    const periods = new Map<string, PeriodDayRow>();
    for (const r of raw.period_days) {
      if (!isObj(r) || !isIsoDate(r.date) || !FLOWS.includes(r.flow_intensity as FlowIntensity)) {
        return { ok: false, error: err.periodDay };
      }
      periods.set(r.date, {
        date: r.date,
        flow_intensity: r.flow_intensity as FlowIntensity,
        created_at: ts(r.created_at, now),
        ...(r.long_cycle_ok === true ? { long_cycle_ok: true } : {}),
        ...(typeof r.counts_as_period === "boolean" ? { counts_as_period: r.counts_as_period } : {}),
      });
    }

    const logs = new Map<string, DailyLogRow>();
    for (const r of raw.daily_logs) {
      const symptoms = isObj(r) ? ids(r.symptoms ?? []) : null;
      const moods = isObj(r) ? ids(r.moods ?? []) : null;
      if (!isObj(r) || !isIsoDate(r.date) || !symptoms || !moods) return { ok: false, error: err.log };
      const discharge = r.discharge == null ? null : str(r.discharge, 40);
      const note = r.note == null ? null : str(r.note, 2000);
      if ((r.discharge != null && discharge === null) || (r.note != null && note === null)) {
        return { ok: false, error: err.log };
      }
      const sex = cleanSexActivities(Array.isArray(r.sex_activities) ? r.sex_activities : []);
      const libido = cleanLibido(r.libido);
      logs.set(r.date, {
        date: r.date,
        symptoms,
        moods,
        discharge,
        note,
        energy_level: intIn(r.energy_level, 1, 5),
        pain_level: intIn(r.pain_level, 1, 5),
        ...(r.pill_status === "taken" || r.pill_status === "late" || r.pill_status === "missed" ? { pill_status: r.pill_status } : {}),
        ...(sex.length ? { sex_activities: sex } : {}),
        ...(libido ? { libido } : {}),
        updated_at: ts(r.updated_at, now),
      });
    }

    const byDate = <T extends { date: string }>(m: Map<string, T>) => [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
    return {
      ok: true,
      data: {
        app: "cycle",
        version,
        exported_at: ts(raw.exported_at, now),
        profile: parseProfile(raw.profile, now, lang),
        period_days: byDate(periods),
        daily_logs: byDate(logs),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : err.generic };
  }
}

/** Liest Dateitext sicher ein (kaputtes JSON führt zu einer Meldung statt einem Absturz). */
export function parseBackupText(text: string, now?: string, lang: Lang = "de"): BackupResult {
  const t = dictOf(lang).backup;
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: t.tooBig };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: t.errors.json };
  }
  return parseBackup(raw, now, lang);
}

export function makeBackup(profile: Profile | null, periodDays: readonly PeriodDayRow[], dailyLogs: readonly DailyLogRow[], now = new Date().toISOString()): AppBackup {
  return {
    app: "cycle",
    version: BACKUP_VERSION,
    exported_at: now,
    profile,
    period_days: [...periodDays],
    daily_logs: [...dailyLogs],
  };
}
