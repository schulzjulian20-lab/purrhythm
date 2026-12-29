"use client";

import { MIN_VALID_CYCLE, MAX_VALID_CYCLE, addDays, diffDays, groupPeriods } from "@/lib/cycle-engine";
import { useEffect, useMemo, useState } from "react";
import { useBackLayer } from "./back-layer";
import { MAX_PERIOD, MIN_PERIOD } from "@/lib/last-period";
import { startDraft, tapDay, type PeriodDraft } from "@/lib/period-draft";
import { DEFAULT_PILL_PREFS, newPillPrefs, type PillInactive, type PillRegimen } from "@/lib/pill";
import { REMINDERS_AVAILABLE } from "@/lib/features";
import { usePush } from "@/lib/push-client";
import { boolOr, clearDraft, intOr, isoList, isoOr, oneOf, readDraft, writeDraft } from "@/lib/session-draft";
import { useApp } from "@/lib/store";
import { CatMedallion, type CatPhase } from "./cat";
import { fmtLong, fmtMonth, fmtShort, monthGrid, parseISO, shiftMonth, weekdayNames, ymOf } from "./format";
import { Icon } from "./icons";
import { Row, Segmented, Stepper, Toggle } from "./ui";
import { currentPlatform } from "@/lib/platform";
import { InstallSteps } from "./install-steps";
import { LangSwitch } from "./lang-switch";
import { useI18n } from "@/lib/i18n/react";
import { weekStartOf } from "@/lib/view-prefs";

const PILL_ORDER: PillRegimen[] = ["21+7", "24+4", "28"];

const IMPRINT_URL = process.env.NEXT_PUBLIC_IMPRINT_URL;

type StepId = "pill-ask" | "pill-setup" | "rhythm" | "periods" | "done";

const STEP_CAT: Record<StepId, CatPhase> = {
  "pill-ask": 2,
  "pill-setup": 2,
  rhythm: 2,
  periods: 1,
  done: 3,
};

