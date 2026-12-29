import { describe, expect, it } from "vitest";
import { parseBackup } from "./backup";
import { dropStrayCondom } from "./catalog";
import { profileFromRemote, profileToRemote } from "./sync";
import { DEFAULT_APP_PROFILE, type DailyLogRow } from "./types";
import { ACCENTS } from "./accent";
import { accentOf, cleanViewPrefs, DEFAULT_VIEW_PREFS, gamesShown, isOn, itemShown, moveSection, SECTION_ITEMS, SECTIONS, sectionShown, setAccent, setGamesShown, setOn, setShown, setWeekStart, shownLog, visibleLogs, weekStartOf, type ViewPrefs } from "./view-prefs";

const all: ViewPrefs = { order: [...SECTIONS], hidden: [] };
const log: DailyLogRow = {
  date: "2026-12-27", symptoms: ["kraempfe", "akne"], moods: ["muede"], discharge: "cremig", note: "x", energy_level: 3, pain_level: 2,
  pill_status: "taken", sex_activities: ["sex_geschuetzt", "kondom", "orgasmus"], libido: "high", updated_at: "",
};

describe("Eintragen anpassen", () => {
  it("fremde oder kaputte Angaben: nur Bekanntes, jeder Bereich genau einmal", () => {
    expect(cleanViewPrefs(undefined)).toEqual(DEFAULT_VIEW_PREFS);
    expect(cleanViewPrefs({ order: ["sex", "sex", "quatsch", 4], hidden: ["pain", "pain", "quatsch", null] })).toEqual({
      order: ["sex", "mood", "levels", "symptoms", "discharge", "note"],
      hidden: ["pain"],
    });
    expect(cleanViewPrefs({ order: "x", hidden: 1 })).toEqual(DEFAULT_VIEW_PREFS);
  });

  it("ein ausgeblendeter Bereich nimmt seine Angaben mit, lässt den Rest und den Eintrag selbst unberührt", () => {
    const p = setShown(setShown(all, "sex", false), "akne", false);
    const shown = shownLog(log, p);
    expect(shown).toMatchObject({ symptoms: ["kraempfe"], sex_activities: [], libido: null, moods: ["muede"], pain_level: 2, pill_status: "taken", note: "x" });
    expect(log.sex_activities).toHaveLength(3);
    expect(shownLog(log, all)).toBe(log);
  });

  it("einzelne Angaben: Standard ohne Kondom, geschützt/ungeschützt gehören zusammen", () => {
    expect(shownLog(log, DEFAULT_VIEW_PREFS).sex_activities).toEqual(["sex_geschuetzt", "orgasmus"]);
    expect(shownLog(log, setShown(all, "sex_pair", false)).sex_activities).toEqual(["kondom", "orgasmus"]);
    expect(itemShown(setShown(all, "levels", false), "pain")).toBe(false);
  });

  it("sind alle Angaben aus, ist der Bereich weg; beim Einschalten kommen sie zurück", () => {
    const none = SECTION_ITEMS.levels.reduce((p, id) => setShown(p, id, false), all);
    expect(sectionShown(none, "levels")).toBe(false);
    const back = setShown(none, "levels", true);
    expect(SECTION_ITEMS.levels.every((id) => itemShown(back, id))).toBe(true);
    // Einzelne Wahl bleibt beim Aus- und Einschalten des Bereichs erhalten
    const one = setShown(setShown(setShown(all, "akne", false), "symptoms", false), "symptoms", true);
    expect(one.hidden).toEqual(["akne"]);
  });

  it("verschieben bleibt an den Enden stehen", () => {
    expect(moveSection(all, "sex", -1).order).toEqual(["mood", "levels", "symptoms", "sex", "discharge", "note"]);
    expect(moveSection(all, "mood", -1)).toBe(all);
    expect(moveSection(all, "note", 1)).toBe(all);
  });

  it("übersteht Sicherung und Abgleich; alte Stände bekommen den Standard", () => {
    const view_prefs: ViewPrefs = { order: ["sex", "mood", "note", "levels", "symptoms", "discharge"], hidden: ["solo"] };
    const load = (profile: unknown) => {
      const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile, period_days: [], daily_logs: [] });
      return r.ok ? cleanViewPrefs(r.data.profile!.view_prefs) : null;
    };
    expect(load({ view_prefs })).toEqual(view_prefs);
    expect(load({})).toEqual(DEFAULT_VIEW_PREFS);
    expect(profileFromRemote(profileToRemote({ ...DEFAULT_APP_PROFILE, view_prefs }, "u")).view_prefs).toEqual(view_prefs);
    expect(cleanViewPrefs(profileFromRemote(profileToRemote(DEFAULT_APP_PROFILE, "u")).view_prefs)).toEqual(DEFAULT_VIEW_PREFS);
  });
});

