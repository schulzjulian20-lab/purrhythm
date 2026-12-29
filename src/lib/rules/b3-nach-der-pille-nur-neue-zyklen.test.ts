import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { buildDoctorReport, computeCycleInfo, computeStats, DEFAULT_PROFILE, type PillRange } from "../cycle-engine";

const pill: PillRange[] = [{ from: "2026-01-01", to: "2026-06-01" }];
const profile = { ...DEFAULT_PROFILE, pill };

describe("B3: nach dem Absetzen zählen nur die Zyklen danach", () => {
  // Fall A: unregelmäßig vor der Pille, danach drei Mal 28 Tage
  const irregular = [...history("2025-06-01", [24, 38, 24, 38]), ...history("2026-07-01", [28, 28, 28])];

  it("Prognose, Verlauf und Bericht nennen dieselbe neue Regelmäßigkeit", () => {
    const info = computeCycleInfo(irregular, profile, "2026-09-30")!;
    expect(info).toMatchObject({ fertileHidden: null, practiceHint: false, cycleLength: 28, provisional: false });
    expect(computeStats(irregular, "2026-09-30", 12, { pill }).regularity).toBe("regular");
    expect(buildDoctorReport(irregular, [], "2026-09-30", 12, pill).stats.regularity).toBe("regular");
    // Durchschnitt und Extremwerte im Verlauf bleiben über die ganze Historie
    expect(computeStats(irregular, "2026-09-30", 12, { pill })).toMatchObject({ shortestCycle: 24, longestCycle: 38 });
  });

  // Fall B: lange Zyklen vor der Pille, danach erst eine Periode
  const long = [...history("2025-07-01", [45, 45, 45]), ...history("2026-07-01", [])];

  it("ohne neuen Zyklus: früherer Durchschnitt nur als vorläufiger Startwert", () => {
    const info = computeCycleInfo(long, profile, "2026-07-10")!;
    expect(info).toMatchObject({ cycleLength: 45, provisional: true, uncertaintyDays: 5, practiceHint: false, fertileHidden: "afterPill" });
  });

  it("ab dem ersten neuen Zyklus zählt nur dessen Länge", () => {
    const info = computeCycleInfo([...long, ...history("2026-07-29", [])], profile, "2026-08-01")!;
    expect(info).toMatchObject({ cycleLength: 28, provisional: false, uncertaintyDays: 4, reliable: true });
  });

  it("ohne frühere eigene Zyklen gilt der Profilwert, vorläufig", () => {
    const info = computeCycleInfo(history("2026-07-01", []), profile, "2026-07-10")!;
    expect(info).toMatchObject({ cycleLength: 28, provisional: true, uncertaintyDays: 5 });
  });

  it("nur unbrauchbare Zyklen seit dem Absetzen: keine verlässliche Prognose", () => {
    const info = computeCycleInfo([...long, ...history("2026-10-12", [])], profile, "2026-10-14")!;
    expect(info.reliable).toBe(false);
  });
});
