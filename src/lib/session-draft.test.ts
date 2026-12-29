import { describe, expect, it } from "vitest";
import { boolOr, clearDraft, intOr, isoList, isoOr, oneOf, readDraft, writeDraft } from "./session-draft";

const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("Zwischenstand der Sitzung", () => {
  it("kommt am selben Tag zurück, am nächsten nicht, und lässt sich löschen", () => {
    const s = memory();
    writeDraft("start", "2026-12-27", { step: 2 }, s);
    expect(readDraft("start", "2026-12-27", s)).toEqual({ step: 2 });
    expect(readDraft("start", "2026-12-28", s)).toBeNull();
    expect(readDraft("kalender", "2026-12-27", s)).toBeNull();
    clearDraft("start", s);
    expect(s.m.size).toBe(0);
  });

  it("kaputte Inhalte und ein gesperrter Speicher stören nie", () => {
    for (const raw of ["{", "null", "7", '{"day":"2026-12-27"}', '{"day":"2026-12-27","data":[1]}']) {
      const s = memory();
      s.m.set("cycle:draft:start", raw);
      expect(readDraft("start", "2026-12-27", s)).toBeNull();
    }
    const locked = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, removeItem: () => { throw new Error(); } };
    expect(readDraft("start", "2026-12-27", locked)).toBeNull();
    expect(() => writeDraft("start", "2026-12-27", {}, locked)).not.toThrow();
    expect(() => clearDraft("start", locked)).not.toThrow();
  });

  it("prüft jeden Wert", () => {
    expect([isoOr("2026-12-01", null), isoOr("2026-13-41", null), isoOr(5, null)]).toEqual(["2026-12-01", null, null]);
    expect(isoList(["2026-12-01", "x", 3])).toEqual(["2026-12-01"]);
    expect([intOr(30, 15, 90, 28), intOr(200, 15, 90, 28), intOr("30", 15, 90, 28)]).toEqual([30, 28, 28]);
    expect([boolOr(false, null), boolOr("ja", null)]).toEqual([false, null]);
    expect([oneOf("b", ["a", "b"], "a"), oneOf("c", ["a", "b"], "a")]).toEqual(["b", "a"]);
  });
});
