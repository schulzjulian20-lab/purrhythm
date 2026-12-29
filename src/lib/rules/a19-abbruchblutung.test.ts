import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";
import { pillAdherenceStats } from "../pill-history";

const pill: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-09-01" };

describe("A19: eine in der Pause begonnene Blutung zählt ganz zur Pause", () => {
  it("auch wenn sie länger als zwei Tage in den nächsten Blister läuft", () => {
    // Pause 22.–28.09.; Blutung 26.09.–02.10. (7 Tage)
    const days = period("2026-09-26", 7).map((d) => ({ ...d, flow_intensity: "medium" as const, created_at: d.date }));
    const { bleeding } = pillAdherenceStats(pill, [{ date: "2026-09-01", flow_intensity: "spotting", created_at: "" }, ...days], [], "2026-10-20");
    expect([bleeding.blisters, bleeding.totalDays]).toEqual([1, 7]);
  });
});
