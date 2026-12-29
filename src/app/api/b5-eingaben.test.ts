import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: string[] = [];
vi.mock("web-push", () => ({ setVapidDetails: vi.fn(), sendNotification: async (s: { endpoint: string }) => void sent.push(s.endpoint) }));
const writes: unknown[] = [];
vi.mock("@/lib/server/admin", async (original) => ({
  ...(await original<typeof import("@/lib/server/admin")>()),
  requireUser: async () => ({ id: "u1", email: null }),
  getAdmin: () => ({
    from: () => ({
      upsert: async (row: unknown) => (writes.push(row), { error: null }),
      delete: () => ({ eq: () => ({ eq: async () => ({ error: null }), then: (r: (v: unknown) => void) => r({ error: null }) }) }),
    }),
  }),
}));

import { sendPushToUser } from "@/lib/server/push";
import { validPushEndpoint } from "@/lib/server/push-endpoint";
import { POST as login } from "./partner/login/route";
import { POST as note } from "./partner/note/route";
import { DELETE as partnerDelete, POST as partnerPush } from "./partner/push/route";
import { DELETE as unsubscribe, POST as subscribe } from "./push/subscribe/route";

const BAD = [
  "http://push.example.com/x",
  "https://localhost/x",
  "https://datenbank/x",
  "https://a.localhost/x",
  "https://127.0.0.1/x",
  "https://2130706433/x",
  "https://[::1]/x",
  "https://drucker.local/x",
  "https://db.internal./x",
  "https://user:pass@push.example.com/x",
  `https://push.example.com/${"a".repeat(1100)}`,
  "kein url",
];

const post = (body: string, cookie = "") => new Request("http://localhost/x", { method: "POST", headers: cookie ? { cookie } : {}, body });
const sub = (endpoint: string) => JSON.stringify({ endpoint, keys: { p256dh: "a", auth: "b" } });

describe("B5: Eingaben der API", () => {
  let cookie = "";
  beforeEach(async () => {
    writes.length = sent.length = 0;
    vi.stubEnv("NEXT_PUBLIC_PARTNER_ENABLED", "1");
    vi.stubEnv("PARTNER_SECRET", "geheim-geheim");
    vi.stubEnv("PARTNER_RECIPIENT_USER_ID", "00000000-0000-4000-8000-000000000001");
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
    cookie = (await login(post('{"secret":"geheim-geheim"}'))).headers.get("set-cookie")!.split(";")[0];
  });

  it("kaputtes JSON und falsche Typen ergeben 400", async () => {
    for (const body of ["{broken", "null", "[1]", '{"endpoint":5,"keys":{"p256dh":"a","auth":"b"}}', '{"endpoint":"https://push.example.com/x","keys":{"p256dh":1,"auth":"b"}}']) {
      for (const route of [subscribe, unsubscribe, partnerPush, partnerDelete]) {
        const res = await route(post(body, cookie));
        // DELETE liest nur die Adresse: falsche Schlüssel sind dort egal
        if ((route === unsubscribe || route === partnerDelete) && body.includes("https://")) continue;
        expect(res.status, body).toBe(400);
      }
    }
    for (const body of ["{broken", "null", '{"message":12345}', '{"message":["x"]}', '{"message":"Hallo","sticker":5}']) {
      expect((await note(post(body, cookie))).status, body).toBe(400);
    }
    expect(writes).toEqual([]);
  });

  it("nur öffentliche https-Adressen werden gespeichert", async () => {
    for (const endpoint of BAD) {
      expect(validPushEndpoint(endpoint), endpoint).toBe(false);
      expect((await subscribe(post(sub(endpoint)))).status, endpoint).toBe(400);
      expect((await partnerPush(post(sub(endpoint), cookie))).status, endpoint).toBe(400);
    }
    expect(writes).toEqual([]);
    expect((await subscribe(post(sub("https://fcm.googleapis.com/fcm/send/abc")))).status).toBe(200);
  });

  it("auch direkt vor dem Senden wird geprüft", async () => {
    const removed: string[] = [];
    const admin = {
      from: () => ({
        select: () => ({ eq: async () => ({ data: [{ id: "1", endpoint: "https://127.0.0.1/x", p256dh: "a", auth: "b" }], error: null }) }),
        delete: () => ({ eq: async (_: string, id: string) => (removed.push(id), { error: null }) }),
      }),
    };
    expect(await sendPushToUser(admin as never, "u1", { title: "t", body: "b" })).toEqual({ sent: 0, removed: 1, failed: 0 });
    expect(sent).toEqual([]);
    expect(removed).toEqual(["1"]);
  });
});