/** Großer, daumenfreundlicher Monatskalender ohne nativen Datepicker. */
function PickCalendar({
  min,
  max,
  initial,
  isPicked,
  isTail,
  today,
  onPick,
  label,
}: {
  min: string;
  max: string;
  initial: string;
  isPicked: (d: string) => boolean;
  isTail?: (d: string) => boolean;
  today: string;
  onPick: (d: string) => void;
  label: string;
}) {
  const { lang, t } = useI18n();
  const weekStart = weekStartOf(useApp().viewPrefs);
  const [ym, setYm] = useState(() => ymOf(initial));
  const { lead, days } = monthGrid(ym.y, ym.m, weekStart);
  const cur = ym.y * 12 + ym.m;
  const lo = ymOf(min);
  const hi = ymOf(max);
  return (
    <div className="ob-cal">
      <div className="mnav ob-mnav">
        <h2 aria-live="polite">{fmtMonth(ym.y, ym.m, lang)}</h2>
        <div className="nb">
          <button
            type="button"
            className="ibtn"
            aria-label={t.common.prevMonth}
            disabled={cur <= lo.y * 12 + lo.m}
            onClick={() => setYm((c) => shiftMonth(c.y, c.m, -1))}
          >
            <Icon name="l" />
          </button>
          <button
            type="button"
            className="ibtn"
            aria-label={t.common.nextMonth}
            disabled={cur >= hi.y * 12 + hi.m}
            onClick={() => setYm((c) => shiftMonth(c.y, c.m, 1))}
          >
            <Icon name="r" />
          </button>
        </div>
      </div>
      <div className="card big-cal">
        <div className="cal-wd" aria-hidden="true">
          {weekdayNames(lang, weekStart).map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="cal-g" role="group" aria-label={label} style={{ ["--rows" as string]: Math.ceil((lead + days.length) / 7) }}>
          {Array.from({ length: lead }, (_, i) => (
            <span key={`o${i}`} className="cd out" />
          ))}
          {days.map((d) => {
            const dis = d < min || d > max;
            const picked = isPicked(d);
            const cls = ["cd", d === today && "is-today", dis && "is-off", picked && "picked-day", !picked && isTail?.(d) && "picked-tail"].filter(Boolean).join(" ");
            return (
              <button key={d} type="button" className={cls} disabled={dis} aria-pressed={picked} aria-label={fmtLong(d, lang)} onClick={() => onPick(d)}>
                <b>{parseISO(d).getUTCDate()}</b>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Verdeckt der feste Knopf nur die letzte Kalenderzeile, rückt die Seite das kleine Stück nach. Auf kleinen Handys bleibt sie oben, dort wird ohnehin gescrollt. */
function clearOfFoot(el: HTMLElement | null) {
  const foot = document.querySelector(".ob-foot");
  if (!el || !foot) return;
  const hidden = el.getBoundingClientRect().bottom - (window.innerHeight - foot.getBoundingClientRect().height);
  if (hidden > 0 && hidden <= 140) window.scrollBy({ top: hidden });
}

export function Onboarding() {
  const app = useApp();
  const { today, profile } = app;
  const push = usePush();
  const { lang, t } = useI18n();
  const o = t.onboarding;

  // Nach dem Neuladen geht es am selben Schritt weiter
  const [kept] = useState(() => readDraft("start", today) ?? {});

  // Schritt-Ablauf passt sich direkt an die Pillen-Antwort an
  const [takesPill, setTakesPill] = useState<boolean | null>(() => boolOr(kept.takesPill, null));
  const [stepIdx, setStepIdx] = useState(() => (typeof kept.takesPill === "boolean" ? intOr(kept.stepIdx, 0, 3, 0) : 0));

  // Pillen-Setup
  const [regimen, setRegimen] = useState<PillRegimen>(() => oneOf(kept.regimen, PILL_ORDER, DEFAULT_PILL_PREFS.regimen));
  const [packStart, setPackStart] = useState<string>(() => isoOr(kept.packStart, today));
  const [inactive, setInactive] = useState<PillInactive>(() => oneOf(kept.inactive, ["pause", "tablets"], "pause"));
  const [pillReminderOn, setPillReminderOn] = useState(() => boolOr(kept.pillReminderOn, true));
  const [pillReminderTime, setPillReminderTime] = useState(() => (typeof kept.pillReminderTime === "string" && /^\d{2}:\d{2}$/.test(kept.pillReminderTime) ? kept.pillReminderTime : DEFAULT_PILL_PREFS.reminderTime));

  // Natürlicher Zyklus
  const usual = profile.avg_period_length || 5;
  const [cycleLen, setCycleLen] = useState(() => intOr(kept.cycleLen, MIN_VALID_CYCLE, MAX_VALID_CYCLE, profile.avg_cycle_length || 28));
  const [periodLen, setPeriodLen] = useState(() => intOr(kept.periodLen, MIN_PERIOD, MAX_PERIOD, usual));
  /** Alle gewählten Periodentage (letzte + frühere), bearbeitet mit derselben Logik wie im Kalender. */
  const [periodDraft, setPeriodDraft] = useState<PeriodDraft>(() => startDraft(isoList(kept.periodDays).filter((d) => d <= today)));
  const pickedDays = useMemo(() => [...periodDraft.days].sort(), [periodDraft]);
  const periods = groupPeriods(pickedDays.map((date) => ({ date, flow_intensity: "medium" as const })));
  const [finishing, setFinishing] = useState(false);
  const [displayName, setDisplayName] = useState(() => (typeof kept.displayName === "string" ? kept.displayName : profile.display_name || ""));
  const name = profile.display_name;
  useEffect(() => {
    if (finishing) return;
    writeDraft("start", today, { takesPill, stepIdx, regimen, packStart, inactive, pillReminderOn, pillReminderTime, cycleLen, periodLen, periodDays: pickedDays, displayName });
  }, [finishing, today, takesPill, stepIdx, regimen, packStart, inactive, pillReminderOn, pillReminderTime, cycleLen, periodLen, pickedDays, displayName]);

  const flow: StepId[] = takesPill === true ? ["pill-ask", "pill-setup", "done"] : ["pill-ask", "rhythm", "periods", "done"];
  const step: StepId = flow[Math.min(stepIdx, flow.length - 1)];

  const next = () => setStepIdx((i) => Math.min(i + 1, flow.length - 1));
  const back = () => setStepIdx((i) => Math.max(i - 1, 0));
  useBackLayer(stepIdx > 0, back);

  const choosePill = (yes: boolean) => {
    setTakesPill(yes);
    setStepIdx(1);
  };

  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    if (push.state === "subscribed" && !profile.reminder_prefs.enabled) {
      await app.updateProfile((p) => ({ reminder_prefs: { ...p.reminder_prefs, enabled: true } }));
    }
    await app.completeOnboarding({
      displayName,
      lastPeriodStart: takesPill ? null : (periods[periods.length - 1]?.start ?? null),
      lastPeriodDays: takesPill || pickedDays.length === 0 ? undefined : pickedDays,
      cycleLength: cycleLen,
      periodLength: periodLen,
      pastPeriodStarts: [],
      pillPrefs: takesPill
        ? newPillPrefs({ regimen, packStart, inactive, reminderEnabled: pillReminderOn, reminderTime: pillReminderTime }, today)
        : { ...DEFAULT_PILL_PREFS, enabled: false },
    });
    clearDraft("start");
  };

  const head = {
    "pill-ask": { title: "", lead: "" },
    "pill-setup": { title: o.blisterTitle, lead: o.blisterLead },
    rhythm: { title: o.rhythmTitle, lead: o.rhythmLead },
    periods: { title: o.periodsTitle, lead: o.periodsLead },
    done: { title: o.doneTitle(displayName), lead: !REMINDERS_AVAILABLE ? o.doneLeadLocal : takesPill ? o.doneLeadPill : o.doneLeadCycle },
  }[step];

  return (
    <main className="ob">
      <div className="ob-top">
        {stepIdx > 0 ? (
          <button type="button" className="ibtn" aria-label={t.common.back} onClick={back}>
            <Icon name="l" />
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
        <div className="ob-prog" aria-label={o.progress(stepIdx + 1, flow.length)}>
          {flow.map((id, i) => (
            <i key={id} className={i <= stepIdx ? "on" : ""} />
          ))}
        </div>
      </div>

      <div className="ob-step" key={step}>
        {step === "pill-ask" ? (
          <header className="ob-hero">
            <div className="ob-lang">
              <LangSwitch />
            </div>
            <div className="ob-cat">
              <CatMedallion phase={STEP_CAT[step]} className="cat-fill" interactive={false} />
            </div>
            <h1>{o.hello(name)}</h1>
            <p className="lead">{o.askPill}</p>
          </header>
        ) : (
          <header className="ob-head">
            <div className="ob-cat mini">
              <CatMedallion phase={STEP_CAT[step]} className="cat-fill" interactive={false} />
            </div>
            <div>
              <h1>{head.title}</h1>
              <p className="lead">{head.lead}</p>
            </div>
          </header>
        )}

        <div className="ob-body">
          {step === "pill-ask" && (
            <div className="grid gap-3">
              <button
                type="button"
                className="card ob-choice"
                aria-pressed={takesPill === true}
                onClick={() => choosePill(true)}
              >
                <span className="ob-choice-ic">
                  <Icon name="pill" />
                </span>
                <span className="ob-choice-t">
                  <b>{o.yesTitle}</b>
                  <small>
                    {REMINDERS_AVAILABLE ? o.yesSub : o.yesSubLocal}
                  </small>
                </span>
                <Icon name="r" />
              </button>

              <button
                type="button"
                className="card ob-choice"
                aria-pressed={takesPill === false}
                onClick={() => choosePill(false)}
              >
                <span className="ob-choice-ic">
                  <Icon name="moon" />
                </span>
                <span className="ob-choice-t">
                  <b>{o.noTitle}</b>
                  <small>
                    {o.noSub}
                  </small>
                </span>
                <Icon name="r" />
              </button>

              <p className="ob-or">{o.demoOr}</p>

              <button type="button" className="card ob-choice ob-demo" onClick={() => app.setDemoMode("cycle")}>
                <span className="ob-choice-ic">
                  <Icon name="play" />
                </span>
                <span className="ob-choice-t">
                  <b>{o.demoTitle}</b>
                  <small>{o.demoSub}</small>
                </span>
              </button>

              {IMPRINT_URL && (
                <p className="demo-foot">
                  <a href={IMPRINT_URL} target="_blank" rel="noreferrer">
                    {t.app.imprint}
                  </a>
                </p>
              )}
            </div>
          )}

          {step === "pill-setup" && (
            <div className="grid gap-3">
              <div className="card ob-scheme">
                <Segmented
                  label={o.schemeLabel}
                  value={regimen}
                  options={PILL_ORDER.map((id) => ({ value: id, label: t.pill.regimens[id].label }))}
                  onChange={setRegimen}
                />
                <p className="hint">
                  {t.pill.regimens[regimen].sub}
                </p>
                {regimen !== "28" && (
                  <Segmented<PillInactive>
                    label={t.pill.inactive}
                    value={inactive}
                    onChange={setInactive}
                    options={[
                      { value: "pause", label: t.pill.pause },
                      { value: "tablets", label: t.pill.tablets },
                    ]}
                  />
                )}
              </div>

              <PickCalendar
                today={today}
                label={o.packStartLabel}
                min={addDays(today, -35)}
                max={today}
                initial={packStart}
                isPicked={(d) => d === packStart}
                onPick={setPackStart}
              />
              <p className="picked" ref={clearOfFoot} aria-live="polite">
                {packStart === today
                  ? o.startedToday
                  : o.startedOn(fmtShort(packStart, lang), (diffDays(packStart, today) % 28) + 1)}
              </p>

              {REMINDERS_AVAILABLE && <div className="card" style={{ padding: "6px 16px" }}>
                <Row title={o.reminderRow} sub={o.reminderRowSub}>
                  <Toggle checked={pillReminderOn} label={o.reminderRow} onChange={setPillReminderOn} />
                </Row>
                {pillReminderOn && (
                  <Row title={t.common.time}>
                    <input
                      type="time"
                      className="time-in"
                      aria-label={o.reminderTime}
                      value={pillReminderTime}
                      onChange={(e) => setPillReminderTime(e.target.value || "21:00")}
                    />
                  </Row>
                )}
              </div>}
            </div>
          )}

          {step === "rhythm" && (
            <div className="grid gap-3">
              <div className="card ob-num">
                <p className="lbl">
                  {o.cycleLength}
                </p>
                <div className="flex justify-center">
                  <Stepper big value={cycleLen} min={MIN_VALID_CYCLE} max={MAX_VALID_CYCLE} unit={t.common.dayUnit} label={o.cycleLength} onChange={setCycleLen} />
                </div>
                <p className="hint">{o.cycleLengthHint}</p>
              </div>
              <div className="card ob-num">
                <p className="lbl">
                  {o.periodLength}
                </p>
                <div className="flex justify-center">
                  <Stepper big value={periodLen} min={MIN_PERIOD} max={MAX_PERIOD} unit={t.common.dayUnit} label={o.periodLength} onChange={setPeriodLen} />
                </div>
              </div>
            </div>
          )}

          {step === "periods" && (
            <>
              <PickCalendar
                today={today}
                label={o.periodsLabel}
                min={addDays(today, -190)}
                max={today}
                initial={today}
                isPicked={(d) => periodDraft.days.has(d)}
                onPick={(d) => setPeriodDraft((cur) => tapDay(cur, d, { today, length: periodLen }))}
              />
              <div className="chips ob-past" aria-live="polite">
                {periods.length === 0 ? (
                  <span className="hint">{o.periodsEmpty}</span>
                ) : (
                  [...periods].reverse().map((p) => {
                    const span = p.start === p.end ? fmtShort(p.start, lang) : t.calendar.span(fmtShort(p.start, lang), fmtShort(p.end, lang));
                    return (
                      <span key={p.start} className="tag">
                        {p.end === today ? o.periodOngoing(span) : span}
                      </span>
                    );
                  })
                )}
              </div>
            </>
          )}

          {step === "done" && (
            <div className="grid gap-3">
              <div className="card ob-name">
                <label htmlFor="ob-name-in">
                  <b>{o.nameTitle}</b>
                  <span>{o.nameOptional}</span>
                </label>
                <input
                  id="ob-name-in"
                  className="field"
                  value={displayName}
                  placeholder={o.namePlaceholder}
                  maxLength={40}
                  autoComplete="given-name"
                  enterKeyHint="done"
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              {/* iPhone ohne Konto: Das stand schon vor der ersten Eingabe da. Jetzt gewechselt, blieben die Einträge in Safari. */}
              {!push.standalone && (app.auth.configured || currentPlatform() !== "ios") && (
                <div className="card ob-card">
                  <h2>{t.gates.installTitle}</h2>
                  <InstallSteps />
                </div>
              )}
              {!app.auth.configured && (
                <p className="ob-bk">
                  <Icon name="note" />
                  <span>{o.backupHint}</span>
                </p>
              )}
              {REMINDERS_AVAILABLE && <div className="card ob-card">
                <h2>{o.reminders}</h2>
                <p className="hint" style={{ marginTop: 4 }}>
                  {takesPill ? o.remindersPill : o.remindersCycle}
                </p>
                {push.state === "subscribed" ? (
                  <p className="notice">{o.pushOn}</p>
                ) : push.state === "needs-install" ? (
                  <p className="notice">
                    {o.pushNeedsInstall}
                  </p>
                ) : push.state === "denied" ? (
                  <p className="notice warn">
                    {currentPlatform() === "ios" ? o.pushDeniedIos : o.pushDenied}
                  </p>
                ) : push.state === "unsupported" ? (
                  <p className="notice">{o.pushUnsupported}</p>
                ) : (
                  <button type="button" className="btn btn-s w-full" style={{ marginTop: 12 }} disabled={push.busy} onClick={() => void push.enable()}>
                    <Icon name="bell" /> {push.busy ? t.common.wait : o.allowPush}
                  </button>
                )}
                {push.error && <p className="err">{push.error}</p>}
              </div>}
            </div>
          )}
        </div>
      </div>

      <div className="ob-foot">
        {step === "pill-setup" && (
          <button type="button" className="btn btn-p btn-block" disabled={!packStart} onClick={next}>
            {o.next}
          </button>
        )}
        {step === "rhythm" && (
          <div className="ob-two">
            <button
              type="button"
              className="btn btn-s"
              onClick={() => {
                setCycleLen(28);
                setPeriodLen(5);
                next();
              }}
            >
              {o.lastUnknown}
            </button>
            <button type="button" className="btn btn-p" onClick={next}>
              {o.next}
            </button>
          </div>
        )}
        {step === "periods" && (
          <div className="ob-two">
            {pickedDays.length === 0 && (
              <button type="button" className="btn btn-s" onClick={next}>
                {o.lastUnknown}
              </button>
            )}
            <button type="button" className="btn btn-p" disabled={pickedDays.length === 0} onClick={next}>
              {o.next}
            </button>
          </div>
        )}
        {step === "done" && (
          <button type="button" className="btn btn-p btn-block" disabled={finishing} onClick={finish}>
            {finishing ? t.common.wait : o.go}
          </button>
        )}
      </div>
    </main>
  );
}
