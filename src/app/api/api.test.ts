import { beforeEach, describe, expect, it } from "vitest";
import { POST as partnerLogin } from "./partner/login/route";
import { POST as partnerNote, GET as partnerNotes } from "./partner/note/route";
import { GET as cron } from "./cron/reminders/route";
import { POST as subscribe } from "./push/subscribe/route";
import { POST as pushTest } from "./push/test/route";

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/x", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("API-Routen (ohne Backend)", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_PARTNER_ENABLED = "1";
    process.env.PARTNER_SECRET = "ein-langes-geheimwort";
    process.env.PARTNER_RECIPIENT_USER_ID = "00000000-0000-4000-8000-000000000001";
    process.env.CRON_SECRET = "cron-geheim";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("Partner-Login: falsches Wort 401, richtiges setzt HttpOnly-Cookie", async () => {
    expect((await partnerLogin(json({ secret: "nein" }))).status).toBe(401);
    const ok = await partnerLogin(json({ secret: "ein-langes-geheimwort" }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("set-cookie")).toMatch(/cycle_partner=.+HttpOnly/);
  });

  it("Zettel senden/lesen nur mit Partner-Cookie", async () => {
    expect((await partnerNote(json({ message: "Hallo" }))).status).toBe(401);
    expect((await partnerNotes(new Request("http://localhost/x"))).status).toBe(401);
  });

  it("Zettel mit Cookie, aber ohne Backend → 503 statt Absturz; leere Nachricht → 400", async () => {
    const cookie = (await partnerLogin(json({ secret: "ein-langes-geheimwort" }))).headers.get("set-cookie")!.split(";")[0];
    expect((await partnerNote(json({ message: "   " }, { cookie }))).status).toBe(400);
    expect((await partnerNote(json({ message: "Hallo" }, { cookie }))).status).toBe(503);
  });

  it("Partner-Funktion ist ohne Schalter oder ohne feste Empfänger-ID aus", async () => {
    delete process.env.PARTNER_RECIPIENT_USER_ID;
    expect((await partnerLogin(json({ secret: "ein-langes-geheimwort" }))).status).toBe(404);
    process.env.PARTNER_RECIPIENT_USER_ID = "00000000-0000-4000-8000-000000000001";
    delete process.env.NEXT_PUBLIC_PARTNER_ENABLED;
    expect((await partnerLogin(json({ secret: "ein-langes-geheimwort" }))).status).toBe(404);
  });

  it("Cron verlangt CRON_SECRET", async () => {
    expect((await cron(new Request("http://localhost/x"))).status).toBe(401);
    expect((await cron(new Request("http://localhost/x", { headers: { authorization: "Bearer falsch" } }))).status).toBe(401);
  });

  it("Push-Routen verlangen eine Anmeldung", async () => {
    expect((await subscribe(json({ endpoint: "https://x" }))).status).toBe(401);
    expect((await pushTest(new Request("http://localhost/x", { method: "POST" }))).status).toBe(401);
  });
});
