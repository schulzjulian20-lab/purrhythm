import { describe, expect, it } from "vitest";
import {
  addDays,
  buildCycles,
  buildDoctorReport,
  classifyDate,
  computeCycleInfo,
  computeStats,
  DEFAULT_PROFILE,
  diffDays,
  bleedingEpisodes,
  groupPeriods,
  predictUpcoming,
  toISODate,
  weightedAverage,
  type PeriodDayInput,
} from "./cycle-engine";

/** n aufeinanderfolgende Periodentage ab start. */
function period(start: string, length = 5): PeriodDayInput[] {
  return Array.from({ length }, (_, i) => ({ date: addDays(start, i) }));
}

/** Perioden, die genau alle `cycleLengths[i]` Tage beginnen, startend bei `first`. */
function history(first: string, cycleLengths: number[], periodLength = 5): PeriodDayInput[] {
  let start = first;
  const days = period(start, periodLength);
  for (const len of cycleLengths) {
    start = addDays(start, len);
    days.push(...period(start, periodLength));
  }
  return days;
}

describe("Datums-Helfer", () => {
  it("rechnet über Monats-, Jahres- und Schaltjahrgrenzen", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(diffDays("2026-01-01", "2027-01-01")).toBe(365);
  });

  it("verschiebt bei Zeitumstellung keinen Tag", () => {
    expect(diffDays("2026-03-28", "2026-03-30")).toBe(2); // Sommerzeit-Start
    expect(diffDays("2026-10-24", "2026-10-26")).toBe(2); // Sommerzeit-Ende
  });

  it("toISODate nutzt den lokalen Kalendertag", () => {
    expect(toISODate(new Date(2026, 11, 18, 23, 59))).toBe("2026-12-18");
  });

  it("wirft bei ungültigem Datum", () => {
    expect(() => diffDays("18.12.2026", "2026-12-19")).toThrow();
  });
});

