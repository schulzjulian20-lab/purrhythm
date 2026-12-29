import { ApiError, errorResponse, getAdmin, requireUser } from "@/lib/server/admin";
import { sendPushToUser } from "@/lib/server/push";
import { APP_NAME } from "@/lib/brand";
import { dictOf, langFromHeader } from "@/lib/i18n";

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const result = await sendPushToUser(getAdmin(), user.id, {
      title: `${APP_NAME} 🌙`,
      body: dictOf(langFromHeader(req.headers.get("accept-language"))).serverPush.test,
      tag: "cycle-test",
    });
    if (result.sent === 0) {
      throw new ApiError(404, "noDevice");
    }
    return Response.json({ ok: true, ...result });
  } catch (e) {
    return errorResponse(e, req);
  }
}
