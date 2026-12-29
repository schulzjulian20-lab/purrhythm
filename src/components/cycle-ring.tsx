"use client";

import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import { addDays, type CycleInfo } from "@/lib/cycle-engine";
import { angleOf, RING_R, type RingShape } from "@/lib/ring-arcs";
import { ringDots } from "./dither";
import { STAR_PATH } from "./icons";
import { useI18n } from "@/lib/i18n/react";

export { cycleRingShape, pillRingShape, ringGeometry, type DotType, type RingGeometry, type RingShape } from "@/lib/ring-arcs";

const C = 150;
const R = RING_R;
/** Diese Bögen sind (teils) geschätzt und tragen das Punktraster; die Pillenpackung ist ein fester Plan. */
const GRAINY = new Set<string>(["per", "fert", "pms"]);

/** Kalendertag zu einem Zyklustag des laufenden Zyklus. */
export const dateOfCycleDay = (info: CycleInfo, d: number) => addDays(info.lastPeriodStart, d - 1);

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const pt = (deg: number, r = R) => [C + r * Math.cos(rad(deg)), C + r * Math.sin(rad(deg))].map((v) => +v.toFixed(2)) as [number, number];

/**
 * Ring (Zyklus oder 28-Tage-Blister): weich leuchtende Phasen-Bögen (Activity-Ring-Glow), Tagespunkte,
 * leuchtender Auswahl-Marker. Finger-Scrubbing (Pointer) und Tippen auf einzelne Tage;
 * Tippen in die Mitte springt zurück zu heute.
 */