describe("groupPeriods / buildCycles", () => {
  it("Schmierblutung eröffnet keine Periode, und verlängert keine", () => {
    const spot = (date: string): PeriodDayInput => ({ date, flow_intensity: "spotting" });
    const real = (date: string): PeriodDayInput => ({ date, flow_intensity: "medium" });
    expect(groupPeriods([spot("2026-11-14")])).toEqual([]);
    const p = groupPeriods([spot("2026-11-30"), real("2026-12-01"), real("2026-12-02"), spot("2026-12-03")]);
    expect(p.map((x) => [x.start, x.end])).toEqual([["2026-12-01", "2026-12-02"]]);
  });

  it("Schmierblutung in der Zyklusmitte verschiebt die Prognose nicht", () => {
    const days = history("2026-10-01", [28, 28]);
    const before = computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-12");
    const after = computeCycleInfo([...days, { date: "2026-12-10", flow_intensity: "spotting" }], DEFAULT_PROFILE, "2026-12-12");
    expect(after).toEqual(before);
    expect(classifyDate("2026-12-10", [{ date: "2026-12-10", flow_intensity: "spotting" }], after, "2026-12-12")).toBe("spotting");
    const report = buildDoctorReport([...days, { date: "2026-12-10", flow_intensity: "spotting" }], [], "2026-12-12");
    expect(report.spottingDays).toEqual(["2026-12-10"]);
    expect(report.cycles).toHaveLength(3);
  });

  it("gruppiert aufeinanderfolgende Tage und ignoriert Reihenfolge & Duplikate", () => {
    const days = [...period("2026-11-01", 4), ...period("2026-10-04", 5), { date: "2026-11-02" }].reverse();
    const periods = groupPeriods(days);
    expect(periods.map((p) => [p.start, p.end, p.length])).toEqual([
      ["2026-10-04", "2026-10-08", 5],
      ["2026-11-01", "2026-11-04", 4],
    ]);
  });

  it("überbrückt kleine Lücken (≤ 2 fehlende Tage) innerhalb einer Periode", () => {
    const days = [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-05" }, { date: "2026-12-06" }];
    const periods = groupPeriods(days);
    expect(periods).toHaveLength(1);
    expect(periods[0]).toMatchObject({ start: "2026-12-01", end: "2026-12-06", length: 6 });
    expect(periods[0].days).toHaveLength(4);
  });

  it("trennt Perioden bei größerer Lücke", () => {
    const days = [{ date: "2026-12-01" }, { date: "2026-12-05" }];
    expect(bleedingEpisodes(days)).toHaveLength(2);
  });

  it("berechnet Zykluslängen und markiert Ausreißer", () => {
    const cycles = buildCycles(groupPeriods(history("2026-01-01", [28, 12, 91, 30]).map((d) => ({ ...d, counts_as_period: true }))));
    expect(cycles.map((c) => c.length)).toEqual([28, 12, 91, 30, null]);
    expect(cycles.map((c) => c.outlier)).toEqual([false, true, true, false, false]);
  });
});

describe("weightedAverage", () => {
  it("gewichtet jüngere Werte stärker", () => {
    // Gewichte 1,2,3 → (26*1 + 28*2 + 30*3) / 6 = 28.67
    expect(weightedAverage([26, 28, 30])).toBeCloseTo(28.667, 2);
  });

  it("nutzt nur die letzten 6 Werte", () => {
    expect(weightedAverage([99, 99, 28, 28, 28, 28, 28, 28])).toBe(28);
  });

  it("liefert null bei leerer Eingabe", () => {
    expect(weightedAverage([])).toBeNull();
  });
});

describe("computeCycleInfo — Erstzyklus & Grundfälle", () => {
  it("liefert null ohne geloggte Periode", () => {
    expect(computeCycleInfo([], DEFAULT_PROFILE, "2026-12-18")).toBeNull();
  });

  it("Erstzyklus: rechnet mit Profil-Standard (28/5/13)", () => {
    const info = computeCycleInfo(period("2026-12-10", 5), DEFAULT_PROFILE, "2026-12-18")!;
    expect(info.basis).toBe("profile");
    expect(info.cycleLength).toBe(28);
    expect(info.cycleDay).toBe(9);
    expect(info.nextPeriodStart).toBe("2027-01-07");
    expect(info.daysUntilNextPeriod).toBe(20);
    expect(info.ovulationDate).toBe("2026-12-25"); // 13 Tage vor 07.01.
    expect(info.fertileWindow).toEqual({ start: "2026-12-20", end: "2026-12-26" });
  });

  it("respektiert abweichendes Profil (Zyklus 31, Lutealphase 12)", () => {
    const profile = { avgCycleLength: 31, avgPeriodLength: 4, lutealPhaseLength: 12 };
    const info = computeCycleInfo(period("2026-12-01", 4), profile, "2026-12-05")!;
    expect(info.nextPeriodStart).toBe("2027-01-01");
    expect(info.ovulationDate).toBe("2026-12-20");
  });

  it("ignoriert zukünftige Einträge", () => {
    const days = [...period("2026-12-01", 5), { date: "2026-12-28" }];
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-10")!;
    expect(info.lastPeriodStart).toBe("2026-12-01");
  });
});

describe("computeCycleInfo — Phasen", () => {
  const days = period("2026-12-01", 5);
  const phaseOn = (date: string) => computeCycleInfo(days, DEFAULT_PROFILE, date)!.phase;

  it("durchläuft Menstruation → Follikel → Eisprung → Luteal → PMS", () => {
    expect(phaseOn("2026-12-01")).toBe("menstruation");
    expect(phaseOn("2026-12-05")).toBe("menstruation");
    expect(phaseOn("2026-12-06")).toBe("follicular");
    expect(phaseOn("2026-12-15")).toBe("follicular");
    expect(phaseOn("2026-12-16")).toBe("ovulation"); // 29.12. − 13
    expect(phaseOn("2026-12-17")).toBe("luteal");
    expect(phaseOn("2026-12-23")).toBe("luteal");
    expect(phaseOn("2026-12-24")).toBe("pms"); // 5 Tage vor 29.12.
    expect(phaseOn("2026-12-28")).toBe("pms");
  });

  it("zeigt Menstruation auch am Folgetag noch, solange die Länge noch nicht erreicht ist", () => {
    // Nur 2 Tage geloggt, heute Tag 3 von erwarteten 5 → vermutlich noch nicht nachgetragen
    const info = computeCycleInfo(period("2026-12-01", 2), DEFAULT_PROFILE, "2026-12-03")!;
    expect(info.phase).toBe("menstruation");
    // …aber nicht mehr, wenn schon 2 Tage Pause
    const later = computeCycleInfo(period("2026-12-01", 2), DEFAULT_PROFILE, "2026-12-04")!;
    expect(later.phase).toBe("follicular");
  });

  it("markiert das fruchtbare Fenster (Eisprung −5 bis +1)", () => {
    const at = (d: string) => computeCycleInfo(days, DEFAULT_PROFILE, d)!.isFertileToday;
    expect(at("2026-12-10")).toBe(false);
    expect(at("2026-12-11")).toBe(true);
    expect(at("2026-12-17")).toBe(true);
    expect(at("2026-12-18")).toBe(false);
  });

  it("legt den Eisprung bei sehr kurzem Zyklus nie in die Blutung", () => {
    // 24 Tage ist die kürzeste Länge, bei der noch ein Eisprung gezeigt wird
    const profile = { avgCycleLength: 24, avgPeriodLength: 10, lutealPhaseLength: 14 };
    const info = computeCycleInfo(period("2026-12-01", 10), profile, "2026-12-11")!;
    expect(info.ovulationDate! >= "2026-12-12").toBe(true);
  });
});

describe("computeCycleInfo — Verlauf, Verspätung, Unregelmäßigkeit", () => {
  it("lernt aus der Historie (Ø der letzten Zyklen statt Profil)", () => {
    const days = history("2026-06-01", [30, 30, 30, 30]); // Starts: 06-01, 07-01, 07-31, 08-30, 09-29
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-10-05")!;
    expect(info.basis).toBe("history");
    expect(info.cycleLength).toBe(30);
    expect(info.nextPeriodStart).toBe("2026-10-29");
    expect(info.uncertaintyDays).toBe(2); // nie 0: auch ein sehr gleichmäßiger Verlauf bleibt eine Schätzung
  });

  it("gewichtet den jüngsten Zyklus stärker", () => {
    const days = history("2026-03-01", [26, 26, 26, 34]);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-07-15")!;
    // (26*1 + 26*2 + 26*3 + 34*4) / 10 = 29.2 → 29
    expect(info.cycleLength).toBe(29);
  });

  it("verspätete Periode: negative Restdauer, Verspätungs-Tage, Zyklustag zählt weiter", () => {
    const days = history("2026-09-01", [28, 28]); // letzte Periode: 2026-10-27
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-11-29")!; // fällig war 11-24
    expect(info.nextPeriodStart).toBe("2026-11-24");
    expect(info.isLate).toBe(true);
    expect(info.daysLate).toBe(5);
    expect(info.daysUntilNextPeriod).toBe(-5);
    expect(info.cycleDay).toBe(34);
    expect(info.phase).toBe("overdue");
  });

  it("nicht verspätet am erwarteten Tag selbst", () => {
    const days = history("2026-09-01", [28, 28]);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-11-24")!;
    expect(info.isLate).toBe(false);
    expect(info.daysUntilNextPeriod).toBe(0);
    expect(info.phase).toBe("pms");
  });

  it("unregelmäßige Zyklen: Unsicherheit steigt ohne Deckel", () => {
    const days = history("2026-01-01", [22, 41, 25, 44, 21]);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-08-01")!;
    expect(info.uncertaintyDays).toBe(9);
  });

  it("Lücke im Tracking (3 Monate nichts geloggt) verfälscht den Schnitt nicht", () => {
    // 28, 28, dann Pause: Zyklus von 91 Tagen → Ausreißer, wird ignoriert
    const days = history("2026-01-01", [28, 28, 91]);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-06-20")!;
    expect(info.cycleLength).toBe(28);
  });

  it("Zwischenblutung (zu kurzer Zyklus) wird nicht in den Schnitt übernommen", () => {
    const days = [...history("2026-01-01", [28, 28, 28]), ...period("2026-04-07", 1)]; // 12 Tage nach Start
    // Bis zur Antwort auf die Rückfrage keine neue Periode, also auch kein 12-Tage-Zyklus
    expect(groupPeriods(days)).toHaveLength(4);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-04-20")!;
    expect(info.cycleLength).toBe(28);
  });

  it("laufende Periode zieht die durchschnittliche Periodenlänge nicht nach unten", () => {
    const days = [...history("2026-08-01", [28, 28], 6), ...period("2026-09-26", 2)];
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-09-27")!;
    expect(info.periodLength).toBe(6);
  });
});

describe("computeStats", () => {
  it("liefert Durchschnitt, Min/Max, Streuung und Regelmäßigkeit", () => {
    const stats = computeStats(history("2026-01-01", [27, 28, 29, 28]), "2026-06-01");
    expect(stats.cycleCount).toBe(4);
    expect(stats.validCycleCount).toBe(4);
    expect(stats.shortestCycle).toBe(27);
    expect(stats.longestCycle).toBe(29);
    expect(stats.avgCycleLength).toBeGreaterThan(27.5);
    expect(stats.avgCycleLength).toBeLessThan(28.5);
    expect(stats.regularity).toBe("regular");
    expect(stats.history[0].length).toBeNull(); // laufender Zyklus zuerst
  });

  it("stuft stark schwankende Zyklen als unregelmäßig ein", () => {
    const stats = computeStats(history("2026-01-01", [21, 40, 24, 44]), "2026-08-01");
    expect(stats.regularity).toBe("irregular");
  });

  it("meldet 'unknown' bei zu wenig Daten", () => {
    const stats = computeStats(history("2026-01-01", [28]), "2026-03-01");
    expect(stats.regularity).toBe("unknown");
    expect(computeStats([], "2026-03-01").avgCycleLength).toBeNull();
  });
});

describe("predictUpcoming & classifyDate", () => {
  const days = history("2026-09-01", [28, 28]); // Starts 09-01, 09-29, 10-27
  const today = "2026-11-05";
  const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;

  it("sagt mehrere Zyklen im Abstand der Zykluslänge voraus", () => {
    const up = predictUpcoming(info, today, 3);
    expect(up.map((u) => u.periodStart)).toEqual(["2026-11-24", "2026-12-22", "2027-01-19"]);
    expect(up[0].periodEnd).toBe("2026-11-28");
    // Eisprung gehört zum jeweils eigenen Zyklus: Start 11-24 + (28 − 13) Tage
    expect(up[0].ovulationDate).toBe("2026-12-09");
    expect(info.ovulationDate).toBe("2026-11-11"); // laufender Zyklus
  });

  it("Prognose bleibt bei überfälliger Periode am erwarteten Tag", () => {
    const late = computeCycleInfo(days, DEFAULT_PROFILE, "2026-11-29")!;
    expect(predictUpcoming(late, "2026-11-29", 1)[0].periodStart).toBe(late.nextPeriodStart);
  });

  it("klassifiziert Kalendertage", () => {
    expect(classifyDate("2026-10-28", days, info, today)).toBe("period");
    expect(classifyDate("2026-11-11", days, info, today)).toBe("ovulation");
    expect(classifyDate("2026-11-07", days, info, today)).toBe("fertile");
    expect(classifyDate("2026-11-25", days, info, today)).toBe("predicted-period");
    expect(classifyDate("2026-11-20", days, info, today)).toBe("none");
    expect(classifyDate("2026-12-07", days, info, today)).toBe("fertile"); // nächster Zyklus: Eisprung 12-08
  });

  it("keine Prognose-Markierung in der Vergangenheit und ohne Daten", () => {
    expect(classifyDate("2026-11-01", days, info, today)).toBe("none");
    expect(classifyDate("2026-11-27", [], null, today)).toBe("none");
  });
});

describe("buildDoctorReport", () => {
  const days = history("2026-01-01", [28, 29, 27, 28, 30], 5);
  const logs = [
    { date: "2026-02-01", symptoms: ["Krämpfe", "Kopfschmerzen"], moods: ["gereizt"], note: " Starke Schmerzen " },
    { date: "2026-03-01", symptoms: ["Krämpfe"], moods: ["müde"], note: "" },
    { date: "2026-03-02", symptoms: ["Krämpfe", "Krämpfe"], moods: [], note: null },
    { date: "2024-01-01", symptoms: ["Alt"], moods: [], note: "zu alt" },
  ];
  const report = buildDoctorReport(days, logs, "2026-07-01", 12);

  it("enthält Zeitraum, Zyklen und Statistik", () => {
    expect(report.generatedOn).toBe("2026-07-01");
    expect(report.range.end).toBe("2026-07-01");
    expect(report.cycles.length).toBe(6);
    expect(report.stats.avgCycleLength).not.toBeNull();
    expect(report.periods[0].start).toBe("2026-01-01");
  });

  it("zählt Symptome je Tag (nicht doppelt pro Tag), sortiert absteigend, und filtert nach Zeitraum", () => {
    expect(report.symptomFrequency[0]).toEqual({ symptom: "Krämpfe", days: 3 });
    expect(report.symptomFrequency.find((s) => s.symptom === "Alt")).toBeUndefined();
    expect(report.moodFrequency).toHaveLength(2);
  });

  it("übernimmt nur nicht-leere Notizen im Zeitraum, getrimmt", () => {
    expect(report.notes).toEqual([{ date: "2026-02-01", note: "Starke Schmerzen" }]);
  });

  it("Periode über die Zeitraumgrenze: Kennzahlen meinen dieselben Zyklen wie die Tabelle", () => {
    // Zeitraum ab 2025-07-01; die erste Periode beginnt 2 Tage davor und reicht hinein
    const days = history("2025-06-29", [28, 28, 28, 28], 5);
    // enger Zeitraum: 5 Monate = 152 Tage → Start 2025-07-01
    const tight = buildDoctorReport(days, [], "2025-11-30", 5);
    expect(tight.range.start).toBe("2025-07-01");
    expect(tight.periods.map((p) => p.start)).not.toContain("2025-06-29"); // abgeschnittene Periode gehört nicht in die Tabelle
    expect(tight.periods.map((p) => p.start)).toEqual(["2025-07-27", "2025-08-24", "2025-09-21", "2025-10-19"]);
    // Statistik passt zur Tabelle: 3 abgeschlossene Zyklen à 28 Tage, kein Rest-Zyklus durch eine gekappte Periode
    expect(tight.stats.cycleCount).toBe(tight.cycles.filter((c) => c.length !== null).length);
    expect(tight.stats.cycleCount).toBe(3);
    expect(tight.stats.avgCycleLength).toBe(28);
    expect(tight.stats.avgPeriodLength).toBe(5);
    expect(tight.stats.history.map((c) => c.start).sort()).toEqual(tight.cycles.map((c) => c.start).sort());
  });
});
