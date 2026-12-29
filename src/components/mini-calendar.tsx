"use client";

import { useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { addDays } from "@/lib/cycle-engine";
import { useApp } from "@/lib/store";
import { weekStartOf } from "@/lib/view-prefs";
import { fmtLong, fmtMonth, fullWeeks, isoOf, parseISO, shiftMonth, weekdayIndex, weekdayNames, ymOf } from "./format";
import { Icon, StarMark } from "./icons";
import { useI18n } from "@/lib/i18n/react";

const RH = 46; // Zeilenhöhe

/**
 * Aufklappbarer Mini-Kalender fürs Eintragen-Sheet.
 * Zu: die Woche des gewählten Tags. Auf: ganzer Monat – die gewählte Woche bleibt stehen,
 * die übrigen Wochen falten sich weich darum auf.
 */
export function MiniCalendar({ day, onPick }: { day: string; onPick: (d: string) => void }) {
  const { today, dayKind, shownLogFor, viewPrefs } = useApp();
  const { lang, t } = useI18n();
  const weekStart = weekStartOf(viewPrefs);
  const [focus, setFocus] = useState(day);
  const [open, setOpen] = useState(false);
  const [slide, setSlide] = useState<{ dir: "l" | "r"; n: number } | null>(null);
  const [prevDay, setPrevDay] = useState(day);
  const swipe = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  if (day !== prevDay) {
    setPrevDay(day);
    setFocus(day);
  }

  const { y, m } = ymOf(focus);
  const days = fullWeeks(y, m, weekStart);
  const rows = days.length / 7;
  const row = Math.floor(days.indexOf(focus) / 7);
  const canNext = open ? isoOf(y, m, 1) < isoOf(ymOf(today).y, ymOf(today).m, 1) : addDays(focus, 7 - weekdayIndex(focus, weekStart)) <= today;

  const step = (dir: 1 | -1) => {
    if (dir > 0 && !canNext) return;
    setSlide((s) => ({ dir: dir > 0 ? "l" : "r", n: (s?.n ?? 0) + 1 }));
    if (open) {
      const target = shiftMonth(y, m, dir);
      const sameMonthAsDay = ymOf(day).y === target.y && ymOf(day).m === target.m;
      setFocus(sameMonthAsDay ? day : isoOf(target.y, target.m, 1));
    } else {
      const next = addDays(focus, dir * 7);
      setFocus(next > today ? today : next);
    }
  };

  const pick = (d: string) => {
    if (d > today) return;
    onPick(d);
    setFocus(d);
    if (open) setTimeout(() => setOpen(false), 140);
  };

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    swipe.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId || !gridRef.current) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      const resist = dx < 0 && !canNext ? 0.25 : 1;
      gridRef.current.style.transition = "none";
      gridRef.current.style.translate = `${dx * resist * 0.6}px 0`;
    }
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    swipe.current = null;
    const g = gridRef.current;
    if (g) {
      g.style.transition = "translate 0.35s cubic-bezier(0.16, 1, 0.3, 1)";
      g.style.translate = "0 0";
    }
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const v = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    if ((Math.abs(dx) > 50 || (v > 0.45 && Math.abs(dx) > 20)) && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.3) {
      if (g) g.style.transition = "none";
      step(dx < 0 ? 1 : -1);
      e.preventDefault();
    }
  };

  const clip = { height: (open ? rows : 1) * RH } as CSSProperties;
  const inner = { transform: `translateY(${open ? 0 : -row * RH}px)` } as CSSProperties;

  return (
    <div className={`mc${open ? " open" : ""}`}>
      <div className="mc-h">
        <button type="button" className="mc-month" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {fmtMonth(y, m, lang)}
          <Icon name="r" className="mc-chev" />
        </button>
        <div className="mc-nav">
          {day !== today && (
            <button type="button" className="mc-today" onClick={() => pick(today)}>
              {t.common.today}
            </button>
          )}
          <button type="button" className="ibtn sm" onClick={() => step(-1)} aria-label={open ? t.log.prevMonth : t.log.prevWeek}>
            <Icon name="l" />
          </button>
          <button type="button" className="ibtn sm" onClick={() => step(1)} disabled={!canNext} aria-label={open ? t.log.nextMonth : t.log.nextWeek}>
            <Icon name="r" />
          </button>
        </div>
      </div>
      <div className="mc-wd" aria-hidden="true">
        {weekdayNames(lang, weekStart).map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div
        className="mc-clip"
        style={clip}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        <div className="mc-inner" style={inner}>
          <div
            ref={gridRef}
            key={slide ? `${slide.n}` : "0"}
            className={`mc-grid${slide ? ` slide-${slide.dir}` : ""}`}
            role="group"
            aria-label={t.log.pickDay(fmtMonth(y, m, lang))}
          >
            {days.map((d) => {
              const kind = dayKind(d);
              const out = ymOf(d).m !== m;
              const future = d > today;
              const cls = ["mcd", `k-${kind}`, d === today && "today", d === day && "sel", out && "out", future && "future"].filter(Boolean).join(" ");
              return (
                <button
                  key={d}
                  type="button"
                  className={cls}
                  disabled={future}
                  aria-pressed={d === day}
                  aria-label={`${fmtLong(d, lang)}${d === today ? t.today.weekDayToday : ""}`}
                  onClick={() => pick(d)}
                >
                  <b>
                    {parseISO(d).getUTCDate()}
                    {kind === "ovulation" && <StarMark className="star" />}
                  </b>
                  {shownLogFor(d) && <i className="lg" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
