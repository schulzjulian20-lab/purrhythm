/**
 * Reine Spiellogik für „Pastell-Sortieren“ (Water-Sort-Puzzle in Pastell).
 * 60 ansteigende Level (4 → 5 → 6 → 7 → 8 Farben), deterministisch & garantiert lösbar
 * (Reverse-Shuffle: die Lösung entsteht beim Mischen).
 */

import { seededRng } from "./game-rng";

export const TUBE_CAPACITY = 4;
export const PASTEL_SORT_MAX_LEVEL = 60;

export type PotionColor = "lavender" | "rose" | "teal" | "amber" | "plum" | "peach" | "sky" | "mint";

export const POTION_META: Record<PotionColor, { fill: string; top: string }> = {
  lavender: { fill: "#9B7EE8", top: "#CBB8FF" },
  rose: { fill: "#EC7496", top: "#F9B3C8" },
  teal: { fill: "#46C1BA", top: "#9CE8E3" },
  amber: { fill: "#EBB45A", top: "#F9DE9F" },
  plum: { fill: "#7B4B94", top: "#B88CD1" },
  peach: { fill: "#F29979", top: "#FBC8B4" },
  sky: { fill: "#6FA8EC", top: "#B5D5FA" },
  mint: { fill: "#8CC56A", top: "#C8EBA8" },
};

const ALL_COLORS: readonly PotionColor[] = ["lavender", "rose", "teal", "amber", "plum", "peach", "sky", "mint"];

export type Tube = PotionColor[];

export interface PourMove {
  from: number;
  to: number;
  color: PotionColor;
  count: number;
}

export interface PastelSortState {
  level: number;
  tubes: Tube[];
  moves: number;
  history: Tube[][];
  won: boolean;
}

export function cloneTubes(tubes: readonly Tube[]): Tube[] {
  return tubes.map((t) => [...t]);
}

export function isTubeComplete(tube: readonly PotionColor[]): boolean {
  return tube.length === TUBE_CAPACITY && tube.every((c) => c === tube[0]);
}

export function isSortWon(tubes: readonly Tube[]): boolean {
  return tubes.every((t) => t.length === 0 || isTubeComplete(t));
}

export function canPour(tubes: readonly Tube[], from: number, to: number): boolean {
  if (from === to) return false;
  const src = tubes[from];
  const dst = tubes[to];
  if (!src || !dst || src.length === 0 || dst.length >= TUBE_CAPACITY) return false;
  if (dst.length === 0) return true;
  return src[src.length - 1] === dst[dst.length - 1];
}

export function pourCount(tubes: readonly Tube[], from: number, to: number): number {
  if (!canPour(tubes, from, to)) return 0;
  const src = tubes[from];
  const dst = tubes[to];
  const top = src[src.length - 1];
  let streak = 0;
  for (let i = src.length - 1; i >= 0 && src[i] === top; i--) streak++;
  return Math.min(streak, TUBE_CAPACITY - dst.length);
}

/** Anzahl Farben je Level: 1–3: 4 · 4–5: 5 · 6–12: 6 · 13–24: 7 · ab 25: 8 (immer + 2 leere Fläschchen). */
export function pastelSortColorCount(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return l <= 3 ? 4 : l <= 5 ? 5 : l <= 12 ? 6 : l <= 24 ? 7 : 8;
}

/** Ein Schritt der Referenz-Lösung: `from` wird in `to` gegossen (genau wie `applyPour`). */
export interface PastelSortSolutionStep {
  from: number;
  to: number;
}

export interface PastelSortLevelWithSolution {
  state: PastelSortState;
  /** Verifizierte Lösung (jeder Schritt per `applyPour` abspielbar) — Beweis der Lösbarkeit. */
  solution: PastelSortSolutionStep[];
}

/** Durchmischung: Farbwechsel innerhalb der Fläschchen (je mehr, desto kniffliger). */
function mixScore(tubes: readonly Tube[]): number {
  let t = 0;
  for (const tube of tubes) {
    for (let k = 1; k < tube.length; k++) if (tube[k] !== tube[k - 1]) t++;
  }
  return t;
}

const COLOR_INDEX = new Map<PotionColor, number>(ALL_COLORS.map((c, i) => [c, i]));

