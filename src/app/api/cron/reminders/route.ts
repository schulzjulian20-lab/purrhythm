import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, errorResponse, getAdmin } from "@/lib/server/admin";
import { sendPushToUser } from "@/lib/server/push";
import { safeEqual } from "@/lib/server/partner-auth";
import { DEFAULT_TIME_ZONE, selectReminders, todayInTimeZone } from "@/lib/reminders";
import { addDays, type PeriodDayInput } from "@/lib/cycle-engine";
import { profileFromRemote } from "@/lib/sync";
import type { PillStatus } from "@/lib/pill";

/**
 * Wird alle 5 Minuten von Supabase (`pg_cron` + `pg_net`, Job `cycle-reminders`) aufgerufen.
 * Eine Erinnerung ist ab der eingestellten Uhrzeit 120 Minuten lang fällig (Zeitzone des Profils);
 * `reminder_deliveries` sorgt dafür, dass sie pro Tag und Art nur einmal rausgeht.
 * Aufruf nur mit `Authorization: Bearer <CRON_SECRET>`.
 */
export const dynamic = "force-dynamic";

/** Supabase liefert je Anfrage höchstens 1000 Zeilen. */
const PAGE_SIZE = 1000;
/** 40 Monate: In die Rechnung fließen 12 Zyklen zu je bis zu 90 Tagen ein. */
const HISTORY_DAYS = 1220;

type Page = { data: Record<string, unknown>[] | null; error: { message: string } | null };

async function fetchAll(page: (from: number, to: number) => PromiseLike<Page>): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return rows;
  }
}

/** Reserviert die Zustellung. `false`, wenn sie heute schon vergeben wurde (Primärschlüssel-Konflikt). */
async function claimDelivery(admin: SupabaseClient, userId: string, date: string, kind: string): Promise<boolean> {
  const { error } = await admin.from("reminder_deliveries").insert({ user_id: userId, date, kind });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(error.message);
}

async function releaseDelivery(admin: SupabaseClient, userId: string, date: string, kind: string) {
  await admin.from("reminder_deliveries").delete().eq("user_id", userId).eq("date", date).eq("kind", kind);
}

export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new ApiError(401, "noAccess");

    const admin = getAdmin();
    const now = new Date();
    const profiles = await fetchAll((a, b) => admin.from("profiles").select("*").order("user_id").range(a, b));

    const summary: { user: string; reminders: string[]; sent: number; skipped: number }[] = [];
    for (const row of profiles) {
      const profile = profileFromRemote(row);
      const pillOn = Boolean(profile.pill_prefs?.enabled && profile.pill_prefs.reminderEnabled);
      if (!profile.reminder_prefs.enabled && !pillOn) continue;
      const userId = row.user_id as string;
      const today = todayInTimeZone(now, profile.time_zone ?? DEFAULT_TIME_ZONE);
      // Ein Fenster kann über Mitternacht reichen (z. B. 23:30 → 01:30) und gehört dann zum Vortag.
      const dates = [addDays(today, -1), today];
      // Ohne die Daten lieber abbrechen (nächster Lauf in 5 Minuten) als falsch erinnern: fetchAll wirft dann
      const days = await fetchAll((a, b) =>
        admin
          .from("period_days")
          .select("date, flow_intensity, long_cycle_ok, counts_as_period")
          .eq("user_id", userId)
          .gte("date", addDays(today, -HISTORY_DAYS))
          .lte("date", today)
          .order("date")
          .range(a, b),
      );
      // Pillen-Status je Tag: schon genommen → keine Erinnerung
      const pillStatus = new Map<string, PillStatus | null>();
      if (pillOn) {
        const { data: logs, error: logsError } = await admin
          .from("daily_logs")
          .select("date, pill_status")
          .eq("user_id", userId)
          .in("date", dates);
        if (logsError) throw new Error(logsError.message);
        for (const l of logs ?? []) pillStatus.set(l.date as string, (l.pill_status as PillStatus | null) ?? null);
      }

      let sent = 0;
      let skipped = 0;
      const kinds: string[] = [];
      for (const date of dates) {
        const due = selectReminders(
          profile,
          (days as unknown as PeriodDayInput[]).filter((d) => d.date <= date),
          date,
          pillStatus.get(date) ?? null,
          now,
        );
        for (const r of due) {
          if (!(await claimDelivery(admin, userId, date, r.kind))) {
            skipped++;
            continue;
          }
          let res;
          try {
            res = await sendPushToUser(admin, userId, { title: r.title, body: r.body, tag: `cycle-${r.kind}` });
          } catch (e) {
            // Nichts verschickt: die Reservierung darf den Tag nicht blockieren
            await releaseDelivery(admin, userId, date, r.kind);
            throw e;
          }
          // Nur wenn der Versand technisch scheiterte, im nächsten 5-Minuten-Lauf erneut versuchen.
          if (res.sent === 0 && res.failed > 0) await releaseDelivery(admin, userId, date, r.kind);
          sent += res.sent;
          kinds.push(r.kind);
        }
      }
      summary.push({ user: String(userId).slice(0, 8), reminders: kinds, sent, skipped });
    }
    return Response.json({ ok: true, now: now.toISOString(), summary });
  } catch (e) {
    return errorResponse(e, req);
  }
}
