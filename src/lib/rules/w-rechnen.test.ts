import { describe, expect, it } from "vitest";
import { history, period } from "../../../test/history";
import { parseBackup } from "../backup";
import { medicalOf } from "../content";
import { buildDoctorReport, computeStats, type PeriodDayInput } from "../cycle-engine";
import { changeScheme, DEFAULT_PILL_PREFS, newPillPrefs, pillRanges, type PillPrefs } from "../pill";
import { buildPillReport } from "../pill-history";
import type { DailyLogRow } from "../types";

describe("W1: Einträge in der Zukunft zählen nirgends", () => {
  const days = [...history("2026-01-01", [28]), ...period("2026-03-25")];

  it("in den Kennzahlen und im Bericht", () => {
    expect(computeStats(days, "2026-03-10").validCycleCount).toBe(1);
    const report = buildDoctorReport(days, [], "2026-03-10");
    expect(report.stats.validCycleCount).toBe(1);
    expect(report.cycles.at(-1)).toMatchObject({ start: "2026-01-29", nextStart: null });
    expect(report.periods.every((p) => p.start <= "2026-03-10")).toBe(true);
  });
});

describe("W2: der Bericht rechnet mit denselben Zyklen wie seine Tabelle", () => {
  it("bestätigte kurze Zyklen vor dem Zeitraum wirken weiter", () => {
    const confirmed: PeriodDayInput[] = history("2025-11-18", [18, 18], 4).map((d) => ({ ...d, counts_as_period: true }));
    const later = history("2026-01-12", [18, 18, 18], 4);
    const report = buildDoctorReport([...confirmed, ...later], [], "2026-12-26", 12);
    const closed = report.cycles.filter((c) => c.length !== null);
    expect(closed).toHaveLength(3);
    expect(report.stats.validCycleCount).toBe(3);
  });
});

describe("W3: Pille in der Einrichtung", () => {
  it("eine Korrektur am selben Tag behält den Blister-Start", () => {
    const prefs = newPillPrefs({ regimen: "21+7", packStart: "2026-12-16", inactive: "pause", reminderEnabled: true, reminderTime: "21:00" }, "2026-12-26");
    const fixed = changeScheme(prefs, { regimen: "24+4" }, "2026-12-26");
    expect(fixed).toMatchObject({ regimen: "24+4", packStart: "2026-12-16" });
    expect(fixed.history ?? []).toEqual([]);
  });
});

describe("W4: nicht eingetragene Pillentage am Anfang des Berichtszeitraums zählen mit", () => {
  it("wenn schon davor eingetragen wurde", () => {
    const pill: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "28", packStart: "2025-01-01" };
    const log = (date: string): DailyLogRow => ({ date, symptoms: [], moods: [], discharge: null, note: null, pill_status: "taken", updated_at: date });
    const report = buildPillReport(pill, [], [log("2025-06-01"), log("2026-01-11")], { start: "2026-01-01", end: "2026-01-20" })!;
    expect(report.intake.unlogged).toBe(18);
  });
});

describe("W5: Sicherung mit einem Ende vor dem Start", () => {
  it("ergibt keinen rückwärts laufenden Pillen-Abschnitt", () => {
    const parsed = parseBackup({
      app: "cycle",
      version: 1,
      period_days: [],
      daily_logs: [],
      profile: {
        pill_prefs: { enabled: true, regimen: "21+7", packStart: "2026-06-01", history: [{ regimen: "21+7", packStart: "2026-03-01", end: "2026-02-01" }] },
      },
    });
    expect(parsed.ok && pillRanges(parsed.data.profile!.pill_prefs!)).toEqual([{ from: "2026-06-01", to: null }]);
    const stopped = parseBackup({ app: "cycle", version: 1, period_days: [], daily_logs: [], profile: { pill_prefs: { enabled: false, packStart: "2026-06-01", endDate: "2026-05-01" } } });
    expect(stopped.ok && stopped.data.profile!.pill_prefs!.endDate).toBeUndefined();
  });
});

describe("W8: Hinweise bei ausbleibender Periode", () => {
  it("der ruhige Hinweis nennt die Wiederholung", () => {
    expect(medicalOf("de").late.test.calm.text).toMatch(/negativ.*wiederhol/i);
    expect(medicalOf("en").late.test.calm.text).toMatch(/negative.*repeat/i);
  });
});
