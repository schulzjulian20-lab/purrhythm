import { beforeEach, describe, expect, it, vi } from "vitest";

// ---- Mini-Fake für Supabase (nur, was die Route nutzt) ----
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const pushes: { userId: string; title: string; body: string }[] = [];
let pushResult = { sent: 1, removed: 0, failed: 0 };
/** Attrappen-Fehler: Versand wirft bzw. eine Tabelle antwortet mit Fehler. */
let pushThrows = false;
const brokenTables = new Set<string>();

vi.mock("@/lib/server/push", () => ({
  sendPushToUser: vi.fn(async (_a: unknown, userId: string, p: { title: string; body: string }) => {
    if (pushThrows) throw new Error("push_subscriptions nicht erreichbar");
    pushes.push({ userId, title: p.title, body: p.body });
    return pushResult;
  }),
}));

vi.mock("@/lib/server/admin", async () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let mode: "select" | "delete" = "select";
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      lte: (c: string, v: string) => (filters.push((r) => (r[c] as string) <= v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      gte: (c: string, v: string) => (filters.push((r) => (r[c] as string) >= v), q),
      order: () => q,
      range: () => q,
      delete: () => ((mode = "delete"), q),
      insert: async (row: Row) => {
        const rows = (db[table] ??= []);
        const key = (r: Row) => `${r.user_id}|${r.date}|${r.kind}`;
        if (rows.some((r) => key(r) === key(row))) return { error: { code: "23505", message: "duplicate" } };
        rows.push(row);
        return { error: null };
      },
      then: (resolve: (v: unknown) => void) => {
        const rows = db[table] ?? [];
        if (mode === "delete") {
          db[table] = rows.filter((r) => !filters.every((f) => f(r)));
          return resolve({ error: null });
        }
        if (brokenTables.has(table)) return resolve({ data: null, error: { message: `${table} nicht erreichbar` } });
        return resolve({ data: rows.filter((r) => filters.every((f) => f(r))), error: null });
      },
    };
    return q;
  };
  return {
    ApiError,
    getAdmin: () => ({ from }),
    errorResponse: (e: unknown) =>
      e instanceof ApiError ? Response.json({ error: e.message }, { status: e.status }) : Response.json({ error: "x" }, { status: 500 }),
  };
});

import { GET } from "./cron/reminders/route";

const USER = "00000000-0000-4000-8000-000000000001";
const call = () => GET(new Request("http://localhost/x", { headers: { authorization: "Bearer cron-geheim" } }));

function seed(reminderTime = "20:00") {
  db.profiles = [
    {
      user_id: USER,
      display_name: "Alex",
      reminder_prefs: { enabled: false },
      pill_prefs: { enabled: true, regimen: "28", packStart: "2026-12-01", reminderEnabled: true, reminderTime },
    },
  ];
  db.period_days = [];
  db.daily_logs = [];
  db.reminder_deliveries = [];
}

describe("/api/cron/reminders", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    process.env.CRON_SECRET = "cron-geheim";
    pushes.length = 0;
    pushResult = { sent: 1, removed: 0, failed: 0 };
    pushThrows = false;
    brokenTables.clear();
    seed();
  });

  it("verschickt außerhalb des Zeitfensters nichts", async () => {
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z")); // 13:00 Berlin
    const res = await call();
    expect(res.status).toBe(200);
    expect(pushes).toEqual([]);
    expect(db.reminder_deliveries).toEqual([]);
  });

  it("verschickt im Fenster genau einmal, auch bei wiederholten 5-Minuten-Läufen", async () => {
    vi.setSystemTime(new Date("2026-12-20T19:00:00Z")); // 20:00 Berlin
    await call();
    vi.setSystemTime(new Date("2026-12-20T19:05:00Z"));
    await call();
    vi.setSystemTime(new Date("2026-12-20T20:55:00Z"));
    const res = await call();
    expect(pushes).toEqual([{ userId: USER, title: "Purrhythm", body: "Zeit für deine Pille 💜" }]);
    expect(db.reminder_deliveries).toHaveLength(1);
    expect(db.reminder_deliveries[0]).toMatchObject({ user_id: USER, date: "2026-12-20", kind: "pill" });
    expect((await res.json()).summary[0].skipped).toBe(1);
  });

  it("schweigt, wenn die Pille heute schon genommen wurde", async () => {
    db.daily_logs = [{ user_id: USER, date: "2026-12-20", pill_status: "taken" }];
    vi.setSystemTime(new Date("2026-12-20T19:10:00Z"));
    await call();
    expect(pushes).toEqual([]);
  });

  it("Fenster über Mitternacht zählt zum Vortag und kommt nicht doppelt", async () => {
    seed("23:30");
    vi.setSystemTime(new Date("2026-12-20T22:35:00Z")); // 23:35 am 20.12.
    await call();
    vi.setSystemTime(new Date("2026-12-20T23:10:00Z")); // 00:10 am 21.12. – gleiches Fenster
    await call();
    expect(pushes).toHaveLength(1);
    expect(db.reminder_deliveries[0]).toMatchObject({ date: "2026-12-20" });
  });

  it("gibt die Reservierung frei, wenn der Versand technisch scheitert (Wiederholung im nächsten Lauf)", async () => {
    pushResult = { sent: 0, removed: 0, failed: 1 };
    vi.setSystemTime(new Date("2026-12-20T19:00:00Z"));
    await call();
    expect(db.reminder_deliveries).toEqual([]);
    pushResult = { sent: 1, removed: 0, failed: 0 };
    vi.setSystemTime(new Date("2026-12-20T19:05:00Z"));
    await call();
    expect(db.reminder_deliveries).toHaveLength(1);
    expect(pushes).toHaveLength(2);
  });

  it("holt die Erinnerung im nächsten Lauf nach, wenn der Versand mit einem Fehler abbricht", async () => {
    pushThrows = true;
    vi.setSystemTime(new Date("2026-12-20T19:00:00Z"));
    expect((await call()).status).toBe(500);
    pushThrows = false;
    vi.setSystemTime(new Date("2026-12-20T19:05:00Z"));
    await call();
    expect(pushes).toHaveLength(1);
  });

  it("erinnert nicht blind, wenn der Pillen-Status nicht gelesen werden kann", async () => {
    db.daily_logs = [{ user_id: USER, date: "2026-12-20", pill_status: "taken" }];
    brokenTables.add("daily_logs");
    vi.setSystemTime(new Date("2026-12-20T19:00:00Z"));
    expect((await call()).status).toBe(500);
    brokenTables.clear();
    vi.setSystemTime(new Date("2026-12-20T19:05:00Z"));
    await call();
    expect(pushes).toEqual([]);
  });
});
