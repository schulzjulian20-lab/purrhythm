import { afterEach, expect, it, vi } from "vitest";
import { whenSeen } from "./seen";

type Entry = Partial<IntersectionObserverEntry>;
let fire: (e: Entry[]) => void;
const el = () => ({ dataset: {} }) as HTMLElement;
const setup = (reduce = false, observer = true) => {
  vi.stubGlobal("window", { innerHeight: 800, matchMedia: () => ({ matches: reduce }) });
  vi.stubGlobal("IntersectionObserver", observer ? class { constructor(cb: typeof fire) { fire = cb; } observe() {} disconnect() {} } : undefined);
};
const entry = (intersectionRatio: number, height = 10): Entry => ({ isIntersecting: intersectionRatio > 0, intersectionRatio, intersectionRect: { height } as DOMRectReadOnly, rootBounds: null });

afterEach(() => vi.unstubAllGlobals());

it("ohne Beobachter oder mit reduzierter Bewegung ist die Karte sofort fertig", () => {
  for (const [reduce, observer] of [[true, true], [false, false]]) {
    setup(reduce, observer);
    const e = el();
    whenSeen(e);
    expect(e.dataset.seen).toBe("");
  }
});

it("wartet aufs Hinscrollen und übersieht keine Meldung im Stapel", () => {
  setup();
  const e = el();
  whenSeen(e);
  fire([entry(0.1)]);
  expect(e.dataset.seen).toBeUndefined();
  fire([entry(0.05), entry(0.45), entry(0.2)]);
  expect(e.dataset.seen).toBe("");
});

it("sehr hohe Karte: der gefüllte Bildschirm zählt", () => {
  setup();
  const e = el();
  whenSeen(e);
  fire([entry(0.12, 400)]);
  expect(e.dataset.seen).toBe("");
});