function topRun(tube: readonly number[]): number {
  let n = 0;
  for (let i = tube.length - 1; i >= 0 && tube[i] === tube[tube.length - 1]; i--) n++;
  return n;
}

function isDone(tubes: readonly number[][]): boolean {
  return tubes.every((t) => t.length === 0 || (t.length === TUBE_CAPACITY && t.every((c) => c === t[0])));
}

/** Schätzwert „wie weit vom Ziel“: Schichten, die über einer fremden Farbe liegen, + überzählige belegte Fläschchen. */
function heuristic(tubes: readonly number[][], colorCount: number): number {
  let h = 0;
  let used = 0;
  for (const t of tubes) {
    if (t.length === 0) continue;
    used++;
    let base = 1;
    while (base < t.length && t[base] === t[0]) base++;
    h += t.length - base;
  }
  return h * 4 + Math.max(0, used - colorCount) * 3;
}

/**
 * Schneller Solver (gewichtetes A* mit Zustands-Dedup, Fläschchen sind austauschbar).
 * Liefert eine echte Gieß-Folge oder `null`, wenn das Knoten-Budget nicht reicht.
 */
function solveTubes(start: readonly Tube[], colorCount: number, maxNodes: number): PastelSortSolutionStep[] | null {
  interface Node {
    tubes: number[][];
    g: number;
    f: number;
    parent: number;
    step: PastelSortSolutionStep | null;
  }
  const keyOf = (ts: readonly number[][]) =>
    ts
      .map((t) => t.join(""))
      .sort()
      .join("|");
  const first = start.map((t) => t.map((c) => COLOR_INDEX.get(c) as number));
  const nodes: Node[] = [{ tubes: first, g: 0, f: heuristic(first, colorCount), parent: -1, step: null }];
  const seen = new Set<string>([keyOf(first)]);

  // Binär-Heap über Knoten-Indizes (kleinstes f, dann größtes g)
  const heap: number[] = [0];
  const less = (a: number, b: number) => nodes[a].f < nodes[b].f || (nodes[a].f === nodes[b].f && nodes[a].g > nodes[b].g);
  const push = (i: number) => {
    heap.push(i);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (!less(heap[k], heap[p])) break;
      [heap[k], heap[p]] = [heap[p], heap[k]];
      k = p;
    }
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop() as number;
    if (heap.length > 0) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === k) break;
        [heap[k], heap[m]] = [heap[m], heap[k]];
        k = m;
      }
    }
    return top;
  };

  let expanded = 0;
  while (heap.length > 0 && expanded++ < maxNodes) {
    const idx = pop();
    const node = nodes[idx];
    if (isDone(node.tubes)) {
      const steps: PastelSortSolutionStep[] = [];
      for (let i = idx; nodes[i].parent !== -1; i = nodes[i].parent) steps.push(nodes[i].step as PastelSortSolutionStep);
      return steps.reverse();
    }
    const ts = node.tubes;
    for (let from = 0; from < ts.length; from++) {
      const src = ts[from];
      if (src.length === 0) continue;
      const mono = src.every((c) => c === src[0]);
      if (mono && src.length === TUBE_CAPACITY) continue; // fertig
      const run = topRun(src);
      const color = src[src.length - 1];
      for (let to = 0; to < ts.length; to++) {
        if (to === from) continue;
        const dst = ts[to];
        if (dst.length >= TUBE_CAPACITY) continue;
        if (dst.length === 0 ? mono : dst[dst.length - 1] !== color) continue; // sinnlos / unmöglich
        const count = Math.min(run, TUBE_CAPACITY - dst.length);
        const next = ts.map((t) => t.slice());
        for (let k = 0; k < count; k++) next[to].push(next[from].pop() as number);
        const key = keyOf(next);
        if (seen.has(key)) continue;
        seen.add(key);
        const g = node.g + 1;
        nodes.push({ tubes: next, g, f: g + heuristic(next, colorCount), parent: idx, step: { from, to } });
        push(nodes.length - 1);
      }
    }
  }
  return null;
}

