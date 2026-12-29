/**
 * Zyklus-Wissen und durchsuchbare Fragen. Die Texte samt Quellen liegen in `content/`.
 */
import type { CycleInfo, Phase } from "./cycle-engine";
import type { Lang } from "./i18n";
import { medicalOf, type AppNote, type SourceId, type Statement } from "./content";

/** Die Wissens-Karten kennen keine Karte „überfällig“; dafür gibt es eigene Hinweise. */
export type GuidePhase = Exclude<Phase, "overdue">;

/** Welche Karte „Jetzt bei dir“ trägt; null mit Pille oder ohne verlässliche Prognose. */
export function knowledgePhase(info: CycleInfo | null, onPill: boolean): GuidePhase | null {
  if (!info || onPill || !info.reliable) return info?.phase === "menstruation" && !onPill ? "menstruation" : null;
  if (info.phase === "follicular" && info.isFertileToday) return "ovulation";
  return info.phase === "overdue" ? "pms" : info.phase;
}

export type Line = Statement | AppNote;

export interface PhaseGuide {
  title: string;
  daysHint: readonly Line[];
  hormones: readonly Line[];
  body: readonly Line[];
  selfCare: readonly Line[];
  nutritionAndMove: readonly Line[];
}

export interface QaItem {
  id: string;
  category: "beschwerden" | "zyklus" | "ausfluss" | "aerztin";
  categoryLabel: string;
  question: string;
  shortAnswer: Line;
  details: readonly Line[];
  tags: readonly string[];
}

export const phaseGuides = (lang: Lang = "de"): Record<GuidePhase, PhaseGuide> => medicalOf(lang).phases;
export const qaItems = (lang: Lang = "de") => medicalOf(lang).qa as readonly QaItem[];

export const sourcesOf = (line: Line): readonly SourceId[] => ("src" in line ? line.src : []);

export function searchQa(query: string, lang: Lang = "de"): readonly QaItem[] {
  const items = qaItems(lang);
  const q = query.trim().toLowerCase();
  if (!q) return items;
  const has = (t: string) => t.toLowerCase().includes(q);
  return items.filter(
    (item) => has(item.question) || has(item.shortAnswer.text) || has(item.categoryLabel) || item.tags.some(has) || item.details.some((d) => has(d.text)),
  );
}
