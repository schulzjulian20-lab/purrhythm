"use client";

import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { diffDays, type FlowIntensity } from "@/lib/cycle-engine";
import { dischargeById, dropStrayCondom, flows, libidos, moodById, moods, sexActivities, symptoms, toggleSexActivity, type Libido } from "@/lib/catalog";
import { medicalOf } from "@/lib/content";
import type { PillStatus } from "@/lib/pill";
import type { DailyLogRow, LogPatch } from "@/lib/types";
import { levelTitle, levelWord, levelWords, type LevelKind } from "@/lib/levels";
import { activeOwn, isOwnId, symptomLabel } from "@/lib/own-symptoms";
import { useApp } from "@/lib/store";
import { itemShown, sectionShown, type SectionId } from "@/lib/view-prefs";
import { PillGlyph } from "./blister-history";
import { fmtLong, withName } from "./format";
import { Icon, MoodIcon, SymptomIcon } from "./icons";
import { askedToday, PartnerAsk } from "./partner-ask";
import { MiniCalendar } from "./mini-calendar";
import { reveal } from "./reveal";
import { useSheetChrome, useSheetDrag } from "./sheet-drag";
import { symptomStyle } from "./symptom-tone";
import { LogSettings } from "./log-settings";
import { AddSymptom, OwnLetter, useAddSymptom } from "./own-symptoms";
import { PARTNER_ENABLED } from "@/lib/partner";
import { useI18n } from "@/lib/i18n/react";

type Flow = FlowIntensity | "none";

interface Draft {
  flow: Flow;
  moods: string[];
  symptoms: string[];
  discharge: string | null;
  energy: number | null;
  pain: number | null;
  sex: string[];
  libido: Libido | null;
  pill: PillStatus | null;
  note: string;
}

