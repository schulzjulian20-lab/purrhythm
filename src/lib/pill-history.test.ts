import { describe, expect, it } from "vitest";
import { addDays, buildCycles, groupPeriods } from "./cycle-engine";
import { DEFAULT_PILL_PREFS, computePillDay, type PillPrefs, type PillStatus } from "./pill";
import { buildBlisterHistory, buildCurrentBlister, cycleDetailSummary, pillAdherenceStats } from "./pill-history";
import type { DailyLogRow, PeriodDayRow } from "./types";

const TODAY = "2026-12-21";
const prefs = (regimen: PillPrefs["regimen"] = "21+7", packStart = "2026-10-05"): PillPrefs => ({
  ...DEFAULT_PILL_PREFS,
  enabled: true,
  regimen,
  packStart,
});
const log = (date: string, extra: Partial<DailyLogRow> = {}): DailyLogRow => ({
  date,
  symptoms: [],
  moods: [],
  discharge: null,
  note: null,
  updated_at: "2026-12-21T00:00:00.000Z",
  ...extra,
});
const pillLog = (date: string, status: PillStatus, extra: Partial<DailyLogRow> = {}) => log(date, { pill_status: status, ...extra });
const period = (date: string): PeriodDayRow => ({ date, flow_intensity: "medium", created_at: "2026-12-21T00:00:00.000Z" });
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe("buildCurrentBlister", () => {
  it("liefert 28 Plätze mit Pause, heute und Zukunft (21+7)", () => {
    const p = prefs("21+7", "2026-12-10"); // heute = Tag 12
    const slots = buildCurrentBlister(p, [period("2026-12-25")], [pillLog("2026-12-20", "taken", { symptoms: ["kraempfe", "akne"] })], TODAY);
    expect(slots).toHaveLength(28);
    expect(slots[0]).toMatchObject({ date: "2026-12-10", packDay: 1, isBreak: false });
    expect(slots.filter((s) => s.isBreak)).toHaveLength(7);
    expect(slots[21].isBreak).toBe(true);
    expect(slots[20].isBreak).toBe(false);
    const todaySlot = slots.find((s) => s.isToday)!;
    expect(todaySlot).toMatchObject({ date: TODAY, packDay: 12, isFuture: false });
    expect(slots.filter((s) => s.isFuture)).toHaveLength(16);
    expect(slots[10]).toMatchObject({ date: "2026-12-20", pillStatus: "taken", symptomCount: 2, hasPeriod: false });
    expect(slots.find((s) => s.date === "2026-12-25")).toMatchObject({ hasPeriod: true, isFuture: true });
  });

  it("24+4 hat 4 und 28 durch hat keine Pausen-Plätze", () => {
    expect(buildCurrentBlister(prefs("24+4", "2026-12-10"), [], [], TODAY).filter((s) => s.isBreak)).toHaveLength(4);
    const nonstop = buildCurrentBlister(prefs("28", "2026-12-10"), [], [], TODAY);
    expect(nonstop).toHaveLength(28);
    expect(nonstop.some((s) => s.isBreak)).toBe(false);
  });

  it("ist leer ohne Pille oder Startdatum", () => {
    expect(buildCurrentBlister(DEFAULT_PILL_PREFS, [], [], TODAY)).toEqual([]);
    expect(buildCurrentBlister({ ...prefs(), packStart: null }, [], [], TODAY)).toEqual([]);
  });

  it("wechselt nahtlos in den nächsten Blister", () => {
    const p = prefs("21+7", "2026-11-23"); // 28 Tage später = 21.12. → Tag 1 des neuen Blisters
    const slots = buildCurrentBlister(p, [], [], TODAY);
    expect(slots[0]).toMatchObject({ date: TODAY, packDay: 1, isToday: true });
  });
});

