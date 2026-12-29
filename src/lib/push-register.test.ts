import { afterEach, describe, expect, it, vi } from "vitest";
import { detectPushSupport, subscribeAndRegister } from "./push-register";

/** Browser-Attrappe: merkt sich, ob nach dem Versuch noch ein Abo existiert. */
function fakeRegistration() {
  let sub: object | null = null;
  const make = () => ({ toJSON: () => ({ endpoint: "https://push.invalid/1" }), unsubscribe: async () => !(sub = null) });
  const reg = {
    pushManager: {
      getSubscription: async () => sub,
      subscribe: async () => (sub = make()),
    },
  } as unknown as ServiceWorkerRegistration;
  return { reg, active: () => sub !== null };
}

const key = new Uint8Array(new ArrayBuffer(1));

describe("subscribeAndRegister", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("behält das Abo, wenn der Server es gespeichert hat", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ ok: true }));
    const b = fakeRegistration();
    await subscribeAndRegister(b.reg, key, "/api/push/subscribe");
    expect(b.active()).toBe(true);
  });

  // Ein übrig gebliebenes Abo ließe die App „aktiv“ anzeigen, obwohl der Server nichts schicken kann
  it.each([
    ["der Server ablehnt", async () => Response.json({ error: "Unerwarteter Fehler." }, { status: 500 })],
    [
      "das Netz weg ist",
      async () => {
        throw new TypeError("Load failed");
      },
    ],
  ])("verwirft das Abo wieder, wenn %s", async (_, fetchStub) => {
    vi.stubGlobal("fetch", fetchStub);
    const b = fakeRegistration();
    await expect(subscribeAndRegister(b.reg, key, "/api/push/subscribe")).rejects.toThrow();
    expect(b.active()).toBe(false);
  });
});

describe("detectPushSupport", () => {
  afterEach(() => vi.unstubAllGlobals());

  const at = (userAgent: string, maxTouchPoints: number, standalone = false) => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: standalone }), PushManager: {}, Notification: {} });
    vi.stubGlobal("Notification", { permission: "default" });
    vi.stubGlobal("navigator", { userAgent, maxTouchPoints, serviceWorker: {} });
    return detectPushSupport();
  };
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1";

  it("erkennt auch ein iPad, das sich als Mac meldet", () => {
    expect(at(mac, 5)).toEqual({ state: "needs-install", standalone: false });
    expect(at(mac, 5, true)).toEqual({ state: "default", standalone: true });
    expect(at(mac, 0)).toEqual({ state: "default", standalone: false });
  });
});
