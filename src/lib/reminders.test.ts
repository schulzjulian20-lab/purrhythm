import { describe, expect, it } from "vitest";
import { addDays } from "./cycle-engine";
import { DEFAULT_PILL_PREFS, type PillPrefs } from "./pill";
import { isTimeWindowDue, pillReminderDue, selectReminders, todayInTimeZone } from "./reminders";
import { DEFAULT_REMINDER_PREFS } from "./types";

const profile = (prefs: Partial<typeof DEFAULT_REMINDER_PREFS> = {}) => ({
  display_name: "Alex",
  avg_cycle_length: 28,
  avg_period_length: 5,
  luteal_phase_length: 14,
  reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true, ...prefs },
});

// Letzte Periode 2026-12-01 → nächste 2026-12-29
const days = Array.from({ length: 5 }, (_, i) => ({ date: addDays("2026-12-01", i) }));

describe("selectReminders", () => {
  it("liefert nichts, wenn Erinnerungen aus sind oder keine Periode bekannt ist", () => {
    expect(selectReminders(profile({ enabled: false }), days, "2026-12-27")).toEqual([]);
    expect(selectReminders(profile(), [], "2026-12-27")).toEqual([]);
  });

  it("erinnert genau N Tage vor der Periode", () => {
    const r = selectReminders(profile({ daysBeforePeriod: 2 }), days, "2026-12-27");
    expect(r.map((x) => x.kind)).toContain("before-period");
    expect(r.find((x) => x.kind === "before-period")!.body).toContain("Alex");
    expect(selectReminders(profile({ daysBeforePeriod: 2 }), days, "2026-12-26").map((x) => x.kind)).not.toContain(
      "before-period",
    );
  });

  it("meldet den erwarteten Periodenstart nur am Tag selbst", () => {
    expect(selectReminders(profile(), days, "2026-12-29").map((x) => x.kind)).toContain("period-start");
    expect(selectReminders(profile(), days, "2026-12-30").map((x) => x.kind)).not.toContain("period-start");
    expect(selectReminders(profile({ onPeriodStart: false }), days, "2026-12-29")).toEqual([]);
  });

  it("fruchtbares Fenster nur am ersten Tag und nur wenn gewünscht", () => {
    // Eisprung 12-15 → Fenster ab 12-10
    expect(selectReminders(profile({ fertileWindow: true }), days, "2026-12-10").map((x) => x.kind)).toEqual([
      "fertile-window",
    ]);
    expect(selectReminders(profile({ fertileWindow: false }), days, "2026-12-10")).toEqual([]);
    expect(selectReminders(profile({ fertileWindow: true }), days, "2026-12-11")).toEqual([]);
  });

  it("PMS-Hinweis am ersten PMS-Tag (5 Tage vorher)", () => {
    expect(selectReminders(profile({ daysBeforePeriod: 0 }), days, "2026-12-24").map((x) => x.kind)).toEqual(["pms"]);
    expect(selectReminders(profile({ pmsHint: false, daysBeforePeriod: 0 }), days, "2026-12-24")).toEqual([]);
  });

  it("schweigt während der Menstruation", () => {
    expect(selectReminders(profile({ fertileWindow: true }), days, "2026-12-03")).toEqual([]);
  });

  it("schweigt bei überfälliger Periode (kein Druck)", () => {
    expect(selectReminders(profile(), days, "2027-01-02")).toEqual([]);
  });
});

