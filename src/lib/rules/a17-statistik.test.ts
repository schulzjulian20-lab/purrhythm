import { describe, expect, it } from "vitest";
import { history, lastStart, period } from "../../../test/history";
import { addDays, computeCycleInfo, computeStats, DEFAULT_PROFILE } from "../cycle-engine";

describe("A17: Statistik über alle Zyklen, Gewichtung nur für die Prognose", () => {
  const lengths = [45, 24, 28, 28, 28, 28, 32, 32];
  const days = history("2025-01-01", lengths);
  const today = addDays(lastStart("2025-01-01", lengths), 3);

  it("einfacher Durchschnitt und Extremwerte über alle Zyklen", () => {
    const s = computeStats(days, today);
    expect(s.avgCycleLength).toBe(30.6); // 245 / 8
    expect([s.shortestCycle, s.longestCycle]).toEqual([24, 45]);
  });

  it("die Prognose gewichtet weiter die letzten sechs", () => {
    // (28·1 + 28·2 + 28·3 + 28·4 + 32·5 + 32·6) / 21 = 30,1
    expect(computeCycleInfo(days, DEFAULT_PROFILE, today)!.cycleLength).toBe(30);
  });

  it("auch die Periodendauer ist ein einfacher Durchschnitt", () => {
    const d = [...period("2025-01-01", 8), ...period("2025-01-29", 4), ...period("2025-02-26", 4), ...period("2025-03-26", 4)];
    expect(computeStats(d, "2025-04-10").avgPeriodLength).toBe(5);
  });
});
