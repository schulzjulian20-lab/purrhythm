"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { moods as moods_ } from "@/lib/catalog";
import { addDays, PILL_AFTER_DAYS } from "@/lib/cycle-engine";
import { useApp } from "@/lib/store";
import { pillCheckOpen } from "@/lib/pill";
import { gamesShown, isOn, sectionShown } from "@/lib/view-prefs";
import { FertileNotice, LateNotice } from "./late-notice";
import { medicalOf } from "@/lib/content";
import { PeriodQuestions, RunningPeriod } from "./period-questions";
import { CatMedallion, catPhaseFor, preloadCats, type CatHandle } from "./cat";
import { CycleRing, cycleRingShape, dateOfCycleDay, pillRingShape, ringGeometry } from "./cycle-ring";
import { fmtLong, fmtWdShort, greeting, withName } from "./format";
import { Icon } from "./icons";
import { askedToday, PartnerAsk } from "./partner-ask";
import { MoodButton } from "./log-sheet";
import { LoveNoteEnvelope } from "./love-note";
import { dockClearance, reveal } from "./reveal";
import { cycleDayStatus, pillDayStatus, statusFor } from "./status";
import { PARTNER_ENABLED } from "@/lib/partner";
import { BACKUP_TIP_DAYS, LEARNING_CYCLES } from "@/lib/tips";
import { useI18n } from "@/lib/i18n/react";
import { ContextTip, type Tips } from "./context-tip";

/** Stimmungen/Symptome, bei denen die Pause-Ecke leise angeboten wird. */
export const DISTRACT_IDS = ["traurig", "gereizt", "kraempfe"];

