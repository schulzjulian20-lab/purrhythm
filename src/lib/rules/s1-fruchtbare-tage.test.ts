import { describe, expect, it } from "vitest";
import { history, lastStart } from "../../../test/history";
import { statusFor } from "../../components/status";
import { addDays, classifyDate, computeCycleInfo, DEFAULT_PROFILE, diffDays, type CycleProfile } from "../cycle-engine";
import { ringArcs, ringGeometry } from "../ring-arcs";
import { selectReminders } from "../reminders";
import { DEFAULT_APP_PROFILE, DEFAULT_REMINDER_PREFS } from "../types";

const at = (lengths: number[], day = 3, profile: CycleProfile = DEFAULT_PROFILE) => {
  const days = history("2025-01-01", lengths);
  const today = addDays(lastStart("2025-01-01", lengths), day);
  return { days, today, info: computeCycleInfo(days, profile, today)! };
};

describe("Sollwert: Eisprung 13 Tage vor der Periode, Fenster mit benanntem Puffertag", () => {
  it("rechnet mit 13 Tagen", () => {
    const { info } = at([28, 28, 28]);
    expect(diffDays(info.ovulationDate!, info.nextPeriodStart)).toBe(13);
    expect(DEFAULT_APP_PROFILE.luteal_phase_length).toBe(13);
  });

  it("5 Tage davor bis Eisprung fruchtbar, der Tag danach heißt Puffertag", () => {
    const { info, days, today } = at([28, 28, 28]);
    const o = info.ovulationDate!;
    expect(info.fertileWindow).toEqual({ start: addDays(o, -5), end: addDays(o, 1) });
    expect(classifyDate(o, days, info, today)).toBe("ovulation");
    expect(classifyDate(addDays(o, -5), days, info, today)).toBe("fertile");
    expect(classifyDate(addDays(o, 1), days, info, today)).toBe("buffer");
  });
});

describe("Sollwert: kein fruchtbares Fenster, wenn es nicht seriös ist", () => {
  const hidden = (lengths: number[], profile?: CycleProfile) => {
    const { info } = at(lengths, 3, profile);
    return [info.fertileHidden, info.ovulationDate, info.fertileWindow, info.practiceHint];
  };

  it("kurz, lang, unregelmäßig: ausgeblendet, ab 3 Zyklen Praxis-Hinweis", () => {
    expect(hidden([23, 23, 23])).toEqual(["short", null, null, true]);
    expect(hidden([23, 23])).toEqual(["short", null, null, false]);
    expect(hidden([40, 40, 40])).toEqual(["long", null, null, true]);
    expect(hidden([25, 35, 28])).toEqual(["irregular", null, null, true]);
    expect(hidden([24, 24, 24])[0]).toBeNull();
    expect(hidden([38, 38, 38])[0]).toBeNull();
  });

  it("Schalter „Fruchtbare Tage anzeigen“ aus", () => {
    expect(hidden([28, 28, 28], { ...DEFAULT_PROFILE, showFertile: false })).toEqual(["off", null, null, false]);
  });

  it("dann nirgends Eisprung oder fruchtbar: Heute, Kalender, Ring, Erinnerung", () => {
    const { info, days, today } = at([25, 35, 28]);
    for (let i = 0; i < 70; i++) {
      const d = addDays(today, i);
      expect(["ovulation", "fertile", "buffer"]).not.toContain(classifyDate(d, days, info, today));
      const i2 = computeCycleInfo(days, DEFAULT_PROFILE, d)!;
      expect(statusFor(i2, d).name).not.toMatch(/Eisprung|Fruchtbar|Follikel|Luteal|Puffer/);
      const profile = { ...DEFAULT_APP_PROFILE, reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true, fertileWindow: true } };
      expect(selectReminders(profile, days, d).map((r) => r.kind)).not.toContain("fertile-window");
    }
    const g = ringGeometry(info);
    expect(ringArcs(g).map((a) => a.id)).not.toContain("fert");
    for (let d = 1; d <= g.len; d++) expect(["ovu", "fert"]).not.toContain(g.typeOf(d));
  });
});
