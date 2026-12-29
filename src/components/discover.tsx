"use client";

import { useEffect, useRef } from "react";
import { discoverCards, type DiscoverId } from "@/lib/discover";
import { useI18n } from "@/lib/i18n/react";
import { Icon, type IconName } from "./icons";
import { useSheetChrome, useSheetDrag } from "./sheet-drag";

const LOOK: Record<DiscoverId, { icon: IconName; tone: string }> = {
  period: { icon: "cal", tone: "rose" },
  log: { icon: "plus", tone: "lav" },
  ring: { icon: "today", tone: "sage" },
  customize: { icon: "sliders", tone: "honey" },
  history: { icon: "chart", tone: "lav" },
  know: { icon: "book", tone: "sage" },
  report: { icon: "doc", tone: "rose" },
  backup: { icon: "note", tone: "honey" },
  games: { icon: "games", tone: "lav" },
};

let spotEnd: ReturnType<typeof setTimeout> | undefined;

/** Lässt die gemeinte Stelle nach einem Sprung kurz aufleuchten. */
export function spotlight(selector: string) {
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    el.classList.remove("spot-on");
    void el.offsetWidth;
    el.classList.add("spot-on");
    clearTimeout(spotEnd);
    spotEnd = setTimeout(() => el.classList.remove("spot-on"), 2600);
  }, 650);
}

/** Kurzanleitung: neun Funktionen (ohne Spiele acht), jede Karte führt direkt an ihre Stelle. */
export function DiscoverSheet({ open, games, onClose, onShow }: { open: boolean; games: boolean; onClose: () => void; onShow: (id: DiscoverId) => void }) {
  const { t } = useI18n();
  const o = t.discover;
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Ein Tipp je Öffnen: zwei schnelle Tipps auf verschiedene Karten sollen nicht zwei Ziele öffnen. */
  const armed = useRef(false);
  useEffect(() => {
    armed.current = open;
    if (open) bodyRef.current?.scrollTo({ top: 0 });
  }, [open]);
  const once = (fn: () => void) => {
    if (!armed.current) return;
    armed.current = false;
    fn();
  };
  useSheetChrome(open, onClose, titleRef, ".dsc-sheet");
  useSheetDrag({ open, onClose, sheetRef, scrimRef, bodyRef });

  return (
    <>
      <div ref={scrimRef} className={`scrim${open ? " on" : ""}`} onClick={() => once(onClose)} aria-hidden="true" />
      <div ref={sheetRef} className={`sheet pz dsc-sheet${open ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dsc-title" inert={!open}>
        <div className="sh-top" data-sheet-handle>
          <div className="grab" aria-hidden="true" />
          <div className="pz-h">
            <button type="button" className="pz-back" onClick={onClose} aria-label={t.common.back}>
              <Icon name="l" />
              <span>{t.common.back}</span>
            </button>
            <h2 id="dsc-title" ref={titleRef} tabIndex={-1}>
              {o.title}
            </h2>
            <span className="pz-h-sp" />
          </div>
        </div>
        <div className="pz-b pf-b" ref={bodyRef}>
          <p className="dsc-lead">{o.intro}</p>
          <ul className="dsc-list">
            {discoverCards(games).map((id) => {
              const { icon, tone } = LOOK[id];
              return (
                <li key={id}>
                  <button type="button" className={`card tn tn-${tone}`} onClick={() => once(() => onShow(id))}>
                    <span className="duo-ic">
                      <Icon name={icon} />
                    </span>
                    <span className="dsc-t">
                      <b>{o.items[id].title}</b>
                      <small>{o.items[id].text}</small>
                    </span>
                    <Icon name="r" className="dsc-go" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}
