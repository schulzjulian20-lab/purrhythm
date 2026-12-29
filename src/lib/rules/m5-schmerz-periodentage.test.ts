import { describe, expect, it } from "vitest";
import { history, period } from "../../../test/history";
import { painDays } from "../pill-history";

const flow = (days: { date: string }[], flow_intensity: "medium" | "spotting") => days.map((d) => ({ ...d, flow_intensity }));

describe("M5: Schmerz an Periodentagen nur an echten Perioden", () => {
  const days = [
    ...flow(history("2026-01-05", [28, 28]), "medium"),
    ...flow(period("2026-01-18", 1), "medium"), // frühe Blutung, unbeantwortet = Zwischenblutung
    ...flow(period("2026-02-20", 2), "spotting"),
  ];

  it("ohne Pille: keine Schmier- und Zwischenblutung", () => {
    const d = painDays(days, []);
    expect(d.period.has("2026-01-05")).toBe(true);
    expect([d.period.has("2026-01-18"), d.period.has("2026-02-20"), d.period.size]).toEqual([false, false, 15]);
    expect(d.pill.size).toBe(0);
  });

  it("mit Pille: Blutungstage getrennt, ohne Schmierblutung", () => {
    const d = painDays(days, [{ from: "2026-02-01", to: null }]);
    expect([d.pill.has("2026-02-02"), d.pill.has("2026-02-20"), d.pill.has("2026-01-05")]).toEqual([true, false, false]);
    expect(d.period.has("2026-02-02")).toBe(false);
  });
});
