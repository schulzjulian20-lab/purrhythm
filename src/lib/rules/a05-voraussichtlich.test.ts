import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { cycleDayStatus, kindLabel, statusFor } from "../../components/status";
import { computeCycleInfo, DEFAULT_PROFILE } from "../cycle-engine";
import { selectReminders } from "../reminders";
import { DEFAULT_APP_PROFILE, DEFAULT_REMINDER_PREFS } from "../types";

const HEDGE = /geschätzt|voraussichtlich/i;
const days = history("2026-09-01", [28, 28]); // letzter Start 2026-10-27

describe("A5: Eisprung und fruchtbare Tage sind immer als Schätzung benannt", () => {
  it("Heute", () => {
    const at = (today: string) => statusFor(computeCycleInfo(days, DEFAULT_PROFILE, today)!, today);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-11-01")!;
    for (const d of [info.fertileWindow!.start, info.ovulationDate!, info.fertileWindow!.end]) expect(`${at(d).name} ${at(d).sub}`).toMatch(HEDGE);
  });

  it("Ring, auch rückblickend, und Kalender", () => {
    const g = { per: 5, ovu: 15, fertStart: 10, fertEnd: 16, pmsStart: 24 };
    for (const day of [10, 15, 16]) expect(cycleDayStatus(g, day, "2026-11-01", "2026-12-01").sub).toMatch(HEDGE);
    expect(kindLabel("ovulation")).toMatch(HEDGE);
    expect(kindLabel("fertile")).toMatch(HEDGE);
  });

  it("Push", () => {
    const profile = { ...DEFAULT_APP_PROFILE, reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true, fertileWindow: true } };
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-11-01")!;
    const push = selectReminders(profile, days, info.fertileWindow!.start).find((r) => r.kind === "fertile-window")!;
    expect(push.body).toMatch(HEDGE);
  });
});
