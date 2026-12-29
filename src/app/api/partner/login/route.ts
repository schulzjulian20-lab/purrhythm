import { ApiError, errorResponse } from "@/lib/server/admin";
import { checkSecret, partnerEnabled, sessionCookie } from "@/lib/server/partner-auth";

const WINDOW_MS = 15 * 60_000;
const PER_ADDRESS = 8;
/** Die Absenderadresse kann ein Client frei setzen: deshalb zählt zusätzlich alles zusammen. */
const OVERALL = 30;
const MAX_ADDRESSES = 500;

const attempts = new Map<string, { n: number; t: number }>();
let overall = { n: 0, t: 0 };

export async function POST(req: Request) {
  try {
    // Einfache Bremse gegen Raten (pro Instanz, reicht für eine private App)
    if (!partnerEnabled()) throw new ApiError(404, "partnerOff");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
    const a = attempts.get(ip);
    if (Date.now() - overall.t >= WINDOW_MS) overall = { n: 0, t: Date.now() };
    if (overall.n >= OVERALL || (a && Date.now() - a.t < WINDOW_MS && a.n >= PER_ADDRESS)) throw new ApiError(429, "tooMany");
    const body = (await req.json().catch(() => null)) as { secret?: unknown } | null;
    const secret = body?.secret;
    if (typeof secret !== "string") throw new ApiError(400, "secretMissing");
    if (!checkSecret(secret)) {
      const fresh = !a || Date.now() - a.t >= WINDOW_MS;
      overall.n++;
      // Liste deckeln: der älteste Eintrag fällt heraus
      if (!a && attempts.size >= MAX_ADDRESSES) attempts.delete(attempts.keys().next().value as string);
      attempts.set(ip, { n: fresh ? 1 : a.n + 1, t: fresh ? Date.now() : a.t });
      throw new ApiError(401, "secretWrong");
    }
    attempts.delete(ip);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookie() },
    });
  } catch (e) {
    return errorResponse(e, req);
  }
}
