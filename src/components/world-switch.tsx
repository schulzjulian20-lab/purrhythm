"use client";

import { useEffect, useRef } from "react";
import { useApp } from "@/lib/store";
import { ditherWash } from "./dither";
import { Icon } from "./icons";
import { ACCENT_BG } from "@/lib/accent";
import { accentOf } from "@/lib/view-prefs";
import { applyWorldToDocument, rememberWorldPrefs } from "./world-boot";
import { useI18n } from "@/lib/i18n/react";

/** Hält <html data-theme> (samt Farbwelt) und den localStorage-Spiegel mit dem Profil im Gleichklang. */
export function useWorldSync() {
  const { ready, world, profile, viewPrefs } = useApp();
  const accent = accentOf(viewPrefs);
  useEffect(() => {
    if (ready) applyWorldToDocument(world, accent);
  }, [ready, world, accent]);
  useEffect(() => {
    if (ready) rememberWorldPrefs(profile.theme_mode, profile.day_start, profile.night_start, accent);
  }, [ready, profile.theme_mode, profile.day_start, profile.night_start, accent]);
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Sonne/Mond oben rechts. Tippen wechselt Tag ↔ Nacht (die neue Farbe breitet sich als Punktwelle aus),
 * langes Drücken stellt zurück auf „automatisch nach Uhrzeit“.
 */
export function WorldSwitch({ onToast }: { onToast?: (t: string) => void }) {
  const { world, profile, viewPrefs, updateProfile } = useApp();
  const { t } = useI18n();
  const washRef = useRef<HTMLCanvasElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const night = world === "night";

  useEffect(
    () => () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
    },
    [],
  );

  const toggle = () => {
    const next = night ? "day" : "night";
    const commit = () => void updateProfile({ theme_mode: next === "night" ? "dark" : "light" });
    const wash = washRef.current;
    if (!wash || reduced()) {
      commit();
      return;
    }
    ditherWash(wash, ACCENT_BG[accentOf(viewPrefs)][next], commit);
  };

  const startPress = () => {
    longPressed.current = false;
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      if (profile.theme_mode !== "auto") {
        void updateProfile({ theme_mode: "auto" });
        onToast?.(t.world.autoAgain);
      }
    }, 650);
  };
  const endPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  return (
    <>
      <button
        type="button"
        className="sw"
        role="switch"
        aria-checked={night}
        aria-label={
          (night ? t.world.toDay : t.world.toNight) + (profile.theme_mode === "auto" ? t.world.isAuto : t.world.holdForAuto)
        }
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onPointerCancel={endPress}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          toggle();
        }}
      >
        <span className="sw-track">
          <Icon name="sun" className="i-sun" />
          <Icon name="moon" className="i-moon" />
          <span className="knob" />
          {profile.theme_mode === "auto" && <span className="auto-dot" />}
        </span>
      </button>
      <canvas className="wash" ref={washRef} aria-hidden="true" />
    </>
  );
}
