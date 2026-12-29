import { describe, expect, it } from "vitest";
import { addDays } from "./cycle-engine";
import {
  bucketsOf,
  clampCustom,
  countPerBucket,
  delta,
  intimacyStats,
  MAX_CUSTOM_DAYS,
  monthsRange,
  presetRange,
  previousRange,
  rangeFor,
  rangeLength,
  symptomDays,
} from "./insights";
import type { DailyLogRow } from "./types";

const log = (date: string, extra: Partial<DailyLogRow> = {}): DailyLogRow =>
  ({ date, symptoms: [], moods: [], discharge: null, note: null, sex_activities: [], libido: null, energy_level: null, pain_level: null, ...extra }) as DailyLogRow;

const T = "2026-12-21";

describe("Zeiträume", () => {
  it("Preset: letzte N Tage inklusive heute", () => {
    const r = presetRange(30, T);
    expect(r).toEqual({ from: "2026-11-22", to: T });
    expect(rangeLength(r)).toBe(30);
  });

  it("Vergleichszeitraum ist gleich lang und schließt direkt davor an", () => {
    const r = presetRange(30, T);
    const p = previousRange(r);
    expect(rangeLength(p)).toBe(30);
    expect(addDays(p.to, 1)).toBe(r.from);
  });

  it("Eigener Zeitraum: ungültig, vertauscht, Zukunft, zu lang", () => {
    expect(clampCustom("", "2026-12-01", T)).toBeNull();
    expect(clampCustom("2026-12-10", "2026-12-01", T)).toBeNull();
    expect(clampCustom("2026-12-30", "2027-01-10", T)).toBeNull();
    expect(clampCustom("2026-12-01", "2027-03-01", T)).toEqual({ from: "2026-12-01", to: T });
    const long = clampCustom("2020-01-01", "2026-12-01", T)!;
    expect(rangeLength(long)).toBe(MAX_CUSTOM_DAYS);
    expect(long.to).toBe("2026-12-01");
  });

  it("12 Monate = genau 12 eindeutige Kalendermonate, kein doppelter Dezember", () => {
    const r = rangeFor("12m", T, null);
    expect(r).toEqual({ from: "2026-01-01", to: T });
    const months = bucketsOf(r).map((b) => b.from.slice(0, 7));
    expect(months).toHaveLength(12);
    expect(new Set(months).size).toBe(12);
    expect(months[0]).toBe("2026-01");
    expect(months[11]).toBe("2026-12");
    // über den Jahreswechsel: Februar 2027 → März 2026 … Februar 2027
    expect(rangeFor("12m", "2027-02-10", null)).toEqual({ from: "2026-03-01", to: "2027-02-10" });
    // Jahresanfang: 1.1. → Februar des Vorjahres bis heute
    expect(rangeFor("12m", "2027-01-01", null)).toEqual({ from: "2026-02-01", to: "2027-01-01" });
    expect(monthsRange(3, "2026-02-15")).toEqual({ from: "2025-12-01", to: "2026-02-15" });
  });

  it("Zeiträume folgen „heute“: über Mitternacht und Monatswechsel wandern sie mit", () => {
    expect(rangeFor("30d", "2026-12-21", null)).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    expect(rangeFor("30d", "2026-12-22", null)).toEqual({ from: "2026-11-23", to: "2026-12-22" });
    expect(rangeFor("12m", "2026-12-31", null).from).toBe("2026-01-01");
    expect(rangeFor("12m", "2027-01-01", null).from).toBe("2026-02-01"); // neuer Monat → Fenster rückt einen Monat weiter
  });

  it("rangeFor nimmt Standardwerte und den eigenen Zeitraum", () => {
    expect(rangeFor("3m", T, null)).toEqual(presetRange(90, T));
    expect(rangeFor("custom", T, { from: "2026-12-01", to: "2026-12-05" })).toEqual({ from: "2026-12-01", to: "2026-12-05" });
    expect(rangeFor("custom", T, null)).toEqual(presetRange(90, T));
  });
});

