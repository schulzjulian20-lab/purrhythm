/**
 * Reine 2D-Physik- & Merge-Engine für „Mond-Merge“ (Suika-Style).
 * Deterministisches Sub-Stepping sorgt dafür, dass Kugeln nie durch Wände
 * oder durcheinander glitchen; 2-Sekunden-Grace-Timer verhindert falsches Game Over.
 */

export const MERGE_WIDTH = 340;
export const MERGE_HEIGHT = 430;
export const DANGER_Y = 74;
export const DROP_Y = 38;
export const GRAVITY = 1280; // px/s²
export const RESTITUTION = 0.22;
export const FRICTION = 0.992;
export const SUBSTEPS = 6;
export const OVERFLOW_GRACE_MS = 2000;
export const SETTLE_GRACE_MS = 1200;

export interface MergeTier {
  tier: number;
  radius: number;
  points: number;
  color: string;
  glow: string;
}

export const MERGE_TIERS: readonly MergeTier[] = [
  { tier: 0, radius: 15, points: 2, color: "#E8DCFF", glow: "#CBB8FF" },
  { tier: 1, radius: 21, points: 4, color: "#F7B5CE", glow: "#F28BA8" },
  { tier: 2, radius: 27, points: 8, color: "#A4EBE6", glow: "#6ED3CF" },
  { tier: 3, radius: 34, points: 16, color: "#F497B6", glow: "#E86F98" },
  { tier: 4, radius: 42, points: 32, color: "#F7D994", glow: "#E8BA5D" },
  { tier: 5, radius: 51, points: 64, color: "#B89AF5", glow: "#8E6CE6" },
  { tier: 6, radius: 61, points: 128, color: "#D9A8F0", glow: "#B679D9" },
  { tier: 7, radius: 73, points: 256, color: "#FAF6F0", glow: "#CBB8FF" },
];

export const MAX_DROP_TIER = 3; // Nur die kleinsten 4 Stufen werden oben abgeworfen.

export interface MergeOrb {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageMs: number;
}

export interface MergeEvent {
  x: number;
  y: number;
  newTier: number;
  points: number;
  maxedOut?: boolean;
}

export interface OrbMergeState {
  orbs: MergeOrb[];
  nextId: number;
  currentTier: number;
  upcomingTier: number;
  score: number;
  bestScore: number;
  overflowMs: number;
  gameOver: boolean;
}

function randomDropTier(rng: () => number): number {
  // Leicht gewichtet Richtung kleinere Stufen für besseren Spielfluss
  const r = rng();
  if (r < 0.38) return 0;
  if (r < 0.7) return 1;
  if (r < 0.9) return 2;
  return MAX_DROP_TIER;
}

export function clampDropX(x: number, tier: number): number {
  const rad = MERGE_TIERS[tier].radius;
  const pad = rad + 6;
  return Math.max(pad, Math.min(MERGE_WIDTH - pad, x));
}

export function createOrbMergeState(bestScore = 0, rng: () => number = Math.random): OrbMergeState {
  return {
    orbs: [],
    nextId: 1,
    currentTier: randomDropTier(rng),
    upcomingTier: randomDropTier(rng),
    score: 0,
    bestScore,
    overflowMs: 0,
    gameOver: false,
  };
}

export function dropOrb(state: OrbMergeState, x: number, rng: () => number = Math.random): OrbMergeState {
  if (state.gameOver) return state;
  const tier = state.currentTier;
  const orb: MergeOrb = {
    id: state.nextId,
    tier,
    x: clampDropX(x, tier),
    y: DROP_Y,
    vx: (rng() - 0.5) * 8, // winziger Impuls gegen perfektes vertikales Stapeln
    vy: 0,
    ageMs: 0,
  };
  return {
    ...state,
    orbs: [...state.orbs, orb],
    nextId: state.nextId + 1,
    currentTier: state.upcomingTier,
    upcomingTier: randomDropTier(rng),
  };
}

