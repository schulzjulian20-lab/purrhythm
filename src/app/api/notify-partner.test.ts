import { afterEach, describe, expect, it, vi } from "vitest";

// Attrappen: weder Supabase noch Telegram noch Web-Push werden erreicht
let userId = "nutzerin";
vi.mock("@/lib/server/partner-auth", () => ({ recipientUserId: () => "nutzerin" }));
const sendPushToPartner = vi.fn(async () => ({ sent: 1, removed: 0, failed: 0 }));
vi.mock("@/lib/server/push", () => ({ sendPushToPartner: () => sendPushToPartner() }));
vi.mock("@/lib/server/admin", () => ({
  ApiError: class extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  },
  getAdmin: () => ({}),
  requireUser: async () => ({ id: userId, email: null }),
  errorResponse: () => Response.json({ error: "x" }, { status: 500 }),
}));

import { POST } from "./notify-partner/route";

describe("/api/notify-partner", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("schickt den Web-Push auch dann, wenn Telegram nicht erreichbar ist", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "attrappe";
    process.env.TELEGRAM_CHAT_ID = "0";
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    const res = await POST(new Request("http://localhost/x", { method: "POST" }));
    expect(res.status).toBe(200);
    expect(sendPushToPartner).toHaveBeenCalledTimes(1);
  });

  it("ein anderes Konto als das eingetragene kann nichts auslösen", async () => {
    userId = "fremd";
    sendPushToPartner.mockClear();
    const res = await POST(new Request("http://localhost/x", { method: "POST" }));
    expect(res.ok).toBe(false);
    expect(sendPushToPartner).not.toHaveBeenCalled();
    userId = "nutzerin";
  });
});
