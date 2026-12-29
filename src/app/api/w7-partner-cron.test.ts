import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("web-push", () => ({ setVapidDetails: vi.fn(), sendNotification: vi.fn() }));
vi.mock("@/lib/server/admin", async (original) => ({
  ...(await original<typeof import("@/lib/server/admin")>()),
  getAdmin: () => ({
    from: (table: string) => {
      if (table === "love_notes") return { insert: () => ({ select: () => ({ single: async () => ({ data: { id: "n1" }, error: null }) }) }) };
      // Push-Anmeldungen: die Datenbank antwortet mit einem internen Fehlertext
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }), then: (r: (v: unknown) => void) => r({ data: null, error: { message: "relation secret_table does not exist" } }) }) }) };
    },
  }),
}));

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/x", { method: "POST", headers, body: JSON.stringify(body) });

describe("W7: Partner-Login, Zettel und Cron", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_PARTNER_ENABLED", "1");
    vi.stubEnv("PARTNER_SECRET", "geheim-geheim");
    vi.stubEnv("PARTNER_RECIPIENT_USER_ID", "00000000-0000-4000-8000-000000000001");
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
  });

  it("wechselnde Absenderadressen umgehen die Bremse nicht", async () => {
    const { POST } = await import("./partner/login/route");
    const statuses: number[] = [];
    for (let i = 0; i < 40; i++) statuses.push((await POST(post({ secret: "falsch" }, { "x-forwarded-for": `10.0.0.${i}` }))).status);
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(statuses.at(-1)).toBe(429);
  });

  it("abgeschaltet antwortet immer 404", async () => {
    vi.stubEnv("NEXT_PUBLIC_PARTNER_ENABLED", "");
    const { POST } = await import("./partner/login/route");
    expect((await POST(post({}))).status).toBe(404);
  });

  it("ein Push-Fehler verrät nichts Internes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST: login } = await import("./partner/login/route");
    const { POST: note } = await import("./partner/note/route");
    const cookie = (await login(post({ secret: "geheim-geheim" }))).headers.get("set-cookie")!.split(";")[0];
    const res = await note(post({ message: "Hallo" }, { cookie }));
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("secret_table");
    expect(JSON.parse(text).push.error).toBeTruthy();
  });

  it("das Cron-Geheimnis wird zeitkonstant verglichen", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync("src/app/api/cron/reminders/route.ts", "utf8"));
    expect(source).toContain("safeEqual(");
  });
});
