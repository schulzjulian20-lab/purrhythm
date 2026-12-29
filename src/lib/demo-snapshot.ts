/**
 * 9-Monats-Demo-Sandbox (`?demo=pill` / `?demo=cycle`).
 *
 * `buildDemoSnapshot(mode, today)` erzeugt deterministisch ~9 Monate liebevoll-realistische Daten
 * (Blister bzw. Zyklen, Blutungen, Pillen-Logs, Symptome, Stimmungen, Energie, Schmerz, Sex & Lust).
 * Alles ist relativ zu `today` — die Demo „endet“ also immer heute. Die Funktion ist rein:
 * sie berührt weder IndexedDB noch Supabase; der Store hält das Ergebnis nur im Arbeitsspeicher.
 */

import { addDays, diffDays } from "./cycle-engine";
import type { FlowIntensity } from "./cycle-engine";
import type { LocalSnapshot } from "./db";
import type { DemoMode } from "./demo-mode";
import { dictOf, LANGS, type Lang } from "./i18n";
import { DEFAULT_PILL_PREFS, type PillPrefs, type PillStatus } from "./pill";
import { DEFAULT_APP_PROFILE, DEFAULT_REMINDER_PREFS, type DailyLogRow, type PeriodDayRow, type Profile } from "./types";
import { sexActivities, type Libido } from "./catalog";

/** Zykluslängen der Zyklus-Demo, neueste zuerst; 52 Tage ist der bewusste Ausreißer. */
export const DEMO_CYCLE_LENGTHS = [28, 29, 27, 28, 30, 28, 52, 29] as const;
/** Blutungsdauer je Zyklus (neueste zuerst, passend zu `DEMO_CYCLE_LENGTHS`; der laufende Zyklus steht vorn). */
const DEMO_PERIOD_LENGTHS = [5, 5, 5, 4, 5, 6, 5, 3, 5] as const;
/** Zyklus-Demo: heute ist Zyklustag 12 (frühe fruchtbare Phase). */
export const DEMO_CYCLE_DAY_TODAY = 12;
/** Pillen-Demo: heute ist Blister-Tag 14 von 21 (noch 7 Pillen bis zur Pause). */
export const DEMO_PACK_DAY_TODAY = 14;
/** Pillen-Demo: so viele vollständige Blister liegen vor dem laufenden. */
export const DEMO_PAST_BLISTERS = 9;

type Tag = "menses" | "follicular" | "ovulation" | "luteal" | "pms" | "pillStart" | "pillCalm" | "pillBreak";

interface Draft {
  symptoms: Set<string>;
  moods: Set<string>;
  discharge: string | null;
  note: string | null;
  energy: number | null;
  pain: number | null;
  pill: PillStatus | null;
  sex: Set<string>;
  libido: Libido | null;
}

/** Erzeugt wird mit den deutschen Notizen; eine andere Sprache ersetzt sie danach 1:1. */
const NOTES = dictOf("de").demo.notes;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function iso(date: string, hh = "08"): string {
  return `${date}T${hh}:00:00.000Z`;
}

function newDraft(): Draft {
  return { symptoms: new Set(), moods: new Set(), discharge: null, note: null, energy: null, pain: null, pill: null, sex: new Set(), libido: null };
}

