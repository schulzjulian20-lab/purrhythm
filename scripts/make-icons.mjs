// Erzeugt die PWA-Icons (Zyklus-Ring auf Nacht-Violett). Aufruf: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const svg = (size, pad) => {
  const c = size / 2;
  const r = (size / 2 - pad) * 0.78;
  const w = size * 0.05;
  const dot = (deg, rad, col, rr) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `<circle cx="${c + rad * Math.cos(a)}" cy="${c + rad * Math.sin(a)}" r="${rr}" fill="${col}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#2A2040"/><stop offset="1" stop-color="#15101F"/></radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#bg)"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#C5B2FF" stroke-opacity="0.35" stroke-width="${w}"/>
  <path d="M ${c + r * Math.cos(-Math.PI / 2)} ${c + r * Math.sin(-Math.PI / 2)} A ${r} ${r} 0 0 1 ${c + r * Math.cos(0.18 * Math.PI)} ${c + r * Math.sin(0.18 * Math.PI)}" fill="none" stroke="#F28BA8" stroke-width="${w}" stroke-linecap="round"/>
  ${dot(0, r, "#F28BA8", w * 0.95)}
  ${dot(215, r, "#6ED3CF", w * 0.8)}
  <circle cx="${c}" cy="${c}" r="${r * 0.46}" fill="#C5B2FF"/>
  <circle cx="${c + r * 0.14}" cy="${c - r * 0.06}" r="${r * 0.4}" fill="#15101F"/>
</svg>`;
};

await mkdir("public/icons", { recursive: true });
const jobs = [
  ["apple-touch-icon.png", 180, 0],
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["icon-maskable-512.png", 512, 70],
];
for (const [name, size, pad] of jobs) {
  await sharp(Buffer.from(svg(size, pad))).png().toFile(`public/icons/${name}`);
  console.log("✓", name);
}
