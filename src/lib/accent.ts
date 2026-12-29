/** Farbwelten der App. Die Farben selbst stehen in `globals.css` unter `data-accent`. */

export const ACCENTS = ["lavender", "sage", "rose", "slate"] as const;
export type Accent = (typeof ACCENTS)[number];
export const DEFAULT_ACCENT: Accent = "lavender";

export const isAccent = (v: unknown): v is Accent => (ACCENTS as readonly unknown[]).includes(v);

/** Seitenhintergrund (`--bg`) je Farbwelt, für den Start vor dem ersten Bild, die Statusleiste und den Weltwechsel. */
export const ACCENT_BG: Record<Accent, { day: string; night: string }> = {
  lavender: { day: "#F7F4FC", night: "#1B142B" },
  sage: { day: "#F4F7F2", night: "#141E19" },
  rose: { day: "#FBF5F5", night: "#231720" },
  slate: { day: "#F4F6FA", night: "#151A26" },
};
