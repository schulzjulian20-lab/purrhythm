// Erzeugt src/app/dither-tiles.css: die Rasterkacheln (4×4-Bayer) als winzige PNG-Masken.
// Aufruf nach Änderungen: node scripts/make-dither.mjs
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** Bildpunkte je Rasterzelle: durch 2 und 3 teilbar, damit Zellen auf 2x- und 3x-Displays scharf bleiben. */
const ZOOM = 6;

/** 1-Bit-PNG; gesetzte Zellen deckend, der Rest durchsichtig. `density(x, y)` läuft von 0 bis 1. */
function png(cols, rows, density) {
  const w = cols * ZOOM;
  const stride = Math.ceil(w / 8);
  const raw = Buffer.alloc((stride + 1) * rows * ZOOM);
  for (let y = 0; y < rows * ZOOM; y++) {
    for (let x = 0; x < w; x++) {
      const cx = Math.floor(x / ZOOM);
      const cy = Math.floor(y / ZOOM);
      if (density(cx, cy) > (BAYER[cy & 3][cx & 3] + 0.5) / 16) raw[y * (stride + 1) + 1 + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(rows * ZOOM, 4);
  head.set([1, 3, 0, 0, 0], 8);
  const file = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("PLTE", Buffer.alloc(6)),
    chunk("tRNS", Buffer.from([0, 255])),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return `url("data:image/png;base64,${file.toString("base64")}")`;
}

const smooth = (t) => t * t * (3 - 2 * t);
const vars = {};
// gleichmäßige Dichte in Achteln: Übergänge und Texturen
for (let i = 1; i < 8; i++) vars[`--dots-${i}`] = png(4, 4, () => i / 8);
// Verläufe über 32 Zellen, quer wiederholbar
vars["--dots-up"] = png(4, 32, (_, y) => smooth(y / 31));
// lange Spur für Regler: links licht, rechts dicht
vars["--dots-track"] = png(128, 4, (x) => 0.2 + 0.85 * (x / 127));
// runder Schein hinter der Katze, 48 × 48 Zellen
vars["--dots-halo"] = png(48, 48, (x, y) => smooth(Math.max(0, 1 - Math.hypot(x - 23.5, y - 23.5) / 24)));
// Muster der Spielsteine, 12 × 12 Zellen
vars["--tex-up"] = png(12, 12, (_, y) => y / 11);
vars["--tex-down"] = png(12, 12, (_, y) => 1 - y / 11);
vars["--tex-side"] = png(12, 12, (x) => x / 11);
vars["--tex-ring"] = png(12, 12, (x, y) => Math.hypot(x - 5.5, y - 5.5) / 7 - 0.15);

const css = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");
writeFileSync(new URL("../src/app/dither-tiles.css", import.meta.url), `/* Erzeugt von scripts/make-dither.mjs, nicht von Hand ändern. */\n:root {\n${css}\n}\n`);