/** Stabile Tages-Emission: füllt aus Phase („Tag“) und Zufall Symptome, Stimmung, Energie, Schmerz, Ausfluss, Sex & Lust. */
function emitDay(mode: DemoMode, tag: Tag, idx: number, rnd: () => number, draft: Draft): void {
  const chance = (p: number) => rnd() < p;
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
  const pickW = <T,>(xs: ReadonlyArray<readonly [T, number]>): T => {
    const total = xs.reduce((a, [, w]) => a + w, 0);
    let r = rnd() * total;
    for (const [v, w] of xs) {
      r -= w;
      if (r <= 0) return v;
    }
    return xs[xs.length - 1][0];
  };
  const addSym = (id: string, p: number) => {
    if (chance(p)) draft.symptoms.add(id);
  };

  let moodP = 0.3;
  let moods: ReadonlyArray<readonly [string, number]> = [["entspannt", 40], ["strahlend", 30], ["kuschelig", 30]];
  let energyP = 0.5;
  let energyPool: readonly number[] = [3, 4];
  let painPool: readonly number[] | null = null;
  let painP = 0;
  let sexP = 0.1;
  let libidoP = 0.25;
  let libidoW: ReadonlyArray<readonly [Libido, number]> = [["normal", 60], ["high", 20], ["low", 20]];

  switch (tag) {
    case "menses":
      if (idx <= 1) {
        addSym("kraempfe", 0.78);
        addSym("rueckenschmerzen", 0.35);
        addSym("muedigkeit", 0.45);
        addSym("kopfschmerzen", 0.2);
        painPool = [3, 4, 4, 5];
        painP = 0.85;
      } else {
        addSym("kraempfe", 0.3);
        addSym("muedigkeit", 0.28);
        addSym("rueckenschmerzen", 0.18);
        painPool = [1, 2, 2, 3];
        painP = 0.5;
      }
      moodP = 0.7;
      moods = [["muede", 40], ["kuschelig", 30], ["traurig", 15], ["gereizt", 15]];
      energyP = 0.75;
      energyPool = idx <= 1 ? [1, 2, 2] : [2, 3, 3];
      sexP = mode === "pill" ? 0.05 : 0.03;
      libidoW = [["low", 55], ["normal", 40], ["high", 5]];
      break;
    case "follicular":
      addSym("akne", 0.06);
      addSym("kopfschmerzen", 0.05);
      moodP = 0.45;
      moods = [["entspannt", 40], ["strahlend", 40], ["kuschelig", 20]];
      energyPool = [3, 4, 4];
      if (chance(0.35)) draft.discharge = pick(["trocken", "klebrig", "cremig"]);
      sexP = 0.12;
      break;
    case "ovulation":
      addSym("blaehbauch", 0.1);
      moodP = 0.65;
      moods = [["strahlend", 55], ["entspannt", 35], ["kuschelig", 10]];
      energyP = 0.7;
      energyPool = [4, 5, 5];
      if (chance(0.8)) draft.discharge = pick(["eiweiss", "eiweiss", "waessrig"]);
      sexP = 0.34;
      libidoP = 0.55;
      libidoW = [["high", 60], ["normal", 38], ["low", 2]];
      break;
    case "luteal":
      addSym("blaehbauch", 0.12);
      addSym("heisshunger", 0.12);
      moodP = 0.4;
      moods = [["entspannt", 45], ["kuschelig", 35], ["muede", 20]];
      energyPool = [3, 3, 4];
      if (chance(0.4)) draft.discharge = pick(["cremig", "klebrig"]);
      sexP = 0.1;
      break;
    case "pms":
      addSym("heisshunger", 0.5);
      addSym("blaehbauch", 0.45);
      addSym("brustspannen", 0.4);
      addSym("muedigkeit", 0.32);
      addSym("akne", 0.28);
      addSym("schlaflos", 0.22);
      painPool = [1, 2, 2, 3];
      painP = 0.2;
      moodP = 0.75;
      moods = [["gereizt", 35], ["muede", 30], ["traurig", 20], ["kuschelig", 15]];
      energyP = 0.65;
      energyPool = [2, 2, 3];
      if (chance(0.35)) draft.discharge = "klebrig";
      sexP = 0.05;
      libidoW = [["low", 50], ["normal", 45], ["high", 5]];
      break;
    case "pillStart":
      addSym("brustspannen", 0.24);
      addSym("uebelkeit", 0.1);
      addSym("kopfschmerzen", 0.14);
      moodP = 0.3;
      energyPool = [3, 3, 4];
      sexP = 0.12;
      break;
    case "pillCalm":
      addSym("kopfschmerzen", 0.05);
      addSym("muedigkeit", 0.07);
      addSym("blaehbauch", 0.05);
      moodP = 0.32;
      energyPool = [3, 4, 4];
      if (chance(0.15)) draft.discharge = pick(["trocken", "cremig", "klebrig"]);
      sexP = 0.15;
      break;
    case "pillBreak":
      addSym("muedigkeit", 0.12);
      addSym("kopfschmerzen", 0.1);
      moodP = 0.3;
      moods = [["muede", 35], ["entspannt", 35], ["kuschelig", 30]];
      energyPool = [3, 3];
      sexP = 0.08;
      break;
  }

  if (chance(moodP)) draft.moods.add(pickW(moods));
  if (draft.moods.size > 0 && chance(0.12)) draft.moods.add(pickW(moods));
  if (chance(energyP)) draft.energy = pick(energyPool);
  if (painPool && chance(painP)) draft.pain = pick(painPool);

  const sexToday = chance(sexP);
  if (sexToday) {
    if (mode === "pill") {
      draft.sex.add(chance(0.72) ? "sex_geschuetzt" : "sex_ungeschuetzt");
      if (chance(0.3)) draft.sex.add("kondom");
    } else {
      // Ohne Pille: überwiegend Kondom, außerhalb der fruchtbaren Tage manchmal ohne
      if (tag !== "ovulation" && chance(0.25)) draft.sex.add("sex_ungeschuetzt");
      else {
        draft.sex.add("sex_geschuetzt");
        draft.sex.add("kondom");
      }
    }
    if (chance(0.7)) draft.sex.add("orgasmus");
    draft.libido = chance(0.7) ? pickW([["high", 45], ["normal", 50], ["low", 5]] as const) : null;
  } else if (chance(0.025)) {
    draft.sex.add("solo");
    if (chance(0.8)) draft.sex.add("orgasmus");
  }
  if (draft.libido === null && chance(libidoP)) draft.libido = pickW(libidoW);

  if (chance(0.09)) draft.note = pick(NOTES);
}

