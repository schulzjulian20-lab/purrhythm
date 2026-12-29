import { beforeEach, describe, expect, it, vi } from "vitest";

const sendNotification = vi.fn();
vi.mock("web-push", () => ({ setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => sendNotification(...a) }));

import { sendPushToUser } from "./push";

function fakeAdmin(subs: { id: string; endpoint: string; p256dh: string; auth: string }[]) {
  const deleted: string[] = [];
  const admin = {
    from: () => ({
      select: () => ({ eq: async () => ({ data: subs, error: null }) }),
      delete: () => ({ eq: async (_: string, id: string) => (deleted.push(id), { error: null }) }),
    }),
  };
  return { admin: admin as never, deleted };
}

describe("sendPushToUser", () => {
  beforeEach(() => {
    sendNotification.mockReset();
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";
  });

  it("verschickt den JSON-Payload an jedes Gerät", async () => {
    sendNotification.mockResolvedValue({});
    const { admin } = fakeAdmin([
      { id: "1", endpoint: "https://push.example/a", p256dh: "k1", auth: "a1" },
      { id: "2", endpoint: "https://push.example/b", p256dh: "k2", auth: "a2" },
    ]);
    const res = await sendPushToUser(admin, "u1", { title: "Kleiner Zettel von dir 💜", body: "Für dich", tag: "t" });
    expect(res).toEqual({ sent: 2, removed: 0, failed: 0 });
    const [sub, body] = sendNotification.mock.calls[0];
    expect(sub).toEqual({ endpoint: "https://push.example/a", keys: { p256dh: "k1", auth: "a1" } });
    expect(JSON.parse(body as string)).toEqual({ title: "Kleiner Zettel von dir 💜", body: "Für dich", tag: "t" });
  });

  it("räumt abgelaufene Anmeldungen (410) auf und zählt andere Fehler", async () => {
    sendNotification
      .mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }))
      .mockRejectedValueOnce(Object.assign(new Error("boom"), { statusCode: 500 }));
    const { admin, deleted } = fakeAdmin([
      { id: "1", endpoint: "https://push.example/a", p256dh: "k", auth: "a" },
      { id: "2", endpoint: "https://push.example/b", p256dh: "k", auth: "a" },
    ]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await sendPushToUser(admin, "u1", { title: "x", body: "y" });
    expect(res).toEqual({ sent: 0, removed: 1, failed: 1 });
    expect(deleted).toEqual(["1"]);
  });
});
