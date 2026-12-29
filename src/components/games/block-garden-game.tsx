"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import {
  canShapeFitAnywhere,
  createBlockGardenState,
  placePiece,
  previewPlacement,
  type BlockGardenState,
  type BlockColor,
  type DockPiece,
  type PlacementPreview,
} from "@/lib/block-garden";
import { DotsCat } from "../cat";
import { Icon } from "../icons";
import { readBest, writeBest } from "./best";
import { useI18n } from "@/lib/i18n/react";
import { fmtInt } from "../format";

const BEST_KEY = "cycle.blockgarden.best";
/** Abstand Finger → Unterkante des gezogenen Teils (Daumen verdeckt nie den Block). */
const LIFT = 60;

/** Laufende Runde bleibt erhalten, wenn die Pause-Ecke kurz zugeht. */
let saved: BlockGardenState | null = null;

interface DragInfo {
  idx: number;
  piece: DockPiece;
  pointerId: number;
  pitch: number;
  cell: number;
  w: number;
  h: number;
  x: number;
  y: number;
}

interface Burst {
  id: number;
  cells: Array<{ r: number; c: number; color: BlockColor; delay: number }>;
}

interface Flash {
  id: number;
  text: string;
  big?: string;
}

let burstSeq = 0;

export function BlockGardenGame() {
  const { lang, t: dict } = useI18n();
  const words = dict.games;
  const [state, setState] = useState<BlockGardenState>(() => saved ?? createBlockGardenState(readBest(BEST_KEY)));
  const [drag, setDrag] = useState<{ idx: number; w: number; h: number; cell: number; pitch: number } | null>(null);
  const [hover, setHover] = useState<(PlacementPreview & { row: number; col: number }) | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [placed, setPlaced] = useState<{ key: number; cells: Set<string> }>({ key: 0, cells: new Set() });
  const [overOpen, setOverOpen] = useState(false);
  const [bump, setBump] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragRef = useRef<DragInfo | null>(null);
  const hoverKey = useRef("");
  const hoverRef = useRef<(PlacementPreview & { row: number; col: number }) | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  useEffect(() => {
    saved = state;
    writeBest(BEST_KEY, state.bestScore);
  }, [state]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!state.gameOver) return;
    const t = setTimeout(() => setOverOpen(true), 750);
    return () => clearTimeout(t);
  }, [state.gameOver]);

  const restart = useCallback(() => {
    setOverOpen(false);
    setHover(null);
    setBursts([]);
    setFlash(null);
    setState((s) => createBlockGardenState(Math.max(s.bestScore, readBest(BEST_KEY))));
  }, []);

  /* ── Geometrie ── */
  const metrics = () => {
    const cells = boardRef.current?.querySelectorAll<HTMLElement>(".bb-c");
    if (!cells || cells.length < 2) return null;
    const a = cells[0].getBoundingClientRect();
    const b = cells[1].getBoundingClientRect();
    return { left: a.left, top: a.top, cell: a.width, pitch: b.left - a.left };
  };

  const placeFloat = (d: DragInfo, clientX: number, clientY: number) => {
    const root = rootRef.current!.getBoundingClientRect();
    d.x = clientX - d.w / 2;
    d.y = clientY - LIFT - d.h;
    const el = floatRef.current;
    if (el) el.style.transform = `translate3d(${d.x - root.left}px, ${d.y - root.top}px, 0)`;
  };

  const updateHover = (d: DragInfo) => {
    const m = metrics();
    if (!m) return;
    const col = Math.round((d.x - m.left) / m.pitch);
    const row = Math.round((d.y - m.top) / m.pitch);
    const key = `${row},${col}`;
    if (key === hoverKey.current) return;
    hoverKey.current = key;
    const p = previewPlacement(state.board, d.piece, row, col);
    hoverRef.current = p.valid ? { ...p, row, col } : null;
    setHover(hoverRef.current);
  };

  /* ── Ziehen ── */
  const onDown = (idx: number, e: RPointerEvent<HTMLDivElement>) => {
    const piece = state.dock[idx];
    if (!piece || state.gameOver || dragRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    const m = metrics();
    if (!m) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const gap = m.pitch - m.cell;
    const d: DragInfo = {
      idx,
      piece,
      pointerId: e.pointerId,
      pitch: m.pitch,
      cell: m.cell,
      w: piece.shape.cols * m.pitch - gap,
      h: piece.shape.rows * m.pitch - gap,
      x: 0,
      y: 0,
    };
    dragRef.current = d;
    hoverKey.current = "";
    hoverRef.current = null;
    setDrag({ idx, w: d.w, h: d.h, cell: d.cell, pitch: d.pitch });
    navigator.vibrate?.(4);
    requestAnimationFrame(() => {
      const el = floatRef.current;
      if (!el || dragRef.current !== d) return;
      el.classList.remove("back");
      placeFloat(d, e.clientX, e.clientY);
      updateHover(d);
      el.classList.add("lifted");
    });
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    placeFloat(d, e.clientX, e.clientY);
    updateHover(d);
  };

  const finish = (e: RPointerEvent<HTMLDivElement>, cancel = false) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const target = hoverRef.current;
    hoverRef.current = null;
    setHover(null);
    hoverKey.current = "";

    if (!cancel && target?.valid) {
      commit(d.idx, d.piece, target.row, target.col);
      setDrag(null);
      return;
    }
    // zurück ins Dock gleiten
    const el = floatRef.current;
    const slot = slotRefs.current[d.idx]?.querySelector<HTMLElement>(".bb-mini");
    const root = rootRef.current?.getBoundingClientRect();
    if (el && slot && root) {
      const r = slot.getBoundingClientRect();
      el.classList.add("back");
      el.classList.remove("lifted");
      el.style.transform = `translate3d(${r.left + r.width / 2 - d.w / 2 - root.left}px, ${r.top + r.height / 2 - d.h / 2 - root.top}px, 0)`;
      later(() => {
        if (!dragRef.current) setDrag(null);
      }, 230);
    } else {
      setDrag(null);
    }
  };

  const commit = (idx: number, piece: DockPiece, row: number, col: number) => {
    const before = state.board;
    const res = placePiece(state, idx, row, col);
    if (!res.placed) return;
    navigator.vibrate?.(res.clearedCells.length ? [6, 30, 10] : 5);

    const placedCells = new Set(piece.shape.cells.map(([dr, dc]) => `${row + dr},${col + dc}`));
    setPlaced((p) => ({ key: p.key + 1, cells: placedCells }));

    if (res.clearedCells.length) {
      // Farben vor dem Leeren (inkl. gerade gesetztem Teil) für die Funkel-Explosion
      const colorAt = (r: number, c: number): BlockColor => (placedCells.has(`${r},${c}`) ? piece.color : (before[r][c] ?? piece.color));
      const cr = row + piece.shape.rows / 2;
      const cc = col + piece.shape.cols / 2;
      const id = ++burstSeq;
      const cells = res.clearedCells.map(([r, c]) => ({ r, c, color: colorAt(r, c), delay: Math.round(Math.hypot(r - cr, c - cc) * 32) }));
      setBursts((b) => [...b, { id, cells }]);
      later(() => setBursts((b) => b.filter((x) => x.id !== id)), 900);

      const lines = res.clearedRows.length + res.clearedCols.length;
      const big = res.boardCleared
        ? words.allClear
        : res.comboCount >= 2
          ? words.combo(res.comboCount)
          : lines >= 3
            ? words.triple
            : lines === 2
              ? words.double
              : undefined;
      setFlash({ id: id, text: `+${res.pointsEarned}`, big });
      later(() => setFlash((f) => (f?.id === id ? null : f)), 1300);
    }
    setBump((b) => b + 1);
    setState(res.state);
  };

  /* ── Darstellung ── */
  const ghost = new Set(hover?.cells.map(([r, c]) => `${r},${c}`) ?? []);
  const hlRows = new Set(hover?.clearRows ?? []);
  const hlCols = new Set(hover?.clearCols ?? []);
  const dragging = drag ? state.dock[drag.idx] : null;
  const dInfo = drag;

  return (
    <div className="bb" ref={rootRef}>
      <div className="g-score">
        <div className="g-best">
          <Icon name="sparkle" />
          <span>
            {words.bestShort} <b>{fmtInt(state.bestScore, lang)}</b>
          </span>
        </div>
        <output className="g-now" key={bump} aria-live="polite" aria-label={words.score(state.score)}>
          {fmtInt(state.score, lang)}
        </output>
        <button type="button" className="g-restart" onClick={restart} aria-label={words.newRound}>
          <Icon name="refresh" />
        </button>
      </div>

      <div className="bb-stage">
        <div className="bb-board" ref={boardRef} role="grid" aria-label={words.board}>
          {state.board.map((rowCells, r) =>
            rowCells.map((cell, c) => {
              const k = `${r},${c}`;
              const isGhost = ghost.has(k);
              const hl = hlRows.has(r) || hlCols.has(c);
              const color = cell ?? (isGhost ? dragging?.color : null);
              const cls = [
                "bb-c",
                color && `c-${color}`,
                cell && "fill",
                isGhost && "ghost",
                hl && "hl",
                cell && placed.cells.has(k) && "placed",
              ]
                .filter(Boolean)
                .join(" ");
              return <div key={cell && placed.cells.has(k) ? `${k}-${placed.key}` : k} className={cls} role="gridcell" />;
            }),
          )}
          {bursts.map((b) =>
            b.cells.map(({ r, c, color, delay }) => (
              <span
                key={`${b.id}-${r}-${c}`}
                className={`bb-burst c-${color}`}
                style={{ "--r": r, "--c": c, "--dl": `${delay}ms` } as CSSProperties}
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
              </span>
            )),
          )}
          {flash && (
            <div className="bb-flash" key={flash.id} aria-live="polite">
              {flash.big && <b>{flash.big}</b>}
              <span>{flash.text}</span>
            </div>
          )}
        </div>
      </div>

      <div className="bb-dock" aria-label={words.pieces}>
        {state.dock.map((p, i) => (
          <div
            key={i}
            ref={(el) => void (slotRefs.current[i] = el)}
            className={`bb-slot${drag?.idx === i ? " lift" : ""}${p && !canShapeFitAnywhere(state.board, p.shape) ? " nofit" : ""}`}
            onPointerDown={(e) => onDown(i, e)}
            onPointerMove={onMove}
            onPointerUp={(e) => finish(e)}
            onPointerCancel={(e) => finish(e, true)}
          >
            {p && <MiniPiece key={p.uid} piece={p} />}
          </div>
        ))}
      </div>

      {dragging && (
        <div
          ref={floatRef}
          className="bb-float"
          style={
            {
              width: dInfo?.w,
              height: dInfo?.h,
              gridTemplateColumns: `repeat(${dragging.shape.cols}, ${dInfo?.cell ?? 0}px)`,
              gridTemplateRows: `repeat(${dragging.shape.rows}, ${dInfo?.cell ?? 0}px)`,
              gap: dInfo ? dInfo.pitch - dInfo.cell : 0,
            } as CSSProperties
          }
          aria-hidden="true"
        >
          {dragging.shape.cells.map(([r, c]) => (
            <span key={`${r}-${c}`} className={`bb-c fill c-${dragging.color}`} style={{ gridRow: r + 1, gridColumn: c + 1 }} />
          ))}
        </div>
      )}

      {overOpen && (
        <div className="g-over" role="dialog" aria-modal="true" aria-labelledby="bb-over-h">
          <div className="g-over-card">
            <DotsCat phase={2} />
            <p className="g-over-k">{words.noMoves}</p>
            <h3 id="bb-over-h">{words.points(fmtInt(state.score, lang))}</h3>
            <p className="g-over-s">
              {state.score >= state.bestScore && state.score > 0 ? words.newBest : words.best(fmtInt(state.bestScore, lang))}
            </p>
            <button type="button" className="btn btn-p btn-block" onClick={restart} autoFocus>
              {words.again}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniPiece({ piece }: { piece: DockPiece }) {
  const { shape, color } = piece;
  return (
    <div
      className="bb-mini"
      style={{ gridTemplateColumns: `repeat(${shape.cols}, var(--mc))`, gridTemplateRows: `repeat(${shape.rows}, var(--mc))` } as CSSProperties}
    >
      {shape.cells.map(([r, c]) => (
        <span key={`${r}-${c}`} className={`bb-c fill c-${color}`} style={{ gridRow: r + 1, gridColumn: c + 1 }} />
      ))}
    </div>
  );
}