function flowFor(k: number, len: number, rnd: () => number): FlowIntensity {
  if (len <= 2) return "light";
  const base: FlowIntensity[] = ["medium", "heavy", "medium", "light", "spotting", "spotting"];
  if (k === 0 && rnd() < 0.4) return "light";
  if (k === 1 && rnd() < 0.3) return "medium";
  return base[Math.min(k, base.length - 1)];
}

function finish(drafts: Map<string, Draft>, today: string): DailyLogRow[] {
  const rows: DailyLogRow[] = [];
  for (const date of [...drafts.keys()].sort()) {
    if (date > today) continue;
    const d = drafts.get(date) as Draft;
    const empty =
      d.symptoms.size === 0 &&
      d.moods.size === 0 &&
      !d.discharge &&
      !d.note &&
      d.energy === null &&
      d.pain === null &&
      d.pill === null &&
      d.sex.size === 0 &&
      d.libido === null;
    if (empty) continue;
    rows.push({
      date,
      symptoms: [...d.symptoms],
      moods: [...d.moods],
      discharge: d.discharge,
      note: d.note,
      energy_level: d.energy,
      pain_level: d.pain,
      pill_status: d.pill,
      sex_activities: sexActivities().map((a) => a.id).filter((id) => d.sex.has(id)), // Reihenfolge wie im Katalog
      libido: d.libido,
      updated_at: iso(date, "21"),
    });
  }
  return rows;
}

function baseProfile(patch: Partial<Profile>): Profile {
  return {
    ...DEFAULT_APP_PROFILE,
    display_name: "",
    onboarding_completed: true,
    reminder_prefs: { ...DEFAULT_REMINDER_PREFS },
    updated_at: iso("2026-01-01"),
    ...patch,
  };
}

function periodRows(flows: Map<string, FlowIntensity>, today: string): PeriodDayRow[] {
  return [...flows.keys()]
    .filter((d) => d <= today)
    .sort()
    .map((date) => ({ date, flow_intensity: flows.get(date) as FlowIntensity, created_at: iso(date) }));
}

/** Pillen-Demo: 9 vollständige 21+7-Blister + der laufende (heute Tag 14). */
function buildPill(today: string): LocalSnapshot {
  const rnd = mulberry32(2025_09);
  const currentStart = addDays(today, -(DEMO_PACK_DAY_TODAY - 1));
  const packStart = addDays(currentStart, -28 * DEMO_PAST_BLISTERS);
  const dayAt = (b: number, i: number) => addDays(packStart, b * 28 + i);

  // Abbruchblutungen: Start am 2./3. Pausentag, 3–5 Tage; eine sehr leichte, eine längere, eine läuft in den nächsten Blister
  const flows = new Map<string, FlowIntensity>();
  for (let b = 0; b < DEMO_PAST_BLISTERS; b++) {
    let start = rnd() < 0.6 ? 22 : 23;
    let len = rnd() < 0.3 ? 3 : rnd() < 0.55 ? 4 : 5;
    if (b === 3) len = 2; // sehr leichte Pause
    if (b === 6) len = 6;
    if (b === 5) {
      start = 24;
      len = 5; // läuft in den nächsten Blister hinein
    }
    for (let k = 0; k < len; k++) flows.set(addDays(dayAt(b, start), k), flowFor(k, len, rnd));
  }
  // Zwischenblutung nach vergessener Pille (Blister 5, Tag 10–11)
  flows.set(dayAt(4, 9), "spotting");
  flows.set(dayAt(4, 10), "spotting");

  const forcedMissed = new Set([dayAt(2, 11), dayAt(4, 8), dayAt(6, 15)]);
  const forcedLate = new Set([dayAt(1, 3), dayAt(3, 17), dayAt(5, 6), dayAt(7, 12), dayAt(8, 2)]);

  const bleedIdx = new Map<string, number>();
  const sorted = [...flows.keys()].sort();
  let prev: string | null = null;
  let run = 0;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 0;
    bleedIdx.set(d, run);
    prev = d;
  }

  const drafts = new Map<string, Draft>();
  for (let b = 0; b <= DEMO_PAST_BLISTERS; b++) {
    for (let i = 0; i < 28; i++) {
      const date = dayAt(b, i);
      if (date > today) break;
      const draft = newDraft();
      const isActive = i < 21;
      const bleeding = bleedIdx.has(date);
      const tag: Tag = bleeding ? "menses" : isActive ? (i < 5 ? "pillStart" : "pillCalm") : "pillBreak";
      emitDay("pill", tag, bleedIdx.get(date) ?? 0, rnd, draft);

      if (isActive && date !== today) {
        const daysAgo = diffDays(date, today);
        const r = rnd();
        if (forcedMissed.has(date)) draft.pill = "missed";
        else if (forcedLate.has(date)) draft.pill = "late";
        else if (daysAgo > 12 && r < 0.03) draft.pill = "late";
        else if (daysAgo > 12 && r < 0.045) draft.pill = null; // mal nicht eingetragen
        else draft.pill = "taken";
      }
      drafts.set(date, draft);
    }
  }

  const pill: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart, reminderEnabled: true, reminderTime: "21:00" };
  return {
    profile: baseProfile({ avg_cycle_length: 28, avg_period_length: 4, pill_prefs: pill }),
    periodDays: periodRows(flows, today),
    dailyLogs: finish(drafts, today),
    notes: [],
  };
}

