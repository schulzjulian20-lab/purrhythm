/**
 * Geometrie des Zyklus-Rings: Tage → Winkel, Phasen-Bögen ohne Überlappung.
 * Rein rechnerisch (ohne React), damit sie sich testen lässt.
 */
import { diffDays, PMS_DAYS, type CycleInfo } from "./cycle-engine";
import type { PillDayInfo } from "./pill";

/** Ring-Radius und Strichstärke der Phasen-Bögen (SVG-Einheiten im 300er viewBox). */
export const RING_R = 126;
export const RING_STROKE = 17;
/** Winkel, um den eine runde Strich-Kappe über das Bogen-Ende hinausragt. */
export const CAP_DEG = ((RING_STROKE / 2 / RING_R) * 180) / Math.PI;
/** Sichtbarer Mindestabstand zwischen zwei Phasen-Bögen (inkl. Kappen). */
export const GAP_DEG = 4;

export type DotType = "per" | "fert" | "ovu" | "pms" | "pill" | "brk" | "none";

export function ringGeometry(info: CycleInfo) {
  const len = Math.max(info.cycleLength, 1);
  // Ohne gezeigtes Fenster: Werte, die auf keinen Tag passen
  const fertStart = info.fertileWindow ? diffDays(info.lastPeriodStart, info.fertileWindow.start) + 1 : len + 1;
  const fertEnd = info.fertileWindow ? diffDays(info.lastPeriodStart, info.fertileWindow.end) + 1 : 0;
  const ovu = info.ovulationDate ? diffDays(info.lastPeriodStart, info.ovulationDate) + 1 : 0;
  const per = Math.min(info.periodLength, len);
  const pmsStart = Math.max(len - PMS_DAYS + 1, fertEnd + 1);
  const typeOf = (d: number): DotType =>
    d <= per ? "per" : d === ovu ? "ovu" : d >= fertStart && d <= fertEnd ? "fert" : d >= pmsStart ? "pms" : "none";
  const pos = Math.min(info.cycleDay, len);
  /** Anteil des Umlaufs für den Heute-Marker (0 = oben). */
  const frac = (pos - 1) / len;
  return { len, fertStart, fertEnd, ovu, per, pmsStart, typeOf, pos, frac };
}

export type RingGeometry = ReturnType<typeof ringGeometry>;

/** Winkel (Grad, 0 = oben, im Uhrzeigersinn) eines Zyklustags. */
export const angleOf = (d: number, len: number) => ((d - 1) * 360) / len;

export type ZoneId = "per" | "fert" | "pms" | "pill" | "brk";

export interface ArcSpan {
  id: ZoneId;
  /** Zyklustage, die der Bogen abdeckt (inklusiv). */
  d1: number;
  d2: number;
  /** Mittellinien-Winkel von Anfang und Ende (ohne Kappen), a1 ≤ a2 < 360. */
  a1: number;
  a2: number;
}

/**
 * Phasen-Bögen so berechnen, dass sich nie zwei überlappen – auch nicht über die runden Kappen:
 * - Fruchtbar beginnt frühestens nach der Periode, PMS frühestens nach dem fruchtbaren Fenster.
 * - Zwischen benachbarten Bögen (auch PMS → Periode über den Ring-Anfang) bleiben
 *   mindestens `gap` Grad sichtbare Spur; fehlt Platz, werden beide Enden anteilig gekürzt.
 */
export function ringArcs(
  g: Pick<RingGeometry, "len" | "per" | "fertStart" | "fertEnd" | "pmsStart">,
  { cap = CAP_DEG, gap = GAP_DEG }: { cap?: number; gap?: number } = {},
): ArcSpan[] {
  const len = Math.max(1, g.len);
  const per = Math.max(1, Math.min(g.per, len));
  const raw: { id: ZoneId; d1: number; d2: number }[] = [{ id: "per", d1: 1, d2: per }];

  const fertArcStart = Math.max(g.fertStart, per + 1);
  const fertArcEnd = Math.min(g.fertEnd, len);
  const hasFert = fertArcStart <= fertArcEnd;
  if (hasFert) raw.push({ id: "fert", d1: fertArcStart, d2: fertArcEnd });

  const pmsArcStart = Math.max(g.pmsStart, g.fertEnd + 1, per + 1, hasFert ? fertArcEnd + 1 : 0);
  if (pmsArcStart <= len) raw.push({ id: "pms", d1: pmsArcStart, d2: len });

  return fitArcs(raw, len, cap, gap);
}