describe("Zeitscheiben", () => {
  const covers = (r: { from: string; to: string }) => {
    const bs = bucketsOf(r);
    expect(bs[0].from).toBe(r.from);
    expect(bs[bs.length - 1].to).toBe(r.to);
    for (let i = 1; i < bs.length; i++) expect(addDays(bs[i - 1].to, 1)).toBe(bs[i].from);
    return bs;
  };

  it("30 Tage: Wochenblöcke, neuester voll, ältester angeschnitten", () => {
    const bs = covers(presetRange(30, T));
    expect(bs.every((b) => b.unit === "week")).toBe(true);
    expect(bs).toHaveLength(5);
    expect(rangeLength(bs[4])).toBe(7);
    expect(rangeLength(bs[0])).toBe(2);
  });

  it("3 Monate: Kalendermonate, Ränder angeschnitten", () => {
    const bs = covers(presetRange(90, T));
    expect(bs.every((b) => b.unit === "month")).toBe(true);
    expect(bs.map((b) => b.from.slice(0, 7))).toEqual(["2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(bs[3]).toMatchObject({ from: "2026-12-01", to: T });
  });

  it("12 Monate über den Jahreswechsel", () => {
    const bs = covers(rangeFor("12m", "2027-02-10", null));
    expect(bs).toHaveLength(12);
    expect(bs[0].from).toBe("2026-03-01");
    expect(bs[11]).toMatchObject({ from: "2027-02-01", to: "2027-02-10" });
  });

  it("ein einzelner Tag ergibt genau eine Scheibe", () => {
    expect(covers({ from: T, to: T })).toHaveLength(1);
  });

  it("zählt Treffer je Scheibe", () => {
    const logs = [log("2026-12-02", { sex_activities: ["sex_geschuetzt"] }), log("2026-12-15", { sex_activities: ["solo"] }), log("2026-11-03", { sex_activities: ["sex_ungeschuetzt"] })];
    const out = countPerBucket(logs, presetRange(90, T), (l) => (l.sex_activities?.length ?? 0) > 0);
    expect(out.map((b) => b.count)).toEqual([0, 0, 1, 2]);
  });
});

describe("Intimität", () => {
  const logs = [
    log("2026-12-01", { sex_activities: ["sex_geschuetzt", "orgasmus"], libido: "high" }),
    log("2026-12-03", { sex_activities: ["sex_ungeschuetzt"], libido: "normal" }),
    log("2026-12-05", { sex_activities: ["kondom"] }),
    log("2026-12-07", { sex_activities: ["solo", "orgasmus"], libido: "low" }),
    log("2026-12-08", { libido: "high" }),
    log("2026-10-01", { sex_activities: ["sex_geschuetzt"] }), // außerhalb
  ];
  const s = intimacyStats(logs, { from: "2026-12-01", to: "2026-12-20" });

  it("zählt Tage mit Sex, geschützt/ungeschützt, Solo getrennt", () => {
    expect(s.partnerDays).toBe(3);
    expect(s.protectedDays).toBe(2); // geschützt + Kondom
    expect(s.unprotectedDays).toBe(1);
    expect(s.protectedDays + s.unprotectedDays).toBe(s.partnerDays);
    expect(s.soloDays).toBe(1);
    expect(s.anyDays).toBe(4);
    expect(s.condomDays).toBe(1);
    expect(s.orgasmDays).toBe(2);
  });

  it("verteilt die Lust", () => {
    expect(s.libido).toEqual({ low: 1, normal: 1, high: 2, days: 4 });
  });

  it("leer ohne Daten", () => {
    const e = intimacyStats([], presetRange(30, T));
    expect(e.anyDays).toBe(0);
    expect(e.libido.days).toBe(0);
  });
});

describe("Symptome & Vergleich", () => {
  it("Tage pro Symptom, häufigste zuerst, im Zeitraum", () => {
    const logs = [log("2026-12-01", { symptoms: ["kopf", "kopf", "mued"] }), log("2026-12-02", { symptoms: ["kopf"] }), log("2026-01-01", { symptoms: ["kopf"] })];
    expect(symptomDays(logs, { from: "2026-12-01", to: T })).toEqual([
      { symptom: "kopf", days: 2 },
      { symptom: "mued", days: 1 },
    ]);
  });

  it("delta", () => {
    expect(delta(0, 0)).toBeNull();
    expect(delta(5, 3)).toEqual({ dir: "up", n: 2 });
    expect(delta(1, 4)).toEqual({ dir: "down", n: 3 });
    expect(delta(2, 2)).toEqual({ dir: "same", n: 0 });
  });
});