describe("buildBlisterHistory", () => {
  it("startet am frühesten Datenpunkt, neuester Blister zuerst, ohne Daten leer", () => {
    const p = prefs();
    expect(buildBlisterHistory(p, [], [], TODAY)).toEqual([]);
    expect(buildBlisterHistory(DEFAULT_PILL_PREFS, [period("2026-12-01")], [], TODAY)).toEqual([]);

    const logs = [pillLog("2026-11-10", "taken"), pillLog("2026-12-02", "late")];
    const h = buildBlisterHistory(p, [period("2026-12-01")], logs, TODAY);
    // Blister-Starts: 05.10. · 02.11. · 30.11. · 28.12.? → laufender beginnt 30.11., der mit 10.11. ab 02.11.
    expect(h.map((b) => b.start)).toEqual(["2026-11-30", "2026-11-02"]);
    expect(h[0].isCurrent).toBe(true);
    expect(h[1].isCurrent).toBe(false);
    expect(h.every((b) => b.slots.length === 28)).toBe(true);
    expect(h[0].end).toBe("2026-12-27");
    expect(computePillDay(p, TODAY)!.currentPackStart).toBe("2026-11-30");
  });

  it("wertet Blutung, Einnahme und Top-Symptome je Blister aus und kürzt auf maxBlisters", () => {
    const p = prefs("21+7", "2026-11-30");
    const logs = [
      pillLog("2026-11-30", "taken", { symptoms: ["kraempfe"] }),
      pillLog("2026-12-01", "late", { symptoms: ["kraempfe", "akne"] }),
      pillLog("2026-12-02", "missed", { symptoms: ["akne"] }),
      pillLog("2026-12-03", "taken", { symptoms: ["kraempfe"] }),
    ];
    const h = buildBlisterHistory(p, [period("2026-12-05"), period("2026-12-06")], logs, TODAY);
    expect(h).toHaveLength(1);
    const b = h[0];
    expect(b.bleedingDays).toBe(2);
    expect(b.bleedingDates).toEqual(["2026-12-05", "2026-12-06"]);
    expect(b.stats).toMatchObject({ taken: 2, late: 1, missed: 1 });
    expect(b.stats.activeDays).toBeGreaterThan(0);
    expect(b.topSymptoms).toEqual([
      { id: "kraempfe", days: 3 },
      { id: "akne", days: 2 },
    ]);
    expect(b.hasData).toBe(true);

    const many = buildBlisterHistory(prefs("21+7", "2026-01-05"), [period("2026-01-05")], [], TODAY, 3);
    expect(many).toHaveLength(3);
    expect(many[0].isCurrent).toBe(true);
  });
});

describe("pillAdherenceStats", () => {
  it("meldet ohne Pillen-Log freundlich nichts (kein 0 %)", () => {
    const s = pillAdherenceStats(prefs(), [period("2026-12-01")], [log("2026-12-02", { symptoms: ["akne"] })], TODAY);
    expect(s.hasLogs).toBe(false);
    expect(s.onTimeRate).toBeNull();
    expect(s.takenRate).toBeNull();
    expect(s.streak).toBe(0);
    expect(s.logged).toBe(0);
  });

  it("zählt erst ab dem ersten Pillen-Log und liefert Prozent & Serie", () => {
    const p = prefs("21+7", "2026-11-30"); // Tag 1 = 30.11.
    // Logs: 03.12. taken, 04.12. late, 05.12. missed, 06.12.–20.12. taken (15 Tage), heute offen
    const logs = [
      pillLog("2026-12-03", "taken"),
      pillLog("2026-12-04", "late"),
      pillLog("2026-12-05", "missed"),
      ...days("2026-12-06", 15).map((d) => pillLog(d, "taken")),
    ];
    const s = pillAdherenceStats(p, [], logs, TODAY);
    expect(s.firstLogDate).toBe("2026-12-03");
    expect(s.taken).toBe(16);
    expect(s.late).toBe(1);
    expect(s.missed).toBe(1);
    expect(s.logged).toBe(18);
    expect(s.onTimeRate).toBe(Math.round((16 / 18) * 100));
    expect(s.takenRate).toBe(Math.round((17 / 18) * 100));
    // 30.11. + 21 = Pause ab 21.12.; heute (21.12.) ist Pause → Serie 15 Tage bis 20.12.
    expect(s.streak).toBe(15);
  });

  it("unterbricht die Serie bei verspätet/vergessen/fehlendem Eintrag; Pausentage überspringen sie", () => {
    const p = prefs("21+7", "2026-12-01");
    // heute 21.12. = Tag 21 (aktiv), noch kein Eintrag → unterbricht nicht
    const logs = [pillLog("2026-12-17", "late"), ...days("2026-12-18", 3).map((d) => pillLog(d, "taken"))];
    const s = pillAdherenceStats(p, [], logs, TODAY);
    expect(s.streak).toBe(3);
    expect(s.unlogged).toBe(0);

    const withGap = pillAdherenceStats(p, [], [pillLog("2026-12-12", "taken"), pillLog("2026-12-15", "taken"), pillLog("2026-12-20", "taken")], TODAY);
    expect(withGap.streak).toBe(1);
    expect(withGap.unlogged).toBeGreaterThan(0);

    // Pausentage überspringen die Serie nicht: Blister 1 endet 21.12., heute (28.12.) Tag 28 = Pause
    const brk = pillAdherenceStats(p, [], [...days("2026-12-19", 3).map((d) => pillLog(d, "taken"))], "2026-12-29");
    expect(brk.streak).toBe(3);
  });

  it("Pausen-Blutung: Ø Blutungstage in der Pause (21+7)", () => {
    const p = prefs("21+7", "2026-09-01");
    // Blister: 01.09. (Pause ab 22.09.), 29.09. (Pause ab 20.10.), 27.10. (Pause ab 17.11.), 24.11. (Pause ab 15.12. — am 21.12. noch nicht abgeschlossen)
    const per = [...days("2026-09-23", 4), ...days("2026-10-21", 5), ...days("2026-11-18", 3)].map(period);
    const s = pillAdherenceStats(p, per, [log("2026-09-01", { symptoms: ["akne"] })], TODAY);
    expect(s.bleeding.kind).toBe("break");
    expect(s.bleeding.blisters).toBe(3);
    expect(s.bleeding.totalDays).toBe(12);
    expect(s.bleeding.avgDays).toBe(4);
  });

  it("zählt die laufende Pause erst, wenn sie samt Nachlauf vorbei ist (kein zu früh sinkender Ø)", () => {
    const p = prefs("21+7", "2026-12-01"); // Pause ab 22.12.
    const per = days("2026-12-23", 4).map(period);
    const early = pillAdherenceStats(p, [], [log("2026-12-01", { symptoms: ["akne"] })], "2026-12-23");
    expect(early.bleeding.blisters).toBe(0);
    expect(early.bleeding.avgDays).toBeNull();
    const mid = pillAdherenceStats(p, days("2026-12-23", 1).map(period), [log("2026-12-01")], "2026-12-24");
    expect(mid.bleeding.avgDays).toBeNull();
    const done = pillAdherenceStats(p, per, [log("2026-12-01")], "2026-12-31");
    expect(done.bleeding).toMatchObject({ blisters: 1, totalDays: 4, avgDays: 4 });
  });

  it("rechnet nichts vor dem eingetragenen Pillenstart (keine Blister davor, kein falscher Pausen-Ø)", () => {
    const p = prefs("21+7", "2026-12-10");
    const before = [period("2026-11-02"), period("2026-11-03"), log("2026-11-15", { symptoms: ["akne"] })];
    const hist = buildBlisterHistory(p, before.filter((x): x is PeriodDayRow => "flow_intensity" in x), before.filter((x): x is DailyLogRow => "symptoms" in x), TODAY);
    expect(hist.map((b) => b.start)).toEqual(["2026-12-10"]);
    const a = pillAdherenceStats(p, [period("2026-11-02")], [log("2026-11-15")], TODAY);
    expect(a.bleeding.blisters).toBe(0);
    expect(a.bleeding.avgDays).toBeNull();
  });

  it("28 durch: Zwischenblutungen je abgeschlossenem Blister", () => {
    const p = prefs("28", "2026-10-01");
    const per = [...days("2026-10-10", 2), ...days("2026-11-15", 1)].map(period);
    const s = pillAdherenceStats(p, per, [log("2026-10-02")], TODAY);
    expect(s.bleeding.kind).toBe("breakthrough");
    expect(s.bleeding.blisters).toBe(2); // 01.10.–28.10. und 29.10.–25.11.; 26.11. läuft noch
    expect(s.bleeding.totalDays).toBe(3);
    expect(s.bleeding.avgDays).toBe(1.5);
  });

  it("ist ohne aktive Pille leer", () => {
    const s = pillAdherenceStats(DEFAULT_PILL_PREFS, [], [], TODAY);
    expect(s.hasLogs).toBe(false);
    expect(s.bleeding.avgDays).toBeNull();
  });
});

