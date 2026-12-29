import { describe, expect, it } from "vitest";
import { computePillDay, DEFAULT_PILL_PREFS, pillCheckOpen, type PillPrefs } from "./pill";

describe("pill blister engine", () => {
  it("liefert null, wenn Pille aus oder kein Startdatum gesetzt ist", () => {
    expect(computePillDay(DEFAULT_PILL_PREFS, "2026-12-19")).toBeNull();
    expect(computePillDay({ ...DEFAULT_PILL_PREFS, enabled: true, packStart: null }, "2026-12-19")).toBeNull();
  });

  it("berechnet 21+7 aktiv, Pause und nahtlosen Wechsel in den nächsten Blister", () => {
    const prefs: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "21+7", packStart: "2026-12-01" };

    const d1 = computePillDay(prefs, "2026-12-01")!;
    expect(d1.packDay).toBe(1);
    expect(d1.isBreak).toBe(false);
    expect(d1.headline).toBe("Pille · Tag 1 von 21");

    const d21 = computePillDay(prefs, "2026-12-21")!;
    expect(d21.packDay).toBe(21);
    expect(d21.isBreak).toBe(false);
    expect(d21.daysUntilBreak).toBe(1);

    const d22 = computePillDay(prefs, "2026-12-22")!;
    expect(d22.packDay).toBe(22);
    expect(d22.isBreak).toBe(true);
    expect(d22.dayInStage).toBe(1);
    expect(d22.headline).toBe("Pillenpause · Tag 1 von 7");

    // Tag 29 → automatisch Tag 1 des neuen Blisters!
    const d29 = computePillDay(prefs, "2026-12-29")!;
    expect(d29.packDay).toBe(1);
    expect(d29.isBreak).toBe(false);
    expect(d29.currentPackStart).toBe("2026-12-29");
  });

  it("unterstützt 24+4 und 28 durchnehmen ohne Pause", () => {
    const p24: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "24+4", packStart: "2026-12-01" };
    expect(computePillDay(p24, "2026-12-24")!.isBreak).toBe(false);
    expect(computePillDay(p24, "2026-12-25")!.isBreak).toBe(true);
    expect(computePillDay(p24, "2026-12-25")!.headline).toBe("Pillenpause · Tag 1 von 4");

    const p28: PillPrefs = { ...DEFAULT_PILL_PREFS, enabled: true, regimen: "28", packStart: "2026-12-01" };
    expect(computePillDay(p28, "2026-12-28")!.isBreak).toBe(false);
    expect(computePillDay(p28, "2026-12-28")!.headline).toBe("Pille · Tag 28 von 28");
  });

  it("offene Pille: eine kaputte Uhrzeit fällt auf 21:00 zurück", () => {
    const at = (reminderTime: string, minutes: number) =>
      pillCheckOpen({ ...DEFAULT_PILL_PREFS, enabled: true, reminderEnabled: true, packStart: "2026-12-01", reminderTime }, "2026-12-05", minutes, null);
    expect(at("20:00", 20 * 60 - 1)).toBe(false);
    expect(at("20:00", 20 * 60)).toBe(true);
    for (const broken of ["", "abc", "99:99", undefined as unknown as string]) {
      expect(at(broken, 21 * 60 - 1), broken).toBe(false);
      expect(at(broken, 21 * 60), broken).toBe(true);
    }
  });
});
