import { describe, expect, it } from "vitest";
import {
  applyPour,
  canPour,
  createPastelSortLevel,
  createPastelSortLevelWithSolution,
  pastelSortColorCount,
  pastelSortMixScore,
  isSortWon,
  isTubeComplete,
  TUBE_CAPACITY,
  undoPour,
  type PastelSortState,
} from "./pastel-sort";

describe("pastel-sort engine", () => {
  it("erzeugt ein deterministisches, ungelöstes Startlevel mit 2 leeren Fläschchen", () => {
    const s = createPastelSortLevel(1);
    expect(s.tubes).toHaveLength(6); // 4 Farben + 2 leer
    expect(s.tubes.filter((t) => t.length === 0)).toHaveLength(2);
    expect(s.tubes.filter((t) => t.length === TUBE_CAPACITY)).toHaveLength(4);
    expect(s.won).toBe(false);
    expect(s.tubes.some((t) => isTubeComplete(t))).toBe(false);
  });

  it("gießt zusammenhängende gleiche Schichten und unterstützt Undo", () => {
    const start: PastelSortState = {
      level: 1,
      tubes: [["lavender", "rose", "rose"], ["rose"], []],
      moves: 0,
      history: [],
      won: false,
    };
    expect(canPour(start.tubes, 0, 1)).toBe(true);
    const { state: after, move } = applyPour(start, 0, 1);
    expect(move).toEqual({ from: 0, to: 1, color: "rose", count: 2 });
    expect(after.tubes[0]).toEqual(["lavender"]);
    expect(after.tubes[1]).toEqual(["rose", "rose", "rose"]);
    expect(after.moves).toBe(1);

    const undone = undoPour(after);
    expect(undone.tubes).toEqual(start.tubes);
    expect(undone.moves).toBe(0);
  });

  it("erkennt ungültiges Gießen (falsche Farbe oder volles Ziel)", () => {
    const tubes = [
      ["lavender", "rose"] as const,
      ["teal", "amber", "teal", "amber"] as const,
      ["teal"] as const,
    ].map((t) => [...t]);
    expect(canPour(tubes, 0, 1)).toBe(false);
    expect(canPour(tubes, 0, 2)).toBe(false);
    expect(canPour(tubes, 0, 0)).toBe(false);
  });

  it("erkennt den Sieg, sobald alle Fläschchen sortiert oder leer sind", () => {
    const nearWin: PastelSortState = {
      level: 1,
      tubes: [
        ["lavender", "lavender", "lavender"],
        ["lavender"],
        ["rose", "rose", "rose", "rose"],
        [],
      ],
      moves: 3,
      history: [],
      won: false,
    };
    const { state } = applyPour(nearWin, 1, 0);
    expect(state.won).toBe(true);
    expect(isSortWon(state.tubes)).toBe(true);
  });
});

describe("pastel-sort Schwierigkeitskurve & Lösbarkeit", () => {
  it("staffelt die Farben: 1–3: 4 · 4–5: 5 · 6–12: 6 · 13–24: 7 · 25+: 8", () => {
    const expected = (l: number) => (l <= 3 ? 4 : l <= 5 ? 5 : l <= 12 ? 6 : l <= 24 ? 7 : 8);
    for (let l = 1; l <= 60; l++) {
      expect(pastelSortColorCount(l)).toBe(expected(l));
      const s = createPastelSortLevel(l);
      expect(s.tubes).toHaveLength(expected(l) + 2);
    }
  });

  it("alle Level 1..60: gültig, ungelöst, deterministisch und per Referenz-Lösung lösbar", () => {
    for (let l = 1; l <= 60; l++) {
      const a = createPastelSortLevelWithSolution(l);
      const b = createPastelSortLevelWithSolution(l);
      expect(a.state.tubes).toEqual(b.state.tubes);
      expect(a.solution).toEqual(b.solution);

      const { tubes } = a.state;
      const colors = pastelSortColorCount(l);
      // Genau 2 leere, alle anderen voll, 4 Schichten je Farbe, nichts vorsortiert
      expect(tubes.filter((t) => t.length === 0)).toHaveLength(2);
      expect(tubes.filter((t) => t.length === TUBE_CAPACITY)).toHaveLength(colors);
      const counts = new Map<string, number>();
      for (const t of tubes) for (const c of t) counts.set(c, (counts.get(c) ?? 0) + 1);
      expect(counts.size).toBe(colors);
      for (const n of counts.values()) expect(n).toBe(TUBE_CAPACITY);
      expect(tubes.some((t) => isTubeComplete(t))).toBe(false);
      expect(a.state.won).toBe(false);

      // Lösung wirklich abspielen
      let s = a.state;
      expect(a.solution.length).toBeGreaterThan(0);
      for (const step of a.solution) {
        const r = applyPour(s, step.from, step.to);
        expect(r.move, `Level ${l}: ungültiger Lösungsschritt`).not.toBeNull();
        s = r.state;
      }
      expect(s.won, `Level ${l} nicht gelöst`).toBe(true);
    }
  });

  it("ab Level 6 deutlich stärker durchmischt als Level 1–5", () => {
    const perTube = (l: number) => {
      const s = createPastelSortLevel(l);
      const full = s.tubes.filter((t) => t.length > 0).length;
      return pastelSortMixScore(s.tubes) / full;
    };
    const early = [1, 2, 3, 4, 5].map(perTube);
    const late = [6, 8, 10, 13, 20, 26, 40, 60].map(perTube);
    const avgEarly = early.reduce((a, b) => a + b, 0) / early.length;
    for (const v of late) expect(v).toBeGreaterThanOrEqual(2.7); // von max. 3
    expect(Math.min(...late)).toBeGreaterThan(avgEarly - 0.01);
  });
});
