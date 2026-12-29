import { readBody } from "@/lib/server/body";
import { ApiError, errorResponse, getAdmin } from "@/lib/server/admin";
import { recipientUserId, requirePartner } from "@/lib/server/partner-auth";
import { sendPushToUser } from "@/lib/server/push";
import { dictOf, isLang, langFromHeader, type Lang } from "@/lib/i18n";

/** Sprache, die im Profil der Empfängerin oder des Empfängers steht; sonst Deutsch. */
async function profileLang(admin: ReturnType<typeof getAdmin>, userId: string): Promise<Lang> {
  try {
    const { data } = await admin.from("profiles").select("*").eq("user_id", userId).maybeSingle();
    return isLang(data?.language) ? data.language : "de";
  } catch {
    return "de";
  }
}

/** Zuletzt gesendete Zettel (inkl. Lesestatus) für die Partner-Ansicht. */
export async function GET(req: Request) {
  try {
    requirePartner(req);
    const admin = getAdmin();
    const to = recipientUserId();
    const { data, error } = await admin
      .from("love_notes")
      .select("id, message, sticker, is_read, read_at, reacted, created_at")
      .eq("recipient_user_id", to)
      .order("created_at", { ascending: false })
      .limit(15);
    if (error) throw new Error(error.message);
    return Response.json({ notes: data });
  } catch (e) {
    return errorResponse(e, req);
  }
}

export async function POST(req: Request) {
  try {
    requirePartner(req);
    const body = await readBody(req);
    if (typeof body.message !== "string" || (body.sticker != null && typeof body.sticker !== "string")) throw new ApiError(400, "badRequest");
    const message = body.message.trim();
    if (message.length < 1 || message.length > 600) throw new ApiError(400, "noteLength");
    const sticker = typeof body.sticker === "string" && body.sticker && body.sticker.length <= 8 ? body.sticker : null;

    const admin = getAdmin();
    const to = recipientUserId();
    const { data, error } = await admin
      .from("love_notes")
      .insert({ recipient_user_id: to, message, sticker })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    let push: { sent: number; removed: number; failed: number } | { error: string } | null = null;
    if (body.push !== false) {
      try {
        const t = dictOf(await profileLang(admin, to)).serverPush;
        push = await sendPushToUser(admin, to, {
          title: t.noteTitle,
          body: t.noteBody,
          tag: "cycle-zettel",
        });
      } catch (e) {
        // Der Zettel ist gespeichert; ein Push-Problem soll ihn nicht verlieren
        const t = dictOf(langFromHeader(req.headers.get("accept-language"))).server;
        if (!(e instanceof ApiError)) console.error(e);
        push = { error: e instanceof ApiError ? t[e.key] : t.pushFailed };
      }
    }
    return Response.json({ ok: true, id: data.id, push });
  } catch (e) {
    return errorResponse(e, req);
  }
}
