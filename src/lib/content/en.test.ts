import { describe, expect, it } from "vitest";
import { DE } from "./de";
import { EN } from "./en";

/** Form eines Inhalts: Schlüssel, Listenlängen, Quellen-IDs und Kennungen, ohne die Texte. */
function shape(value: unknown, path: string, out: string[]) {
  if (Array.isArray(value)) {
    out.push(`${path}#${value.length}`);
    // Suchwörter dürfen je Sprache verschieden viele sein
    if (!path.endsWith(".tags")) value.forEach((v, i) => shape(v, `${path}[${i}]`, out));
  } else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.text === "string") out.push(`${path}:${o.app ? "app" : (o.src as string[]).join(",")}`);
    else for (const [k, v] of Object.entries(o)) shape(v, `${path}.${k}`, out);
  } else if (/\.(id|category)$/.test(path)) out.push(`${path}=${String(value)}`);
}

const outline = (v: unknown) => {
  const out: string[] = [];
  shape(v, "M", out);
  return out.filter((line) => !line.includes(".tags#"));
};

describe("Englische medizinische Texte", () => {
  it("haben dieselbe Form und je Aussage dieselben Quellen wie die deutschen", () => {
    expect(outline(EN)).toEqual(outline(DE));
  });

  it("nennen dieselben Zahlen wie die deutschen", () => {
    const numbers = (v: unknown) => {
      const found: string[] = [];
      JSON.stringify(v, (key, val) => {
        // Dezimalkomma angleichen, Quellen-IDs (mit Jahreszahl) auslassen
        if (key === "text") found.push((String(val).replace(/(\d),(\d)/g, "$1.$2").match(/\d+(\.\d+)?/g) ?? []).sort().join(" "));
        return val;
      });
      return found;
    };
    expect(numbers(EN)).toEqual(numbers(DE));
  });
});