describe("cycleDetailSummary", () => {
  const per = [...days("2026-10-01", 5), ...days("2026-10-29", 4), ...days("2026-11-27", 5)].map(period);
  const cycles = buildCycles(groupPeriods(per));

  it("fasst Symptome, Stimmungen, Energie & Schmerz eines Zyklus zusammen", () => {
    const logs = [
      log("2026-10-02", { symptoms: ["kraempfe", "kopfschmerzen"], moods: ["muede"], energy_level: 2, pain_level: 4 }),
      log("2026-10-03", { symptoms: ["kraempfe"], moods: ["muede", "kuschelig"], energy_level: 3, pain_level: 3 }),
      log("2026-10-20", { symptoms: ["akne"], moods: ["gereizt"] }),
      log("2026-10-29", { symptoms: ["kraempfe"], moods: ["traurig"] }), // schon nächster Zyklus
    ];
    const d = cycleDetailSummary(cycles[0], logs);
    expect(d.start).toBe("2026-10-01");
    expect(d.end).toBe("2026-10-28");
    expect(d.length).toBe(28);
    expect(d.periodLength).toBe(5);
    expect(d.running).toBe(false);
    expect(d.loggedDays).toBe(3);
    expect(d.topSymptoms[0]).toEqual({ id: "kraempfe", days: 2 });
    expect(d.topSymptoms.map((s) => s.id)).toEqual(["kraempfe", "akne", "kopfschmerzen"]);
    expect(d.topMoods[0]).toEqual({ id: "muede", days: 2 });
    expect(d.avgEnergy).toBe(2.5);
    expect(d.avgPain).toBe(3.5);
  });

  it("behandelt den laufenden Zyklus (offenes Ende) und leere Zyklen", () => {
    const running = cycleDetailSummary(cycles[2], [log("2026-12-10", { symptoms: ["akne"] })]);
    expect(running.running).toBe(true);
    expect(running.end).toBeNull();
    expect(running.length).toBeNull();
    expect(running.topSymptoms).toEqual([{ id: "akne", days: 1 }]);
    const none = cycleDetailSummary(cycles[1], []);
    expect(none.loggedDays).toBe(0);
    expect(none.topSymptoms).toEqual([]);
    expect(none.avgEnergy).toBeNull();
    expect(none.avgPain).toBeNull();
  });
});
