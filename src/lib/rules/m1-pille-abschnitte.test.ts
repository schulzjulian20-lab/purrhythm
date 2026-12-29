import { describe, expect, it } from "vitest";
import { history, period } from "../../../test/history";
import { cycleLengthText } from "../../components/format";
import { parseBackup } from "../backup";
import { afterPill, buildDoctorReport, computeCycleInfo, computeStats, DEFAULT_PROFILE, loggedKind } from "../cycle-engine";
import { changeScheme, computePillDay, DEFAULT_PILL_PREFS, pillRanges, type PillPrefs } from "../pill";
import { buildBlisterHistory, buildPillReport } from "../pill-history";
import type { DailyLogRow, PeriodDayRow } from "../types";

// Pille ab 1.1., aus am 1.6., wieder an am 15.9.
const on: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-01-01" };
const off = changeScheme(on, { enabled: false }, "2026-06-01");
const again = changeScheme(off, { enabled: true }, "2026-09-15");

// Drei echte Zyklen (28 Tage) vor der Pille, Abbruchblutungen, nach dem Absetzen eine erste Periode
const natural = history("2025-09-01", [28, 28, 28]);
const withdrawal = [...period("2026-01-22", 4), ...period("2026-02-19", 4), ...period("2026-05-14", 4), ...period("2026-06-03", 4)];
const rows = (days: { date: string }[]) => days.map((d) => ({ ...d, flow_intensity: "medium", created_at: d.date })) as PeriodDayRow[];
const profileFor = (pill: PillPrefs) => ({ ...DEFAULT_PROFILE, pill: pillRanges(pill) });

describe("M1: Pille abgesetzt oder wieder begonnen", () => {
  it("merkt sich das Ende; die Lücke bleibt pillenfrei, der frühere Abschnitt bleibt", () => {
    expect(off.endDate).toBe("2026-06-01");
    expect(computePillDay(off, "2026-05-31")).not.toBeNull();
    expect(computePillDay(off, "2026-06-01")).toBeNull();
    expect(again.packStart).toBe("2026-09-15");
    expect(computePillDay(again, "2026-07-10")).toBeNull();
    expect(computePillDay(again, "2026-09-15")!.packDay).toBe(1);
    expect(computePillDay(again, "2026-01-22")!.packDay).toBe(22);
    expect(pillRanges(again)).toEqual([
      { from: "2026-01-01", to: "2026-06-01" },
      { from: "2026-09-15", to: null },
    ]);
  });

  it("Aus und wieder an am selben Tag ändert nichts", () => {
    const same = changeScheme(changeScheme(on, { enabled: false }, "2026-03-10"), { enabled: true }, "2026-03-10");
    expect(pillRanges(same)).toEqual(pillRanges(on));
    expect(same.packStart).toBe("2026-01-01");
    expect(same.history ?? []).toEqual([]);
  });

  it("An und wieder aus am selben Tag hinterlässt keinen Abschnitt", () => {
    const undone = changeScheme(again, { enabled: false }, "2026-09-15");
    expect(pillRanges(undone)).toEqual([{ from: "2026-01-01", to: "2026-06-01" }]);
    expect(undone.enabled).toBe(false);
  });

  it("Abbruchblutungen sind keine Zyklusstarts, echte Zyklen davor bleiben", () => {
    const stats = computeStats([...natural, ...withdrawal], "2026-06-20", 12, { pill: pillRanges(off) });
    // Kennzahlen bleiben über die Historie; die Regelmäßigkeit zählt erst wieder ab dem Absetzen (B3)
    expect([stats.validCycleCount, stats.avgCycleLength, stats.longestCycle, stats.regularity]).toEqual([3, 28, 28, "unknown"]);
  });

  it("nach dem Absetzen bis zur ersten Periode keine Prognose", () => {
    const days = [...natural, ...withdrawal];
    expect(computeCycleInfo(days, profileFor(off), "2026-06-20")).toBeNull();
    expect(afterPill(days, pillRanges(off), "2026-06-20")).toEqual({ since: "2026-06-01", days: 19 });
    const back = [...days, ...period("2026-07-02", 5)];
    expect(afterPill(back, pillRanges(off), "2026-07-10")).toBeNull();
    const info = computeCycleInfo(back, profileFor(off), "2026-07-10")!;
    // Der Zyklus, der in die Pillenzeit hineinreicht, zählt nicht: Prognose aus den echten 28-Tage-Zyklen
    expect([info.lastPeriodStart, info.cycleLength, info.reliable]).toEqual(["2026-07-02", 28, true]);
  });

  it("eine Blutung kurz nach dem Ende ist im Kalender keine Periode", () => {
    expect(loggedKind("2026-06-03", [...natural, ...withdrawal], pillRanges(off))).toBe("bleeding");
    expect(loggedKind("2025-09-01", [...natural, ...withdrawal], pillRanges(off))).toBe("period");
  });

  it("frühere Pillen-Abschnitte bleiben im Blister-Verlauf, auch wenn die Pille aus ist", () => {
    const hist = buildBlisterHistory(off, rows(withdrawal), [], "2026-08-01", 20);
    expect(hist.at(0)).toMatchObject({ end: "2026-05-31", isCurrent: false });
    expect(hist.length).toBeGreaterThan(3);
  });

  it("der Arztbericht zeigt Pillen-Abschnitte mit von/bis und natürliche Zyklen", () => {
    const days = rows([...natural, ...withdrawal, ...period("2026-07-02", 5)]);
    const range = { start: "2025-09-01", end: "2026-08-01" };
    const p = buildPillReport(off, days, [] as DailyLogRow[], range)!;
    expect(p.schemes).toEqual([{ from: "2026-01-01", to: "2026-05-31", label: "21 + 7, Pause" }]);
    expect(p.bleedings.map((b) => b.start)).toEqual(["2026-01-22", "2026-02-19", "2026-05-14", "2026-06-03"]);
    const r = buildDoctorReport(days, [], "2026-08-01", 12, pillRanges(off));
    expect(r.natural).toBe(true);
    expect(r.periods.map((x) => x.start)).toEqual(["2025-09-01", "2025-09-29", "2025-10-27", "2025-11-24", "2026-07-02"]);
    expect(r.stats.validCycleCount).toBe(3);
    // Zeitraum ganz ohne Pillentage: kein Pillenteil
    expect(buildPillReport(off, days, [], { start: "2026-07-01", end: "2026-08-01" })).toBeNull();
  });

  it("die Berichtstabelle gibt dem unterbrochenen Zyklus keine Länge", () => {
    const days = [...natural, ...withdrawal];
    const texts = (more: typeof days) => buildDoctorReport(more, [], "2026-08-01", 12, pillRanges(off)).cycles.map((c) => cycleLengthText(c));
    expect(texts(days)).toEqual(["28 Tage", "28 Tage", "28 Tage", "durch Pille beendet"]);
    expect(texts([...days, ...period("2026-07-02", 5)])).toEqual(["28 Tage", "28 Tage", "28 Tage", "durch Pille beendet", "läuft"]);
  });

  it("Sicherung trägt das Ende mit; alte Sicherungen ohne Ende bleiben lesbar", () => {
    const load = (pill_prefs: unknown) => {
      const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { pill_prefs }, period_days: [], daily_logs: [] });
      return r.ok ? r.data.profile!.pill_prefs! : null;
    };
    expect(pillRanges(load(again)!)).toEqual(pillRanges(again));
    const legacy = load({ enabled: false, regimen: "21+7", packStart: "2026-01-01" })!;
    expect(pillRanges(legacy)).toEqual([]);
  });
});
