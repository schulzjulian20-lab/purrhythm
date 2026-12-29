/**
 * Zyklus-Engine
 *
 * Reine Funktionen ohne I/O. Alle Daten sind ISO-Strings `YYYY-MM-DD` (lokaler Kalendertag
 * der Nutzerin). Gerechnet wird über UTC-Tagesnummern, damit Sommer-/Winterzeit nie
 * einen Tag verschiebt.
 */

// ───────────────────────── Konstanten ─────────────────────────

/** Nur Zyklen in diesem Bereich zählen; alles andere ist sehr wahrscheinlich eine Lücke oder ein Tippfehler. */
export const MIN_VALID_CYCLE = 15;
export const MAX_VALID_CYCLE = 90;
/** Mehr als so oft so lang wie der Median der anderen → Rückfrage „Periode vergessen einzutragen?“. */
export const SUSPECT_FACTOR = 1.75;
export const SUSPECT_MIN_OTHERS = 3;
/** Anzahl der jüngsten gültigen Zyklen für den gewichteten Durchschnitt. */
export const AVERAGE_WINDOW = 6;
/** Regelmäßigkeit und Kennzahlen im Verlauf: höchstens so viele gültige Zyklen. */
export const STATS_WINDOW = 12;
/** Die Spanne richtet sich nach den letzten so vielen Zyklen (etwa ein Jahr). */
export const SPREAD_WINDOW = 12;
/** Fehlen höchstens so viele Tage zwischen zwei geloggten Tagen, gehören sie zur selben Periode. */
export const PERIOD_GAP_TOLERANCE = 2;
/** Beginnt eine Blutung früher als so viele Tage nach dem letzten Start, wird nachgefragt. */
export const EARLY_BLEEDING_DAYS = 21;
/** Nach so vielen bestätigten kurzen Zyklen wird nicht mehr gefragt. */
export const CONFIRMED_SHORT_CYCLES = 2;
/** Plausible Perioden-Dauer für Durchschnitte. */
/** Ein einzelner Tag ist meist ein angefangener Eintrag und sagt nichts über die übliche Dauer. */
export const MIN_VALID_PERIOD = 2;
export const MAX_VALID_PERIOD = 10;
/** Fruchtbares Fenster relativ zum Eisprung. */
export const FERTILE_DAYS_BEFORE_OVULATION = 5;
export const FERTILE_DAYS_AFTER_OVULATION = 1;
/** So viele Tage vor der erwarteten Periode beginnt die PMS-Phase. */
export const PMS_DAYS = 5;
/** Außerhalb dieser Zykluslängen (Durchschnitt) zeigt die App kein fruchtbares Fenster. */
export const FERTILE_MIN_CYCLE = 24;
export const FERTILE_MAX_CYCLE = 38;
/** Ab so vielen Tagen Verspätung zeigt der Kalender keine neue Vorhersage mehr. */
export const NO_FORECAST_DAYS_LATE = 7;

// ───────────────────────── Typen ─────────────────────────

export type FlowIntensity = "spotting" | "light" | "medium" | "heavy";

export interface PeriodDayInput {
  date: string;
  flow_intensity?: FlowIntensity;
  /** Am ersten Tag einer Periode: der folgende lange Zyklus ist bestätigt („war wirklich so lang“). */
  long_cycle_ok?: boolean | null;
  /** null: automatisch · true: als Periode bestätigt · false: zählt nicht als Periode. */
  counts_as_period?: boolean | null;
}

export interface DailyLogInput {
  date: string;
  symptoms?: string[];
  moods?: string[];
  discharge?: string | null;
  note?: string | null;
}

export interface CycleProfile {
  avgCycleLength: number;
  avgPeriodLength: number;
  lutealPhaseLength: number;
  /** Schalter „Fruchtbare Tage anzeigen“; fehlt die Angabe, ist er an. */
  showFertile?: boolean;
  /** Pillen-Abschnitte: Blutungen darin sind keine Perioden. */
  pill?: PillRange[];
}

export const DEFAULT_PROFILE: CycleProfile = {
  avgCycleLength: 28,
  avgPeriodLength: 5,
  lutealPhaseLength: 13,
};

/** Ein Pillen-Abschnitt: ab `from`, `to` ist der erste Tag ohne Pille (null: läuft noch). */
export interface PillRange {
  from: string;
  to: string | null;
}

/** So viele pillenfreie Tage ab dem Ende zählt eine beginnende Blutung noch zur Pille (Abbruchblutung). */
export const PILL_AFTER_DAYS = 7;

/** Fruchtbare Tage erst wieder nach so vielen Zyklen seit dem Absetzen: der Körper braucht oft einige Monate. */
export const CYCLES_AFTER_PILL = 3;

