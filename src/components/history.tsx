"use client";

import { DotsCat } from "./cat";
import { medicalOf } from "@/lib/content";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { addDays } from "@/lib/cycle-engine";
import { clampCustom, previousRange, rangeFor, type RangePreset } from "@/lib/insights";
import type { LevelKind } from "@/lib/levels";
import { useApp } from "@/lib/store";
import { itemShown, isOn, sectionShown } from "@/lib/view-prefs";
import { BlisterCard, BlisterList, Fold, PillBento, revealFold } from "./blister-history";
import { CycleCard } from "./cycle-history";
import { DayFinder, IntimacyQuiet, IntimacySection, type RangeUi } from "./history-insights";
import { Icon } from "./icons";
import { LevelArcs } from "./level-arcs";
import { MoodCard } from "./mood-card";
import { useI18n } from "@/lib/i18n/react";


const HIDE_KEY = "cycle-hide-intimacy";

type Sub = "rhythm" | "body" | "intimacy";

/** Dreier-Umschalter des Verlaufs: gleitender Indikator, Pfeiltasten wie bei nativen Tabs. */
function SubTabs({ subs, value, onChange, labels }: { subs: Sub[]; value: Sub; onChange: (s: Sub) => void; labels: Record<Sub, string> }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const at = subs.indexOf(value);
  const n = subs.length;
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at + n - 1) % n, ArrowRight: (at + 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onChange(subs[to]);
    ref.current?.querySelectorAll("button")[to]?.focus();
  };
  return (
    <div className="vtabs rise" role="tablist" aria-label={t.history.tabs} ref={ref} onKeyDown={onKey} style={{ "--at": at, "--n": n, "--s": 1 } as CSSProperties}>
      <span className="vt-ind" aria-hidden="true" />
      {subs.map((s) => (
        <button key={s} type="button" role="tab" id={`vt-${s}`} aria-controls="vt-panel" aria-selected={value === s} tabIndex={value === s ? 0 : -1} onClick={() => onChange(s)}>
          {labels[s]}
        </button>
      ))}
    </div>
  );
}

/** (i) in der Ecke der Kennzahlen: öffnet die Erklärungen zur Berechnung. */
export function StatsInfoButton({ open, id, label, onToggle }: { open: boolean; id: string; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="st-i" aria-expanded={open} aria-controls={id} aria-label={label} onClick={onToggle}>
      <Icon name="info" />
    </button>
  );
}

