import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetFakeDB } from "../../test/fake-idb";

vi.mock("idb", async () => await import("../../test/fake-idb"));

import {
  clearLocalData,
  loadSnapshot,
  mergeDailyLog,
  mergeNote,
  mergePeriodDays,
  mergeProfile,
  patchPeriodDayRows,
  putNote,
  replaceLocalData,
} from "./db";
import { cleanViewPrefs, setGamesShown, setShown } from "./view-prefs";

/** Ein Tab merkt sich beim Laden nur die Datengeneration; alles andere liest er beim Schreiben neu. */
const openTab = async () => (await loadSnapshot()).epoch;

describe("B1: zwei Tabs", () => {
  beforeEach(async () => {
    resetFakeDB();
  });

  it("Profil: jeder Tab ändert nur seine Felder", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergeProfile(a, { display_name: "TabAName" }, false);
    await mergeProfile(b, { theme_mode: "light" }, false);
    const { profile } = await loadSnapshot();
    expect(profile?.display_name).toBe("TabAName");
    expect(profile?.theme_mode).toBe("light");
  });

  it("verschachtelte Einstellungen werden auf dem aktuellen Stand berechnet", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergeProfile(a, (p) => ({ reminder_prefs: { ...p.reminder_prefs, time: "07:15" } }), false);
    await mergeProfile(b, (p) => ({ reminder_prefs: { ...p.reminder_prefs, pmsHint: false } }), false);
    expect((await loadSnapshot()).profile?.reminder_prefs).toMatchObject({ time: "07:15", pmsHint: false });
  });

  it("Spiele ausblenden: bleibt auf dem Gerät gespeichert und überschreibt keine Auswahl aus dem anderen Tab", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergeProfile(a, (p) => ({ view_prefs: setShown(cleanViewPrefs(p.view_prefs), "sex", false) }), false);
    await mergeProfile(b, (p) => ({ view_prefs: setGamesShown(cleanViewPrefs(p.view_prefs), false) }), false);
    expect((await loadSnapshot()).profile?.view_prefs).toMatchObject({ hidden: ["kondom", "sex"], showGames: false });
  });

  it("Tageseintrag: Stimmung aus Tab B lässt das Symptom aus Tab A stehen", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergeDailyLog(a, "2026-12-26", { symptoms: ["kopfschmerzen"] }, false);
    await mergeDailyLog(b, "2026-12-26", { moods: ["strahlend"] }, false);
    const [log] = (await loadSnapshot()).dailyLogs;
    expect(log.symptoms).toEqual(["kopfschmerzen"]);
    expect(log.moods).toEqual(["strahlend"]);
  });

  it("Periodentage: Angaben am Tag bleiben, wenn der andere Tab die Stärke ändert", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergePeriodDays(a, ["2026-12-01"], "medium", false);
    await patchPeriodDayRows(a, ["2026-12-01"], { counts_as_period: true }, false);
    await mergePeriodDays(b, ["2026-12-01"], "heavy", false);
    await mergePeriodDays(b, ["2026-12-02"], "light", false);
    const { periodDays } = await loadSnapshot();
    expect(periodDays.map((d) => [d.date, d.flow_intensity, d.counts_as_period])).toEqual([
      ["2026-12-01", "heavy", true],
      ["2026-12-02", "light", undefined],
    ]);
  });

  it("nach „Alle Daten löschen“ schreibt ein alter Tab nichts zurück", async () => {
    const a = await openTab();
    await mergeProfile(a, { display_name: "Alt", onboarding_completed: true }, false);
    await mergePeriodDays(a, ["2026-12-01"], "medium", false);
    await putNote({ id: "n1", message: "x", sticker: null, is_read: false, read_at: null, reacted: false, created_at: "2026-12-01T00:00:00Z" });
    const b = await openTab();
    await clearLocalData();
    expect(await mergeProfile(b, { theme_mode: "light" }, false)).toBeNull();
    expect(await mergeDailyLog(b, "2026-12-26", { moods: ["strahlend"] }, false)).toBeNull();
    expect(await mergePeriodDays(b, ["2026-12-02"], "medium", false)).toBe(false);
    expect(await patchPeriodDayRows(b, ["2026-12-01"], { counts_as_period: true }, false)).toBe(false);
    expect(await mergeNote(b, "n1", { is_read: true }, false)).toBe(false);
    expect(await replaceLocalData({ profile: null, periodDays: [{ date: "2026-12-03", flow_intensity: "light", created_at: "x" }], dailyLogs: [] }, b)).toBe(false);
    const after = await loadSnapshot();
    expect(after).toMatchObject({ profile: null, periodDays: [], dailyLogs: [], notes: [] });
    // Ein neu geladener Tab schreibt wieder ganz normal
    expect(await mergePeriodDays(await openTab(), ["2026-12-04"], "medium", false)).toBe(true);
  });

  it("die Sicherung aus Tab A überschreibt ein alter Tab B nicht mit seinem Stand", async () => {
    const a = await openTab();
    const b = await openTab();
    await mergeProfile(a, { display_name: "Vorher" }, false);
    const current = (await loadSnapshot()).profile!;
    await replaceLocalData({ profile: { ...current, display_name: "Aus der Sicherung" }, periodDays: [], dailyLogs: [] }, a);
    await mergeProfile(b, { avg_cycle_length: 31 }, false);
    expect((await loadSnapshot()).profile).toMatchObject({ display_name: "Aus der Sicherung", avg_cycle_length: 31 });
  });
});