/** Liegt der Tag in der Pillenzeit oder unter den ersten 7 Tagen ohne Pille? */
export function isPillTime(date: string, pill: readonly PillRange[]): boolean {
  return pill.some((r) => date >= r.from && (r.to === null || date < addDays(r.to, PILL_AFTER_DAYS)));
}

export type Phase = "menstruation" | "follicular" | "ovulation" | "luteal" | "pms" | "overdue";

export interface Period {
  start: string;
  end: string;
  /** Anzahl Kalendertage von start bis end (inkl.), Lücken eingeschlossen. */
  length: number;
  /** Tatsächlich geloggte Tage. */
  days: string[];
}

export interface BleedingEpisode extends Period {
  status: "period" | "pending" | "rejected" | "pill";
  /** Tage seit dem vorigen Periodenstart; null bei der ersten Blutung. */
  afterDays: number | null;
}

export interface Cycle {
  start: string;
  /** Start der nächsten Periode; null beim laufenden Zyklus. */
  nextStart: string | null;
  /** Länge in Tagen; null beim laufenden Zyklus. */
  length: number | null;
  periodLength: number;
  /** Außerhalb 15–90 Tage → zählt nirgends mit. */
  outlier: boolean;
  /** Auffällig lang und unbestätigt → nicht in der Prognose, aber in Statistik und Bericht. */
  suspect: boolean;
  /** Reicht in eine Pillenzeit hinein → zählt nirgends mit. */
  interrupted: boolean;
}

export interface DateRange {
  start: string;
  end: string;
}

export interface CycleInfo {
  lastPeriodStart: string;
  /** Zyklustag heute (Tag 1 = erster Periodentag). Zählt bei verspäteter Periode weiter. */
  cycleDay: number;
  phase: Phase;
  /** Vorhergesagte Zykluslänge (gewichtet oder Profil-Standard). */
  cycleLength: number;
  periodLength: number;
  /** Zweite Zyklushälfte laut Profil (ungeklemmt), für die Folgezyklen. */
  lutealPhaseLength: number;
  nextPeriodStart: string;
  /** Tage bis zur erwarteten Periode; negativ wenn überfällig. */
  daysUntilNextPeriod: number;
  isLate: boolean;
  daysLate: number;
  /** null, wenn keine fruchtbaren Tage gezeigt werden (siehe `fertileHidden`). */
  ovulationDate: string | null;
  fertileWindow: DateRange | null;
  isFertileToday: boolean;
  fertileHidden: "off" | "afterPill" | "short" | "long" | "irregular" | null;
  /** Ab 3 kurzen, langen oder unregelmäßigen Zyklen: ruhiger Hinweis auf die Praxis. */
  practiceHint: boolean;
  /** ± Tage Spanne der Prognose, nie 0 (siehe `spreadDays`). */
  uncertaintyDays: number;
  /** Noch kein gemessener Zyklus: die Prognose beruht nur auf dem Startwert. */
  provisional: boolean;
  /** Basis der Prognose: nur Profil-Standard oder echte Zyklusdaten. */
  basis: "profile" | "history";
  /** false: mehrere Perioden eingetragen, aber kein verwertbarer Zyklus → keine Prognose zeigen. */
  reliable: boolean;
  /** Jüngster auffällig langer Zyklus, zu dem die Antwort noch fehlt. */
  longCycleQuestion: { start: string; length: number } | null;
  /** Jüngste frühe Blutung ohne Antwort („neue Periode oder Zwischenblutung?“). */
  earlyBleedingQuestion: { start: string; days: string[]; afterDays: number } | null;
}

/** `pill-break`: sanfte Vorschau einer Pillenpause (nur im Pillen-Modus). */
export type DayKind = "period" | "spotting" | "bleeding" | "predicted-period" | "predicted-range" | "ovulation" | "fertile" | "buffer" | "pill-break" | "none";

export interface PredictedCycle {
  periodStart: string;
  periodEnd: string;
  ovulationDate: string | null;
  fertileWindow: DateRange | null;
}

export type Regularity = "unknown" | "regular" | "slightly-irregular" | "irregular";

export interface CycleStats {
  cycleCount: number;
  validCycleCount: number;
  /** Abgeschlossene Zyklen außerhalb 15–90 Tage, die nirgends mitgerechnet werden. */
  excludedCycles: number;
  avgCycleLength: number | null;
  avgPeriodLength: number | null;
  shortestCycle: number | null;
  longestCycle: number | null;
  /** Standardabweichung der gültigen Zykluslängen (1 Nachkommastelle). */
  cycleStdDev: number | null;
  regularity: Regularity;
  /** Unter den betrachteten Zyklen ist ein auffällig langer noch unbeantwortet. */
  openQuestion: boolean;
  /** Letzte Zyklen, neueste zuerst — Grundlage für die Verlaufs-Balken. */
  history: Cycle[];
}

