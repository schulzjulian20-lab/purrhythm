import { describe, expect, it } from "vitest";
import { history, lastStart } from "../../../test/history";
import { addDays, computeCycleInfo, DEFAULT_PROFILE, lateStage } from "../cycle-engine";

const stageAt = (lengths: number[], cycleDay: number) => {
  const first = "2025-01-06";
  return lateStage(computeCycleInfo(history(first, lengths), DEFAULT_PROFILE, addDays(lastStart(first, lengths), cycleDay - 1))!);
};

describe("M2: Praxis-Hinweis bei langem Ausbleiben", () => {
  it("kommt auch ohne verlässliche Prognose", () => {
    expect(stageAt([100, 95], 121)).toEqual({ test: null, practice: "urgent" });
  });

  it("kommt an Tag 90, auch wenn die Prognose erst später liegt", () => {
    expect(stageAt([90, 90, 90], 90)).toEqual({ test: null, practice: "urgent" });
    expect(stageAt([90, 90, 90], 89)).toBeNull();
  });
});
