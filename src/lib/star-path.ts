/**
 * Reine Spiellogik für „Sternen-Pfad“ (Flow Connect — leuchtende Sternen-Paare
 * kreuzungsfrei auf einem 5×5- bis 8×8-Grid verbinden).
 * 30 deterministische, streng orthogonale (0 diagonale Schritte!) Level mit
 * steigender Schwierigkeit — jedes Level wird aus einer vollständigen, gültigen
 * orthogonalen Gitter-Zerlegung erzeugt (100 % lösbar). Level 1–5 sind locker
 * (Schlange/Spirale), ab Level 6 entstehen echt verwobene Hamiltonian-Pfade (Backbite).
 */

import { seededRng } from "./game-rng";

export type StarColor = "lavender" | "rose" | "teal" | "amber" | "plum" | "coral" | "sky" | "mint";

/** Edle, ruhige, matte Pastell-Farben (Two-Dots-/Premium-Stil, kein grelles Neon). */
export const STAR_COLORS: Record<StarColor, { hex: string; soft: string; glow: string }> = {
  lavender: { hex: "#8B6EE0", soft: "rgba(139, 110, 224, 0.22)", glow: "rgba(139, 110, 224, 0.22)" },
  rose: { hex: "#E56B91", soft: "rgba(229, 107, 145, 0.22)", glow: "rgba(229, 107, 145, 0.22)" },
  teal: { hex: "#3BB5AD", soft: "rgba(59, 181, 173, 0.22)", glow: "rgba(59, 181, 173, 0.22)" },
  amber: { hex: "#E0A44B", soft: "rgba(224, 164, 75, 0.22)", glow: "rgba(224, 164, 75, 0.22)" },
  plum: { hex: "#A85ED1", soft: "rgba(168, 94, 209, 0.22)", glow: "rgba(168, 94, 209, 0.22)" },
  coral: { hex: "#E68263", soft: "rgba(230, 130, 99, 0.22)", glow: "rgba(230, 130, 99, 0.22)" },
  sky: { hex: "#5C9BE6", soft: "rgba(92, 155, 230, 0.22)", glow: "rgba(92, 155, 230, 0.22)" },
  mint: { hex: "#5BB88A", soft: "rgba(91, 184, 138, 0.22)", glow: "rgba(91, 184, 138, 0.22)" },
};

const PALETTE: readonly StarColor[] = ["lavender", "rose", "teal", "amber", "plum", "coral", "sky", "mint"];

export interface CellPos {
  r: number;
  c: number;
}

export interface StarPair {
  color: StarColor;
  a: CellPos;
  b: CellPos;
}

export interface StarPathLevel {
  id: number;
  size: number;
  pairs: readonly StarPair[];
  /** Garantierte orthogonale Referenz-Lösung (für Verifikation). */
  solution: ReadonlyArray<readonly CellPos[]>;
}

export interface StarPathState {
  level: StarPathLevel;
  paths: Partial<Record<StarColor, CellPos[]>>;
  activeColor: StarColor | null;
  moves: number;
  won: boolean;
}

/**
 * Erzeugt einen orthogonalen Hamiltonian-Pfad über das gesamte size×size-Grid,
 * wendet deterministische Symmetrie-Transformationen (Drehen/Spiegeln/Spirale/Schlange) an
 * und zerlegt ihn in `pairCount` lange, kurvige Pfade (mind. Länge 4, nie direkt nebeneinander).
 */
