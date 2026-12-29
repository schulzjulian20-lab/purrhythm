"use client";

import { ditherRight, ditherStack } from "./dither";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { pillSchemes, usesTablets } from "@/lib/pill";
import { countPerBucket, delta, intimacyStats, isPartnerDay, isProtectedDay, PRESETS, symptomDays, type Bucket, type DateRange, type RangePreset } from "@/lib/insights";
import { dayMap } from "@/lib/day-map";
import { activeSymptom, earliestData, matchesFilter, pillForFinder, summarize, type CalFilter, type DayFacts } from "@/lib/calendar-filter";
import { symptomLabel } from "@/lib/own-symptoms";
import { dictOf, type Lang } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import { sectionShown, weekStartOf, type WeekStart } from "@/lib/view-prefs";
import type { DailyLogRow } from "@/lib/types";
import { daysBetween, fmtMonthShort, fmtShort, fmtShortYear, parseISO, weekdayNames } from "./format";
import { HEART_PATH, SymptomIcon } from "./icons";
import { filterChips } from "./filter-chips";
import { dockClearance, reveal } from "./reveal";
import { whenSeen } from "./seen";
import { symptomDot, symptomStyle } from "./symptom-tone";
import { useI18n } from "@/lib/i18n/react";


/** „1. Dez. – 20. Dez.“, mit Jahreszahlen, sobald der Zeitraum über den Jahreswechsel reicht oder (mit `today`) in einem anderen Jahr liegt. */
export function rangeText(r: DateRange, lang: Lang = "de", today = r.to): string {
  const fmt = r.from.slice(0, 4) === r.to.slice(0, 4) && r.to.slice(0, 4) === today.slice(0, 4) ? fmtShort : fmtShortYear;
  return `${fmt(r.from, lang)} – ${fmt(r.to, lang)}`;
}

/** Im Satz: „in den letzten 30 Tagen“ / „vom 1. Dez. bis 20. Dez.“ */
export function rangePhrase(preset: RangePreset, r: DateRange, lang: Lang = "de", today = r.to): string {
  const t = dictOf(lang).insights;
  if (preset === "30d") return t.phrase30d;
  if (preset === "3m") return t.phrase3m;
  if (preset === "12m") return t.phrase12m;
  const [from, to] = rangeText(r, lang, today).split(" – ");
  return t.phraseCustom(from, to);
}

/** „+2 mehr als im Zeitraum davor“ – Wortlaut je nach Richtung; leer ohne Vergleichsdaten. */
export function vsText(d: ReturnType<typeof delta>, lang: Lang = "de"): string {
  if (!d) return "";
  const t = dictOf(lang).insights;
  if (d.dir === "same") return t.sameAsBefore;
  return d.dir === "up" ? t.moreThanBefore(d.n) : t.fewerThanBefore(d.n);
}

/* ── Zeitraum-Chip der Karten ── */

export interface RangeControlProps {
  preset: RangePreset;
  onPreset: (p: RangePreset) => void;
  today: string;
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  customOk: boolean;
}

/** Alles, was die Karten für den gemeinsamen Zeitraum brauchen: Auswahl, Zeitraum, Vergleichszeitraum. */
export interface RangeUi extends RangeControlProps {
  range: DateRange;
  prev: DateRange;
  /** Gibt es für den Vergleichszeitraum überhaupt Daten? */
  prevOk: boolean;
}

const RANGE_OPTS: readonly RangePreset[] = [...PRESETS.map((p) => p.id), "custom"];

/**
 * Kompakter Zeitraum-Chip („3 Monate ▾“) rechts oben im Kartenkopf. Ein Tipp öffnet ein kleines Popover direkt darunter:
 * 30 Tage · 3 Monate · 12 Monate · Eigener (Von–Bis) plus Zeitraum und Vergleich. Schließt per Klick außerhalb und mit Escape.
 */
