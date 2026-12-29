import {
  computeCycleInfo,
  diffDays,
  PMS_DAYS,
  toISODate,
  type PeriodDayInput,
} from "./cycle-engine";
import { computePillDay, DEFAULT_PILL_PREFS, pillRanges, type PillStatus } from "./pill";
import type { Profile } from "./types";
import { APP_NAME } from "./brand";
import { dictOf, type Lang } from "./i18n";
import { parseTimeToMinutes } from "./time-of-day";

export interface Reminder {
  kind: "before-period" | "period-start" | "fertile-window" | "pms" | "pill";
  title: string;
  body: string;
  /** Kalendertag (Zeitzone des Profils), zu dem die Erinnerung gehört; Schlüssel für die Deduplizierung. */
  date?: string;
}

/** Eine Erinnerung ist ab der Wunschuhrzeit fällig und bleibt so lange gültig (Cron läuft alle 5 Minuten). */
export const REMINDER_WINDOW_MINUTES = 120;
export const DEFAULT_TIME_ZONE = "Europe/Berlin";

/** Gültiger IANA-Name, sonst undefined. */
export function validTimeZone(v: unknown): string | undefined {
  if (typeof v !== "string" || !v || v.length > 64) return undefined;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: v });
    return v;
  } catch {
    return undefined;
  }
}

/** Zeitzone des Geräts (im Browser und auf dem Server verfügbar). */
export const deviceTimeZone = () => validTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** Lokales Datum und Minuten seit Mitternacht in einer Zeitzone. */
export function localDateTime(now: Date, timeZone = DEFAULT_TIME_ZONE): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { date: todayInTimeZone(now, timeZone), minutes: (get("hour") % 24) * 60 + get("minute") };
}

/**
 * Ist `now` im Fenster [Wunschzeit, Wunschzeit + windowMinutes] des Kalendertags `date`?
 * `date` ist standardmäßig heute (lokal); über Mitternacht hinweg zählt das Fenster zum Starttag.
 */
export function isTimeWindowDue(
  now: Date,
  time: string,
  opts: { date?: string; timeZone?: string; windowMinutes?: number; fallback?: string } = {},
): boolean {
  const local = localDateTime(now, opts.timeZone);
  const date = opts.date ?? local.date;
  const target = parseTimeToMinutes(time, opts.fallback ?? "09:00");
  const elapsed = diffDays(date, local.date) * 1440 + local.minutes - target;
  return elapsed >= 0 && elapsed <= (opts.windowMinutes ?? REMINDER_WINDOW_MINUTES);
}

/** Kalendertag in einer Zeitzone als ISO-String (der Server läuft in UTC). */
export function todayInTimeZone(now: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA liefert YYYY-MM-DD
}

/** Klartext auf dem Sperrbildschirm (bewusst so). */
export const pillReminder = (lang: Lang = "de"): Reminder => ({ kind: "pill", title: APP_NAME, body: dictOf(lang).reminders.pill });

/**
 * Pillen-Erinnerung: nur bei aktiver Pille mit Erinnerung, nicht in einer Einnahmepause
 * (wirkstofffreie Tabletten werden dagegen täglich erinnert)
 * und nur, solange heute noch nicht „genommen“ oder „später genommen“ eingetragen ist.
 */
export function pillReminderDue(
  profile: Pick<Profile, "pill_prefs">,
  today: string,
  todayPillStatus: PillStatus | null | undefined,
): boolean {
  const pill = { ...DEFAULT_PILL_PREFS, ...(profile.pill_prefs ?? {}) };
  if (!pill.enabled || !pill.reminderEnabled) return false;
  const day = computePillDay(pill, today);
  if (!day?.loggable) return false;
  // Eine vergessene Tablette ohne Wirkstoff muss niemand nachholen
  if (day.isBreak && todayPillStatus === "missed") return false;
  return todayPillStatus !== "taken" && todayPillStatus !== "late";
}

/**
 * Wählt die Erinnerungen, die heute fällig sind (reine Funktion, damit sie testbar ist).
 * Pro Tag höchstens eine pro Art; Texte sind warm und nie alarmierend.
 * Die Pillen-Erinnerung hat einen eigenen Schalter und kommt auch ohne Zyklus-Erinnerungen.
 */
export function selectReminders(
  profile: Pick<
    Profile,
    "display_name" | "avg_cycle_length" | "avg_period_length" | "luteal_phase_length" | "show_fertile" | "reminder_prefs" | "pill_prefs" | "time_zone" | "language"
  >,
  periodDays: PeriodDayInput[],
  today: string,
  todayPillStatus: PillStatus | null = null,
  /** Mit Uhrzeit: nur Erinnerungen im Zeitfenster. Ohne: alle, die an diesem Tag fällig sind. */
  now?: Date,
): Reminder[] {
  const out: Reminder[] = [];
  const timeZone = validTimeZone(profile.time_zone) ?? DEFAULT_TIME_ZONE;
  const pillTime = profile.pill_prefs?.reminderTime ?? DEFAULT_PILL_PREFS.reminderTime;
  if (pillReminderDue(profile, today, todayPillStatus) && (!now || isTimeWindowDue(now, pillTime, { date: today, timeZone, fallback: "21:00" })))
    out.push({ ...pillReminder(profile.language), date: today });
  // Mit Pille gibt es weder Eisprung noch eine Zyklus-Prognose: nur die Pillen-Erinnerung, keine Periode-/PMS-/Fenster-Hinweise
  if (profile.pill_prefs?.enabled) return out;

  const prefs = profile.reminder_prefs;
  if (!prefs?.enabled) return out;
  if (now && !isTimeWindowDue(now, prefs.time, { date: today, timeZone, fallback: "09:00" })) return out;
  const info = computeCycleInfo(
    periodDays,
    {
      avgCycleLength: profile.avg_cycle_length,
      avgPeriodLength: profile.avg_period_length,
      lutealPhaseLength: profile.luteal_phase_length,
      showFertile: profile.show_fertile,
      pill: pillRanges({ ...DEFAULT_PILL_PREFS, ...(profile.pill_prefs ?? {}) }),
    },
    today,
  );
  if (!info) return out;
  // Ohne Namen keine Anrede, der Satz beginnt dann groß
  const t = dictOf(profile.language).reminders;
  const u = info.uncertaintyDays;
  const name = profile.display_name.trim();
  const say = (text: string) => (name ? `${name}, ${text}` : text[0].toUpperCase() + text.slice(1));

  // Schon in der Periode → keine Vorab-Hinweise mehr
  if (info.phase === "menstruation" || !info.reliable) return out;

  const d = info.daysUntilNextPeriod;
  if (prefs.daysBeforePeriod > 0 && d === prefs.daysBeforePeriod) {
    out.push({
      kind: "before-period",
      title: `${APP_NAME} 🌙`,
      date: today,
      body: say(d === 1 ? t.tomorrow(u) : t.inDays(d, u)),
    });
  }
  if (prefs.onPeriodStart && d === 0) {
    out.push({
      kind: "period-start",
      title: `${APP_NAME} 🌙`,
      date: today,
      body: say(t.start(u)),
    });
  }
  if (prefs.fertileWindow && today === info.fertileWindow?.start) {
    out.push({
      kind: "fertile-window",
      title: `${APP_NAME} 🌙`,
      date: today,
      body: say(t.fertile),
    });
  }
  if (prefs.pmsHint && !info.isLate && d === PMS_DAYS) {
    out.push({
      kind: "pms",
      title: `${APP_NAME} 🌙`,
      date: today,
      body: say(t.pms),
    });
  }
  return out;
}

export { toISODate };