function buildOrthogonalPath(size: number, variant: number): CellPos[] {
  const cells: CellPos[] = [];
  const mode = variant % 3;

  if (mode === 0) {
    // Schlangen-Pfad (Zeilen)
    for (let r = 0; r < size; r++) {
      for (let i = 0; i < size; i++) {
        const c = r % 2 === 0 ? i : size - 1 - i;
        cells.push({ r, c });
      }
    }
  } else if (mode === 1) {
    // Schlangen-Pfad (Spalten)
    for (let c = 0; c < size; c++) {
      for (let i = 0; i < size; i++) {
        const r = c % 2 === 0 ? i : size - 1 - i;
        cells.push({ r, c });
      }
    }
  } else {
    // Einwärts-Spirale (immer streng orthogonal!)
    let top = 0;
    let bottom = size - 1;
    let left = 0;
    let right = size - 1;
    while (top <= bottom && left <= right) {
      for (let c = left; c <= right; c++) cells.push({ r: top, c });
      top++;
      for (let r = top; r <= bottom; r++) cells.push({ r, c: right });
      right--;
      if (top <= bottom) {
        for (let c = right; c >= left; c--) cells.push({ r: bottom, c });
        bottom--;
      }
      if (left <= right) {
        for (let r = bottom; r >= top; r--) cells.push({ r, c: left });
        left++;
      }
    }
  }

  // Rotation & Spiegelung je nach Level-Seed für echte Abwechslung
  const rot = Math.floor(variant / 3) % 4;
  const flip = Math.floor(variant / 12) % 2 === 1;
  return cells.map(({ r, c }) => {
    let nr = r;
    let nc = c;
    for (let k = 0; k < rot; k++) {
      const tr = nc;
      nc = size - 1 - nr;
      nr = tr;
    }
    if (flip) nc = size - 1 - nc;
    return { r: nr, c: nc };
  });
}

function generateLevel(id: number, size: number, pairCount: number): StarPathLevel {
  const rng = seededRng(id * 2654435761 + size * 97 + pairCount * 13);
  const full = buildOrthogonalPath(size, id - 1);
  const total = full.length;
  const minLen = 4;

  // Zufällige, aber ausbalancierte Schnittpunkte bestimmen
  const lengths = Array<number>(pairCount).fill(minLen);
  let remaining = total - pairCount * minLen;
  while (remaining > 0) {
    const idx = Math.floor(rng() * pairCount);
    lengths[idx]++;
    remaining--;
  }

  const solution: CellPos[][] = [];
  const pairs: StarPair[] = [];
  let cursor = 0;
  for (let i = 0; i < pairCount; i++) {
    const seg = full.slice(cursor, cursor + lengths[i]);
    cursor += lengths[i];
    const color = PALETTE[i % PALETTE.length];
    solution.push(seg);
    pairs.push({ color, a: seg[0], b: seg[seg.length - 1] });
  }

  return { id, size, pairs, solution };
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function snakeCells(size: number): CellPos[] {
  const cells: CellPos[] = [];
  for (let r = 0; r < size; r++) {
    for (let i = 0; i < size; i++) cells.push({ r, c: r % 2 === 0 ? i : size - 1 - i });
  }
  return cells;
}

/**
 * Backbite-Algorithmus: verwebt einen Hamiltonian-Pfad zufällig (jeder Schritt hält ihn gültig,
 * streng orthogonal und lückenlos). Aus der Schlange entsteht so ein wild verschlungener Pfad.
 */
function backbite(path: readonly CellPos[], size: number, rng: () => number, steps: number): CellPos[] {
  const n = path.length;
  let cur = [...path];
  for (let s = 0; s < steps; s++) {
    if (rng() < 0.5) cur = cur.slice().reverse();
    const end = cur[n - 1];
    const [dr, dc] = DIRS[Math.floor(rng() * 4)];
    const nr = end.r + dr;
    const nc = end.c + dc;
    if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
    const j = cur.findIndex((cell) => cell.r === nr && cell.c === nc);
    if (j === n - 2) continue; // schon der Vorgänger im Pfad
    cur = [...cur.slice(0, j + 1), ...cur.slice(j + 1).reverse()];
  }
  return cur;
}

/** Richtungswechsel entlang eines Pfads (Kurven). */
export function countTurns(seg: readonly CellPos[]): number {
  let turns = 0;
  for (let i = 2; i < seg.length; i++) {
    if (seg[i].r - seg[i - 1].r !== seg[i - 1].r - seg[i - 2].r || seg[i].c - seg[i - 1].c !== seg[i - 1].c - seg[i - 2].c) turns++;
  }
  return turns;
}

/** Umweg: wie viele Schritte der Pfad länger ist als der kürzeste Weg zwischen seinen Endpunkten. */
export function pathDetour(seg: readonly CellPos[]): number {
  const a = seg[0];
  const b = seg[seg.length - 1];
  return seg.length - 1 - (Math.abs(a.r - b.r) + Math.abs(a.c - b.c));
}

/** Ab diesem Level erzeugt der Generator echt verwobene Pfade (Level 1–5 bleiben locker). */
export const STAR_PATH_WOVEN_FROM = 6;
const WOVEN_MIN_LEN = 5;

/**
 * Ab Level 6: ein per Backbite verwobener Hamiltonian-Pfad wird in `pairCount` Abschnitte zerlegt.
 * Von mehreren Kandidaten gewinnt der kurvigste (viele Richtungswechsel, echter Umweg, Endpunkte nie benachbart).
 */
function generateWovenLevel(id: number, size: number, pairCount: number): StarPathLevel {
  const rng = seededRng(id * 2654435761 + size * 97 + pairCount * 13 + 7);
  const n = size * size;
  let path = backbite(snakeCells(size), size, rng, n * 60);

  let best: CellPos[][] | null = null;
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 160; attempt++) {
    path = backbite(path, size, rng, n * 2);

    const weights = Array.from({ length: pairCount }, () => 0.4 + rng());
    const wSum = weights.reduce((a, b) => a + b, 0);
    const extra = n - pairCount * WOVEN_MIN_LEN;
    const lengths = weights.map((w) => WOVEN_MIN_LEN + Math.floor((extra * w) / wSum));
    let rest = n - lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; rest > 0; i = (i + 1) % pairCount, rest--) lengths[i]++;

    const segs: CellPos[][] = [];
    let cursor = 0;
    for (const len of lengths) {
      segs.push(path.slice(cursor, cursor + len));
      cursor += len;
    }

    let score = 0;
    let ok = true;
    for (const seg of segs) {
      const turns = countTurns(seg);
      const detour = pathDetour(seg);
      const gap = Math.abs(seg[0].r - seg[seg.length - 1].r) + Math.abs(seg[0].c - seg[seg.length - 1].c);
      if (turns < 2 || detour < 2 || gap < 2) ok = false;
      score += turns * 2 + detour + Math.min(turns, 6) * 3;
    }
    if (ok) score += 1000; // gültige Kandidaten schlagen ungültige immer
    if (score > bestScore) {
      bestScore = score;
      best = segs;
    }
  }

  const segs = best as CellPos[][];
  const pairs: StarPair[] = segs.map((seg, i) => ({
    color: PALETTE[i % PALETTE.length],
    a: seg[0],
    b: seg[seg.length - 1],
  }));
  return { id, size, pairs, solution: segs };
}

