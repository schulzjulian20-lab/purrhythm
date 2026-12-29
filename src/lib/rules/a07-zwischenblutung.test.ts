import { describe, expect, it } from "vitest";
import { history, period } from "../../../test/history";
import { bleedingEpisodes, buildDoctorReport, classifyDate, computeCycleInfo, DEFAULT_PROFILE, groupPeriods, type PeriodDayInput } from "../cycle-engine";

const answer = (days: PeriodDayInput[], counts: boolean) => days.map((d) => ({ ...d, counts_as_period: counts }));
const base = history("2026-09-01", [28, 28]); // letzter Start 2026-10-27
const early = period("2026-11-10", 3); // 14 Tage danach
const today = "2026-11-14";

describe("A7: frühe Blutung wird nachgefragt", () => {
  it("zählt bis zur Antwort als Zwischenblutung", () => {
    const days = [...base, ...early];
    const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;
    expect(info.lastPeriodStart).toBe("2026-10-27");
    expect(info.earlyBleedingQuestion).toMatchObject({ start: "2026-11-10", afterDays: 14, days: ["2026-11-10", "2026-11-11", "2026-11-12"] });
    expect(classifyDate("2026-11-11", days, info, today)).toBe("bleeding");
    const report = buildDoctorReport(days, [], today);
    expect(report.intermenstrual.map((e) => e.start)).toEqual(["2026-11-10"]);
    expect(report.spottingDays).toEqual([]);
  });

  it("zählt nach „neue Periode“ als Periode, nach „Zwischenblutung“ nie", () => {
    const yes = computeCycleInfo([...base, ...answer(early, true)], DEFAULT_PROFILE, today)!;
    expect([yes.lastPeriodStart, yes.earlyBleedingQuestion]).toEqual(["2026-11-10", null]);
    const no = computeCycleInfo([...base, ...answer(early, false)], DEFAULT_PROFILE, today)!;
    expect([no.lastPeriodStart, no.earlyBleedingQuestion]).toEqual(["2026-10-27", null]);
  });

  it("der Schalter „zählt nicht als Periode“ wirkt auch bei normalem Abstand", () => {
    const days = [...base, ...answer(period("2026-11-24"), false)];
    expect(groupPeriods(days)).toHaveLength(3);
    expect(bleedingEpisodes(days).at(-1)).toMatchObject({ start: "2026-11-24", status: "rejected" });
  });

  it("fragt nach zwei bestätigten kurzen Zyklen nicht mehr", () => {
    const days = [
      ...period("2026-09-01"),
      ...answer(period("2026-09-19"), true),
      ...answer(period("2026-10-07"), true),
      ...period("2026-10-25"),
    ];
    expect(groupPeriods(days).map((p) => p.start)).toEqual(["2026-09-01", "2026-09-19", "2026-10-07", "2026-10-25"]);
    expect(computeCycleInfo(days, DEFAULT_PROFILE, "2026-10-30")!.earlyBleedingQuestion).toBeNull();
  });
});
