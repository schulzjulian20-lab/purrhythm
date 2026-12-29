import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cycleDayStatus, textTone } from "../components/status";
import { WORLD_BOOT_SCRIPT } from "../components/world-boot";
import { ACCENT_BG, ACCENTS, type Accent } from "./accent";
import { addDays } from "./cycle-engine";

const css = readFileSync("src/app/globals.css", "utf8");
type World = "day" | "night";

/** Alle Tokens eines Regelblocks, der mit genau diesem Selektor beginnt. */
function block(selector: string): Record<string, string> {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return Object.fromEntries([...css.slice(at, css.indexOf("\n}", at)).matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2]]));
}
const BASE = { night: block(':root[data-theme="dark"]'), day: { ...block(':root[data-theme="dark"]'), ...block(':root[data-theme="light"]') } };
const own = (accent: Accent, world: World) =>
  block(world === "day" ? `:root:is([data-theme="day"], [data-theme="light"])[data-accent="${accent}"]` : `:root:not([data-theme="day"], [data-theme="light"])[data-accent="${accent}"]`);
const tokens = (accent: Accent, world: World): Record<string, string> => (accent === "lavender" ? BASE[world] : { ...BASE[world], ...own(accent, world) });

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** `a` mit Anteil `share` über `b`. */
const mix = (a: string, b: string, share: number) => `#${rgb(a).map((v, i) => Math.round(v * share + rgb(b)[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
/** Farbabstand in OKLab. */
const lab = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
};
const distance = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

describe.each(ACCENTS.flatMap((a) => (["day", "night"] as const).map((w) => [a, w] as const)))("Farbwelt %s, %s", (accent, world) => {
  const c = tokens(accent, world);
  const surfaces = [c["--bg"], c["--bg2"], c["--surface-solid"], c["--sheet"]];

  it("Text erreicht WCAG AA (4,5) auf Seite, Karten und Fenstern", () => {
    for (const s of surfaces) for (const t of ["--ink", "--muted", "--accent-strong", "--lav-t", "--per-t", "--fert-t"]) expect(contrast(c[t], s), `${t} auf ${s}`).toBeGreaterThanOrEqual(4.5);
  });

  it("Beschriftung auf Knöpfen, Plus und gewähltem Reiter erreicht 4,5", () => {
    expect(contrast(c["--on-accent"], c["--accent"])).toBeGreaterThanOrEqual(4.5);
    if (world === "day") expect(contrast(c["--on-accent"], c["--lav"])).toBeGreaterThanOrEqual(4.5);
    // aktiver Reiter: Farbe auf seinem getönten Feld
    expect(contrast(c["--accent-strong"], mix(c["--accent"], c["--surface-solid"], 0.2))).toBeGreaterThanOrEqual(4.5);
  });

  it("Knöpfe, Schalter und Fokusrahmen heben sich vom Grund ab (3)", () => {
    for (const s of surfaces) for (const t of ["--accent", "--accent-strong"]) expect(contrast(c[t], s)).toBeGreaterThanOrEqual(3);
  });

  it("Periode, fruchtbar und Akzent bleiben auseinanderzuhalten", () => {
    expect(distance(c["--per"], c["--fert"])).toBeGreaterThan(0.2);
    expect(distance(c["--accent"], c["--per"])).toBeGreaterThan(0.08);
    // Salbei liegt dem Türkis des fruchtbaren Fensters am nächsten und braucht am meisten Abstand
    expect(distance(c["--accent"], c["--fert"])).toBeGreaterThanOrEqual(accent === "sage" ? 0.1 : 0.09);
  });

  it("im Verlauf bleibt der Grundton der Farbwelt von Rosé und Salbei unterscheidbar", () => {
    expect(distance(c["--lav"], c["--rose"])).toBeGreaterThan(0.12);
    expect(distance(c["--lav"], c["--sage"])).toBeGreaterThanOrEqual(0.1);
  });

  it("die Seitenfarbe beim Start ist dieselbe wie im Stylesheet", () => {
    expect(c["--bg"].toLowerCase()).toBe(ACCENT_BG[accent][world].toLowerCase());
  });
});

it("die Bedeutungsfarben kommen nur aus Tag und Nacht, nie aus der Farbwelt", () => {
  for (const a of ACCENTS.filter((x) => x !== "lavender")) for (const w of ["day", "night"] as const) for (const t of ["--per", "--per-t", "--fert", "--fert-t", "--rose", "--sage", "--honey", "--red"]) expect(own(a, w)).not.toHaveProperty([t]);
});

it("im Ring heben sich aktive Pillen in jeder Farbwelt von der Pause ab", () => {
  const stop = (selector: string) => css.slice(css.indexOf(`${selector} {`)).match(/stop-color:\s*(#[0-9a-f]{6})/)![1];
  const pause = stop(".gs-brk-b");
  const roseNight = stop(':root:not([data-theme="day"], [data-theme="light"])[data-accent="rose"] :is(.gs-pill-b, .gs-pms-a)');
  for (const a of ACCENTS) for (const w of ["day", "night"] as const) expect(distance(a === "rose" && w === "night" ? roseNight : tokens(a, w)["--accent"], pause), `${a}, ${w}`).toBeGreaterThan(0.08);
});

it("Rosé bei Nacht: Pillenbogen und Pillen-Marker nehmen Malve statt Rosé", () => {
  const night = ':root:not([data-theme="day"], [data-theme="light"])[data-accent="rose"]';
  const rule = (selector: string) => {
    const at = css.indexOf(`${night} ${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return css.slice(at, css.indexOf("}", at));
  };
  const hexIn = (s: string) => s.match(/#[0-9a-f]{6}/)![0];
  // Der helle Anfang des Bogens gehört zum selben Ton wie sein Ende
  expect(hexIn(rule(".gs-pill-a"))).toBe(hexIn(rule(":is(.gs-pill-b, .gs-pms-a)")));
  const taken = hexIn(rule(".pm-taken"));
  expect(hexIn(rule(".pm-late"))).toBe(taken);
  expect(distance(taken, BASE.night["--per"])).toBeGreaterThan(0.12);
});

