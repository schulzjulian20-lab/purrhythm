"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PASTEL_SORT_MAX_LEVEL } from "@/lib/pastel-sort";
import { catAvatar } from "./cat";
import { fmtInt } from "./format";
import { BlockGardenGame } from "./games/block-garden-game";
import { readBest } from "./games/best";
import { OrbMergeGame } from "./games/orb-merge-game";
import { PastelSortGame } from "./games/pastel-sort-game";
import { StarPathGame } from "./games/star-path-game";
import { Icon } from "./icons";
import { useSheetChrome, useSheetDrag } from "./sheet-drag";
import { useI18n } from "@/lib/i18n/react";

export type GameId = "blast" | "merge" | "sort" | "star";

/** Sternen-Pfad: 30 Level (5×5 bis 8×8). */
const STAR_PATH_LEVELS = 30;

function readLevel(key: string): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
  } catch {
    return 1;
  }
}

/** Tab „Spiele“: aufgeräumte Auswahl. Ein Spiel öffnet sich als Vollbild-Sheet. */
export function GamesView({ onPlay, playing }: { onPlay: (g: GameId) => void; playing: GameId | null }) {
  const { lang, t: dict } = useI18n();
  const g = dict.games;
  const [best, setBest] = useState({ blast: 0, merge: 0, sort: 1, star: 1 });

  // Bestwerte beim Öffnen und nach jeder Runde frisch lesen
  useEffect(() => {
    if (playing) return;
    const t = setTimeout(
      () =>
        setBest({
          blast: readBest("cycle.blockgarden.best"),
          merge: readBest("cycle.merge.best"),
          sort: readLevel("cycle.pastelsort.level"),
          star: readLevel("cycle.starpath.level"),
        }),
      0,
    );
    return () => clearTimeout(t);
  }, [playing]);

  return (
    <>
      <header className="hd rise" style={{ ["--s" as string]: 0 }}>
        <p className="eyebrow">{g.eyebrow}</p>
        <h1>{g.title}</h1>
      </header>
      <p className="pz-lead rise" style={{ ["--s" as string]: 1 }}>
        {g.lead}
      </p>
      <div className="pz-menu games rise" style={{ ["--s" as string]: 2 }}>
          <button type="button" className="pz-card" onClick={() => onPlay("blast")}>
            <span className="pz-art bbart" aria-hidden="true">
              {["l", "r", "t", "", "a", "l", "", "p", "t", "", "r", "r", "", "a", "p", "l"].map((c, i) => (
                <i key={i} className={c ? `c-${{ l: "lavender", r: "rose", t: "teal", a: "amber", p: "plum" }[c]}` : ""} />
              ))}
            </span>
            <span className="pz-ct">
              <b>{g.names.blast}</b>
              <small>{g.descriptions.blast}</small>
              {best.blast > 0 && <em>{g.best(fmtInt(best.blast, lang))}</em>}
            </span>
            <Icon name="r" className="pz-go" />
          </button>
          <button type="button" className="pz-card" onClick={() => onPlay("merge")}>
            <span className="pz-art lmart" aria-hidden="true">
              <i className="o1" />
              <i className="o2" />
              <i className="o3" />
              <span className="o4">
                <Image src={catAvatar(3)} alt="" width={64} height={64} unoptimized />
              </span>
            </span>
            <span className="pz-ct">
              <b>{g.names.merge}</b>
              <small>{g.descriptions.merge}</small>
              {best.merge > 0 && <em>{g.best(fmtInt(best.merge, lang))}</em>}
            </span>
            <Icon name="r" className="pz-go" />
          </button>
          <button type="button" className="pz-card" onClick={() => onPlay("sort")}>
            <span className="pz-art psart" aria-hidden="true">
              {[
                ["rose", "lavender", "teal"],
                ["teal", "rose", "lavender"],
                ["lavender", "lavender", "lavender"],
              ].map((t, i) => (
                <span key={i} className={`pst${i === 2 ? " up" : ""}`}>
                  {t.map((c, k) => (
                    <i key={k} className={`c-${c}`} />
                  ))}
                </span>
              ))}
            </span>
            <span className="pz-ct">
              <b>{g.names.sort}</b>
              <small>{g.descriptions.sort}</small>
              <em>{best.sort > 1 ? g.levelOf(Math.min(best.sort, PASTEL_SORT_MAX_LEVEL), PASTEL_SORT_MAX_LEVEL) : g.levels(PASTEL_SORT_MAX_LEVEL)}</em>
            </span>
            <Icon name="r" className="pz-go" />
          </button>
          <button type="button" className="pz-card" onClick={() => onPlay("star")}>
            <span className="pz-art spart" aria-hidden="true">
              <svg viewBox="0 0 4 4">
                <polyline points="0.5,0.5 2.5,0.5 2.5,1.5 3.5,1.5" stroke="#9B7EE8" />
                <polyline points="0.5,1.5 1.5,1.5 1.5,3.5 3.5,3.5" stroke="#EC7496" />
                <polyline points="0.5,2.5 0.5,3.5" stroke="#42C2BA" />
                {[
                  [0.5, 0.5, "#9B7EE8"],
                  [3.5, 1.5, "#9B7EE8"],
                  [0.5, 1.5, "#EC7496"],
                  [3.5, 3.5, "#EC7496"],
                  [0.5, 2.5, "#42C2BA"],
                  [0.5, 3.5, "#42C2BA"],
                ].map(([x, y, c], k) => (
                  <circle key={k} cx={x} cy={y} r="0.26" fill={c as string} />
                ))}
              </svg>
            </span>
            <span className="pz-ct">
              <b>{g.names.star}</b>
              <small>{g.descriptions.star}</small>
              <em>{best.star > 1 ? g.levelOf(Math.min(best.star, STAR_PATH_LEVELS), STAR_PATH_LEVELS) : g.levels(STAR_PATH_LEVELS)}</em>
            </span>
            <Icon name="r" className="pz-go" />
          </button>
      </div>
    </>
  );
}

