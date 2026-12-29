/**
 * Die Funktionen der Kurzanleitung. Frühere Versionen haben hier gemerkt, was jemand schon gefunden hat;
 * gelesen wird das noch, damit alte Hasen keine Anfänger-Hinweise sehen (`tips.ts`).
 */

export const DISCOVER = ["period", "log", "ring", "customize", "history", "know", "report", "backup", "games"] as const;
export type DiscoverId = (typeof DISCOVER)[number];

/** Karten der Kurzanleitung; die Spiele-Karte fehlt, solange die Spiele ausgeblendet sind. */
export const discoverCards = (games: boolean): readonly DiscoverId[] => DISCOVER.filter((id) => games || id !== "games");

export interface Discovered {
  found: DiscoverId[];
  hidden: boolean;
}

export const EMPTY_DISCOVERED: Discovered = { found: [], hidden: false };
export const DISCOVER_KEY = "cycle_discover_v1";

export function parseDiscovered(raw: string | null): Discovered {
  try {
    const v = JSON.parse(raw ?? "null") as { found?: unknown; hidden?: unknown } | null;
    if (!v || typeof v !== "object") return EMPTY_DISCOVERED;
    const found = Array.isArray(v.found) ? v.found : [];
    return { found: DISCOVER.filter((id) => found.includes(id)), hidden: v.hidden === true };
  } catch {
    return EMPTY_DISCOVERED;
  }
}