describe("Ausblenden löscht nichts", () => {
  it("Kondom bleibt, außer „geschützt“ wird bewusst abgewählt", () => {
    expect(dropStrayCondom(["sex_ungeschuetzt", "kondom"], ["sex_ungeschuetzt", "kondom", "orgasmus"])).toContain("kondom");
    expect(dropStrayCondom(["kondom"], ["kondom", "solo"])).toContain("kondom");
    expect(dropStrayCondom(["sex_geschuetzt", "kondom"], ["kondom", "sex_geschuetzt"])).toContain("kondom");
    expect(dropStrayCondom(["sex_geschuetzt", "kondom"], ["kondom", "sex_ungeschuetzt"])).toEqual(["sex_ungeschuetzt"]);
  });

  it("Tage mit nur Ausgeblendetem gelten in der Anzeige als leer, Pille und Notiz halten sie", () => {
    const bare: DailyLogRow = { ...log, symptoms: [], moods: [], discharge: null, note: null, energy_level: null, pain_level: null, pill_status: null, libido: null, sex_activities: ["kondom"] };
    expect(visibleLogs([bare, log], DEFAULT_VIEW_PREFS).map((l) => l.libido)).toEqual(["high"]);
    expect(visibleLogs([{ ...bare, note: "x" }, { ...bare, pill_status: "taken" }], DEFAULT_VIEW_PREFS)).toHaveLength(2);
  });

  it("ohne eigene Auswahl geht das Feld nicht mit auf den Server (ältere Datenbank ohne die Spalte)", () => {
    expect(profileToRemote(DEFAULT_APP_PROFILE, "u")).not.toHaveProperty("view_prefs");
  });
});

describe("Spiele anzeigen", () => {
  const off = setGamesShown(DEFAULT_VIEW_PREFS, false);

  it("ist an, solange niemand ausschaltet; Unsinn zählt nicht als aus", () => {
    expect(gamesShown(DEFAULT_VIEW_PREFS)).toBe(true);
    for (const v of [undefined, {}, { showGames: true }, { showGames: null }, { showGames: 0 }, { showGames: "false" }]) expect(gamesShown(cleanViewPrefs(v))).toBe(true);
    expect(gamesShown(cleanViewPrefs({ showGames: false }))).toBe(false);
  });

  it("aus und wieder an ergibt den alten Stand", () => {
    expect(gamesShown(off)).toBe(false);
    expect(setGamesShown(off, true)).toEqual(DEFAULT_VIEW_PREFS);
    expect(gamesShown(DEFAULT_VIEW_PREFS)).toBe(true);
  });

  it("bleibt beim Anpassen des Eintragens erhalten und lässt dessen Auswahl stehen", () => {
    const p = moveSection(setShown(off, "sex", false), "sex", -1);
    expect(gamesShown(p)).toBe(false);
    expect(setGamesShown(p, true)).toEqual(moveSection(setShown(DEFAULT_VIEW_PREFS, "sex", false), "sex", -1));
  });

  it("übersteht Speichern, Sicherung und Abgleich", () => {
    expect(cleanViewPrefs(JSON.parse(JSON.stringify(off)))).toEqual(off);
    const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { view_prefs: off }, period_days: [], daily_logs: [] });
    expect(r.ok && r.data.profile!.view_prefs).toEqual(off);
    expect(profileFromRemote(profileToRemote({ ...DEFAULT_APP_PROFILE, view_prefs: off }, "u")).view_prefs).toEqual(off);
  });
});