it("Phasennamen nehmen die Texttöne, nicht die Flächenfarben", () => {
  const g = { per: 5, ovu: 14, fertStart: 10, fertEnd: 15, pmsStart: 24 };
  const colors = Array.from({ length: 28 }, (_, i) => cycleDayStatus(g, i + 1, addDays("2026-12-01", i), "2026-12-01").color);
  expect(new Set(colors)).toEqual(new Set(["var(--per-t)", "var(--fert-t)", "var(--accent-strong)"]));
  expect(["var(--per)", "var(--fert)", "var(--accent)"].map(textTone)).toEqual(["var(--per-t)", "var(--fert-t)", "var(--accent)"]);
});

it("jede Farbwelt setzt dieselben Tokens", () => {
  for (const w of ["day", "night"] as const) {
    const [first, ...rest] = ACCENTS.filter((a) => a !== "lavender").map((a) => Object.keys(own(a, w)));
    for (const r of rest) expect(r).toEqual(first);
  }
});

describe("Start ohne Aufblitzen", () => {
  function boot(stored: string | null) {
    const attrs: Record<string, string> = {};
    const root = { style: {} as Record<string, string>, setAttribute: (k: string, v: string) => (attrs[k] = v) };
    new Function("localStorage", "document", WORLD_BOOT_SCRIPT)({ getItem: () => stored }, { documentElement: root });
    return { ...attrs, bg: root.style.backgroundColor } as Record<string, string | undefined>;
  }

  it("liest die gemerkte Farbwelt; alte oder kaputte Stände ergeben Lavendel", () => {
    expect(boot('{"m":"light","a":"sage"}')).toEqual({ "data-theme": "day", "data-accent": "sage", bg: ACCENT_BG.sage.day });
    expect(boot('{"m":"dark","d":"07:00","n":"20:00"}')).toEqual({ "data-theme": "night", "data-accent": "lavender", bg: ACCENT_BG.lavender.night });
    for (const a of ["neon", "constructor", "__proto__"]) expect(boot(JSON.stringify({ m: "dark", a }))["data-accent"]).toBe("lavender");
    expect(boot("kaputt")).toEqual({ bg: undefined });
    expect(boot(null)["data-accent"]).toBe("lavender");
  });
});
