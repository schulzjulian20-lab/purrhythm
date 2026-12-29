import { de, type Dict } from "./de";
import { en } from "./en";

export type { Dict };
export type Lang = "de" | "en";

export const LANGS: readonly Lang[] = ["de", "en"];

/** Eigennamen für den Umschalter: in jeder Sprache gleich. */
export const LANG_NAMES: Record<Lang, string> = { de: "Deutsch", en: "English" };

export const isLang = (v: unknown): v is Lang => v === "de" || v === "en";

/** Sprache aus dem Header `Accept-Language`, den die App mitschickt; ohne Angabe Deutsch. */
export function langFromHeader(value: string | null | undefined): Lang {
  const first = value?.trim().toLowerCase();
  return !first || first.startsWith("de") ? "de" : "en";
}

/** BCP-47-Kennung für `Intl` (Datum, Zahlen) und die Sortierung. */
export const LOCALE: Record<Lang, string> = { de: "de-DE", en: "en-GB" };

const DICTS: Record<Lang, Dict> = { de, en };

export const dictOf = (lang: Lang = "de"): Dict => DICTS[lang];