/** Zyklus-Demo: 8 abgeschlossene Zyklen (einer davon 52 Tage lang) + der laufende (heute Zyklustag 12). */
function buildCycle(today: string, calm: boolean): LocalSnapshot {
  const rnd = mulberry32(2025_12);
  const runningStart = addDays(today, -(DEMO_CYCLE_DAY_TODAY - 1));
  const flows = new Map<string, FlowIntensity>();
  const drafts = new Map<string, Draft>();

  const lens = [Infinity, ...DEMO_CYCLE_LENGTHS.map((n) => (calm && n === 52 ? 29 : n))]; // [laufend, neuester … ältester]
  let start = runningStart;
  for (let c = 0; c < lens.length; c++) {
    const len = lens[c];
    const pl = DEMO_PERIOD_LENGTHS[c];
    const cycleLen = Number.isFinite(len) ? len : 28; // laufender Zyklus wird mit 28 Tagen erwartet
    const ovDay = cycleLen - 14;
    for (let d = 1; d <= cycleLen; d++) {
      const date = addDays(start, d - 1);
      if (date > today) break;
      let tag: Tag;
      if (d <= pl) {
        tag = "menses";
        flows.set(date, flowFor(d - 1, pl, rnd));
      } else if (d >= ovDay - 2 && d <= ovDay + 1) tag = "ovulation";
      else if (d > cycleLen - 5) tag = "pms";
      else if (d < ovDay - 2) tag = "follicular";
      else tag = "luteal";
      const draft = newDraft();
      emitDay("cycle", tag, d - 1, rnd, draft);
      drafts.set(date, draft);
    }
    if (c + 1 < lens.length) start = addDays(start, -lens[c + 1]);
  }

  return {
    profile: baseProfile({ avg_cycle_length: 28, avg_period_length: 5, pill_prefs: { ...DEFAULT_PILL_PREFS, enabled: false, packStart: null } }),
    periodDays: periodRows(flows, today),
    dailyLogs: finish(drafts, today),
    notes: [],
  };
}

/**
 * Deterministischer Demo-Datensatz („9 Monate“) für `mode`, relativ zu `today` (YYYY-MM-DD).
 * Rein und ohne Nebenwirkungen: gleicher Aufruf → gleiche Daten.
 * `calm`: ohne den 52-Tage-Ausreißer, damit die Ausprobier-Seite nicht mit Rückfragen beginnt.
 */
export function buildDemoSnapshot(mode: DemoMode, today: string, lang: Lang = "de", calm = false): LocalSnapshot {
  return translateDemoNotes(mode === "pill" ? buildPill(today) : buildCycle(today, calm), lang);
}

/** Ersetzt nur unveränderte Demo-Notizen durch ihre Fassung in `lang`; eigene Eingaben bleiben stehen. */
export function translateDemoNotes(snapshot: LocalSnapshot, lang: Lang): LocalSnapshot {
  const to = dictOf(lang).demo.notes;
  const index = new Map(LANGS.flatMap((l) => dictOf(l).demo.notes.map((note, i) => [note, i] as const)));
  return {
    ...snapshot,
    dailyLogs: snapshot.dailyLogs.map((l) => (l.note !== null && index.has(l.note) ? { ...l, note: to[index.get(l.note)!] } : l)),
  };
}
