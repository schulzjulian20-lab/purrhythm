import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { bleedingEpisodes, groupPeriods, type PeriodDayInput } from "../cycle-engine";

const spot = (date: string): PeriodDayInput => ({ date, flow_intensity: "spotting" });

describe("A8: Schmierblutung eröffnet und verlängert keine Periode", () => {
  it("Nachschmieren zählt nicht zur Dauer", () => {
    const [p] = groupPeriods([...period("2026-12-01", 4), spot("2026-12-05"), spot("2026-12-06"), spot("2026-12-07")]);
    expect([p.start, p.end, p.length]).toEqual(["2026-12-01", "2026-12-04", 4]);
  });

  it("überbrückt keine Lücke zwischen zwei Blutungen", () => {
    const days = [...period("2026-12-01", 3), spot("2026-12-05"), spot("2026-12-07"), ...period("2026-12-09", 2)];
    expect(bleedingEpisodes(days).map((p) => p.start)).toEqual(["2026-12-01", "2026-12-09"]);
  });

  it("ein Schmiertag mitten in der Blutung gehört dazu", () => {
    const [p] = groupPeriods([...period("2026-12-01", 2), spot("2026-12-03"), ...period("2026-12-04", 2)]);
    expect([p.length, p.days.length]).toEqual([5, 5]);
  });
});
