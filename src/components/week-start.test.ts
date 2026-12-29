import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/cycle-engine";
import { dayMap } from "@/lib/day-map";
import { fullWeeks, monthGrid, weekdayIndex, weekdayNames } from "./format";

const STARTS = ["mon", "sun"] as const;

describe("Wochenstart", () => {
  it("die Kopfzeile beginnt mit dem gewählten Tag, jeder Tag kommt einmal vor", () => {
    expect(weekdayNames("de", "mon")).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
    expect(weekdayNames("de", "sun")).toEqual(["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"]);
    expect(weekdayNames("en", "sun")).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
  });

  it("leere Felder vor dem 1.: Schaltjahr, Monat ab Sonntag, Monat ab Montag", () => {
    const lead = (y: number, m: number) => STARTS.map((s) => monthGrid(y, m - 1, s).lead);
    expect(lead(2028, 2)).toEqual([1, 2]); // 1. Februar 2028 ist ein Dienstag
    expect(monthGrid(2028, 1, "sun").days).toHaveLength(29);
    expect(lead(2026, 11)).toEqual([6, 0]); // Sonntag
    expect(lead(2027, 2)).toEqual([0, 1]); // Montag
    expect(monthGrid(2026, 10).lead).toBe(6); // ohne Angabe wie bisher Montag
  });

  it("jeder Tag steht unter seinem Wochentag, in jedem Monat von 2024 bis 2029", () => {
    const names = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    for (const start of STARTS) {
      const head = weekdayNames("en", start);
      for (let i = 0; i < 72; i++) {
        const [y, m] = [2024 + Math.floor(i / 12), i % 12];
        const { lead, days } = monthGrid(y, m, start);
        days.forEach((d, k) => expect(head[(lead + k) % 7]).toBe(names[new Date(`${d}T00:00:00Z`).getUTCDay()]));
        const weeks = fullWeeks(y, m, start);
        expect(weeks.length % 7).toBe(0);
        expect(weekdayIndex(weeks[0], start)).toBe(0);
        expect(weeks.slice(lead, lead + days.length)).toEqual(days);
        expect(lead).toBeLessThan(7);
        expect(weeks.length - lead - days.length).toBeLessThan(7);
      }
    }
  });

  it("volle Wochen: Februar 2026 ab Sonntag passt genau in vier Reihen", () => {
    expect(fullWeeks(2026, 1, "sun")).toHaveLength(28);
    expect(fullWeeks(2026, 1, "mon")).toHaveLength(35);
    expect(fullWeeks(2026, 1, "mon")[0]).toBe("2026-01-26");
  });

  it("die Punktkarte im Verlauf folgt mit", () => {
    const from = "2026-12-20"; // Sonntag
    const spot = (start: "mon" | "sun", iso: string) => dayMap({ from, to: addDays(from, 20) }, start).cells.find((c) => c.iso === iso);
    expect(spot("mon", from)).toMatchObject({ col: 6, row: 0 });
    expect(spot("sun", from)).toMatchObject({ col: 0, row: 0 });
    expect(spot("sun", "2026-12-27")).toMatchObject({ col: 0, row: 1 });
  });
});
