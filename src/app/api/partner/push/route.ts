import { readBody } from "@/lib/server/body";
import { parseSubscription } from "@/lib/server/push-endpoint";
import { ApiError, errorResponse, getAdmin } from "@/lib/server/admin";
import { langFromHeader } from "@/lib/i18n";
import { requirePartner } from "@/lib/server/partner-auth";

/** Gerät der Partner-Person für Push anmelden (nur mit Partner-Cookie). */
export async function POST(req: Request) {
  try {
    requirePartner(req);
    const sub = parseSubscription(await readBody(req));
    if (!sub) throw new ApiError(400, "badSubscription");
    const { error } = await getAdmin()
      .from("partner_push_subscriptions")
      .upsert(
        { ...sub, language: langFromHeader(req.headers.get("accept-language")) },
        { onConflict: "endpoint" },
      );
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e, req);
  }
}

export async function DELETE(req: Request) {
  try {
    requirePartner(req);
    const { endpoint } = await readBody(req);
    if (typeof endpoint !== "string" || !endpoint) throw new ApiError(400, "endpointMissing");
    await getAdmin().from("partner_push_subscriptions").delete().eq("endpoint", endpoint);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e, req);
  }
}