export function TodayView({
  catRef,
  onOpenSheet,
  onEditPeriod,
  onToast,
  onOpenPause,
  onOpenBackup,
  tips,
}: {
  catRef: RefObject<CatHandle | null>;
  onOpenSheet: (date: string) => void;
  /** `near`: Tag, dessen Monat der Kalender zeigen soll. */
  onEditPeriod: (near?: string) => void;
  onToast: (t: string) => void;
  onOpenPause: () => void;
  onOpenBackup: () => void;
  tips: Tips;
}) {
  const app = useApp();
  const { lang, t } = useI18n();
  const o = t.today;
  const { info, today, now, profile, logFor, shownLogFor, viewPrefs, pillToday, pillDayFor, sincePill } = app;
  const name = profile.display_name;
  const night = app.world === "night";
  // Ohne verlässliche Prognose gibt es keinen Ring: er hätte nur den Startwert zu zeigen
  const noForecast = info && !info.reliable && !pillToday ? info : null;
  const geo = info?.reliable ? ringGeometry(info) : null;
  // Pille aktiv → Blister-Ring (kein Eisprung, kein fruchtbares Fenster), sonst natürlicher Zyklus
  const pillMode = Boolean(pillToday);
  const shape = pillToday ? pillRingShape(pillToday) : info?.reliable ? cycleRingShape(info) : null;
  const [sel, setSel] = useState<number | null>(null);
  const [selMode, setSelMode] = useState(pillMode);
  if (selMode !== pillMode) {
    // Moduswechsel: Auswahl zurück auf heute (State-Anpassung während des Renderns)
    setSelMode(pillMode);
    setSel(null);
  }
  const [ask, setAsk] = useState(false);
  // Kurz nach dem Absetzen ist eine Blutung noch keine Periode: nicht „Tag 1“ versprechen
  const withdrawal = Boolean(sincePill && sincePill.days < PILL_AFTER_DAYS);

  const ringTip = shape !== null && tips.open("ring");
  // Erst beim nächsten Öffnen nach dem Ring-Hinweis: nie zwei Hinweise hintereinander
  const backupTip =
    !app.auth.configured && tips.open("backup") && (shape === null || tips.settled("ring")) && new Set([...app.periodDays, ...app.dailyLogs].map((d) => d.date)).size >= BACKUP_TIP_DAYS;
  const cycles = app.stats.validCycleCount;
  const learning = info !== null && !pillMode && cycles < LEARNING_CYCLES && tips.open("learning");

  const askRef = useRef<HTMLDivElement>(null);

  const cat = isOn(viewPrefs, "showCat");
  useEffect(() => {
    if (cat) preloadCats();
  }, [cat]);

  const todayLog = logFor(today);
  const moods = todayLog?.moods ?? [];
  const shownToday = shownLogFor(today);
  const wantsBreak = gamesShown(viewPrefs) && [...(shownToday?.moods ?? []), ...(shownToday?.symptoms ?? [])].some((id) => DISTRACT_IDS.includes(id));

  // Smart Auto-Scroll: die neu eingeblendete Bescheid-Karte weich ins Sichtfeld holen.
  const seen = useRef(ask);
  useEffect(() => {
    const prev = seen.current;
    seen.current = ask;
    if (ask && !prev) reveal(askRef.current, { bottom: dockClearance() });
  }, [ask]);

  const pet = () => {
    catRef.current?.hop();
    catRef.current?.hearts(3);
  };

  const tapMood = async (id: string) => {
    const on = moods.includes(id);
    await app.saveLog(today, (log) => {
      const others = (log?.moods ?? []).filter((m) => m !== id);
      return { moods: on ? others : [...others, id] };
    });
    if (!on) {
      catRef.current?.hop();
      if (id === "strahlend" || id === "kuschelig") catRef.current?.hearts(2);
      if (PARTNER_ENABLED && id === "traurig" && !askedToday(today)) setAsk(true);
    } else if (id === "traurig") {
      setAsk(false);
    }
  };

  const pillOpen = pillCheckOpen(app.pill, today, now.getHours() * 60 + now.getMinutes(), todayLog?.pill_status);

  // Ring-Auswahl (null = heute)
  const selDay = shape ? Math.min(sel ?? shape.pos, shape.len) : 1;
  const isNow = !shape || selDay === shape.pos;
  const shownDay = isNow && info && !pillMode ? info.cycleDay : selDay;
  const selDate = isNow
    ? today
    : pillToday
      ? addDays(pillToday.currentPackStart, selDay - 1)
      : info
        ? dateOfCycleDay(info, selDay)
        : today;
  const selPill = pillMode ? pillDayFor(selDate) : null;
  const status = selPill
    ? pillDayStatus(selPill)
    : info && geo
      ? isNow
        ? { ...statusFor(info, today, lang), cat: catPhaseFor(info) }
        : cycleDayStatus(geo, selDay, selDate, today, lang)
      : null;
  const selMoods = shownLogFor(selDate)?.moods ?? [];
  const activeMood = selMoods.length > 0 ? selMoods[selMoods.length - 1] : null;
  const backToToday = () => {
    if (isNow) {
      pet();
      return;
    }
    setSel(null);
    catRef.current?.hop();
  };

  return (
    <>
      <header className="hd hd-today rise" style={{ ["--s" as string]: 0 }}>
        <p className="hd-date">
          <Icon name={night ? "moon" : "sun"} />
          <span>{greeting(now, name, lang)}</span>
        </p>
        <h1>{fmtLong(today, lang)}</h1>
      </header>

      {shape && status ? (
        <div className="hero rise" style={{ ["--s" as string]: 1 }}>
          <div className={`ringbox${isNow ? "" : " away"}${cat ? "" : " bare"}`}>
            <CycleRing
              shape={shape}
              sel={selDay}
              onSelect={(d) => {
                setSel(d === shape.pos ? null : d);
                tips.dismiss("ring");
              }}
              onCenterTap={backToToday}
              ariaText={o.ring(shownDay, fmtWdShort(selDate, lang), status.name)}
            />
            {cat && <CatMedallion phase={status.cat} mood={activeMood} ref={catRef} onPet={backToToday} priority />}
            <div className="daynum" aria-live="polite">
              {/* Bei überfälliger Periode ist der echte Zyklustag größer als die Ringlänge: heute zeigt ihn ungekürzt */}
              <b key={shownDay}>{t.common.day(shownDay)}</b>
              <span>{isNow ? (pillMode ? t.common.todayLower : o.ofToday(shape.len)) : fmtWdShort(selDate, lang)}</span>
              {!cat && <PhaseName name={status.name} color={status.color} />}
            </div>
            <button
              type="button"
              className={`today-chip${isNow ? "" : " on"}`}
              onClick={() => setSel(null)}
              tabIndex={isNow ? -1 : 0}
              aria-hidden={isNow}
            >
              <Icon name="undo" />
              {t.common.today}
            </button>
          </div>
          <div className="phase" role="status">
            {cat && <PhaseName name={status.name} color={status.color} />}
            <p className="phase-sub">{status.sub}</p>
          </div>
        </div>
      ) : noForecast ? (
        <div className="hero rise" style={{ ["--s" as string]: 1 }}>
          <div className={`ringbox${cat ? "" : " bare plain"}`}>
            {cat && <CatMedallion phase={catPhaseFor(noForecast)} mood={activeMood} ref={catRef} onPet={pet} priority />}
            <div className="daynum">
              <b>{t.common.day(noForecast.cycleDay)}</b>
              <span>{t.common.todayLower}</span>
              {!cat && <PhaseName {...statusFor(noForecast, today, lang)} />}
            </div>
          </div>
          <div className="phase" role="status">
            {cat && <PhaseName {...statusFor(noForecast, today, lang)} />}
            <p className="phase-sub">{statusFor(noForecast, today, lang).sub}</p>
          </div>
        </div>
      ) : (
        <div className="card empty-hero rise" style={{ ["--s" as string]: 1 }}>
          {cat && (
            <div className="relative mx-auto" style={{ width: 132, height: 132 }}>
              <CatMedallion phase={2} ref={catRef} onPet={pet} className="cat-fill" />
            </div>
          )}
          <h2>{sincePill ? medicalOf(lang).afterPill.title : withName(o.emptyTitle, name)}</h2>
          <p>{sincePill ? medicalOf(lang).afterPill.body.text : o.emptyText}</p>
          {withdrawal && <p>{o.withdrawalHint}</p>}
          <div className="flex flex-col gap-2">
            <button type="button" className="btn btn-p" onClick={() => onEditPeriod()}>
              <Icon name="cal" /> {sincePill ? o.addPeriod : o.addLastPeriod}
            </button>
            <button
              type="button"
              className="btn btn-s"
              onClick={async () => {
                await app.setPeriodDay(today, "medium");
                onToast(withdrawal ? o.bleedingLogged : o.startedToast);
              }}
            >
              {withdrawal ? o.logBleeding : o.startedNow}
            </button>
          </div>
        </div>
      )}

      {ringTip && <ContextTip icon="today" text={t.tips.ring} onClose={() => tips.dismiss("ring")} />}

      {pillOpen && (
        <p className="pill-open" role="status">
          <Icon name="bell" />
          {o.pillOpen(app.pill.reminderTime)}
        </p>
      )}
      {pillToday?.loggable && !todayLog?.pill_status && (
        <button
          type="button"
          className="btn btn-p btn-block pill-now"
          onClick={async () => {
            await app.saveLog(today, { pill_status: "taken" });
            onToast(o.pillTaken);
            catRef.current?.hop();
          }}
        >
          <Icon name="check" />
          {o.pillNow}
        </button>
      )}
      <RunningPeriod onToast={onToast} />
      <LateNotice
        onStarted={async () => {
          await app.setPeriodDay(today, "medium");
          onToast(o.startedToast);
        }}
      />
      <FertileNotice />
      <PeriodQuestions onEditPeriod={onEditPeriod} />
      {learning && <LearningCard cycles={cycles} onClose={() => tips.dismiss("learning")} />}

      <div className="rise" style={{ ["--s" as string]: 3 }}>
        <LoveNoteEnvelope
          onThanks={() => {
            onToast(o.heartSent);
            catRef.current?.hop();
            catRef.current?.hearts(3);
          }}
        />
      </div>

      {sectionShown(viewPrefs, "mood") && isOn(viewPrefs, "showTodayMood") && <section className="card quick rise" style={{ ["--s" as string]: 4 }} aria-labelledby="quick-h">
        <div className="sec-h">
          <h2 id="quick-h">{o.howToday}</h2>
          {wantsBreak ? (
            // An schweren Tagen (traurig, gereizt, Krämpfe): dezent zu den Spielen – ohne zusätzliche Karte
            <button type="button" className="brk-pill" onClick={onOpenPause} aria-label={o.breakLabel}>
              <Icon name="sparkle" />
              {o.breakText}
            </button>
          ) : (
            <button type="button" className="link" onClick={() => onOpenSheet(today)}>
              {o.logMore}
              <Icon name="r" />
            </button>
          )}
        </div>
        <div className="mood-row" role="group" aria-label={`${withName(o.howAreYou, name)}?`}>
          {moods_(lang).map((m) => (
            <MoodButton key={m.id} id={m.id} on={moods.includes(m.id)} onClick={() => void tapMood(m.id)} />
          ))}
        </div>
        <PartnerAsk ref={askRef} open={ask} today={today} onClose={() => setAsk(false)} />
      </section>}

      {backupTip && (
        <ContextTip
          icon="note"
          text={t.tips.backup}
          action={{
            label: t.tips.backupGo,
            onClick: () => {
              tips.dismiss("backup");
              onOpenBackup();
            },
          }}
          onClose={() => tips.dismiss("backup")}
        />
      )}
    </>
  );
}

/** Unter dem Ring; ohne Katze steht der Name in der Ringmitte. */
function PhaseName({ name, color }: { name: string; color: string }) {
  return (
    <h2 className="phase-name" style={{ ["--ph" as string]: color }}>
      <span>{name}</span>
    </h2>
  );
}

/** Die ersten Zyklen: warum Schätzungen noch grob sind und wie weit es ist. */
function LearningCard({ cycles, onClose }: { cycles: number; onClose: () => void }) {
  const { t } = useI18n();
  const o = t.tips;
  return (
    <section className="card learn rise" aria-labelledby="learn-h">
      <div>
        <div className="learn-h">
          <h2 id="learn-h">{o.learning}</h2>
          <span className="learn-n" role="img" aria-label={o.learningCount(cycles, LEARNING_CYCLES)}>
            {Array.from({ length: LEARNING_CYCLES }, (_, i) => (
              <i key={i} className={i < cycles ? "on" : undefined} />
            ))}
            <span>
              {cycles}/{LEARNING_CYCLES}
            </span>
          </span>
        </div>
        <p>{o.learningText}</p>
      </div>
      <button type="button" className="ctip-x" aria-label={o.dismiss} onClick={onClose}>
        <Icon name="x" />
      </button>
    </section>
  );
}
