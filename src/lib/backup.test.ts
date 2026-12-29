import { describe, expect, it } from "vitest";
import { makeBackup, parseBackup, parseBackupText } from "./backup";
import { DEFAULT_APP_PROFILE, type DailyLogRow, type PeriodDayRow } from "./types";

const NOW = "2026-12-19T10:00:00.000Z";
const periods: PeriodDayRow[] = [
  { date: "2026-12-08", flow_intensity: "heavy", created_at: NOW },
  { date: "2026-12-09", flow_intensity: "medium", created_at: NOW },
];
const logs: DailyLogRow[] = [
  { date: "2026-12-08", symptoms: ["kraempfe"], moods: ["muede"], discharge: null, note: "alt", energy_level: 2, pain_level: 4, updated_at: NOW },
];

describe("Sicherung", () => {
  it("übersteht Export → JSON → Import verlustfrei", () => {
    const b = makeBackup({ ...DEFAULT_APP_PROFILE, display_name: "Alex", onboarding_completed: true }, periods, logs, NOW);
    const res = parseBackupText(JSON.stringify(b), NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.period_days).toEqual(periods);
    expect(res.data.daily_logs).toEqual(logs);
    expect(res.data.profile?.display_name).toBe("Alex");
    expect(res.data.profile?.onboarding_completed).toBe(true);
  });

  it("bewahrt mehrzeilige Notizen und alle Anzeige-Einstellungen", () => {
    const view_prefs = {
      order: ["note" as const, "mood" as const, "levels" as const, "symptoms" as const, "discharge" as const, "sex" as const],
      hidden: ["discharge"],
      weekStart: "sun" as const,
      showTodayMood: false as const,
      showCat: false as const,
      accent: "slate" as const,
    };
    const noted: DailyLogRow[] = [{ ...logs[0], note: "Schlecht geschlafen,\nIbuprofen 400; Stress 💜" }];
    const res = parseBackupText(JSON.stringify(makeBackup({ ...DEFAULT_APP_PROFILE, onboarding_completed: true, view_prefs }, periods, noted, NOW)), NOW);
    expect(res.ok && res.data.daily_logs).toEqual(noted);
    expect(res.ok && res.data.profile?.view_prefs).toEqual(view_prefs);
  });

  it("bewahrt Pillen-Status und Pillen-Einstellungen", () => {
    const pillLogs: DailyLogRow[] = [{ ...logs[0], pill_status: "taken" }];
    const pill_prefs = { enabled: true, regimen: "24+4" as const, packStart: "2026-12-01", reminderEnabled: true, reminderTime: "08:30" };
    const b = makeBackup({ ...DEFAULT_APP_PROFILE, onboarding_completed: true, pill_prefs }, periods, pillLogs, NOW);
    const res = parseBackupText(JSON.stringify(b), NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.daily_logs).toEqual(pillLogs);
    expect(res.data.profile?.pill_prefs).toEqual(pill_prefs);
  });

  it("bewahrt Sex, Verhütung & Lust und liest alte Sicherungen ohne diese Felder", () => {
    const intimate: DailyLogRow[] = [
      { ...logs[0], sex_activities: ["sex_geschuetzt", "kondom", "orgasmus"], libido: "high" },
      { date: "2026-12-09", symptoms: [], moods: [], discharge: null, note: null, energy_level: null, pain_level: null, sex_activities: ["solo"], updated_at: NOW },
    ];
    const res = parseBackupText(JSON.stringify(makeBackup(null, periods, intimate, NOW)), NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.daily_logs).toEqual(intimate);
    // Sicherung aus der Zeit vor dem Feature: unverändert lesbar, ohne die neuen Felder
    const old = parseBackupText(JSON.stringify(makeBackup(null, periods, logs, NOW)), NOW);
    expect(old.ok && old.data.daily_logs[0].sex_activities).toBeUndefined();
    expect(old.ok && old.data.daily_logs[0].libido).toBeUndefined();
  });

  it("bereinigt unbekannte Aktivitäten, Dubletten, Widersprüche und ungültige Lust", () => {
    const res = parseBackup(
      {
        app: "cycle",
        version: 1,
        period_days: [],
        daily_logs: [
          { date: "2026-12-10", sex_activities: ["kondom", "kondom", "quatsch", 5, "sex_geschuetzt", "sex_ungeschuetzt"], libido: "extrem" },
          { date: "2026-12-11", sex_activities: "kondom", libido: "low" },
        ],
      },
      NOW,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.daily_logs[0].sex_activities).toEqual(["sex_ungeschuetzt", "kondom"]);
    expect(res.data.daily_logs[0].libido).toBeUndefined();
    expect(res.data.daily_logs[1].sex_activities).toBeUndefined();
    expect(res.data.daily_logs[1].libido).toBe("low");
  });

  it("lehnt kaputte oder fremde Dateien mit Meldung ab, ohne zu werfen", () => {
    for (const text of ["", "{", "null", "[]", '"cycle"', JSON.stringify({ app: "andere", version: 1 })]) {
      const res = parseBackupText(text, NOW);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.length).toBeGreaterThan(5);
    }
    expect(parseBackup({ app: "cycle", version: 99, period_days: [], daily_logs: [] }).ok).toBe(false);
    expect(parseBackup({ app: "cycle", version: 1, period_days: [{ date: "2026-02-30", flow_intensity: "medium" }], daily_logs: [] }).ok).toBe(false);
    expect(parseBackup({ app: "cycle", version: 1, period_days: [{ date: "2026-02-03", flow_intensity: "lava" }], daily_logs: [] }).ok).toBe(false);
    expect(parseBackup({ app: "cycle", version: 1, period_days: [], daily_logs: [{ date: "2026-02-03", symptoms: [1] }] }).ok).toBe(false);
    expect(parseBackup({ app: "cycle", version: 1, period_days: [], daily_logs: "x" }).ok).toBe(false);
  });

  it("Zyklus- und Periodenlänge halten die Grenzen der Datenbank ein (15..90 / 1..14)", () => {
    const p = (avg_cycle_length: number, avg_period_length: number) => {
      const res = parseBackup({ app: "cycle", version: 1, profile: { avg_cycle_length, avg_period_length }, period_days: [], daily_logs: [] }, NOW);
      expect(res.ok).toBe(true);
      return res.ok ? res.data.profile! : null;
    };
    const d = DEFAULT_APP_PROFILE;
    expect(p(15, 1)).toMatchObject({ avg_cycle_length: 15, avg_period_length: 1 });
    expect(p(90, 14)).toMatchObject({ avg_cycle_length: 90, avg_period_length: 14 });
    // außerhalb → Standardwert statt eines Werts, den die Cloud ablehnen würde
    expect(p(14, 0)).toMatchObject({ avg_cycle_length: d.avg_cycle_length, avg_period_length: d.avg_period_length });
    expect(p(14, 15)).toMatchObject({ avg_cycle_length: d.avg_cycle_length, avg_period_length: d.avg_period_length });
    expect(p(91, 99)).toMatchObject({ avg_cycle_length: d.avg_cycle_length, avg_period_length: d.avg_period_length });
  });

  it("bereinigt Altdaten: fehlende Felder, Dubletten, ungültige Skalenwerte, kaputtes Profil-Detail", () => {
    const res = parseBackup(
      {
        app: "cycle",
        version: 1,
        profile: { display_name: "  ", avg_cycle_length: 400, theme_mode: "neon", reminder_prefs: { time: "99:99" } },
        period_days: [
          { date: "2026-12-09", flow_intensity: "light" },
          { date: "2026-12-09", flow_intensity: "heavy" },
        ],
        daily_logs: [{ date: "2026-12-10", moods: ["strahlend", "strahlend"], energy_level: 7, pain_level: 3 }],
      },
      NOW,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.period_days).toEqual([{ date: "2026-12-09", flow_intensity: "heavy", created_at: NOW }]);
    expect(res.data.daily_logs[0]).toMatchObject({ symptoms: [], moods: ["strahlend"], energy_level: null, pain_level: 3, discharge: null, note: null });
    expect(res.data.profile).toMatchObject({ display_name: "", avg_cycle_length: 28, theme_mode: "auto" });
    expect(res.data.profile?.reminder_prefs.time).toBe("09:00");
  });
});
