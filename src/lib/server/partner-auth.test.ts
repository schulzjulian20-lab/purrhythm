import { beforeEach, describe, expect, it } from "vitest";
import { checkSecret, hasPartnerSession, PARTNER_COOKIE, recipientUserId, requirePartner, sessionCookie } from "./partner-auth";

describe("Partner-Zugang", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_PARTNER_ENABLED = "1";
    process.env.PARTNER_SECRET = "ein-langes-geheimwort";
    process.env.PARTNER_RECIPIENT_USER_ID = "00000000-0000-4000-8000-000000000001";
  });

  it("prüft das Geheimwort", () => {
    expect(checkSecret("ein-langes-geheimwort")).toBe(true);
    expect(checkSecret("falsch")).toBe(false);
  });

  it("Cookie aus dem Login wird akzeptiert, ein fremdes nicht", () => {
    const header = sessionCookie().split(";")[0];
    expect(hasPartnerSession(header)).toBe(true);
    expect(hasPartnerSession(`${PARTNER_COOKIE}=abc`)).toBe(false);
    expect(hasPartnerSession(null)).toBe(false);
    expect(() => requirePartner(new Request("http://x", { headers: { cookie: `${PARTNER_COOKIE}=abc` } }))).toThrow();
  });

  it("ohne gesetztes Secret ist niemand drin", () => {
    delete process.env.PARTNER_SECRET;
    expect(hasPartnerSession(`${PARTNER_COOKIE}=irgendwas`)).toBe(false);
  });

  it("Cookie ist HttpOnly und SameSite=Strict", () => {
    expect(sessionCookie()).toMatch(/HttpOnly/);
    expect(sessionCookie()).toMatch(/SameSite=Strict/);
  });

  it("ohne feste Empfänger-ID gibt es keinen Ersatz-Empfänger", () => {
    delete process.env.PARTNER_RECIPIENT_USER_ID;
    expect(() => recipientUserId()).toThrow();
  });
});
