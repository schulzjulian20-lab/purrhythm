import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { computeStats } from "../cycle-engine";

describe("A4: Streuung als Stichproben-Standardabweichung", () => {
  it("teilt durch n − 1", () => {
    // 26, 28, 30: Summe der Quadrate 8, n − 1 = 2 → 2,0 (mit n wären es 1,6)
    expect(computeStats(history("2026-01-01", [26, 28, 30]), "2026-05-01").cycleStdDev).toBe(2);
  });
});
