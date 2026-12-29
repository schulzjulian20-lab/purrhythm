/**
 * Katalog: Stimmungen, Symptome, Ausfluss, Blutungsstärke.
 * Gespeichert werden immer nur die stabilen IDs (z. B. `kraempfe`, `strahlend`).
 * Anzeige- und Bericht-Texte kommen ausschließlich von hier.
 */

import { medicalOf } from "./content";
import type { FlowIntensity } from "./cycle-engine";
import { dictOf, type Dict, type Lang } from "./i18n";

export interface MoodDef {
  id: string;
  label: string;
  /** Pastell-Ton für Icon-Hintergrund und Diagramme. */
  tint: string;
  /** Warme, leicht humorvolle Reaktion in der Stimme der Katze. */
  msg: string;
}

export interface SymptomDef {
  id: string;
  /** Voll ausgeschriebener Name für Pills und Anzeige. */
  label: string;
  /** Sachliche Bezeichnung für den Bericht an die Ärztin. */
  reportLabel: string;
  msg?: string;
}

export interface DischargeDef {
  id: string;
  label: string;
  reportLabel: string;
  msg?: string;
}

export interface FlowDef {
  id: FlowIntensity | "none";
  label: string;
  reportLabel: string;
  drops: number;
}

export interface SexActivityDef {
  id: string;
  label: string;
  /** Kurzname für Kacheln und Tags, wo „Sex“ schon aus der Überschrift klar ist. */
  short: string;
  /** Sachliche Bezeichnung für den Bericht an die Ärztin. */
  reportLabel: string;
}

export type Libido = "low" | "normal" | "high";

export interface LibidoDef {
  id: Libido;
  label: string;
  /** Kurzname unter der Überschrift „Lust“. */
  short: string;
  reportLabel: string;
}

type Keys = Dict["catalog"];

const MOOD_DEFS = [
  { id: "strahlend", tint: "#FFC96B" },
  { id: "entspannt", tint: "#6FD3CD" },
  { id: "kuschelig", tint: "#F59AB3" },
  { id: "muede", tint: "#B9A3F5" },
  { id: "gereizt", tint: "#FF9B7A" },
  { id: "traurig", tint: "#8FB8F2" },
] as const satisfies readonly { id: keyof Keys["moods"]; tint: string }[];

const SYMPTOM_IDS = [
  "kraempfe",
  "kopfschmerzen",
  "rueckenschmerzen",
  "muedigkeit",
  "blaehbauch",
  "heisshunger",
  "brustspannen",
  "uebelkeit",
  "akne",
  "schlaflos",
] as const satisfies readonly (keyof Keys["symptoms"])[];

const DISCHARGE_IDS = ["trocken", "klebrig", "cremig", "eiweiss", "waessrig", "ungewoehnlich"] as const satisfies readonly (keyof Keys["discharge"])[];

const FLOW_DEFS = [
  { id: "none", drops: 0 },
  { id: "spotting", drops: 1 },
  { id: "light", drops: 1 },
  { id: "medium", drops: 2 },
  { id: "heavy", drops: 3 },
] as const satisfies readonly { id: keyof Keys["flows"]; drops: number }[];

const SEX_IDS = ["sex_geschuetzt", "sex_ungeschuetzt", "kondom", "orgasmus", "solo"] as const satisfies readonly (keyof Keys["sex"])[];

const LIBIDO_IDS = ["low", "normal", "high"] as const satisfies readonly Libido[];

export const moods = (lang: Lang = "de"): readonly MoodDef[] =>
  MOOD_DEFS.map(({ id, tint }) => ({ id, tint, ...dictOf(lang).catalog.moods[id] }));

export const symptoms = (lang: Lang = "de"): readonly SymptomDef[] =>
  SYMPTOM_IDS.map((id) => {
    const { label, report, msg } = dictOf(lang).catalog.symptoms[id];
    return { id, label, reportLabel: report, msg };
  });

export const discharges = (lang: Lang = "de"): readonly DischargeDef[] =>
  DISCHARGE_IDS.map((id) => {
    const { label, report } = dictOf(lang).catalog.discharge[id];
    return { id, label, reportLabel: report, ...(id === "ungewoehnlich" ? { msg: medicalOf(lang).discharge.ungewoehnlich.text } : {}) };
  });

