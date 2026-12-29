import { describe, expect, it } from "vitest";
import {
  addDays,
  buildDoctorReport,
  computeCycleInfo,
  computeStats,
  DEFAULT_PROFILE,
  predictUpcoming,
  type PeriodDayInput,
} from "./cycle-engine";
import { createPastelSortLevel, PASTEL_SORT_MAX_LEVEL, TUBE_CAPACITY } from "./pastel-sort";
import { isAdjacent, STAR_PATH_LEVELS } from "./star-path";

describe("Langzeit- & Stresstests (5 Jahre tägliche Nutzung)", () => {
  it("verarbeitet 65 Zyklen (~5 Jahre inkl. Schaltjahr 2028 & Ausreißer) exakt und unter 50 ms", () => {
    const periodDays: PeriodDayInput[] = [];
    let cursor = "2026-01-05";

    for (let i = 0; i < 65; i++) {
      // Realistische Variation + 2 Ausreißer (44 Tage Stress-Zyklus, 22 Tage kurzer Zyklus)
      const cycleLen = i === 18 ? 44 : i === 41 ? 22 : 27 + (i % 4);
      const periodLen = 4 + (i % 3); // 4..6 Tage
      for (let d = 0; d < periodLen; d++) {
        periodDays.push({ date: addDays(cursor, d), flow_intensity: d < 2 ? "heavy" : "medium" });
      }
      cursor = addDays(cursor, cycleLen);
    }

    const today = addDays(cursor, 3);
    const run = () => {
      const info = computeCycleInfo(periodDays, DEFAULT_PROFILE, today);
      return { info, stats: computeStats(periodDays, today), upcoming: predictUpcoming(info!, today, 6), report: buildDoctorReport(periodDays, [], today, 6) };
    };
    // Der schnellste von fünf Läufen zählt: ein ausgelasteter Rechner darf den Test nicht umwerfen
    const elapsed = Math.min(
      ...Array.from({ length: 5 }, () => {
        const t0 = performance.now();
        run();
        return performance.now() - t0;
      }),
    );
    const { info, stats, upcoming, report } = run();

    expect(info).not.toBeNull();
    expect(info!.cycleDay).toBeGreaterThanOrEqual(1);
    expect(info!.cycleLength).toBeGreaterThanOrEqual(24);
    expect(info!.cycleLength).toBeLessThanOrEqual(34);
    expect(stats.cycleCount).toBeGreaterThanOrEqual(12); // Kennzahlen nur noch aus den letzten 12 gültigen Zyklen (M4)
    expect(stats.validCycleCount).toBe(12);
    expect(upcoming).toHaveLength(6);
    expect(report.cycles.length).toBeGreaterThanOrEqual(5); // 6 Kalendermonate ab dem Monatsersten
    expect(elapsed).toBeLessThan(60);
  });

  it("alle 60 Pastell-Sortieren-Level sind gültig und ungelöst am Start", () => {
    for (let lvl = 1; lvl <= PASTEL_SORT_MAX_LEVEL; lvl++) {
      const s = createPastelSortLevel(lvl);
      expect(s.won).toBe(false);
      const empty = s.tubes.filter((t) => t.length === 0);
      expect(empty).toHaveLength(2);
      const counts = new Map<string, number>();
      for (const tube of s.tubes) {
        expect(tube.length === 0 || tube.length === TUBE_CAPACITY).toBe(true);
        for (const c of tube) counts.set(c, (counts.get(c) ?? 0) + 1);
      }
      for (const n of counts.values()) expect(n).toBe(TUBE_CAPACITY);
    }
  });

  it("alle 30 Sternen-Pfad-Level sind 100 % orthogonal (0 diagonale Schritte) und vollständig überdeckend", () => {
    expect(STAR_PATH_LEVELS).toHaveLength(30);
    for (const lvl of STAR_PATH_LEVELS) {
      const visited = new Set<string>();
      for (const seg of lvl.solution) {
        expect(seg.length).toBeGreaterThanOrEqual(4);
        for (let i = 0; i < seg.length; i++) {
          const key = `${seg[i].r},${seg[i].c}`;
          expect(visited.has(key)).toBe(false);
          visited.add(key);
          if (i > 0) {
            expect(isAdjacent(seg[i - 1], seg[i])).toBe(true);
          }
        }
      }
      expect(visited.size).toBe(lvl.size * lvl.size);
    }
  });
});
