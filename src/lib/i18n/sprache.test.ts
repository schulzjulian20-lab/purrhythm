import { describe, expect, it } from "vitest";
import { makeBackup, parseBackup } from "../backup";
import { buildDemoSnapshot, translateDemoNotes } from "../demo-snapshot";
import { profileFromRemote, profileToRemote } from "../sync";
import { pillReminder } from "../reminders";
import { ApiError, errorResponse } from "../server/admin";
import { DEFAULT_APP_PROFILE } from "../types";
import { dictOf, langFromHeader } from ".";
import { parseLangParam } from "./device";

describe("Sprache", () => {
  it("steht in Sicherung und Abgleich", () => {
    const backup = makeBackup({ ...DEFAULT_APP_PROFILE, language: "en" }, [], []);
    const parsed = parseBackup(JSON.parse(JSON.stringify(backup)));
    expect(parsed.ok && parsed.data.profile?.language).toBe("en");
    expect(profileFromRemote(profileToRemote({ ...DEFAULT_APP_PROFILE, language: "en" }, "u")).language).toBe("en");
  });

  it("alte Sicherungen und Zeilen ohne Sprache bleiben lesbar, Unbekanntes wird verworfen", () => {
    const parsed = parseBackup(makeBackup({ ...DEFAULT_APP_PROFILE }, [], []));
    expect(parsed.ok && parsed.data.profile && "language" in parsed.data.profile).toBe(false);
    expect("language" in profileFromRemote({ language: "fr" })).toBe(false);
    expect(profileToRemote(DEFAULT_APP_PROFILE, "u").language).toBeNull();
  });

  it("Fehlermeldungen der Sicherung folgen der Sprache", () => {
    expect(parseBackup({}, undefined, "en")).toEqual({ ok: false, error: dictOf("en").backup.errors.foreign });
  });

  it("Server-Fehler folgen `Accept-Language`, ohne Angabe Deutsch", async () => {
    expect([langFromHeader(null), langFromHeader("de-AT,de;q=0.9"), langFromHeader("fr-FR")]).toEqual(["de", "de", "en"]);
    const req = new Request("http://localhost/x", { headers: { "accept-language": "en" } });
    expect(await errorResponse(new ApiError(401, "signedOut"), req).json()).toEqual({ error: "Not signed in." });
    expect(await errorResponse(new ApiError(401, "signedOut")).json()).toEqual({ error: "Nicht angemeldet." });
  });

  it("Erinnerungstext folgt der Sprache", () => {
    expect(pillReminder("de").body).toBe("Zeit für deine Pille 💜");
    expect(pillReminder("en").body).toBe("Time for your pill 💜");
  });

  it("Demo-Notizen wechseln mit, eigene Notizen bleiben", () => {
    const de = buildDemoSnapshot("cycle", "2026-12-20", "de");
    const own = { ...de, dailyLogs: [...de.dailyLogs, { ...de.dailyLogs[0], date: "2000-01-01", note: "Mein eigener Satz" }] };
    const en = translateDemoNotes(own, "en");
    const notes = en.dailyLogs.flatMap((l) => (l.note ? [l.note] : []));
    expect(notes).toContain("Mein eigener Satz");
    expect(notes.filter((n) => dictOf("de").demo.notes.includes(n))).toEqual([]);
    expect(notes.length).toBeGreaterThan(1);
  });

  it("URL-Parameter ?lang= erkennt de/en und verwirft anderes", () => {
    expect(parseLangParam("?lang=en")).toBe("en");
    expect(parseLangParam("?demo=pill&lang=DE")).toBe("de");
    expect(parseLangParam("?lang=fr")).toBeNull();
    expect(parseLangParam("")).toBeNull();
  });
});