describe("Pillen-Erinnerung", () => {
  // Blister 21+7 ab 2026-12-01 → aktiv bis 12-21, Pause 12-22 … 12-28
  const pill = (p: Partial<PillPrefs> = {}) => ({
    ...profile({ enabled: false }),
    pill_prefs: { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01", reminderEnabled: true, ...p },
  });

  it("erinnert an aktiven Pillentagen, auch ohne Zyklus-Erinnerungen und ohne Periode", () => {
    const r = selectReminders(pill(), [], "2026-12-12");
    expect(r).toEqual([{ kind: "pill", title: "Purrhythm", body: "Zeit für deine Pille 💜", date: "2026-12-12" }]);
  });

  it("schweigt, wenn heute schon genommen oder später genommen eingetragen ist", () => {
    expect(selectReminders(pill(), days, "2026-12-12", "taken")).toEqual([]);
    expect(selectReminders(pill(), days, "2026-12-12", "late")).toEqual([]);
    expect(selectReminders(pill(), days, "2026-12-12", "missed").map((x) => x.kind)).toEqual(["pill"]);
  });

  it("schweigt in der Pillenpause und bei ausgeschalteter Pille/Erinnerung", () => {
    expect(pillReminderDue(pill(), "2026-12-22", null)).toBe(false);
    expect(pillReminderDue(pill(), "2026-12-21", null)).toBe(true);
    expect(pillReminderDue(pill(), "2026-12-29", null)).toBe(true); // neuer Blister
    expect(pillReminderDue(pill({ enabled: false }), "2026-12-12", null)).toBe(false);
    expect(pillReminderDue(pill({ reminderEnabled: false }), "2026-12-12", null)).toBe(false);
    expect(pillReminderDue(pill({ packStart: null }), "2026-12-12", null)).toBe(false);
    expect(pillReminderDue(pill({ regimen: "28" }), "2026-12-25", null)).toBe(true); // durchgehend
  });

  it("kein Hinweis aufs fruchtbare Fenster, wenn die Pille aktiv ist", () => {
    const p = { ...pill({ reminderEnabled: false }), reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true, fertileWindow: true } };
    expect(selectReminders(p, days, "2026-12-10")).toEqual([]);
  });
});

