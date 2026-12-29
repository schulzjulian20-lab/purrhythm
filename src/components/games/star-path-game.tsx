"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import {
  createStarPathState,
  endStarPath,
  extendStarPath,
  isPairConnected,
  STAR_COLORS,
  startStarPath,
  type CellPos,
  type StarColor,
  type StarPathState,
} from "@/lib/star-path";
import { DotsCat } from "../cat";
import { Icon, STAR_PATH } from "../icons";
import { readLevel, writeLevel } from "./best";
import { useI18n } from "@/lib/i18n/react";

const LEVEL_KEY = "cycle.starpath.level";

/** Laufende Runde bleibt erhalten, wenn die Pause-Ecke kurz zugeht. */
let saved: { level: number; state: StarPathState } | null = null;

/** ✨ Sternen-Pfad: Sternen-Paare mit einem Daumen verbinden, ohne dass sich Linien kreuzen. */
export function StarPathGame() {
  const { t: dict } = useI18n();
  const words = dict.games;
  const [level, setLevel] = useState(() => saved?.level ?? readLevel(LEVEL_KEY));
  const [state, setState] = useState<StarPathState>(() => saved?.state ?? createStarPathState(level));
  const [showWin, setShowWin] = useState(false);
  const [lit, setLit] = useState<{ color: StarColor; key: number } | null>(null);
  const stateRef = useRef(state);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; last: CellPos } | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    saved = { level, state };
  }, [level, state]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const size = state.level.size;
  const pairs = state.level.pairs;
  const connected = pairs.filter((p) => isPairConnected(state.level, state.paths, p.color)).length;

  const commit = (next: StarPathState) => {
    const prev = stateRef.current;
    stateRef.current = next;
    setState(next);
    // frisch verbundenes Paar kurz aufleuchten lassen
    for (const p of next.level.pairs) {
      if (isPairConnected(next.level, next.paths, p.color) && !isPairConnected(prev.level, prev.paths, p.color)) {
        navigator.vibrate?.(8);
        setLit({ color: p.color, key: Date.now() });
      }
    }
  };

  const cellAt = (e: { clientX: number; clientY: number }): CellPos | null => {
    const el = boardRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const c = Math.floor(((e.clientX - r.left) / r.width) * size);
    const row = Math.floor(((e.clientY - r.top) / r.height) * size);
    if (c < 0 || row < 0 || c >= size || row >= size) return null;
    return { r: row, c };
  };

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (stateRef.current.won) return;
    const pos = cellAt(e);
    if (!pos) return;
    const next = startStarPath(stateRef.current, pos);
    if (!next.activeColor) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, last: pos };
    navigator.vibrate?.(4);
    commit(next);
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const target = cellAt(e);
    if (!target || (target.r === d.last.r && target.c === d.last.c)) return;
    // schnelle Wischer Zelle für Zelle nachziehen (nur Nachbarn sind gültige Schritte)
    let cur = d.last;
    let s = stateRef.current;
    for (let guard = 0; guard < size * 2 && (cur.r !== target.r || cur.c !== target.c); guard++) {
      const dr = target.r - cur.r;
      const dc = target.c - cur.c;
      const step = Math.abs(dr) >= Math.abs(dc) ? { r: cur.r + Math.sign(dr), c: cur.c } : { r: cur.r, c: cur.c + Math.sign(dc) };
      const next = extendStarPath(s, step);
      if (next === s) break;
      s = next;
      cur = step;
    }
    d.last = cur;
    if (s !== stateRef.current) commit(s);
  };

  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const next = endStarPath(stateRef.current);
    commit(next);
    if (next.won) {
      navigator.vibrate?.([10, 50, 14]);
      writeLevel(LEVEL_KEY, level + 1);
      timers.current.push(setTimeout(() => setShowWin(true), 380));
    }
  };

  const restart = (lv = level) => {
    const fresh = createStarPathState(lv);
    stateRef.current = fresh;
    drag.current = null;
    setState(fresh);
    setShowWin(false);
    setLit(null);
  };

  const nextLevel = () => {
    const lv = level + 1;
    writeLevel(LEVEL_KEY, lv);
    setLevel(lv);
    restart(lv);
  };

  // Belegte Zellen → Farbe (für den zarten Zell-Schimmer)
  const owner = new Map<string, StarColor>();
  for (const [color, path] of Object.entries(state.paths) as Array<[StarColor, CellPos[]]>) {
    for (const p of path) owner.set(`${p.r},${p.c}`, color);
  }

  return (
    <div className="sp-game">
      <div className="g-score">
        <div className="g-best">
          <Icon name="sparkle" />
          <span>
            {words.connected} <b>{connected}/{pairs.length}</b>
          </span>
        </div>
        <output className="ps-level" aria-live="polite">
          <small>{words.level}</small>
          {level}
        </output>
        <button type="button" className="g-restart" onClick={() => restart()} aria-label={words.restartLevel}>
          <Icon name="refresh" />
        </button>
      </div>

      <div className="spg-stage">
        <div
          ref={boardRef}
          className={`spg-board${state.won ? " won" : ""}`}
          style={{ "--n": size, "--gap": size >= 7 ? "2px" : "3px" } as CSSProperties}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="application"
          aria-label={words.starBoard(size)}
          data-no-drag
        >
          {Array.from({ length: size * size }, (_, k) => {
            const r = Math.floor(k / size);
            const c = k % size;
            const col = owner.get(`${r},${c}`);
            return <span key={k} className={`spg-c${col ? " on" : ""}`} style={col ? ({ "--sc": STAR_COLORS[col].hex } as CSSProperties) : undefined} />;
          })}
          <svg className="spg-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            {(Object.entries(state.paths) as Array<[StarColor, CellPos[]]>).map(([color, path]) =>
              path.length > 1 ? (
                <polyline
                  key={color}
                  className={`spg-line${isPairConnected(state.level, state.paths, color) ? " done" : ""}`}
                  points={pts(path)}
                  stroke={STAR_COLORS[color].hex}
                />
              ) : null,
            )}
            {pairs.flatMap((p) =>
              [p.a, p.b].map((pos, j) => {
                const isLit = lit?.color === p.color;
                const on = isPairConnected(state.level, state.paths, p.color);
                return (
                  <g
                    key={`${p.color}-${j}${isLit ? `-${lit?.key}` : ""}`}
                    className={`spg-star${on ? " on" : ""}${isLit ? " lit" : ""}${state.activeColor === p.color ? " act" : ""}`}
                    style={{ "--sc": STAR_COLORS[p.color].hex } as CSSProperties}
                    transform={`translate(${pos.c + 0.5} ${pos.r + 0.5})`}
                  >
                    <g className="pop">
                      <circle className="ring" r="0.4" />
                      <circle className="disk" r="0.3" />
                      <circle className="inner" r="0.205" />
                      <path className="core" d={STAR_PATH} transform="scale(0.024) translate(-6 -6)" />
                    </g>
                  </g>
                );
              }),
            )}
          </svg>
        </div>
      </div>

      <p className="g-hint">
        {state.activeColor ? words.starContinue : words.starStart}
      </p>

      {showWin && state.won && (
        <div className="g-over" role="dialog" aria-modal="true" aria-labelledby="spg-over-h">
          <div className="g-over-card">
            <DotsCat phase={1} />
            <p className="g-over-k">{words.levelDone(level)}</p>
            <h3 id="spg-over-h">{words.starsDone}</h3>
            <p className="g-over-s">
              {words.lines(state.moves)}
            </p>
            <button type="button" className="btn btn-p btn-block" onClick={nextLevel} autoFocus>
              {words.nextLevel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const pts = (path: CellPos[]) => path.map((p) => `${p.c + 0.5},${p.r + 0.5}`).join(" ");
