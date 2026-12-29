import { describe, expect, it } from "vitest";
import { history, period } from "../../../test/history";
import { addDays, computeCycleInfo, DEFAULT_PROFILE, lateStage } from "../cycle-engine";

const days = history("2026-09-01", [28, 28]); // erwartet 2026-11-24
const at = (daysLate: number) => lateStage(computeCycleInfo(days, DEFAULT_PROFILE, addDays("2026-11-24", daysLate))!);

describe("A6: gestufter, ruhiger Hinweis bei ausbleibender Periode", () => {
  it("vor dem erwarteten Tag kein Hinweis", () => {
    expect(at(-1)).toBeNull();
  });

  it("ab dem erwarteten Tag bis Tag 6 ruhig, ab Tag 7 deutlich", () => {
    expect(at(0)).toEqual({ test: "calm", practice: null });
    expect(at(6)).toEqual({ test: "calm", practice: null });
    expect(at(7)).toEqual({ test: "clear", practice: null });
  });

  it("ab Zyklustag 39 Praxis-Hinweis, ab 90 Tagen klare Empfehlung", () => {
    expect(at(9)!.practice).toBeNull(); // Zyklustag 38
    expect(at(10)!.practice).toBe("visit");
    expect(at(61)!.practice).toBe("urgent"); // Zyklustag 90
  });

  it("während der Blutung kein Hinweis", () => {
    const info = computeCycleInfo(period("2026-12-01"), DEFAULT_PROFILE, "2026-12-02")!;
    expect(lateStage(info)).toBeNull();
  });
});
