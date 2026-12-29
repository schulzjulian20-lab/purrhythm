"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  applyPour,
  canPour,
  createPastelSortLevel,
  isTubeComplete,
  POTION_META,
  undoPour,
  type PastelSortState,
} from "@/lib/pastel-sort";
import { DotsCat } from "../cat";
import { Icon } from "../icons";
import { readLevel, writeLevel } from "./best";
import { useI18n } from "@/lib/i18n/react";

const LEVEL_KEY = "cycle.pastelsort.level";

/** Laufendes Level bleibt erhalten, wenn die Pause-Ecke kurz zugeht. */
let saved: PastelSortState | null = null;

interface PourFx {
  key: number;
  from: number;
  to: number;
  count: number;
  dir: 1 | -1;
}

/** 🧪 Pastell-Sortieren: Fläschchen antippen, dann Ziel antippen — gleiche Farben landen zusammen. */
export function PastelSortGame() {
  const { t: dict } = useI18n();
  const words = dict.games;
  const [state, setState] = useState<PastelSortState>(() => saved ?? createPastelSortLevel(readLevel(LEVEL_KEY)));
  const [sel, setSel] = useState<number | null>(null);
  const [fx, setFx] = useState<PourFx | null>(null);
  const [shake, setShake] = useState<{ i: number; key: number } | null>(null);
  const [done, setDone] = useState<Set<number>>(() => new Set(state.tubes.flatMap((t, i) => (isTubeComplete(t) ? [i] : []))));
  const tubeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    saved = state;
  }, [state]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const startLevel = (level: number) => {
    const next = createPastelSortLevel(level);
    writeLevel(LEVEL_KEY, level);
    setState(next);
    setSel(null);
    setFx(null);
    setDone(new Set());
  };

  const tap = (i: number) => {
    if (state.won) return;
    if (sel === null) {
      if (state.tubes[i].length === 0 || isTubeComplete(state.tubes[i])) {
        setShake({ i, key: Date.now() });
        return;
      }
      navigator.vibrate?.(4);
      setSel(i);
      return;
    }
    if (sel === i) {
      setSel(null);
      return;
    }
    if (!canPour(state.tubes, sel, i)) {
      // anderes Fläschchen wählen statt Fehlermeldung, wenn es etwas zum Gießen hat
      if (state.tubes[i].length > 0 && !isTubeComplete(state.tubes[i])) {
        setSel(i);
      } else {
        setShake({ i, key: Date.now() });
        setSel(null);
      }
      return;
    }
    const res = applyPour(state, sel, i);
    if (!res.move) return;
    const a = tubeRefs.current[sel]?.getBoundingClientRect();
    const b = tubeRefs.current[i]?.getBoundingClientRect();
    const dir: 1 | -1 = a && b && b.left < a.left ? -1 : 1;
    navigator.vibrate?.(res.state.won ? [8, 40, 12] : 6);
    setFx({ key: Date.now(), from: sel, to: i, count: res.move.count, dir });
    setSel(null);
    setState(res.state);
    if (isTubeComplete(res.state.tubes[i])) {
      later(() => setDone((d) => new Set(d).add(i)), 260);
    }
    if (res.state.won) writeLevel(LEVEL_KEY, res.state.level + 1);
  };

  const undo = () => {
    if (!state.history.length) return;
    const prev = undoPour(state);
    setState(prev);
    setSel(null);
    setFx(null);
    setDone(new Set(prev.tubes.flatMap((t, idx) => (isTubeComplete(t) ? [idx] : []))));
  };

  const n = state.tubes.length;
  const perRow = n <= 5 ? n : Math.ceil(n / 2);
  const rows = [state.tubes.slice(0, perRow), state.tubes.slice(perRow)].filter((r) => r.length);
  const sorted = state.tubes.filter((t) => isTubeComplete(t)).length;
  const colors = new Set(state.tubes.flat()).size;

  return (
    <div className="ps">
      <div className="g-score ps-score">
        <div className="g-best">
          <Icon name="sparkle" />
          <span>
            {words.sortedLabel} <b>{sorted}/{colors}</b>
          </span>
        </div>
        <output className="ps-level" aria-live="polite">
          <small>{words.level}</small>
          {state.level}
        </output>
        <div className="ps-tools">
          <button type="button" className="g-restart ps-undo" onClick={undo} disabled={!state.history.length} aria-label={words.undo}>
            <Icon name="undo" />
          </button>
          <button type="button" className="g-restart" onClick={() => startLevel(state.level)} aria-label={words.restartLevel}>
            <Icon name="refresh" />
          </button>
        </div>
      </div>

      <div className="ps-stage">
        {rows.map((row, ri) => (
          <div className={`ps-row${row.length >= 5 ? " wide" : ""}`} key={ri}>
            {row.map((tube, j) => {
              const i = ri * perRow + j;
              const complete = isTubeComplete(tube);
              const isFrom = fx?.from === i;
              const isTo = fx?.to === i;
              const cls = [
                "ps-tube",
                sel === i && "sel",
                complete && "full",
                done.has(i) && "done",
                isFrom && "pour",
                shake?.i === i && "shake",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={`${i}-${isFrom ? fx?.key : ""}-${shake?.i === i ? shake.key : ""}`}
                  ref={(el) => void (tubeRefs.current[i] = el)}
                  type="button"
                  className={cls}
                  style={{ "--dir": isFrom ? fx?.dir : 1 } as CSSProperties}
                  onClick={() => tap(i)}
                  aria-label={words.tube(i + 1, tube.map((c) => words.potions[c]).join(", "), complete)}
                  aria-pressed={sel === i}
                >
                  <span className="ps-glass">
                    {tube.map((c, k) => {
                      const fresh = isTo && k >= tube.length - (fx?.count ?? 0);
                      return (
                        <i
                          key={`${k}-${c}-${fresh ? fx?.key : ""}`}
                          className={`ps-l${fresh ? " in" : ""}${k === tube.length - 1 ? " top" : ""}`}
                          style={{ "--f": POTION_META[c].fill, "--t": POTION_META[c].top, "--k": k } as CSSProperties}
                        />
                      );
                    })}
                    <span className="ps-shine" aria-hidden="true" />
                  </span>
                  {complete && (
                    <span className="ps-star" aria-hidden="true">
                      <Icon name="sparkle" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="g-hint">{sel === null ? words.pickTube : words.pickTarget}</p>

      {state.won && (
        <div className="g-over" role="dialog" aria-modal="true" aria-labelledby="ps-over-h">
          <div className="g-over-card">
            <DotsCat phase={3} />
            <p className="g-over-k">{words.levelDone(state.level)}</p>
            <h3 id="ps-over-h">{words.sorted}</h3>
            <p className="g-over-s">
              {words.moves(state.moves)}
            </p>
            <button type="button" className="btn btn-p btn-block" onClick={() => startLevel(state.level + 1)} autoFocus>
              {words.nextLevel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
