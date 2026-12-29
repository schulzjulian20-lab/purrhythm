import { describe, expect, it } from "vitest";
import { computeCycleInfo, confirmPeriod, DEFAULT_PROFILE, groupPeriods } from "./cycle-engine";
import { draftChanges, draftSpan, startDraft, tapDay } from "./period-draft";

const D = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => D(a + i));
const opts = { today: D(27), length: 5 };
const sorted = (s: ReadonlySet<string>) => [...s].sort();

describe("Periode im Kalender eintragen", () => {
  it("füllt ab dem ersten Tag die übliche Länge aus", () => {
    const d = tapDay(startDraft([]), D(8), opts);
    expect(sorted(d.days)).toEqual(range(8, 12));
    expect(draftSpan(d)).toEqual({ start: D(8), end: D(12), length: 5 });
  });

  it("füllt nie über heute hinaus und ignoriert kommende Tage", () => {
    expect(sorted(tapDay(startDraft([]), D(26), opts).days)).toEqual(range(26, 27));
    const leer = startDraft([]);
    expect(tapDay(leer, D(28), opts)).toBe(leer);
  });

  it("zweiter Tipp auf denselben Tag nimmt das Ausgefüllte ganz zurück", () => {
    const d = tapDay(tapDay(startDraft([]), D(8), opts), D(8), opts);
    expect(d.days.size).toBe(0);
    expect(draftSpan(d)).toBeNull();
  });

  it("wählt danach einzelne Tage ab und wieder an", () => {
    let d = tapDay(startDraft([]), D(8), opts);
    d = tapDay(d, D(12), opts);
    expect(sorted(d.days)).toEqual(range(8, 11));
    d = tapDay(d, D(8), opts);
    expect(sorted(d.days)).toEqual(range(9, 11));
    d = tapDay(d, D(10), opts);
    d = tapDay(d, D(10), opts);
    expect(sorted(d.days)).toEqual(range(9, 11));
  });

  it("verlängert eine nahe Periode lückenlos in beide Richtungen", () => {
    const d = tapDay(startDraft(range(10, 12)), D(15), opts);
    expect(sorted(d.days)).toEqual(range(10, 15));
    expect(sorted(tapDay(d, D(8), opts).days)).toEqual(range(8, 15));
  });

  it("wächst nicht mit der nächsten Periode zusammen", () => {
    expect(sorted(tapDay(startDraft(range(14, 18)), D(8), opts).days)).toEqual([...range(8, 10), ...range(14, 18)]);
  });

  it("lässt Schmierblutung beim Ausfüllen stehen, ein direkter Tipp zählt", () => {
    const keep = new Set([D(9)]);
    const d = tapDay(startDraft([]), D(8), { ...opts, keep });
    expect(d.days.has(D(9))).toBe(false);
    expect(d.days.has(D(10))).toBe(true);
    expect(tapDay(d, D(9), { ...opts, keep }).days.has(D(9))).toBe(true);
  });

  it("rechnet über den Monatswechsel", () => {
    const d = tapDay(startDraft([]), "2026-11-29", opts);
    expect(draftSpan(d)).toEqual({ start: "2026-11-29", end: D(3), length: 5 });
  });

  it("nennt nur echte Änderungen", () => {
    const saved = new Set(range(8, 12));
    let d = tapDay(startDraft(saved), D(12), opts);
    expect(draftChanges(d, saved)).toEqual({ add: [], remove: [D(12)] });
    d = tapDay(d, D(12), opts);
    expect(draftChanges(d, saved)).toEqual({ add: [], remove: [] });
  });
});

describe("Folgen eines Eintrags", () => {
  const rows = (...r: [number, number][]) => r.flatMap(([a, b]) => range(a, b)).map((date) => ({ date, flow_intensity: "medium" as const }));

  it("ein einzelner Tag senkt die übliche Dauer nicht", () => {
    const info = computeCycleInfo([{ date: "2026-10-05" }, { date: "2026-11-02" }, { date: "2026-11-30" }], DEFAULT_PROFILE, D(10));
    expect(info?.periodLength).toBe(5);
  });

  it("„Neue Periode“ macht keine spätere, schon gezählte Periode zur offenen Frage", () => {
    const days = [...rows([1, 4], [15, 18]), ...["2026-12-29", "2026-12-30"].map((date) => ({ date, flow_intensity: "medium" as const }))];
    expect(groupPeriods(days).map((p) => p.start)).toEqual([D(1), D(29)]);
    const yes = new Set(confirmPeriod(days, range(15, 18)));
    const after = days.map((d) => (yes.has(d.date) ? { ...d, counts_as_period: true } : d));
    expect(groupPeriods(after).map((p) => p.start)).toEqual([D(1), D(15), D(29)]);
  });

  it("was ein zweites Fenster inzwischen eingetragen hat, bleibt stehen", () => {
    const base = new Set(range(1, 4));
    const draft = tapDay(startDraft(base), D(15), opts);
    // 20.–22. kommt aus dem anderen Fenster und steht weder in `base` noch im Entwurf
    expect(draftChanges(draft, base)).toEqual({ add: range(15, 19), remove: [] });
  });

  it("drei Tage Schmierblutung gleich nach dem Start: keine zweite Blutung dahinter", () => {
    const d = tapDay(startDraft([]), D(8), { ...opts, keep: new Set([D(9), D(10), D(11)]) });
    expect([...d.days]).toEqual([D(8)]);
  });
});
