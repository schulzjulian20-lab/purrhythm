import { addDays, diffDays } from "@/lib/cycle-engine";
import { dictOf, LOCALE, type Lang } from "@/lib/i18n";
import { weekdayOf } from "@/lib/day-map";
import type { WeekStart } from "@/lib/view-prefs";

/** ISO-Kalendertag → Date (UTC-Mitternacht), damit Zeitzonen nie einen Tag verschieben. */
export const parseISO = (iso: string) => new Date(`${iso}T00:00:00Z`);

const FORMATS = {
  long: { weekday: "long", day: "numeric", month: "long" },
  short: { day: "numeric", month: "short" },
  shortYear: { day: "numeric", month: "short", year: "numeric" },
  dayMonth: { day: "numeric", month: "long" },
  fullLong: { day: "numeric", month: "long", year: "numeric" },
  wd: { weekday: "short" },
  wdShortDate: { weekday: "short", day: "numeric", month: "short" },
  month: { month: "long", year: "numeric" },
  monthName: { month: "long" },
  monthShort: { month: "short" },
  full: { day: "2-digit", month: "2-digit", year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

const cache = new Map<string, Intl.DateTimeFormat>();
function format(kind: keyof typeof FORMATS, lang: Lang, date: Date): string {
  const key = `${lang}:${kind}`;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(LOCALE[lang], { ...FORMATS[kind], timeZone: "UTC" })));
  return f.format(date);
}

export const fmtLong = (iso: string, lang: Lang = "de") => format("long", lang, parseISO(iso));
/** „18. Dez.“ */
export const fmtShort = (iso: string, lang: Lang = "de") => format("short", lang, parseISO(iso));
/** „Fr“ */
export const fmtWd = (iso: string, lang: Lang = "de") => format("wd", lang, parseISO(iso)).replace(".", "");
/** „Fr., 18. Dez.“ */
export const fmtWdShort = (iso: string, lang: Lang = "de") => format("wdShortDate", lang, parseISO(iso));
export const fmtMonthShort = (iso: string, lang: Lang = "de") => format("monthShort", lang, parseISO(iso)).replace(".", "");
export const fmtFull = (iso: string, lang: Lang = "de") => format("full", lang, parseISO(iso));
/** „18. Dezember“ */
export const fmtDayMonth = (iso: string, lang: Lang = "de") => format("dayMonth", lang, parseISO(iso));
/** „18. Dezember 2026“ */
export const fmtDateLong = (date: Date, lang: Lang = "de") => format("fullLong", lang, date);
/** Nur der Monatsname („Dezember“). */
export const fmtMonthName = (y: number, m: number, lang: Lang = "de") => format("monthName", lang, new Date(Date.UTC(y, m, 1)));
export const fmtMonth = (y: number, m: number, lang: Lang = "de") => format("month", lang, new Date(Date.UTC(y, m, 1)));
/** Zahl mit Tausender-Trennzeichen der Sprache. */
export const fmtInt = (n: number, lang: Lang = "de") => n.toLocaleString(LOCALE[lang]);

/** Kommazahl im Format der Sprache, ohne Rundung. */
export const fmtDec = (n: number, lang: Lang = "de") => (lang === "de" ? String(n).replace(".", ",") : String(n));

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Spalte eines Tages im Wochenraster: 0 ist der erste, 6 der letzte Tag der Woche. */
export const weekdayIndex = weekdayOf;

/** Kurznamen der Wochentage ab dem gewählten Wochenstart (im Wörterbuch ab Montag). */
export const weekdayNames = (lang: Lang, start: WeekStart): string[] => {
  const names = dictOf(lang).common.weekdays;
  return start === "sun" ? [names[6], ...names.slice(0, 6)] : names;
};

export const isoOf = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export const ymOf = (iso: string) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 });

export function shiftMonth(y: number, m: number, delta: number) {
  const t = y * 12 + m + delta;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
}

/** Tage eines Monats samt Leerzellen vor dem 1. */
export function monthGrid(y: number, m: number, start: WeekStart = "mon"): { lead: number; days: string[] } {
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const first = isoOf(y, m, 1);
  return { lead: weekdayIndex(first, start), days: Array.from({ length: count }, (_, i) => isoOf(y, m, i + 1)) };
}

/** Alle Tage von a bis b (inklusive, Reihenfolge egal). */
export function daysBetween(a: string, b: string): string[] {
  const [s, e] = a <= b ? [a, b] : [b, a];
  const n = diffDays(s, e);
  return Array.from({ length: n + 1 }, (_, i) => addDays(s, i));
}

export function greeting(now: Date, name: string, lang: Lang = "de"): string {
  const h = now.getHours();
  const t = dictOf(lang).greeting;
  if (h < 5) return `${withName(t.awake, name)}?`;
  if (h < 11) return withName(t.morning, name);
  if (h < 14) return withName(t.noon, name);
  if (h < 18) return withName(t.afternoon, name);
  if (h < 22) return withName(t.evening, name);
  return withName(t.night, name);
}

/** Hängt die Anrede nur an, wenn ein Name eingetragen ist. */
export function withName(text: string, name: string): string {
  return name.trim() ? `${text}, ${name.trim()}` : text;
}

export function relativeDay(iso: string, today: string, lang: Lang = "de"): string {
  const d = diffDays(iso, today);
  const t = dictOf(lang).common;
  if (d === 0) return t.today;
  if (d === 1) return t.yesterday;
  return fmtWdShort(iso, lang);
}

/** „22. Dez. 2025“ – mit Jahr, wenn ein Zeitraum über den Jahreswechsel reicht. */
export const fmtShortYear = (iso: string, lang: Lang = "de") => format("shortYear", lang, parseISO(iso));

/** Spalte „Zykluslänge“ im Arztbericht. */
export function cycleLengthText(c: { length: number | null; outlier: boolean; interrupted: boolean }, lang: Lang = "de"): string {
  const t = dictOf(lang);
  if (c.interrupted) return t.report.interrupted;
  if (c.length === null) return t.report.running;
  return `${t.common.days(c.length)}${c.outlier ? " *" : ""}`;
}

/** Volle Wochen rund um einen Monat, inklusive der Nachbartage. */
export function fullWeeks(y: number, m: number, start: WeekStart = "mon"): string[] {
  const { lead, days } = monthGrid(y, m, start);
  const from = addDays(days[0], -lead);
  return Array.from({ length: Math.ceil((lead + days.length) / 7) * 7 }, (_, i) => addDays(from, i));
}
