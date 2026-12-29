import { describe, expect, it } from "vitest";
import { history, lastStart } from "../../test/history";
import { addDays } from "../lib/cycle-engine";
import { selectReminders } from "../lib/reminders";
import { DEFAULT_APP_PROFILE } from "../lib/types";
import { greeting, withName } from "./format";

describe("K1: ohne Namen keine Anrede", () => {
  it("Begrüßung und Fragen", () => {
    expect([0, 8, 12, 15, 20, 23].map((h) => greeting(new Date(2026, 0, 1, h), ""))).toEqual(["Noch wach?", "Guten Morgen", "Hallo", "Schönen Nachmittag", "Schönen Abend", "Gute Nacht"]);
    expect([withName("Wie geht's dir", ""), withName("Wie geht's dir", " Alex ")]).toEqual(["Wie geht's dir", "Wie geht's dir, Alex"]);
  });

  it("Erinnerungen beginnen ohne Anrede", () => {
    const profile = { ...DEFAULT_APP_PROFILE, reminder_prefs: { ...DEFAULT_APP_PROFILE.reminder_prefs, enabled: true, daysBeforePeriod: 1 } };
    const [r] = selectReminders(profile, history("2026-01-05", [28, 28, 28]), addDays(lastStart("2026-01-05", [28, 28, 28]), 27));
    expect(r.body).toMatch(/^Morgen könnte deine Periode beginnen/);
  });
});