function buildLevel(id: number, size: number, pairCount: number): StarPathLevel {
  return id >= STAR_PATH_WOVEN_FROM ? generateWovenLevel(id, size, pairCount) : generateLevel(id, size, pairCount);
}

/**
 * 30 ansteigend schwierige Level:
 * - Level 1–5:   5×5 (4–5 Paare) — lockerer Einstieg (Schlangen/Spiralen)
 * - Level 6–13:  6×6 (5–6 Paare) — ab hier echt verwobene Pfade
 * - Level 14–21: 7×7 (6–7 Paare) — anspruchsvoll
 * - Level 22–30: 8×8 (7–8 Paare) — echte Kopfnüsse
 */
export function starPathLevelSpec(id: number): { size: number; pairs: number } {
  if (id <= 3) return { size: 5, pairs: 4 };
  if (id <= 5) return { size: 5, pairs: 5 };
  if (id <= 9) return { size: 6, pairs: 5 };
  if (id <= 13) return { size: 6, pairs: 6 };
  if (id <= 17) return { size: 7, pairs: 6 };
  if (id <= 21) return { size: 7, pairs: 7 };
  if (id <= 25) return { size: 8, pairs: 7 };
  return { size: 8, pairs: 8 };
}

export function buildStarPathLevel(id: number): StarPathLevel {
  const { size, pairs } = starPathLevelSpec(id);
  return buildLevel(id, size, pairs);
}

