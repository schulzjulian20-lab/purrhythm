import { describe, expect, it } from "vitest";
import { computePillDay, DEFAULT_PILL_PREFS, type PillPrefs } from "../pill";
import { pillReminderDue } from "../reminders";

const pill = (patch: Partial<PillPrefs>): PillPrefs => ({ ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01", ...patch });

describe("A13: Pause oder Tabletten ohne Wirkstoff", () => {
  for (const [regimen, breakDay] of [["21+7", "2026-12-23"], ["24+4", "2026-12-26"]] as const) {
    it(`${regimen}: in der Pause still, mit wirkstofffreien Tabletten täglich erinnert`, () => {
      expect(pillReminderDue({ pill_prefs: pill({ regimen }) }, breakDay, null)).toBe(false);
      expect(pillReminderDue({ pill_prefs: pill({ regimen, inactive: "tablets" }) }, breakDay, null)).toBe(true);
      // Tag des neuen Blisters wird in beiden Fällen erinnert
      expect(pillReminderDue({ pill_prefs: pill({ regimen }) }, "2026-12-29", null)).toBe(true);
    });
  }

  it("benennt die Tage passend", () => {
    expect(computePillDay(pill({ regimen: "24+4", inactive: "tablets" }), "2026-12-26")!.headline).toBe("Ohne Wirkstoff · Tag 2 von 4");
    expect(computePillDay(pill({ regimen: "24+4" }), "2026-12-26")!.headline).toBe("Pillenpause · Tag 2 von 4");
  });
});
