"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { dictOf, LANG_NAMES, LANGS, type Lang } from "@/lib/i18n";
import { discharges, labelFor, libidos, reportLabelFor, sexActivities } from "@/lib/catalog";
import { symptomReportLabel } from "@/lib/own-symptoms";
import { summarizeLevel, type LevelSummary } from "@/lib/levels";
import { buildPillReport, painDays, type PillReport } from "@/lib/pill-history";
import { useApp } from "@/lib/store";
import { cycleLengthText, fmtDec, fmtFull } from "./format";
import { useBackLayer } from "./back-layer";
import { Icon } from "./icons";
import { Segmented, Toggle } from "./ui";
import { useI18n } from "@/lib/i18n/react";

function PillSection({ p, lang }: { p: PillReport; lang: Lang }) {
  const t = dictOf(lang);
  const o = t.report;
  const full = (iso: string) => fmtFull(iso, lang);
  return (
    <>
      <h2>{o.pill}</h2>
      <dl className="kv">
        {p.schemes.map((s) => (
          <Fragment key={s.from}>
            <dt>{s.to ? o.scheme(full(s.from), full(s.to)) : o.schemeSince(full(s.from))}</dt>
            <dd>{s.label}</dd>
          </Fragment>
        ))}
        <dt>{o.intake}</dt>
        <dd>
          {p.intake.taken} / {p.intake.late} / {p.intake.missed}
        </dd>
        <dt>{o.unlogged}</dt>
        <dd>{p.intake.unlogged}</dd>
      </dl>

      <h2>{o.pillBleedings}</h2>
      {p.bleedings.length === 0 ? (
        <p className="muted">{o.noBleedings}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>{o.start}</th>
              <th className="n">{o.duration}</th>
              <th>{o.began}</th>
            </tr>
          </thead>
          <tbody>
            {[...p.bleedings].reverse().map((b) => (
              <tr key={b.start}>
                <td>{full(b.start)}</td>
                <td className="n">{t.common.days(b.days)}</td>
                <td>{o.where[b.where]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {p.spottingDays.length > 0 && (
        <p>{o.spotting(p.spottingDays.length, p.spottingDays.map(full).join(", "))}</p>
      )}
    </>
  );
}

/** „Für die Ärztin“: gut lesbare, druckbare Zusammenfassung der letzten 12 Monate. */
export function DoctorReportView({ onClose }: { onClose: () => void }) {
  const { doctorReport, ownSymptoms, profile, dailyLogs, periodDays, pillSpans } = useApp();
  const { lang, t: ui } = useI18n();
  /** Sprache des Berichts selbst. */
  /** Der Bericht kann eine andere Sprache haben als die App (z. B. für die Praxis). */
  const [chosen, setChosen] = useState<Lang | null>(null);
  const rl: Lang = chosen ?? lang;
  const t = dictOf(rl);
  const o = t.report;
  const full = (iso: string) => fmtFull(iso, rl);
  const num = (n: number) => fmtDec(n, rl);
  const fmtNum = (n: number | null) => (n === null ? "–" : o.days(num(n), n === 1));
  const r = useMemo(() => doctorReport(12), [doctorReport]);
  const lv = useMemo(() => {
    const { start, end } = r.range;
    const days = painDays(periodDays, pillSpans);
    return {
      energy: summarizeLevel(dailyLogs, "energy", start, end),
      pain: summarizeLevel(dailyLogs, "pain", start, end),
      painPeriod: summarizeLevel(dailyLogs.filter((l) => days.period.has(l.date)), "pain", start, end),
      painPill: summarizeLevel(dailyLogs.filter((l) => days.pill.has(l.date)), "pain", start, end),
    };
  }, [dailyLogs, periodDays, pillSpans, r.range]);
  const fmtLv = (x: LevelSummary) => (x.avg === null ? "–" : o.level(num(x.avg), x.days));
  // Privat: Intimität ist im Bericht standardmäßig ausgeblendet und nur auf Wunsch zuschaltbar.
  const [showIntimacy, setShowIntimacy] = useState(false);
  // Notizen sind frei getippt und oft persönlicher als alles andere: ebenfalls nur auf Wunsch
  const [showNotes, setShowNotes] = useState(false);
  const intimacy = useMemo(() => {
    const { start, end } = r.range;
    const inRange = dailyLogs.filter((l) => l.date >= start && l.date <= end);
    return {
      activities: sexActivities().map((a) => ({ id: a.id, days: inRange.filter((l) => l.sex_activities?.includes(a.id)).length })).filter((x) => x.days > 0),
      libido: libidos().map((l) => ({ id: l.id, days: inRange.filter((x) => x.libido === l.id).length })).filter((x) => x.days > 0),
    };
  }, [dailyLogs, r.range]);
  const discharge = useMemo(() => {
    const { start, end } = r.range;
    return discharges()
      .map((d) => ({ id: d.id, days: dailyLogs.filter((l) => l.date >= start && l.date <= end && l.discharge === d.id).length }))
      .filter((x) => x.days > 0);
  }, [dailyLogs, r.range]);
  const s = r.stats;
  const closeRef = useRef<HTMLButtonElement>(null);
  const pillReport = useMemo(
    () => (profile.pill_prefs ? buildPillReport(profile.pill_prefs, periodDays, dailyLogs, r.range, rl) : null),
    [profile.pill_prefs, periodDays, dailyLogs, r.range, rl],
  );

  useBackLayer(true, onClose);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    // Im Capture-Phase abfangen: das Profil-Sheet darunter lauscht ebenfalls auf Escape und würde sonst mitschließen
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const cycles = [...r.cycles].sort((a, b) => b.start.localeCompare(a.start));

  return createPortal(
    <div className="report-wrap" role="dialog" aria-modal="true" aria-labelledby="report-h">
      <div className="report-bar">
        <button type="button" className="btn btn-s" ref={closeRef} onClick={onClose} style={{ minHeight: 44, padding: "0 16px" }}>
          <Icon name="l" /> {ui.common.back}
        </button>
        <button type="button" className="btn btn-p" onClick={() => window.print()} style={{ minHeight: 44, padding: "0 18px" }}>
          <Icon name="share" /> {ui.report.share}
        </button>
        <div className="report-opt">
          <span id="report-intim">
            {ui.report.showIntimacy}
            <small>{ui.report.private}</small>
          </span>
          <Toggle checked={showIntimacy} onChange={setShowIntimacy} label={ui.report.showIntimacy} />
        </div>
        {r.notes.length > 0 && (
          <div className="report-opt">
            <span>
              {ui.report.showNotes}
              <small>{ui.report.private}</small>
            </span>
            <Toggle checked={showNotes} onChange={setShowNotes} label={ui.report.showNotes} />
          </div>
        )}
        <div className="report-opt">
          <span>{ui.report.language}</span>
          <Segmented<Lang>
            label={ui.report.language}
            value={rl}
            onChange={setChosen}
            options={LANGS.map((value) => ({ value, label: LANG_NAMES[value] }))}
          />
        </div>
      </div>

      <article className="report" lang={rl}>
        <h1 id="report-h">{pillReport && !r.natural ? o.titlePill : o.title}</h1>
        <p className="meta">
          {profile.display_name ? `${profile.display_name} · ` : ""}
          {o.meta(full(r.range.start), full(r.range.end), full(r.generatedOn))}
        </p>

        {pillReport && <PillSection p={pillReport} lang={rl} />}
        {(r.natural || !pillReport) && (
        <>
        <h2>{o.figures}</h2>
        <dl className="kv">
          <dt>{o.avgCycle}</dt>
          <dd>{fmtNum(s.avgCycleLength)}</dd>
          <dt>{o.minMax}</dt>
          <dd>
            {s.shortestCycle === null || s.longestCycle === null ? "–" : o.minMaxValue(s.shortestCycle, s.longestCycle)}
          </dd>
          <dt>{o.stdDev}</dt>
          <dd>{s.cycleStdDev === null ? "–" : o.stdDevValue(num(s.cycleStdDev))}</dd>
          <dt>{o.avgPeriod}</dt>
          <dd>{fmtNum(s.avgPeriodLength)}</dd>
          <dt>{o.regularity}</dt>
          <dd>{t.history.regularity[s.regularity]}</dd>
          <dt>{o.counted}</dt>
          <dd>
            {s.validCycleCount}
            {s.cycleCount > s.validCycleCount ? o.ofAll(s.cycleCount) : ""}
          </dd>
        </dl>

        {s.excludedCycles > 0 && <p className="muted">{t.history.excluded(s.excludedCycles)}</p>}

        <h2>{o.cycles}</h2>
        {cycles.length === 0 ? (
          <p className="muted">{o.noPeriods}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{o.start}</th>
                <th className="n">{o.colPeriod}</th>
                <th className="n">{o.colLength}</th>
              </tr>
            </thead>
            <tbody>
              {cycles.map((c) => (
                <tr key={c.start}>
                  <td>{full(c.start)}</td>
                  <td className="n">{t.common.days(c.periodLength)}</td>
                  <td className="n">
                    {cycleLengthText(c, rl)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {cycles.some((c) => c.outlier && !c.interrupted) && <p className="muted">{o.outlierNote}</p>}
        {r.intermenstrual.length > 0 && (
          <p>
            {o.intermenstrual}{" "}
            {r.intermenstrual.map((e) => (e.length > 1 ? o.rangeItem(full(e.start), full(e.end)) : full(e.start))).join("; ")}
          </p>
        )}
        {r.spottingDays.length > 0 && (
          <p>{o.spottingOutside(r.spottingDays.length, r.spottingDays.map(full).join(", "))}</p>
        )}

        </>
        )}

        <h2>{o.symptoms}</h2>
        {r.symptomFrequency.length === 0 ? (
          <p className="muted">{o.noSymptoms}</p>
        ) : (
          <table>
            <tbody>
              {r.symptomFrequency.map((x) => (
                <tr key={x.symptom}>
                  <td>{symptomReportLabel(x.symptom, ownSymptoms, rl)}</td>
                  <td className="n">{x.days}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {discharge.length > 0 && (
          <>
            <h2>{o.discharge}</h2>
            <table>
              <tbody>
                {discharge.map((x) => (
                  <tr key={x.id}>
                    <td>{reportLabelFor(x.id, rl)}</td>
                    <td className="n">{x.days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {(lv.energy.days > 0 || lv.pain.days > 0) && (
          <>
            <h2>{o.levels}</h2>
            <dl className="kv">
              <dt>{o.avgEnergy}</dt>
              <dd>{fmtLv(lv.energy)}</dd>
              <dt>{o.avgPain}</dt>
              <dd>{fmtLv(lv.pain)}</dd>
              {(r.natural || !pillReport) && (
                <>
                  <dt>{o.painPeriod}</dt>
                  <dd>{fmtLv(lv.painPeriod)}</dd>
                </>
              )}
              {pillReport && (
                <>
                  <dt>{o.painPill}</dt>
                  <dd>{fmtLv(lv.painPill)}</dd>
                </>
              )}
              <dt>{o.strongPain}</dt>
              <dd>{lv.pain.days ? lv.pain.high : "–"}</dd>
            </dl>
          </>
        )}

        {showIntimacy && (
          <>
            <h2>{o.intimacy}</h2>
            {intimacy.activities.length === 0 && intimacy.libido.length === 0 ? (
              <p className="muted">{o.noInfo}</p>
            ) : (
              <table>
                <tbody>
                  {intimacy.activities.map((x) => (
                    <tr key={x.id}>
                      <td>{reportLabelFor(x.id, rl)}</td>
                      <td className="n">{x.days}</td>
                    </tr>
                  ))}
                  {intimacy.libido.map((x) => (
                    <tr key={x.id}>
                      <td>{libidos(rl).find((l) => l.id === x.id)?.reportLabel}</td>
                      <td className="n">{x.days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {r.moodFrequency.length > 0 && (
          <>
            <h2>{o.moods}</h2>
            <table>
              <tbody>
                {r.moodFrequency.map((x) => (
                  <tr key={x.mood}>
                    <td>{labelFor(x.mood, rl)}</td>
                    <td className="n">{x.days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {showNotes && r.notes.length > 0 && (
          <>
            <h2>{o.notes}</h2>
            <table>
              <tbody>
                {r.notes.map((n) => (
                  <tr key={n.date}>
                    <td style={{ whiteSpace: "nowrap", verticalAlign: "top" }}>{full(n.date)}</td>
                    <td style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{n.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <p className="foot">
          {o.foot}
        </p>
      </article>
    </div>,
    document.body,
  );
}
