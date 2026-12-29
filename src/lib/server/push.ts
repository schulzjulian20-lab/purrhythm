import "server-only";
import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isLang, type Lang } from "../i18n";
import { ApiError } from "./admin";
import { validPushEndpoint } from "./push-endpoint";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let configured = false;
function configure() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) throw new ApiError(503, "pushUnconfigured");
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
}

export interface PushResult {
  sent: number;
  removed: number;
  failed: number;
}

type SubRow = { id: string; endpoint: string; p256dh: string; auth: string; language?: string | null };

async function deliver(
  admin: SupabaseClient,
  table: "push_subscriptions" | "partner_push_subscriptions",
  rows: SubRow[],
  payload: PushPayload | ((lang: Lang) => PushPayload),
): Promise<PushResult> {
  configure();
  const result: PushResult = { sent: 0, removed: 0, failed: 0 };
  await Promise.all(
    rows.map(async (s) => {
      // Auch gespeicherte Adressen noch einmal prüfen, bevor der Server sie aufruft
      if (!validPushEndpoint(s.endpoint)) {
        await admin.from(table).delete().eq("id", s.id);
        result.removed++;
        return;
      }
      const body = JSON.stringify(typeof payload === "function" ? payload(isLang(s.language) ? s.language : "de") : payload);
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 12,
        });
        result.sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await admin.from(table).delete().eq("id", s.id);
          result.removed++;
        } else {
          console.error("Push failed", status, (e as Error).message);
          result.failed++;
        }
      }
    }),
  );
  return result;
}

/** Schickt an alle Geräte eines Nutzers; abgelaufene Anmeldungen (404/410) werden aufgeräumt. */
export async function sendPushToUser(
  admin: SupabaseClient,
  userId: string,
  payload: PushPayload,
): Promise<PushResult> {
  configure();
  const { data, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return deliver(admin, "push_subscriptions", (data ?? []) as SubRow[], payload);
}

/** Schickt an alle Geräte der Partner-Person (Tabelle `partner_push_subscriptions`, nur per Service Role erreichbar). */
export async function sendPushToPartner(admin: SupabaseClient, payload: (lang: Lang) => PushPayload): Promise<PushResult> {
  configure();
  // `*` statt Spaltenliste: eine ältere Datenbank ohne `language` sendet weiter (dann auf Deutsch)
  const { data, error } = await admin.from("partner_push_subscriptions").select("*");
  if (error) throw new Error(error.message);
  return deliver(admin, "partner_push_subscriptions", (data ?? []) as SubRow[], payload);
}
