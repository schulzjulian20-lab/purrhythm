import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { addDays, computeCycleInfo, DEFAULT_PROFILE } from "../cycle-engine";

// Vier regelmäßige Zyklen vor der Pille, Pille 01.01.–31.05., erste Periode danach am 10.07.
const before = history("2025-08-01", [28, 28, 28, 28]);
const profile = { ...DEFAULT_PROFILE, pill: [{ from: "2026-01-01", to: "2026-06-01" }] };
const after = (lengths: number[]) => {
  const today = addDays("2026-07-10", lengths.reduce((a, b) => a + b, 0) + 8);
  return computeCycleInfo([...before, ...history("2026-07-10", lengths)], profile, today)!;
};

describe("M6: Nach der Pille beginnt die Genauigkeit neu", () => {
  it("ohne Zyklus seit dem Absetzen: grobe Spanne, kein fruchtbares Fenster, kein Praxis-Hinweis", () => {
    const info = after([]);
    expect(info.uncertaintyDays).toBe(5);
    expect(info.fertileHidden).toBe("afterPill");
    expect(info.fertileWindow).toBeNull();
    expect(info.practiceHint).toBe(false);
  });

  it("die Spanne richtet sich nur nach Zyklen seit dem Absetzen", () => {
    expect(after([30]).uncertaintyDays).toBe(4);
    expect(after([30, 29]).uncertaintyDays).toBe(3);
    expect(after([30, 29]).fertileHidden).toBe("afterPill");
  });

  it("ab drei Zyklen seit dem Absetzen gibt es das Fenster wieder", () => {
    const info = after([30, 29, 30]);
    expect(info.fertileHidden).toBeNull();
    expect(info.uncertaintyDays).toBe(2);
  });

  it("abgeschaltete Anzeige bleibt abgeschaltet", () => {
    const info = computeCycleInfo(history("2026-07-10", []), { ...profile, showFertile: false }, "2026-07-18")!;
    expect(info.fertileHidden).toBe("off");
  });
});
