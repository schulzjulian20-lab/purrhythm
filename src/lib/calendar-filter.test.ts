import { describe, expect, it } from "vitest";
import { activeSymptom, earliestData, matchesAll, matchesFilter, pillForFinder, summarize, type DayFacts } from "./calendar-filter";
import { addDays } from "./cycle-engine";
import { computePillDay, DEFAULT_PILL_PREFS, type PillDayInfo, type PillPrefs } from "./pill";
import type { DailyLogRow } from "./types";

const log = (p: Partial<DailyLogRow>): DailyLogRow => ({ date: "2026-12-01", symptoms: [], moods: [], discharge: null, note: null, updated_at: "", ...p });
const pill = (isBreak: boolean) => ({ isBreak }) as PillDayInfo;

describe("matchesFilter", () => {
  it("Periode folgt der Tagesart; Prognosen sind keine Filter mehr", () => {
    expect(matchesFilter("period", { kind: "period" })).toBe(true);
    expect(matchesFilter("period", { kind: "predicted-period" })).toBe(false);
    expect(matchesFilter("period", { kind: "none" })).toBe(false);
  });
  it("Pillenpause kommt direkt aus dem Blister, nicht aus der Tagesart (rückwirkend, auch mit Periode)", () => {
    expect(matchesFilter("pill-break", { kind: "none", pill: pill(true) })).toBe(true); // vergangener Tag: kind ist „none“
    expect(matchesFilter("pill-break", { kind: "none", pill: pill(false) })).toBe(false);
    expect(matchesFilter("pill-break", { kind: "pill-break" })).toBe(false); // ohne Blister-Info zählt die Art nicht
    expect(matchesAll(["period", "pill-break"], { kind: "period", pill: pill(true) })).toBe(true); // Abbruchblutung
    expect(matchesAll(["period", "pill-break"], { kind: "none", pill: pill(true) })).toBe(false);
  });
  it("Pille = aktive Einnahmetage, nicht die Pause", () => {
    expect(matchesFilter("pill", { kind: "none", pill: pill(false) })).toBe(true);
    expect(matchesFilter("pill", { kind: "none", pill: pill(true) })).toBe(false);
    expect(matchesFilter("pill", { kind: "none", pill: null })).toBe(false);
  });
  it("ein real eingetragener Pillenstatus zählt immer als Pillentag", () => {
    expect(matchesFilter("pill", { kind: "none", pill: null, log: log({ pill_status: "taken" }) })).toBe(true);
    expect(matchesFilter("pill", { kind: "none", pill: pill(true), log: log({ pill_status: "late" }) })).toBe(true);
    expect(matchesFilter("pill", { kind: "none", pill: pill(false), log: log({ pill_status: "missed" }) })).toBe(true); // Blister sagt Einnahmetag
    expect(matchesFilter("pill", { kind: "none", pill: pill(true), log: log({ pill_status: "missed" }) })).toBe(false);
  });
  it("Symptome kommen aus dem Tageseintrag", () => {
    expect(matchesFilter("symptoms", { kind: "none", log: log({ symptoms: ["kraempfe"] }) })).toBe(true);
    expect(matchesFilter("symptoms", { kind: "none", log: log({}) })).toBe(false);
  });
});

describe("Blister-Rückrechnung im Tage-Finder (Beispieldaten: 21+7, Daten beginnen nach dem Pillenstart)", () => {
  const prefs: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-01-10" };
  const calc = (iso: string) => computePillDay(prefs, iso);
  const earliest = earliestData("2026-03-07", "2026-02-06", "2026-02-01"); // ältester Eintrag zuletzt, Reihenfolge egal

  it("früheste Daten: Minimum aus Blisterstart, Periode und Eintrag; ohne Angabe null", () => {
    expect(earliest).toBe("2026-02-01");
    expect(earliestData(null, undefined, "2026-02-17")).toBe("2026-02-17");
    expect(earliestData(null, undefined)).toBeNull();
  });
  it("vor dem frühesten Datenpunkt gibt es keine Blister-Info, ab dort schon", () => {
    expect(pillForFinder("2026-01-31", earliest, calc)).toBeNull();
    expect(pillForFinder("2026-02-01", earliest, calc)).not.toBeNull();
    expect(pillForFinder("2026-02-01", null, calc)).toBeNull();
  });
  it("Pause und Pille rückwirkend: 21 Pillentage, dann 7 Tage Pause", () => {
    // Blister davor: 07.02.–27.02. Pille (Tag 1–21), 28.02.–06.03. Pause (Tag 22–28); davor der 10.01.-Blister: Pause 31.01.–06.02.
    expect(pillForFinder("2026-02-27", earliest, calc)).toMatchObject({ packDay: 21, isBreak: false });
    expect(pillForFinder("2026-02-28", earliest, calc)).toMatchObject({ packDay: 22, isBreak: true });
    expect(pillForFinder("2026-03-06", earliest, calc)).toMatchObject({ packDay: 28, isBreak: true });
    expect(pillForFinder("2026-03-07", earliest, calc)).toMatchObject({ packDay: 1, isBreak: false });
    const days = Array.from({ length: 37 }, (_, i) => addDays("2026-02-01", i)); // 01.02. … 09.03.
    const facts = (iso: string): DayFacts => ({ kind: iso >= "2026-03-01" && iso <= "2026-03-03" ? "period" : "none", pill: pillForFinder(iso, earliest, calc) });
    expect(summarize(["pill-break"], days, facts, "x").days).toBe(13); // 01.–06.02. (6 Tage) + 28.02.–06.03. (7 Tage)
    expect(summarize(["pill"], days, facts, "x").days).toBe(24); // 07.–27.02. (21 Tage) + 07.–09.03. (3 Tage)
    expect(summarize(["period", "pill-break"], days, facts, "x").days).toBe(3); // Periode in der Pause
  });
  it("Schema 28: es gibt nie eine Pillenpause", () => {
    const p28: PillPrefs = { ...prefs, regimen: "28" };
    const all = Array.from({ length: 40 }, (_, i) => addDays("2026-02-01", i));
    const hits = all.filter((iso) => matchesFilter("pill-break", { kind: "none", pill: computePillDay(p28, iso) }));
    expect(hits).toEqual([]);
    expect(matchesFilter("pill", { kind: "none", pill: computePillDay(p28, "2026-02-26") })).toBe(true);
  });
});

