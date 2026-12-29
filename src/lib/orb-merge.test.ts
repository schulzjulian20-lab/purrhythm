import { describe, expect, it } from "vitest";
import {
  clampDropX,
  createOrbMergeState,
  DANGER_Y,
  dropOrb,
  MERGE_TIERS,
  MERGE_HEIGHT,
  MERGE_WIDTH,
  OVERFLOW_GRACE_MS,
  SETTLE_GRACE_MS,
  stepOrbMerge,
  type OrbMergeState,
} from "./orb-merge";

const fixedRng = () => 0.1;

describe("orb-merge physics engine", () => {
  it("klemmt die Abwurf-Position sicher innerhalb der Wände ein", () => {
    const r0 = MERGE_TIERS[0].radius;
    expect(clampDropX(-50, 0)).toBeGreaterThanOrEqual(r0);
    expect(clampDropX(MERGE_WIDTH + 99, 0)).toBeLessThanOrEqual(MERGE_WIDTH - r0);
  });

  it("lässt eine Kugel unter Schwerkraft fallen und stoppt sauber am Boden", () => {
    let state = createOrbMergeState(0, fixedRng);
    state = dropOrb(state, MERGE_WIDTH / 2, fixedRng);
    expect(state.orbs).toHaveLength(1);

    for (let i = 0; i < 120; i++) {
      state = stepOrbMerge(state, 16).state;
    }

    const orb = state.orbs[0];
    const r = MERGE_TIERS[orb.tier].radius;
    expect(orb.y + r).toBeLessThanOrEqual(MERGE_HEIGHT + 0.01);
    expect(orb.y + r).toBeGreaterThanOrEqual(MERGE_HEIGHT - 2);
    expect(orb.x - r).toBeGreaterThanOrEqual(0);
    expect(orb.x + r).toBeLessThanOrEqual(MERGE_WIDTH);
  });

  it("verschmilzt zwei berührende Kugeln gleicher Stufe und vergibt Punkte", () => {
    const r0 = MERGE_TIERS[0].radius;
    const state: OrbMergeState = {
      orbs: [
        { id: 1, tier: 0, x: 160, y: MERGE_HEIGHT - r0, vx: 0, vy: 0, ageMs: 2000 },
        { id: 2, tier: 0, x: 160 + r0, y: MERGE_HEIGHT - r0, vx: 0, vy: 0, ageMs: 2000 },
      ],
      nextId: 3,
      currentTier: 0,
      upcomingTier: 1,
      score: 0,
      bestScore: 0,
      overflowMs: 0,
      gameOver: false,
    };

    const { state: next, events } = stepOrbMerge(state, 16);
    expect(events).toHaveLength(1);
    expect(events[0].newTier).toBe(1);
    expect(events[0].points).toBe(MERGE_TIERS[1].points);
    expect(next.orbs).toHaveLength(1);
    expect(next.orbs[0].tier).toBe(1);
    expect(next.score).toBe(MERGE_TIERS[1].points);
    expect(next.bestScore).toBe(MERGE_TIERS[1].points);
  });

  it("gibt beim Verschmelzen zweier großer Katzen (Max-Tier) 500 Bonuspunkte", () => {
    const maxTier = MERGE_TIERS.length - 1;
    const rMax = MERGE_TIERS[maxTier].radius;
    const state: OrbMergeState = {
      orbs: [
        { id: 1, tier: maxTier, x: 140, y: MERGE_HEIGHT - rMax, vx: 0, vy: 0, ageMs: 3000 },
        { id: 2, tier: maxTier, x: 180, y: MERGE_HEIGHT - rMax, vx: 0, vy: 0, ageMs: 3000 },
      ],
      nextId: 3,
      currentTier: 0,
      upcomingTier: 0,
      score: 100,
      bestScore: 100,
      overflowMs: 0,
      gameOver: false,
    };

    const { state: next, events } = stepOrbMerge(state, 16);
    expect(events).toHaveLength(1);
    expect(events[0].maxedOut).toBe(true);
    expect(events[0].points).toBe(500);
    expect(next.orbs).toHaveLength(0);
    expect(next.score).toBe(600);
  });

  it("löst kein Game Over für frisch abgeworfene Kugeln aus, aber nach 2s ruhigem Überlauf", () => {
    let state: OrbMergeState = {
      orbs: [{ id: 1, tier: 2, x: 170, y: DANGER_Y, vx: 0, vy: 0, ageMs: 0 }],
      nextId: 2,
      currentTier: 0,
      upcomingTier: 0,
      score: 0,
      bestScore: 0,
      overflowMs: 0,
      gameOver: false,
    };

    // Frisch abgeworfen → noch kein Überlauf-Timer
    state = stepOrbMerge(state, 16).state;
    expect(state.overflowMs).toBe(0);
    expect(state.gameOver).toBe(false);

    // Gealterte Kugel dauerhaft über DANGER_Y (auf einem Stapel ruhend)
    state = {
      ...state,
      orbs: [
        { id: 1, tier: 6, x: 170, y: DANGER_Y + 20, vx: 0, vy: 0, ageMs: SETTLE_GRACE_MS + 500 },
      ],
    };

    const stepsNeeded = Math.ceil(OVERFLOW_GRACE_MS / 30) + 5;
    for (let i = 0; i < stepsNeeded && !state.gameOver; i++) {
      // Halte die Kugel oben für den Test (simuliert volles Glas)
      state.orbs[0].y = DANGER_Y + 20;
      state.orbs[0].vy = 0;
      state = stepOrbMerge(state, 30).state;
    }

    expect(state.gameOver).toBe(true);
  });
});
