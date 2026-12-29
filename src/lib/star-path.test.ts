import { describe, expect, it } from "vitest";
import {
  buildStarPathLevel,
  countTurns,
  createStarPathState,
  endStarPath,
  extendStarPath,
  isAdjacent,
  isPairConnected,
  pathDetour,
  sameCell,
  STAR_PATH_LEVELS,
  STAR_PATH_WOVEN_FROM,
  startStarPath,
} from "./star-path";

describe("star-path engine", () => {
  it("hat 6 gültige Level mit unterschiedlichen Endpunkten innerhalb der Grenzen", () => {
    expect(STAR_PATH_LEVELS.length).toBeGreaterThanOrEqual(6);
    for (const lvl of STAR_PATH_LEVELS) {
      const seen = new Set<string>();
      for (const pair of lvl.pairs) {
        for (const p of [pair.a, pair.b]) {
          expect(p.r).toBeGreaterThanOrEqual(0);
          expect(p.r).toBeLessThan(lvl.size);
          expect(p.c).toBeGreaterThanOrEqual(0);
          expect(p.c).toBeLessThan(lvl.size);
          const key = `${p.r},${p.c}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    }
  });

  it("verbindet ein Paar, erlaubt Rückwärts-Ziehen und blockiert fremde Endpunkte", () => {
    let s = createStarPathState(1);
    const lav = s.level.pairs.find((p) => p.color === "lavender")!;
    const rose = s.level.pairs.find((p) => p.color === "rose")!;

    s = startStarPath(s, lav.a);
    expect(s.activeColor).toBe("lavender");
    // Versuch auf fremden Endpunkt (1,0) von rose → muss geblockt werden
    const blocked = extendStarPath(s, rose.a);
    expect(blocked.paths.lavender).toHaveLength(1);

    // Korrekter Pfad für lavender in Level 1 aus der Referenz-Lösung
    const sol = s.level.solution[0];
    for (let i = 1; i < sol.length; i++) {
      s = extendStarPath(s, sol[i]);
    }
    expect(isPairConnected(s.level, s.paths, "lavender")).toBe(true);

    // Ein Schritt zurück kürzt den Pfad wieder
    s = extendStarPath(s, sol[sol.length - 2]);
    expect(isPairConnected(s.level, s.paths, "lavender")).toBe(false);
    expect(s.paths.lavender).toHaveLength(sol.length - 1);

    s = endStarPath(s);
    expect(s.activeColor).toBeNull();
    expect(s.moves).toBe(1);
  });
});

describe("star-path Schwierigkeit & Gültigkeit", () => {
  it("hat 30 Level mit den früheren Größen: 5×5 bis L5, 6×6 ab L6, 7×7 ab L14, 8×8 ab L22", () => {
    expect(STAR_PATH_LEVELS).toHaveLength(30);
    STAR_PATH_LEVELS.forEach((lvl, i) => {
      const id = i + 1;
      expect(lvl.id).toBe(id);
      expect(lvl.size).toBe(id <= 5 ? 5 : id <= 13 ? 6 : id <= 21 ? 7 : 8);
    });
  });

  it("alle 30 Level: streng orthogonal, lückenlos, ohne Überlappung und passende Endpunkte", () => {
    for (const lvl of STAR_PATH_LEVELS) {
      const seen = new Set<string>();
      expect(lvl.solution).toHaveLength(lvl.pairs.length);
      lvl.solution.forEach((seg, i) => {
        // Endpunkte stimmen mit dem Paar überein
        expect(sameCell(seg[0], lvl.pairs[i].a)).toBe(true);
        expect(sameCell(seg[seg.length - 1], lvl.pairs[i].b)).toBe(true);
        for (let k = 0; k < seg.length; k++) {
          const key = `${seg[k].r},${seg[k].c}`;
          expect(seen.has(key), `Level ${lvl.id}: Zelle ${key} doppelt`).toBe(false);
          seen.add(key);
          if (k > 0) expect(isAdjacent(seg[k - 1], seg[k]), `Level ${lvl.id}: Diagonale/Sprung`).toBe(true);
        }
      });
      expect(seen.size, `Level ${lvl.id}: Lücken`).toBe(lvl.size * lvl.size);
    }
  });

  it("alle 30 Level sind 100 % lösbar (Referenz-Lösung per Spiellogik nachgezeichnet) und deterministisch", () => {
    for (const lvl of STAR_PATH_LEVELS) {
      let s = createStarPathState(lvl.id);
      expect(s.level).toBe(lvl);
      for (const seg of lvl.solution) {
        s = startStarPath(s, seg[0]);
        for (let i = 1; i < seg.length; i++) s = extendStarPath(s, seg[i]);
        s = endStarPath(s);
      }
      expect(s.won, `Level ${lvl.id} nicht gewonnen`).toBe(true);

      const again = buildStarPathLevel(lvl.id);
      expect(again.pairs).toEqual(lvl.pairs);
      expect(again.solution).toEqual(lvl.solution);
    }
  });

  it("ab Level 6 echt verwoben: jeder Abschnitt hat Kurven & Umweg, Endpunkte nie benachbart, keine Schlange/Spirale", () => {
    for (const lvl of STAR_PATH_LEVELS.filter((l) => l.id >= STAR_PATH_WOVEN_FROM)) {
      let totalTurns = 0;
      for (const seg of lvl.solution) {
        expect(seg.length, `Level ${lvl.id}`).toBeGreaterThanOrEqual(5);
        expect(countTurns(seg), `Level ${lvl.id}: zu gerade`).toBeGreaterThanOrEqual(2);
        expect(pathDetour(seg), `Level ${lvl.id}: kein Umweg`).toBeGreaterThanOrEqual(2);
        const gap = Math.abs(seg[0].r - seg[seg.length - 1].r) + Math.abs(seg[0].c - seg[seg.length - 1].c);
        expect(gap, `Level ${lvl.id}: Endpunkte benachbart`).toBeGreaterThanOrEqual(2);
        totalTurns += countTurns(seg);
      }
      // Eine Schlange hat ~2 Kurven pro Zeile; verwobene Pfade biegen deutlich häufiger ab
      const cells = lvl.size * lvl.size;
      expect(totalTurns / cells, `Level ${lvl.id}: Kurvendichte`).toBeGreaterThan(0.44);
    }
  });

  it("Level 1–5 bleiben locker: Schlange/Spirale mit wenigen Kurven", () => {
    for (const lvl of STAR_PATH_LEVELS.filter((l) => l.id < STAR_PATH_WOVEN_FROM)) {
      expect(lvl.size).toBe(5);
      const turns = lvl.solution.reduce((n, seg) => n + countTurns(seg), 0);
      expect(turns).toBeLessThan(25 * 0.45);
    }
  });
});