export interface DoctorReport {
  generatedOn: string;
  range: DateRange;
  stats: CycleStats;
  cycles: Cycle[];
  periods: Period[];
  /** Blutungen, die nicht als Periode zählen (Zwischenblutung). */
  intermenstrual: BleedingEpisode[];
  /** false: der Zeitraum liegt ganz in der Pillenzeit, ohne natürliche Periode. */
  natural: boolean;
  /** Tage mit Schmierblutung, die zu keiner Periode gehören. */
  spottingDays: string[];
  symptomFrequency: { symptom: string; days: number }[];
  moodFrequency: { mood: string; days: number }[];
  notes: { date: string; note: string }[];
}

// ───────────────────────── Datums-Helfer ─────────────────────────

const MS_PER_DAY = 86_400_000;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dayNumber(iso: string): number {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Invalid date: "${iso}" (expected YYYY-MM-DD)`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY;
}

export function fromDayNumber(n: number): string {
  return new Date(n * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return fromDayNumber(dayNumber(iso) + days);
}

/** Differenz b − a in Tagen. */
export function diffDays(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

/** Lokaler Kalendertag eines Date-Objekts als ISO-String. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Die letzten `months` Kalendermonate: vom 1. des Monats vor `months − 1` Monaten bis einschließlich heute.
 * 12 Monate ab dem 21.12.2026 sind also 01.01.–21.12.2026: jeder Monat genau einmal, kein doppelter Dezember.
 */
export function monthsRange(months: number, today: string): { from: string; to: string } {
  const idx = Number(today.slice(0, 4)) * 12 + (Number(today.slice(5, 7)) - 1) - (months - 1);
  const y = Math.floor(idx / 12);
  const m = idx - y * 12 + 1;
  return { from: `${y}-${String(m).padStart(2, "0")}-01`, to: today };
}

function inRange(date: string, r: DateRange): boolean {
  return date >= r.start && date <= r.end;
}

// ───────────────────────── Gruppierung ─────────────────────────

/**
 * Fasst eingetragene Tage zu Blutungen zusammen (Lücken ≤ 2 Tage bleiben in einer Blutung).
 * Schmierblutung („Hauch“) eröffnet und verlängert keine Blutung und überbrückt keine Lücke.
 * Nur ein Schmiertag zwischen erstem und letztem Blutungstag gehört dazu.
 *
 * Status je Blutung: `period` zählt als Periode; `pending` begann weniger als 21 Tage nach dem letzten
 * Periodenstart und wartet auf die Antwort; `rejected` zählt auf Wunsch nicht als Periode.
 */
export function bleedingEpisodes(periodDays: PeriodDayInput[], pill: readonly PillRange[] = []): BleedingEpisode[] {
  // Ohne Angabe zur Stärke zählt ein Tag als normale Blutung
  const bleeding = [...new Set(periodDays.filter((d) => d.flow_intensity !== "spotting").map((d) => d.date))].sort();
  const logged = [...new Set(periodDays.map((d) => d.date))].sort();
  const yes = new Set(periodDays.filter((d) => d.counts_as_period === true).map((d) => d.date));
  const no = new Set(periodDays.filter((d) => d.counts_as_period === false).map((d) => d.date));
  const spans: [string, string][] = [];

  for (const date of bleeding) {
    const span = spans.at(-1);
    if (span && diffDays(span[1], date) <= PERIOD_GAP_TOLERANCE + 1) span[1] = date;
    else spans.push([date, date]);
  }

  let lastStart: string | null = null;
  let confirmedShort = 0;
  return spans.map(([start, end]) => {
    const days = logged.filter((d) => d >= start && d <= end);
    const gap = lastStart === null ? null : diffDays(lastStart, start);
    const early = gap !== null && gap < EARLY_BLEEDING_DAYS;
    const confirmed = days.some((d) => yes.has(d));
    let status: BleedingEpisode["status"] = "period";
    // Beginnt die Pille am ersten Periodentag (üblicher Start), ist diese Blutung noch die natürliche Periode und schließt
    // den Zyklus davor ab. Nicht nach einem gerade beendeten Pillen-Abschnitt und nicht bei einer frühen Blutung.
    const startsPill = gap !== null && !(early && !confirmed) && pill.some((r) => r.from === start) && !isPillTime(start, pill.filter((r) => r.from !== start));
    if (isPillTime(start, pill) && !startsPill) status = "pill";
    else if (!confirmed && days.some((d) => no.has(d))) status = "rejected";
    else if (!confirmed && early && confirmedShort < CONFIRMED_SHORT_CYCLES) status = "pending";
    if (status === "period") {
      lastStart = start;
      if (early && confirmed) confirmedShort++;
    }
    return { start, end, length: diffDays(start, end) + 1, days, status, afterDays: gap };
  });
}

/**
 * Tage, die mit „neue Periode“ bestätigt werden: die gefragte Blutung und alle, die bisher als Periode zählten
 * und durch den neuen Start sonst stillschweigend zur offenen Frage würden.
 */
export function confirmPeriod(periodDays: PeriodDayInput[], days: string[], pill: readonly PillRange[] = []): string[] {
  const confirmed = new Set(days);
  const counted = new Set(groupPeriods(periodDays, pill).map((p) => p.start));
  for (;;) {
    const rows = periodDays.map((d) => (confirmed.has(d.date) ? { ...d, counts_as_period: true } : d));
    const flipped = bleedingEpisodes(rows, pill).find((e) => e.status === "pending" && counted.has(e.start));
    if (!flipped) return [...confirmed].sort();
    for (const d of flipped.days) confirmed.add(d);
  }
}

/** Nur die Blutungen, die als Periode zählen. */
export function groupPeriods(periodDays: PeriodDayInput[], pill: readonly PillRange[] = []): Period[] {
  return bleedingEpisodes(periodDays, pill)
    .filter((e) => e.status === "period")
    .map(({ start, end, length, days }) => ({ start, end, length, days }));
}

/** Bildet Zyklen (Start zu Start). Der letzte Zyklus ist der laufende (length/nextStart = null). */
export function buildCycles(periods: Period[], periodDays: PeriodDayInput[] = [], pill: readonly PillRange[] = []): Cycle[] {
  const confirmed = new Set(periodDays.filter((d) => d.long_cycle_ok).map((d) => d.date));
  const cycles = periods.map((p, i) => {
    const next = periods[i + 1];
    const length = next ? diffDays(p.start, next.start) : null;
    return {
      start: p.start,
      nextStart: next ? next.start : null,
      length,
      periodLength: p.length,
      outlier: length !== null && (length < MIN_VALID_CYCLE || length > MAX_VALID_CYCLE),
      suspect: false,
      interrupted: pill.some((r) => r.from >= p.start && (!next || r.from < next.start)),
    };
  });
  const counted = cycles.filter((c) => c.length !== null && !c.outlier && !c.interrupted);
  return cycles.map((c, i) => {
    if (c.length === null || c.outlier || c.interrupted || periods[i].days.some((d) => confirmed.has(d))) return c;
    const others = counted.filter((x) => x !== c).map((x) => x.length as number);
    const suspect = others.length >= SUSPECT_MIN_OTHERS && c.length > SUSPECT_FACTOR * median(others);
    return suspect ? { ...c, suspect } : c;
  });
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// ───────────────────────── Durchschnitte ─────────────────────────

/**
 * Gewichteter Durchschnitt der letzten `window` Werte (Eingabe: älteste zuerst).
 * Gewichte steigen linear: ältester = 1 … jüngster = n. Leere Eingabe → null.
 */
export function weightedAverage(values: number[], window = AVERAGE_WINDOW): number | null {
  const recent = values.slice(-window);
  if (recent.length === 0) return null;
  let sum = 0;
  let weights = 0;
  recent.forEach((v, i) => {
    const w = i + 1;
    sum += v * w;
    weights += w;
  });
  return sum / weights;
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function stdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  // Stichproben-Standardabweichung (n − 1): bei wenigen Zyklen sonst zu klein
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/** Alle zählenden Zykluslängen (Statistik und Bericht). */
function validCycleLengths(cycles: Cycle[]): number[] {
  return cycles.filter((c) => c.length !== null && !c.outlier && !c.interrupted).map((c) => c.length as number);
}

/** Ende des letzten beendeten Pillen-Abschnitts. */
function lastPillEnd(pill: readonly PillRange[], today: string): string | undefined {
  return pill.flatMap((r) => (r.to !== null && r.to <= today ? [r.to] : [])).sort().at(-1);
}

/** Nach der Pille sagen alte Zyklen nichts über die Schwankung danach. */
function cyclesSincePill(cycles: Cycle[], pill: readonly PillRange[], today: string): Cycle[] {
  const end = lastPillEnd(pill, today);
  return end ? cycles.filter((c) => c.start > end) : cycles;
}

/** Eine Regelmäßigkeit für alles: die letzten 12 gültigen Zyklen samt offenem langem Zyklus. */
function recentRegularity(cycles: Cycle[]): { regularity: Regularity; openQuestion: boolean } {
  const recent = cycles.filter((c) => c.length !== null && !c.outlier && !c.interrupted).slice(-STATS_WINDOW);
  return { regularity: regularityOf(recent.map((c) => c.length as number)), openQuestion: recent.some((c) => c.suspect) };
}

/** Zykluslängen für die Prognose: ohne unbestätigte Auffällige. */
function forecastLengths(cycles: Cycle[]): number[] {
  return cycles.filter((c) => c.length !== null && !c.outlier && !c.suspect && !c.interrupted).map((c) => c.length as number);
}

/**
 * Perioden-Längen für Durchschnitte. Die letzte Periode zählt nur, wenn sie sicher vorbei ist
 * (letzter geloggter Tag liegt mindestens 2 Tage zurück), sonst würde eine laufende Periode
 * den Schnitt nach unten ziehen.
 */
function validPeriodLengths(periods: Period[], today: string): number[] {
  return periods
    .filter((p, i) => {
      const isLast = i === periods.length - 1;
      if (isLast && diffDays(p.end, today) < 2) return false;
      return p.length >= MIN_VALID_PERIOD && p.length <= MAX_VALID_PERIOD;
    })
    .map((p) => p.length);
}

// ───────────────────────── Statistik ─────────────────────────

/** Abstand kürzester–längster Zyklus (FIGO nennt je nach Alter 7 oder 9 Tage als regelmäßig). */
export function regularityOf(lengths: number[]): Regularity {
  if (lengths.length < 3) return "unknown";
  const spread = Math.max(...lengths) - Math.min(...lengths);
  return spread <= 7 ? "regular" : spread <= 9 ? "slightly-irregular" : "irregular";
}

export function computeStats(
  periodDays: PeriodDayInput[],
  today: string,
  historySize = 12,
  { pill: allPill = [], window = STATS_WINDOW }: { pill?: readonly PillRange[]; window?: number } = {},
): CycleStats {
  const pill = allPill.filter((r) => r.from <= today);
  // Zukünftige Einträge zählen nicht, genau wie in der Prognose
  const days = periodDays.filter((d) => d.date <= today);
  const periods = groupPeriods(days, pill);
  return statsOf(buildCycles(periods, days, pill), periods, today, historySize, window, pill);
}

/** Kennzahlen zu bereits gebildeten Zyklen und Perioden (Verlauf und Bericht). */
function statsOf(
  cycles: Cycle[],
  periods: Period[],
  today: string,
  historySize: number,
  window: number,
  pill: readonly PillRange[],
): CycleStats {
  const all = cycles.filter((c) => c.length !== null && !c.interrupted);
  // Ab dem ältesten der letzten `window` gültigen Zyklen; Ausreißer davor zählen auch nicht als „nicht eingerechnet“
  const valid = all.filter((c) => !c.outlier);
  const completed = valid.length > window ? all.slice(all.indexOf(valid[valid.length - window])) : all;
  const lengths = validCycleLengths(completed);
  const periodLengths = validPeriodLengths(periods, today);
  const sd = stdDev(lengths);
  // Statistik: einfacher Durchschnitt über alle Zyklen; gewichtet wird nur in der Prognose
  const avgC = mean(lengths);
  const avgP = mean(periodLengths);

  return {
    cycleCount: completed.length,
    validCycleCount: lengths.length,
    excludedCycles: completed.length - lengths.length,
    avgCycleLength: avgC === null ? null : round1(avgC),
    avgPeriodLength: avgP === null ? null : round1(avgP),
    shortestCycle: lengths.length ? Math.min(...lengths) : null,
    longestCycle: lengths.length ? Math.max(...lengths) : null,
    cycleStdDev: sd === null ? null : round1(sd),
    ...recentRegularity(cyclesSincePill(cycles, pill, today)),
    history: cycles.filter((c) => !c.interrupted).reverse().slice(0, historySize),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ───────────────────────── Prognose ─────────────────────────

/** ± Tage: 0 Zyklen 5, 1 Zyklus 4, 2 Zyklen mindestens 3, ab 3 die Stichproben-Streuung, mindestens 2. */
export function spreadDays(lengths: number[]): number {
  if (lengths.length === 0) return 5;
  if (lengths.length === 1) return 4;
  return Math.max(lengths.length === 2 ? 3 : 2, Math.round(stdDev(lengths) as number));
}

/**
 * Berechnet den heutigen Zyklusstatus. Ohne geloggte Periode → null (Onboarding fehlt).
 * Mit nur einer Periode (Erstzyklus) wird mit den Profil-Standardwerten gerechnet.
 */
export function computeCycleInfo(
  periodDays: PeriodDayInput[],
  profile: CycleProfile,
  today: string,
): CycleInfo | null {
  // Zukünftige Einträge ignorieren (Tippfehler im Kalender sollen die Prognose nicht kippen)
  const days = periodDays.filter((d) => d.date <= today);
  // Ein erst künftig beginnender Pillen-Abschnitt ändert heute noch nichts
  const pill = (profile.pill ?? []).filter((r) => r.from <= today);
  // Nach dem Absetzen gibt es bis zur ersten Periode keine Prognose
  if (afterPill(days, pill, today)) return null;
  const episodes = bleedingEpisodes(days, pill);
  const periods = groupPeriods(days, pill);
  if (periods.length === 0) return null;
  const pending = episodes.filter((e) => e.status === "pending").at(-1);

  const cycles = buildCycles(periods, days, pill);
  const lengths = forecastLengths(cycles);
  // Nach der Pille beginnt die Genauigkeit neu
  const pillEnd = lastPillEnd(pill, today);
  const current = cyclesSincePill(cycles, pill, today);
  const recentLengths = forecastLengths(current);
  const suspect = cycles.filter((c) => c.suspect).at(-1);
  // Bis zum ersten neuen Zyklus ist der frühere eigene Durchschnitt nur ein Startwert
  const weightedCycle = weightedAverage(recentLengths.length ? recentLengths : lengths);
  const weightedPeriod = weightedAverage(validPeriodLengths(periods, today));

  const cycleLength = Math.round(weightedCycle ?? profile.avgCycleLength);
  const periodLength = Math.round(weightedPeriod ?? profile.avgPeriodLength);
  const luteal = Number.isFinite(profile.lutealPhaseLength) ? profile.lutealPhaseLength : 13;

  const last = periods[periods.length - 1];
  const lastPeriodStart = last.start;
  const cycleDay = diffDays(lastPeriodStart, today) + 1;

  // Mehrere Perioden, aber kein verwertbarer Zyklus: dann gilt nichts, was nur auf dem Startwert beruht
  const reliable = recentLengths.length > 0 || !current.some((c) => c.length !== null && !c.interrupted);

  const nextPeriodStart = addDays(lastPeriodStart, cycleLength);
  const daysUntilNextPeriod = diffDays(today, nextPeriodStart);
  const isLate = reliable && daysUntilNextPeriod < 0;
  const daysLate = isLate ? -daysUntilNextPeriod : 0;

  const recent = recentRegularity(current);
  const irregular = recent.regularity === "irregular";
  const fertileHidden: CycleInfo["fertileHidden"] =
    profile.showFertile === false
      ? "off"
      : pillEnd && recentLengths.length < CYCLES_AFTER_PILL
        ? "afterPill"
        : cycleLength < FERTILE_MIN_CYCLE
          ? "short"
          : cycleLength > FERTILE_MAX_CYCLE
            ? "long"
            : irregular
              ? "irregular"
              : null;
  const shown = fertileHidden || !reliable ? null : ovulationFor(lastPeriodStart, cycleLength, periodLength, luteal);
  const ovulationDate = shown?.ovulationDate ?? null;
  const fertileWindow = shown?.fertileWindow ?? null;

  const uncertaintyDays = spreadDays(recentLengths.slice(-SPREAD_WINDOW));

  const inMenstruation =
    today <= last.end || (cycleDay <= periodLength && diffDays(last.end, today) <= 1);

  let phase: Phase;
  if (inMenstruation) phase = "menstruation";
  // Ohne Prognose gibt es nur „Periode“ oder die neutrale Einordnung
  else if (!reliable) phase = "follicular";
  else if (today === ovulationDate) phase = "ovulation";
  // Ohne gezeigten Eisprung dient die Rechnung nur noch der groben Einordnung (Bild, Wissens-Karte)
  else if (today < ovulationFor(lastPeriodStart, cycleLength, periodLength, luteal).ovulationDate) phase = "follicular";
  else if (daysLate > uncertaintyDays) phase = "overdue";
  else if (daysUntilNextPeriod <= PMS_DAYS) phase = "pms";
  else phase = "luteal";

  return {
    lastPeriodStart,
    cycleDay,
    phase,
    cycleLength,
    periodLength,
    lutealPhaseLength: luteal,
    nextPeriodStart,
    daysUntilNextPeriod,
    isLate,
    daysLate,
    ovulationDate,
    fertileWindow,
    isFertileToday: fertileWindow !== null && inRange(today, fertileWindow),
    fertileHidden,
    // Solange die Rückfrage offen ist, kein Praxis-Hinweis wegen Schwankung
    practiceHint: reliable && fertileHidden !== null && fertileHidden !== "off" && fertileHidden !== "afterPill" && recentLengths.length >= 3 && !(fertileHidden === "irregular" && recent.openQuestion),
    uncertaintyDays,
    provisional: recentLengths.length === 0,
    basis: lengths.length > 0 ? "history" : "profile",
    reliable,
    longCycleQuestion: suspect ? { start: suspect.start, length: suspect.length as number } : null,
    earlyBleedingQuestion: pending ? { start: pending.start, days: pending.days, afterDays: pending.afterDays as number } : null,
  };
}

/** Pille abgesetzt und seither noch keine Periode: seit wann (erster Tag ohne Pille). */
export function afterPill(periodDays: PeriodDayInput[], pill: readonly PillRange[], today: string): { since: string; days: number } | null {
  if (pill.some((r) => r.from <= today && (r.to === null || r.to > today))) return null;
  const since = pill.flatMap((r) => (r.to !== null && r.to <= today ? [r.to] : [])).sort().at(-1);
  if (!since) return null;
  const back = groupPeriods(periodDays.filter((d) => d.date <= today), pill).some((p) => p.start > since);
  return back ? null : { since, days: diffDays(since, today) };
}

function ovulationFor(
  cycleStart: string,
  cycleLength: number,
  periodLength: number,
  luteal: number,
): { ovulationDate: string; fertileWindow: DateRange } {
  // Der Eisprung liegt `luteal` Tage vor der nächsten Periode, aber frühestens nach der Blutung
  const raw = addDays(cycleStart, cycleLength - luteal);
  const earliest = addDays(cycleStart, periodLength + 1);
  const latest = addDays(cycleStart, cycleLength - 1); // nie auf oder nach der nächsten Periode
  const after = raw < earliest ? earliest : raw;
  const ovulationDate = after > latest ? latest : after;
  return {
    ovulationDate,
    fertileWindow: {
      start: addDays(ovulationDate, -FERTILE_DAYS_BEFORE_OVULATION),
      // Auch der Puffer reicht nie in die nächste Periode
      end: [addDays(ovulationDate, FERTILE_DAYS_AFTER_OVULATION), latest].sort()[0],
    },
  };
}

/**
 * Kommende Zyklen für den Kalender. Die erste Vorhersage bleibt am erwarteten Tag, auch wenn er
 * verstrichen ist; ab 7 Tagen Verspätung wird nichts Neues mehr vorhergesagt.
 */
export function predictUpcoming(info: CycleInfo, today: string, count = 3): PredictedCycle[] {
  const out: PredictedCycle[] = [];
  if (!info.reliable || info.daysLate >= NO_FORECAST_DAYS_LATE) return out;
  let start = info.nextPeriodStart;
  for (let i = 0; i < count; i++) {
    const { ovulationDate, fertileWindow } = ovulationFor(start, info.cycleLength, info.periodLength, info.lutealPhaseLength);
    out.push({
      periodStart: start,
      periodEnd: addDays(start, info.periodLength - 1),
      ovulationDate: info.fertileHidden ? null : ovulationDate,
      fertileWindow: info.fertileHidden ? null : fertileWindow,
    });
    start = addDays(start, info.cycleLength);
  }
  return out;
}

const loggedCache = new WeakMap<PeriodDayInput[], { pill: string; kinds: Map<string, "period" | "bleeding"> }>();

/** Art eines eingetragenen Blutungstags; null, wenn an dem Tag nichts eingetragen ist. */
export function loggedKind(date: string, periodDays: PeriodDayInput[], pill: readonly PillRange[] = []): "period" | "spotting" | "bleeding" | null {
  if (!periodDays.some((d) => d.date === date)) return null;
  const key = JSON.stringify(pill);
  let cached = loggedCache.get(periodDays);
  if (cached?.pill !== key) {
    const kinds = new Map<string, "period" | "bleeding">();
    for (const e of bleedingEpisodes(periodDays, pill)) for (const d of e.days) kinds.set(d, e.status === "period" ? "period" : "bleeding");
    cached = { pill: key, kinds };
    loggedCache.set(periodDays, cached);
  }
  return cached.kinds.get(date) ?? "spotting";
}

function fertileKind(date: string, ovulation: string | null, window: DateRange | null): "ovulation" | "fertile" | "buffer" | null {
  if (!ovulation || !window || !inRange(date, window)) return null;
  return date === ovulation ? "ovulation" : date > ovulation ? "buffer" : "fertile";
}

/** Klassifiziert einen Kalendertag für die Monatsansicht. Gelogte Perioden haben Vorrang. */
export function classifyDate(
  date: string,
  periodDays: PeriodDayInput[],
  info: CycleInfo | null,
  today: string,
  upcomingCount = 6,
  pill: readonly PillRange[] = [],
): DayKind {
  const logged = loggedKind(date, periodDays, pill);
  if (logged) return logged;
  if (!info || !info.reliable || date < today) return "none";
  const upcoming = predictUpcoming(info, today, upcomingCount);
  // Laufender Zyklus: Eisprung/fruchtbar vor der nächsten Periode
  const current = fertileKind(date, info.ovulationDate, info.fertileWindow);
  if (current) return current;
  for (const c of upcoming) {
    if (date >= c.periodStart && date <= c.periodEnd) return "predicted-period";
    const kind = fertileKind(date, c.ovulationDate, c.fertileWindow);
    if (kind) return kind;
  }
  const u = info.uncertaintyDays;
  if (upcoming.some((c) => Math.abs(diffDays(c.periodStart, date)) <= u)) return "predicted-range";
  return "none";
}

// ───────────────────────── Ausbleibende Periode ─────────────────────────

export interface LateStage {
  /** `calm`: ab dem erwarteten Tag · `clear`: ab 7 Tagen danach. */
  test: "calm" | "clear" | null;
  /** `visit`: ab Zyklustag 39 · `urgent`: ab 90 Tagen ohne neue Periode. */
  practice: "visit" | "urgent" | null;
}

export function lateStage(info: CycleInfo): LateStage | null {
  if (info.phase === "menstruation") return null;
  // Der 90-Tage-Hinweis hängt nur am Abstand seit der letzten Periode, nicht an der Prognose
  if (!info.reliable || info.daysUntilNextPeriod > 0) return info.cycleDay >= 90 ? { test: null, practice: "urgent" } : null;
  return {
    test: info.daysLate >= NO_FORECAST_DAYS_LATE ? "clear" : "calm",
    practice: info.cycleDay >= 90 ? "urgent" : info.cycleDay >= 39 ? "visit" : null,
  };
}

// ───────────────────────── Arzt-Export ─────────────────────────

/** Strukturierter Bericht der letzten `months` Monate (Grundlage für die Arzt-Export-Ansicht). */
export function buildDoctorReport(
  periodDays: PeriodDayInput[],
  dailyLogs: DailyLogInput[],
  today: string,
  months = 12,
  allPill: readonly PillRange[] = [],
): DoctorReport {
  const pill = allPill.filter((r) => r.from <= today);
  // Dieselbe Definition wie im Verlauf: Kalendermonate ab dem Monatsersten
  const rangeStart = monthsRange(months, today).from;
  const range: DateRange = { start: rangeStart, end: today };

  const days = periodDays.filter((d) => d.date <= today);
  const periods = groupPeriods(days, pill);
  const allCycles = buildCycles(periods, days, pill);
  const inScope = <T extends { start: string }>(x: T) => x.start >= rangeStart && x.start <= today;
  const cycles = allCycles.filter(inScope);
  const scopedPeriods = periods.filter(inScope);
  const episodes = bleedingEpisodes(days, pill);
  const inBleeding = new Set(episodes.flatMap((e) => e.days));
  const other = episodes.filter((e) => e.status !== "period" && e.status !== "pill" && inScope(e));
  const coveredByPill = pill.some((r) => r.from <= rangeStart && (r.to === null || r.to > today));

  const logs = dailyLogs.filter((l) => l.date >= rangeStart && l.date <= today);
  const count = (pick: (l: DailyLogInput) => string[] | undefined) => {
    const map = new Map<string, number>();
    for (const l of logs) for (const v of new Set(pick(l) ?? [])) map.set(v, (map.get(v) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de"));
  };

  return {
    generatedOn: today,
    range,
    // Dieselben Zyklen wie in der Tabelle, aus der ganzen Historie gebildet; die Regelmäßigkeit ist überall dieselbe
    stats: { ...statsOf(cycles, scopedPeriods, today, 12, Infinity, pill), ...recentRegularity(cyclesSincePill(allCycles, pill, today)) },
    natural: scopedPeriods.length > 0 || !coveredByPill,
    cycles,
    periods: scopedPeriods,
    intermenstrual: other,
    spottingDays: [...new Set(days.map((d) => d.date))]
      .filter((d) => !inBleeding.has(d) && !isPillTime(d, pill) && d >= rangeStart && d <= today)
      .sort(),
    symptomFrequency: count((l) => l.symptoms).map(([symptom, days]) => ({ symptom, days })),
    moodFrequency: count((l) => l.moods).map(([mood, days]) => ({ mood, days })),
    notes: logs
      .filter((l) => l.note && l.note.trim())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => ({ date: l.date, note: (l.note as string).trim() })),
  };
}
