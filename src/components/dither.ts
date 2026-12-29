/**
 * Punktraster für Diagramme: 4×4-Bayer-Raster, dicht am Fuß und lichter zur Wertkante, die eine feste Linie trägt.
 * Angelehnt an `dither-paint.ts` aus dem Dither Kit (MIT, siehe NOTICE).
 *
 * Gezeichnet wird nur eine Maske. Farbe, Größe und Wert bestimmt weiter das Element selbst.
 */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16));

/** Trägt die Zelle bei dieser Dichte (0 bis 1) einen Punkt? */
export const inDots = (x: number, y: number, density: number) => density > BAYER[y & 3][x & 3];

/** CSS-Pixel je Rasterpunkt. */
const CELL = 2;
/** Deckkraft der Zwischenpunkte: kein Loch, damit auch helle Töne auf hellen Karten lesbar bleiben. */
const OFF = 0.42;

/** Deckkraft eines Rasterpunkts; `density` läuft von 0 (Wertkante) bis 1 (Fuß). */
export function ditherAlpha(x: number, y: number, density: number): number {
  const k = 0.55 + density * 0.45;
  return density > BAYER[y & 3][x & 3] ? k : k * OFF;
}

type Edge = "top" | "right";
const cache = new Map<string, string>();

function maskFor(w: number, h: number, edge: Edge, floor: number): string | null {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const key = `${w}x${h}@${dpr}${edge}${floor}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext("2d");
  if (!c) return null;
  const cols = Math.ceil(w / CELL);
  const rows = Math.ceil(h / CELL);
  const at = (n: number) => Math.round(n * CELL * dpr);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const fromEdge = edge === "top" ? y : cols - 1 - x;
      const depth = Math.max(1, (edge === "top" ? rows : cols) - 1);
      c.globalAlpha = fromEdge === 0 ? 1 : ditherAlpha(x, y, floor + (1 - floor) * (fromEdge / depth));
      c.fillRect(at(x), at(y), at(x + 1) - at(x), at(y + 1) - at(y));
    }
  }
  const url = `url(${canvas.toDataURL()})`;
  if (cache.size > 200) cache.clear();
  cache.set(key, url);
  return url;
}

/** Ref-Funktion: legt das Raster über ein Element und zeichnet es bei neuer Größe nach. Ohne Canvas bleibt die Fläche glatt. */
const dither = (edge: Edge, floor: number) => (el: HTMLElement | null) => {
  if (!el) return;
  const paint = () => {
    const mask = el.offsetWidth && el.offsetHeight ? maskFor(el.offsetWidth, el.offsetHeight, edge, floor) : null;
    for (const p of ["-webkit-mask", "mask"]) {
      if (mask) el.style.setProperty(p, `${mask} 0 0 / 100% 100% no-repeat`);
      else el.style.removeProperty(p);
    }
  };
  paint();
  const ro = new ResizeObserver(paint);
  ro.observe(el);
  return () => ro.disconnect();
};

/** Säule, deren Oberkante den Wert zeigt. */
export const ditherUp = dither("top", 0.35);
/** Teil einer gestapelten Säule: insgesamt dichter. */
export const ditherStack = dither("top", 0.5);
/** Teil eines waagerechten Balkens. */
export const ditherRight = dither("right", 0.45);

/** Rasterpunkte des Halbkreises in `level-arcs` (Mitte 60/62, Radius 48, Breite 10): links licht, rechts dicht. */
export function arcDots(cell = 1.5): string {
  let d = "";
  for (let y = 0; y * cell < 70; y++) {
    for (let x = 0; x * cell < 120; x++) {
      const dx = (x + 0.5) * cell - 60;
      const dy = 62 - (y + 0.5) * cell;
      if (Math.abs(Math.hypot(dx, dy) - 48) > 6 || dy < -7) continue;
      const share = 1 - Math.atan2(Math.max(0, dy), dx) / Math.PI;
      if (0.3 + 0.7 * share > BAYER[y & 3][x & 3]) d += `M${+(x * cell).toFixed(2)} ${+(y * cell).toFixed(2)}h${cell}v${cell}h-${cell}z`;
    }
  }
  return d;
}

const ringCache = new Map<string, string>();

/**
 * Raster für einen Bogen im Zyklusring (300er-Feld, 0° oben). Was eingetragen ist (bis `solidTo`), bleibt voll;
 * Geschätztes ist in der Mitte dicht und löst sich zu den Rändern auf, weil dort die Unsicherheit am größten ist.
 */
export function ringDots(a1: number, a2: number, radius: number, solidTo = -Infinity, cell = 2.5): string {
  const key = [a1, a2, radius, solidTo].map((n) => n.toFixed(1)).join();
  const hit = ringCache.get(key);
  if (hit) return hit;
  const cap = 11;
  const from = a1 - cap / 2;
  const span = a2 - a1 + cap;
  let d = "";
  for (let y = 0; y * cell < 300; y++) {
    for (let x = 0; x * cell < 300; x++) {
      const dx = (x + 0.5) * cell - 150;
      const dy = (y + 0.5) * cell - 150;
      if (Math.abs(Math.hypot(dx, dy) - radius) > 10) continue;
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      while (deg < from) deg += 360;
      if (deg > from + span) continue;
      const density = deg <= solidTo ? 1 : Math.sin(((deg - from) / span) * Math.PI) ** 0.8;
      if (density > BAYER[y & 3][x & 3]) d += `M${+(x * cell).toFixed(1)} ${+(y * cell).toFixed(1)}h${cell}v${cell}h-${cell}z`;
    }
  }
  if (ringCache.size > 60) ringCache.clear();
  ringCache.set(key, d);
  return d;
}

/** Bild als Punktraster. Zwei Masken, weil nachts die hellen und tags die dunklen Stellen gezeichnet werden; die Wahl trifft das CSS. */
export const ditherImage = (src: string) => (el: HTMLElement | null) => {
  if (!el) return;
  let gone = false;
  const img = new Image();
  img.onload = () => {
    if (gone) return;
    const n = 48;
    const small = document.createElement("canvas");
    small.width = small.height = n;
    const s = small.getContext("2d", { willReadFrequently: true });
    if (!s) return;
    const k = Math.min(n / img.naturalWidth, n / img.naturalHeight);
    s.drawImage(img, (n - img.naturalWidth * k) / 2, n - img.naturalHeight * k, img.naturalWidth * k, img.naturalHeight * k);
    const px = s.getImageData(0, 0, n, n).data;
    for (const [name, night] of [["--dots-night", true], ["--dots-day", false]] as const) {
      const out = document.createElement("canvas");
      const z = 6;
      out.width = out.height = n * z;
      const c = out.getContext("2d");
      if (!c) return;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4;
          if (px[i + 3] < 110) continue;
          const lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
          const density = night ? (lum - 0.42) * 1.9 : 0.12 + (1 - lum) * 1.3;
          if (density > BAYER[y & 3][x & 3]) c.fillRect(x * z, y * z, z, z);
        }
      }
      el.style.setProperty(name, `url(${out.toDataURL()})`);
    }
    el.dataset.ready = "";
  };
  img.src = src;
  return () => {
    gone = true;
  };
};

/** CSS-Pixel je Zelle der Punktwelle. */
const WASH_CELL = 8;
let washRun = 0;

/**
 * Tag/Nacht: Die neue Farbe breitet sich vom Schalter oben rechts als Punktwelle aus, dann wechselt die Welt (`commit`)
 * und die Punkte lösen sich in derselben Richtung wieder auf.
 */
export function ditherWash(canvas: HTMLCanvasElement, color: string, commit: () => void) {
  const c = canvas.getContext("2d");
  if (!c) return commit();
  const run = ++washRun;
  const w = (canvas.width = Math.ceil(window.innerWidth / WASH_CELL));
  const h = (canvas.height = Math.ceil(window.innerHeight / WASH_CELL));
  const far = Math.hypot(w, h);
  const soft = 0.45;
  // Eigene Uhr mit gedeckelten Schritten: ein Hänger beim Umfärben überspringt so keine Punkte
  let last = performance.now();
  let ms = 0;
  const before = document.documentElement.dataset.theme;
  let done = false;
  let left = 0;
  const frame = (now: number) => {
    // Ein zweiter Tipp übernimmt die Fläche; der erste Wechsel gilt trotzdem
    if (run !== washRun) return void (done || commit());
    ms += Math.min(40, Math.max(0, now - last));
    last = now;
    const t = ms / 460;
    if (t >= 1 && !done) {
      done = true;
      commit();
    }
    // Erst auflösen, wenn die neue Welt wirklich steht (spätestens nach einer guten halben Sekunde)
    if (done && !left && (document.documentElement.dataset.theme !== before || t > 2.3)) left = t;
    const leave = left > 0;
    const p = (leave ? t - left : Math.min(1, t)) * (1 + soft);
    c.clearRect(0, 0, w, h);
    if (leave && p > 1 + soft) return;
    c.fillStyle = color;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const reached = (p - Math.hypot(x - w * 0.88, y - h * 0.06) / far) / soft > BAYER[y & 3][x & 3];
        if (reached !== leave) c.fillRect(x, y, 1, 1);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
