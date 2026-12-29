"use client";

import { lateStage } from "@/lib/cycle-engine";
import { medicalOf } from "@/lib/content";
import { useApp } from "@/lib/store";
import { useI18n } from "@/lib/i18n/react";

/** Ruhige, gestufte Hinweise, wenn die erwartete Periode ausbleibt. */
export function LateNotice({ onStarted }: { onStarted: () => void }) {
  const { info, pillToday, sincePill } = useApp();
  const { lang, t } = useI18n();
  const medical = medicalOf(lang);
  // Nach dem Absetzen gibt es nur den 90-Tage-Hinweis, keine Prognose
  if (sincePill && sincePill.days >= 90) {
    return (
      <section className="card ask-q" aria-labelledby="late-h">
        <h2 id="late-h">{medical.late.title}</h2>
        <p>{medical.late.practice.urgent.text}</p>
      </section>
    );
  }
  const stage = info && !pillToday ? lateStage(info) : null;
  if (!stage) return null;
  return (
    <section className="card ask-q" aria-labelledby="late-h">
      <h2 id="late-h">{medical.late.title}</h2>
      {stage.test && <p>{medical.late.test[stage.test].text}</p>}
      {stage.practice && <p>{medical.late.practice[stage.practice].text}</p>}
      <div className="ask-b">
        <button type="button" className="btn btn-p" onClick={onStarted}>
          {t.today.startedNow}
        </button>
      </div>
    </section>
  );
}

/** Erklärt ruhig, warum keine fruchtbaren Tage erscheinen. */
export function FertileNotice() {
  const { info, pillToday } = useApp();
  const { lang } = useI18n();
  const medical = medicalOf(lang);
  if (!info || pillToday || !info.reliable || !info.fertileHidden || info.fertileHidden === "off") return null;
  return (
    <section className="card ask-q" aria-labelledby="fert-off-h">
      <h2 id="fert-off-h">{medical.fertileHidden.title}</h2>
      <p>{medical.fertileHidden[info.fertileHidden].text}</p>
      {info.practiceHint && <p>{medical.fertileHidden.practice.text}</p>}
      {info.fertileHidden === "irregular" && !info.practiceHint && info.longCycleQuestion && <p>{medical.fertileHidden.askFirst.text}</p>}
    </section>
  );
}
