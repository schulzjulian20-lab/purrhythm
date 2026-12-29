import { describe, expect, it } from "vitest";
import { levelSeries, levelShare, levelTrend, levelWord, summarizeLevel } from "./levels";
import type { DailyLogRow } from "./types";

const log = (date: string, energy: number | null, pain: number | null): DailyLogRow => ({
  date,
  symptoms: [],
  moods: [],
  discharge: null,
  note: null,
  energy_level: energy,
  pain_level: pain,
  updated_at: "2026-01-01T00:00:00.000Z",
});

describe("Energie- & Schmerz-Skala", () => {
  const logs = [log("2026-12-01", 2, 4), log("2026-12-02", 4, 5), log("2026-12-03", null, 1), log("2026-11-20", 5, null)];

  it("berechnet Durchschnitt, Anzahl und starke Tage im Zeitraum", () => {
    expect(summarizeLevel(logs, "energy", "2026-12-01", "2026-12-31")).toEqual({ avg: 3, days: 2, high: 1 });
    expect(summarizeLevel(logs, "pain", "2026-12-01", "2026-12-31")).toEqual({ avg: 3.3, days: 3, high: 2 });
  });

  it("ignoriert leere, ungültige und Altdaten ohne Feld", () => {
    const old = { ...log("2026-12-05", null, null) } as Partial<DailyLogRow>;
    delete old.energy_level;
    delete old.pain_level;
    const bad = log("2026-12-06", 9, 0);
    expect(summarizeLevel([old as DailyLogRow, bad], "energy", "2026-12-01", "2026-12-31")).toEqual({ avg: null, days: 0, high: 0 });
  });

  it("liefert Trend, Wörter und Tagesreihe", () => {
    const cur = summarizeLevel(logs, "energy", "2026-12-01", "2026-12-31");
    const prev = summarizeLevel(logs, "energy", "2026-11-01", "2026-11-30");
    expect(levelTrend(cur, prev)).toBe(-2);
    expect(levelTrend(cur, { avg: null, days: 0, high: 0 })).toBeNull();
    expect(levelWord("energy", 5)).toBe("Voller Energie");
    expect(levelWord("pain", 1)).toBe("Leicht");
    expect(levelWord("pain", null)).toBe("");
    expect(levelSeries(logs, "pain", ["2026-11-30", "2026-12-01", "2026-12-03"])).toEqual([null, 4, 1]);
  });
});

describe("levelShare (Mond-Bogen)", () => {
  it("rechnet den Schnitt 1–5 in einen Füllanteil um und begrenzt ihn", () => {
    expect(levelShare(5)).toBe(1);
    expect(levelShare(2.5)).toBe(0.5);
    expect(levelShare(1)).toBe(0.2);
    expect(levelShare(null)).toBe(0);
    expect(levelShare(9)).toBe(1);
    expect(levelShare(-2)).toBe(0);
    expect(levelShare(Number.NaN)).toBe(0);
  });
});
