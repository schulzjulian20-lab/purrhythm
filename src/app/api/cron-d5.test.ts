import { beforeEach, describe, expect, it, vi } from "vitest";

// Attrappe wie Supabase: höchstens 1000 Zeilen je Anfrage, ohne order() keine feste Reihenfolge
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const pushes: { userId: string; body: string }[] = [];
const periodQueries: { from?: string; ordered: boolean }[] = [];

vi.mock("@/lib/server/push", () => ({
  sendPushToUser: vi.fn(async (_a: unknown, userId: string, p: { body: string }) => {
    pushes.push({ userId, body: p.body });
    return { sent: 1, removed: 0, failed: 0 };
  }),
}));

vi.mock("@/lib/server/admin", () => {
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let orderBy: string | null = null;
    let slice: [number, number] = [0, 999];
    const meta: { from?: string; ordered: boolean } = { ordered: false };
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      lte: (c: string, v: string) => (filters.push((r) => (r[c] as string) <= v), q),
      gte: (c: string, v: string) => ((meta.from = v), filters.push((r) => (r[c] as string) >= v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      order: (c: string) => ((orderBy = c), (meta.ordered = true), q),
      range: (a: number, b: number) => ((slice = [a, Math.min(b, a + 999)]), q),
      delete: () => q,
      insert: async (row: Row) => ((db[table] ??= []).push(row), { error: null }),
      then: (resolve: (v: unknown) => void) => {
        let rows = (db[table] ?? []).filter((r) => filters.every((f) => f(r)));
        if (orderBy) rows = [...rows].sort((a, b) => String(a[orderBy!]).localeCompare(String(b[orderBy!])));
        if (table === "period_days") periodQueries.push(meta);
        return resolve({ data: rows.slice(slice[0], slice[1] + 1), error: null });
      },
    };
    return q;
  };
  return {
    ApiError: class extends Error {},
    getAdmin: () => ({ from }),
    errorResponse: (e: unknown) => Response.json({ error: String(e) }, { status: 500 }),
  };
});

import { GET } from "./cron/reminders/route";
import { addDays } from "@/lib/cycle-engine";

const USER = "00000000-0000-4000-8000-000000000001";
const call = () => GET(new Request("http://localhost/x", { headers: { authorization: "Bearer cron-geheim" } }));

describe("D5 und D2: Erinnerungs-Cron", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    process.env.CRON_SECRET = "cron-geheim";
    pushes.length = 0;
    periodQueries.length = 0;
    db.daily_logs = [];
    db.reminder_deliveries = [];
  });

  it("rechnet auch mit mehr als 1000 Periodentagen mit den neuesten, sortiert und begrenzt auf 40 Monate", async () => {
    db.profiles = [{ user_id: USER, reminder_prefs: { enabled: true, time: "09:00", daysBeforePeriod: 2 }, pill_prefs: { enabled: false } }];
    // 250 Zyklen zu 28 Tagen mit je 5 Tagen Blutung, neueste zuerst gespeichert; letzter Start 2026-12-01
    db.period_days = [];
    for (let c = 0; c < 250; c++) for (let d = 4; d >= 0; d--) db.period_days.push({ user_id: USER, date: addDays("2026-12-01", -28 * c + d), flow_intensity: "medium" });
    vi.setSystemTime(new Date("2026-12-27T08:05:00Z")); // zwei Tage vor dem 29.12., 09:05 Berlin
    expect((await call()).status).toBe(200);
    expect(pushes).toHaveLength(1);
    expect(periodQueries.every((q) => q.ordered)).toBe(true);
    expect(periodQueries[0].from! <= addDays("2026-12-27", -1200)).toBe(true);
    expect(periodQueries[0].from! >= addDays("2026-12-27", -1300)).toBe(true);
  });

  it("nimmt Datum und Uhrzeit aus der Zeitzone des Profils", async () => {
    db.profiles = [
      { user_id: USER, time_zone: "America/New_York", reminder_prefs: { enabled: false }, pill_prefs: { enabled: true, regimen: "28", packStart: "2026-12-01", reminderEnabled: true, reminderTime: "20:00" } },
    ];
    db.period_days = [];
    vi.setSystemTime(new Date("2026-12-20T19:05:00Z")); // 20:05 Berlin, 14:05 New York
    await call();
    expect(pushes).toEqual([]);
    vi.setSystemTime(new Date("2026-12-21T01:05:00Z")); // 20:05 New York am 20.12.
    await call();
    expect(pushes).toHaveLength(1);
    expect(db.reminder_deliveries[0]).toMatchObject({ date: "2026-12-20" });
  });
});
