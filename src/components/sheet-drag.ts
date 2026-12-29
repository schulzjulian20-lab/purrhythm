"use client";

import { useEffect, useEffectEvent, useRef, type RefObject } from "react";
import { useBackLayer } from "./back-layer";

/**
 * iOS-Wischgeste für Bottom-Sheets: Das Sheet folgt dem Finger 1:1 nach unten,
 * der Scrim dimmt live mit. Schwung (> 0,4 px/ms) oder > 28 % Weg schließt weich,
 * sonst federt es zurück.
 *
 * - Griff-Zone (`[data-sheet-handle]`): Pointer-Events (Finger + Maus), `touch-action: none`.
 * - Inhalt (`bodyRef`): nur wenn ganz oben gescrollt und nach unten gezogen wird
 *   (Touch-Events, damit das Scrollen sonst ganz normal bleibt).
 */
export function useSheetDrag({
  open,
  onClose,
  sheetRef,
  scrimRef,
  bodyRef,
  bodyDrag = true,
}: {
  open: boolean;
  /** `false`: das Fenster bleibt offen (z. B. Rückfrage bei ungespeicherten Angaben). */
  onClose: () => void | false;
  sheetRef: RefObject<HTMLElement | null>;
  scrimRef: RefObject<HTMLElement | null>;
  bodyRef?: RefObject<HTMLElement | null>;
  bodyDrag?: boolean;
}) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Nach dem Schließen alle Inline-Stile wieder abgeben (die Klasse übernimmt).
  useEffect(() => {
    if (open) return;
    const sheet = sheetRef.current;
    const scrim = scrimRef.current;
    for (const el of [sheet, scrim]) {
      if (!el) continue;
      el.style.removeProperty("transform");
      el.style.removeProperty("transition");
      el.style.removeProperty("opacity");
    }
  }, [open, sheetRef, scrimRef]);

  useEffect(() => {
    const sheet = sheetRef.current;
    const scrim = scrimRef.current;
    if (!sheet || !open) return;

    let active = false;
    let startY = 0;
    let dy = 0;
    let samples: { t: number; y: number }[] = [];
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const apply = (raw: number) => {
      // nach oben nur ganz leicht nachgeben (Gummiband)
      dy = raw >= 0 ? raw : -Math.min(14, Math.sqrt(-raw) * 2);
      sheet.style.transition = "none";
      sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
      if (scrim) {
        const h = sheet.offsetHeight || 1;
        scrim.style.transition = "none";
        scrim.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / h));
      }
    };

    const begin = (y: number) => {
      if (settleTimer) clearTimeout(settleTimer);
      active = true;
      startY = y;
      dy = 0;
      samples = [{ t: performance.now(), y }];
      sheet.classList.add("dragging");
    };

    const move = (y: number) => {
      if (!active) return;
      const now = performance.now();
      samples.push({ t: now, y });
      while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
      apply(y - startY);
    };

    const end = () => {
      if (!active) return;
      active = false;
      sheet.classList.remove("dragging");
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(1, last.t - first.t);
      const v = (last.y - first.y) / dt; // px/ms, positiv = nach unten
      const h = sheet.offsetHeight || 1;

      if (dy > h * 0.28 || (v > 0.4 && dy > 16)) {
        const remaining = h + 24 - dy;
        const dur = Math.round(Math.min(380, Math.max(180, remaining / Math.max(v, 1.4))));
        sheet.style.transition = `transform ${dur}ms cubic-bezier(0.2, 0.9, 0.25, 1)`;
        sheet.style.transform = `translate3d(0, ${h + 24}px, 0)`;
        if (scrim) {
          scrim.style.transition = `opacity ${dur}ms cubic-bezier(0.2, 0.9, 0.25, 1)`;
          scrim.style.opacity = "0";
        }
        settleTimer = setTimeout(() => {
          if (closeRef.current() === false) springBack();
        }, dur - 10);
      } else springBack();
      dy = 0;
    };

    const springBack = () => {
        sheet.style.transition = "transform 0.5s cubic-bezier(0.2, 1.15, 0.3, 1)";
        sheet.style.transform = "translate3d(0, 0, 0)";
        if (scrim) {
          scrim.style.transition = "opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1)";
          scrim.style.opacity = "1";
        }
        settleTimer = setTimeout(() => {
          sheet.style.removeProperty("transition");
          sheet.style.removeProperty("transform");
          scrim?.style.removeProperty("transition");
          scrim?.style.removeProperty("opacity");
        }, 520);
    };

    /* Griff-Zone: Pointer */
    let pid: number | null = null;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest("[data-sheet-handle]") || t.closest("button, a, input, textarea, [data-no-drag]")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pid = e.pointerId;
      (t.closest("[data-sheet-handle]") as HTMLElement).setPointerCapture?.(e.pointerId);
      begin(e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId === pid) move(e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = null;
      end();
    };

    /* Inhalt: Touch, nur vom oberen Rand aus nach unten */
    const body = bodyRef?.current ?? null;
    let touchY: number | null = null;
    let touchX = 0;
    let touchMode: "idle" | "drag" | "scroll" = "idle";
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || active) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("[data-no-drag], textarea, input")) {
        touchY = null;
        return;
      }
      touchY = e.touches[0].clientY;
      touchX = e.touches[0].clientX;
      touchMode = "idle";
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null || !body) return;
      const y = e.touches[0].clientY;
      if (touchMode === "idle") {
        const d = y - touchY;
        const dx = e.touches[0].clientX - touchX;
        if (Math.abs(d) < 6 && Math.abs(dx) < 6) return;
        if (d > 0 && Math.abs(d) > Math.abs(dx) && body.scrollTop <= 0) {
          touchMode = "drag";
          begin(y);
        } else {
          touchMode = "scroll";
        }
      }
      if (touchMode === "drag") {
        e.preventDefault();
        move(y);
      }
    };
    const onTouchEnd = () => {
      if (touchMode === "drag") end();
      touchY = null;
      touchMode = "idle";
    };

    sheet.addEventListener("pointerdown", onPointerDown);
    sheet.addEventListener("pointermove", onPointerMove);
    sheet.addEventListener("pointerup", onPointerUp);
    sheet.addEventListener("pointercancel", onPointerUp);
    if (body && bodyDrag) {
      body.addEventListener("touchstart", onTouchStart, { passive: true });
      body.addEventListener("touchmove", onTouchMove, { passive: false });
      body.addEventListener("touchend", onTouchEnd);
      body.addEventListener("touchcancel", onTouchEnd);
    }
    return () => {
      if (settleTimer) clearTimeout(settleTimer);
      sheet.removeEventListener("pointerdown", onPointerDown);
      sheet.removeEventListener("pointermove", onPointerMove);
      sheet.removeEventListener("pointerup", onPointerUp);
      sheet.removeEventListener("pointercancel", onPointerUp);
      if (body && bodyDrag) {
        body.removeEventListener("touchstart", onTouchStart);
        body.removeEventListener("touchmove", onTouchMove);
        body.removeEventListener("touchend", onTouchEnd);
        body.removeEventListener("touchcancel", onTouchEnd);
      }
    };
  }, [open, sheetRef, scrimRef, bodyRef, bodyDrag]);
}

