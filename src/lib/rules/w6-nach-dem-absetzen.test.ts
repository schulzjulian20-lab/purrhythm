import { describe, expect, it } from "vitest";
import { isPillTime, type PillRange } from "../cycle-engine";
import { dictOf } from "../i18n";

const pill: PillRange[] = [{ from: "2026-01-01", to: "2026-06-01" }];

describe("W6: Abbruchblutung bis 7 pillenfreie Tage", () => {
  it("01.06.–07.06. zählen zur Pille, der 08.06. nicht mehr", () => {
    expect(isPillTime("2026-06-07", pill)).toBe(true);
    expect(isPillTime("2026-06-08", pill)).toBe(false);
  });

  it("in dieser Zeit gibt es den Hinweis in beiden Sprachen", () => {
    expect(dictOf("de").today.withdrawalHint).toMatch(/Abbruchblutung/);
    expect(dictOf("en").today.withdrawalHint).toMatch(/withdrawal bleeding/i);
  });
});
