import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "./admin";

export const PARTNER_COOKIE = "cycle_partner";
const MAX_AGE = 60 * 60 * 24 * 180;

function secret(): string {
  if (!partnerEnabled()) throw new ApiError(404, "partnerOff");
  const s = process.env.PARTNER_SECRET;
  return s as string;
}

function sign(): string {
  return createHmac("sha256", secret()).update("cycle-partner-v1").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkSecret(input: string): boolean {
  return safeEqual(input, secret());
}

export function sessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${PARTNER_COOKIE}=${sign()}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Strict${secure}`;
}

function cookieValue(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === PARTNER_COOKIE) return v.join("=");
  }
  return null;
}

export function hasPartnerSession(cookieHeader: string | null): boolean {
  try {
    const v = cookieValue(cookieHeader);
    return Boolean(v) && safeEqual(v as string, sign());
  } catch {
    return false;
  }
}

export function requirePartner(req: Request): void {
  if (!hasPartnerSession(req.headers.get("cookie"))) throw new ApiError(401, "noAccess");
}

/** Partner-Funktion nur, wenn sie ausdrücklich eingeschaltet ist UND Geheimwort und Empfänger feststehen. */
export function partnerEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_PARTNER_ENABLED === "1" &&
    (process.env.PARTNER_SECRET?.length ?? 0) >= 8 &&
    Boolean(process.env.PARTNER_RECIPIENT_USER_ID?.trim())
  );
}

/**
 * Konto, das Zettel bekommt. Bewusst ohne Ersatzwahl: ohne feste ID ist die Funktion aus,
 * sonst könnte ein Zettel bei einem fremden Konto landen.
 */
export function recipientUserId(): string {
  const id = process.env.PARTNER_RECIPIENT_USER_ID?.trim();
  if (!partnerEnabled() || !id) throw new ApiError(404, "partnerOff");
  return id;
}
