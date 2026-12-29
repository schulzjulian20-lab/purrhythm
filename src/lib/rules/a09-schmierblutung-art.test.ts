import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { kindLabel } from "../../components/status";
import { classifyDate, computeCycleInfo, DEFAULT_PROFILE } from "../cycle-engine";
import { dayTags } from "../day-map";
import { buildCurrentBlister } from "../pill-history";
import type { PillPrefs } from "../pill";
import type { PeriodDayRow } from "../types";

const days: PeriodDayRow[] = [
  ...period("2026-12-01", 4).map((d) => ({ ...d, flow_intensity: "medium" as const, created_at: d.date })),
  { date: "2026-12-12", flow_intensity: "spotting", created_at: "2026-12-12" },
];

describe("A9: Schmierblutung ist eine eigene Tagesart", () => {
  it("heißt im Kalender nicht Periode", () => {
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-13");
    expect(classifyDate("2026-12-12", days, info, "2026-12-13")).toBe("spotting");
    expect(classifyDate("2026-12-02", days, info, "2026-12-13")).toBe("period");
    expect(kindLabel("spotting")).toBe("Schmierblutung");
    expect(dayTags({ kind: "spotting", pill: null, log: undefined }).tags.map((t) => t.label)).toEqual(["Schmierblutung"]);
  });

  it("wird in der Pillen-Statistik getrennt", () => {
    const pill: PillPrefs = { enabled: true, regimen: "21+7", packStart: "2026-11-30", reminderEnabled: false, reminderTime: "20:00" };
    const slots = buildCurrentBlister(pill, days, [], "2026-12-13");
    const slot = slots.find((s) => s.date === "2026-12-12")!;
    expect([slot.hasPeriod, slot.hasSpotting]).toEqual([false, true]);
  });
});
