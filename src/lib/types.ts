import type { Lang } from "./i18n";
import type { Libido } from "./catalog";
import type { FlowIntensity } from "./cycle-engine";
import type { ViewPrefs } from "./view-prefs";
import { DEFAULT_PILL_PREFS, type PillPrefs, type PillStatus } from "./pill";

export type ThemeMode = "auto" | "dark" | "light";

export interface ReminderPrefs {
  enabled: boolean;
  /** "HH:MM" in der Zeitzone des Profils: ab dieser Uhrzeit ist die Erinnerung 120 Minuten lang fällig. */
  time: string;
  daysBeforePeriod: number;
  onPeriodStart: boolean;
  fertileWindow: boolean;
  pmsHint: boolean;
}

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  enabled: false,
  time: "09:00",
  daysBeforePeriod: 2,
  onPeriodStart: true,
  fertileWindow: false,
  pmsHint: true,
};

export interface Profile {
  display_name: string;
  avg_cycle_length: number;
  avg_period_length: number;
  luteal_phase_length: number;
  /** Schalter „Fruchtbare Tage anzeigen“ (fehlt = an). */
  show_fertile?: boolean;
  /** auto = nach Uhrzeit (Tag/Nacht), sonst fest. */
  theme_mode: ThemeMode;
  /** "HH:MM" Beginn der Tag-Welt / der Nacht-Welt (Standard 07:00 / 20:00). */
  day_start: string;
  night_start: string;
  onboarding_completed: boolean;
  reminder_prefs: ReminderPrefs;
  pill_prefs?: PillPrefs;
  /** IANA-Zeitzone des zuletzt genutzten Geräts; danach richten sich die Erinnerungen. */
  time_zone?: string;
  /** Sprache der Oberfläche, Pushes und Berichte; fehlt bei alten Profilen. */
  language?: Lang;
  /** Welche Bereiche und Angaben gezeigt werden (fehlt = Standard). */
  view_prefs?: ViewPrefs;
  updated_at: string;
}

export const DEFAULT_APP_PROFILE: Profile = {
  display_name: "",
  avg_cycle_length: 28,
  avg_period_length: 5,
  luteal_phase_length: 13,
  show_fertile: true,
  theme_mode: "auto",
  day_start: "07:00",
  night_start: "20:00",
  onboarding_completed: false,
  reminder_prefs: DEFAULT_REMINDER_PREFS,
  pill_prefs: DEFAULT_PILL_PREFS,
  updated_at: new Date(0).toISOString(),
};

export interface PeriodDayRow {
  date: string;
  flow_intensity: FlowIntensity;
  created_at: string;
  /** Rückfrage zu einem auffällig langen Zyklus beantwortet: „war wirklich so lang“. */
  long_cycle_ok?: boolean | null;
  counts_as_period?: boolean | null;
}

export interface DailyLogRow {
  date: string;
  symptoms: string[];
  moods: string[];
  discharge: string | null;
  note: string | null;
  /** 1 (sehr niedrig) bis 5 (voller Energie), optional. */
  energy_level?: number | null;
  /** 1 (leicht) bis 5 (sehr stark), optional. */
  pain_level?: number | null;
  /** Optionaler Pillen-Status für diesen Tag (wenn Pille aktiv). */
  pill_status?: PillStatus | null;
  /** Sex, Verhütung & Co. (IDs aus `SEX_ACTIVITIES`), optional. */
  sex_activities?: string[];
  /** Lust / Libido des Tages, optional. */
  libido?: Libido | null;
  updated_at: string;
}

export interface LoveNote {
  id: string;
  message: string;
  sticker: string | null;
  is_read: boolean;
  read_at: string | null;
  /** Optional mit einem Herz reagiert. */
  reacted: boolean;
  created_at: string;
}

export type SyncStatus = "local" | "offline" | "syncing" | "synced" | "error";

/** Tabellen, die zwischen IndexedDB und Supabase abgeglichen werden. */
export type SyncTable = "period_days" | "daily_logs" | "profile" | "love_notes";

export type OutboxOp =
  | { id?: number; table: "period_days"; op: "upsert"; key: string; payload: PeriodDayRow }
  | { id?: number; table: "period_days"; op: "delete"; key: string }
  | { id?: number; table: "daily_logs"; op: "upsert"; key: string; payload: DailyLogRow }
  | { id?: number; table: "daily_logs"; op: "delete"; key: string }
  | { id?: number; table: "profile"; op: "upsert"; key: "profile"; payload: Profile }
  | { id?: number; table: "love_notes"; op: "upsert"; key: string; payload: Pick<LoveNote, "id" | "is_read" | "read_at" | "reacted"> };

export type PeriodDayPatch = Pick<PeriodDayRow, "long_cycle_ok" | "counts_as_period">;

export interface LogPatch {
  symptoms?: string[];
  moods?: string[];
  discharge?: string | null;
  note?: string | null;
  /** 1 (erschöpft) … 5 (voller Energie); null hebt die Auswahl auf. */
  energy_level?: number | null;
  /** 1 (leicht) … 5 (sehr stark); null hebt die Auswahl auf. */
  pain_level?: number | null;
  /** Pillen-Status des Tages; null hebt die Auswahl auf. */
  pill_status?: PillStatus | null;
  /** Sex, Verhütung & Co. (IDs aus `SEX_ACTIVITIES`); leer hebt die Auswahl auf. */
  sex_activities?: string[];
  /** Lust des Tages; null hebt die Auswahl auf. */
  libido?: Libido | null;
}

/** Ein Tageseintrag, in dem nichts (mehr) steht. */
export const isEmptyLog = (l: DailyLogRow): boolean =>
  l.symptoms.length === 0 &&
  l.moods.length === 0 &&
  !l.discharge &&
  !(l.note && l.note.trim()) &&
  l.energy_level == null &&
  l.pain_level == null &&
  l.pill_status == null &&
  (l.sex_activities?.length ?? 0) === 0 &&
  l.libido == null;
