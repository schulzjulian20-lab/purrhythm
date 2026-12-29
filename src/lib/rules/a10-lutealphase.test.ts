import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { computeCycleInfo, DEFAULT_PROFILE, diffDays, predictUpcoming } from "../cycle-engine";

describe("A10: Folgezyklen rechnen mit dem Profilwert der zweiten Zyklushälfte", () => {
  it("reicht den Profilwert durch, auch wenn der laufende Eisprung geklemmt ist", () => {
    const profile = { ...DEFAULT_PROFILE, avgCycleLength: 24, avgPeriodLength: 10 };
    const info = computeCycleInfo(period("2026-12-01", 10), profile, "2026-12-11")!;
    expect(info.lutealPhaseLength).toBe(profile.lutealPhaseLength);
    // Bei längerem Zyklus darf die Klemmung des laufenden nicht weiterwirken
    const [first] = predictUpcoming({ ...info, cycleLength: 30 }, "2026-12-11", 1);
    expect(diffDays(first.periodStart, first.ovulationDate!)).toBe(30 - profile.lutealPhaseLength);
  });
});
