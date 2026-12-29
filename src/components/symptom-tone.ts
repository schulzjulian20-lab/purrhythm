import type { CSSProperties } from "react";
import type { OwnSymptom } from "@/lib/own-symptoms";

/** Jedes Symptom hat seine eigene Farbe, gleich im Plus-Fenster und im Verlauf. */
const COLOR: Record<string, string> = {
  kraempfe: "#e8476f",
  kopfschmerzen: "#8159e6",
  rueckenschmerzen: "#ee7a34",
  muedigkeit: "#5b82f0",
  blaehbauch: "#35a873",
  heisshunger: "#dfa012",
  brustspannen: "#d855c0",
  uebelkeit: "#8aa52a",
  akne: "#a9654c",
  schlaflos: "#1fa0bd",
};

const NEUTRAL = "#8b829e";

/** Farben für selbst benannte Symptome, mit Abstand zu den mitgelieferten. */
export const OWN_COLORS = ["#3cc9c4", "#fb8cb0", "#8fd14f", "#c9a8f7", "#6d7d34", "#66bef9", "#c2b98a", "#8d3f63"] as const;

/** Unbekannte Symptome aus alten Daten bleiben neutral. */
export function symptomColor(id: string, own: readonly OwnSymptom[] = []): string {
  const mine = own.find((o) => o.id === id);
  // Hat ein neues Symptom die Farbe eines entfernten übernommen, wird das entfernte neutral
  if (mine?.gone && own.some((o) => !o.gone && o.color === mine.color)) return NEUTRAL;
  return COLOR[id] ?? (mine && OWN_COLORS[mine.color]) ?? NEUTRAL;
}

/** Weiß trägt auf hellen Tönen (Gelb, Türkis …) nicht: dort dunkles Zeichen. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 3 ? "#ffffff" : "#21183a";
}

export function symptomStyle(id: string, own: readonly OwnSymptom[] = []) {
  const c = symptomColor(id, own);
  return { "--st": c, "--so": inkOn(c) } as CSSProperties;
}

/** Ein Punkt für alle Symptome eines Tages: gleich große Stücke, höchstens vier. */
export function symptomDot(ids: readonly string[], own: readonly OwnSymptom[] = []): string | undefined {
  const c = ids.slice(0, 4).map((id) => `color-mix(in oklab, ${symptomColor(id, own)} 76%, white)`);
  if (c.length < 2) return c[0];
  const step = 100 / c.length;
  return `conic-gradient(${c.map((x, i) => `${x} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
}