export function RangePickerChip({ preset, onPreset, today, from, to, onFrom, onTo, customOk, range, prev, prevOk, compare = false }: RangeUi & { /** Zeigt die Karte einen Vergleich mit dem Zeitraum davor? */ compare?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popId = useId();
  const popRef = useRef<HTMLDivElement>(null);
  // Weiter unten auf der Seite läge das Fenster sonst unter der Leiste
  useEffect(() => {
    if (open) reveal(popRef.current, { bottom: dockClearance(), top: 64, follow: 60 });
  }, [open, preset]);
  const { lang, t } = useI18n();
  const o = t.insights;

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => {
      if (!(e.target instanceof Node && wrapRef.current?.contains(e.target))) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const label = preset === "custom" ? (customOk ? rangeText(range, lang, today) : o.custom) : o.presets[preset];

  return (
    <div className="rng-wrap" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className={`rng-chip${open ? " open" : ""}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={popId}
        aria-label={o.rangeChange(label)}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{label}</span>
        <svg className="rng-caret" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />
        </svg>
      </button>
      {open && (
        <div className="rng-pop" ref={popRef} id={popId} role="group" aria-label={o.rangeChoose}>
          <div className="rng-opts">
            {RANGE_OPTS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={preset === id}
                onClick={() => {
                  onPreset(id);
                  if (id !== "custom") setOpen(false);
                }}
              >
                {id === "custom" ? o.custom : o.presets[id]}
              </button>
            ))}
          </div>
          {preset === "custom" && (
            <div className={`rng-in${customOk ? "" : " bad"}`}>
              <label>
                <span>{o.from}</span>
                <input type="date" value={from} max={today} aria-invalid={!customOk} onChange={(e) => onFrom(e.target.value)} />
              </label>
              <label>
                <span>{o.to}</span>
                <input type="date" value={to} max={today} aria-invalid={!customOk} onChange={(e) => onTo(e.target.value)} />
              </label>
            </div>
          )}
          <p className={`rng-cap${customOk ? "" : " bad"}`} role="status">
            {customOk ? (
              <>
                <b>{rangeText(range, lang, today)}</b>
                {preset === "custom" && from < range.from && <span>{o.maxRange}</span>}
                {compare && <span>{prevOk ? o.compare(rangeText(prev, lang, today)) : o.nothingBefore}</span>}
              </>
            ) : (
              from && to ? o.badRange : o.pickBoth
            )}
          </p>
        </div>
      )}
    </div>
  );
}

/* ── Intimität ── */

function bucketLabel(b: Bucket, lang: Lang): string {
  return b.unit === "month"
    ? fmtMonthShort(b.from, lang).slice(0, 3)
    : dictOf(lang).insights.weekColumn(parseISO(b.from).getUTCDate(), parseISO(b.from).getUTCMonth() + 1);
}

/** Säulen pro Woche/Monat, gestapelt nach geschützt (unten) und ungeschützt (oben). */
function Columns({ items, unit }: { items: (Bucket & { count: number; prot: number })[]; unit: string }) {
  const max = Math.max(1, ...items.map((b) => b.count));
  const { lang, t } = useI18n();
  const label = t.insights.columns(unit, items.map((b) => `${bucketLabel(b, lang)} ${b.count}`).join(", "));
  return (
    <div className="int-cols" role="img" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((b, i) => (
        <div key={b.from} className={`int-col${b.count ? "" : " no"}`} style={{ "--i": i } as CSSProperties}>
          <span className="int-colbar">
            <b>{b.count || ""}</b>
            <span className="int-stack" style={{ height: b.count ? `${Math.max(12, (b.count / max) * 76)}%` : 3 }}>
              {b.count > b.prot && <i className="u" ref={ditherStack} style={{ flexGrow: b.count - b.prot }} />}
              {b.prot > 0 && <i className="p" ref={ditherStack} style={{ flexGrow: b.prot }} />}
            </span>
          </span>
          <small>{items.length > 8 && b.unit === "month" ? bucketLabel(b, lang).slice(0, 1) : bucketLabel(b, lang)}</small>
        </div>
      ))}
    </div>
  );
}

const LUST = [
  ["low", "lust_low"],
  ["normal", "lust_normal"],
  ["high", "lust_high"],
] as const;

/** Ruhige Karte statt der Auswertung: noch nichts da oder bewusst ausgeblendet. */
export function IntimacyQuiet({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <section className="card tn tn-rose intq rise" aria-labelledby="int-h">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={HEART_PATH} />
      </svg>
      <h2 id="int-h">{title}</h2>
      <p>{text}</p>
      {action && (
        <button type="button" className="btn btn-s" onClick={onAction}>
          {action}
        </button>
      )}
    </section>
  );
}

/** Auswertung im Tab „Intimität“. */
export function IntimacySection({ logs, rng, onHide }: { logs: readonly DailyLogRow[]; rng: RangeUi; onHide: () => void }) {
  const { range, prev, prevOk } = rng;
  const { lang, t } = useI18n();
  const o = t.insights;
  const s = useMemo(() => intimacyStats(logs, range), [logs, range]);
  const p = useMemo(() => intimacyStats(logs, prev), [logs, prev]);
  const cols = useMemo(() => {
    const prot = countPerBucket(logs, range, isProtectedDay);
    return countPerBucket(logs, range, isPartnerDay).map((b, i) => ({ ...b, prot: prot[i].count }));
  }, [logs, range]);
  const d = prevOk ? delta(s.partnerDays, p.partnerDays) : null;
  const unit = cols[0]?.unit === "month" ? o.month : o.week;
  const lib = s.libido;
  const nothing = s.anyDays === 0 && lib.days === 0;

  const facts = [
    { id: "orgasmus", label: o.orgasm, tone: "honey", n: s.orgasmDays, of: s.anyDays },
    { id: "kondom", label: o.condom, tone: "lav", n: s.condomDays, of: s.partnerDays },
    { id: "solo", label: o.solo, tone: "rose", n: s.soloDays, of: 0 },
  ].filter((f) => f.n > 0);

  return (
    <section ref={whenSeen} className="card tn tn-rose intc seen rise" aria-labelledby="int-h">
      <div className="sec-h">
        <h2 id="int-h">{o.atAGlance}</h2>
        <RangePickerChip {...rng} compare />
      </div>

      {nothing ? (
        <p className="int-none">{o.nothing}</p>
      ) : (
        // „0 Tage mit Sex“ gar nicht erst zeigen, wenn nur Solo/Orgasmus/Lust eingetragen ist
        s.partnerDays > 0 && (
          <div className="kpi">
            <b className="num">{s.partnerDays}</b>
            <p>
              <span>{o.daysWithSex(s.partnerDays)}</span>
              {d && <small className="int-d">{vsText(d, lang)}</small>}
            </p>
          </div>
        )
      )}

      {s.partnerDays > 0 && (
        <div className="int-ratio" role="img" aria-label={o.ratio(s.protectedDays, s.unprotectedDays)}>
          <div className="int-split">
            {s.protectedDays > 0 && <i className="p" ref={ditherRight} style={{ flexGrow: s.protectedDays }} />}
            {s.unprotectedDays > 0 && <i className="u" ref={ditherRight} style={{ flexGrow: s.unprotectedDays }} />}
          </div>
          <div className="int-legend">
            <span className="p">
              <b>{s.protectedDays}</b> {o.protected}
            </span>
            <span className="u">
              <b>{s.unprotectedDays}</b> {o.unprotected}
            </span>
          </div>
        </div>
      )}

      {cols.length > 1 && s.partnerDays > 0 && (
        <div className="int-block">
          <h3>{o.per(unit)}</h3>
          <Columns items={cols} unit={unit} />
        </div>
      )}

      {facts.length > 0 && (
        <ul className="int-facts">
          {facts.map((f) => (
            <li key={f.id} className={`tn-${f.tone}`}>
              <SymptomIcon id={f.id} />
              <span>{f.label}</span>
              <b>{f.n}</b>
              <small>{f.of > 0 ? o.ofDays(f.of) : t.common.dayWord(f.n)}</small>
            </li>
          ))}
        </ul>
      )}

      {lib.days > 0 && (
        <div className="int-block">
          <h3>{o.libidoOn(lib.days)}</h3>
          <div className="int-split lust" aria-hidden="true">
            {LUST.map(([k]) => lib[k] > 0 && <i key={k} ref={ditherRight} className={`lb-${k}`} style={{ flexGrow: lib[k] }} />)}
          </div>
          <ul className="int-lib">
            {LUST.map(([k, icon]) => (
              <li key={k} className={lib[k] ? `lb-${k}` : `lb-${k} no`}>
                <SymptomIcon id={icon} />
                <span>{o.libidoLevels[k]}</span> <b>{lib[k]}</b>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" className="int-hide" onClick={onHide}>
        {o.hide}
      </button>
    </section>
  );
}

/* ── Tage-Finder ── */


/** Farbfamilie eines Filters, passend zu seinem Chip-Marker. */
const FILTER_TONE: Record<CalFilter, string> = {
  period: "rose",
  "pill-break": "rose",
  pill: "lav",
  symptoms: "sage",
};

/** Jeder Tag des Zeitraums ist ein Punkt; Treffer leuchten, Teiltreffer schimmern. */
function DayMapView({ range, start, today, level, dot, tone, style }: { range: DateRange; start: WeekStart; today: string; level: (iso: string) => 0 | 1 | 2; dot: (iso: string) => string | undefined; tone: string; style?: CSSProperties }) {
  const { lang } = useI18n();
  const WEEKDAYS = weekdayNames(lang, start);
  const m = useMemo(() => dayMap(range, start), [range, start]);
  const levels = m.cells.map((c) => level(c.iso));
  const hitsIn = (key: string) => m.cells.reduce((n, c, i) => n + (levels[i] === 2 && c.iso.startsWith(key) ? 1 : 0), 0);
  // Monate abwechselnd minimal heller/dunkler, damit die Grenzen ohne Linien lesbar sind
  const odd = new Map(m.months.map((x, i) => [x.key, i % 2 === 1]));
  const vars = { "--cols": m.cols, "--rows": m.rows, ...style } as CSSProperties;

  return (
    <div key={`${range.from}${range.to}`} className={`dm dm-${m.kind} tn-${tone}`} style={vars} aria-hidden="true">
      {m.kind === "weeks" && WEEKDAYS.map((w, i) => <span key={w} className="dm-wd" style={{ gridColumn: i + 1, gridRow: 1 }}>{w}</span>)}
      {m.kind === "columns" && [0, 2, 4, 6].map((i) => <span key={i} className="dm-wd" style={{ gridColumn: 1, gridRow: i + 2 }}>{WEEKDAYS[i]}</span>)}
      {m.kind === "columns" &&
        m.months.map((x) => {
          const n = hitsIn(x.key);
          return (
            <span key={x.key} className="dm-mo" style={{ gridColumn: `${x.at + 2} / span ${x.span}`, gridRow: 1 }}>
              {x.span > 1 && fmtMonthShort(x.from, lang).slice(0, 3)}
              {x.span > 2 && n > 0 && <b>{n}</b>}
            </span>
          );
        })}
      {m.kind === "months" &&
        m.months.map((x) => {
          const n = hitsIn(x.key);
          return [
            <span key={x.key} className="dm-mo" style={{ gridColumn: 1, gridRow: x.at + 1 }}>
              {fmtMonthShort(x.from, lang).slice(0, 3)}
            </span>,
            <b key={`${x.key}-n`} className="dm-n" style={{ gridColumn: 33, gridRow: x.at + 1 }}>
              {n || ""}
            </b>,
          ];
        })}
      {m.cells.map((c, i) => (
        <i
          key={c.iso}
          className={`dm-d l${levels[i]}${m.kind !== "months" && odd.get(c.iso.slice(0, 7)) ? " odd" : ""}${c.iso === today ? " now" : ""}`}
          style={{ gridColumn: c.col + (m.kind === "weeks" ? 1 : 2), gridRow: c.row + (m.kind === "months" ? 1 : 2), "--i": c.col, ...(levels[i] === 2 ? { "--dot": dot(c.iso) } : {}) } as CSSProperties}
        >
          {m.kind === "weeks" ? Number(c.iso.slice(8)) : null}
        </i>
      ))}
    </div>
  );
}

export function DayFinder({ rng }: { rng: RangeUi }) {
  const { range, preset } = rng;
  const { lang, t: dict } = useI18n();
  const o = dict.finder;
  const { dayKind, shownLogFor: logFor, viewPrefs, ownSymptoms, pillDayFor, pillToday, pill, periodDays, shownLogs: dailyLogs, today } = useApp();
  const pillMode = Boolean(pillToday);
  // Immer genau ein Filter aktiv (Auswahl wie ein Schalter): einfacher zu lesen als Schnittmengen
  const [picked, setPicked] = useState<CalFilter>("period");
  const chips = filterChips(pillMode, (pillToday?.breakDays ?? 0) > 0, lang, usesTablets(pill), sectionShown(viewPrefs, "symptoms"));
  // Gibt es den gewählten Chip nach einem Modus-/Schemawechsel im Profil nicht mehr, gilt der erste
  const filter = chips.some((c) => c.id === picked) ? picked : chips[0].id;
  const filters = [filter];
  const select = (f: CalFilter) => setPicked(f);
  // Beim Filter „Symptome“: ein Tipp auf ein Symptom-Chip schränkt die Punkte auf genau dieses ein, ein zweiter hebt es auf
  const [pickedSym, setPickedSym] = useState<string | null>(null);
  const topSymptoms = useMemo(() => symptomDays(dailyLogs, range), [dailyLogs, range]);
  const sym = activeSymptom(filter, pickedSym, topSymptoms.map((t) => t.symptom));

  const span = useMemo(() => daysBetween(range.from, range.to), [range]);
  // Blister-Rückrechnung nur ab dem frühesten Datenpunkt, nicht ins Leere vor dem App-Start
  const earliest = useMemo(
    () => earliestData(pillSchemes(pill)[0]?.packStart ?? null, periodDays[0]?.date, dailyLogs[0]?.date),
    [pill, periodDays, dailyLogs],
  );
  const facts = new Map<string, DayFacts>(
    span.map((iso) => [iso, { kind: dayKind(iso), log: logFor(iso), pill: pillMode ? pillForFinder(iso, earliest, pillDayFor) : null }]),
  );
  const factsFor = (iso: string): DayFacts => facts.get(iso) ?? { kind: "none" };
  const sum = summarize(filters, span, factsFor, rangePhrase(preset, range, lang, today), sym ? { id: sym, label: symptomLabel(sym, ownSymptoms, lang) } : null, lang);
  const level = (iso: string): 0 | 2 => (matchesFilter(filter, factsFor(iso), sym) ? 2 : 0);
  const tone = FILTER_TONE[filter];
  // Zahl und Punkte übernehmen die Farbe des gewählten Symptom-Chips
  const hitTone = sym ? "sym" : tone;
  const hitStyle = sym ? symptomStyle(sym, ownSymptoms) : undefined;
  // Jeder Punkt trägt die Farben seiner Symptome (bei Einzelwahl nur diese eine), die Chips darunter sind die Legende
  const rank = topSymptoms.map((t) => t.symptom);
  const dot = (iso: string) => (filter === "symptoms" ? symptomDot(sym ? [sym] : rank.filter((id) => logFor(iso)?.symptoms.includes(id)), ownSymptoms) : undefined);
  // „11 Tage in den letzten 3 Monaten · 8× geschützt …“ → Zahl groß, Rest als ruhige Unterzeile
  const [lead, ...rest] = sum.text.split(" · ");
  const name = chips.find((c) => c.id === filter)?.label ?? "";

  return (
    <section ref={whenSeen} className={`card tn tn-${tone} findc seen rise`} style={{ ["--s" as string]: 1 }} aria-labelledby="find-h">
      <div className="sec-h">
        <h2 id="find-h">{o.title}</h2>
        <RangePickerChip {...rng} />
      </div>

      {chips.length > 1 && <div className={`legend find-chips n${chips.length}`} role="group" aria-label={o.filters}>
        {chips.map((c) => (
          <button key={c.id} type="button" className={`lg-chip tn-${FILTER_TONE[c.id]}`} aria-pressed={filter === c.id} onClick={() => select(c.id)}>
            {c.mark}
            {c.label}
          </button>
        ))}
      </div>}

      <p className="sr-only" role="status">
        {sum.text}
      </p>
      <div className={`find-top tn-${hitTone}`} style={hitStyle} aria-hidden="true">
        {sum.days === 0 ? (
          <p className="find-msg">
            <b>{lead}</b>
            <small>{name}</small>
          </p>
        ) : (
          <div className="kpi">
            <b className="num" key={sum.days}>
              {sum.days}
            </b>
            <p>
              {/* geschützte Leerzeichen: „23. Sept.“ bricht nicht mitten im Datum um */}
              <span>{lead.replace(/^\d+ /, "").replace(/\. (?=[A-Z0-9])/g, ".\u00a0")}</span>
              <small>{(rest.length ? rest : [name]).join(" · ")}</small>
            </p>
          </div>
        )}
      </div>

      <DayMapView range={range} start={weekStartOf(viewPrefs)} today={today} level={level} dot={dot} tone={hitTone} style={hitStyle} />

      {filter === "symptoms" && topSymptoms.length > 0 && (
        <div className="find-syms" role="group" aria-label={o.single}>
          {topSymptoms.map((t) => (
            <button
              key={t.symptom}
              type="button"
              className="fs-chip tn-sym"
              style={symptomStyle(t.symptom, ownSymptoms)}
              aria-pressed={sym === t.symptom}
              aria-label={`${symptomLabel(t.symptom, ownSymptoms, lang)}, ${dict.common.days(t.days)}`}
              onClick={() => setPickedSym(sym === t.symptom ? null : t.symptom)}
            >
              <span>{symptomLabel(t.symptom, ownSymptoms, lang)}</span>
              <b>{t.days}×</b>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