/** Zufällig gemischtes Startbild: `colorCount` volle Fläschchen + 2 leere (Seed-Zufall, kein Sieg, nichts vorsortiert). */
function shuffledTubes(colors: readonly PotionColor[], rng: () => number): Tube[] {
  const bag: PotionColor[] = [];
  for (const c of colors) for (let k = 0; k < TUBE_CAPACITY; k++) bag.push(c);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  const tubes: Tube[] = [];
  for (let t = 0; t < colors.length; t++) tubes.push(bag.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
  tubes.push([], []);
  return tubes;
}

/**
 * Erzeugt ein deterministisches, ansteigend anspruchsvolles Level (1..60+), **garantiert lösbar**:
 * Kandidaten werden gemischt, nach Durchmischung sortiert und der stärkste lösbare Kandidat gewählt —
 * die Lösbarkeit beweist ein Solver, dessen Lösung dem Level beiliegt.
 * - Level 1–3: 4 Farben · Level 4–5: 5 Farben (sanfter Einstieg, leichte Mischung)
 * - Level 6–12: 6 Farben · Level 13–24: 7 Farben · ab Level 25: 8 Farben (jeweils + 2 leere Fläschchen)
 * Ab Level 6 sehr stark durchmischt (kaum gleichfarbige Nachbarn).
 */
export function createPastelSortLevelWithSolution(level = 1): PastelSortLevelWithSolution {
  const safeLevel = Math.max(1, Math.floor(level));
  const colorCount = pastelSortColorCount(safeLevel);
  const colors = ALL_COLORS.slice(0, colorCount);
  const rng = seededRng(safeLevel * 7919 + 104729);
  const gentle = safeLevel <= 5;

  const candidates: Tube[][] = [];
  for (let i = 0; i < (gentle ? 6 : 60); i++) {
    const tubes = shuffledTubes(colors, rng);
    if (tubes.some(isTubeComplete) || isSortWon(tubes)) continue;
    candidates.push(tubes);
  }
  // Sanft: Reihenfolge der Würfe; steil: stärkste Durchmischung zuerst
  if (!gentle) candidates.sort((a, b) => mixScore(b) - mixScore(a));

  let best: PastelSortLevelWithSolution | null = null;
  // Steil: unter den stärksten Mischungen die mit der längsten Lösung (Maß für „knifflig“) wählen
  const pool = gentle ? candidates : candidates.slice(0, 12);
  for (const tubes of pool) {
    const steps = solveTubes(tubes, colorCount, 60_000);
    if (!steps) continue;
    const state: PastelSortState = { level: safeLevel, tubes, moves: 0, history: [], won: false };
    // Lösung gegen die echte Spiellogik abspielen (Sicherheitsnetz)
    let probe = state;
    for (const step of steps) {
      const r = applyPour(probe, step.from, step.to);
      if (!r.move) break;
      probe = r.state;
    }
    if (!probe.won) continue;
    if (!best || steps.length > best.solution.length) best = { state, solution: steps };
    if (gentle) break;
  }
  if (best) return best;
  throw new Error(`Pastel sort: level ${safeLevel} could not be generated`);
}

export function createPastelSortLevel(level = 1): PastelSortState {
  return createPastelSortLevelWithSolution(level).state;
}

export { mixScore as pastelSortMixScore };

export function applyPour(
  state: PastelSortState,
  from: number,
  to: number,
): { state: PastelSortState; move: PourMove | null } {
  if (state.won) return { state, move: null };
  const count = pourCount(state.tubes, from, to);
  if (count === 0) return { state, move: null };

  const next = cloneTubes(state.tubes);
  const color = next[from][next[from].length - 1];
  for (let i = 0; i < count; i++) {
    const popped = next[from].pop();
    if (popped) next[to].push(popped);
  }

  const history = [...state.history.slice(-24), cloneTubes(state.tubes)];
  return {
    state: {
      ...state,
      tubes: next,
      moves: state.moves + 1,
      history,
      won: isSortWon(next),
    },
    move: { from, to, color, count },
  };
}

export function undoPour(state: PastelSortState): PastelSortState {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    tubes: cloneTubes(prev),
    moves: Math.max(0, state.moves - 1),
    history: state.history.slice(0, -1),
    won: isSortWon(prev),
  };
}
