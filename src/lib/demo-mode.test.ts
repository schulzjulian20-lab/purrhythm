import { describe, expect, it } from "vitest";
import { DEMO_STORAGE_KEY, isPreviewHost, parseDemoParam, readStoredDemo, resolveDemo, withDemoParam, writeStoredDemo } from "./demo-mode";

describe("demo-mode", () => {
  it("erkennt ?demo=pill und ?demo=cycle, sonst nichts", () => {
    expect(parseDemoParam("?demo=pill")).toBe("pill");
    expect(parseDemoParam("?x=1&demo=cycle")).toBe("cycle");
    expect(parseDemoParam("?demo=other")).toBeNull();
    expect(parseDemoParam("?demo=")).toBeNull();
    expect(parseDemoParam("")).toBeNull();
  });

  it("setzt und entfernt den Parameter, ohne Pfad/Hash/andere Parameter anzufassen", () => {
    expect(withDemoParam("/", "pill")).toBe("/?demo=pill");
    expect(withDemoParam("/?demo=pill", "cycle")).toBe("/?demo=cycle");
    expect(withDemoParam("/?demo=cycle", null)).toBe("/");
    expect(withDemoParam("/app?a=1&demo=pill#x", null)).toBe("/app?a=1#x");
    expect(withDemoParam("/app?a=1#x", "cycle")).toBe("/app?a=1&demo=cycle#x");
  });
});

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

describe("isPreviewHost", () => {
  it("ein öffentlicher Host ist ohne Schalter kein Preview-Host", () => {
    expect(isPreviewHost("app.example.com", false)).toBe(false);
    expect(isPreviewHost("irgendwas.vercel.app", false)).toBe(false);
    expect(isPreviewHost("", true)).toBe(false);
  });
  it("localhost ist immer erlaubt, andere Hosts nur mit NEXT_PUBLIC_ENABLE_DEMO", () => {
    expect(isPreviewHost("localhost", false)).toBe(true);
    expect(isPreviewHost("127.0.0.1", false)).toBe(true);
    expect(isPreviewHost("demo.example.com", true)).toBe(true);
  });
});

describe("gemerkte Demo", () => {
  const PREVIEW = "localhost";
  const PROD = "app.example.com";

  it("schreibt, liest und löscht auf Preview-Hosts", () => {
    const st = memoryStorage();
    expect(readStoredDemo(PREVIEW, st)).toBeNull();
    writeStoredDemo(PREVIEW, "cycle", st);
    expect(st.raw.get(DEMO_STORAGE_KEY)).toBe("cycle");
    expect(readStoredDemo(PREVIEW, st)).toBe("cycle");
    writeStoredDemo(PREVIEW, null, st);
    expect(st.raw.has(DEMO_STORAGE_KEY)).toBe(false);
  });

  it("fasst auf Produktion nie etwas an", () => {
    const st = memoryStorage();
    writeStoredDemo(PROD, "pill", st);
    expect(st.raw.size).toBe(0);
    st.raw.set(DEMO_STORAGE_KEY, "pill");
    expect(readStoredDemo(PROD, st)).toBeNull();
    expect(resolveDemo("?demo=pill", PROD, st)).toBe("pill"); // URL zeigt weiter die Demo, wird aber nicht gemerkt
    st.raw.clear();
    resolveDemo("?demo=pill", PROD, st);
    expect(st.raw.size).toBe(0);
  });

  it("ignoriert ungültige Werte; URL gewinnt und wird gemerkt", () => {
    const st = memoryStorage();
    st.raw.set(DEMO_STORAGE_KEY, "quatsch");
    expect(readStoredDemo("localhost", st)).toBeNull();
    st.raw.set(DEMO_STORAGE_KEY, "pill");
    expect(resolveDemo("", "localhost", st)).toBe("pill");
    expect(resolveDemo("?demo=cycle", "localhost", st)).toBe("cycle");
    expect(st.raw.get(DEMO_STORAGE_KEY)).toBe("cycle");
  });

  it("übersteht fehlenden oder kaputten Speicher", () => {
    expect(readStoredDemo("localhost", null)).toBeNull();
    const broken = {
      getItem: () => {
        throw new Error("blockiert");
      },
      setItem: () => {
        throw new Error("blockiert");
      },
      removeItem: () => {
        throw new Error("blockiert");
      },
    };
    expect(readStoredDemo("localhost", broken)).toBeNull();
    expect(() => writeStoredDemo("localhost", "pill", broken)).not.toThrow();
  });

  it("die Ausprobier-Seite zeigt immer eine Demo und merkt sich nichts", () => {
    const written: string[] = [];
    const storage = { getItem: () => null, setItem: (k: string) => void written.push(k), removeItem: () => {} };
    expect(resolveDemo("", "x.github.io", storage, true)).toBe("cycle");
    expect(resolveDemo("?demo=pill", "x.github.io", storage, true)).toBe("pill");
    expect(resolveDemo("", "x.github.io", storage, false)).toBeNull();
    expect(written).toEqual([]);
  });
});
