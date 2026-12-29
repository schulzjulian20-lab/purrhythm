import { readBody } from "@/lib/server/body";
import { parseSubscription } from "@/lib/server/push-endpoint";
import { ApiError, errorResponse, getAdmin, requireUser } from "@/lib/server/admin";

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const sub = parseSubscription(await readBody(req));
    if (!sub) throw new ApiError(400, "badSubscription");
    const { error } = await getAdmin()
      .from("push_subscriptions")
      .upsert(
        { user_id: user.id, ...sub },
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
    const user = await requireUser(req);
    const { endpoint } = await readBody(req);
    if (typeof endpoint !== "string" || !endpoint) throw new ApiError(400, "endpointMissing");
    await getAdmin().from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", endpoint);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e, req);
  }
}
