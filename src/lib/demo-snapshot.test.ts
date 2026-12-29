import { describe, expect, it } from "vitest";
import { cleanLibido, cleanSexActivities, moods, symptoms } from "./catalog";
import { addDays, computeCycleInfo, computeStats, diffDays } from "./cycle-engine";
import { buildDemoSnapshot, DEMO_CYCLE_DAY_TODAY, DEMO_PACK_DAY_TODAY } from "./demo-snapshot";
import { computePillDay } from "./pill";
import { buildBlisterHistory, buildCurrentBlister, pillAdherenceStats } from "./pill-history";

const TODAY = "2026-12-21";
const SYMPTOM_IDS = new Set(symptoms().map((s) => s.id));
const MOOD_IDS = new Set(moods().map((m) => m.id));

describe("buildDemoSnapshot — gemeinsam", () => {
  for (const mode of ["pill", "cycle"] as const) {
    describe(mode, () => {
      const snap = buildDemoSnapshot(mode, TODAY);

      it("ist deterministisch und rein", () => {
        expect(buildDemoSnapshot(mode, TODAY)).toEqual(snap);
        expect(buildDemoSnapshot(mode, TODAY)).not.toBe(snap);
      });

      it("deckt ~9 Monate ab, liegt nie in der Zukunft und hat sortierte, eindeutige Tage", () => {
        const dates = [...snap.periodDays.map((d) => d.date), ...snap.dailyLogs.map((l) => l.date)].sort();
        const span = diffDays(dates[0], TODAY);
        expect(span).toBeGreaterThanOrEqual(255);
        expect(span).toBeLessThanOrEqual(285);
        expect(dates[dates.length - 1] <= TODAY).toBe(true);
        for (const list of [snap.periodDays.map((d) => d.date), snap.dailyLogs.map((l) => l.date)]) {
          expect(new Set(list).size).toBe(list.length);
          expect([...list].sort()).toEqual(list);
        }
      });

      it("ist ein fertig eingerichtetes Profil ohne Zettel", () => {
        expect(snap.profile).not.toBeNull();
        expect(snap.profile!.onboarding_completed).toBe(true);
        expect(snap.notes).toEqual([]);
      });

      it("hat reichhaltige, gültige Einträge (Symptome, Stimmung, Energie, Schmerz, Ausfluss, Sex & Lust)", () => {
        const logs = snap.dailyLogs;
        expect(logs.length).toBeGreaterThan(150);
        expect(logs.some((l) => l.symptoms.length > 0)).toBe(true);
        expect(logs.some((l) => l.moods.length > 0)).toBe(true);
        expect(logs.some((l) => l.energy_level != null)).toBe(true);
        expect(logs.some((l) => l.pain_level != null)).toBe(true);
        expect(logs.some((l) => l.discharge)).toBe(true);
        expect(logs.some((l) => (l.sex_activities?.length ?? 0) > 0)).toBe(true);
        expect(logs.some((l) => l.libido)).toBe(true);
        expect(logs.filter((l) => l.note).length).toBeGreaterThanOrEqual(10);
        for (const l of logs) {
          for (const s of l.symptoms) expect(SYMPTOM_IDS.has(s), `Symptom ${s}`).toBe(true);
          for (const m of l.moods) expect(MOOD_IDS.has(m), `Stimmung ${m}`).toBe(true);
          if (l.energy_level != null) expect([1, 2, 3, 4, 5]).toContain(l.energy_level);
          if (l.pain_level != null) expect([1, 2, 3, 4, 5]).toContain(l.pain_level);
          // Sex-/Lust-Werte überstehen die Store-Bereinigung unverändert (also gültig & ohne Widerspruch)
          expect(cleanSexActivities(l.sex_activities)).toEqual(l.sex_activities);
          expect(cleanLibido(l.libido)).toEqual(l.libido ?? null);
          const empty =
            l.symptoms.length === 0 && l.moods.length === 0 && !l.discharge && !l.note && l.energy_level == null && l.pain_level == null && !l.pill_status && !(l.sex_activities?.length) && !l.libido;
          expect(empty, `leerer Eintrag ${l.date}`).toBe(false);
        }
      });

      it("wandert mit `today` (alles relativ)", () => {
        const later = buildDemoSnapshot(mode, "2027-03-04");
        const shift = diffDays(TODAY, "2027-03-04");
        expect(later.periodDays.map((d) => d.date)).toEqual(snap.periodDays.map((d) => addDays(d.date, shift)));
        expect(later.dailyLogs.length).toBe(snap.dailyLogs.length);
      });
    });
  }
});

