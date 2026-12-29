import { describe, expect, it } from "vitest";
import { parseBackup } from "../backup";
import { changeScheme, computePillDay, DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";
import { buildBlisterHistory } from "../pill-history";

const first: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-09-01" };
const switched = changeScheme(first, { regimen: "24+4" }, "2026-11-10");

describe("A12: ein Wechsel deutet alte Blister nicht um", () => {
  it("alte Tage behalten ihr Schema, das neue gilt ab dem Wechsel", () => {
    expect(switched.packStart).toBe("2026-11-10");
    expect(computePillDay(switched, "2026-09-22")).toMatchObject({ packDay: 22, isBreak: true, breakDays: 7 });
    expect(computePillDay(switched, "2026-11-09")).toMatchObject({ packDay: 14, breakDays: 7 });
    expect(computePillDay(switched, "2026-11-10")).toMatchObject({ packDay: 1, breakDays: 4 });
  });

  it("die Historie kürzt den angebrochenen Blister an der Grenze", () => {
    const hist = buildBlisterHistory(switched, [{ date: "2026-09-23", flow_intensity: "medium", created_at: "" }], [], "2026-11-20", 8);
    expect(hist.map((b) => [b.start, b.end])).toEqual([
      ["2026-11-10", "2026-12-07"],
      ["2026-10-27", "2026-11-09"],
      ["2026-09-29", "2026-10-26"],
      ["2026-09-01", "2026-09-28"],
    ]);
  });

  it("neues Startdatum deutet nichts um; am selben Tag korrigiert es nur", () => {
    const later = changeScheme(first, { packStart: "2026-11-05" }, "2026-11-06");
    expect(computePillDay(later, "2026-09-01")!.packDay).toBe(1);
    expect(computePillDay(later, "2026-11-05")!.packDay).toBe(1);
    const corrected = changeScheme(later, { packStart: "2026-11-04" }, "2026-11-06");
    expect(corrected.history).toEqual(later.history);
    expect(computePillDay(corrected, "2026-11-04")!.packDay).toBe(1);
  });

  it("übersteht Sicherung und Wiederherstellung", () => {
    const file = { app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { pill_prefs: switched }, period_days: [], daily_logs: [] };
    const result = parseBackup(file);
    expect(result.ok && result.data.profile!.pill_prefs!.history).toEqual(switched.history);
  });
});
