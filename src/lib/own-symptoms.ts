/**
 * Selbst benannte Symptome („Migräne“). Sie stehen in den Ansichts-Einstellungen des Profils und wandern so mit in
 * Sicherung und Abgleich; ein Tageseintrag speichert nur die ID.
 * Entfernen löscht nie einen Eintrag: Wurde das Symptom schon eingetragen, bleibt der Name als `gone` für alte Tage stehen.
 */

import { labelFor, reportLabelFor, symptoms } from "./catalog";
import { dictOf, LANGS, type Lang } from "./i18n";

export interface OwnSymptom {
  id: string;
  name: string;
  /** Platz in der Palette eigener Farben. */
  color: number;
  /** Entfernt, aber an früheren Tagen noch eingetragen. */
  gone?: true;
}

export const OWN_MAX = 8;
export const OWN_NAME_MAX = 24;
/** Auch entfernte mitgezählt, damit das Profil klein bleibt. */
const STORED_MAX = 40;
const OWN_ID = /^own_[a-z0-9]{6,32}$/;

export const ownId = (uuid: string) => `own_${uuid.replace(/[^a-z0-9]/g, "").slice(0, 12)}`;
export const isOwnId = (id: string) => OWN_ID.test(id);

export const cleanName = (v: string) => [...v.replace(/[\s\p{Cc}]+/gu, " ").trim()].slice(0, OWN_NAME_MAX).join("").trim();
const key = (name: string) => cleanName(name).normalize("NFC").toLocaleLowerCase("de");

export const activeOwn = (own: readonly OwnSymptom[]) => own.filter((o) => !o.gone);

export function cleanOwn(v: unknown): OwnSymptom[] {
  const out: OwnSymptom[] = [];
  for (const x of Array.isArray(v) ? v : []) {
    const { id, name, color, gone } = (x ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !isOwnId(id) || typeof name !== "string" || !cleanName(name)) continue;
    if (out.some((o) => o.id === id) || out.length >= STORED_MAX) continue;
    const c = typeof color === "number" && Number.isInteger(color) && color >= 0 && color < OWN_MAX ? color : freeColor(out);
    out.push({ id, name: cleanName(name), color: c, ...(gone ? { gone: true as const } : {}) });
  }
  return out;
}

/** Erst eine ganz unbenutzte Farbe, sonst eine, die nur noch ein entferntes Symptom trägt. */
function freeColor(own: readonly OwnSymptom[]): number {
  const slots = Array.from({ length: OWN_MAX }, (_, i) => i);
  return slots.find((i) => !own.some((o) => o.color === i)) ?? slots.find((i) => !activeOwn(own).some((o) => o.color === i)) ?? 0;
}

const builtIn = (name: string) => symptoms().find((s) => LANGS.some((l) => key(labelFor(s.id, l)) === key(name)))?.id;

/**
 * Neues Symptom anlegen. Gibt es den Namen schon (mitgeliefert, eigen oder früher entfernt), wird dieses genommen statt doppelt angelegt.
 * `id: null`: leerer Name oder alle Plätze belegt.
 */
export function addOwn(own: readonly OwnSymptom[], name: string, id: string): { own: OwnSymptom[]; id: string | null } {
  const same = own.find((o) => key(o.name) === key(name));
  const known = cleanName(name) ? (builtIn(name) ?? (same && !same.gone ? same.id : undefined)) : undefined;
  if (known) return { own: [...own], id: known };
  if (!cleanName(name) || activeOwn(own).length >= OWN_MAX) return { own: [...own], id: null };
  if (same) {
    const rest = own.filter((o) => o !== same);
    const color = activeOwn(rest).some((o) => o.color === same.color) ? freeColor(rest) : same.color;
    return { own: [...rest, { id: same.id, name: cleanName(name), color }], id: same.id };
  }
  if (own.length >= STORED_MAX) return { own: [...own], id: null };
  return { own: [...own, { id, name: cleanName(name), color: freeColor(own) }], id };
}

/** Umbenennen; leere oder schon vergebene Namen ändern nichts. */
export function renameOwn(own: readonly OwnSymptom[], id: string, name: string): OwnSymptom[] {
  if (!cleanName(name) || builtIn(name) || own.some((o) => o.id !== id && key(o.name) === key(name))) return [...own];
  return own.map((o) => (o.id === id ? { ...o, name: cleanName(name) } : o));
}

export function removeOwn(own: readonly OwnSymptom[], id: string, used: boolean): OwnSymptom[] {
  return used ? own.map((o) => (o.id === id ? { ...o, gone: true as const } : o)) : own.filter((o) => o.id !== id);
}

const ownName = (id: string, own: readonly OwnSymptom[], lang: Lang) =>
  own.find((o) => o.id === id)?.name ?? (isOwnId(id) ? dictOf(lang).customize.ownSymptom : null);

/** Name eines mitgelieferten oder eigenen Symptoms. */
export const symptomLabel = (id: string, own: readonly OwnSymptom[], lang: Lang) => ownName(id, own, lang) ?? labelFor(id, lang);
export const symptomReportLabel = (id: string, own: readonly OwnSymptom[], lang: Lang) => ownName(id, own, lang) ?? reportLabelFor(id, lang);
