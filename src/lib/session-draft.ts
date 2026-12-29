/**
 * Zwischenstand für die laufende Sitzung: Einstieg und Eintragen im Kalender überstehen ein Neuladen.
 * Liegt nur im sessionStorage dieses Fensters, gilt nur am selben Tag und wird nach dem Speichern oder Abbrechen gelöscht.
 */

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const keyOf = (name: string) => `cycle:draft:${name}`;

function session(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null; // z. B. blockierter Speicher
  }
}

export function readDraft(name: string, today: string, storage: StorageLike | null = session()): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(storage?.getItem(keyOf(name)) ?? "null");
    if (!v || typeof v !== "object") return null;
    const { day, data } = v as { day?: unknown; data?: unknown };
    return day === today && data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function writeDraft(name: string, today: string, data: Record<string, unknown>, storage: StorageLike | null = session()): void {
  try {
    storage?.setItem(keyOf(name), JSON.stringify({ day: today, data }));
  } catch {
    /* Speicher voll oder blockiert: dann eben ohne Zwischenstand */
  }
}

export function clearDraft(name: string, storage: StorageLike | null = session()): void {
  try {
    storage?.removeItem(keyOf(name));
  } catch {
    /* nichts zu löschen */
  }
}

/* Gelesen wird fremder Text: jeder Wert wird geprüft, sonst gilt der Startwert. */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const isoOr = <T>(v: unknown, or: T): string | T => (typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v)) ? v : or);
export const isoList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((d): d is string => isoOr(d, null) !== null) : []);
export const intOr = (v: unknown, min: number, max: number, or: number): number => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : or);
export const boolOr = <T>(v: unknown, or: T): boolean | T => (typeof v === "boolean" ? v : or);
export const oneOf = <T extends string>(v: unknown, all: readonly T[], or: T): T => all.find((x) => x === v) ?? or;