describe("mehrere Filter und Zusammenfassung", () => {
  const dates = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
  const logs: Record<string, DailyLogRow> = {
    "2026-12-01": log({ sex_activities: ["sex_geschuetzt", "kondom"] }),
    "2026-12-02": log({ sex_activities: ["sex_geschuetzt"] }),
    "2026-12-03": log({ sex_activities: ["sex_geschuetzt", "orgasmus"], symptoms: ["kraempfe"] }),
    "2026-12-04": log({ sex_activities: ["sex_ungeschuetzt"] }),
    "2026-12-05": log({ sex_activities: ["solo"] }),
  };
  const facts = (iso: string): DayFacts => ({ kind: iso <= "2026-12-02" ? "period" : "none", log: logs[iso] });
  const D = "im Dezember";

  it("andere Filter: nur Tage; ohne Treffer „Keine Einträge“", () => {
    expect(summarize(["period"], dates, facts, D).text).toBe("2 Tage im Dezember");
    expect(summarize(["symptoms"], dates, facts, D).text).toBe("1 Tag im Dezember");
    expect(summarize(["pill-break"], dates, facts, D).text).toBe("Keine Einträge im Dezember");
  });
  it("mehrere Filter = Schnittmenge", () => {
    expect(summarize(["period", "symptoms"], dates, facts, D).text).toBe("Keine Einträge im Dezember");
    expect(matchesAll([], { kind: "period" })).toBe(false);
  });
});

describe("Einzel-Symptom im Tage-Finder", () => {
  const day = (symptoms: string[]): DayFacts => ({ kind: "none", log: log({ symptoms }) });
  const facts = (iso: string): DayFacts =>
    ({
      "2026-12-01": day(["kopfschmerzen", "kraempfe"]),
      "2026-12-02": day(["kopfschmerzen"]),
      "2026-12-03": day(["kraempfe"]),
      "2026-12-04": day([]),
    })[iso] ?? { kind: "none" };
  const dates = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];

  it("ohne Auswahl zählt jedes Symptom, mit Auswahl nur genau dieses", () => {
    expect(matchesFilter("symptoms", day(["kraempfe"]))).toBe(true);
    expect(matchesFilter("symptoms", day(["kraempfe"]), null)).toBe(true);
    expect(matchesFilter("symptoms", day(["kraempfe"]), "kopfschmerzen")).toBe(false);
    expect(matchesFilter("symptoms", day(["kraempfe", "kopfschmerzen"]), "kopfschmerzen")).toBe(true);
    expect(matchesFilter("symptoms", { kind: "none" }, "kopfschmerzen")).toBe(false);
  });
  it("andere Filter ignorieren das Symptom", () => {
    expect(matchesFilter("period", { kind: "period" }, "kopfschmerzen")).toBe(true);
  });
  it("zählt die Tage live und nennt das Symptom im Text", () => {
    expect(summarize(["symptoms"], dates, facts, "im Dezember").days).toBe(3);
    const k = summarize(["symptoms"], dates, facts, "im Dezember", { id: "kopfschmerzen", label: "Kopfschmerzen" });
    expect(k.days).toBe(2);
    expect(k.text).toBe("2 Tage im Dezember · Kopfschmerzen");
    expect(summarize(["symptoms"], dates, facts, "im Dezember", { id: "kraempfe", label: "Krämpfe" }).days).toBe(2);
    expect(summarize(["symptoms"], dates, facts, "im Dezember", { id: "akne", label: "Akne" }).text).toBe("Keine Einträge im Dezember · Akne");
    expect(summarize(["symptoms"], ["2026-12-02"], facts, "im Dezember", { id: "kopfschmerzen", label: "Kopfschmerzen" }).text).toBe("1 Tag im Dezember · Kopfschmerzen");
  });
  it("ein Symptom wirkt nur beim Filter „Symptome“", () => {
    const p = summarize(["period"], ["2026-12-05"], () => ({ kind: "period" }), "im Dezember", { id: "akne", label: "Akne" });
    expect(p.text).toBe("1 Tag im Dezember");
  });
  it("die Einzelwahl gilt nur beim Filter „Symptome“ und solange das Symptom angeboten wird", () => {
    const offered = ["kopfschmerzen", "kraempfe"];
    expect(activeSymptom("symptoms", "kopfschmerzen", offered)).toBe("kopfschmerzen");
    expect(activeSymptom("symptoms", null, offered)).toBeNull();
    expect(activeSymptom("period", "kopfschmerzen", offered)).toBeNull(); // anderer Filter
    expect(activeSymptom("symptoms", "akne", offered)).toBeNull(); // im neuen Zeitraum 0× → zurück auf alle
    expect(activeSymptom("symptoms", "kopfschmerzen", [])).toBeNull();
  });
});
