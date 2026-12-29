"use client";

import { useEffect, useState, type ReactNode } from "react";
import { addDays, confirmPeriod, diffDays, groupPeriods } from "@/lib/cycle-engine";
import { useApp } from "@/lib/store";
import { fmtShort } from "./format";
import { useI18n } from "@/lib/i18n/react";

/** Rückfragen zu Einträgen, die die Prognose verfälschen könnten. Immer höchstens eine Karte. */
export function PeriodQuestions({ onEditPeriod, onlyEarly }: { onEditPeriod?: (near: string) => void; onlyEarly?: boolean }) {
  const { info, periodDays, pillToday, pillSpans, patchPeriodDays } = useApp();
  const { lang, t } = useI18n();
  const o = t.questions;
  if (!info || pillToday) return null;
  const early = info.earlyBleedingQuestion;
  if (early) {
    return (
      <Ask key={early.start} id="ask-early-h">
        <h2 id="ask-early-h">{o.earlyTitle}</h2>
        <p>{o.earlyText(fmtShort(early.start, lang), early.afterDays)}</p>
        <div className="ask-b">
          <button type="button" className="btn btn-p" onClick={() => void patchPeriodDays(confirmPeriod(periodDays, early.days, pillSpans), { counts_as_period: true })}>
            {o.newPeriod}
          </button>
          <button type="button" className="btn btn-s" onClick={() => void patchPeriodDays(early.days, { counts_as_period: false })}>
            {early.afterDays <= 10 ? o.stillLast : o.intermenstrual}
          </button>
        </div>
      </Ask>
    );
  }
  const long = info.longCycleQuestion;
  if (long && !onlyEarly) {
    const days = groupPeriods(periodDays, pillSpans).find((p) => p.start === long.start)?.days ?? [];
    return (
      <Ask key={long.start} id="ask-long-h">
        <h2 id="ask-long-h">{o.longTitle}</h2>
        <p>{o.longText(fmtShort(long.start, lang), long.length)}</p>
        <div className="ask-b">
          <button type="button" className="btn btn-p" onClick={() => onEditPeriod?.(addDays(long.start, Math.round(long.length / 2)))}>
            {o.addIt}
          </button>
          <button type="button" className="btn btn-s" onClick={() => void patchPeriodDays(days, { long_cycle_ok: true })}>
            {o.wasLong}
          </button>
        </div>
      </Ask>
    );
  }
  return null;
}

/** Karte mit Frage. Die Knöpfe zählen erst nach einem Moment: ein Doppeltipp beantwortet sonst ungelesen auch die nächste Frage. */
function Ask({ id, children }: { id: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(t);
  }, []);
  return (
    <section
      className="card ask-q"
      aria-labelledby={id}
      onClickCapture={(e) => {
        if (!ready) e.stopPropagation();
      }}
    >
      {children}
    </section>
  );
}

const OVER_KEY = "cycle:period-over";
const readOver = () => {
  try {
    return localStorage.getItem(OVER_KEY);
  } catch {
    return null;
  }
};

/** An den Tagen nach dem letzten Eintrag: „Hält sie noch an?“ Ein Tipp genügt, der Kalender ist dafür nicht nötig. */
export function RunningPeriod({ onToast }: { onToast: (t: string) => void }) {
  const { info, today, periodDays, pillSpans, pillToday, setPeriodDays } = useApp();
  const { t } = useI18n();
  const o = t.questions;
  const [over, setOver] = useState(readOver);
  const last = groupPeriods(periodDays, pillSpans).at(-1);
  if (!info || pillToday || !last || over === last.end) return null;
  const gap = diffDays(last.end, today);
  const sofar = diffDays(last.start, today) + 1;
  if (gap < 1 || gap > 3 || sofar > 10 || (gap > 1 && last.length >= info.periodLength)) return null;
  return (
    <Ask key={last.end} id="ask-run-h">
      <h2 id="ask-run-h">{o.runTitle}</h2>
      <p>{o.runText(last.length)}</p>
      <div className="ask-b">
        <button
          type="button"
          className="btn btn-p"
          onClick={() => {
            void setPeriodDays(Array.from({ length: gap }, (_, i) => addDays(last.end, i + 1)), "medium");
            onToast(o.runSaved(sofar));
          }}
        >
          {o.runYes}
        </button>
        <button
          type="button"
          className="btn btn-s"
          onClick={() => {
            try {
              localStorage.setItem(OVER_KEY, last.end);
            } catch {
              /* dann fragt die App morgen noch einmal */
            }
            setOver(last.end);
          }}
        >
          {o.runNo}
        </button>
      </div>
    </Ask>
  );
}
