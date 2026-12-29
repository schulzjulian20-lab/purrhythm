"use client";

import { MAX_VALID_CYCLE } from "@/lib/cycle-engine";
import { medicalOf } from "@/lib/content";
import { ContextTip, type Tips } from "./context-tip";
import type { Lang } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { addDays, diffDays, bleedingEpisodes, groupPeriods, PMS_DAYS, predictUpcoming, type DayKind } from "@/lib/cycle-engine";
import { dischargeById, flowById, labelFor, libidoById, moodById } from "@/lib/catalog";
import { symptomLabel } from "@/lib/own-symptoms";
import { levelTitle, levelWord, type LevelKind } from "@/lib/levels";
import { draftChanges, draftSpan, startDraft, tapDay as tapDraft, type PeriodDraft } from "@/lib/period-draft";
import { clearDraft, isoList, isoOr, readDraft, writeDraft } from "@/lib/session-draft";
import { useApp } from "@/lib/store";
import type { DailyLogRow } from "@/lib/types";
import { weekStartOf } from "@/lib/view-prefs";
import { fmtDayMonth, fmtLong, fmtMonth, fmtWd, monthGrid, parseISO, shiftMonth, weekdayIndex, weekdayNames, ymOf } from "./format";
import { HEART_PATH, Icon, MoodIcon, StarMark } from "./icons";
import { useBackLayer } from "./back-layer";
import { PeriodQuestions } from "./period-questions";
import { kindLabel, textTone } from "./status";
import { useI18n } from "@/lib/i18n/react";

/** Band-Familie eines Tages: zusammenhängende Tage derselben Familie werden zu einem weichen Pillen-Band. */
type Band = "per" | "pred" | "rng" | "fert" | "brk";
const BAND: Record<DayKind, Band | null> = {
  period: "per",
  "predicted-period": "pred",
  "predicted-range": "rng",
  fertile: "fert",
  buffer: "fert",
  ovulation: "fert",
  "pill-break": "brk",
  spotting: null,
  bleeding: null,
  none: null,
};

/** „Mi, 23. Dezember“ – in allen Engines gleich (WebKit und Chromium setzen Punkt/Komma unterschiedlich). */
const fmtCardDate = (iso: string, lang: Lang) => `${fmtWd(iso, lang)}, ${fmtDayMonth(iso, lang)}`;

/** Entwurf aus derselben Sitzung (nach dem Neuladen), sonst null. Je Demo-Modus getrennt. */
export const calendarDraftName = (demo: string | null) => `kalender${demo ? `-${demo}` : ""}`;
export function keptCalendarDraft(demo: string | null, today: string): { draft: PeriodDraft; base: ReadonlySet<string> } | null {
  const v = readDraft(calendarDraftName(demo), today);
  const anchor = isoOr(v?.anchor, null);
  if (!v || !anchor) return null;
  return { draft: { days: new Set(isoList(v.days)), anchor, filled: isoList(v.filled) }, base: new Set(isoList(v.base)) };
}

/** So weit darf der Finger beim Tippen wandern (px). */
const TAP_SLOP = 16;

/** Raster nach einem halben Wischen weich zurück an seinen Platz. */
function settle(g: HTMLElement) {
  g.style.transition = "transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s";
  g.style.transform = "translate3d(0, 0, 0)";
  g.style.opacity = "1";
}

/** Hat der Eintrag mehr als nur eine Stimmung? (→ zweiter Mikro-Punkt) */
const hasDetails = (l: DailyLogRow) =>
  l.symptoms.length > 0 || Boolean(l.discharge) || Boolean(l.note) || Boolean(l.energy_level) || Boolean(l.pain_level) || Boolean(l.libido);

/** Hat der Tag Sex, Verhütung oder Solo eingetragen? (→ dezentes Herz) */
const hasSex = (l: DailyLogRow | undefined) => (l?.sex_activities?.length ?? 0) > 0;

function LevelBar({ kind, value }: { kind: LevelKind; value: number }) {
  const { lang, t } = useI18n();
  const word = levelWord(kind, value, lang);
  return (
    <div className={`dt-lv dt-lv-${kind}`} role="img" aria-label={`${levelTitle(kind, lang)}: ${word}`}>
      <span className="dt-lv-k">
        {kind === "energy" ? t.calendar.energy : t.calendar.pain}
        <em>{word}</em>
      </span>
      <span className="dt-lv-bar" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={i <= value ? "on" : undefined} style={{ ["--i" as string]: i }} />
        ))}
      </span>
    </div>
  );
}

