"use client";

import { isDemoUrl } from "./demo-mode";
import { dictOf, type Lang } from "./i18n";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";

export interface NotifyPartnerResult {
  ok: boolean;
  /** `sent` = Push ist raus · `local` = Demo-/Lokalmodus ohne Backend (nichts verschickt) · `error` = fehlgeschlagen */
  mode: "sent" | "local" | "error";
  /** Kurzer, ruhiger Satz für die Anzeige in der Karte. */
  message: string;
}

/**
 * „Bescheid geben“: schickt der Partner-Person eine schlichte Push-Nachricht.
 * Stürzt nie ab: ohne Supabase (lokaler Demo-Modus) gibt es nur ein sauberes Feedback.
 */
export async function notifyPartner(lang: Lang = "de"): Promise<NotifyPartnerResult> {
  const t = dictOf(lang).partner;
  // Demo-Sandbox: niemals echte Nachrichten verschicken
  if (!isSupabaseConfigured || isDemoUrl()) {
    return { ok: true, mode: "local", message: t.demoSent };
  }
  try {
    const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
    if (!token) return { ok: false, mode: "error", message: t.signedOut };
    const res = await fetch("/api/notify-partner", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Accept-Language": lang } });
    if (res.ok) return { ok: true, mode: "sent", message: t.sent };
    const err = (await res.json().catch(() => null))?.error as string | undefined;
    if (res.status === 404) return { ok: false, mode: "error", message: t.notEnabled };
    return { ok: false, mode: "error", message: err ?? t.failed };
  } catch {
    return { ok: false, mode: "error", message: t.offline };
  }
}