export interface SavedInfo {
  date: string;
  moods: string[];
  periodChanged: boolean;
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Nur das im Blatt Geänderte speichern: was ein anderer Tab inzwischen eingetragen hat, bleibt stehen. */
function changes(base: Draft, draft: Draft, current: DailyLogRow | undefined): LogPatch {
  const list = (before: string[], after: string[], now: string[]) => [
    ...now.filter((id) => !before.includes(id) || after.includes(id)),
    ...after.filter((id) => !before.includes(id) && !now.includes(id)),
  ];
  const differs = (a: string[], b: string[]) => a.join() !== b.join();
  return {
    ...(differs(base.moods, draft.moods) ? { moods: list(base.moods, draft.moods, current?.moods ?? []) } : {}),
    ...(differs(base.symptoms, draft.symptoms) ? { symptoms: list(base.symptoms, draft.symptoms, current?.symptoms ?? []) } : {}),
    ...(differs(base.sex, draft.sex) ? { sex_activities: list(base.sex, draft.sex, current?.sex_activities ?? []) } : {}),
    ...(base.discharge !== draft.discharge ? { discharge: draft.discharge } : {}),
    ...(base.energy !== draft.energy ? { energy_level: draft.energy } : {}),
    ...(base.pain !== draft.pain ? { pain_level: draft.pain } : {}),
    ...(base.libido !== draft.libido ? { libido: draft.libido } : {}),
    ...(base.pill !== draft.pill ? { pill_status: draft.pill } : {}),
    ...(base.note.trim() !== draft.note.trim() ? { note: draft.note.trim() || null } : {}),
  };
}

function popOnActivate(el: HTMLElement | null, wasOn: boolean) {
  if (!el || wasOn) return;
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

/** Füllstand der Tropfen (0…1) je Blutungsstärke. */
const FLOW_LEVEL: Record<Flow, number> = { none: 0, spotting: 0.24, light: 0.44, medium: 0.68, heavy: 0.94 };

/** Reihenfolge so gepackt, dass auf 390 px immer zwei Pills eine ruhige, bündige Reihe bilden. */
const SYM_PACK = ["kraempfe", "rueckenschmerzen", "brustspannen", "muedigkeit", "kopfschmerzen", "heisshunger", "schlaflos", "uebelkeit", "blaehbauch", "akne"];
const SYM_ORDER = [...SYM_PACK, ...symptoms().map((s): string => s.id).filter((id) => !SYM_PACK.includes(id))];

/** Ausfluss als 5-Stufen-Perlenleiste (Verlauf trocken → spinnbar) + separater Hinweis „ungewöhnlich“. */
const DIS_ORDER = ["trocken", "klebrig", "cremig", "waessrig", "eiweiss"] as const;
const DIS_ODD = "ungewoehnlich";

/** Länge der Notiz; der Zähler erscheint erst kurz davor. */
const NOTE_MAX = 500;
const NOTE_COUNT_FROM = 400;

/** Pillen-Status im `+`-Sheet: drei Zustände, jederzeit abwählbar. */
const PILL_CHOICES: readonly PillStatus[] = ["taken", "late", "missed"];

/** Schließen sich gegenseitig aus und stehen deshalb als zusammenhängendes Paar in einer Reihe. */
const SEX_PAIR = ["sex_geschuetzt", "sex_ungeschuetzt"];
const LIBIDO_ICON: Record<Libido, string> = { low: "lust_low", normal: "lust_normal", high: "lust_high" };

/** Bottom-Sheet „Eintragen“: Mini-Kalender, Blutung, Stimmung, Energie & Schmerzen, Symptome, Ausfluss, Notiz. */
export function LogSheet({
  open,
  date,
  startCustomize = false,
  onClose,
  onSaved,
}: {
  open: boolean;
  date: string;
  /** Gleich mit „Eintragen anpassen“ öffnen. */
  startCustomize?: boolean;
  onClose: () => void;
  onSaved: (info: SavedInfo) => void;
}) {
  const app = useApp();
  const { lang, t } = useI18n();
  const l = t.log;
  const { today, info, profile } = app;
  const [day, setDay] = useState(date);
  const [draft, setDraft] = useState<Draft>(() => draftFor(date));
  /** Stand beim Öffnen: nur Abweichungen davon werden gespeichert. */
  const [base, setBase] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [ask, setAsk] = useState(false);
  /** Rückfrage bei ungespeicherten Angaben: beim Schließen (`null`) oder beim Wechsel auf einen anderen Tag. */
  const [leave, setLeave] = useState<{ to: string | null } | null>(null);
  /** Statt der Felder steht „Eintragen anpassen“ im Fenster. */
  const [customize, setCustomize] = useState(false);
  /** Name eines eigenen Symptoms, das gerade getippt wird; `null` = Feld zu. */
  const [newSym, setNewSym] = useState<string | null>(null);
  const addOwnSymptom = useAddSymptom();
  const [prevOpen, setPrevOpen] = useState(open);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const askRef = useRef<HTMLDivElement>(null);
  const symRef = useRef<HTMLElement>(null);
  const disRef = useRef<HTMLElement>(null);
  const sexRef = useRef<HTMLElement>(null);

  function draftFor(d: string): Draft {
    const log = app.logFor(d);
    return {
      flow: app.periodDayFor(d)?.flow_intensity ?? "none",
      moods: [...(log?.moods ?? [])],
      symptoms: [...(log?.symptoms ?? [])],
      discharge: log?.discharge ?? null,
      energy: log?.energy_level ?? null,
      pain: log?.pain_level ?? null,
      sex: [...(log?.sex_activities ?? [])],
      libido: log?.libido ?? null,
      pill: log?.pill_status ?? null,
      note: log?.note ?? "",
    };
  }

  // Beim Öffnen: frischer Entwurf für den gewünschten Tag (State-Anpassung während des Renderns, ohne Effekt).
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      const d = draftFor(date);
      setDay(date);
      setDraft(d);
      setBase(d);
      setSaving(false);
      setAsk(false);
      setLeave(null);
      setCustomize(startCustomize);
      setNewSym(null);
    }
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(base) || Boolean(newSym?.trim());
  const shown = (item: string) => itemShown(app.viewPrefs, item);
  const openCustomize = (v: boolean) => {
    setCustomize(v);
    // Erst nach dem Umbau ist die neue Höhe bekannt
    requestAnimationFrame(() => bodyRef.current?.scrollTo({ top: v ? 0 : bodyRef.current.scrollHeight }));
  };
  const requestClose = () => {
    if (customize) {
      openCustomize(false);
      return false as const;
    }
    if (!dirty || saving) return onClose();
    setLeave({ to: null });
    return false as const;
  };

  useSheetChrome(open, requestClose, titleRef);
  useSheetDrag({ open, onClose: requestClose, sheetRef, scrimRef, bodyRef });

  useEffect(() => {
    if (open) bodyRef.current?.scrollTo({ top: 0 });
  }, [open]);

  const showDay = (d: string) => {
    const nd = draftFor(d);
    setDay(d);
    setDraft(nd);
    setBase(nd);
    setNewSym(null);
    setAsk(false);
    setLeave(null);
  };
  const pickDay = (d: string) => {
    if (dirty && d !== day) setLeave({ to: d });
    else if (d !== day) showDay(d);
  };

  /** Smart Auto-Scroll im Sheet: Bereich komplett über den „Speichern“-Button holen. */
  const show = (el: HTMLElement | null) => reveal(el, { container: bodyRef.current, bottom: 14, top: 10 });

  const toggleSymptom = (id: string) => {
    const on = draft.symptoms.includes(id);
    setDraft((d) => ({ ...d, symptoms: toggle(d.symptoms, id) }));
    if (!on) show(symRef.current);
  };

  /** Legt das getippte Symptom an und trägt es für diesen Tag gleich ein. Liefert den ergänzten Entwurf. */
  const addNewSymptom = async (): Promise<Draft> => {
    const name = newSym?.trim();
    setNewSym(null);
    const id = name ? await addOwnSymptom(name) : null;
    if (!id) return draft;
    const add = (d: Draft): Draft => (d.symptoms.includes(id) ? d : { ...d, symptoms: [...d.symptoms, id] });
    setDraft(add);
    return add(draft);
  };

  const pickDischarge = (id: string) => {
    const on = draft.discharge === id;
    setDraft((d) => ({ ...d, discharge: on ? null : id }));
    if (!on) show(disRef.current);
  };

  const toggleSex = (id: string) => {
    const on = draft.sex.includes(id);
    setDraft((d) => ({ ...d, sex: toggleSexActivity(d.sex, id) }));
    if (!on) show(sexRef.current);
  };

  const pickPill = (id: PillStatus) => setDraft((d) => ({ ...d, pill: d.pill === id ? null : id }));

  const pickLibido = (id: Libido) => setDraft((d) => ({ ...d, libido: d.libido === id ? null : id }));

  const pillDay = app.pillDayFor(day);
  /** Pille aktiv und an diesem Tag gibt es eine Tablette (auch ohne Wirkstoff). */
  const loggable = Boolean(pillDay?.loggable);
  /** Tablette ohne Wirkstoff: eintragbar, aber nie ein Hinweis zu vergessenen Pillen. */
  const inactiveTablet = loggable && Boolean(pillDay?.isBreak);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const periodChanged = draft.flow !== base.flow;
    try {
      // Getippt, aber noch nicht „Hinzufügen“ gedrückt: Speichern nimmt es mit
      const named = await addNewSymptom();
      const final = shown("kondom") ? named : { ...named, sex: dropStrayCondom(base.sex, named.sex) };
      if (periodChanged) await app.setPeriodDay(day, draft.flow === "none" ? null : draft.flow);
      // An Pausentagen oder ohne Pille gibt es keine Pillen-Karte, ein alter Wert bleibt also unberührt
      await app.saveLog(day, (current) => changes(base, final, current));
      if (leave?.to) showDay(leave.to);
      else onSaved({ date: day, moods: draft.moods, periodChanged });
    } finally {
      setSaving(false);
    }
  };

