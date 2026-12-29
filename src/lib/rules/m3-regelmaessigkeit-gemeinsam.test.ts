import { describe, expect, it } from "vitest";
import { history, lastStart } from "../../../test/history";
import { addDays, buildDoctorReport, computeCycleInfo, computeStats, DEFAULT_PROFILE } from "../cycle-engine";

const first = "2026-01-05";
const open = [28, 29, 27, 52, 28, 28];
const days = history(first, open);
const today = addDays(lastStart(first, open), 9);

describe("M3: eine Regelmäßigkeit für Statistik, Bericht und fruchtbares Fenster", () => {
  it("der offene lange Zyklus zählt mit: unregelmäßig, kein Fenster, Verweis statt Praxis-Hinweis", () => {
    const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;
    const stats = computeStats(days, today);
    expect([stats.regularity, buildDoctorReport(days, [], today).stats.regularity]).toEqual(["irregular", "irregular"]);
    expect([info.fertileHidden, info.fertileWindow]).toEqual(["irregular", null]);
    expect([info.practiceHint, stats.openQuestion]).toEqual([false, true]);
    // Prognoselänge und Spanne lassen den offenen Zyklus weiter weg
    expect([info.cycleLength, info.uncertaintyDays]).toEqual([28, 2]);
  });

  it("nach „war so lang“ gibt es den Praxis-Hinweis", () => {
    const start = lastStart(first, open.slice(0, 3));
    const answered = days.map((d) => (d.date === start ? { ...d, long_cycle_ok: true } : d));
    expect(computeStats(answered, today).openQuestion).toBe(false);
    expect(computeCycleInfo(answered, DEFAULT_PROFILE, today)!.practiceHint).toBe(true);
  });
});

describe("M4: nur die letzten 12 gültigen Zyklen", () => {
  const lengths = [45, ...Array<number>(60).fill(28)];
  const old = history("2021-01-05", lengths);
  const now = addDays(lastStart("2021-01-05", lengths), 5);

  it("ein alter langer Zyklus macht nicht für immer unregelmäßig", () => {
    const stats = computeStats(old, now);
    expect([stats.regularity, stats.avgCycleLength, stats.shortestCycle, stats.longestCycle, stats.cycleStdDev, stats.validCycleCount]).toEqual(["regular", 28, 28, 28, 0, 12]);
  });

  it("der Bericht behält seine 12 Monate und nennt dieselbe Regelmäßigkeit", () => {
    const short = history("2025-11-03", Array<number>(17).fill(21));
    const at = addDays(lastStart("2025-11-03", Array<number>(17).fill(21)), 5);
    const report = buildDoctorReport(short, [], at);
    expect(report.stats.validCycleCount).toBeGreaterThan(12);
    expect(report.stats.regularity).toBe(computeStats(short, at).regularity);
  });
});
