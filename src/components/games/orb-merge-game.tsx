"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import {
  createOrbMergeState,
  dropOrb,
  DANGER_Y,
  DROP_Y,
  MERGE_TIERS,
  MERGE_HEIGHT,
  MERGE_WIDTH,
  OVERFLOW_GRACE_MS,
  stepOrbMerge,
  clampDropX,
  type OrbMergeState,
} from "@/lib/orb-merge";
import { useApp } from "@/lib/store";
import { DotsCat } from "../cat";
import { Icon } from "../icons";
import { readBest, writeBest } from "./best";
import { CAT_SRC, orbSprite, SPRITE_PAD } from "./orb-sprites";
import { useI18n } from "@/lib/i18n/react";
import { fmtInt } from "../format";

const BEST_KEY = "cycle.merge.best";
/** Kurze Sperre gegen versehentliche Doppel-Drops. */
const COOLDOWN_MS = 480;

let saved: OrbMergeState | null = null;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  star: boolean;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
}

const TAU = Math.PI * 2;

export function OrbMergeGame() {
  const { world } = useApp();
  const night = world === "night";
  const { lang, t: dict } = useI18n();
  const words = dict.games;
  const rootRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextRef = useRef<HTMLCanvasElement>(null);
  const [init] = useState<OrbMergeState>(() => saved ?? createOrbMergeState(0));
  const stRef = useRef<OrbMergeState>(init);
  const [ui, setUi] = useState(() => ({ score: init.score, best: init.bestScore, next: init.upcomingTier, over: init.gameOver }));
  const [overOpen, setOverOpen] = useState(false);
  const [bump, setBump] = useState(0);

  const view = useRef({ s: 1, dpr: 1 });
  const aim = useRef({ x: MERGE_WIDTH / 2, active: false, pointer: -1 });
  const lastDrop = useRef(-COOLDOWN_MS);
  const lastDroppedId = useRef(-1);
  const popIn = useRef(new Map<number, number>());
  const known = useRef(new Set<number>());
  const parts = useRef<Particle[]>([]);
  const floats = useRef<Floater[]>([]);
  const catImg = useRef<HTMLImageElement | null>(null);
  const nightRef = useRef(night);

  useEffect(() => {
    nightRef.current = night;
  }, [night]);

  // Bestwert laden (localStorage erst im Browser)
  useEffect(() => {
    const best = readBest(BEST_KEY);
    if (best > stRef.current.bestScore) stRef.current = { ...stRef.current, bestScore: best };
    for (const o of stRef.current.orbs) known.current.add(o.id);
    const t = setTimeout(() => setUi((u) => ({ ...u, best: Math.max(u.best, best) })), 0);
    return () => clearTimeout(t);
  }, []);

  // Katzen-Avatar für Stufe 7
  useEffect(() => {
    const img = new window.Image();
    img.decoding = "async";
    img.src = CAT_SRC;
    img.onload = () => (catImg.current = img);
  }, []);

  const restart = useCallback(() => {
    const best = Math.max(stRef.current.bestScore, readBest(BEST_KEY));
    stRef.current = createOrbMergeState(best);
    saved = stRef.current;
    parts.current = [];
    floats.current = [];
    known.current.clear();
    popIn.current.clear();
    lastDrop.current = -COOLDOWN_MS;
    setOverOpen(false);
    setUi({ score: 0, best, next: stRef.current.upcomingTier, over: false });
  }, []);

  // „Nächste“-Vorschau
  useEffect(() => {
    const c = nextRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const css = 30;
    c.width = Math.round(css * dpr);
    c.height = Math.round(css * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const r = (css / 2 - 1) * dpr;
    const sp = orbSprite(ui.next, r, night, null);
    const size = r * 2 * SPRITE_PAD;
    ctx.drawImage(sp, c.width / 2 - size / 2, c.height / 2 - size / 2, size, size);
  }, [ui.next, night]);

  useEffect(() => {
    if (!ui.over) return;
    writeBest(BEST_KEY, stRef.current.bestScore);
    const t = setTimeout(() => setOverOpen(true), 650);
    return () => clearTimeout(t);
  }, [ui.over]);

  /* ── Größe + Render-Schleife ── */
  useEffect(() => {
    const wrap = wrapRef.current;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      // Glas so groß wie möglich; Punktestand + Glas sitzen gemeinsam unten im Daumenbereich
      const avail = root.clientHeight - (scoreRef.current?.offsetHeight ?? 0) - (footRef.current?.offsetHeight ?? 0) - 8;
      const s = Math.max(0.5, Math.min(wrap.clientWidth / MERGE_WIDTH, avail / MERGE_HEIGHT));
      view.current = { s, dpr };
      canvas.style.width = `${MERGE_WIDTH * s}px`;
      canvas.style.height = `${MERGE_HEIGHT * s}px`;
      canvas.width = Math.round(MERGE_WIDTH * s * dpr);
      canvas.height = Math.round(MERGE_HEIGHT * s * dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);

    let raf = 0;
    let last = performance.now();
    let lastScore = stRef.current.score;
    let lastNext = stRef.current.upcomingTier;
    let lastOver = stRef.current.gameOver;

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, t - last);
      last = t;
      const dts = dt / 1000;
      let st = stRef.current;

      if (!st.gameOver && !document.hidden) {
        const res = stepOrbMerge(st, dt);
        st = res.state;
        stRef.current = st;
        saved = st;
        for (const ev of res.events) {
          const tier = MERGE_TIERS[Math.min(ev.newTier, MERGE_TIERS.length - 1)];
          const n = ev.maxedOut ? 34 : 12 + ev.newTier * 2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + Math.random() * 0.5;
            const sp = 60 + Math.random() * 120 + ev.newTier * 10;
            parts.current.push({
              x: ev.x,
              y: ev.y,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp - 40,
              life: 0,
              max: 0.5 + Math.random() * 0.35,
              r: 1.6 + Math.random() * 2.6,
              color: i % 3 === 0 ? "#ffffff" : tier.glow,
              star: i % 4 === 0,
            });
          }
          floats.current.push({ x: ev.x, y: ev.y - tier.radius * 0.4, text: `+${ev.points}`, life: 0 });
          navigator.vibrate?.(ev.newTier >= 5 ? [8, 30, 12] : 6);
        }
      }

      // Neue Kugeln aus Merges weich aufploppen lassen
      for (const o of st.orbs) {
        if (!known.current.has(o.id)) {
          known.current.add(o.id);
          if (o.id !== lastDroppedId.current) popIn.current.set(o.id, t);
        }
      }

      draw(ctx, st, t, dts);

      if (st.score !== lastScore || st.upcomingTier !== lastNext || st.gameOver !== lastOver) {
        const bumped = st.score !== lastScore;
        lastScore = st.score;
        lastNext = st.upcomingTier;
        lastOver = st.gameOver;
        if (bumped) writeBest(BEST_KEY, st.bestScore);
        setUi({ score: st.score, best: st.bestScore, next: st.upcomingTier, over: st.gameOver });
        if (bumped) setBump((b) => b + 1);
      }
    };

    const draw = (c: CanvasRenderingContext2D, st: OrbMergeState, t: number, dts: number) => {
      const { s, dpr } = view.current;
      const k = s * dpr;
      const nightMode = nightRef.current;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(k, 0, 0, k, 0, 0);

      // Glas
      const W = MERGE_WIDTH;
      const H = MERGE_HEIGHT;
      const glass = c.createLinearGradient(0, 0, 0, H);
      if (nightMode) {
        glass.addColorStop(0, "rgba(203,184,255,0.03)");
        glass.addColorStop(1, "rgba(203,184,255,0.13)");
      } else {
        glass.addColorStop(0, "rgba(255,255,255,0.35)");
        glass.addColorStop(1, "rgba(155,126,232,0.14)");
      }
      roundRect(c, 0.5, 0.5, W - 1, H - 1, 26);
      c.fillStyle = glass;
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = nightMode ? "rgba(203,184,255,0.22)" : "rgba(91,68,160,0.16)";
      c.stroke();
      // Lichtkante links
      const sheen = c.createLinearGradient(0, 0, 40, 0);
      sheen.addColorStop(0, nightMode ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.7)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = sheen;
      roundRect(c, 4, 18, 22, H - 44, 11);
      c.fill();

      // Warn-Linie
      const warn = Math.min(1, st.overflowMs / OVERFLOW_GRACE_MS);
      if (warn > 0) {
        const band = c.createLinearGradient(0, 0, 0, DANGER_Y + 6);
        band.addColorStop(0, `rgba(242,139,168,${0.24 * warn})`);
        band.addColorStop(1, "rgba(242,139,168,0)");
        c.fillStyle = band;
        c.fillRect(1, 1, W - 2, DANGER_Y + 6);
      }
      const pulse = warn > 0 ? 0.55 + 0.45 * Math.sin(t / 110) : 0;
      c.setLineDash([5, 7]);
      c.lineWidth = warn > 0 ? 1.8 : 1.2;
      c.strokeStyle =
        warn > 0 ? `rgba(242,139,168,${0.5 + 0.5 * pulse * warn})` : nightMode ? "rgba(203,184,255,0.22)" : "rgba(91,68,160,0.18)";
      c.beginPath();
      c.moveTo(14, DANGER_Y);
      c.lineTo(W - 14, DANGER_Y);
      c.stroke();
      c.setLineDash([]);

      // Ziel + Fall-Linie
      const ready = t - lastDrop.current >= COOLDOWN_MS && !st.gameOver;
      const tier = st.currentTier;
      const rr = MERGE_TIERS[tier].radius;
      const ax = clampDropX(aim.current.x, tier);
      if (ready) {
        let hitY = H;
        for (const o of st.orbs) {
          const r2 = MERGE_TIERS[o.tier].radius;
          const dx = Math.abs(o.x - ax);
          if (dx < r2 + rr * 0.2 && o.y - r2 < hitY && o.y > DROP_Y) hitY = o.y - Math.sqrt(Math.max(0, r2 * r2 - dx * dx));
        }
        c.setLineDash([2, 6]);
        c.lineCap = "round";
        c.lineWidth = 1.6;
        c.strokeStyle = nightMode ? "rgba(245,239,255,0.38)" : "rgba(91,68,160,0.3)";
        c.beginPath();
        c.moveTo(ax, DROP_Y + rr + 4);
        c.lineTo(ax, Math.max(DROP_Y + rr + 4, hitY - 3));
        c.stroke();
        c.setLineDash([]);
        const appear = Math.min(1, (t - lastDrop.current - COOLDOWN_MS) / 160);
        const bob = Math.sin(t / 520) * 1.2;
        drawOrb(c, tier, ax, DROP_Y + bob, 0, 0.6 + 0.4 * easeOut(appear), k, nightMode);
      }

      // Kugeln
      for (const o of st.orbs) {
        const r = MERGE_TIERS[o.tier].radius;
        const born = popIn.current.get(o.id);
        let sc = 1;
        if (born !== undefined) {
          const p = (t - born) / 260;
          if (p >= 1) popIn.current.delete(o.id);
          else sc = 0.55 + 0.45 * springOut(p);
        }
        // sanftes Mitwackeln beim Rollen, Motive bleiben lesbar
        drawOrb(c, o.tier, o.x, o.y, Math.sin(o.x / r) * (o.tier === 7 ? 0.1 : 0.3), sc, k, nightMode);
      }

      // Partikel
      const ps = parts.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life += dts;
        if (p.life >= p.max) {
          ps.splice(i, 1);
          continue;
        }
        p.vx *= 0.94;
        p.vy = p.vy * 0.94 + 260 * dts;
        p.x += p.vx * dts;
        p.y += p.vy * dts;
        const a = 1 - p.life / p.max;
        c.globalAlpha = a;
        c.fillStyle = p.color;
        if (p.star) {
          sparkle(c, p.x, p.y, p.r * 2.2);
        } else {
          c.beginPath();
          c.arc(p.x, p.y, p.r * (0.6 + 0.4 * a), 0, TAU);
          c.fill();
        }
      }
      c.globalAlpha = 1;

      // Punkte
      const fs = floats.current;
      c.textAlign = "center";
      c.font = "800 15px ui-rounded, system-ui, sans-serif";
      for (let i = fs.length - 1; i >= 0; i--) {
        const f = fs[i];
        f.life += dts;
        if (f.life > 0.9) {
          fs.splice(i, 1);
          continue;
        }
        const a = 1 - f.life / 0.9;
        c.globalAlpha = a;
        c.fillStyle = nightMode ? "#fff4d6" : "#6e4fd0";
        c.fillText(f.text, f.x, f.y - f.life * 34);
      }
      c.globalAlpha = 1;
    };

    const drawOrb = (c: CanvasRenderingContext2D, tier: number, x: number, y: number, rot: number, sc: number, k: number, nightMode: boolean) => {
      const r = MERGE_TIERS[tier].radius;
      const sp = orbSprite(tier, r * k, nightMode, tier === 7 ? catImg.current : null);
      const size = r * 2 * SPRITE_PAD * sc;
      if (rot) {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.drawImage(sp, -size / 2, -size / 2, size, size);
        c.restore();
      } else {
        c.drawImage(sp, x - size / 2, y - size / 2, size, size);
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  /* ── Ein-Daumen-Steuerung ── */
  const toLogical = (clientX: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    if (!r.width) return aim.current.x;
    return ((clientX - r.left) / r.width) * MERGE_WIDTH;
  };

  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    aim.current = { x: toLogical(e.clientX), active: true, pointer: e.pointerId };
  };
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (aim.current.active && aim.current.pointer !== e.pointerId) return;
    if (!aim.current.active && e.pointerType !== "mouse") return;
    aim.current.x = toLogical(e.clientX);
  };
  const onUp = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (!aim.current.active || aim.current.pointer !== e.pointerId) return;
    aim.current.active = false;
    const now = performance.now();
    const st = stRef.current;
    if (st.gameOver || now - lastDrop.current < COOLDOWN_MS) return;
    aim.current.x = toLogical(e.clientX);
    const next = dropOrb(st, aim.current.x);
    lastDroppedId.current = next.nextId - 1;
    lastDrop.current = now;
    stRef.current = next;
    saved = next;
    setUi((u) => ({ ...u, next: next.upcomingTier }));
  };

  return (
    <div className="lm" ref={rootRef}>
      <div className="g-score" ref={scoreRef}>
        <div className="g-best">
          <Icon name="sparkle" />
          <span>
            {words.bestShort} <b>{fmtInt(Math.max(ui.best, ui.score), lang)}</b>
          </span>
        </div>
        <output className="g-now" key={bump} aria-live="polite" aria-label={words.score(ui.score)}>
          {fmtInt(ui.score, lang)}
        </output>
        <div className="lm-next" aria-label={words.nextOrb(words.tiers[ui.next])}>
          <small>{words.next}</small>
          <canvas ref={nextRef} style={{ width: 30, height: 30 }} aria-hidden="true" />
        </div>
      </div>

      <div className="lm-stage" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="lm-canvas"
          role="img"
          aria-label={words.jar}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => (aim.current.active = false)}
        />
      </div>

      <div className="lm-foot" ref={footRef}>
        <ol className="lm-tiers" aria-label={words.stages}>
          {MERGE_TIERS.map((t) => (
            <li key={t.tier} title={words.tiers[t.tier]} style={{ ["--tc" as string]: t.color, ["--tg" as string]: t.glow }} className={t.tier === 7 ? "cat" : ""} />
          ))}
        </ol>
        <button type="button" className="g-restart" onClick={restart} aria-label={words.newRound}>
          <Icon name="refresh" />
        </button>
      </div>

      {overOpen && (
        <div className="g-over" role="dialog" aria-modal="true" aria-labelledby="lm-over-h">
          <div className="g-over-card">
            <DotsCat phase={4} />
            <p className="g-over-k">{words.jarFull}</p>
            <h3 id="lm-over-h">{words.points(fmtInt(ui.score, lang))}</h3>
            <p className="g-over-s">{ui.score >= ui.best && ui.score > 0 ? words.newBest : words.best(fmtInt(ui.best, lang))}</p>
            <button type="button" className="btn btn-p btn-block" onClick={restart} autoFocus>
              {words.again}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath();
  c.moveTo(x, y - s);
  c.quadraticCurveTo(x, y, x + s, y);
  c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y);
  c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const springOut = (p: number) => 1 + 1.6 * Math.pow(p - 1, 3) + 0.6 * Math.pow(p - 1, 2);