/** Mini-Leiste: wo im Zyklus (oder Blister) liegt der gewählte Tag? */
function CycleStrip({ segs, day, total, label }: { segs: { n: number; c: string }[]; day: number; total: number; label: string }) {
  const pos = Math.min(1, Math.max(0, (day - 0.5) / total));
  return (
    <div className="dt-cyc" role="img" aria-label={label}>
      <span className="dt-cyc-bar" aria-hidden="true">
        {segs.map((g, i) => (
          <i key={i} className={g.c} style={{ flexGrow: g.n }} />
        ))}
        <b style={{ left: `${pos * 100}%` }} />
      </span>
      <span className="dt-cyc-k">{label}</span>
    </div>
  );
}

export function CalendarView({
  selected,
  onSelect,
  onOpenSheet,
  editing,
  onEditing,
  onToast,
  tips,
}: {
  selected: string;
  onSelect: (d: string) => void;
  onOpenSheet: (d: string) => void;
  editing: boolean;
  onEditing: (v: boolean) => void;
  onToast: (t: string, undo?: () => void) => void;
  tips: Tips;
}) {
  const app = useApp();
  const { lang, t } = useI18n();
  const c = t.calendar;
  const st = t.status;
  const { today, dayKind, shownLogFor: logFor, periodDayFor, info, pillToday, pillDayFor, pillSpans, periodDays } = app;
  const pillMode = Boolean(pillToday);
  const weekStart = weekStartOf(app.viewPrefs);
  const [ym, setYm] = useState(() => ymOf(selected));
  const [dir, setDir] = useState<"l" | "r" | null>(null);
  const swipe = useRef<{ x: number; y: number; t: number; id: number; iso: string | null; lock: "x" | "y" | null } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  /** Zeitpunkt der letzten hier erledigten Geste: der Klick, den der Browser dazu nachreicht, zählt nicht noch einmal. */
  const handledAt = useRef(0);

  const t0 = ymOf(today);
  const max = shiftMonth(t0.y, t0.m, 12);
  const atMax = ym.y * 12 + ym.m >= max.y * 12 + max.m;
  const awayFromToday = ym.y !== t0.y || ym.m !== t0.m;
  const go = (delta: number) => {
    if (delta > 0 && atMax) return;
    setDir(delta > 0 ? "l" : "r");
    setYm((c) => shiftMonth(c.y, c.m, delta));
  };
  const jumpToday = () => {
    setDir(ym.y * 12 + ym.m > t0.y * 12 + t0.m ? "r" : "l");
    setYm(t0);
    onSelect(today);
  };

  const { lead, days } = monthGrid(ym.y, ym.m, weekStart);
  const rows = Math.ceil((lead + days.length) / 7);

  /* ── Zyklustag & Phase für beliebige Tage ── */
  const periods = useMemo(() => groupPeriods(periodDays, pillSpans), [periodDays, pillSpans]);
  const starts = useMemo(() => periods.map((p) => p.start), [periods]);
  const predStarts = useMemo(() => (info ? predictUpcoming(info, today, 14).map((c) => c.periodStart) : []), [info, today]);

  const cycleDayOf = (iso: string): number | null => {
    // Ohne Prognose zählt der Kalender nicht in die Zukunft weiter
    if (pillMode || !info || (!info.reliable && iso > today)) return null;
    let s: string | null = null;
    for (const x of starts) if (x <= iso) s = x;
    if (iso > today) for (const x of predStarts) if (x <= iso && (!s || x > s)) s = x;
    // Über eine Pillenzeit hinweg wird nicht weitergezählt
    if (!s || pillDayFor(iso) || pillSpans.some((r) => r.from > s && r.from <= iso)) return null;
    const cd = diffDays(s, iso) + 1;
    return cd <= MAX_VALID_CYCLE ? cd : null;
  };

  /** Tage ohne Wirkstoff heißen mit Tabletten nie „Pause“. */
  const breakName = (iso: string) => (pillDayFor(iso)?.inactive === "tablets" ? t.pill.inactiveShort : kindLabel("pill-break", lang));

  const phaseOf = (iso: string, kind: DayKind): { label: string; color: string } | null => {
    if (kind === "none" && periods.some((p) => p.start < iso && iso < p.end)) return { label: c.gapDay, color: "var(--per)" };
    if (kind === "period" || kind === "spotting" || kind === "bleeding") return { label: kindLabel(kind, lang), color: "var(--per)" };
    const p = pillDayFor(iso);
    if (pillMode || p) {
      if (!p) return null;
      return p.isBreak ? { label: breakName(iso), color: "var(--per)" } : { label: c.pill, color: "var(--accent-strong)" };
    }
    if (kind === "predicted-period") return { label: c.periodExpected, color: "var(--per)" };
    if (kind === "predicted-range") return { label: c.periodPossible, color: "var(--per)" };
    if (kind === "ovulation" || kind === "fertile" || kind === "buffer") return { label: kindLabel(kind, lang), color: "var(--fert)" };
    if (!info?.reliable) return null;
    if (iso === today) {
      if (info.phase === "menstruation") return { label: st.period, color: "var(--per)" };
      if (info.phase === "overdue") return { label: c.overdue, color: "var(--accent-strong)" };
      if (info.phase === "pms") return { label: st.pms, color: "var(--accent-strong)" };
      if (info.fertileHidden) return { label: st.between, color: "var(--accent-strong)" };
      if (info.phase === "luteal") return { label: st.luteal, color: "var(--accent-strong)" };
      return { label: st.follicular, color: "var(--accent-strong)" };
    }
    const cd = cycleDayOf(iso);
    if (!cd) return null;
    if (!info.ovulationDate) {
      return cd > info.cycleLength - PMS_DAYS
        ? { label: st.pms, color: "var(--accent-strong)" }
        : { label: st.between, color: "var(--accent-strong)" };
    }
    const ovuDay = info.cycleLength - diffDays(info.ovulationDate, info.nextPeriodStart);
    if (cd <= ovuDay) return { label: st.follicular, color: "var(--accent-strong)" };
    if (cd > info.cycleLength - PMS_DAYS) return { label: st.pms, color: "var(--accent-strong)" };
    return { label: st.luteal, color: "var(--accent-strong)" };
  };

  /* ── Periode eintragen: Entwurf, gespeichert wird erst mit „Speichern“ ── */
  const saved = useMemo(() => new Set(periodDays.filter((d) => d.flow_intensity !== "spotting").map((d) => d.date)), [periodDays]);
  const spotting = useMemo(() => new Set(periodDays.filter((d) => d.flow_intensity === "spotting").map((d) => d.date)), [periodDays]);
  /** Mit dem ersten Tipp wird auch der Ausgangsstand festgehalten: kommt aus einem zweiten Fenster etwas dazu, bleibt es stehen. */
  const [touched, setTouched] = useState<{ draft: PeriodDraft; base: ReadonlySet<string> } | null>(() => (editing ? keptCalendarDraft(app.demoMode, today) : null));
  const draftName = calendarDraftName(app.demoMode);
  useEffect(() => () => clearDraft(draftName), [draftName]);
  useEffect(() => {
    if (touched) writeDraft(draftName, today, { days: [...touched.draft.days], anchor: touched.draft.anchor, filled: touched.draft.filled, base: [...touched.base] });
    else clearDraft(draftName);
  }, [touched, draftName, today]);
  const draft = touched?.draft ?? startDraft(saved);
  const setDraft = (next: PeriodDraft) => setTouched({ draft: next, base: touched?.base ?? saved });
  const usual = info?.periodLength ?? app.profile.avg_period_length;
  const changes = draftChanges(draft, touched?.base ?? saved);
  const changed = changes.add.length + changes.remove.length > 0;
  const span = draftSpan(draft);
  const spanDays = span ? [...draft.days].filter((d) => d >= span.start && d <= span.end) : [];
  const running = !pillMode && span !== null && span.end === today && span.length < usual;
  const editTitleRef = useRef<HTMLHeadingElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  useEffect(() => {
    if (wasEditing.current && !editing) editRef.current?.focus({ preventScroll: true });
    if (editing) editTitleRef.current?.focus({ preventScroll: true });
    wasEditing.current = editing;
  }, [editing]);
  const endEdit = () => {
    setTouched(null);
    onEditing(false);
  };
  useBackLayer(editing, endEdit);
  const onEditKey = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") endEdit();
  };
  const saveEdit = async () => {
    const { add, remove } = changes;
    const before = periodDays.filter((r) => add.includes(r.date) || remove.includes(r.date));
    if (draft.anchor) onSelect(draft.anchor);
    endEdit();
    if (add.length) await app.setPeriodDays(add, "medium");
    if (remove.length) await app.setPeriodDays(remove, null);
    const touchedDays = new Set([...add, ...remove]);
    const undo = async () => {
      const gone = add.filter((d) => !before.some((r) => r.date === d));
      if (gone.length) await app.setPeriodDays(gone, null);
      for (const r of before) {
        await app.setPeriodDays([r.date], r.flow_intensity);
        const { counts_as_period, long_cycle_ok } = r;
        if (counts_as_period != null || long_cycle_ok != null) await app.patchPeriodDays([r.date], { counts_as_period, long_cycle_ok });
      }
    };
    const after = [
      ...periodDays.filter((r) => !touchedDays.has(r.date)),
      ...add.map((date) => ({ date, flow_intensity: "medium" as const })),
    ];
    // Zählt die neue Blutung noch nicht als Periode, fragt die Karte unter dem Kalender nach
    const open = bleedingEpisodes(after, pillSpans).some((e) => e.status === "pending" && e.days.some((d) => add.includes(d)));
    const text = open ? c.pendingSaved : add.length && remove.length ? c.periodChanged : add.length ? c.periodsAdded(add.length) : c.daysRemoved(remove.length);
    onToast(text, () => void undo());
  };

  /* ── Wischen (Monat) ── */
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const iso = (e.target as HTMLElement).closest<HTMLElement>("[data-iso]")?.dataset.iso ?? null;
    swipe.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, iso, lock: null };
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (s && s.id === e.pointerId) {
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.lock) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) s.lock = "x";
        else if (Math.abs(dy) > 8) s.lock = "y";
      }
      const g = gridRef.current;
      if (s.lock === "x" && g) {
        // 1:1 mit dem Finger, am Ende (max. 12 Monate voraus) mit Gummiband
        const off = dx < 0 && atMax ? dx * 0.25 : dx;
        g.style.animation = "none";
        g.style.transition = "none";
        g.style.transform = `translate3d(${off}px, 0, 0)`;
        g.style.opacity = String(1 - Math.min(0.6, Math.abs(off) / 520));
      }
    }
  };

  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    const g = gridRef.current;
    const dx = e.clientX - s.x;
    // Tipp: es zählt der Tag unter dem Finger beim Aufsetzen. Der Klick des Browsers geht bei wackligem Finger
    // oder kurz nach dem Wischen verloren oder landet auf dem Nachbartag.
    if (s.iso && Math.hypot(dx, e.clientY - s.y) < TAP_SLOP && e.timeStamp - s.t < 700) {
      if (g && s.lock === "x") settle(g);
      handledAt.current = e.timeStamp;
      tapDay(s.iso);
      return;
    }
    if (s.lock !== "x") return;
    const v = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    handledAt.current = e.timeStamp;
    const delta = dx < 0 ? 1 : -1;
    if ((Math.abs(dx) > 60 || (v > 0.45 && Math.abs(dx) > 24)) && !(delta > 0 && atMax)) {
      if (g) {
        g.style.transition = "transform 0.17s cubic-bezier(0.4, 0, 1, 1), opacity 0.17s";
        g.style.transform = `translate3d(${dx < 0 ? -120 : 120}px, 0, 0)`;
        g.style.opacity = "0";
      }
      setTimeout(() => go(delta), 150);
    } else if (g) settle(g);
  };

  const tapDay = (iso: string) => {
    if (editing) {
      setDraft(tapDraft(draft, iso, { today, length: usual, keep: spotting }));
      return;
    }
    // Erster Tipp zeigt die Tageskarte, ein zweiter Tipp auf denselben Tag öffnet das Eintragen-Sheet
    if (iso === selected && iso <= today) onOpenSheet(iso);
    else onSelect(iso);
  };

  /** Beim Eintragen zählt nur der Entwurf: keine Prognose, keine Phasen. */
  const shownKind = (iso: string): DayKind => (!editing ? dayKind(iso) : draft.days.has(iso) ? "period" : spotting.has(iso) ? "spotting" : "none");
  const inMonth = (iso: string) => {
    const m = ymOf(iso);
    return m.y === ym.y && m.m === ym.m;
  };
  const bandOf = (iso: string) => (inMonth(iso) ? BAND[shownKind(iso)] : null);

  /* ── Detail des gewählten Tages ── */
  const selKind = dayKind(selected);
  const selLog = logFor(selected);
  const selPeriod = periodDayFor(selected);
  const selBleeding = selPeriod ? bleedingEpisodes(periodDays, pillSpans).find((e) => e.days.includes(selected)) : undefined;
  const selPill = pillDayFor(selected);
  const selCycleDay = cycleDayOf(selected);
  const future = selected > today;
  const offset = diffDays(today, selected);
  const phase = phaseOf(selected, selKind);
  const dayTag = selPill ? t.common.day(selPill.packDay) : selCycleDay ? t.common.day(selCycleDay) : null;
  const rel = offset === 0 ? t.common.today : offset === 1 ? t.common.tomorrow : offset === -1 ? t.common.yesterday : offset > 0 ? st.in(offset) : null;
  const subTag = [rel, dayTag].filter(Boolean).join(" · ");
  const tone = phase?.color ?? "var(--accent)";
  const hasData = Boolean(selLog || selPeriod);

  const symptoms = selLog?.symptoms ?? [];
  const energy = selLog?.energy_level ?? null;
  const pain = selLog?.pain_level ?? null;
  const hasBars = Boolean(energy || pain);

  const facts: ReactNode[] = [];
  if (selLog?.moods.length) {
    const m = selLog.moods[0];
    facts.push(
      <li key="mood">
        <span className="dt-ic dt-mood" aria-hidden="true" style={{ ["--mt" as string]: moodById(m)?.tint ?? "var(--accent)" }}>
          <MoodIcon id={m} />
        </span>
        <b>{moodById(m, lang)?.label ?? labelFor(m, lang)}</b>
        {selLog.moods.length > 1 && <em>+{selLog.moods.length - 1}</em>}
      </li>,
    );
  }
  if (selPeriod) {
    const f = flowById(selPeriod.flow_intensity, lang);
    facts.push(
      <li key="flow">
        <span className="dt-ic dt-flow" aria-hidden="true">
          {Array.from({ length: Math.max(1, f?.drops ?? 1) }, (_, i) => (
            <Icon key={i} name="drop" className={selPeriod.flow_intensity === "spotting" ? "o" : undefined} />
          ))}
        </span>
        <b>{c.bleeding}</b>
        <span>{f?.label ?? selPeriod.flow_intensity}</span>
      </li>,
    );
    if (selBleeding && !pillMode && selBleeding.status !== "pill") {
      const off = selBleeding.status !== "period";
      facts.push(
        <li key="counts" className="dt-switch">
          <label>
            <input type="checkbox" checked={off} onChange={() => void app.patchPeriodDays(selBleeding.days, { counts_as_period: off })} />
            {c.notAPeriod}
          </label>
        </li>,
      );
    }
  }
  if (hasSex(selLog)) {
    facts.push(
      <li key="sex">
        <span className="dt-ic dt-sex" aria-hidden="true">
          <Icon name="heart" />
        </span>
        <b>{c.intimacy}</b>
        <span>{selLog!.sex_activities!.map((a) => labelFor(a, lang)).join(", ")}</span>
      </li>,
    );
  }
  if (selLog?.libido) {
    facts.push(
      <li key="libido">
        <span className="dt-ic dt-sex" aria-hidden="true">
          <Icon name="heart" className="o" />
        </span>
        <b>{c.libido}</b>
        <span>{libidoById(selLog.libido, lang)?.label ?? selLog.libido}</span>
      </li>,
    );
  }
  if (selLog?.discharge) {
    facts.push(
      <li key="dis">
        <span className="dt-ic dt-dot" aria-hidden="true" />
        <b>{c.discharge}</b>
        <span>{dischargeById(selLog.discharge, lang)?.label ?? selLog.discharge}</span>
      </li>,
    );
  }
  const note = selLog?.note?.trim();
  const maxFacts = symptoms.length ? 3 : 4;

  const strip = (() => {
    if (selPill) {
      return {
        segs: [
          { n: selPill.activeDays, c: "s-pill" },
          ...(selPill.breakDays ? [{ n: selPill.breakDays, c: "s-brk" }] : []),
        ],
        day: selPill.packDay,
        total: selPill.packLength,
        label: c.packDayOf(selPill.packDay, selPill.packLength),
      };
    }
    if (!info?.reliable || !selCycleDay) return null;
    const L = info.cycleLength;
    const per = Math.min(info.periodLength, L);
    const ovu = info.ovulationDate ? L - diffDays(info.ovulationDate, info.nextPeriodStart) : null;
    const fs = ovu === null ? L + 1 : Math.max(per + 1, ovu - 5);
    const fe = ovu === null ? L : Math.min(L, ovu + 1);
    return {
      segs: [
        { n: per, c: "s-per" },
        { n: Math.max(0, fs - per - 1), c: "s-fol" },
        { n: ovu === null ? 0 : Math.max(0, fe - fs + 1), c: "s-fert" },
        { n: ovu === null ? 0 : Math.max(0, L - fe), c: "s-lut" },
      ],
      day: selCycleDay,
      total: L,
      label: selCycleDay > L ? c.cycleDayLong(selCycleDay) : c.cycleDayOf(selCycleDay, L),
    };
  })();

  const forecast = (() => {
    const medical = medicalOf(lang);
    if ((selKind === "predicted-period" || selKind === "predicted-range") && info)
      return {
        icon: "drop" as const,
        title: selKind === "predicted-period" ? c.periodExpected : c.periodPossible,
        text: c.estimateText(info.uncertaintyDays, info.provisional),
      };
    if (selKind === "buffer") return { icon: "sparkle" as const, title: kindLabel("buffer", lang), text: medical.forecast.buffer.text };
    if (selKind === "pill-break" || selPill?.isBreak)
      return { icon: "drop" as const, title: breakName(selected), text: medical.forecast.pillBreak.text };
    if (selKind === "ovulation") return { icon: "sparkle" as const, title: kindLabel("ovulation", lang), text: medical.forecast.ovulation.text };
    if (selKind === "fertile") return { icon: "sparkle" as const, title: `${st.fertileWindow} (${st.estimatedWord})`, text: medical.forecast.fertile.text };
    if (selPill)
      return {
        icon: "check" as const,
        title: c.normalPillDay,
        text: selPill.breakDays ? (selPill.inactive === "tablets" ? c.tabletsIn(selPill.daysUntilBreak) : c.breakIn(selPill.daysUntilBreak)) : c.continuous,
      };
    if (phase?.label === st.pms) return { icon: "heart" as const, title: st.pms, text: c.pmsText };
    return { icon: "cal" as const, title: phase?.label ?? c.future, text: c.futureText };
  })();

  return (
    <>
      <header className="hd hd-cal rise" style={{ ["--s" as string]: 0 }}>
        {awayFromToday && !editing && (
          <button type="button" className="cal-today" onClick={jumpToday} key="today">
            <Icon name="undo" />
            {c.backToToday}
          </button>
        )}
        <h1 aria-live="polite">{fmtMonth(ym.y, ym.m, lang)}</h1>
      </header>

      <div className="mnav cal-nav rise" onKeyDown={editing ? onEditKey : undefined} style={{ ["--s" as string]: 1 }}>
        {editing ? (
          <h2 className="cal-nav-k" ref={editTitleRef} tabIndex={-1}>{c.editTitle}</h2>
        ) : (
          <button ref={editRef} type="button" className="ed-pill" onClick={() => onEditing(true)}>
            <Icon name="drop" />
            <span>{c.editDays}</span>
          </button>
        )}
        <div className="nb">
          <button type="button" className="ibtn" onClick={() => go(-1)} aria-label={t.common.prevMonth}>
            <Icon name="l" />
          </button>
          <button type="button" className="ibtn" onClick={() => go(1)} aria-label={t.common.nextMonth} disabled={atMax}>
            <Icon name="r" />
          </button>
        </div>
      </div>

      <div
        className={`card cal rise${editing ? " editing" : ""}`}
        style={{ ["--s" as string]: 2, touchAction: "pan-y" }}
        onKeyDown={editing ? onEditKey : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          swipe.current = null;
          const g = gridRef.current;
          if (g) settle(g);
        }}
      >
        <div className="cal-wd" aria-hidden="true">
          {weekdayNames(lang, weekStart).map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div
          ref={gridRef}
          className={`cal-g${dir ? ` slide-${dir}` : ""}`}
          key={`${ym.y}-${ym.m}`}
          role="group"
          aria-label={fmtMonth(ym.y, ym.m, lang)}
          style={{ ["--rows" as string]: rows }}
        >
          {Array.from({ length: lead }, (_, i) => (
            <span key={`o${i}`} className="cd out" />
          ))}
          {days.map((d) => {
            const kind = shownKind(d);
            const band = BAND[kind];
            const wd = weekdayIndex(d, weekStart);
            const bs = band && (wd === 0 || bandOf(addDays(d, -1)) !== band);
            const be = band && (wd === 6 || bandOf(addDays(d, 1)) !== band);
            const isFuture = d > today;
            const log = logFor(d);
            const mood = log?.moods[0];
            const cls = [
              "cd",
              band && `bd bd-${band}`,
              bs && "bs",
              be && "be",
              kind === "ovulation" && "ovu",
              kind === "spotting" && "spot",
              kind === "bleeding" && "zwb",
              // wahrscheinlichster Tag gefüllt, die Spanne drumherum gestrichelt
              kind === "predicted-period" && predStarts.includes(d) && "pstart",
              d === today && "today",
              d === selected && !editing && "sel",
              isFuture && "future",
            ]
              .filter(Boolean)
              .join(" ");
            const label = [
              fmtLong(d, lang),
              d === today ? t.common.todayLower : null,
              (kind === "pill-break" ? breakName(d) : kindLabel(kind, lang)) || null,
              mood ? c.mood(moodById(mood, lang)?.label ?? mood) : null,
              log?.symptoms.length ? c.symptoms(log.symptoms.length) : log && hasDetails(log) ? c.hasEntry : null,
              hasSex(log) ? c.heart : null,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <button
                key={d}
                type="button"
                data-iso={d}
                className={cls}
                aria-label={label}
                aria-pressed={editing ? draft.days.has(d) : d === selected}
                disabled={editing && isFuture}
                onClick={(e) => {
                  // Bleibt für Tastatur und Vorlesehilfen
                  if (e.timeStamp - handledAt.current > 500) tapDay(d);
                }}
              >
                <b>{parseISO(d).getUTCDate()}</b>
                {kind === "ovulation" && <StarMark className="star" />}
                {(mood || hasSex(log) || (log && hasDetails(log))) && (
                  <span className="mi" aria-hidden="true">
                    {hasSex(log) && (
                      <svg className="mi-heart" viewBox="0 0 24 24" focusable="false">
                        <path d={HEART_PATH} />
                      </svg>
                    )}
                    {mood && <i className="mi-mood" style={{ ["--mt" as string]: moodById(mood)?.tint ?? "var(--accent)" }} />}
                    {log && hasDetails(log) && <i className="mi-log" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {editing ? (
        <>
          <div className="edit-sum" role="status">
            <span className="edit-ic" aria-hidden="true">
              <Icon name="drop" />
            </span>
            <div>
              <b>{span ? c.span(fmtDayMonth(span.start, lang), fmtDayMonth(span.end, lang)) : c.editFirst}</b>
              <p>
                {!span
                  ? c.editHint(usual)
                  : `${t.common.days(spanDays.length)}${spanDays.length < span.length ? c.withGap : ""}. ${running ? c.editRunning : c.editAdjust}`}
              </p>
              {span && draft.anchor && !draft.days.has(draft.anchor) && (
                <button
                  type="button"
                  className="edit-del"
                  onClick={() => setDraft({ days: new Set([...draft.days].filter((d) => !spanDays.includes(d))), anchor: draft.anchor, filled: [] })}
                >
                  {c.removeAll}
                </button>
              )}
            </div>
          </div>
          {createPortal(
            <div className="edit-dock" role="group" aria-label={c.editDays} onKeyDown={onEditKey}>
              <button type="button" className="btn btn-s" onClick={endEdit}>
                {c.cancel}
              </button>
              <button type="button" className="btn btn-p" disabled={!changed} onClick={() => void saveEdit()}>
                {c.save}
              </button>
            </div>,
            document.querySelector(".app") ?? document.body,
          )}
        </>
      ) : (
        <>
          {tips.open("calendar") && <ContextTip icon="cal" text={t.tips.calendar} onClose={() => tips.dismiss("calendar")} />}
          <PeriodQuestions onlyEarly />
          <section className="card detail rise" style={{ ["--s" as string]: 4, ["--dtc" as string]: tone, ["--dtt" as string]: textTone(tone) } as CSSProperties} aria-label={c.dayLabel(fmtLong(selected, lang))}>
            <div className="dt-h">
              <div className="dt-t">
                <h3>{fmtCardDate(selected, lang)}</h3>
                <div className="dt-badges">
                  {phase && (
                    <span className="dt-badge dt-phase">
                      <i aria-hidden="true" />
                      {phase.label}
                    </span>
                  )}
                  {subTag && <span className={`dt-badge${offset === 0 ? " dt-now" : ""}`}>{subTag}</span>}
                </div>
              </div>
              {!future && (
                <button type="button" className="btn dt-add" onClick={() => onOpenSheet(selected)}>
                  <Icon name={hasData ? "pen" : "plus"} />
                  {hasData ? c.edit : c.add}
                </button>
              )}
            </div>

            <div className="dt-b" key={selected}>
              {future ? (
                <>
                  <div className="dt-fc">
                    <span className="dt-fc-ic" aria-hidden="true">
                      <Icon name={forecast.icon} />
                    </span>
                    <div>
                      <b>{forecast.title}</b>
                      <p>{forecast.text}</p>
                    </div>
                  </div>
                  {strip && <CycleStrip {...strip} />}
                </>
              ) : !hasData ? (
                <>
                  <div className="dt-empty">
                    <span className="dt-fc-ic" aria-hidden="true">
                      <Icon name="note" />
                    </span>
                    <div>
                      <b>{c.empty}</b>
                      <p>{c.emptyText}</p>
                    </div>
                  </div>
                  {strip && <CycleStrip {...strip} />}
                </>
              ) : (
                <>
                  {(facts.length > 0 || hasBars) && <div className={`dt-grid${hasBars ? "" : " no-bars"}`}>
                    <ul className="dt-facts">{facts.slice(0, maxFacts)}</ul>
                    {hasBars && (
                      <div className="dt-bars">
                        {energy ? <LevelBar kind="energy" value={energy} /> : null}
                        {pain ? <LevelBar kind="pain" value={pain} /> : null}
                      </div>
                    )}
                  </div>}
                  {symptoms.length > 0 && (
                    <div className="dt-chips">
                      {symptoms.slice(0, 3).map((s) => (
                        <span key={s} className="dt-chip">
                          {symptomLabel(s, app.ownSymptoms, lang)}
                        </span>
                      ))}
                      {symptoms.length > 3 && (
                        <span className="dt-chip dt-more" aria-label={c.andMore(symptoms.length - 3)}>
                          +{symptoms.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                  {/* Eigene Zeile: bleibt auch an Tagen mit vielen Angaben sichtbar, lange Notizen werden gekürzt */}
                  {note && (
                    <div className="dt-note">
                      <span className="dt-ic" aria-hidden="true">
                        <Icon name="note" />
                      </span>
                      <p>{note}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
          <details className="cal-key rise" style={{ ["--s" as string]: 5 }}>
            <summary>
              {c.legend}
              <Icon name="r" />
            </summary>
            <ul>
              {(pillMode ? (["per", "brk", "spot", "zwb", "mood", "log", "heart"] as const) : (["per", "pred", "rng", "fert", "ovu", "spot", "zwb", "mood", "log", "heart"] as const)).map((k) => (
                <li key={k}>
                  <i className={`ckey ckey-${k}`} aria-hidden="true">
                    {k === "ovu" && <StarMark className="star" />}
                    {k === "heart" && (
                      <svg viewBox="0 0 24 24" focusable="false">
                        <path d={HEART_PATH} />
                      </svg>
                    )}
                  </i>
                  {c.legendItems[k]}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </>
  );
}
