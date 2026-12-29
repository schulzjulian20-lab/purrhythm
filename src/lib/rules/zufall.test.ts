import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { classifyDate, afterPill, buildCycles, buildDoctorReport, isPillTime, computeCycleInfo, computeStats, DEFAULT_PROFILE, diffDays, addDays, groupPeriods, predictUpcoming, type PeriodDayInput } from "../cycle-engine";
import { computePillDay, changeScheme, DEFAULT_PILL_PREFS, pillRanges, type PillPrefs, type PillRegimen } from "../pill";

/** Fester Startwert, damit ein Fehlschlag reproduzierbar ist. */
const SEED = 20261226;
function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(SEED);
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

function randomDays(): { days: PeriodDayInput[]; end: string } {
  let start = addDays("2024-01-01", int(0, 300));
  const days: PeriodDayInput[] = [];
  const base = int(16, 80);
  for (let i = 0, n = int(1, 16); i < n; i++) {
    const len = int(1, 10);
    for (const d of period(start, len)) {
      const r = rnd();
      days.push({ ...d, flow_intensity: r < 0.1 ? "spotting" : "medium", ...(rnd() < 0.03 ? { counts_as_period: rnd() < 0.5 } : {}) });
    }
    start = addDays(start, rnd() < 0.15 ? int(8, 130) : Math.max(12, base + int(-6, 6)));
  }
  return { days, end: addDays(days.at(-1)!.date, int(0, 120)) };
}

describe(`Zufallstests (Startwert ${SEED})`, () => {
  it("2000 zufällige Verläufe halten die Grundregeln", () => {
    for (let run = 0; run < 2000; run++) {
      const { days, end } = randomDays();
      const profile = { ...DEFAULT_PROFILE, avgCycleLength: int(15, 90), avgPeriodLength: int(1, 10) };
      const info = computeCycleInfo(days, profile, end);
      const periods = groupPeriods(days);
      expect(periods.every((p, i) => i === 0 || p.start > periods[i - 1].end)).toBe(true);
      computeStats(days, end);
      if (!info) continue;
      const where = `Lauf ${run}`;
      expect(info.uncertaintyDays, where).toBeGreaterThanOrEqual(2);
      expect(info.cycleDay, where).toBeGreaterThanOrEqual(1);
      expect(diffDays(info.lastPeriodStart, info.nextPeriodStart), where).toBe(info.cycleLength);
      if (info.ovulationDate) {
        expect(info.ovulationDate < info.nextPeriodStart, `${where}: Eisprung nach der nächsten Periode`).toBe(true);
        expect(info.ovulationDate > info.lastPeriodStart, where).toBe(true);
        expect(info.cycleLength >= 24 && info.cycleLength <= 38, where).toBe(true);
      }
      const upcoming = predictUpcoming(info, end, 6);
      upcoming.forEach((c, i) => {
        expect(c.periodStart > (i ? upcoming[i - 1].periodEnd : info.lastPeriodStart), where).toBe(true);
        if (c.ovulationDate) expect(c.ovulationDate > c.periodEnd && c.ovulationDate < addDays(c.periodStart, info.cycleLength), where).toBe(true);
      });
      const kind = classifyDate(addDays(end, int(1, 60)), days, info, end);
      if (info.fertileHidden) expect(["ovulation", "fertile", "buffer"], where).not.toContain(kind);
      if (info.daysLate >= 7) expect(upcoming, where).toEqual([]);
    }
  });

  it("Schema-Wechsel: jeder Tag ab dem ersten Start hat genau einen gültigen Blister-Tag, davor keinen", () => {
    const regimens: PillRegimen[] = ["21+7", "24+4", "28"];
    for (let run = 0; run < 300; run++) {
      let pill: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2025-01-01" };
      let today = "2025-01-01";
      for (let i = 0, n = int(1, 6); i < n; i++) {
        today = addDays(today, int(1, 90));
        pill = changeScheme(pill, rnd() < 0.5 ? { regimen: regimens[int(0, 2)] } : { packStart: addDays(today, -int(0, 40)) }, today);
      }
      const first = pill.history?.[0]?.packStart ?? pill.packStart!;
      expect(computePillDay(pill, addDays(first, -1))).toBeNull();
      for (let i = 0; i < 200; i += 7) {
        const day = computePillDay(pill, addDays(first, i))!;
        expect(day.packDay >= 1 && day.packDay <= 28, `Lauf ${run}`).toBe(true);
      }
    }
  });

  it("Pille an und aus: Abschnitte überschneiden sich nie, die Lücke bleibt frei, kein Zyklus reicht in die Pillenzeit", () => {
    for (let run = 0; run < 500; run++) {
      const { days, end } = randomDays();
      let pill: PillPrefs = { ...DEFAULT_PILL_PREFS };
      let today = days[0].date;
      for (let i = 0, n = int(1, 7); i < n; i++) {
        today = addDays(today, rnd() < 0.2 ? 0 : int(1, 120));
        pill = changeScheme(pill, rnd() < 0.7 ? { enabled: !pill.enabled } : { regimen: rnd() < 0.5 ? "24+4" : "28" }, today);
      }
      const ranges = pillRanges(pill);
      const where = `Lauf ${run}`;
      ranges.forEach((r, i) => {
        expect(r.to === null || r.to > r.from, where).toBe(true);
        if (i) expect(ranges[i - 1].to !== null && ranges[i - 1].to! < r.from, where).toBe(true);
        expect(computePillDay(pill, r.from), where).not.toBeNull();
        if (r.to) expect(computePillDay(pill, r.to), where).toBeNull();
      });
      expect(ranges.some((r) => r.to === null), where).toBe(pill.enabled);
      const at = end > today ? end : today;
      const periods = groupPeriods(days, ranges);
      // Einzige Ausnahme: die Periode, mit der die Pille beginnt
      expect(periods.every((p) => !isPillTime(p.start, ranges.filter((r) => r.from !== p.start))), where).toBe(true);
      const counted = buildCycles(periods, days, ranges).filter((c) => c.nextStart !== null && !c.interrupted);
      expect(counted.every((c) => ranges.every((r) => r.from < c.start || r.from >= c.nextStart!)), where).toBe(true);
      const info = computeCycleInfo(days, { ...DEFAULT_PROFILE, pill: ranges }, at);
      if (afterPill(days, ranges, at)) expect(info, where).toBeNull();
      computeStats(days, at, 12, { pill: ranges });
      buildDoctorReport(days, [], at, 12, ranges);
    }
  });
});
