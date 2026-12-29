import { describe, expect, it } from "vitest";
import { addDays } from "./cycle-engine";
import { dayMap, dayMapKind, dayTags } from "./day-map";
import { MAX_CUSTOM_DAYS, presetRange, rangeLength } from "./insights";
import type { PillDayInfo } from "./pill";
import type { DailyLogRow } from "./types";

const T = "2026-12-21"; // Montag

describe("Punktkarte", () => {
  it("wählt die Anordnung nach Länge", () => {
    expect(dayMapKind(presetRange(30, T))).toBe("weeks");
    expect(dayMapKind(presetRange(90, T))).toBe("columns");
    expect(dayMapKind(presetRange(365, T))).toBe("months");
  });

  it.each([1, 7, 30, 42, 43, 90, 184, 185, 365, MAX_CUSTOM_DAYS])("%i Tage: jeder Tag genau ein eigener Platz im Raster", (n) => {
    const r = presetRange(n, T);
    const m = dayMap(r);
    expect(m.cells).toHaveLength(rangeLength(r));
    expect(new Set(m.cells.map((c) => `${c.col}/${c.row}`)).size).toBe(n);
    for (const c of m.cells) {
      expect(c.col).toBeGreaterThanOrEqual(0);
      expect(c.col).toBeLessThan(m.cols);
      expect(c.row).toBeGreaterThanOrEqual(0);
      expect(c.row).toBeLessThan(m.rows);
    }
  });

  it("Wochenspalten: Montag oben, heute (Montag) beginnt eine neue Spalte", () => {
    const m = dayMap(presetRange(90, T));
    const at = (iso: string) => m.cells.find((c) => c.iso === iso);
    expect(at(T)).toEqual({ iso: T, col: m.cols - 1, row: 0 });
    expect(at(addDays(T, -1))).toEqual({ iso: addDays(T, -1), col: m.cols - 2, row: 6 });
  });

  it("Monatszeilen: Spalte ist der Kalendertag, auch über den Jahreswechsel", () => {
    const m = dayMap(presetRange(365, T));
    expect(m.months.map((x) => x.key)).toHaveLength(13);
    expect(m.cells[0]).toEqual({ iso: "2025-12-22", col: 21, row: 0 });
    expect(m.cells.find((c) => c.iso === "2026-01-01")).toEqual({ iso: "2026-01-01", col: 0, row: 1 });
  });

  it("Monatsabschnitte decken die Achse lückenlos ab", () => {
    const m = dayMap(presetRange(90, T));
    expect(m.months.map((x) => x.key)).toEqual(["2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(m.months.reduce((n, x) => n + x.span, 0)).toBe(m.cols);
  });
});

describe("Tags einer Trefferzeile", () => {
  const log = (extra: Partial<DailyLogRow>) => ({ date: T, symptoms: [], moods: [], sex_activities: [], ...extra }) as unknown as DailyLogRow;

  it("Zyklus, dann Sex mit Kurznamen, dann Symptome", () => {
    const { tags, more } = dayTags({ kind: "period", log: log({ sex_activities: ["sex_geschuetzt"], symptoms: ["kraempfe"] }) });
    expect(tags.map((t) => t.label)).toEqual(["Periode", "Geschützt", "Krämpfe"]);
    expect(more).toBe(0);
  });

  it("fasst ab der Grenze zusammen", () => {
    const { tags, more } = dayTags({ kind: "period", log: log({ symptoms: ["kraempfe", "akne", "uebelkeit"] }) }, 2);
    expect(tags.map((t) => t.label)).toEqual(["Periode", "Krämpfe"]);
    expect(more).toBe(2);
  });

  it("Pillenpause als Tag (auch rückwirkend, auch zusammen mit Periode); Prognosen sind keine Tags", () => {
    const brk = { isBreak: true } as unknown as PillDayInfo;
    expect(dayTags({ kind: "none", pill: brk }).tags.map((t) => t.label)).toEqual(["Pillenpause"]);
    expect(dayTags({ kind: "period", pill: brk }).tags.map((t) => t.label)).toEqual(["Periode", "Pillenpause"]);
    expect(dayTags({ kind: "fertile" })).toEqual({ tags: [], more: 0 });
    expect(dayTags({ kind: "predicted-period" })).toEqual({ tags: [], more: 0 });
  });

  it("Tag ohne Besonderheiten hat keine Tags", () => {
    expect(dayTags({ kind: "none" })).toEqual({ tags: [], more: 0 });
  });
});