export const flows = (lang: Lang = "de"): readonly FlowDef[] =>
  FLOW_DEFS.map(({ id, drops }) => {
    const { label, report } = dictOf(lang).catalog.flows[id];
    return { id, drops, label, reportLabel: report };
  });

export const sexActivities = (lang: Lang = "de"): readonly SexActivityDef[] =>
  SEX_IDS.map((id) => {
    const { label, short, report } = dictOf(lang).catalog.sex[id];
    return { id, label, short, reportLabel: report };
  });

export const libidos = (lang: Lang = "de"): readonly LibidoDef[] =>
  LIBIDO_IDS.map((id) => {
    const { label, short, report } = dictOf(lang).catalog.libidos[id];
    return { id, label, short, reportLabel: report };
  });

/** Geschützt und ungeschützt schließen sich am selben Tag aus. */
const EXCLUSIVE: Record<string, string> = { sex_geschuetzt: "sex_ungeschuetzt", sex_ungeschuetzt: "sex_geschuetzt" };

/** Schaltet eine Aktivität um; „geschützt“ und „ungeschützt“ verdrängen sich gegenseitig. */
export function toggleSexActivity(list: readonly string[], id: string): string[] {
  if (list.includes(id)) return list.filter((x) => x !== id);
  const other = EXCLUSIVE[id];
  return [...list.filter((x) => x !== other), id];
}

/**
 * Ist „Kondom“ ausgeblendet, ließe es sich nicht mehr abwählen: Es geht nur dann mit, wenn „geschützt“ bewusst wegfällt.
 * Sonst bleibt es unangetastet, denn Ausblenden löscht nichts.
 */
export function dropStrayCondom(before: readonly string[], after: readonly string[]): string[] {
  const dropped = before.includes("sex_geschuetzt") && !after.includes("sex_geschuetzt");
  return after.filter((id) => !(dropped && id === "kondom"));
}

/** Nur bekannte IDs, ohne Dubletten, in Katalog-Reihenfolge; Widerspruch geschützt/ungeschützt → die zuletzt genannte gewinnt. */
export function cleanSexActivities(list: readonly unknown[] | null | undefined): string[] {
  let out: string[] = [];
  for (const id of list ?? []) {
    if (typeof id === "string" && (SEX_IDS as readonly string[]).includes(id) && !out.includes(id)) out = toggleSexActivity(out, id);
  }
  return SEX_IDS.filter((id) => out.includes(id));
}

export const cleanLibido = (v: unknown): Libido | null => ((LIBIDO_IDS as readonly unknown[]).includes(v) ? (v as Libido) : null);

export const sexActivityById = (id: string, lang: Lang = "de") => sexActivities(lang).find((a) => a.id === id);
export const libidoById = (id: string, lang: Lang = "de") => libidos(lang).find((l) => l.id === id);

const all = (lang: Lang): Record<string, { label: string; reportLabel?: string }> =>
  Object.fromEntries([...moods(lang), ...symptoms(lang), ...discharges(lang), ...flows(lang), ...sexActivities(lang)].map((d) => [d.id, d]));

export const moodById = (id: string, lang: Lang = "de") => moods(lang).find((m) => m.id === id);
export const symptomById = (id: string, lang: Lang = "de") => symptoms(lang).find((s) => s.id === id);
export const dischargeById = (id: string, lang: Lang = "de") => discharges(lang).find((d) => d.id === id);
export const flowById = (id: string, lang: Lang = "de") => flows(lang).find((f) => f.id === id);

/** Anzeige-Label einer gespeicherten ID; unbekannte IDs (z. B. Altdaten) bleiben lesbar. */
export function labelFor(id: string, lang: Lang = "de"): string {
  return all(lang)[id]?.label ?? id;
}

/** Sachliches Label für den Arzt-Export. */
export function reportLabelFor(id: string, lang: Lang = "de"): string {
  const d = all(lang)[id];
  return d?.reportLabel ?? d?.label ?? id;
}