  const isToday = day === today;
  const cycleDay = info && day >= info.lastPeriodStart ? diffDays(info.lastPeriodStart, day) + 1 : null;
  const dayKindName = pillDay?.isBreak ? (inactiveTablet ? t.pill.inactiveShort : l.pillBreak) : l.blister;
  const dayTag = pillDay ? ` · ${dayKindName} · ${t.common.day(pillDay.packDay)}` : cycleDay ? ` · ${t.common.cycleDay(cycleDay)}` : "";
  const name = profile.display_name;
  const flowList = flows(lang);
  const flowLabel = flowList.find((f) => f.id === draft.flow)?.label ?? "";
  const sexList = sexActivities(lang);
  const libidoList = libidos(lang);
  const DIS_STAGES = DIS_ORDER.map((id) => ({
    id,
    label: id === "eiweiss" ? l.stretchy : (dischargeById(id, lang)?.label ?? id),
    hint: medicalOf(lang).discharge[id].text,
  }));
  const disIdx = DIS_STAGES.findIndex((x) => x.id === draft.discharge);
  const disHint = disIdx >= 0 ? DIS_STAGES[disIdx].hint : draft.discharge === DIS_ODD ? (dischargeById(DIS_ODD, lang)?.msg ?? "") : "";
  const sexTiles = sexList.filter((a) => !SEX_PAIR.includes(a.id) && shown(a.id));
  // Entfernte eigene Symptome bleiben an Tagen abwählbar, an denen sie schon standen
  const ownIds = [...new Set([...activeOwn(app.ownSymptoms).map((o) => o.id), ...base.symptoms.filter(isOwnId)])];
  const chosenSym = draft.symptoms.filter(shown).length;
  const pairAt = SEX_PAIR.findIndex((id) => draft.sex.includes(id));
  const chosenSex = draft.sex.filter((id) => shown(SEX_PAIR.includes(id) ? "sex_pair" : id)).length;
  const sections: Record<SectionId, ReactNode> = {
    mood: (
      <section className="gcard" aria-labelledby="h-mood">
        <div className="gc-h">
          <h3 id="h-mood">{l.mood}</h3>
        </div>
        <div className="mtiles" role="group" aria-labelledby="h-mood">
          {moods(lang).map((m) => (
            <MoodTile
              key={m.id}
              id={m.id}
              on={draft.moods.includes(m.id)}
              onClick={() => {
                const on = draft.moods.includes(m.id);
                setDraft((d) => ({ ...d, moods: toggle(d.moods, m.id) }));
                if (m.id === "traurig") {
                  const willAsk = PARTNER_ENABLED && !on && isToday && !askedToday(today);
                  setAsk(willAsk);
                  if (willAsk) show(askRef.current);
                }
              }}
            />
          ))}
        </div>
        <PartnerAsk ref={askRef} open={ask} today={today} onClose={() => setAsk(false)} />
      </section>
    ),
    levels: (
      <section className="gcard lv-card" aria-label={l.energyPain}>
        {shown("energy") && <LevelScale kind="energy" value={draft.energy} onChange={(v) => setDraft((d) => ({ ...d, energy: v }))} />}
        {shown("pain") && <LevelScale kind="pain" value={draft.pain} onChange={(v) => setDraft((d) => ({ ...d, pain: v }))} />}
      </section>
    ),
    symptoms: (
      <section className="gcard" aria-labelledby="h-sym" ref={symRef}>
        <div className="gc-h">
          <h3 id="h-sym">{l.symptoms}</h3>
          <span className="gc-v">{chosenSym ? l.chosen(chosenSym) : ""}</span>
        </div>
        <div className="spills" role="group" aria-labelledby="h-sym">
          {[...SYM_ORDER, ...ownIds].filter(shown).map((id) => (
            <SymptomPill key={id} id={id} on={draft.symptoms.includes(id)} onClick={() => toggleSymptom(id)} />
          ))}
        </div>
        <AddSymptom value={newSym} onValue={setNewSym} onAdd={() => void addNewSymptom()} />
      </section>
    ),
    discharge: (
      <section className="gcard" aria-labelledby="h-dis" ref={disRef}>
        <div className="gc-h">
          <h3 id="h-dis">{l.discharge}</h3>
          <span className="gc-v">{disIdx >= 0 ? DIS_STAGES[disIdx].label : draft.discharge === DIS_ODD ? l.odd : ""}</span>
        </div>
        <div className="dis" role="radiogroup" aria-labelledby="h-dis" style={{ "--p": disIdx < 0 ? 0 : disIdx / (DIS_STAGES.length - 1) } as CSSProperties}>
          <span className={`dis-track${disIdx >= 0 ? " on" : ""}`} aria-hidden="true">
            <i />
          </span>
          {DIS_STAGES.map((x, i) => {
            const on = draft.discharge === x.id;
            return (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={on}
                className={`dis-b${on ? " on" : ""}${disIdx >= 0 && i < disIdx ? " past" : ""}`}
                onClick={() => pickDischarge(x.id)}
              >
                <span className="dis-pearl">
                  <DischargeGlyph id={x.id} />
                </span>
                <small>{x.label}</small>
              </button>
            );
          })}
        </div>
        <div className={`whisper-wrap${disHint ? " on" : ""}`} aria-live="polite">
          <div className="whisper-in">
            <p className={`whisper dis-w${draft.discharge === DIS_ODD ? " odd" : ""}`}>
              <Icon name="info" />
              <span>{disHint}</span>
            </p>
          </div>
        </div>
        <button type="button" className="dis-odd" aria-pressed={draft.discharge === DIS_ODD} onClick={() => pickDischarge(DIS_ODD)}>
          <span className="dis-odd-ck" aria-hidden="true">
            <Icon name="check" />
          </span>
          {l.oddToggle}
        </button>
      </section>
    ),
    sex: (
      <section className="gcard" aria-labelledby="h-sex" ref={sexRef}>
        <div className="gc-h">
          <h3 id="h-sex">{shown("libido") ? (sexTiles.length || shown("sex_pair") ? l.sexAndLibido : l.libido) : l.sex}</h3>
          <span className="gc-v">{chosenSex ? l.chosen(chosenSex) : ""}</span>
        </div>
        {(shown("sex_pair") || sexTiles.length > 0) && <div className={`sx n${sexTiles.length}`} role="group" aria-labelledby="h-sex">
          {shown("sex_pair") && <div className={`sx-pair${pairAt >= 0 ? " on" : ""}`} style={{ "--at": Math.max(0, pairAt) } as CSSProperties}>
            <span className="sx-ind" aria-hidden="true" />
            {sexList.filter((a) => SEX_PAIR.includes(a.id)).map((a) => (
              <SexButton key={a.id} id={a.id} short={a.short} label={a.label} on={draft.sex.includes(a.id)} onClick={() => toggleSex(a.id)} />
            ))}
          </div>}
          {sexTiles.map((a) => (
            <SexButton key={a.id} id={a.id} short={a.short} label={a.label} on={draft.sex.includes(a.id)} onClick={() => toggleSex(a.id)} />
          ))}
        </div>}
        {shown("libido") && <>
        {(shown("sex_pair") || sexTiles.length > 0) && <h4 className="sx-sub">{l.libido}</h4>}
        <div
          className={`sx-lust${draft.libido ? " on" : ""}`}
          role="group"
          aria-label={l.libido}
          style={{ "--at": Math.max(0, libidoList.findIndex((x) => x.id === draft.libido)) } as CSSProperties}
        >
          <span className="sx-ind" aria-hidden="true" />
          {libidoList.map((x) => (
            <button key={x.id} type="button" aria-pressed={draft.libido === x.id} aria-label={x.label} onClick={() => pickLibido(x.id)}>
              <SymptomIcon id={LIBIDO_ICON[x.id]} />
              <span>{x.short}</span>
            </button>
          ))}
        </div>
        </>}
      </section>
    ),
    note: (
      <section className="gcard" aria-labelledby="h-note">
        <div className="gc-h">
          <h3 id="h-note">{l.notes}</h3>
          <span className="gc-v">{draft.note.length >= NOTE_COUNT_FROM ? `${draft.note.length}/${NOTE_MAX}` : ""}</span>
        </div>
        <textarea
          className="field note-in"
          rows={2}
          maxLength={NOTE_MAX}
          value={draft.note}
          placeholder={l.notePlaceholder}
          aria-labelledby="h-note"
          onChange={(e) => {
            const note = e.target.value;
            setDraft((d) => ({ ...d, note }));
          }}
        />
      </section>
    ),
  };

