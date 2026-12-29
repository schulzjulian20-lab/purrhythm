import { describe, expect, it } from "vitest";
import { PILL_LATE_HELP } from "../pill";

describe("A18: „später“ oder „vergessen“ hängt vom Präparat ab", () => {
  it("nennt die Zeitfenster und verweist auf Packungsbeilage und Praxis, ohne Handlungsanweisung", () => {
    expect(PILL_LATE_HELP).toMatch(/meist 12 Stunden/);
    expect(PILL_LATE_HELP).toMatch(/3, 12 oder 24 Stunden/);
    expect(PILL_LATE_HELP).toMatch(/Packungsbeilage/);
    expect(PILL_LATE_HELP).toMatch(/Apotheke|Praxis/);
    expect(PILL_LATE_HELP).toMatch(/ungeschützt/);
    expect(PILL_LATE_HELP).not.toMatch(/nimm |nachnehmen|hol(e)? .*nach/i);
  });
});
