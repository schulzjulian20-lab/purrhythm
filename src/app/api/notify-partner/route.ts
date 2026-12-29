import { ApiError, errorResponse, getAdmin, requireUser } from "@/lib/server/admin";
import { sendPushToPartner } from "@/lib/server/push";
import { APP_NAME } from "@/lib/brand";
import { recipientUserId } from "@/lib/server/partner-auth";
import { dictOf, langFromHeader } from "@/lib/i18n";

const lastNotifiedByUser = new Map<string, number>();

async function sendTelegramToPartner(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return false;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  return res.ok;
}

/** Tippen auf „Ja, Bescheid geben“ → Nachricht an die Partner-Person (optional Telegram, Web-Push). */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    // Nur das fest eingetragene Konto darf Nachrichten auslösen
    if (user.id !== recipientUserId()) throw new ApiError(403, "wrongAccount");
    const admin = getAdmin();
    const now = Date.now();
    const last = lastNotifiedByUser.get(user.id) ?? 0;
    if (now - last < 60_000) {
      return Response.json({ ok: true, sent: 1, throttled: true });
    }
    // Ein Netzfehler bei Telegram darf den zweiten Weg (Web-Push) nicht mitreißen
    const tgSent = await sendTelegramToPartner(dictOf(langFromHeader(req.headers.get("accept-language"))).serverPush.telegram).catch(() => false);
    const pushRes = await sendPushToPartner(admin, (lang) => ({
      title: APP_NAME,
      body: dictOf(lang).serverPush.notify,
      url: "/partner",
      tag: "cycle-bescheid",
    })).catch(() => ({ sent: 0, failed: 0, removed: 0 }));

    const sent = (tgSent ? 1 : 0) + pushRes.sent;
    if (sent === 0) {
      throw new ApiError(404, "noPartnerDevice");
    }
    lastNotifiedByUser.set(user.id, now);
    return Response.json({ ok: true, sent, telegram: tgSent, push: pushRes.sent });
  } catch (e) {
    return errorResponse(e, req);
  }
}
