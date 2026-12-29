import { describe, expect, it } from "vitest";
import { history, lastStart } from "../../../test/history";
import { addDays, computeCycleInfo, DEFAULT_PROFILE, predictUpcoming } from "../cycle-engine";

const at = (lengths: number[], dayAfterLast: number) => {
  const days = history("2025-01-01", lengths);
  const today = addDays(lastStart("2025-01-01", lengths), dayAfterLast);
  return { days, today, info: computeCycleInfo(days, DEFAULT_PROFILE, today)! };
};

describe("A1: Ausreißer relativ zu den eigenen Werten", () => {
  it("dauerhaft 49–52 Tage: Prognose mit eigenen Werten, nicht mit 28 Tagen", () => {
    const { info } = at([49, 52, 50, 51], 34);
    expect(info.basis).toBe("history");
    expect(info.cycleLength).toBeGreaterThanOrEqual(49);
    expect(info.cycleLength).toBeLessThanOrEqual(52);
    expect(info.isLate).toBe(false);
  });

  it("ein doppelt so langer Zyklus bleibt bis zur Antwort aus der Prognose und wird erfragt", () => {
    const { info } = at([28, 28, 28, 56, 28], 3);
    expect(info.cycleLength).toBe(28);
    expect(info.longCycleQuestion).toEqual({ start: lastStart("2025-01-01", [28, 28, 28]), length: 56 });
  });

  it("bestätigt („war wirklich so lang“) zählt er mit und wird nicht mehr erfragt", () => {
    const days = history("2025-01-01", [28, 28, 28, 56]);
    const longStart = lastStart("2025-01-01", [28, 28, 28]);
    const confirmed = days.map((d) => (d.date === longStart ? { ...d, long_cycle_ok: true } : d));
    const today = addDays(lastStart("2025-01-01", [28, 28, 28, 56]), 3);
    const info = computeCycleInfo(confirmed, DEFAULT_PROFILE, today)!;
    expect(info.longCycleQuestion).toBeNull();
    expect(info.cycleLength).toBeGreaterThan(35);
  });

  it("mehrere Einträge, aber kein verwertbarer Zyklus: offen keine verlässliche Prognose", () => {
    const { info, today } = at([120, 130], 3);
    expect(info.reliable).toBe(false);
    expect(predictUpcoming(info, today, 3)).toEqual([]);
  });

  it("15 und 90 Tage zählen, 14 und 91 nicht", () => {
    // 15 Tage gelten erst, wenn die frühen Blutungen als Periode bestätigt sind (A7)
    const confirmed = history("2025-01-01", [15, 15]).map((d) => ({ ...d, counts_as_period: true }));
    expect(computeCycleInfo(confirmed, DEFAULT_PROFILE, "2025-02-03")!.cycleLength).toBe(15);
    expect(at([90, 90], 3).info.cycleLength).toBe(90);
    const short = history("2025-01-01", [14, 14]).map((d) => ({ ...d, counts_as_period: true }));
    expect(computeCycleInfo(short, DEFAULT_PROFILE, "2025-02-01")!.reliable).toBe(false);
    expect(at([91, 91], 3).info.reliable).toBe(false);
  });
});
