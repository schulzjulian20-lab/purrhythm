import { describe, expect, it } from "vitest";
import { computePillDay, DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";

const pill: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01" };

describe("A11: vor dem Pillenstart gibt es keine Pillen-Angabe", () => {
  it("weder Pille noch Pillenpause", () => {
    expect(computePillDay(pill, "2026-11-30")).toBeNull();
    expect(computePillDay(pill, "2026-11-02")).toBeNull();
    expect(computePillDay(pill, "2026-12-01")!.packDay).toBe(1);
  });
});
