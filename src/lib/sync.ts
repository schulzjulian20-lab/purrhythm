import { cleanViewPrefs } from "./view-prefs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  enqueue,
  getKV,
  loadSnapshot,
  setKV,
  readOutbox,
  removeFromOutbox,
  replaceFromRemote,
  type LocalSnapshot,
} from "./db";
import { cleanLibido, cleanSexActivities } from "./catalog";
import { DEFAULT_PILL_PREFS, type PillStatus } from "./pill";
import { validTimeZone } from "./reminders";
import { isLang } from "./i18n";
import {
  DEFAULT_APP_PROFILE,
  DEFAULT_REMINDER_PREFS,
  type DailyLogRow,
  type LoveNote,
  type OutboxOp,
  type PeriodDayRow,
  type Profile,
} from "./types";

/* ── Mapping Server ⇄ lokal ── */

type Row = Record<string, unknown>;

export function profileFromRemote(r: Row): Profile {
  return {
    ...DEFAULT_APP_PROFILE,
    display_name: (r.display_name as string | null) ?? DEFAULT_APP_PROFILE.display_name,
    avg_cycle_length: (r.avg_cycle_length as number) ?? 28,
    avg_period_length: (r.avg_period_length as number) ?? 5,
    luteal_phase_length: (r.luteal_phase_length as number) ?? 13,
    show_fertile: r.show_fertile !== false,
    theme_mode: ((r.theme_mode as Profile["theme_mode"]) ?? "auto"),
    day_start: ((r.day_start as string) ?? "07:00").slice(0, 5),
    night_start: ((r.night_start as string) ?? "20:00").slice(0, 5),
    onboarding_completed: Boolean(r.onboarding_completed),
    reminder_prefs: { ...DEFAULT_REMINDER_PREFS, ...((r.reminder_prefs as object) ?? {}) },
    pill_prefs: { ...DEFAULT_PILL_PREFS, ...((r.pill_prefs as object) ?? {}) },
    ...(validTimeZone(r.time_zone) ? { time_zone: r.time_zone as string } : {}),
    ...(isLang(r.language) ? { language: r.language } : {}),
    ...(r.view_prefs ? { view_prefs: cleanViewPrefs(r.view_prefs) } : {}),
    updated_at: (r.updated_at as string) ?? new Date().toISOString(),
  };
}

export function profileToRemote(p: Profile, userId: string): Row {
  return {
    user_id: userId,
    display_name: p.display_name,
    avg_cycle_length: p.avg_cycle_length,
    avg_period_length: p.avg_period_length,
    luteal_phase_length: p.luteal_phase_length,
    show_fertile: p.show_fertile !== false,
    theme_mode: p.theme_mode,
    day_start: p.day_start,
    night_start: p.night_start,
    onboarding_completed: p.onboarding_completed,
    reminder_prefs: p.reminder_prefs,
    pill_prefs: p.pill_prefs ?? DEFAULT_PILL_PREFS,
    time_zone: p.time_zone ?? null,
    language: p.language ?? null,
    ...(p.view_prefs ? { view_prefs: p.view_prefs } : {}),
  };
}

export const periodDayFromRemote = (r: Row): PeriodDayRow => ({
  date: r.date as string,
  flow_intensity: r.flow_intensity as PeriodDayRow["flow_intensity"],
  created_at: r.created_at as string,
  ...(r.long_cycle_ok ? { long_cycle_ok: true } : {}),
  ...(typeof r.counts_as_period === "boolean" ? { counts_as_period: r.counts_as_period } : {}),
});

export const dailyLogFromRemote = (r: Row): DailyLogRow => ({
  date: r.date as string,
  symptoms: (r.symptoms as string[]) ?? [],
  moods: (r.moods as string[]) ?? [],
  discharge: (r.discharge as string | null) ?? null,
  note: (r.note as string | null) ?? null,
  energy_level: (r.energy_level as number | null | undefined) ?? null,
  pain_level: (r.pain_level as number | null | undefined) ?? null,
  pill_status: (r.pill_status as PillStatus | null | undefined) ?? null,
  sex_activities: cleanSexActivities(r.sex_activities as string[] | null | undefined),
  libido: cleanLibido(r.libido),
  updated_at: r.updated_at as string,
});

export const noteFromRemote = (r: Row): LoveNote => ({
  id: r.id as string,
  message: r.message as string,
  sticker: (r.sticker as string | null) ?? null,
  is_read: Boolean(r.is_read),
  read_at: (r.read_at as string | null) ?? null,
  reacted: Boolean(r.reacted),
  created_at: r.created_at as string,
});

/* ── Abgleich ── */