/** So lange nach dem Öffnen zählt ein Tipp noch als Rest des Doppeltipps, der das Fenster geöffnet hat. */
const DOUBLE_TAP_MS = 400;

/** Gemeinsame Sheet-Nebenwirkungen: zweiten Tipp eines Doppeltipps schlucken, Escape, Body-Scroll sperren, Fokus zurückgeben. */
export function useSheetChrome(open: boolean, onClose: () => void | false, focusRef?: RefObject<HTMLElement | null>, scope = ".sheet") {
  useBackLayer(open, onClose);
  // `onClose` ist bei jedem Rendern neu. Hinge der Effekt daran, spränge der Fokus nach jeder Eingabe zurück auf den Titel.
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = setTimeout(() => focusRef?.current?.focus({ preventScroll: true }), 80);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    // Der zweite Tipp träfe sonst den Hintergrund (Fenster gleich wieder zu) oder das noch hochgleitende Fenster.
    // Es zählt, wann getippt wurde: langsame Handys melden Tipps verspätet. Tastatur und Screenreader haben `detail` 0.
    const readyAt = performance.now() + DOUBLE_TAP_MS;
    const swallow = (e: MouseEvent) => {
      if (e.detail === 0 || e.timeStamp >= readyAt) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("click", swallow, true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest(scope)) {
        if (opener && opener.isConnected && !opener.closest(scope)) opener.focus({ preventScroll: true });
        else active.blur();
      }
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", swallow, true);
      document.body.style.overflow = prev;
    };
  }, [open, focusRef, scope]);
}