describe("todayInTimeZone", () => {
  it("rechnet UTC-Mitternacht auf Berliner Datum um", () => {
    expect(todayInTimeZone(new Date("2026-12-18T23:30:00Z"))).toBe("2026-12-19"); // 00:30 in Berlin
    expect(todayInTimeZone(new Date("2026-12-18T12:00:00Z"))).toBe("2026-12-18");
    expect(todayInTimeZone(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02"); // Sommerzeit
  });
});

// Berlin im Winter = UTC+1, im Sommer = UTC+2
const at = (iso: string) => new Date(iso);

describe("isTimeWindowDue", () => {
  const due = (iso: string, time = "20:00", opts = {}) => isTimeWindowDue(at(iso), time, opts);

  it("vor dem Fenster: nicht fällig", () => {
    expect(due("2026-12-20T18:54:00Z")).toBe(false); // 19:54 Berlin
  });
  it("exakt zur Wunschzeit: fällig", () => {
    expect(due("2026-12-20T19:00:00Z")).toBe(true); // 20:00 Berlin
  });
  it("im Fenster: fällig", () => {
    expect(due("2026-12-20T19:05:00Z")).toBe(true);
    expect(due("2026-12-20T20:59:00Z")).toBe(true); // 21:59
  });
  it("Fensterende ist inklusive, danach nicht mehr fällig", () => {
    expect(due("2026-12-20T21:00:00Z")).toBe(true); // 22:00 = +120 min
    expect(due("2026-12-20T21:01:00Z")).toBe(false);
  });
  it("Sommerzeit wird mitgerechnet", () => {
    expect(due("2026-07-01T18:00:00Z")).toBe(true); // 20:00 Berlin (UTC+2)
    expect(due("2026-07-01T19:00:00Z")).toBe(true); // 21:00
    expect(due("2026-07-01T17:55:00Z")).toBe(false); // 19:55
  });
  it("über Mitternacht: Fenster 23:30 gehört bis 01:30 zum Starttag", () => {
    const night = "2026-12-20T23:10:00Z"; // 21.12. 00:10 Berlin
    expect(due(night, "23:30", { date: "2026-12-20" })).toBe(true);
    expect(due(night, "23:30", { date: "2026-12-21" })).toBe(false);
    expect(due(night, "23:30")).toBe(false); // heute (21.12.) ist 23:30 noch nicht erreicht
    expect(due("2026-12-21T00:31:00Z", "23:30", { date: "2026-12-20" })).toBe(false); // 01:31
  });
  it("Mitternachts-Wunschzeit", () => {
    expect(due("2026-12-20T23:00:00Z", "00:00")).toBe(true); // 00:00 Berlin am 21.12.
    expect(due("2026-12-20T22:59:00Z", "00:00")).toBe(false);
  });
  it("ungültige Uhrzeit fällt auf den Standard zurück", () => {
    expect(due("2026-12-20T08:00:00Z", "kaputt")).toBe(true); // 09:00 Berlin (Fallback)
    expect(due("2026-12-20T08:00:00Z", "25:99")).toBe(true);
  });
});

describe("selectReminders mit Uhrzeit", () => {
  const pillProfile = (time: string) => ({
    ...profile({ enabled: false }),
    pill_prefs: { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01", reminderEnabled: true, reminderTime: time },
  });

  it("Pille kommt erst ab der Wunschzeit und nur im Fenster", () => {
    const p = pillProfile("20:00");
    expect(selectReminders(p, [], "2026-12-12", null, at("2026-12-12T18:55:00Z"))).toEqual([]);
    expect(selectReminders(p, [], "2026-12-12", null, at("2026-12-12T19:00:00Z")).map((x) => x.kind)).toEqual(["pill"]);
    expect(selectReminders(p, [], "2026-12-12", null, at("2026-12-12T21:30:00Z"))).toEqual([]);
  });

  it("schweigt im Fenster, wenn die Pille schon genommen wurde", () => {
    expect(selectReminders(pillProfile("20:00"), [], "2026-12-12", "taken", at("2026-12-12T19:10:00Z"))).toEqual([]);
  });

  it("Zyklus-Erinnerung folgt reminder_prefs.time; mit Pille kommt nur die Pille zu ihrer eigenen Zeit", () => {
    // 29.12. ist Periodenstart. Ohne Pille: 09:00 Berlin → Zyklus
    expect(selectReminders(profile(), days, "2026-12-29", null, at("2026-12-29T08:10:00Z")).map((x) => x.kind)).toEqual(["period-start"]);
    // Mit Pille: um 09:00 Berlin nichts (keine Prognose), um 20:00 Berlin die Pille
    const p = { ...pillProfile("20:00"), reminder_prefs: { ...DEFAULT_REMINDER_PREFS, enabled: true, time: "09:00" } };
    expect(selectReminders(p, days, "2026-12-29", null, at("2026-12-29T08:10:00Z"))).toEqual([]);
    expect(selectReminders(p, days, "2026-12-29", null, at("2026-12-29T19:10:00Z")).map((x) => x.kind)).toEqual(["pill"]);
    expect(selectReminders(p, days, "2026-12-29", null, at("2026-12-29T13:00:00Z"))).toEqual([]);
  });

  it("jede Erinnerung trägt das Datum für die Deduplizierung", () => {
    const r = selectReminders(profile(), days, "2026-12-29", null, at("2026-12-29T08:10:00Z"));
    expect(r.every((x) => x.date === "2026-12-29")).toBe(true);
  });
});

describe("Pillen-Modus: keine Zyklus-Prognose-Erinnerungen", () => {
  const withPill = (prefs: Partial<typeof DEFAULT_REMINDER_PREFS> = {}) => ({
    ...profile({ fertileWindow: true, ...prefs }),
    pill_prefs: { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01", reminderEnabled: false } as PillPrefs,
  });
  const KINDS = ["before-period", "period-start", "pms", "fertile-window"];

  it("weder vor der Periode, noch am Periodenstart, noch PMS, noch fruchtbares Fenster", () => {
    // 12-27: 2 Tage vor der erwarteten Periode · 12-29: erwarteter Start · 12-24: PMS-Beginn · 12-10: Fenster-Beginn
    for (const day of ["2026-12-27", "2026-12-29", "2026-12-24", "2026-12-10"]) {
      expect(selectReminders(withPill({ daysBeforePeriod: 2 }), days, day).filter((x) => KINDS.includes(x.kind))).toEqual([]);
    }
    expect(selectReminders(withPill({ daysBeforePeriod: 2 }), days, "2026-12-27")).toEqual([]);
  });
  it("dieselben Tage ohne Pille liefern die Erinnerungen weiterhin", () => {
    expect(selectReminders(profile({ daysBeforePeriod: 2 }), days, "2026-12-27").map((x) => x.kind)).toContain("before-period");
    expect(selectReminders(profile(), days, "2026-12-29").map((x) => x.kind)).toContain("period-start");
    expect(selectReminders(profile({ daysBeforePeriod: 0 }), days, "2026-12-24").map((x) => x.kind)).toContain("pms");
  });
  it("die Pillen-Erinnerung selbst bleibt", () => {
    const p = { ...withPill(), pill_prefs: { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-01", reminderEnabled: true } as PillPrefs };
    expect(selectReminders(p, days, "2026-12-12").map((x) => x.kind)).toEqual(["pill"]);
  });
});
