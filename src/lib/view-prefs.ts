/**
 * Was jemand eintragen und sehen möchte: Bereiche und einzelne Angaben lassen sich ausblenden, Bereiche umsortieren.
 * Ausblenden löscht nie etwas: `shownLog` nimmt die Angaben nur aus der Anzeige, gespeichert (und im Arztbericht) bleiben sie.
 */

import { DEFAULT_ACCENT, isAccent, type Accent } from "./accent";
import { symptoms } from "./catalog";
import { activeOwn, addOwn, cleanOwn, removeOwn, renameOwn, type OwnSymptom } from "./own-symptoms";
import { isEmptyLog, type DailyLogRow } from "./types";

/** Bereiche des Plus-Fensters in der üblichen Reihenfolge. Blutung und Pille stehen immer davor. */
export const SECTIONS = ["mood", "levels", "symptoms", "discharge", "sex", "note"] as const;
export type SectionId = (typeof SECTIONS)[number];

/** Einzelne Angaben je Bereich; `sex_pair` ist das Paar geschützt/ungeschützt. */
export const SECTION_ITEMS: Record<SectionId, readonly string[]> = {
  mood: [],
  levels: ["energy", "pain"],
  symptoms: symptoms().map((s) => s.id),
  discharge: [],
  sex: ["sex_pair", "kondom", "orgasmus", "solo", "libido"],
  note: [],
};

export type WeekStart = "mon" | "sun";

export interface ViewPrefs {
  order: SectionId[];
  /** Ausgeblendete Bereiche und Angaben. */
  hidden: string[];
  /** Selbst benannte Symptome; fehlt, solange es keine gibt. */
  own?: OwnSymptom[];
  /** Schalter „Spiele anzeigen“ (fehlt = an). Bestwerte und Level bleiben beim Ausblenden gespeichert. */
  showGames?: false;
  /** Erster Wochentag in allen Kalendern (fehlt = Montag). */
  weekStart?: "sun";
  /** Stimmungskarte auf Heute (fehlt = an). */
  showTodayMood?: false;
  /** Katze im Ring (fehlt = an). */
  showCat?: false;
  /** Farbwelt (fehlt = Lavendel). */
  accent?: Accent;
}

/** „Kondom“ steckt meist schon in „geschützt“ und ist deshalb erst einmal aus. */
export const DEFAULT_VIEW_PREFS: ViewPrefs = { order: [...SECTIONS], hidden: ["kondom"] };

/** Die Angaben eines Bereichs samt eigener Symptome. */
export const sectionItems = (p: Pick<ViewPrefs, "own">, id: SectionId): readonly string[] =>
  id === "symptoms" && p.own ? [...SECTION_ITEMS.symptoms, ...activeOwn(p.own).map((o) => o.id)] : SECTION_ITEMS[id];

const KNOWN = new Set<string>([...SECTIONS, ...Object.values(SECTION_ITEMS).flat()]);

/** Nur Bekanntes, ohne Dubletten; fehlende Bereiche kommen hinten dazu. Fehlt die Angabe ganz, gilt der Standard. */
export function cleanViewPrefs(v: unknown): ViewPrefs {
  if (!v || typeof v !== "object") return DEFAULT_VIEW_PREFS;
  const { order, hidden, own: rawOwn, showGames, weekStart, showTodayMood, showCat, accent } = v as Partial<Record<keyof ViewPrefs, unknown>>;
  const own = cleanOwn(rawOwn);
  const known = (x: string) => KNOWN.has(x) || activeOwn(own).some((o) => o.id === x);
  const wanted = (Array.isArray(order) ? order : []).filter((x): x is SectionId => (SECTIONS as readonly unknown[]).includes(x));
  return {
    order: [...new Set([...wanted, ...SECTIONS])],
    hidden: Array.isArray(hidden) ? [...new Set(hidden.filter((x): x is string => typeof x === "string" && known(x)))] : DEFAULT_VIEW_PREFS.hidden,
    ...(own.length > 0 ? { own } : {}),
    ...(showGames === false ? { showGames } : {}),
    ...(weekStart === "sun" ? { weekStart } : {}),
    ...(showTodayMood === false ? { showTodayMood } : {}),
    ...(showCat === false ? { showCat } : {}),
    ...(isAccent(accent) && accent !== DEFAULT_ACCENT ? { accent } : {}),
  };
}

/** Schalter, die als „fehlt = an“ gespeichert werden: So bleiben alte Stände ohne diese Felder gültig. */
export type ShowKey = "showGames" | "showTodayMood" | "showCat";
export const isOn = (p: Pick<ViewPrefs, ShowKey>, key: ShowKey): boolean => p[key] !== false;

