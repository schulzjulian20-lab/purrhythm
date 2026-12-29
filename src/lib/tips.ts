/** Kleine Hinweise, die jeder nur einmal sieht. Reine Merkhilfe auf diesem Gerät, nicht Teil der Sicherung. */

import { parseDiscovered, DISCOVER_KEY } from "./discover";

export const TIPS = ["ring", "calendar", "backup", "learning"] as const;
export type TipId = (typeof TIPS)[number];

export const TIPS_KEY = "cycle_tips_v1";

/** Erledigte Hinweise. Wer eine Funktion schon über den früheren Rundgang gefunden hat, braucht den Hinweis nicht mehr. */
export function parseTips(raw: string | null, discovered: string | null = null): TipId[] {
  const { found } = parseDiscovered(discovered);
  let done: unknown = null;
  try {
    done = JSON.parse(raw ?? "null");
  } catch {
    /* kaputter Stand: von vorn */
  }
  const known = Array.isArray(done) ? done : [];
  return TIPS.filter((id) => known.includes(id) || (id === "ring" && found.includes("ring")) || (id === "calendar" && found.includes("period")));
}

export function readTips(): TipId[] {
  try {
    return typeof window === "undefined" ? [] : parseTips(localStorage.getItem(TIPS_KEY), localStorage.getItem(DISCOVER_KEY));
  } catch {
    return [];
  }
}

export function writeTips(done: readonly TipId[]): void {
  try {
    localStorage.setItem(TIPS_KEY, JSON.stringify(done));
  } catch {
    /* blockierter Speicher: dann eben nur bis zum Neuladen */
  }
}

/** Ab so vielen Tagen mit Einträgen lohnt der Hinweis auf die Sicherung. */
export const BACKUP_TIP_DAYS = 3;
/** Ab so vielen abgeschlossenen Zyklen ist die Schätzung eingespielt. */
export const LEARNING_CYCLES = 3;
