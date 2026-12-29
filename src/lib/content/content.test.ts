import { describe, expect, it } from "vitest";
import { DE } from "./de";
import { SOURCES } from "./sources";

/** Felder ohne Aussage: Kennungen, Überschriften, Fragen, Suchwörter. */
const PLAIN_KEYS = new Set(["id", "category", "categoryLabel", "question", "title", "tags"]);

function walk(value: unknown, path: string, found: { path: string; text: string; src?: readonly string[]; app?: boolean }[], loose: string[]) {
  if (typeof value === "string") loose.push(path);
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, found, loose));
  else if (value && typeof value === "object") {
    if ("text" in value) found.push({ path, ...(value as { text: string; src?: readonly string[]; app?: boolean }) });
    else for (const [k, v] of Object.entries(value)) if (!PLAIN_KEYS.has(k)) walk(v, `${path}.${k}`, found, loose);
  }
}

const statements: Parameters<typeof walk>[2] = [];
const loose: string[] = [];
walk(DE, "DE", statements, loose);

describe("Medizinische Texte", () => {
  it("jede Aussage hat mindestens eine bekannte Quelle", () => {
    expect(statements.length).toBeGreaterThan(60);
    const without = statements.filter((x) => !x.app && (!x.src?.length || x.src.some((id) => !(id in SOURCES))));
    expect(without.map((x) => `${x.path}: ${x.text}`)).toEqual([]);
  });

  it("kein Text steht ohne Aussage-Form im Inhalt", () => {
    expect(loose).toEqual([]);
  });

  it("Hinweise ohne Quelle sind einzeln freigegeben", () => {
    expect(statements.filter((x) => x.app).map((x) => x.path)).toEqual([
      "DE.disclaimer",
      "DE.knowledgeIntro",
      "DE.phases.follicular.daysHint[0]",
      "DE.phases.luteal.selfCare[0]",
      "DE.phases.pms.daysHint[0]",
      "DE.qa[5].details[1]",
      "DE.qa[6].details[5]",
      "DE.qa[8].details[1]",
      "DE.fertileHidden.askFirst",
      "DE.regularity.regular",
      "DE.regularity.unknown",
      "DE.regularity.askFirst",
    ]);
  });

  it("jede Quelle wird verwendet, ist geöffnet worden und hat eine https-Adresse", () => {
    const used = new Set(statements.flatMap((x) => x.src ?? []));
    expect(Object.keys(SOURCES).filter((id) => !used.has(id))).toEqual([]);
    for (const s of Object.values(SOURCES)) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.opened).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("der Hinweistext steht wörtlich so im README", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("docs/README.de.md", "utf8")).toContain(DE.disclaimer.text);
  });
});