/**
 * Bögen (in Tagen) auf Winkel abbilden und an den Nahtstellen so kürzen, dass zwischen
 * benachbarten Bögen inkl. runder Kappen mindestens `gap` Grad freie Spur bleibt.
 */
function fitArcs(raw: { id: ZoneId; d1: number; d2: number }[], len: number, cap: number, gap: number): ArcSpan[] {
  const n = raw.length;
  const spans = raw.map((z) => ({ ...z, a1: angleOf(z.d1, len), a2: angleOf(z.d2, len) }));
  const need = 2 * cap + gap;
  const trimStart = new Array<number>(n).fill(0);
  const trimEnd = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const cur = spans[i];
    const next = spans[j];
    // freie Spur zwischen Ende von i und Anfang von j (letzter → erster über 360°)
    const avail = next.a1 + (j <= i ? 360 : 0) - cur.a2;
    const deficit = need - avail;
    if (deficit <= 0) continue;
    const li = cur.a2 - cur.a1;
    const lj = next.a2 - next.a1;
    // anteilig zur Bogenlänge kürzen; zwei Punkt-Bögen teilen sich den Rest hälftig
    const share = li + lj > 0 ? li / (li + lj) : 0.5;
    trimEnd[i] += deficit * share;
    trimStart[j] += deficit * (1 - share);
  }

  return spans.map((s, i) => {
    let a1 = s.a1 + trimStart[i];
    let a2 = s.a2 - trimEnd[i];
    if (a2 < a1) a1 = a2 = (a1 + a2) / 2;
    // nach innen runden, damit der Spalt nie durch Rundung schrumpft
    a1 = Math.ceil(a1 * 1000 - 1e-9) / 1000 + 0;
    a2 = Math.max(a1, Math.floor(a2 * 1000 + 1e-9) / 1000);
    return { ...s, a1, a2 };
  });
}

/** Was der Ring zum Zeichnen braucht – Zyklus- oder Blister-Modus. */
export interface RingShape {
  len: number;
  /** Position von heute (1…len). */
  pos: number;
  typeOf: (d: number) => DotType;
  arcs: ArcSpan[];
}

export function cycleRingShape(info: CycleInfo): RingShape {
  const g = ringGeometry(info);
  return { len: g.len, pos: g.pos, typeOf: g.typeOf, arcs: ringArcs(g) };
}

/**
 * Blister-Ring (Pille): aktive Tage als ein Lavendel-Bogen, Pausentage als Rosé-Bogen –
 * kein Eisprung, kein fruchtbares Fenster. Bei „28 durch“ ein einziger Bogen mit kleinem Spalt am Blister-Start.
 */
export function pillRingShape(
  pd: Pick<PillDayInfo, "packLength" | "activeDays" | "breakDays" | "packDay">,
  { cap = CAP_DEG, gap = GAP_DEG }: { cap?: number; gap?: number } = {},
): RingShape {
  const len = Math.max(1, pd.packLength);
  const active = Math.max(1, Math.min(pd.activeDays, len));
  const raw: { id: ZoneId; d1: number; d2: number }[] = [{ id: "pill", d1: 1, d2: active }];
  if (pd.breakDays > 0 && active < len) raw.push({ id: "brk", d1: active + 1, d2: len });
  return {
    len,
    pos: Math.min(Math.max(1, pd.packDay), len),
    typeOf: (d) => (d > active ? "brk" : "pill"),
    arcs: fitArcs(raw, len, cap, gap),
  };
}

/**
 * Kleinster sichtbarer Abstand (Grad) zwischen zwei benachbarten Bögen inklusive Kappen.
 * Negativ = Überlappung. Für Tests und QA.
 */
export function minArcGap(spans: ArcSpan[], cap = CAP_DEG): number {
  if (spans.length === 0) return 360;
  let min = Infinity;
  for (let i = 0; i < spans.length; i++) {
    const j = (i + 1) % spans.length;
    const gapDeg = spans[j].a1 + (j <= i ? 360 : 0) - spans[i].a2 - 2 * cap;
    min = Math.min(min, gapDeg);
  }
  return min;
}
