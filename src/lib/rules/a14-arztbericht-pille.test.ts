import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { changeScheme, DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";
import { buildPillReport } from "../pill-history";
import type { DailyLogRow, PeriodDayRow } from "../types";

const pill: PillPrefs = changeScheme({ ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-09-01" }, { regimen: "24+4" }, "2026-11-10");
const bleed = (start: string, n: number): PeriodDayRow[] => period(start, n).map((d) => ({ ...d, flow_intensity: "medium", created_at: d.date }));
const log = (date: string, pill_status: DailyLogRow["pill_status"]) => ({ date, pill_status, symptoms: [], moods: [], note: null }) as unknown as DailyLogRow;

describe("A14: Arztbericht im Pillen-Modus", () => {
  const r = buildPillReport(pill, [...bleed("2026-08-10", 3), ...bleed("2026-09-23", 4), ...bleed("2026-10-10", 2)], [log("2026-09-02", "taken"), log("2026-09-03", "late"), log("2026-09-04", "missed")], { start: "2026-08-01", end: "2026-11-20" })!;

  it("nennt Schema mit Gültigkeit und die Einnahme", () => {
    expect(r.schemes.map((s) => [s.from, s.label])).toEqual([["2026-09-01", "21 + 7, Pause"], ["2026-11-10", "24 + 4, Pause"]]);
    expect([r.intake.taken, r.intake.late, r.intake.missed]).toEqual([1, 1, 1]);
  });

  it("ordnet Blutungen ein, ohne Zyklen zu bilden", () => {
    // Die Blutung vom 10.08. (vor der Pille) ist eine natürliche Periode und steht im Zyklusteil
    expect(r.bleedings.map((b) => [b.start, b.days, b.where])).toEqual([
      ["2026-09-23", 4, "break"],
      ["2026-10-10", 2, "active"],
    ]);
  });
});
