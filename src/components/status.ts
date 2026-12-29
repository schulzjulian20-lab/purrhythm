import { diffDays, type CycleInfo, type DayKind } from "@/lib/cycle-engine";
import type { PillDayInfo, PillStatus } from "@/lib/pill";
import { dictOf, type Lang } from "@/lib/i18n";
import { fmtWdShort } from "./format";

export interface StatusText {
  name: string;
  sub: string;
  /** CSS-Farbe für den Phasennamen. */
  color: string;
}

/** Wahrscheinlichster Tag und Spanne, z. B. „Periode ca. Mi, 7. Jan. · ±4 Tage“. */
/** Ab dieser Spanne wäre ein Datum nur Scheingenauigkeit. */
const VAGUE_DAYS = 10;

export function periodEstimate(info: CycleInfo, lang: Lang = "de"): string {
  const t = dictOf(lang).status;
  if (info.uncertaintyDays > VAGUE_DAYS) return t.vague;
  return t.estimate(fmtWdShort(info.nextPeriodStart, lang), t.span(info.uncertaintyDays), info.provisional);
}

/** Freundliche Phasen-Beschreibung für den Heute-Screen. Nie alarmierend. */
export function statusFor(info: CycleInfo, today: string, lang: Lang = "de"): StatusText {
  const t = dictOf(lang).status;
  const estimate = () => periodEstimate(info, lang);

  if (!info.reliable) {
    return { name: t.unreliable, sub: t.unreliableSub, color: "var(--accent-strong)" };
  }
  if (info.phase === "overdue") {
    return { name: t.overdue, sub: t.overdueSub(info.daysLate), color: "var(--accent-strong)" };
  }
  if (info.phase !== "menstruation" && info.daysUntilNextPeriod <= 0) {
    return { name: t.expected, sub: estimate(), color: "var(--accent-strong)" };
  }
  if (info.fertileHidden && info.phase !== "menstruation" && (info.phase !== "pms" || info.uncertaintyDays > VAGUE_DAYS)) {
    return { name: t.between, sub: estimate(), color: "var(--accent-strong)" };
  }
  if (info.isFertileToday && info.ovulationDate && today > info.ovulationDate && info.phase !== "menstruation") {
    return { name: t.buffer, sub: t.estimated(estimate()), color: "var(--fert-t)" };
  }
  switch (info.phase) {
    case "menstruation": {
      const left = info.periodLength - info.cycleDay;
      const head = left > 0 ? t.daysLeft(left) : t.almostDone;
      const next = info.uncertaintyDays > VAGUE_DAYS ? t.vague : t.nextEstimate(fmtWdShort(info.nextPeriodStart, lang), t.span(info.uncertaintyDays), info.provisional);
      return { name: t.period, sub: `${head} · ${next}`, color: "var(--per-t)" };
    }
    case "ovulation":
      return { name: t.ovulation, sub: t.estimatedToday(estimate()), color: "var(--fert-t)" };
    case "follicular":
      if (info.isFertileToday) {
        return { name: t.fertileWindow, sub: t.estimated(estimate()), color: "var(--fert-t)" };
      }
      return { name: t.follicular, sub: estimate(), color: "var(--accent-strong)" };
    default: {
      const name = info.isFertileToday ? t.fertileWindow : info.phase === "pms" ? t.pms : t.luteal;
      const sub = info.isFertileToday ? t.estimated(estimate()) : estimate();
      return { name, sub, color: info.isFertileToday ? "var(--fert-t)" : "var(--accent-strong)" };
    }
  }
}

export const kindLabel = (kind: DayKind, lang: Lang = "de"): string => dictOf(lang).kind[kind];

export const KIND_COLOR: Record<DayKind, string> = {
  period: "var(--per)",
  "predicted-period": "var(--per)",
  "predicted-range": "var(--per)",
  fertile: "var(--fert)",
  buffer: "var(--fert)",
  ovulation: "var(--fert)",
  "pill-break": "var(--per)",
  spotting: "var(--per)",
  bleeding: "var(--per)",
  none: "var(--accent)",
};

/** Lesbarer Textton zu einer Flächenfarbe. */
export const textTone = (color: string): string => color.replace(/^var\(--(per|fert)\)$/, "var(--$1-t)");

export const pillStatusLabel = (status: PillStatus, lang: Lang = "de"): string => dictOf(lang).pill.statusLabel[status];

/** Status unter dem Ring im Pillen-Modus: Blister-Tag statt Zyklusphase (kein Eisprung). */
export function pillDayStatus(pd: PillDayInfo): StatusText & { cat: 1 | 2 } {
  return {
    name: pd.headline,
    sub: pd.subline,
    color: pd.isBreak ? "var(--per-t)" : "var(--accent-strong)",
    cat: pd.isBreak ? 1 : 2,
  };
}

/** Phase eines beliebigen Zyklustags (für das Ring-Scrubbing). */
export function cycleDayStatus(
  g: { per: number; ovu: number; fertStart: number; fertEnd: number; pmsStart: number },
  day: number,
  date: string,
  today: string,
  lang: Lang = "de",
): StatusText & { cat: 1 | 2 | 3 | 4 } {
  const t = dictOf(lang);
  const s = t.status;
  const off = diffDays(today, date);
  const when =
    off === 0 ? t.common.today : off === 1 ? t.common.tomorrow : off === -1 ? t.common.yesterday : off > 0 ? s.in(off) : s.ago(-off);
  const dateTxt = fmtWdShort(date, lang);
  const future = off > 0;
  const base = `${dateTxt} · ${when}`;
  const guess = `${base} · ${s.estimatedWord}`;
  if (day <= g.per) return { name: s.period, sub: `${base}${future ? ` · ${s.forecast}` : ""}`, color: "var(--per-t)", cat: 1 };
  if (!g.ovu && day < g.pmsStart) return { name: s.between, sub: base, color: "var(--accent-strong)", cat: 2 };
  if (g.ovu && day > g.ovu && day <= g.fertEnd) return { name: s.buffer, sub: guess, color: "var(--fert-t)", cat: 3 };
  if (day === g.ovu) return { name: s.ovulation, sub: guess, color: "var(--fert-t)", cat: 3 };
  if (day >= g.fertStart && day <= g.fertEnd) return { name: s.fertileWindow, sub: guess, color: "var(--fert-t)", cat: 3 };
  if (day < g.fertStart) return { name: s.follicular, sub: base, color: "var(--accent-strong)", cat: 2 };
  if (day >= g.pmsStart) return { name: s.pms, sub: base, color: "var(--accent-strong)", cat: 4 };
  return { name: s.luteal, sub: base, color: "var(--accent-strong)", cat: 4 };
}
