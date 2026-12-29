import { describe, expect, it } from "vitest";
import { period } from "../../../test/history";
import { cycleLengthText } from "../../components/format";
import { bleedingEpisodes, buildDoctorReport, computeStats, type PillRange } from "../cycle-engine";

// Perioden ab 8. Mai und 7. Juni, am 7. Juni beginnt die Pille
const days = [...period("2026-05-08", 5), ...period("2026-06-07", 5)];
const on: PillRange[] = [{ from: "2026-06-07", to: null }];
const texts = (d: typeof days, today: string, pill: PillRange[]) => buildDoctorReport(d, [], today, 12, pill).cycles.map((c) => cycleLengthText(c));
const statuses = (d: typeof days, pill: PillRange[]) => bleedingEpisodes(d, pill).map((e) => e.status);

describe("M7: Pillenstart am ersten Periodentag", () => {
  it("schließt den Zyklus davor ab: 30 Tage zählen in Statistik und Bericht", () => {
    expect(statuses(days, on)).toEqual(["period", "period"]);
    expect(computeStats(days, "2026-06-20", 12, { pill: on })).toMatchObject({ validCycleCount: 1, avgCycleLength: 30 });
    expect(texts(days, "2026-06-20", on)).toEqual(["30 Tage", "durch Pille beendet"]);
  });

  it("die Zeit mit Pille wird nie ein Zyklus, auch nicht nach dem Absetzen", () => {
    const off: PillRange[] = [{ from: "2026-06-07", to: "2026-08-01" }];
    const back = [...days, ...period("2026-07-01", 4), ...period("2026-08-20", 5)];
    expect(statuses(back, off)).toEqual(["period", "period", "pill", "period"]);
    expect(computeStats(back, "2026-09-01", 12, { pill: off })).toMatchObject({ validCycleCount: 1, avgCycleLength: 30, longestCycle: 30 });
  });

  it("Pillenstart einen Tag vor der Blutung oder kurz nach einer anderen Pillenzeit: weiter eine Blutung mit Pille", () => {
    expect(statuses(days, [{ from: "2026-06-06", to: null }])).toEqual(["period", "pill"]);
    expect(statuses(days, [{ from: "2026-05-20", to: "2026-06-03" }, ...on])).toEqual(["period", "pill"]);
  });

  it("Pillenstart am zweiten Tag: wie bisher eine normale Periode", () => {
    const second: PillRange[] = [{ from: "2026-06-08", to: null }];
    expect(texts(days, "2026-06-20", second)).toEqual(["30 Tage", "durch Pille beendet"]);
  });

  it("eine frühe Blutung am Starttag fragt nicht nach und zählt nicht", () => {
    const early = [...period("2026-05-25", 5), ...period("2026-06-07", 3)];
    expect(statuses(early, on)).toEqual(["period", "pill"]);
  });
});