export function setOn(p: ViewPrefs, key: ShowKey, on: boolean): ViewPrefs {
  const next = { ...p };
  delete next[key];
  return on ? next : { ...next, [key]: false };
}

export const weekStartOf = (p: Pick<ViewPrefs, "weekStart">): WeekStart => p.weekStart ?? "mon";
export const setWeekStart = (p: ViewPrefs, start: WeekStart): ViewPrefs => cleanViewPrefs({ ...p, weekStart: start });

export const accentOf = (p: Pick<ViewPrefs, "accent">): Accent => p.accent ?? DEFAULT_ACCENT;
export const setAccent = (p: ViewPrefs, accent: Accent): ViewPrefs => cleanViewPrefs({ ...p, accent });

export const gamesShown = (p: Pick<ViewPrefs, "showGames">): boolean => isOn(p, "showGames");
export const setGamesShown = (p: ViewPrefs, on: boolean): ViewPrefs => setOn(p, "showGames", on);

/** Ein Bereich ist auch dann weg, wenn alle seine Angaben ausgeblendet sind. */
export function sectionShown(p: ViewPrefs, id: SectionId): boolean {
  const items = sectionItems(p, id);
  return !p.hidden.includes(id) && (items.length === 0 || items.some((x) => !p.hidden.includes(x)));
}

const sectionOf = (p: ViewPrefs, item: string) => SECTIONS.find((s) => sectionItems(p, s).includes(item));

export function itemShown(p: ViewPrefs, item: string): boolean {
  const section = sectionOf(p, item);
  return !p.hidden.includes(item) && (!section || !p.hidden.includes(section));
}

/** Blendet einen Bereich oder eine Angabe ein oder aus. Ein Bereich ohne sichtbare Angabe kommt vollständig zurück. */
export function setShown(p: ViewPrefs, id: string, on: boolean): ViewPrefs {
  if (!on) return { ...p, hidden: [...new Set([...p.hidden, id])] };
  const items: readonly string[] = (SECTIONS as readonly string[]).includes(id) ? sectionItems(p, id as SectionId) : [];
  const back = items.length > 0 && items.every((x) => p.hidden.includes(x)) ? items : [];
  return { ...p, hidden: p.hidden.filter((x) => x !== id && !back.includes(x)) };
}

export function moveSection(p: ViewPrefs, id: SectionId, by: -1 | 1): ViewPrefs {
  const from = p.order.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= p.order.length) return p;
  const order = [...p.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...p, order };
}

/** Eigenes Symptom anlegen; es (oder das gleichnamige vorhandene) ist danach auf jeden Fall sichtbar. */
export function addSymptom(p: ViewPrefs, name: string, newId: string): { prefs: ViewPrefs; id: string | null } {
  const { own, id } = addOwn(p.own ?? [], name, newId);
  if (!id) return { prefs: p, id };
  return { prefs: { ...p, hidden: p.hidden.filter((x) => x !== id && x !== "symptoms"), ...(own.length > 0 ? { own } : {}) }, id };
}

export const renameSymptom = (p: ViewPrefs, id: string, name: string): ViewPrefs => ({ ...p, own: renameOwn(p.own ?? [], id, name) });

/** `used`: steht das Symptom schon in Einträgen, bleibt sein Name für diese Tage erhalten. */
export const removeSymptom = (p: ViewPrefs, id: string, used: boolean): ViewPrefs => ({
  ...p,
  hidden: p.hidden.filter((x) => x !== id),
  own: removeOwn(p.own ?? [], id, used),
});

/** Der Tageseintrag so, wie er angezeigt wird: ohne ausgeblendete Angaben. */
export function shownLog(log: DailyLogRow, p: ViewPrefs): DailyLogRow {
  if (p.hidden.length === 0) return log;
  const on = (id: string) => itemShown(p, id);
  return {
    ...log,
    moods: sectionShown(p, "mood") ? log.moods : [],
    symptoms: log.symptoms.filter((id) => sectionShown(p, "symptoms") && on(id)),
    discharge: sectionShown(p, "discharge") ? log.discharge : null,
    energy_level: on("energy") ? log.energy_level : null,
    pain_level: on("pain") ? log.pain_level : null,
    sex_activities: (log.sex_activities ?? []).filter((id) => on(id === "sex_geschuetzt" || id === "sex_ungeschuetzt" ? "sex_pair" : id)),
    libido: on("libido") ? log.libido : null,
    note: sectionShown(p, "note") ? log.note : null,
  };
}

/** Alle Einträge, wie sie angezeigt werden. Tage, an denen nur Ausgeblendetes steht, gelten als leer und fehlen. */
export const visibleLogs = (logs: readonly DailyLogRow[], p: ViewPrefs): DailyLogRow[] => logs.map((l) => shownLog(l, p)).filter((l) => !isEmptyLog(l));
