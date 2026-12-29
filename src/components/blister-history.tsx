"use client";

import { useId, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { symptomLabel } from "@/lib/own-symptoms";
import { sectionShown } from "@/lib/view-prefs";
import type { PillStatus } from "@/lib/pill";
import { dictOf, type Lang } from "@/lib/i18n";
import { buildBlisterHistory, buildCurrentBlister, pillAdherenceStats, type BlisterSlot, type BlisterSummary } from "@/lib/pill-history";
import { useApp } from "@/lib/store";
import { fmtDec, fmtShort, fmtWd } from "./format";
import { rangeText } from "./history-insights";
import { Icon } from "./icons";
import { dockClearance, reveal } from "./reveal";
import { symptomStyle } from "./symptom-tone";
import { useI18n } from "@/lib/i18n/react";

/* ── Gemeinsame Bausteine (auch für die Zyklus-Karte) ── */

/** Klappt seinen Inhalt weich auf. Der Inhalt bleibt beim Zuklappen stehen, damit nichts wegspringt. */
export function Fold({ open, id, children, ref }: { open: boolean; id: string; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  return (
    <div className={`fold${open ? " on" : ""}`} id={id} inert={!open} ref={ref}>
      <div className="fold-in">{children}</div>
    </div>
  );
}

/** Holt einen gerade aufklappenden Bereich über das Dock. */
export const revealFold = (el: HTMLElement | null) => reveal(el, { bottom: dockClearance(), top: 64 });


/** Sprechblasen-Zeile mit Häufigkeit („Krämpfe 3×“). */
export function CountTags({ items }: { items: { id: string; label: string; days: number }[] }) {
  const { t: dict } = useI18n();
  const { ownSymptoms } = useApp();
  return (
    <span className="ctags">
      {items.map((t) => (
        <span key={t.id} className="fh-tag tn-sym" style={symptomStyle(t.id, ownSymptoms)}>
          {t.label}
          <small aria-hidden="true">{t.days}×</small>
          <span className="sr-only">{dict.blister.onDays(t.days)}</span>
        </span>
      ))}
    </span>
  );
}


/** Bildsprache der Pille, überall gleich: Sternchen = genommen, Uhr = verspätet, Kreis = vergessen. */
export function PillGlyph({ status, check = false }: { status: PillStatus; check?: boolean }) {
  if (check && status === "taken") {
    // Haken statt Stern (z. B. im Plus-Sheet): klares „erledigt“
    return (
      <svg className="pg pg-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5.4 12.6l4.5 4.5 8.7-9.8" />
      </svg>
    );
  }
  return (
    <svg className={`pg pg-${status}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {status === "taken" && <path d="M12 2.6c.9 5.6 3.8 8.5 9.4 9.4-5.6.9-8.5 3.8-9.4 9.4-.9-5.6-3.8-8.5-9.4-9.4 5.6-.9 8.5-3.8 9.4-9.4z" />}
      {status === "late" && (
        <>
          <circle cx="12" cy="12" r="8.4" />
          <path d="M12 7.3V12l3.1 1.9" />
        </>
      )}
      {status === "missed" && <circle cx="12" cy="12" r="7.6" />}
    </svg>
  );
}

/* ── Kennzahlen ── */

/** Die Pausentage als Perlen, gefüllt bis zur durchschnittlichen Blutungsdauer (4,5 = viereinhalb Perlen). */
function BreakBeads({ days, of }: { days: number; of: number }) {
  return (
    <span className="pb-beads" aria-hidden="true">
      {Array.from({ length: Math.max(of, Math.ceil(days)) }, (_, i) => (
        <i key={i} style={{ "--f": Math.min(1, Math.max(0, days - i)), "--i": i } as CSSProperties} />
      ))}
    </span>
  );
}

export function PillBento() {
  const { pill, pillToday, periodDays, shownLogs: dailyLogs, today } = useApp();
  const a = useMemo(() => pillAdherenceStats(pill, periodDays, dailyLogs, today), [pill, periodDays, dailyLogs, today]);
  const { lang, t } = useI18n();
  const o = t.blister;
  if (!pillToday) return null;
  const bl = a.bleeding;
  return (
    <div className="bento pb pb2 rise" style={{ ["--s" as string]: 1 }}>
      <div className="card sm tn tn-lav">
        <span className="k">{o.adherence}</span>
        {a.onTimeRate !== null && a.unlogged * 4 > a.logged ? (
          <>
            <b className="num2">
              {a.logged}
              <small> {o.ofDays(a.logged + a.unlogged)}</small>
            </b>
            <span className="pb-sub">{o.loggedDays}</span>
          </>
        ) : a.onTimeRate !== null ? (
          <>
            <b className="num2">
              {a.onTimeRate}&#8239;%
              <small>{o.onTime}</small>
            </b>
            <span className="pb-sub">
              <PillGlyph status="taken" />
              {a.streak > 0 ? o.streak(a.streak) : o.streakReset}
            </span>
          </>
        ) : (
          <span className="pb-sub">{o.firstPill}</span>
        )}
      </div>
      <div className="card sm tn tn-rose">
        <span className="k">{bl.kind === "breakthrough" ? o.breakthrough : pillToday.inactive === "tablets" ? o.avgInactiveBleeding : o.avgBreakBleeding}</span>
        {bl.avgDays !== null ? (
          <>
            <b className="num2">
              {fmtDec(bl.avgDays, lang)}
              <small> {t.common.dayWord(bl.avgDays)}</small>
            </b>
            {bl.kind === "breakthrough" ? <span className="pb-sub">{o.perPack}</span> : <BreakBeads days={bl.avgDays} of={pillToday.breakDays} />}
          </>
        ) : (
          <b className="num2 word">{o.open}</b>
        )}
      </div>
    </div>
  );
}

/* ── Aktueller Blister ── */

function slotLabel(s: BlisterSlot, lang: Lang): string {
  const t = dictOf(lang);
  const o = t.blister;
  const parts = [t.common.day(s.packDay), `${fmtWd(s.date, lang)}, ${fmtShort(s.date, lang)}`];
  if (s.isToday) parts.push(t.common.todayLower);
  if (s.tablets) parts.push(t.pill.tabletDay);
  if (s.isBreak && !s.tablets) parts.push(o.breakDay);
  else if (s.pillStatus) parts.push(o.status[s.pillStatus].toLowerCase());
  else if (!s.isFuture) parts.push(s.isToday ? o.stillOpen : o.noEntry);
  return parts.join(", ");
}

/** Aktueller Blister: reine Anzeige; eingetragen wird im `+`-Sheet, das der kleine Knopf für heute öffnet. */
export function BlisterCard({ onOpenTodaySheet }: { onOpenTodaySheet: () => void }) {
  const { pill, pillToday, periodDays, shownLogs: dailyLogs, today } = useApp();
  const slots = useMemo(() => buildCurrentBlister(pill, periodDays, dailyLogs, today), [pill, periodDays, dailyLogs, today]);
  const { lang, t } = useI18n();
  const o = t.blister;
  if (!pillToday || slots.length === 0) return null;
  const todaySlot = slots.find((x) => x.isToday);
  const canLog = pillToday.loggable && !!todaySlot;
  const logged = !!todaySlot?.pillStatus;

  return (
    <section className="card tn tn-lav blc rise" style={{ ["--s" as string]: 2 }} aria-labelledby="bl-h">
      <div className="sec-h">
        <h2 id="bl-h">{o.current}</h2>
        <span className="k">{rangeText({ from: slots[0].date, to: slots[slots.length - 1].date }, lang)}</span>
      </div>

      <div className="bl-foil">
        <div className="bl-wd" aria-hidden="true">
          {slots.slice(0, 7).map((s) => (
            <span key={s.date}>{fmtWd(s.date, lang)}</span>
          ))}
        </div>
        <div className="bl-grid" role="list" aria-label={o.grid(slots.length)}>
          {slots.map((s) => {
            const pause = s.isBreak && !s.tablets;
            const st = pause ? null : s.pillStatus;
            const cls = [
              "bl-slot",
              st ? `s-${st}` : s.isBreak ? "brk" : s.isFuture ? "s-next" : "s-open",
              s.isToday && "now",
              s.isToday && !st && !pause && "todo",
              s.isFuture && "future",
              s.packDay === pillToday.activeDays + 1 && "brk-a",
              s.packDay % 7 === 1 && "row-a",
              s.packDay % 7 === 0 && "row-z",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div key={s.date} role="listitem" className={cls} aria-label={slotLabel(s, lang)} aria-current={s.isToday ? "date" : undefined}>
                <span className="bl-well">
                  <span className="bl-pill" key={st ?? "none"}>
                    {st ? <PillGlyph status={st} /> : s.isToday || (!pause && !s.isFuture) ? s.packDay : null}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <ul className="bl-key" aria-hidden="true">
        {(["taken", "late", "missed"] as const).map((k) => (
          <li key={k} className={`s-${k}`}>
            <PillGlyph status={k} />
            {o.status[k]}
          </li>
        ))}
        {pillToday.breakDays > 0 && <li className="brk">{pillToday.inactive === "tablets" ? t.pill.inactiveShort : o.pause}</li>}
      </ul>

      {canLog && (
        <button type="button" className={`bl-add${logged ? " is-done" : ""}`} onClick={onOpenTodaySheet}>
          <span className="bl-add-ic" key={logged ? "done" : "add"}>{logged ? <PillGlyph status="taken" check /> : <Icon name="plus" />}</span>
          {logged ? o.changeToday : o.logToday}
        </button>
      )}
    </section>
  );
}

/* ── Letzte Blister ── */

const FIRST_ROWS = 4;

function blisterMood(b: BlisterSummary, lang: Lang): { text: string; tone: "" | "good" | "late" | "missed" } {
  const o = dictOf(lang).blister;
  const { taken, late, missed, unlogged } = b.stats;
  if (missed > 0) return { text: o.missedTimes(missed), tone: "missed" };
  if (late > 0) return { text: o.lateTimes(late), tone: "late" };
  if (taken === 0) return { text: b.hasData ? o.noPillEntries : o.noEntries, tone: "" };
  if (unlogged > taken) return { text: o.partly, tone: "" };
  return { text: o.good, tone: "good" };
}

function BlisterRow({ b, open, onToggle }: { b: BlisterSummary; open: boolean; onToggle: (el: HTMLElement | null) => void }) {
  const id = useId();
  const foldRef = useRef<HTMLDivElement>(null);
  const { lang, t } = useI18n();
  const { ownSymptoms, viewPrefs } = useApp();
  const o = t.blister;
  const mood = blisterMood(b, lang);
  const { taken, late, missed, unlogged } = b.stats;
  const intake = [taken > 0 && o.taken(taken), late > 0 && o.late(late), missed > 0 && o.missed(missed), unlogged > 0 && o.unlogged(unlogged)].filter(Boolean);
  return (
    <li className={`blr${open ? " on" : ""}`}>
      <button type="button" className="blr-b" aria-expanded={open} aria-controls={id} onClick={() => onToggle(foldRef.current)}>
        <span className="blr-t">
          <b>{o.from(fmtShort(b.start, lang))}</b>
          {b.isCurrent && <small className="run">{o.running}</small>}
          {!(b.isCurrent && mood.tone === "") && <small className={mood.tone}>{mood.text}</small>}
          <Icon name="r" />
        </span>
        <span className="strip" aria-hidden="true">
          {b.slots.map((s) => (
            <i
              key={s.date}
              className={s.pillStatus && (!s.isBreak || s.tablets) ? `s-${s.pillStatus}` : s.isBreak ? "brk" : s.isFuture ? "s-next" : "s-open"}
            />
          ))}
        </span>
      </button>
      <Fold open={open} id={id} ref={foldRef}>
        <dl className="facts blr-d">
          <div>
            <dt>{o.period}</dt>
            <dd>{rangeText({ from: b.start, to: b.end }, lang)}</dd>
          </div>
          <div>
            <dt>{o.intake}</dt>
            <dd>{intake.length > 0 ? intake.join(" · ") : o.nothingYet}</dd>
          </div>
          {sectionShown(viewPrefs, "symptoms") && <div>
            <dt>{o.symptoms}</dt>
            <dd>{b.topSymptoms.length > 0 ? <CountTags items={b.topSymptoms.map((x) => ({ ...x, label: symptomLabel(x.id, ownSymptoms, lang) }))} /> : o.noneEntered}</dd>
          </div>}
        </dl>
      </Fold>
    </li>
  );
}

export function BlisterList() {
  const { pill, periodDays, shownLogs: dailyLogs, today } = useApp();
  const list = useMemo(() => buildBlisterHistory(pill, periodDays, dailyLogs, today, 8), [pill, periodDays, dailyLogs, today]);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const { t } = useI18n();
  const o = t.blister;
  const shown = all ? list : list.slice(0, FIRST_ROWS);
  return (
    <section className="card tn tn-lav blh rise" style={{ ["--s" as string]: 3 }} aria-labelledby="blh-h">
      <div className="sec-h">
        <h2 id="blh-h">{o.latest}</h2>
      </div>
      {list.length === 0 ? (
        <p className="hint">{o.empty}</p>
      ) : (
        <ul className="blr-l">
          {shown.map((b) => (
            <BlisterRow
              key={b.start}
              b={b}
              open={openRow === b.start}
              onToggle={(el) => {
                const next = openRow === b.start ? null : b.start;
                setOpenRow(next);
                if (next) revealFold(el);
              }}
            />
          ))}
        </ul>
      )}
      {list.length > FIRST_ROWS && !all && (
        <button type="button" className="find-more" onClick={() => setAll(true)}>
          {o.showAll(list.length)}
        </button>
      )}
    </section>
  );
}
