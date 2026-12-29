/**
 * Wächter: Deutsche Texte stehen nur im Wörterbuch (`i18n/de.ts`), in den medizinischen
 * Texten (`content/de.ts`) und in den Quellentiteln. Geprüft werden Zeichenketten und
 * JSX-Text, nicht Kommentare.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { DE } from "../content/de";
import { EN } from "../content/en";
import { de } from "./de";
import { en } from "./en";

const ALLOWED_FILES = new Set(["src/lib/i18n/de.ts", "src/lib/content/de.ts", "src/lib/content/sources.ts"]);
/** Eigenname im Umschalter. */
const ALLOWED_TEXTS = new Set(["Deutsch"]);

/** Alle Wörter eines Wörterbuchs, auch aus Textbausteinen in Funktionen. */
function words(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string" || typeof value === "function") {
    for (const w of String(value).match(/\p{L}{3,}/gu) ?? []) out.add(w);
  } else if (value && typeof value === "object") Object.values(value).forEach((v) => words(v, out));
  return out;
}

const english = new Set([...words(en), ...words(EN)].map((w) => w.toLowerCase()));
const german = new Set([...words(de), ...words(DE)].filter((w) => !english.has(w.toLowerCase())));

const looksGerman = (text: string) => {
  const t = text.trim();
  if (!t || ALLOWED_TEXTS.has(t)) return false;
  // CSS-Ausdrücke und das Start-Skript im <head> sind Code, keine Texte
  if (/calc\(|var\(--|document\./.test(t)) return false;
  // Kennungen, Pfade, Schlüssel: ein einzelnes kleingeschriebenes Wort ohne Umlaut
  if (/^[a-z0-9_\-./:#?=&]+$/.test(t)) return false;
  return /[äöüÄÖÜß„]/.test(t) || (t.match(/\p{L}{3,}/gu) ?? []).some((w) => german.has(w));
};

export function germanTexts(file: string, code: string): string[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    // Import-Pfade sind keine Texte
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    const text =
      ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
        ? node.text
        : null;
    // Zusammengesetzte Schlüssel wie o[`${art}Tag`] sind keine Texte
    const isKey = ts.isTemplateTail(node) && ts.isElementAccessExpression(node.parent.parent.parent);
    if (text !== null && !isKey && looksGerman(text)) {
      found.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${text.trim()}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .map((f) => join("src", f))
  .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !ALLOWED_FILES.has(f));

describe("Keine festen deutschen Texte außerhalb des Wörterbuchs", () => {
  it("der Wächter erkennt deutsche Zeichenketten und JSX-Text", () => {
    expect(germanTexts("x.tsx", 'const a = <p>Noch nichts eingetragen</p>; const b = `Zeitraum ${a}`; const c = "muede";')).toHaveLength(2);
  });

  it("im Quelltext steht keiner", () => {
    expect(files.length).toBeGreaterThan(60);
    const all = [...files, "scripts/sw-template.js"].flatMap((f) => germanTexts(f, readFileSync(f, "utf8")));
    expect(all).toEqual([]);
  });
});
