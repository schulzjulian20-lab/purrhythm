import { describe, expect, it } from "vitest";
import { addDays, groupPeriods } from "./cycle-engine";
import { daysFrom, lengthOf, onboardingDays, tapLastPeriod } from "./last-period";

const TODAY = "2026-12-28";
const dec = (...n: number[]) => n.map((d) => `2026-12-${String(d).padStart(2, "0")}`);
const taps = (...n: number[]) => dec(...n).reduce<string[]>((days, d) => tapLastPeriod(days, d, TODAY), []);

describe("Letzte Periode antippen", () => {
  it("der erste Tipp markiert nur diesen Tag, weitere verlängern lückenlos", () => {
    expect(taps(10)).toEqual(dec(10));
    expect(taps(10, 11, 12)).toEqual(dec(10, 11, 12));
    expect(taps(10, 15)).toEqual(dec(10, 11, 12, 13, 14, 15));
    expect(taps(10, 12, 9)).toEqual(dec(9, 10, 11, 12));
  });

  it("gewählte Tage lassen sich einzeln abwählen und wieder füllen", () => {
    expect(taps(10, 14, 14)).toEqual(dec(10, 11, 12, 13));
    expect(taps(10, 14, 12)).toEqual(dec(10, 11, 13, 14));
    expect(taps(10, 14, 12, 12)).toEqual(dec(10, 11, 12, 13, 14));
    expect(taps(10, 10)).toEqual([]);
  });

  it("ein früherer oder weit entfernter Tag ist ein neuer Start, die Zukunft zählt nicht", () => {
    expect(taps(10, 8)).toEqual(dec(8));
    expect(taps(10, 19)).toHaveLength(10);
    expect(taps(10, 20)).toEqual(dec(20));
    expect(taps(10, 29)).toEqual(dec(10));
  });

  it("aus einer Auswahl werden nie zwei Perioden", () => {
    const days = taps(10, 17, 12, 13, 14);
    expect(days).toEqual(dec(10, 11));
    expect(groupPeriods(days.map((date) => ({ date, flow_intensity: "medium", counts_as_period: true })))).toHaveLength(1);
  });
});

it("die Dauer folgt der Auswahl, außer sie ist noch offen", () => {
  expect(lengthOf(dec(10, 11, 12), TODAY, 5)).toBe(3);
  expect(lengthOf(daysFrom("2026-12-10", 6, TODAY), TODAY, 5)).toBe(6);
  expect(lengthOf(dec(10), TODAY, 5)).toBe(5);
  expect(lengthOf(dec(27, 28), TODAY, 5)).toBe(5);
  expect(lengthOf(daysFrom("2026-12-21", 8, TODAY), TODAY, 5)).toBe(8);
});

describe("Gespeicherte Tage", () => {
  it("genau die gewählten, nie nach heute", () => {
    expect(onboardingDays({ lastPeriodStart: "2026-12-26", lastPeriodDays: ["2026-12-26", "2026-12-28", "2026-12-29"], periodLength: 5 }, TODAY)).toEqual(dec(26, 28));
  });

  it("ohne einzelne Tage wie bisher aus Start und Dauer", () => {
    expect(onboardingDays({ lastPeriodStart: "2026-12-26", periodLength: 5 }, TODAY)).toEqual(dec(26, 27, 28));
    const past = onboardingDays({ lastPeriodStart: null, pastPeriodStarts: ["2026-11-01"], periodLength: 4 }, TODAY);
    expect(past).toEqual([0, 1, 2, 3].map((i) => addDays("2026-11-01", i)));
    expect(onboardingDays({ periodLength: 5 }, TODAY)).toEqual([]);
  });
});