export function CycleRing({
  shape,
  sel,
  onSelect,
  onCenterTap,
  ariaText,
}: {
  /** Zyklus-Ring (`cycleRingShape`) oder Blister-Ring (`pillRingShape`). */
  shape: RingShape;
  /** Gewählter Zyklus- bzw. Blister-Tag (1…len). */
  sel: number;
  onSelect: (day: number) => void;
  onCenterTap: () => void;
  ariaText: string;
}) {
  const g = shape;
  const { t: dict } = useI18n();
  const uid = useId().replace(/:/g, "");
  const boxRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<SVGGElement>(null);
  const angleRef = useRef(angleOf(sel, g.len));
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; band: boolean; last: number } | null>(null);

  /** Marker auf einen Winkel drehen – immer den kurzen Weg (kein Rückwärts-Wirbeln über 0°). */
  const setAngle = (deg: number, glide: boolean) => {
    const prev = angleRef.current;
    let next = deg;
    while (next - prev > 180) next -= 360;
    while (next - prev < -180) next += 360;
    angleRef.current = next;
    const el = markRef.current;
    if (!el) return;
    el.style.transition = glide ? "transform 0.55s cubic-bezier(0.34, 1.3, 0.64, 1)" : "none";
    el.style.transform = `rotate(${next}deg)`;
  };

  // Externe Änderungen (Tastatur, „Heute“-Chip, Daten) gleiten sanft nach.
  useEffect(() => {
    if (drag.current?.moved) return;
    setAngle(angleOf(sel, g.len), true);
  }, [sel, g.len]);

  const local = (e: { clientX: number; clientY: number }) => {
    const box = boxRef.current!.getBoundingClientRect();
    const s = 300 / box.width;
    const x = (e.clientX - box.left) * s - C;
    const y = (e.clientY - box.top) * s - C;
    let deg = (Math.atan2(x, -y) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    return { r: Math.hypot(x, y), deg };
  };
  const dayAt = (deg: number) => (Math.round((deg / 360) * g.len) % g.len) + 1;

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const { r, deg } = local(e);
    const band = r > R * 0.66 && r < R * 1.24;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, band, last: sel };
    if (band) {
      e.currentTarget.setPointerCapture(e.pointerId);
      boxRef.current?.classList.add("scrub");
      const d = dayAt(deg);
      setAngle(deg, false);
      if (d !== sel) {
        drag.current.last = d;
        onSelect(d);
      }
    }
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const dr = drag.current;
    if (!dr || dr.id !== e.pointerId || !dr.band) return;
    if (!dr.moved && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 6) {
      dr.moved = true;
    }
    const { deg } = local(e);
    setAngle(deg, false);
    const d = dayAt(deg);
    if (d !== dr.last) {
      dr.last = d;
      navigator.vibrate?.(3);
      onSelect(d);
    }
  };

  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const dr = drag.current;
    if (!dr || dr.id !== e.pointerId) return;
    drag.current = null;
    boxRef.current?.classList.remove("scrub");
    if (!dr.band && !dr.moved) {
      onCenterTap();
      return;
    }
    // Weich auf den nächsten Tag einrasten
    setAngle(angleOf(dr.last, g.len), true);
  };

  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (step) {
      e.preventDefault();
      onSelect(((sel - 1 + step + g.len) % g.len) + 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      onCenterTap();
    }
  };

  /** Bogen zwischen zwei Winkeln; ein Punkt-Bogen (a1 = a2) wird als runde Kappe gezeichnet. */
  const arc = (a1: number, a2: number) => {
    const [x1, y1] = pt(a1);
    if (a2 - a1 < 0.01) return `M${x1} ${y1}L${x1} ${y1}`;
    const [x2, y2] = pt(a2);
    const large = a2 - a1 > 180 ? 1 : 0;
    return `M${x1} ${y1}A${R} ${R} 0 ${large} 1 ${x2} ${y2}`;
  };

  // Phasen-Bögen: nie überlappend, mit kleinem Spalt auch bei 20- oder 35-Tage-Zyklen
  const zones = g.arcs.map((z) => ({ ...z, cls: `z-${z.id}` }));

  const dots = [];
  for (let d = 1; d <= g.len; d++) {
    const [x, y] = pt(angleOf(d, g.len));
    const t = g.typeOf(d);
    const style = { "--i": d } as CSSProperties;
    if (t === "ovu") {
      dots.push(
        <g key={d} className="r-ovu" style={style}>
          <circle cx={x} cy={y} r="8" />
          <path transform={`translate(${x - 4.5} ${y - 4.5}) scale(.75)`} d={STAR_PATH} />
        </g>,
      );
    } else {
      dots.push(<circle key={d} className={`r-d t-${t}${d > g.pos ? " fut" : ""}`} style={style} cx={x} cy={y} r={t === "none" ? 2.1 : 2.6} />);
    }
  }
  const [tx, ty] = pt(angleOf(g.pos, g.len));
  const away = sel !== g.pos;

  return (
    <div
      ref={boxRef}
      className="ring-hit"
      role="slider"
      tabIndex={0}
      aria-label={g.typeOf(1) === "pill" ? dict.ring.pickPill : dict.ring.pickCycle}
      aria-valuemin={1}
      aria-valuemax={g.len}
      aria-valuenow={sel}
      aria-valuetext={ariaText}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
    >
      <svg className="cring" viewBox="0 0 300 300" aria-hidden="true">
        <defs>
          <filter id={`glow-${uid}`} filterUnits="userSpaceOnUse" x="-40" y="-40" width="380" height="380">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          {zones.map((z) => {
            const [x1, y1] = pt(z.a1);
            const [x2, y2] = pt(z.a2 - z.a1 < 0.01 ? z.a2 + 1 : z.a2);
            return (
              <linearGradient key={z.id} id={`g-${z.id}-${uid}`} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
                <stop offset="0" className={`gs-${z.id}-a`} />
                <stop offset="1" className={`gs-${z.id}-b`} />
              </linearGradient>
            );
          })}
          {zones.map(
            (z) =>
              GRAINY.has(z.id) && (
                <mask key={z.id} id={`m-${z.id}-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="300">
                  <rect width="300" height="300" fill="#6a6a6a" />
                  <path d={ringDots(z.a1, z.a2, R, z.id === "per" ? angleOf(g.pos, g.len) : undefined)} fill="#fff" />
                </mask>
              ),
          )}
        </defs>
        <circle className="r-track" cx={C} cy={C} r={R} />
        <g className="r-glow" filter={`url(#glow-${uid})`}>
          {zones.map((z) => (
            <path key={z.id} className={`r-zone ${z.cls}`} data-a1={z.a1} data-a2={z.a2} d={arc(z.a1, z.a2)} stroke={`url(#g-${z.id}-${uid})`} />
          ))}
        </g>
        {zones.map((z) => (
          <g key={z.id} mask={GRAINY.has(z.id) ? `url(#m-${z.id}-${uid})` : undefined}>
            <path className={`r-zone r-zone-main ${z.cls}`} d={arc(z.a1, z.a2)} stroke={`url(#g-${z.id}-${uid})`} />
          </g>
        ))}
        {dots}
        <g className={`r-todaytick${away ? " on" : ""}`}>
          <circle cx={tx} cy={ty} r="7.5" />
        </g>
        <g className="r-sel" ref={markRef}>
          <circle className="halo" cx={C} cy={C - R} r="21" />
          <circle className="knob" cx={C} cy={C - R} r="12" />
          <circle className="core" cx={C} cy={C - R} r="3.6" />
        </g>
      </svg>
    </div>
  );
}
