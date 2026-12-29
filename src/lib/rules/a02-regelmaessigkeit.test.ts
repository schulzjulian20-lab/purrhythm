import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { computeStats } from "../cycle-engine";

const stats = (lengths: number[]) => computeStats(history("2025-01-01", lengths), "2026-06-01");

describe("A2: ausgeschlossene Zyklen bleiben bei der Regelmäßigkeit sichtbar", () => {
  it("ein 60-Tage-Zyklus macht den Rhythmus unregelmäßig, auch wenn er älter als sechs Zyklen ist", () => {
    expect(stats([28, 28, 28, 60, 28]).regularity).toBe("irregular");
    expect(stats([60, 28, 28, 28, 28, 28, 28, 28]).regularity).toBe("irregular");
  });

  it("nicht gezählte Zyklen (außerhalb 15–90 Tage) werden genannt", () => {
    expect(stats([28, 28, 100, 28]).excludedCycles).toBe(1);
    expect(stats([28, 28, 28]).excludedCycles).toBe(0);
  });

  it("Abstand kürzester–längster Zyklus: bis 7 regelmäßig, 8–9 leicht schwankend, ab 10 unregelmäßig", () => {
    expect(stats([28, 28, 35]).regularity).toBe("regular");
    expect(stats([28, 28, 36]).regularity).toBe("slightly-irregular");
    expect(stats([28, 28, 37]).regularity).toBe("slightly-irregular");
    expect(stats([28, 28, 38]).regularity).toBe("irregular");
  });
});
