"use client";

import { medicalOf } from "@/lib/content";
import { dictOf, type Lang } from "@/lib/i18n";
import { useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { moods } from "@/lib/catalog";
import { symptomLabel } from "@/lib/own-symptoms";
import { sectionShown } from "@/lib/view-prefs";
import { diffDays, type Cycle } from "@/lib/cycle-engine";
import { cycleDetailSummary } from "@/lib/pill-history";
import { useApp } from "@/lib/store";
import { CountTags, Fold, revealFold } from "./blister-history";
import { fmtDec, fmtShort, fmtShortYear } from "./format";
import { rangeText } from "./history-insights";
import { Icon, MoodIcon } from "./icons";
import { whenSeen } from "./seen";
import { useI18n } from "@/lib/i18n/react";

/** So viele Zyklen zeigt die Karte: immer die neuesten, der älteste fällt mit jedem neuen heraus. */
const MAX_COLS = 9;
/** Oberes Ende der Skala in Tagen: wächst mit dem längsten gültigen Zyklus, darüber wird gekappt. */
const SCALE_MIN = 41;
const SCALE_LIMIT = 92;
/** Typische Zykluslänge (Tage): die helle Zone hinter den Perlen. */
const TYPICAL = { from: 24, to: 38 } as const; // FIGO, siehe MEDICAL.typicalBand

/** Ab hier (Tage zurück) steht das Jahr dabei: sonst sähe derselbe Tag aus zwei Jahren gleich aus. */
const YEAR_AFTER = 330;

interface Col {
  /** Jahr des Beginns, nur wenn er fast ein Jahr oder länger her ist. */
  year: string | null;
  cycle: Cycle;
  /** Länge bzw. beim laufenden Zyklus der heutige Zyklustag. */
  days: number;
  running: boolean;
  odd: "long" | "short" | null;
}

function toCol(cycle: Cycle, today: string): Col {
  const running = cycle.length === null;
  const days = cycle.length ?? diffDays(cycle.start, today) + 1;
  const year = diffDays(cycle.start, today) >= YEAR_AFTER ? cycle.start.slice(0, 4) : null;
  return { year, cycle, days, running, odd: running ? null : days > TYPICAL.to ? "long" : days < TYPICAL.from ? "short" : null };
}

function colLabel(c: Col, lang: Lang): string {
  const t = dictOf(lang).cycleCard;
  const from = (c.year ? fmtShortYear : fmtShort)(c.cycle.start, lang);
  const head = c.running ? t.runningHead(from, c.days) : t.head(from, c.days);
  return `${head}${c.odd ? `, ${t[c.odd]}` : ""}, ${t.bleeding(c.cycle.periodLength)}`;
}

/** Jeder Zyklus ist eine Perlenschnur, eine Perle je Tag, wie im Ring auf „Heute“. Wo sie endet, sieht man die Länge ohne Achse. */
export function CycleCard({ onOpenDay }: { onOpenDay: (iso: string) => void }) {
  const { stats, ownSymptoms, viewPrefs, shownLogs: dailyLogs, today } = useApp();
  const { lang, t: dict } = useI18n();
  const o = dict.cycleCard;
  // Neueste oben, damit der laufende Zyklus zuerst kommt
  const cols = useMemo(() => stats.history.slice(0, MAX_COLS).map((c) => toCol(c, today)), [stats.history, today]);
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const folds = useRef<(HTMLDivElement | null)[]>([]);
  const id = useId();

  const max = Math.min(SCALE_LIMIT, Math.max(SCALE_MIN, ...cols.map((c) => c.days + 2)));
  const at = cols.findIndex((c) => c.cycle.start === sel);
  const cur = at >= 0 ? cols[at] : null;
  const detail = useMemo(() => (cur ? cycleDetailSummary(cur.cycle, dailyLogs) : null), [cur, dailyLogs]);
  const done = cols.filter((c) => !c.running).length;
  const avg = stats.avgCycleLength !== null ? Math.round(stats.avgCycleLength) : null;
  const isOpen = open && cur !== null;

  const tap = (start: string, i: number) => {
    if (isOpen && sel === start) {
      setOpen(false);
      return;
    }
    setSel(start);
    setOpen(true);
    revealFold(folds.current[i]);
  };

  return (
    <section ref={whenSeen} className="card tn tn-lav cyc seen rise" style={{ ["--s" as string]: 2 }} aria-labelledby="cyc-h">
      <div className="sec-h">
        <h2 id="cyc-h">{o.title}</h2>
        <div className="lgd" aria-hidden="true">
          <span>
            <i />
            {o.period}
          </span>
          <span>
            <i className="typ" />
            {o.typical}
          </span>
        </div>
      </div>
      <p className="hint sub">
        {cols.length === 0 ? o.empty : done < 2 ? o.few : `${stats.history.length > MAX_COLS ? `${o.latest(MAX_COLS)} ` : ""}${o.tap}`}
      </p>

      <div className={`cyc-p${isOpen ? " has-sel" : ""}`} style={{ "--max": max, "--a": TYPICAL.from, "--b": TYPICAL.to, ...(avg !== null ? { "--avg": avg } : {}) } as CSSProperties}>
        {avg !== null && (
          <p className="cyc-top">
            <span className="sr-only">{o.average(avg)}</span>
            <span aria-hidden="true">
              <b>
                {o.averageShort} {avg}
              </b>
            </span>
          </p>
        )}
        {cols.length === 0 && (
          <div aria-hidden="true">
            {[28, 27, 29].map((n, i) => (
              <span key={i} className="cyc-r ghost" style={{ "--n": n, "--p": 0 } as CSSProperties}>
                <span className="cyc-t">
                  <i className="d" />
                </span>
              </span>
            ))}
          </div>
        )}
        <ul className="cyc-rows">
          {cols.map((c, i) => {
            const on = isOpen && c.cycle.start === sel;
            const n = Math.min(c.days, max);
            // Laufender Zyklus: blasse Tage bis zum üblichen Ende
            const to = c.running ? Math.min(max, Math.max(avg ?? 28, n)) : n;
            return (
              <li key={c.cycle.start}>
                <button
                  type="button"
                  className={`cyc-r${c.running ? " run" : ""}${c.odd ? " odd" : ""}${on ? " sel" : ""}${avg !== null ? " has-avg" : ""}`}
                  style={{ "--n": n, "--p": Math.min(n, c.cycle.periodLength), "--to": to, "--i": i } as CSSProperties}
                  aria-label={colLabel(c, lang)}
                  aria-expanded={on}
                  aria-controls={`${id}-${i}`}
                  onClick={() => tap(c.cycle.start, i)}
                >
                  <small>
                    {fmtShort(c.cycle.start, lang).replace(/\.$/, "")}
                    {c.year && <span className="cyc-y">{c.year}</span>}
                  </small>
                  <span className="cyc-t">
                    {to > n && <i className="next" />}
                    {n > c.cycle.periodLength && <i className="d" />}
                    <i className="p" />
                    <i className="end" />
                  </span>
                  <span className="cyc-n">
                    <b>{c.running ? dict.common.day(c.days) : c.days}</b>
                    {c.odd && <em>{o[`${c.odd}Tag`]}</em>}
                  </span>
                </button>
                <Fold open={on} id={`${id}-${i}`} ref={(el) => void (folds.current[i] = el)}>
                {cur && detail && c === cur && (
                  <div className="band">
                    <div className="band-b" key={cur.cycle.start}>
                      <div className="band-h">
                        <h3>{detail.end ? rangeText({ from: detail.start, to: detail.end }, lang) : o.since(fmtShort(detail.start, lang))}</h3>
                        {cur.running ? <span className="st-chip s-taken">{o.runningChip}</span> : cur.odd && <span className="st-chip s-late">{o[cur.odd]}</span>}
                      </div>
                      {cur.cycle.outlier && <p className="band-s">{o.outlier}</p>}
                      <ul className="nums">
                        <li className="tn-lav">
                          <small>{cur.running ? o.cycleDay : o.length}</small>
                          <b>{cur.days}</b>
                          <small>{cur.running ? o.today : dict.common.dayWord(cur.days)}</small>
                        </li>
                        <li className="tn-rose">
                          <small>{o.bleedingLabel}</small>
                          <b>{detail.periodLength}</b>
                          <small>{dict.common.dayWord(detail.periodLength)}</small>
                        </li>
                        {detail.avgEnergy !== null && (
                          <li className="tn-honey">
                            <small>{o.avgEnergy}</small>
                            <b>{fmtDec(detail.avgEnergy, lang)}</b>
                            <small>{o.of5}</small>
                          </li>
                        )}
                        {detail.avgPain !== null && (
                          <li className="tn-rose">
                            <small>{o.avgPain}</small>
                            <b>{fmtDec(detail.avgPain, lang)}</b>
                            <small>{o.of5}</small>
                          </li>
                        )}
                      </ul>
                      {detail.loggedDays === 0 ? (
                        <p className="band-s">{o.nothing}</p>
                      ) : (
                        <dl className="facts">
                          {sectionShown(viewPrefs, "symptoms") && <div>
                            <dt>{o.symptoms}</dt>
                            <dd>{detail.topSymptoms.length > 0 ? <CountTags items={detail.topSymptoms.map((t) => ({ ...t, label: symptomLabel(t.id, ownSymptoms, lang) }))} /> : o.noneEntered}</dd>
                          </div>}
                          {sectionShown(viewPrefs, "mood") && <div>
                            <dt>{o.mood}</dt>
                            <dd>
                              {detail.topMoods.length > 0 ? (
                                <span className="cyc-moods">
                                  {detail.topMoods.map((m) => {
                                    const def = moods(lang).find((x) => x.id === m.id);
                                    return (
                                      <span key={m.id} style={{ "--mt": def?.tint ?? "var(--accent)" } as CSSProperties}>
                                        <i>
                                          <MoodIcon id={m.id} />
                                        </i>
                                        {def?.label ?? m.id}
                                      </span>
                                    );
                                  })}
                                </span>
                              ) : (
                                o.noneEntered
                              )}
                            </dd>
                          </div>}
                        </dl>
                      )}
                      <button type="button" className="link" onClick={() => onOpenDay(cur.cycle.start)}>
                        {o.openCalendar}
                        <Icon name="r" />
                      </button>
                    </div>
                  </div>
                )}
                </Fold>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="hint cyc-src">{medicalOf(lang).typicalBand.text}</p>
    </section>
  );
}