describe("buildDemoSnapshot — Pillen-Demo", () => {
  const snap = buildDemoSnapshot("pill", TODAY);
  const pill = snap.profile!.pill_prefs!;

  it("21+7 aktiv, heute Blister-Tag 14 (noch 7 Pillen bis zur Pause)", () => {
    expect(pill.enabled).toBe(true);
    expect(pill.regimen).toBe("21+7");
    const d = computePillDay(pill, TODAY)!;
    expect(d.packDay).toBe(DEMO_PACK_DAY_TODAY);
    expect(d.isBreak).toBe(false);
    expect(d.daysUntilBreak - 1).toBe(7);
  });

  it("realistische Einnahmetreue (90–99 %) mit verspäteten und vergessenen Tagen und guter aktueller Serie", () => {
    const a = pillAdherenceStats(pill, snap.periodDays, snap.dailyLogs, TODAY);
    expect(a.hasLogs).toBe(true);
    expect(a.onTimeRate).toBeGreaterThanOrEqual(90);
    expect(a.onTimeRate).toBeLessThanOrEqual(99);
    expect(a.late).toBeGreaterThanOrEqual(4);
    expect(a.missed).toBeGreaterThanOrEqual(2);
    expect(a.unlogged).toBeLessThanOrEqual(12);
    expect(a.streak).toBeGreaterThanOrEqual(10);
  });

  it("heute ist noch offen (antippbar), Pausen tragen keine Pillen-Logs", () => {
    const today = buildCurrentBlister(pill, snap.periodDays, snap.dailyLogs, TODAY).find((s) => s.isToday)!;
    expect(today.pillStatus).toBeNull();
    for (const l of snap.dailyLogs) {
      if (l.pill_status) expect(computePillDay(pill, l.date)!.isBreak).toBe(false);
    }
  });

  it("jede Pause hat eine Abbruchblutung (Ø 3–5 Tage) und es gibt 10 Blister in der Historie", () => {
    const a = pillAdherenceStats(pill, snap.periodDays, snap.dailyLogs, TODAY);
    expect(a.bleeding.kind).toBe("break");
    expect(a.bleeding.blisters).toBe(9);
    expect(a.bleeding.avgDays).toBeGreaterThanOrEqual(3);
    expect(a.bleeding.avgDays).toBeLessThanOrEqual(5);
    const hist = buildBlisterHistory(pill, snap.periodDays, snap.dailyLogs, TODAY, 12);
    expect(hist).toHaveLength(10);
    expect(hist[0].isCurrent).toBe(true);
    expect(hist.slice(1).every((b) => b.bleedingDays >= 2)).toBe(true);
  });

  it("enthält nur Pillen-Status in der Pillen-Demo", () => {
    expect(snap.dailyLogs.some((l) => l.pill_status === "late")).toBe(true);
    expect(snap.dailyLogs.some((l) => l.pill_status === "missed")).toBe(true);
    expect(buildDemoSnapshot("cycle", TODAY).dailyLogs.some((l) => l.pill_status)).toBe(false);
  });
});

describe("buildDemoSnapshot — Zyklus-Demo", () => {
  const snap = buildDemoSnapshot("cycle", TODAY);

  it("ohne Pille, laufender Zyklus bei Tag 12", () => {
    expect(snap.profile!.pill_prefs?.enabled).toBe(false);
    const info = computeCycleInfo(snap.periodDays, { avgCycleLength: 28, avgPeriodLength: 5, lutealPhaseLength: 14 }, TODAY)!;
    expect(info.cycleDay).toBe(DEMO_CYCLE_DAY_TODAY);
  });

  it("8 abgeschlossene Zyklen, genau 1 auffällig langer, er zählt in der Statistik mit", () => {
    const stats = computeStats(snap.periodDays, TODAY);
    expect(stats.cycleCount).toBe(8);
    const outliers = stats.history.filter((c) => c.suspect);
    expect(outliers).toHaveLength(1);
    expect(outliers[0].length).toBe(52);
    expect(stats.validCycleCount).toBe(8);
    expect(stats.avgCycleLength).toBeGreaterThanOrEqual(27);
    expect(stats.avgCycleLength).toBeLessThanOrEqual(33);
    expect(stats.history.length).toBe(9);
  });

  it("Ausprobier-Seite: ohne Ausreißer, mit Prognose und fruchtbaren Tagen", () => {
    const calm = buildDemoSnapshot("cycle", TODAY, "de", true);
    const info = computeCycleInfo(calm.periodDays, { avgCycleLength: 28, avgPeriodLength: 5, lutealPhaseLength: 13 }, TODAY)!;
    expect(info.reliable).toBe(true);
    expect(info.cycleDay).toBe(12);
    expect(info.ovulationDate).not.toBeNull();
  });

  it("Perioden dauern 3–6 Tage", () => {
    const stats = computeStats(snap.periodDays, TODAY);
    for (const c of stats.history) {
      expect(c.periodLength).toBeGreaterThanOrEqual(3);
      expect(c.periodLength).toBeLessThanOrEqual(6);
    }
  });
});
