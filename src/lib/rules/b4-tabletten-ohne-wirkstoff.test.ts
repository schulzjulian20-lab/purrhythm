import { describe, expect, it } from "vitest";
import { dayTags } from "../day-map";
import { parseBackup } from "../backup";
import { changeScheme, computePillDay, DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";
import { buildCurrentBlister, buildPillReport, pillAdherenceStats } from "../pill-history";
import { pillReminderDue } from "../reminders";
import type { DailyLogRow } from "../types";

const pill = (patch: Partial<PillPrefs> = {}): PillPrefs => ({ ...DEFAULT_PILL_PREFS, enabled: true, regimen: "24+4", packStart: "2026-12-01", ...patch });
const log = (date: string, pill_status: DailyLogRow["pill_status"]): DailyLogRow => ({ date, symptoms: [], moods: [], discharge: null, note: null, pill_status, updated_at: date });

describe("B4: Tabletten ohne Wirkstoff sind eintragbar", () => {
  const tablets = pill({ inactive: "tablets" });

  it("Aus und wieder an holt das alte Schema zurück, ohne spätere Änderungen rückwirkend gelten zu lassen", () => {
    const old = pill({ regimen: "21+7", packStart: "2026-01-01", savedOn: "2026-01-01" });
    const today = "2026-06-01";
    const back = [{ regimen: "24+4" as const }, { enabled: false }, { enabled: true }].reduce<PillPrefs>((p, patch) => changeScheme(p, patch, today), old);
    expect(back).toMatchObject({ regimen: "21+7", packStart: "2026-01-01" });
    expect(computePillDay(changeScheme(back, { inactive: "tablets" }, today), "2026-01-25")!.inactive).toBe("pause");
    expect(changeScheme(back, { regimen: "28" }, today)).toMatchObject({ packStart: today, history: [{ regimen: "21+7", packStart: "2026-01-01" }] });
  });

  it("ein Eintrag nur an einer Tablette ohne Wirkstoff macht andere Tage nicht zu „ohne Eintrag“", () => {
    const report = buildPillReport(pill({ inactive: "tablets", packStart: "2026-01-01" }), [], [log("2026-01-25", "taken")], { start: "2026-01-01", end: "2026-02-15" });
    expect(report!.intake).toEqual({ taken: 0, late: 0, missed: 0, unlogged: 0 });
  });

  it("nach „vergessen“ erinnert die App nicht weiter an eine Tablette ohne Wirkstoff", () => {
    expect(pillReminderDue({ pill_prefs: tablets }, "2026-12-26", null)).toBe(true);
    expect(pillReminderDue({ pill_prefs: tablets }, "2026-12-26", "missed")).toBe(false);
    expect(pillReminderDue({ pill_prefs: tablets }, "2026-12-20", "missed")).toBe(true);
  });

  it("der Tag ist eintragbar, eine Pause nicht", () => {
    expect(computePillDay(tablets, "2026-12-26")).toMatchObject({ isBreak: true, inactive: "tablets", loggable: true });
    expect(computePillDay(pill(), "2026-12-26")).toMatchObject({ isBreak: true, inactive: "pause", loggable: false });
    expect(buildCurrentBlister(tablets, [], [log("2026-12-25", "taken")], "2026-12-26")[24]).toMatchObject({ isBreak: true, tablets: true, pillStatus: "taken" });
  });

  it("eine vergessene Tablette ohne Wirkstoff zählt nicht gegen die Einnahmetreue", () => {
    const a = pillAdherenceStats(tablets, [], [log("2026-12-24", "taken"), log("2026-12-25", "missed"), log("2026-12-26", "missed")], "2026-12-26");
    expect(a).toMatchObject({ taken: 1, missed: 0, onTimeRate: 100, streak: 1 });
  });

  it("die Tage heißen nirgends Pause", () => {
    for (const lang of ["de", "en"] as const) {
      const day = computePillDay(tablets, "2026-12-26", lang)!;
      const { tags } = dayTags({ kind: "none", pill: day }, 4, lang);
      expect(tags[0].label).not.toMatch(/pause|break/i);
      expect(day.headline).not.toMatch(/pause|break/i);
    }
  });

  it("Wechsel Pause → Tabletten gilt ab heute und setzt den Blister nicht zurück", () => {
    const next = changeScheme(pill(), { inactive: "tablets" }, "2027-01-20");
    expect(next.packStart).toBe("2026-12-01");
    expect(computePillDay(next, "2027-01-20")!.packDay).toBe(computePillDay(pill(), "2027-01-20")!.packDay);
    // Alte Blister bleiben Pausen
    expect(computePillDay(next, "2026-12-26")).toMatchObject({ inactive: "pause", loggable: false });
    expect(computePillDay(next, "2027-01-23")).toMatchObject({ inactive: "tablets", loggable: true });
    expect(pillReminderDue({ pill_prefs: next }, "2026-12-26", null)).toBe(false);
    expect(pillReminderDue({ pill_prefs: next }, "2027-01-23", null)).toBe(true);
    // Zurück am selben Tag: als wäre nichts gewesen
    expect(changeScheme(next, { inactive: "pause" }, "2027-01-20").inactiveBefore ?? []).toEqual([]);
  });

  it("der frühere Wert bleibt bei Schema-Wechsel und in der Sicherung erhalten", () => {
    const switched = changeScheme(changeScheme(pill(), { inactive: "tablets" }, "2027-01-20"), { regimen: "21+7" }, "2027-03-01");
    expect(computePillDay(switched, "2026-12-26")!.inactive).toBe("pause");
    expect(computePillDay(switched, "2027-02-18")!.inactive).toBe("tablets");
    const restored = parseBackup({ app: "cycle", version: 1, period_days: [], daily_logs: [], profile: { pill_prefs: switched } });
    expect(restored.ok && computePillDay(restored.data.profile!.pill_prefs!, "2026-12-26")!.inactive).toBe("pause");
  });

  it("der Arztbericht nennt beide Abschnitte", () => {
    const next = changeScheme(pill(), { inactive: "tablets" }, "2027-01-20");
    const report = buildPillReport(next, [], [], { start: "2026-12-01", end: "2027-01-31" })!;
    expect(report.schemes.map((s) => [s.from, s.to, s.label])).toEqual([
      ["2026-12-01", "2027-01-19", "24 + 4, Pause"],
      ["2027-01-20", undefined, "24 + 4, Tabletten ohne Wirkstoff"],
    ]);
  });
});
