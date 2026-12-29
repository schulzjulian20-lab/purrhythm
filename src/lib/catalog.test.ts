import { describe, expect, it } from "vitest";
import { cleanLibido, cleanSexActivities, labelFor, reportLabelFor, toggleSexActivity } from "./catalog";
import { dailyLogFromRemote } from "./sync";

describe("Sex & Lust im Katalog", () => {
  it("geschützt und ungeschützt schließen sich aus, alles andere kombiniert sich frei", () => {
    let l: string[] = [];
    l = toggleSexActivity(l, "sex_geschuetzt");
    l = toggleSexActivity(l, "kondom");
    expect(l).toEqual(["sex_geschuetzt", "kondom"]);
    l = toggleSexActivity(l, "sex_ungeschuetzt");
    expect(l).toEqual(["kondom", "sex_ungeschuetzt"]);
    l = toggleSexActivity(l, "sex_ungeschuetzt");
    expect(l).toEqual(["kondom"]);
    expect(toggleSexActivity(["orgasmus"], "solo")).toEqual(["orgasmus", "solo"]);
  });

  it("cleanSexActivities: nur bekannte IDs, ohne Dubletten, Katalog-Reihenfolge", () => {
    expect(cleanSexActivities(["orgasmus", "kondom", "orgasmus", "x"])).toEqual(["kondom", "orgasmus"]);
    expect(cleanSexActivities(null)).toEqual([]);
    expect(cleanSexActivities(undefined)).toEqual([]);
    expect(cleanSexActivities(["sex_geschuetzt", "sex_ungeschuetzt"])).toEqual(["sex_ungeschuetzt"]);
  });

  it("cleanLibido akzeptiert nur low/normal/high", () => {
    expect(cleanLibido("low")).toBe("low");
    expect(cleanLibido("high")).toBe("high");
    expect(cleanLibido("viel")).toBeNull();
    expect(cleanLibido(null)).toBeNull();
    expect(cleanLibido(undefined)).toBeNull();
  });

  it("Labels für Anzeige und Arzt-Bericht", () => {
    expect(labelFor("sex_geschuetzt")).toBe("Geschützter Sex");
    expect(reportLabelFor("sex_geschuetzt")).toBe("Geschützter Geschlechtsverkehr");
    expect(reportLabelFor("sex_ungeschuetzt")).toBe("Ungeschützter Geschlechtsverkehr");
    expect(reportLabelFor("kondom")).toBe("Kondom verwendet");
    expect(reportLabelFor("solo")).toBe("Masturbation");
    expect(reportLabelFor("orgasmus")).toBe("Orgasmus");
  });

  it("Serverzeile ohne die neuen Spalten (alter Stand) wird zu leeren Werten", () => {
    const row = { date: "2026-12-01", symptoms: [], moods: [], updated_at: "2026-12-01T00:00:00Z" };
    expect(dailyLogFromRemote(row)).toMatchObject({ sex_activities: [], libido: null });
    expect(dailyLogFromRemote({ ...row, sex_activities: ["kondom"], libido: "normal" })).toMatchObject({
      sex_activities: ["kondom"],
      libido: "normal",
    });
  });
});