async function applyOp(sb: SupabaseClient, userId: string, op: OutboxOp): Promise<void> {
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };
  switch (op.table) {
    case "period_days":
      if (op.op === "upsert") {
        const { error } = await sb
          .from("period_days")
          .upsert(
            {
              user_id: userId,
              date: op.payload.date,
              flow_intensity: op.payload.flow_intensity,
              long_cycle_ok: op.payload.long_cycle_ok ?? null,
              counts_as_period: op.payload.counts_as_period ?? null,
            },
            { onConflict: "user_id,date" },
          );
        check(error);
      } else {
        const { error } = await sb.from("period_days").delete().eq("user_id", userId).eq("date", op.key);
        check(error);
      }
      return;
    case "daily_logs":
      if (op.op === "upsert") {
        const p = op.payload;
        const { error } = await sb.from("daily_logs").upsert(
          {
            user_id: userId,
            date: p.date,
            symptoms: p.symptoms,
            moods: p.moods,
            discharge: p.discharge,
            note: p.note,
            energy_level: p.energy_level ?? null,
            pain_level: p.pain_level ?? null,
            pill_status: p.pill_status ?? null,
            sex_activities: p.sex_activities ?? [],
            libido: p.libido ?? null,
          },
          { onConflict: "user_id,date" },
        );
        check(error);
      } else {
        const { error } = await sb.from("daily_logs").delete().eq("user_id", userId).eq("date", op.key);
        check(error);
      }
      return;
    case "profile": {
      const { error } = await sb
        .from("profiles")
        .upsert(profileToRemote(op.payload, userId), { onConflict: "user_id" });
      check(error);
      return;
    }
    case "love_notes": {
      const { error } = await sb
        .from("love_notes")
        .update({ is_read: op.payload.is_read, read_at: op.payload.read_at, reacted: op.payload.reacted })
        .eq("id", op.key);
      check(error);
      return;
    }
  }
}

/** Supabase liefert je Anfrage höchstens 1000 Zeilen; ohne Seiten fehlten nach einigen Jahren die neuesten. */
const PAGE_SIZE = 1000;

async function fetchAll(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return rows;
  }
}

export interface SyncResult {
  snapshot: LocalSnapshot;
}

/**
 * Vollständiger Abgleich: erst lokale Änderungen (Outbox) hochladen, dann den Serverstand holen.
 * Bleibt die Outbox wegen eines Fehlers nicht leer, wird NICHT überschrieben (kein Datenverlust).
 */
export async function syncAll(sb: SupabaseClient, userId: string): Promise<LocalSnapshot> {
  const epoch = await getKV<string>("epoch");
  // Erstes Mal mit diesem Konto: vorhandene lokale Daten hochladen statt sie zu überschreiben
  if ((await getKV<string>("synced_user")) !== userId) {
    const local = await loadSnapshot();
    for (const p of local.periodDays) await enqueue({ table: "period_days", op: "upsert", key: p.date, payload: p });
    for (const l of local.dailyLogs) await enqueue({ table: "daily_logs", op: "upsert", key: l.date, payload: l });
    if (local.profile) await enqueue({ table: "profile", op: "upsert", key: "profile", payload: local.profile });
    await setKV("synced_user", userId);
  }
  for (const op of await readOutbox()) {
    await applyOp(sb, userId, op);
    if (op.id !== undefined) await removeFromOutbox(op.id);
  }
  if ((await readOutbox()).length > 0) throw new Error("Outbox not empty");

  const [profile, periodDays, dailyLogs, notes] = await Promise.all([
    sb.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    fetchAll((a, b) => sb.from("period_days").select("*").eq("user_id", userId).order("date").range(a, b)),
    fetchAll((a, b) => sb.from("daily_logs").select("*").eq("user_id", userId).order("date").range(a, b)),
    fetchAll((a, b) => sb.from("love_notes").select("*").eq("recipient_user_id", userId).order("created_at", { ascending: false }).range(a, b)),
  ]);
  if (profile.error) throw new Error(profile.error.message);

  // Hat eine Änderung während des Downloads die Outbox gefüllt, nicht überschreiben
  if ((await readOutbox()).length > 0) throw new Error("Outbox filled during sync");

  const next = {
    profile: profile.data ? profileFromRemote(profile.data) : null,
    periodDays: periodDays.map(periodDayFromRemote),
    dailyLogs: dailyLogs.map(dailyLogFromRemote),
    notes: notes.map(noteFromRemote),
  };
  if ((await replaceFromRemote(next, epoch)) === false) throw new Error("Local data erased during sync");
  return {
    profile: next.profile,
    periodDays: next.periodDays,
    dailyLogs: next.dailyLogs,
    notes: next.notes.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}
