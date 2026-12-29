import { describe, expect, it } from "vitest";
import { OWN_COLORS, symptomColor } from "@/components/symptom-tone";
import { parseBackup } from "./backup";
import { symptoms } from "./catalog";
import { addOwn, cleanOwn, OWN_MAX, OWN_NAME_MAX, ownId, removeOwn, renameOwn, symptomLabel, type OwnSymptom } from "./own-symptoms";
import { profileFromRemote, profileToRemote } from "./sync";
import { DEFAULT_APP_PROFILE, type DailyLogRow } from "./types";
import { addSymptom, cleanViewPrefs, DEFAULT_VIEW_PREFS, removeSymptom, sectionItems, sectionShown, setShown, shownLog } from "./view-prefs";

const id = (n: number) => ownId(`0000000${n}-aaaa-bbbb`);
const many = (n: number) => Array.from({ length: n }).reduce<OwnSymptom[]>((o, _, i) => addOwn(o, `Eigenes ${i}`, id(i)).own, []);

describe("Eigene Symptome", () => {
  it("anlegen: Name bereinigt, jede Farbe nur einmal, auch nicht die eines mitgelieferten", () => {
    const own = many(OWN_MAX);
    const colors = [...own.map((o) => symptomColor(o.id, own)), ...symptoms().map((s) => symptomColor(s.id)), symptomColor("unbekannt")];
    expect(new Set(colors).size).toBe(colors.length);
    expect(OWN_COLORS).toHaveLength(OWN_MAX);
    expect(addOwn([], "  Migräne\n mit   Aura ", id(1)).own[0].name).toBe("Migräne mit Aura");
    expect(addOwn([], "x".repeat(60), id(1)).own[0].name).toHaveLength(OWN_NAME_MAX);
  });

  it("leer oder voll: nichts wird angelegt", () => {
    expect(addOwn([], "   ", id(1))).toEqual({ own: [], id: null });
    const own = many(OWN_MAX);
    expect(addOwn(own, "Neu", id(9))).toEqual({ own, id: null });
  });

  it("gibt es den Namen schon, wird das vorhandene Symptom genommen", () => {
    expect(addOwn([], "krämpfe", id(1))).toEqual({ own: [], id: "kraempfe" });
    expect(addOwn([], "Cramps", id(1)).id).toBe("kraempfe");
    const one = addOwn([], "Migräne", id(1)).own;
    expect(addOwn(one, "MIGRÄNE", id(2))).toEqual({ own: one, id: id(1) });
  });

  it("entfernen: benutzt bleibt der Name für alte Tage, neu angelegt kommt dieselbe ID zurück", () => {
    const one = addOwn([], "Migräne", id(1)).own;
    expect(removeOwn(one, id(1), false)).toEqual([]);
    const gone = removeOwn(one, id(1), true);
    expect(symptomLabel(id(1), gone, "de")).toBe("Migräne");
    expect(addOwn(gone, "migräne", id(2))).toMatchObject({ id: id(1), own: [{ name: "migräne" }] });
    // Hat inzwischen ein anderes die Farbe übernommen, gibt es beim Zurückholen eine freie
    const full = removeOwn(many(OWN_MAX), id(0), true);
    const swapped = addOwn(full, "Neu", id(9)).own;
    expect(new Set(swapped.filter((o) => !o.gone).map((o) => o.color)).size).toBe(OWN_MAX);
    const back = addOwn(removeOwn(swapped, id(1), true), "Eigenes 0", id(8)).own.filter((o) => !o.gone);
    expect(new Set(back.map((o) => o.color)).size).toBe(back.length);
  });

  it("umbenennen: leer oder doppelt ändert nichts", () => {
    const own = many(2);
    expect(renameOwn(own, id(0), " Neu ")[0].name).toBe("Neu");
    for (const n of ["", "eigenes 1", "Krämpfe"]) expect(renameOwn(own, id(0), n)).toEqual(own);
  });

  it("ohne Namensliste bleibt ein Eintrag lesbar statt einer ID", () => {
    expect(symptomLabel(id(1), [], "de")).toBe("Eigenes Symptom");
    expect(symptomLabel("kraempfe", [], "en")).toBe("Cramps");
  });

  it("kaputte Angaben werden aussortiert", () => {
    expect(cleanOwn("x")).toEqual([]);
    expect(cleanOwn([null, 3, { id: "kraempfe", name: "x" }, { id: id(1), name: " " }, { id: id(1), name: "A", color: 99 }, { id: id(1), name: "B" }])).toEqual([{ id: id(1), name: "A", color: 0 }]);
  });
});

describe("Eigene Symptome in den Einstellungen", () => {
  const log = { date: "2026-12-27", symptoms: ["akne", id(1)], moods: [] } as unknown as DailyLogRow;
  const p = addSymptom(DEFAULT_VIEW_PREFS, "Migräne", id(1)).prefs;

  it("ausblenden und entfernen lassen den Eintrag unberührt", () => {
    expect(sectionItems(p, "symptoms")).toContain(id(1));
    expect(shownLog(log, p).symptoms).toEqual(["akne", id(1)]);
    const hidden = setShown(p, id(1), false);
    expect(cleanViewPrefs(JSON.parse(JSON.stringify(hidden)))).toEqual(hidden);
    expect(shownLog(log, hidden).symptoms).toEqual(["akne"]);
    // Entfernt, aber benutzt: im Verlauf weiter da, im Plus nicht mehr
    const gone = removeSymptom(hidden, id(1), true);
    expect(shownLog(log, gone).symptoms).toEqual(["akne", id(1)]);
    expect(sectionItems(gone, "symptoms")).not.toContain(id(1));
  });

  it("alles Mitgelieferte aus: das eigene hält den Bereich offen; Anlegen macht sichtbar", () => {
    const own = symptoms().reduce((x, s) => setShown(x, s.id, false), p);
    expect(sectionShown(own, "symptoms")).toBe(true);
    const off = setShown(setShown(own, id(1), false), "symptoms", false);
    expect(sectionShown(addSymptom(off, "migräne", id(2)).prefs, "symptoms")).toBe(true);
  });

  it("übersteht Sicherung und Abgleich", () => {
    const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { view_prefs: p }, period_days: [], daily_logs: [{ date: log.date, symptoms: log.symptoms, moods: [] }] });
    expect(r.ok && r.data.profile!.view_prefs).toEqual(p);
    expect(r.ok && r.data.daily_logs[0].symptoms).toEqual(log.symptoms);
    expect(profileFromRemote(profileToRemote({ ...DEFAULT_APP_PROFILE, view_prefs: p }, "u")).view_prefs).toEqual(p);
  });
});

it("übernommene Farbe: das entfernte Symptom wird neutral statt doppelt", () => {
  const own = addOwn(removeOwn(many(OWN_MAX), id(0), true), "Neu", id(9)).own;
  expect(symptomColor(id(9), own)).toBe(OWN_COLORS[0]);
  expect(symptomColor(id(0), own)).toBe(symptomColor("unbekannt"));
});
