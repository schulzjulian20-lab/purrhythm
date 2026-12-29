import { describe, expect, it } from "vitest";
import { history, lastStart, period } from "../../../test/history";
import { statusFor } from "../../components/status";
import { addDays, classifyDate, computeCycleInfo, DEFAULT_PROFILE } from "../cycle-engine";

const spread = (lengths: number[]) => {
  const days = history("2025-01-01", lengths);
  return computeCycleInfo(days, DEFAULT_PROFILE, addDays(lastStart("2025-01-01", lengths), 8))!.uncertaintyDays;
};

describe("A3: die Prognose hat immer eine sichtbare Spanne", () => {
  it("0 / 1 / 2 / ab 3 Zyklen: ±5 (vorläufig), ±4, mindestens ±3, Streuung mit mindestens ±2 ohne Deckel", () => {
    const first = computeCycleInfo(period("2026-12-01"), DEFAULT_PROFILE, "2026-12-09")!;
    expect([first.uncertaintyDays, first.provisional]).toEqual([5, true]);
    expect(spread([28])).toBe(4);
    expect(spread([28, 28])).toBe(3);
    expect(spread([25, 35])).toBe(7); // Stichproben-Streuung 7,07
    expect(spread([28, 28, 28])).toBe(2);
    expect(spread([22, 38, 25, 40, 21])).toBe(9);
  });

  it("Kalender zeigt die Spanne um den wahrscheinlichsten Tag", () => {
    const days = history("2026-09-01", [28, 28, 28]); // nächster Start 2026-12-22, ±2
    const today = "2026-12-01";
    const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;
    expect(classifyDate("2026-12-22", days, info, today)).toBe("predicted-period");
    expect(classifyDate("2026-12-20", days, info, today)).toBe("predicted-range");
    expect(classifyDate("2026-12-19", days, info, today)).toBe("none");
  });

  it("Heute nennt Tag und Spanne", () => {
    const days = history("2026-09-01", [28, 28, 28]);
    for (const today of ["2026-11-28", "2026-12-05", "2026-12-18"]) {
      const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;
      expect(statusFor(info, today).sub).toMatch(/ca\..*±2 Tage/);
    }
  });
});