/** Vollbild-Sheet für ein laufendes Spiel. „Zurück“ oder Wischen am Griff schließt. */
export function GameSheet({ game, onClose }: { game: GameId | null; onClose: () => void }) {
  const { t: dict } = useI18n();
  const open = game !== null;
  const [shown, setShown] = useState<GameId | null>(game);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  if (game && game !== shown) setShown(game);

  // Inhalt bis zum Ende der Schließ-Animation stehen lassen, dann Spiel (und seine Schleifen) beenden.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setShown(null), 520);
    return () => clearTimeout(t);
  }, [open]);

  useSheetChrome(open, onClose, titleRef, ".pz");
  useSheetDrag({ open, onClose, sheetRef, scrimRef, bodyRef, bodyDrag: false });

  return (
    <>
      <div ref={scrimRef} className={`scrim pz-scrim${open ? " on" : ""}`} onClick={onClose} aria-hidden="true" />
      <div ref={sheetRef} className={`sheet pz${open ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="pz-title" inert={!open}>
        <div className="sh-top" data-sheet-handle>
          <div className="grab" aria-hidden="true" />
          <div className="pz-h">
            <button type="button" className="pz-back" onClick={onClose} aria-label={dict.games.back}>
              <Icon name="l" />
              <span>{dict.games.eyebrow}</span>
            </button>
            <h2 id="pz-title" ref={titleRef} tabIndex={-1}>
              {shown ? dict.games.names[shown] : ""}
            </h2>
            <span className="pz-h-sp" />
          </div>
        </div>

        <div className={`pz-b v-${shown ?? "menu"}`} ref={bodyRef}>
          {shown === "blast" && <BlockGardenGame />}
          {shown === "merge" && <OrbMergeGame />}
          {shown === "sort" && <PastelSortGame />}
          {shown === "star" && <StarPathGame />}
        </div>
      </div>
    </>
  );
}