describe("Notiz im Plus", () => {
  it("kommt bei bestehenden Einstellungen hinten dazu und ist an, die eigene Reihenfolge bleibt", () => {
    const old = cleanViewPrefs({ order: ["sex", "symptoms", "mood", "levels", "discharge"], hidden: ["pain"], showGames: false });
    expect(old).toEqual({ order: ["sex", "symptoms", "mood", "levels", "discharge", "note"], hidden: ["pain"], showGames: false });
    expect(sectionShown(old, "note")).toBe(true);
    expect(moveSection(old, "note", -1).order).toEqual(["sex", "symptoms", "mood", "levels", "note", "discharge"]);
  });

  it("ausgeblendet verschwindet sie nur aus der Anzeige; ein Tag mit nur einer Notiz gilt dann als leer", () => {
    const off = setShown(all, "note", false);
    expect(shownLog(log, off).note).toBeNull();
    expect(log.note).toBe("x");
    const only: DailyLogRow = { date: "2026-12-01", symptoms: [], moods: [], discharge: null, note: "x", updated_at: "" };
    expect(visibleLogs([only], all)).toHaveLength(1);
    expect(visibleLogs([only], off)).toHaveLength(0);
    expect(setShown(off, "note", true)).toEqual(all);
  });
});

describe("Anzeige: Farbe, Wochenstart, Stimmungskarte, Katze", () => {
  it("alte Stände ohne diese Felder: alles wie bisher, nichts kommt dazu", () => {
    for (const v of [undefined, {}, { order: [...SECTIONS], hidden: ["kondom"] }]) {
      const p = cleanViewPrefs(v);
      expect(p).toEqual(DEFAULT_VIEW_PREFS);
      expect([weekStartOf(p), accentOf(p), isOn(p, "showTodayMood"), isOn(p, "showCat")]).toEqual(["mon", "lavender", true, true]);
    }
  });

  it("Unsinn fällt auf den Standard zurück", () => {
    expect(cleanViewPrefs({ weekStart: "sat", accent: "neon", showCat: 0, showTodayMood: "false" })).toEqual(DEFAULT_VIEW_PREFS);
    expect(cleanViewPrefs({ accent: "constructor" })).toEqual(DEFAULT_VIEW_PREFS);
    // Alte Stände und Sicherungen können noch Titel für Kalendertermine enthalten, die es nicht mehr gibt
    expect(cleanViewPrefs({ calTitles: { pill: "Tee" } })).toEqual(DEFAULT_VIEW_PREFS);
  });

  it("umstellen und zurück ergibt den alten Stand", () => {
    expect(setWeekStart(setWeekStart(DEFAULT_VIEW_PREFS, "sun"), "mon")).toEqual(DEFAULT_VIEW_PREFS);
    for (const a of ACCENTS) expect(setAccent(setAccent(DEFAULT_VIEW_PREFS, a), "lavender")).toEqual(DEFAULT_VIEW_PREFS);
    for (const k of ["showCat", "showTodayMood"] as const) {
      expect(isOn(setOn(DEFAULT_VIEW_PREFS, k, false), k)).toBe(false);
      expect(setOn(setOn(DEFAULT_VIEW_PREFS, k, false), k, true)).toEqual(DEFAULT_VIEW_PREFS);
    }
  });

  it("alles zusammen übersteht Eintragen anpassen, Sicherung und Abgleich", () => {
    const p = setOn(setOn(setAccent(setWeekStart(setShown(DEFAULT_VIEW_PREFS, "note", false), "sun"), "sage"), "showCat", false), "showTodayMood", false);
    expect(moveSection(p, "sex", -1)).toMatchObject({ weekStart: "sun", accent: "sage", showCat: false, showTodayMood: false });
    const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { view_prefs: JSON.parse(JSON.stringify(p)) }, period_days: [], daily_logs: [] });
    expect(r.ok && r.data.profile!.view_prefs).toEqual(p);
    expect(profileFromRemote(profileToRemote({ ...DEFAULT_APP_PROFILE, view_prefs: p }, "u")).view_prefs).toEqual(p);
  });
});
