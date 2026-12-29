import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("K5: Partner-Login mit unbrauchbarem Geheimwort", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("antwortet 400 oder 401, nie 500", async () => {
    vi.stubEnv("NEXT_PUBLIC_PARTNER_ENABLED", "1");
    vi.stubEnv("PARTNER_SECRET", "geheim-geheim");
    vi.stubEnv("PARTNER_RECIPIENT_USER_ID", "00000000-0000-4000-8000-000000000001");
    const { POST } = await import("./partner/login/route");
    for (const body of ['{"secret":12345678}', '{"secret":["x"]}', '{"secret":{}}', "null", "kein json"]) {
      const res = await POST(new Request("http://x/api/partner/login", { method: "POST", body }));
      expect([400, 401], body).toContain(res.status);
    }
  });
});