  return (
    <>
      <div ref={scrimRef} className={`scrim${open ? " on" : ""}`} onClick={requestClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        className={`sheet log${open ? " on" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        inert={!open}
      >
        <div className="sh-top" data-sheet-handle>
          <div className="grab" aria-hidden="true" />
          <div className="sh-h">
            <div>
              <p>
                {fmtLong(day, lang)}
                {dayTag}
              </p>
              <h2 id="sheet-title" ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>
                {customize ? t.customize.title : `${withName(isToday ? t.today.howAreYou : t.today.howWasDay, name)}?`}
              </h2>
            </div>
            <button type="button" className="xbtn" onClick={requestClose} aria-label={t.common.close}>
              <span>
                <Icon name="x" />
              </span>
            </button>
          </div>
        </div>

        <div className="sh-b" ref={bodyRef} onPointerDown={() => leave && setLeave(null)}>
          {customize ? (
            <LogSettings />
          ) : (
            <>
          <MiniCalendar day={day} onPick={pickDay} />

          {loggable && (
            <section className="gcard pill-card" aria-labelledby="h-pill">
              <div className="gc-h">
                <h3 id="h-pill">{inactiveTablet ? t.pill.tabletDay : l.pill}</h3>
                <span className="gc-v">{draft.pill ? l[draft.pill] : ""}</span>
              </div>
              <div
                className={`pl-seg${draft.pill ? ` on s-${draft.pill}` : ""}`}
                role="group"
                aria-labelledby="h-pill"
                data-no-drag
                style={{ "--at": Math.max(0, draft.pill ? PILL_CHOICES.indexOf(draft.pill) : 0) } as CSSProperties}
              >
                <span className="pl-ind" aria-hidden="true" />
                {PILL_CHOICES.map((c) => (
                  <button key={c} type="button" className={`s-${c}`} aria-pressed={draft.pill === c} onClick={() => pickPill(c)}>
                    <span className="pl-ic">
                      <PillGlyph status={c} check />
                    </span>
                    {l[c]}
                  </button>
                ))}
              </div>
              {!inactiveTablet && (draft.pill === "late" || draft.pill === "missed") && <p className="hint">{medicalOf(lang).pillLate.text}</p>}
            </section>
          )}

          <section className="gcard" aria-labelledby="h-flow">
            <div className="gc-h">
              <h3 id="h-flow">{l.flow}</h3>
              <span className="gc-v">{draft.flow === "none" ? "" : flowLabel}</span>
            </div>
            <div className="flow2" role="group" aria-labelledby="h-flow">
              {flowList.map((f) => {
                const on = draft.flow === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`fl2${f.id === "none" ? " is-none" : ""}`}
                    aria-pressed={on}
                    aria-label={f.id === "spotting" ? t.kind.spotting : f.label}
                    style={{ "--lv": FLOW_LEVEL[f.id] } as CSSProperties}
                    onClick={() => setDraft((d) => ({ ...d, flow: f.id }))}
                  >
                    <FillDrop on={on} level={FLOW_LEVEL[f.id]} />
                    <small>{f.label}</small>
                  </button>
                );
              })}
            </div>
          </section>

          {app.viewPrefs.order.filter((id) => sectionShown(app.viewPrefs, id)).map((id) => (
            <Fragment key={id}>{sections[id]}</Fragment>
          ))}

          <button type="button" className="lgs-open" onClick={() => openCustomize(true)}>
            <Icon name="sliders" />
            {t.customize.title}
          </button>
            </>
          )}
        </div>

        <div className="sh-f">
          {leave && !customize && (
            <div className="sh-ask">
              <p role="alert">{l.unsaved}</p>
              <button type="button" className="btn btn-s" onClick={() => (leave.to ? showDay(leave.to) : onClose())}>
                {l.discard}
              </button>
            </div>
          )}
          <button type="button" className="btn btn-p btn-block" onClick={customize ? () => openCustomize(false) : save} disabled={saving}>
            {customize ? t.customize.done : saving ? l.saving : t.common.save}
          </button>
        </div>
      </div>
    </>
  );
}

/**
 * 1–5-Schieberegler (Energie / Schmerzen) im iOS-Stil: eigene Spur mit Verlauf-Füllung,
 * fünf Skalen-Punkte und ein großer Daumen-Griff (44 px Greiffläche).
 * Ohne Wert ruht der Regler; Antippen oder Ziehen wählt sofort, „×“ setzt zurück.
 * Das native `<input type="range">` bleibt für Tastatur und VoiceOver zuständig,
 * Finger und Maus laufen über Pointer-Events (auch iOS: Tippen auf die Spur springt dorthin).
 */
function LevelScale({ kind, value, onChange }: { kind: LevelKind; value: number | null; onChange: (v: number | null) => void }) {
  const { lang, t } = useI18n();
  const hid = `lv-${kind}`;
  const title = levelTitle(kind, lang);
  const words = levelWords(kind, lang);
  const active = value !== null;
  const shown = value ?? 3;
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; start: number | null; last: number | null } | null>(null);
  const [dragging, setDragging] = useState(false);

  const valueAt = (clientX: number) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return shown;
    const thumb = 30;
    const x = (clientX - box.left - thumb / 2) / Math.max(1, box.width - thumb);
    return Math.round(Math.min(1, Math.max(0, x)) * 4) + 1;
  };

  const commit = (n: number | null) => {
    if (n === value) return;
    if (n !== null) navigator.vibrate?.(6);
    onChange(n);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const n = valueAt(e.clientX);
    drag.current = { id: e.pointerId, start: value, last: n };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    commit(n);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const n = valueAt(e.clientX);
    if (n !== d.last) {
      d.last = n;
      commit(n);
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    // Wurde aus dem Antippen ein senkrechtes Scrollen (pointercancel), bleibt der alte Wert
    if (e.type === "pointercancel") onChange(d.start);
  };

  return (
    <div className={`lv lv-${kind}${active ? " on" : ""}`}>
      <div className="lv-h">
        <h3 id={hid}>{title}</h3>
        <span className="lv-val">
          <span className="gc-v" aria-live="polite">
            {active ? levelWord(kind, value, lang) : <span className="lv-hint">{t.log.tapOrDrag}</span>}
          </span>
          {active && (
            <button type="button" className="lv-x" onClick={() => onChange(null)} aria-label={t.log.reset(title)}>
              <Icon name="x" />
            </button>
          )}
        </span>
      </div>
      <div
        ref={boxRef}
        className={`lvs${dragging ? " drag" : ""}`}
        data-no-drag
        style={{ "--p": (shown - 1) / 4 } as CSSProperties}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={shown}
          aria-labelledby={hid}
          aria-valuetext={active ? t.log.valueText(value, levelWord(kind, value, lang)) : t.log.notChosen}
          onChange={(e) => commit(Number(e.currentTarget.value))}
        />
        <span className="lvs-track" aria-hidden="true">
          <i className="lvs-fill" />
        </span>
        <span className="lvs-ticks" aria-hidden="true">
          {words.map((w, i) => (
            <i key={w} className={active && i < shown ? "on" : undefined} style={{ "--k": i } as CSSProperties} />
          ))}
        </span>
        <span className="lvs-thumb" aria-hidden="true" />
      </div>
      <div className="lv-ends" aria-hidden="true">
        <span>{words[0]}</span>
        <span>{words[4]}</span>
      </div>
    </div>
  );
}

/** Tropfen mit Flüssigkeit: der Füllstand (über `--lv`) steigt mit der Stärke. */
function FillDrop({ on, level }: { on: boolean; level: number }) {
  const clip = `fd-${useId().replace(/:/g, "")}`;
  const none = level === 0;
  return (
    <span className={`fdrop${on ? " on" : ""}${none ? " none" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 28 36">
        <defs>
          <clipPath id={clip}>
            <path d="M14 1.6C14 1.6 2.2 15.4 2.2 23.2a11.8 11.8 0 0 0 23.6 0C25.8 15.4 14 1.6 14 1.6z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <g className="fd-liquid">
            <path className="fd-wave" d="M-28 4q7-4 14 0t14 0 14 0 14 0 14 0V44H-28z" />
          </g>
        </g>
        <path className="fd-o" d="M14 1.6C14 1.6 2.2 15.4 2.2 23.2a11.8 11.8 0 0 0 23.6 0C25.8 15.4 14 1.6 14 1.6z" />
        {none && <path className="fd-x" d="M9.5 19.5l9 9" />}
      </svg>
    </span>
  );
}

/** Luftige, farbig kodierte Symptom-Pill (voller Name, feines Icon, Spring-Pop). */
function SymptomPill({ id, on, onClick }: { id: string; on: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const { lang } = useI18n();
  const { ownSymptoms } = useApp();
  const label = symptomLabel(id, ownSymptoms, lang);
  return (
    <button
      ref={ref}
      type="button"
      className="sp"
      style={symptomStyle(id, ownSymptoms)}
      aria-pressed={on}
      onClick={() => {
        popOnActivate(ref.current, on);
        onClick();
      }}
    >
      <span className="sp-ic">
        {isOwnId(id) ? <OwnLetter name={label} /> : <SymptomIcon id={id} />}
      </span>
      <span className="sp-t">{label}</span>
      <span className="sp-ck" aria-hidden="true">
        <Icon name="check" />
      </span>
    </button>
  );
}

/** Kachel für „Sex & Lust“: Icon und Kurzname, der volle Name für VoiceOver. */
function SexButton({ id, short, label, on, onClick }: { id: string; short: string; label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="sx-b" aria-pressed={on} aria-label={label} onClick={onClick}>
      <span className="sx-ic">
        <SymptomIcon id={id} />
      </span>
      <span>{short}</span>
    </button>
  );
}

/** Feine Perlen-/Tropfen-Glyphen für die Ausfluss-Stufen (32er Raster). */
function DischargeGlyph({ id }: { id: string }) {
  const drop = "M16 5.5S8.6 14 8.6 19.1a7.4 7.4 0 0 0 14.8 0C23.4 14 16 5.5 16 5.5z";
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {id === "trocken" && (
        <>
          <circle className="dg-o" cx="16" cy="16" r="8.6" strokeDasharray="2.4 3.1" />
          <circle className="dg-dot" cx="16" cy="16" r="1.6" />
        </>
      )}
      {id === "klebrig" && (
        <>
          <path className="dg-f" d="M16 7.4c4.4 0 7.6 3 7.6 6.9 0 2.9-1.5 4.2-3.1 5.4-1.6 1.1-2 2.9-4.5 2.9s-3.2-1.4-4.6-2.8c-1.5-1.4-3-2.6-3-5.5 0-3.9 3.2-6.9 7.6-6.9z" />
          <circle className="dg-f" cx="11.2" cy="25.6" r="1.5" />
          <circle className="dg-f" cx="20.6" cy="26.2" r="1.1" />
        </>
      )}
      {id === "cremig" && (
        <>
          <circle className="dg-f dg-cream" cx="16" cy="16.5" r="8.8" />
          <ellipse className="dg-hl" cx="13" cy="13" rx="3.1" ry="2.1" transform="rotate(-24 13 13)" />
        </>
      )}
      {id === "waessrig" && (
        <>
          <path className="dg-f dg-clear" d={drop} />
          <path className="dg-w" d="M11.4 19.4q2.3-1.8 4.6 0t4.6 0" />
        </>
      )}
      {id === "eiweiss" && (
        <>
          <circle className="dg-f dg-clear" cx="16" cy="8.4" r="3.9" />
          <path className="dg-t" d="M16 12.3c-1.7 2.4 1.7 4.1 0 6.4" />
          <path className="dg-f dg-clear" d="M16 17.6s-5.4 4.4-5.4 7.3a5.4 5.4 0 0 0 10.8 0c0-2.9-5.4-7.3-5.4-7.3z" />
          <ellipse className="dg-hl" cx="14.4" cy="7.3" rx="1.2" ry=".8" />
        </>
      )}
    </svg>
  );
}

/** Leuchtende Stimmungs-Kachel fürs Sheet (Bounce beim Antippen). */
function MoodTile({ id, on, onClick }: { id: string; on: boolean; onClick: () => void }) {
  const { lang, t } = useI18n();
  const m = moodById(id, lang);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className="mt"
      aria-pressed={on}
      aria-label={t.log.moodLabel(m?.label ?? id)}
      style={{ "--mt": m?.tint } as CSSProperties}
      onClick={() => {
        popOnActivate(ref.current, on);
        onClick();
      }}
    >
      <span className="mf">
        <MoodIcon id={id} />
      </span>
      <small>{m?.label}</small>
    </button>
  );
}

/** Runde Stimmungs-Taste (Heute-Schnellkarte). */
export function MoodButton({ id, on, onClick }: { id: string; on: boolean; onClick: () => void }) {
  const { lang, t } = useI18n();
  const m = moodById(id, lang);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className="mood"
      aria-pressed={on}
      aria-label={t.log.moodLabel(m?.label ?? id)}
      style={{ "--mt": m?.tint } as CSSProperties}
      onClick={() => {
        popOnActivate(ref.current, on);
        onClick();
      }}
    >
      <span className="mf">
        <MoodIcon id={id} />
      </span>
      <small>{m?.label}</small>
    </button>
  );
}
