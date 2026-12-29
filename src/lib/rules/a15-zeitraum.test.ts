import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { buildDoctorReport } from "../cycle-engine";
import { monthsRange } from "../insights";

describe("A15: „12 Monate“ bedeutet im Bericht dasselbe wie im Verlauf", () => {
  it("Bericht und Verlauf beginnen am selben Tag", () => {
    for (const today of ["2026-12-21", "2026-03-31", "2027-01-01"]) {
      const report = buildDoctorReport(history("2025-01-01", [28, 28]), [], today, 12);
      const view = monthsRange(12, today);
      expect(report.range).toEqual({ start: view.from, end: view.to });
    }
  });
});