export const STAR_PATH_LEVELS: readonly StarPathLevel[] = Array.from({ length: 30 }, (_, idx) => buildStarPathLevel(idx + 1));

export function sameCell(a: CellPos, b: CellPos): boolean {
  return a.r === b.r && a.c === b.c;
}

export function isAdjacent(a: CellPos, b: CellPos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function endpointColorAt(level: StarPathLevel, pos: CellPos): StarColor | null {
  for (const pair of level.pairs) {
    if (sameCell(pair.a, pos) || sameCell(pair.b, pos)) return pair.color;
  }
  return null;
}

export function isPairConnected(level: StarPathLevel, paths: StarPathState["paths"], color: StarColor): boolean {
  const pair = level.pairs.find((p) => p.color === color);
  const path = paths[color];
  if (!pair || !path || path.length < 2) return false;
  const first = path[0];
  const last = path[path.length - 1];
  return (sameCell(first, pair.a) && sameCell(last, pair.b)) || (sameCell(first, pair.b) && sameCell(last, pair.a));
}

export function isStarPathWon(level: StarPathLevel, paths: StarPathState["paths"]): boolean {
  return level.pairs.every((p) => isPairConnected(level, paths, p.color));
}

export function createStarPathState(levelNumber = 1): StarPathState {
  const idx = (Math.max(1, Math.floor(levelNumber)) - 1) % STAR_PATH_LEVELS.length;
  return {
    level: STAR_PATH_LEVELS[idx],
    paths: {},
    activeColor: null,
    moves: 0,
    won: false,
  };
}

export function startStarPath(state: StarPathState, pos: CellPos): StarPathState {
  const { level } = state;
  const endColor = endpointColorAt(level, pos);
  if (endColor) {
    return {
      ...state,
      activeColor: endColor,
      paths: { ...state.paths, [endColor]: [pos] },
      won: false,
    };
  }
  for (const [col, path] of Object.entries(state.paths) as Array<[StarColor, CellPos[]]>) {
    const idx = path.findIndex((c) => sameCell(c, pos));
    if (idx !== -1) {
      return {
        ...state,
        activeColor: col,
        paths: { ...state.paths, [col]: path.slice(0, idx + 1) },
        won: false,
      };
    }
  }
  return state;
}

export function extendStarPath(state: StarPathState, pos: CellPos): StarPathState {
  const color = state.activeColor;
  if (!color) return state;
  const { level } = state;
  if (pos.r < 0 || pos.r >= level.size || pos.c < 0 || pos.c >= level.size) return state;

  const current = state.paths[color] ?? [];
  if (current.length === 0) return state;
  const tip = current[current.length - 1];
  if (sameCell(tip, pos) || !isAdjacent(tip, pos)) return state;

  const ep = endpointColorAt(level, pos);
  if (ep && ep !== color) return state;

  const backIdx = current.findIndex((c) => sameCell(c, pos));
  if (backIdx !== -1) {
    const trimmed = current.slice(0, backIdx + 1);
    const nextPaths = { ...state.paths, [color]: trimmed };
    return { ...state, paths: nextPaths, won: isStarPathWon(level, nextPaths) };
  }

  if (isPairConnected(level, state.paths, color)) return state;

  const nextPaths: StarPathState["paths"] = { ...state.paths };
  for (const [other, path] of Object.entries(nextPaths) as Array<[StarColor, CellPos[]]>) {
    if (other === color) continue;
    const hit = path.findIndex((c) => sameCell(c, pos));
    if (hit !== -1) {
      nextPaths[other] = path.slice(0, hit);
    }
  }

  nextPaths[color] = [...current, pos];
  return {
    ...state,
    paths: nextPaths,
    won: isStarPathWon(level, nextPaths),
  };
}

export function endStarPath(state: StarPathState): StarPathState {
  if (!state.activeColor) return state;
  return {
    ...state,
    activeColor: null,
    moves: state.moves + 1,
    won: isStarPathWon(state.level, state.paths),
  };
}
