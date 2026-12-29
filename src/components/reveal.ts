"use client";

/**
 * Smart Auto-Scroll: holt einen (evtl. gerade aufklappenden) Bereich weich ins Sichtfeld.
 *
 * Warum kein reines `scrollIntoView`? Die Karten klappen per `grid-template-rows` auf; im
 * ersten Frame sind sie noch 0 px hoch und die Seite kann noch gar nicht weit genug scrollen.
 * Deshalb folgt der Scroll dem Aufklappen ein paar Frames lang (gedämpft, ohne Ruckeln) und
 * hält dabei Abstand zur schwebenden Bottom-Bar bzw. zum „Speichern“-Button.
 * Bricht sofort ab, sobald der Finger selbst scrollt.
 */
export interface RevealOptions {
  /** Scroll-Container (Standard: das Fenster). */
  container?: HTMLElement | null;
  /** Freiraum unten in px (z. B. über der Bottom-Bar). */
  bottom?: number;
  /** Mindestabstand oben in px — der Bereich wird nie über die Oberkante geschoben. */
  top?: number;
  /** Wie lange dem Aufklappen gefolgt wird (ms). */
  follow?: number;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Endhöhe eines Klapp-Wrappers (erstes Kind ist der `overflow: hidden`-Innenteil). */
function fullHeight(el: HTMLElement): number {
  const inner = el.firstElementChild as HTMLElement | null;
  return Math.max(el.getBoundingClientRect().height, inner?.scrollHeight ?? 0);
}

function viewBox(container: HTMLElement | null) {
  const vv = window.visualViewport;
  const vTop = vv ? vv.offsetTop : 0;
  const vBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  if (!container) return { top: vTop, bottom: vBottom };
  const r = container.getBoundingClientRect();
  return { top: Math.max(r.top, vTop), bottom: Math.min(r.bottom, vBottom) };
}

let cancelRunning: (() => void) | null = null;

export function reveal(el: HTMLElement | null | undefined, opts: RevealOptions = {}) {
  if (!el || typeof window === "undefined") return;
  cancelRunning?.();
  const { container = null, bottom = 16, top = 12, follow = 640 } = opts;
  const scroller: HTMLElement | Window = container ?? window;
  const getScroll = () => (container ? container.scrollTop : window.scrollY);
  const setScroll = (y: number) => (container ? (container.scrollTop = y) : window.scrollTo(0, y));

  /** Wie weit muss noch nach unten gescrollt werden? (≤ 0 = passt) */
  const need = () => {
    const r = el.getBoundingClientRect();
    const v = viewBox(container);
    const overflowBottom = r.top + fullHeight(el) - (v.bottom - bottom);
    const roomTop = r.top - (v.top + top);
    return Math.min(overflowBottom, roomTop);
  };

  let raf = 0;
  let stop = false;
  const start = performance.now();
  const abort = () => {
    stop = true;
    cancelAnimationFrame(raf);
    scroller.removeEventListener("touchstart", abort);
    scroller.removeEventListener("wheel", abort);
    if (cancelRunning === abort) cancelRunning = null;
  };
  cancelRunning = abort;
  scroller.addEventListener("touchstart", abort, { passive: true });
  scroller.addEventListener("wheel", abort, { passive: true });

  if (reduced()) {
    requestAnimationFrame(() => {
      const d = need();
      if (d > 0) setScroll(getScroll() + d);
      abort();
    });
    setTimeout(() => {
      const d = need();
      if (d > 0) setScroll(getScroll() + d);
    }, follow);
    return;
  }

  const tick = (t: number) => {
    if (stop) return;
    const d = need();
    if (d > 0.5) {
      // gedämpftes Nachführen: wirkt wie ein weicher Spring, folgt dabei der wachsenden Karte
      const step = Math.max(1, d * 0.16);
      setScroll(getScroll() + Math.min(d, step));
    }
    if (t - start < follow || d > 0.5) {
      if (t - start > follow + 900) return abort();
      raf = requestAnimationFrame(tick);
    } else {
      abort();
    }
  };
  raf = requestAnimationFrame(() => requestAnimationFrame(tick));
}

/** Für Fokus in Eingabefeldern: erneut ausrichten, sobald die iOS-Tastatur steht. */
export function revealAboveKeyboard(el: HTMLElement | null | undefined, opts: RevealOptions = {}) {
  if (!el || typeof window === "undefined") return;
  reveal(el, opts);
  const vv = window.visualViewport;
  if (!vv) return;
  const onResize = () => reveal(el, { ...opts, follow: 360 });
  vv.addEventListener("resize", onResize);
  setTimeout(() => vv.removeEventListener("resize", onResize), 1200);
}

/** Abstand über der schwebenden Bottom-Bar (Dock + Safe-Area + Luft). */
export function dockClearance(): number {
  if (typeof window === "undefined") return 120;
  const dock = document.querySelector(".dock");
  if (!dock) return 120;
  const r = dock.getBoundingClientRect();
  const vv = window.visualViewport;
  const vb = vv ? vv.offsetTop + vv.height : window.innerHeight;
  return Math.max(0, vb - r.top) + 18;
}