export function stepOrbMerge(
  state: OrbMergeState,
  dtMs: number,
): { state: OrbMergeState; events: MergeEvent[] } {
  if (state.gameOver || dtMs <= 0) {
    return { state, events: [] };
  }

  // Begrenze dt gegen Tab-Wechsel-Spikes (max 34 ms pro Step)
  const clampedDtMs = Math.min(dtMs, 34);
  const subDtSec = clampedDtMs / 1000 / SUBSTEPS;

  const orbs: MergeOrb[] = state.orbs.map((o) => ({ ...o, ageMs: o.ageMs + clampedDtMs }));
  const events: MergeEvent[] = [];
  let nextId = state.nextId;
  let score = state.score;

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Schwerkraft & Bewegung + Wand-/Boden-Begrenzung
    for (const o of orbs) {
      o.vy += GRAVITY * subDtSec;
      o.vx *= FRICTION;
      o.vy *= FRICTION;
      o.x += o.vx * subDtSec;
      o.y += o.vy * subDtSec;

      const r = MERGE_TIERS[o.tier].radius;
      if (o.x - r < 0) {
        o.x = r;
        if (o.vx < 0) o.vx = -o.vx * RESTITUTION;
      } else if (o.x + r > MERGE_WIDTH) {
        o.x = MERGE_WIDTH - r;
        if (o.vx > 0) o.vx = -o.vx * RESTITUTION;
      }
      if (o.y + r > MERGE_HEIGHT) {
        o.y = MERGE_HEIGHT - r;
        if (o.vy > 0) o.vy = -o.vy * RESTITUTION;
        o.vx *= 0.96;
      }
    }

    // 2. Paarweise Kollision & Merge-Prüfung
    const mergedIds = new Set<number>();
    const spawned: MergeOrb[] = [];

    for (let i = 0; i < orbs.length; i++) {
      const a = orbs[i];
      if (mergedIds.has(a.id)) continue;
      const ra = MERGE_TIERS[a.tier].radius;

      for (let j = i + 1; j < orbs.length; j++) {
        const b = orbs[j];
        if (mergedIds.has(b.id)) continue;
        const rb = MERGE_TIERS[b.tier].radius;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = ra + rb;
        const distSq = dx * dx + dy * dy;

        if (distSq < minDist * minDist) {
          // Gleiche Stufe → Merge!
          if (a.tier === b.tier) {
            mergedIds.add(a.id);
            mergedIds.add(b.id);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;

            if (a.tier < MERGE_TIERS.length - 1) {
              const newTier = a.tier + 1;
              const nr = MERGE_TIERS[newTier].radius;
              const pts = MERGE_TIERS[newTier].points;
              score += pts;
              spawned.push({
                id: nextId++,
                tier: newTier,
                x: Math.max(nr, Math.min(MERGE_WIDTH - nr, mx)),
                y: Math.min(MERGE_HEIGHT - nr, my),
                vx: (a.vx + b.vx) * 0.25,
                vy: Math.min((a.vy + b.vy) * 0.25, -40),
                ageMs: 0,
              });
              events.push({ x: mx, y: my, newTier, points: pts });
            } else {
              // Zwei große Katzen treffen sich → Extra-Bonus-Funken!
              const pts = 500;
              score += pts;
              events.push({ x: mx, y: my, newTier: a.tier, points: pts, maxedOut: true });
            }
            break;
          }

          // Verschiedene Stufen → elastische Trennung nach Massenverhältnis (r²)
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          const ma = ra * ra;
          const mb = rb * rb;
          const invSum = 1 / (ma + mb);
          a.x -= nx * overlap * (mb * invSum);
          a.y -= ny * overlap * (mb * invSum);
          b.x += nx * overlap * (ma * invSum);
          b.y += ny * overlap * (ma * invSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = (-(1 + RESTITUTION) * velAlongNormal) / (1 / ma + 1 / mb);
            a.vx -= (impulse / ma) * nx;
            a.vy -= (impulse / ma) * ny;
            b.vx += (impulse / mb) * nx;
            b.vy += (impulse / mb) * ny;
          }
        }
      }
    }

    if (mergedIds.size > 0) {
      let write = 0;
      for (let i = 0; i < orbs.length; i++) {
        if (!mergedIds.has(orbs[i].id)) {
          orbs[write++] = orbs[i];
        }
      }
      orbs.length = write;
      for (const s of spawned) orbs.push(s);
    }
  }

  // 3. Überlauf-Prüfung (nur für Kugeln, die schon >= SETTLE_GRACE_MS im Glas sind)
  const isOverflowing = orbs.some((o) => {
    if (o.ageMs < SETTLE_GRACE_MS) return false;
    const top = o.y - MERGE_TIERS[o.tier].radius;
    return top < DANGER_Y;
  });

  const overflowMs = isOverflowing ? state.overflowMs + clampedDtMs : Math.max(0, state.overflowMs - clampedDtMs * 2);
  const gameOver = overflowMs >= OVERFLOW_GRACE_MS;

  return {
    state: {
      ...state,
      orbs,
      nextId,
      score,
      bestScore: Math.max(state.bestScore, score),
      overflowMs,
      gameOver,
    },
    events,
  };
}
