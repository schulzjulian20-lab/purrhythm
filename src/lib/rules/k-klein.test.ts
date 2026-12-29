import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { history, period } from "../../../test/history";
import { EN } from "../content/en";
import { buildCycles, computeCycleInfo, computeStats, DEFAULT_PROFILE, groupPeriods, type PeriodDayInput } from "../cycle-engine";
import { dictOf } from "../i18n";
import { clampCustom } from "../insights";
import { changeScheme, DEFAULT_PILL_PREFS, pillDayKind, pillRanges, type PillPrefs } from "../pill";
import { selectReminders } from "../reminders";
import { DEFAULT_APP_PROFILE, DEFAULT_REMINDER_PREFS } from "../types";

vi.mock("server-only", () => ({}));

const on: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-03-01" };

describe("kleine Funde", () => {
  it("K2: unmögliche Kalenderdaten ergeben keinen Zeitraum", () => {
    expect(clampCustom("2026-02-31", "2026-03-10", "2026-06-01")).toBeNull();
    expect(clampCustom("2026-02-01", "2026-04-31", "2026-06-01")).toBeNull();
  });

  it("K3: das fruchtbare Fenster endet vor der nächsten Periode", () => {
    const info = computeCycleInfo(history("2026-01-01", [28, 28, 28]), { ...DEFAULT_PROFILE, lutealPhaseLength: 1 }, "2026-04-01")!;
    expect(info.fertileWindow!.end < info.nextPeriodStart).toBe(true);
  });

  it("K4: Aus und an am selben Tag übernimmt weitere Angaben", () => {
    const off = changeScheme(on, { enabled: false }, "2026-03-10");
    expect(changeScheme(off, { enabled: true, regimen: "24+4" }, "2026-03-10")).toMatchObject({ enabled: true, regimen: "24+4" });
  });

  it("K5: ein Name aus Leerzeichen ergibt keine Anrede", () => {
    const profile = { ...DEFAULT_APP_PROFILE, display_name: "   ", language: "de" as const, reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true } };
    const [r] = selectReminders(profile, period("2026-01-01"), "2026-01-27");
    expect(r.body).toMatch(/^[A-ZÄÖÜ]/);
  });

  it("K6: Einzahl in den Sicherungstexten", () => {
    for (const [lang, one] of [["de", /1 Periodentag\b.*1 Eintrag\b/], ["en", /1 period day\b.*1 entry\b/]] as const) {
      const t = dictOf(lang).backup;
      for (const text of [t.saved(1, 1), t.restored(1, 1), t.confirmText(1, 1)]) expect(text).toMatch(one);
    }
  });

  it("K7: verworfene Blutungen vor dem Pillenstart bleiben Zwischenblutungen", () => {
    const days: PeriodDayInput[] = [{ date: "2026-01-10", flow_intensity: "medium", counts_as_period: false }];
    const kind = pillDayKind(on, "2026-01-10", days, "2026-03-20");
    expect(kind).toBe("bleeding");
  });

  it("K8: optimierte Katzenbilder und Lizenzhinweise stimmen", () => {
    expect(readdirSync("public/cat-art")).toEqual(["opt"]);
    for (const file of ["NOTICE", "LICENSE"]) expect(readFileSync(file, "utf8")).toMatch(/public\/cat-art\/[\s\S]*favicon\.ico|favicon\.ico[\s\S]*public\/cat-art\//);
    expect(readFileSync("supabase/schema.sql", "utf8")).toMatch(/touch_updated_at\(\) returns trigger\s+language plpgsql set search_path = /);
  });

  it("K8: jede Tabelle ist für den Server ausdrücklich freigegeben, für Angemeldete nur die eigenen Daten", () => {
    // Neue Supabase-Projekte vergeben keine Rechte mehr von selbst
    const sql = readFileSync("supabase/schema.sql", "utf8");
    const granted = (role: string) => [...sql.matchAll(new RegExp(`grant select, insert, update, delete on ([^;]+) to ${role};`, "g"))].flatMap((m) => m[1].match(/public\.\w+/g) ?? []).sort();
    const tables = [...sql.matchAll(/create table (public\.\w+)/g)].map((m) => m[1]).sort();
    expect(tables).toHaveLength(7);
    expect(granted("service_role")).toEqual(tables);
    expect(granted("authenticated")).toEqual(["public.daily_logs", "public.period_days", "public.profiles"]);
    expect(sql).not.toMatch(/grant [^;]*\bto [^;]*\banon\b/);
  });

  it("K8: ohne Partner-Funktion gibt es kein Partner-Manifest", async () => {
    const { GET } = await import("../../app/partner/manifest.webmanifest/route");
    expect((await GET(new Request("http://x/partner/manifest.webmanifest"))).status).toBe(404);
  });

  it("K9: auch der englische Hinweistext steht wörtlich im README", () => {
    expect(readFileSync("README.md", "utf8")).toContain(EN.disclaimer.text);
  });

  it("K10: ein künftiger Pillenstart unterbricht den laufenden Zyklus nicht", () => {
    const pill = pillRanges({ ...on, packStart: "2026-05-01" });
    const days = history("2026-03-04", [28]);
    expect(computeStats(days, "2026-04-10", 12, { pill }).history[0]).toMatchObject({ start: "2026-04-01", interrupted: false });
    expect(computeCycleInfo(days, { ...DEFAULT_PROFILE, pill }, "2026-04-10")!.cycleDay).toBe(10);
    expect(buildCycles(groupPeriods(days), days)).toHaveLength(2);
  });
});