export function StatsNotes({ open, id, notes, ref }: { open: boolean; id: string; notes: string[]; ref?: Ref<HTMLDivElement> }) {
  return (
    <Fold open={open} id={id} ref={ref}>
      <div className="card st-notes">
        {notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </div>
    </Fold>
  );
}

const LEVELS: LevelKind[] = ["energy", "pain"];

type Picked = { preset: RangePreset; from: string; to: string };
/** Zuletzt gewählte Zeiträume, bis die App neu geladen wird: Ein Abstecher zu „Heute“ setzt sie nicht zurück. */
const lastPicked = new Map<string, Picked>();

/** Auswahl eines Zeitraums samt Vergleichszeitraum, eine je Karte. */
function useRange(card: string, today: string, firstDate: string | null): RangeUi {
  const [picked, setPicked] = useState<Picked>(() => lastPicked.get(card) ?? { preset: "3m", from: addDays(today, -89), to: today });
  const { preset, from, to } = picked;
  const change = (patch: Partial<Picked>) => {
    const next = { ...picked, ...patch };
    lastPicked.set(card, next);
    setPicked(next);
  };
  const onPreset = (v: RangePreset) => change({ preset: v });
  const onFrom = (v: string) => change({ from: v });
  const onTo = (v: string) => change({ to: v });
  const custom = clampCustom(from, to, today);
  const range = rangeFor(preset, today, custom);
  const prev = previousRange(range);
  return { preset, onPreset, today, from, to, onFrom, onTo, customOk: preset !== "custom" || custom !== null, range, prev, prevOk: firstDate !== null && firstDate <= prev.from };
}

export function HistoryView({
  onOpenReport,
  onOpenKnowledge,
  onOpenDay,
  onOpenSheet,
}: {
  onOpenReport: () => void;
  onOpenKnowledge: () => void;
  onOpenDay: (iso: string) => void;
  onOpenSheet: (iso: string) => void;
}) {
  const { stats, profile, shownLogs: dailyLogs, viewPrefs, periodDays, today, info, pillToday, pillSpans } = useApp();
  const { lang, t } = useI18n();
  const h = t.history;
  const regularity = medicalOf(lang).regularity;

  const subs: Sub[] = sectionShown(viewPrefs, "sex") ? ["rhythm", "body", "intimacy"] : ["rhythm", "body"];
  const [picked, setSub] = useState<Sub>("rhythm");
  const sub = subs.includes(picked) ? picked : "rhythm";
  /** Richtung des letzten Wechsels; der Inhalt gleitet mit dem Indikator mit. */
  const [dir, setDir] = useState<"l" | "r" | null>(null);
  const goSub = (s: Sub) => {
    if (s === sub) return;
    setDir(subs.indexOf(s) > subs.indexOf(sub) ? "l" : "r");
    setSub(s);
  };

  // Vergleich nur, wenn die Aufzeichnung schon vor dem Vergleichszeitraum begann
  const firstDate = [...dailyLogs.map((l) => l.date), ...periodDays.map((d) => d.date)].reduce<string | null>((m, d) => (m === null || d < m ? d : m), null);
  // Jede Karte hat ihren eigenen Zeitraum
  const rng = useRange("days", today, firstDate);
  const levelRng = useRange("levels", today, firstDate);
  const moodRng = useRange("moods", today, firstDate);
  const sexRng = useRange("sex", today, firstDate);

  // Nur auf diesem Gerät: Verlauf wird erst nach dem Laden der lokalen Daten gezeigt, daher kein Hydration-Konflikt
  const [hideInt, setHideInt] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(HIDE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const setHidden = (v: boolean) => {
    setHideInt(v);
    try {
      if (v) localStorage.setItem(HIDE_KEY, "1");
      else localStorage.removeItem(HIDE_KEY);
    } catch {}
  };
  const hasIntimacyData = dailyLogs.some((l) => (l.sex_activities?.length ?? 0) > 0 || l.libido);

  const avgCycle = stats.avgCycleLength ?? null;
  const avgPeriod = stats.avgPeriodLength ?? null;
  const sd = stats.cycleStdDev;

  // Wie die Kennzahlen zustande kommen: erst auf Tipp, nicht dauerhaft
  const [infoOpen, setInfoOpen] = useState(false);
  const infoId = useId();
  const infoRef = useRef<HTMLDivElement>(null);
  const notes: string[] = [];
  if (stats.validCycleCount > 0) notes.push(h.basis);
  if (avgCycle !== null && info?.reliable && info.cycleLength !== Math.round(avgCycle)) notes.push(h.forecastBasis(info.cycleLength));
  if (stats.excludedCycles > 0) notes.push(h.excluded(stats.excludedCycles));
  const toggleInfo = () => {
    if (!infoOpen) revealFold(infoRef.current);
    setInfoOpen(!infoOpen);
  };

  const vp = `vp${dir ? ` to-${dir}` : ""}`;

  return (
    <>
      <header className="hd hd-v rise" style={{ ["--s" as string]: 0 }}>
        <p className="eyebrow">{h.eyebrow}</p>
        <h1>{h.title}</h1>
      </header>

      <SubTabs subs={subs} value={sub} onChange={goSub} labels={{ rhythm: pillToday ? h.blister : h.cycles, body: h.body, intimacy: h.intimacy }} />

      <div role="tabpanel" id="vt-panel" aria-labelledby={`vt-${sub}`}>
        {sub === "rhythm" && (
          <div className={vp} key="rhythm">
            {pillToday ? (
              <>
                <PillBento />
                <BlisterCard onOpenTodaySheet={() => onOpenSheet(today)} />
                <BlisterList />
              </>
            ) : (
              <>
                <div className="bento rise" style={{ ["--s" as string]: 1 }}>
                  <div className="card big tn tn-lav">
                    {isOn(viewPrefs, "showCat") && <DotsCat phase={3} />}
                    <div>
                      <span className="k">{h.avgCycle}</span>
                      <b className="num">
                        {avgCycle !== null ? Math.round(avgCycle) : profile.avg_cycle_length}
                        <small>{h.daysUnit}</small>
                      </b>
                      {avgCycle === null && <span className="k">{h.fromProfile}</span>}
                    </div>
                    <p className="says">
                      <Icon name="moon" style={{ width: 18, height: 18, flex: "none", color: "var(--honey)" }} />
                      <span>
                        {stats.openQuestion && stats.regularity !== "regular" ? regularity.askFirst.text : regularity[stats.regularity].text}
                      </span>
                    </p>
                  </div>
                  <div className="card sm tn tn-rose">
                    <span className="k">{h.avgPeriod}</span>
                    <b className="num2">
                      {avgPeriod !== null ? Math.round(avgPeriod) : profile.avg_period_length}
                      <small>{t.common.dayWord(avgPeriod !== null ? Math.round(avgPeriod) : profile.avg_period_length)}</small>
                    </b>
                    {avgPeriod === null && <span className="k">{h.fromProfile}</span>}
                    {notes.length > 0 && <StatsInfoButton open={infoOpen} id={infoId} label={h.statsInfo} onToggle={toggleInfo} />}
                  </div>
                  <div className="card sm tn tn-sage">
                    <span className="k">{sd !== null ? h.range : h.regularityTitle}</span>
                    {sd !== null ? (
                      <b className="num2">
                        {stats.shortestCycle}–{stats.longestCycle}
                        <small>{h.daysUnit}</small>
                      </b>
                    ) : (
                      <b className="num2 word">{h.regularity[stats.regularity]}</b>
                    )}
                  </div>
                </div>
                {notes.length > 0 && <StatsNotes open={infoOpen} id={infoId} notes={notes} ref={infoRef} />}
                <CycleCard onOpenDay={onOpenDay} />
                {pillSpans.length > 0 && <BlisterList />}
              </>
            )}

            <div className="duo rise" style={{ ["--s" as string]: 4 }}>
              <button type="button" className="card tn tn-lav" onClick={onOpenKnowledge}>
                <span className="duo-ic">
                  <Icon name="book" />
                </span>
                <span>
                  <b>{h.knowledge}</b>
                  <small>{h.qa}</small>
                </span>
              </button>
              <button type="button" className="card tn tn-sage" onClick={onOpenReport}>
                <span className="duo-ic">
                  <Icon name="doc" />
                </span>
                <span>
                  <b>{h.report}</b>
                  <small>{h.last12}</small>
                </span>
              </button>
            </div>
          </div>
        )}

        {sub === "body" && (
          <div className={vp} key="body">
            <DayFinder rng={rng} />

            {sectionShown(viewPrefs, "levels") && <LevelArcs logs={dailyLogs} rng={levelRng} kinds={LEVELS.filter((k) => itemShown(viewPrefs, k))} />}

            {dailyLogs.some((l) => l.moods.length > 0) && <MoodCard logs={dailyLogs} rng={moodRng} />}
          </div>
        )}

        {sub === "intimacy" && (
          <div className={vp} key="intimacy">
            {!hasIntimacyData ? (
              <IntimacyQuiet title={h.quietTitle} text={h.quietText} />
            ) : hideInt ? (
              <IntimacyQuiet title={h.hiddenTitle} text={h.hiddenText} action={h.show} onAction={() => setHidden(false)} />
            ) : (
              <IntimacySection logs={dailyLogs} rng={sexRng} onHide={() => setHidden(true)} />
            )}
          </div>
        )}
      </div>
    </>
  );
}
