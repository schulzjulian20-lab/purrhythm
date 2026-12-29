import { describe, expect, it } from "vitest";
import { addDays, computeCycleInfo } from "./cycle-engine";
import { CAP_DEG, GAP_DEG, minArcGap, pillRingShape, ringArcs, ringGeometry } from "./ring-arcs";

const TODAY = "2026-12-19";

/** Echter Engine-Zustand: eine Periode, Profil-Werte für Länge/Dauer. */
function geoFor(len: number, per: number, cd = 5, luteal = 14) {
  const start = addDays(TODAY, -(cd - 1));
  const days = Array.from({ length: Math.min(per, cd) }, (_, i) => ({ date: addDays(start, i), flow_intensity: "medium" as const }));
  const info = computeCycleInfo(days, { avgCycleLength: len, avgPeriodLength: per, lutealPhaseLength: luteal }, TODAY);
  if (!info) throw new Error("no info");
  return ringGeometry(info);
}

describe("ringArcs", () => {
  it("Kurzer Zyklus mit langer Periode: Fruchtbar beginnt erst nach der Periode, keine Überlappung", () => {
    const g = geoFor(24, 9);
    expect(g.fertStart).toBeLessThanOrEqual(g.per); // Ausgangslage: Fenster ragt in die Periode
    const arcs = ringArcs(g);
    const fert = arcs.find((a) => a.id === "fert")!;
    expect(fert.d1).toBe(g.per + 1);
    expect(minArcGap(arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
  });

  it("28-Tage-Zyklus: drei Bögen mit sichtbarem Spalt", () => {
    const arcs = ringArcs(geoFor(28, 5));
    expect(arcs.map((a) => a.id)).toEqual(["per", "fert", "pms"]);
    expect(minArcGap(arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
  });

  it("nie überlappend für alle Zykluslängen 18–45 und Periodendauern 1–10", () => {
    for (let len = 18; len <= 45; len++) {
      for (let per = 1; per <= 10; per++) {
        for (const luteal of [10, 12, 14, 16]) {
          const g = geoFor(len, per, Math.min(per, 3), luteal);
          const arcs = ringArcs(g);
          const gap = minArcGap(arcs);
          expect(gap, `len ${len} per ${per} luteal ${luteal}`).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
          for (const a of arcs) {
            expect(a.a2).toBeGreaterThanOrEqual(a.a1);
            expect(a.a1).toBeGreaterThanOrEqual(0);
            expect(a.a2).toBeLessThan(360);
          }
          // Tage der Bögen dürfen sich nie überschneiden
          for (let i = 1; i < arcs.length; i++) expect(arcs[i].d1).toBeGreaterThan(arcs[i - 1].d2);
        }
      }
    }
  });

  it("lässt den Fruchtbar-Bogen weg, wenn das Fenster ganz in der Periode liegt", () => {
    const arcs = ringArcs({ len: 20, per: 8, fertStart: 3, fertEnd: 8, pmsStart: 16 });
    expect(arcs.map((a) => a.id)).toEqual(["per", "pms"]);
    expect(minArcGap(arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
  });

  it("kürzt nicht unnötig: bei viel Platz bleiben die Tagesenden exakt", () => {
    const arcs = ringArcs({ len: 28, per: 5, fertStart: 10, fertEnd: 15, pmsStart: 24 });
    const step = 360 / 28;
    expect(arcs[0].a1).toBe(0);
    expect(arcs[0].a2).toBeCloseTo(4 * step, 2);
    expect(CAP_DEG).toBeGreaterThan(3.5);
  });
});

describe("pillRingShape", () => {
  it("21+7: Lavendel-Bogen + Rosé-Pause mit ≥ 4° Abstand, kein Eisprung", () => {
    const s = pillRingShape({ packLength: 28, activeDays: 21, breakDays: 7, packDay: 12 });
    expect(s.arcs.map((a) => a.id)).toEqual(["pill", "brk"]);
    expect(minArcGap(s.arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
    expect(s.pos).toBe(12);
    const types = Array.from({ length: 28 }, (_, i) => s.typeOf(i + 1));
    expect(types.filter((t) => t === "pill")).toHaveLength(21);
    expect(types.filter((t) => t === "brk")).toHaveLength(7);
    expect(types).not.toContain("ovu");
    expect(types).not.toContain("fert");
  });

  it("24+4 und 28 durch: saubere Spalte, keine Pause bei 28", () => {
    const a = pillRingShape({ packLength: 28, activeDays: 24, breakDays: 4, packDay: 1 });
    expect(minArcGap(a.arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
    const b = pillRingShape({ packLength: 28, activeDays: 28, breakDays: 0, packDay: 28 });
    expect(b.arcs.map((x) => x.id)).toEqual(["pill"]);
    expect(minArcGap(b.arcs)).toBeGreaterThanOrEqual(GAP_DEG - 1e-6);
    expect(b.typeOf(28)).toBe("pill");
  });
});
