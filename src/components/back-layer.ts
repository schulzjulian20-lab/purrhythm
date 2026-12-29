"use client";

import { useEffect, useRef } from "react";

/**
 * „Zurück“ (Android-Taste, Wischgeste, Browser) schließt zuerst das oberste offene Fenster, statt die App zu verlassen.
 * Solange etwas offen ist, liegt genau ein zusätzlicher Schritt im Verlauf.
 */
interface Layer {
  close: () => void;
}

const layers: Layer[] = [];
let armed = false;
let ignore = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function sync() {
  clearTimeout(timer);
  // Kurz warten: wechselt ein Fenster direkt ins nächste, bleibt der Schritt einfach stehen
  timer = setTimeout(() => {
    if (layers.length && !armed) {
      armed = true;
      window.history.scrollRestoration = "manual";
      window.history.pushState(null, "");
    } else if (!layers.length && armed) {
      armed = false;
      ignore++;
      window.history.back();
    }
  }, 60);
}

function onPop() {
  if (ignore > 0) {
    ignore--;
    return;
  }
  if (!armed) return;
  armed = false;
  layers.at(-1)?.close();
  sync();
}

export function useBackLayer(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const layer: Layer = { close: () => closeRef.current() };
    if (!layers.length) window.addEventListener("popstate", onPop);
    layers.push(layer);
    sync();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      sync();
    };
  }, [open]);
}
