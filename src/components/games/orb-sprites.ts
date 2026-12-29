import { BASE_PATH } from "@/lib/base-path";
import { inDots } from "../dither";
import { MERGE_TIERS } from "@/lib/orb-merge";

/** Runder Katzen-Avatar (Stufe 7). */
export const CAT_SRC = `${BASE_PATH}/cat-art/opt/cat-3-eisprung-192.webp`;

/** Sprite-Kante relativ zum Durchmesser (Platz für den weichen Schein). */
export const SPRITE_PAD = 1.34;

const cache = new Map<string, HTMLCanvasElement>();
const TAU = Math.PI * 2;

/**
 * Vorgerenderte, pixelscharfe Kugel je Stufe (einmal pro Größe/Welt gezeichnet,
 * danach nur noch drawImage → mühelos 60 fps).
 */
export function orbSprite(tier: number, pxRadius: number, night: boolean, cat: HTMLImageElement | null): HTMLCanvasElement {
  const r = Math.max(4, Math.round(pxRadius));
  const key = `${tier}|${r}|${night ? 1 : 0}|${cat ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = Math.ceil(r * 2 * SPRITE_PAD);
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  const t = MERGE_TIERS[tier];
  c.translate(size / 2, size / 2);

  // weicher Schein
  const halo = c.createRadialGradient(0, 0, r * 0.7, 0, 0, size / 2);
  halo.addColorStop(0, hexA(t.glow, night ? 0.5 : 0.38));
  halo.addColorStop(1, hexA(t.glow, 0));
  c.fillStyle = halo;
  c.beginPath();
  c.arc(0, 0, size / 2, 0, TAU);
  c.fill();

  if (tier === 7) {
    drawCat(c, r, cat, t.color, t.glow);
  } else {
    // Körper
    const body = c.createRadialGradient(-r * 0.34, -r * 0.4, r * 0.08, 0, 0, r);
    body.addColorStop(0, mix(t.color, "#ffffff", 0.55));
    body.addColorStop(0.55, t.color);
    body.addColorStop(1, mix(t.color, t.glow, 0.7));
    c.fillStyle = body;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    // Schatten aus Rasterpunkten, unten rechts dicht
    const cell = Math.max(2, r / 11);
    c.save();
    c.clip();
    c.fillStyle = hexA(mix(t.glow, "#3a2952", 0.45), 0.5);
    for (let y = 0; y * cell < r * 2; y++) {
      for (let x = 0; x * cell < r * 2; x++) {
        const px = x * cell - r;
        const py = y * cell - r;
        if (inDots(x, y, (Math.hypot(px + r * 0.42, py + r * 0.5) / r - 0.65) * 0.85)) c.fillRect(px, py, cell, cell);
      }
    }
    c.restore();
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    // feiner Rand
    c.lineWidth = Math.max(1, r * 0.05);
    c.strokeStyle = hexA(mix(t.glow, "#3a2952", 0.25), 0.55);
    c.stroke();
    glyph(c, tier, r);
    // Glanzlicht
    c.save();
    c.globalAlpha = 0.55;
    const gl = c.createRadialGradient(-r * 0.38, -r * 0.48, 0, -r * 0.38, -r * 0.48, r * 0.42);
    gl.addColorStop(0, "rgba(255,255,255,0.95)");
    gl.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gl;
    c.beginPath();
    c.ellipse(-r * 0.38, -r * 0.48, r * 0.42, r * 0.3, -0.6, 0, TAU);
    c.fill();
    c.restore();
  }
  cache.set(key, cv);
  return cv;
}

function drawCat(c: CanvasRenderingContext2D, r: number, img: HTMLImageElement | null, color: string, glow: string) {
  // leuchtender Ring
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  const ring = c.createLinearGradient(-r, -r, r, r);
  ring.addColorStop(0, "#fff3c9");
  ring.addColorStop(0.5, glow);
  ring.addColorStop(1, "#f7b5ce");
  c.fillStyle = ring;
  c.fill();
  c.save();
  c.beginPath();
  c.arc(0, 0, r * 0.9, 0, TAU);
  c.clip();
  c.fillStyle = "#2a1f42";
  c.fillRect(-r, -r, r * 2, r * 2);
  if (img) {
    // Avatar etwas heranzoomen, damit das Gesicht den Kreis füllt
    const s = r * 2 * 1.22;
    c.drawImage(img, -s / 2, -s / 2 + r * 0.06, s, s);
  } else {
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, r * 0.9, 0, TAU);
    c.fill();
  }
  c.restore();
  // kleine Funkel-Sterne am Ring
  c.fillStyle = "#ffffff";
  for (const [a, s] of [
    [-0.9, 0.16],
    [0.35, 0.11],
    [2.4, 0.13],
  ] as const) {
    star4(c, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * s);
  }
}

function glyph(c: CanvasRenderingContext2D, tier: number, r: number) {
  const ink = "#ffffff";
  c.save();
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.lineCap = "round";
  c.lineJoin = "round";
  switch (tier) {
    case 0: {
      // Sternchen
      c.globalAlpha = 0.95;
      star4(c, 0, r * 0.02, r * 0.62);
      break;
    }
    case 1: {
      // Blüte
      c.globalAlpha = 0.92;
      for (let i = 0; i < 5; i++) {
        c.save();
        c.rotate((i / 5) * TAU);
        c.beginPath();
        c.ellipse(0, -r * 0.33, r * 0.2, r * 0.3, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      c.globalAlpha = 1;
      c.fillStyle = "#ffd27a";
      c.beginPath();
      c.arc(0, 0, r * 0.17, 0, TAU);
      c.fill();
      break;
    }
    case 2: {
      // Wölkchen
      c.globalAlpha = 0.95;
      c.beginPath();
      c.arc(-r * 0.26, r * 0.08, r * 0.24, 0, TAU);
      c.arc(r * 0.02, -r * 0.1, r * 0.32, 0, TAU);
      c.arc(r * 0.3, r * 0.1, r * 0.22, 0, TAU);
      c.fill();
      c.beginPath();
      roundedRect(c, -r * 0.5, r * 0.06, r * 1.0, r * 0.26, r * 0.13);
      c.fill();
      face(c, r * 0.02, r * 0.08, r, "#3a7f7c");
      break;
    }
    case 3: {
      // Herz
      c.globalAlpha = 0.95;
      heart(c, 0, r * 0.04, r * 0.56);
      break;
    }
    case 4: {
      // Halbmond (ausgeschnitten über eine Hilfsfläche)
      const s = Math.ceil(r * 2);
      const tmp = document.createElement("canvas");
      tmp.width = tmp.height = s;
      const t = tmp.getContext("2d")!;
      t.fillStyle = ink;
      t.beginPath();
      t.arc(s / 2, s / 2, r * 0.5, 0, TAU);
      t.fill();
      t.globalCompositeOperation = "destination-out";
      t.beginPath();
      t.arc(s / 2 + r * 0.24, s / 2 - r * 0.16, r * 0.42, 0, TAU);
      t.fill();
      c.globalAlpha = 0.95;
      c.drawImage(tmp, -s / 2 - r * 0.06, -s / 2);
      star4(c, r * 0.3, r * 0.22, r * 0.12);
      break;
    }
    case 5: {
      // Traumkugel: kleines Sternbild
      c.globalAlpha = 0.9;
      const pts: Array<[number, number, number]> = [
        [-0.34, -0.22, 0.2],
        [0.12, -0.38, 0.13],
        [0.36, 0.06, 0.17],
        [-0.06, 0.3, 0.12],
      ];
      c.lineWidth = r * 0.035;
      c.globalAlpha = 0.45;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x * r, y * r) : c.moveTo(x * r, y * r)));
      c.stroke();
      c.globalAlpha = 0.95;
      for (const [x, y, s] of pts) star4(c, x * r, y * r, s * r);
      break;
    }
    case 6: {
      // Kissen mit schläfrigem Gesicht
      c.globalAlpha = 0.96;
      const w = r * 0.62;
      const h = r * 0.46;
      c.beginPath();
      c.moveTo(-w, -h);
      c.quadraticCurveTo(0, -h * 0.7, w, -h);
      c.quadraticCurveTo(w * 0.8, 0, w, h);
      c.quadraticCurveTo(0, h * 0.7, -w, h);
      c.quadraticCurveTo(-w * 0.8, 0, -w, -h);
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = "#8a5fb3";
      c.lineWidth = r * 0.045;
      c.beginPath();
      c.arc(-r * 0.2, -r * 0.02, r * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
      c.moveTo(r * 0.29, -r * 0.0);
      c.arc(r * 0.2, -r * 0.02, r * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
      c.fillStyle = "#ff9db6";
      c.globalAlpha = 0.6;
      c.beginPath();
      c.ellipse(-r * 0.34, r * 0.14, r * 0.08, r * 0.05, 0, 0, TAU);
      c.ellipse(r * 0.34, r * 0.14, r * 0.08, r * 0.05, 0, 0, TAU);
      c.fill();
      break;
    }
  }
  c.restore();
}

function face(c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) {
  c.save();
  c.globalAlpha = 1;
  c.fillStyle = ink;
  c.beginPath();
  c.arc(x - r * 0.12, y, r * 0.045, 0, TAU);
  c.arc(x + r * 0.12, y, r * 0.045, 0, TAU);
  c.fill();
  c.restore();
}

function star4(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath();
  c.moveTo(x, y - s);
  c.quadraticCurveTo(x + s * 0.12, y - s * 0.12, x + s, y);
  c.quadraticCurveTo(x + s * 0.12, y + s * 0.12, x, y + s);
  c.quadraticCurveTo(x - s * 0.12, y + s * 0.12, x - s, y);
  c.quadraticCurveTo(x - s * 0.12, y - s * 0.12, x, y - s);
  c.fill();
}

function heart(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath();
  c.moveTo(x, y + s * 0.78);
  c.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.7, y - s * 0.95, x, y - s * 0.38);
  c.bezierCurveTo(x + s * 0.7, y - s * 0.95, x + s * 1.25, y + s * 0.05, x, y + s * 0.78);
  c.fill();
}

function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function hexA(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function mix(a: string, b: string, t: number) {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const m = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return `#${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
