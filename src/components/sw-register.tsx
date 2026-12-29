"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/base-path";
import { DEMO_ONLY } from "@/lib/demo-mode";

/** Registriert den Service Worker (nur in Produktion, damit Dev-Hot-Reload nicht gecacht wird). */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Die Ausprobier-Seite soll niemand versehentlich als App behalten
    if (process.env.NODE_ENV !== "production" || DEMO_ONLY) return;
    let reg: ServiceWorkerRegistration | undefined;
    navigator.serviceWorker
      .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/`, updateViaCache: "none" })
      .then((r) => {
        reg = r;
      })
      .catch((err) => console.warn("Service worker registration failed", err));
    // Beim Zurückkehren in die App nach einer neuen Version schauen (offline schlägt still fehl)
    const check = () => document.visibilityState === "visible" && void reg?.update().catch(() => {});
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  return null;
}
