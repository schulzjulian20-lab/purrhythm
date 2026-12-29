import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

// Lokale Datenbank als Attrappe: gemerkt wird nur, womit der Gerätestand ersetzt würde
const replaced: { dailyLogs: { date: string }[]; periodDays: { date: string }[] }[] = [];
vi.mock("./db", () => ({
  enqueue: async () => {},
  getKV: async () => "nutzerin",
  setKV: async () => {},
  loadSnapshot: async () => ({ profile: null, periodDays: [], dailyLogs: [], notes: [] }),
  readOutbox: async () => [],
  removeFromOutbox: async () => {},
  replaceFromRemote: async (d: (typeof replaced)[number]) => void replaced.push(d),
}));

import { addDays } from "./cycle-engine";
import { syncAll } from "./sync";

/** PostgREST liefert ohne Bereich höchstens 1000 Zeilen (Supabase-Standard „Max rows“). */
const MAX_ROWS = 1000;

function fakeSupabase(tables: Record<string, Record<string, unknown>[]>): SupabaseClient {
  const from = (table: string) => {
    let range: [number, number] = [0, MAX_ROWS - 1];
    const rows = () => (tables[table] ?? []).slice(range[0], Math.min(range[1] + 1, range[0] + MAX_ROWS));
    const q = {
      select: () => q,
      eq: () => q,
      order: () => q,
      range: (a: number, b: number) => ((range = [a, b]), q),
      maybeSingle: async () => ({ data: null, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: rows(), error: null }),
    };
    return q;
  };
  return { from } as unknown as SupabaseClient;
}

describe("syncAll", () => {
  it("lädt auch nach Jahren alle Einträge (mehr als 1000 Zeilen), die neuesten gehen nicht verloren", async () => {
    const logs = Array.from({ length: 2345 }, (_, i) => ({ date: addDays("2027-01-01", i), symptoms: [], moods: [] }));
    const snap = await syncAll(fakeSupabase({ daily_logs: logs }), "nutzerin");
    expect(snap.dailyLogs).toHaveLength(2345);
    expect(snap.dailyLogs.at(-1)?.date).toBe(logs.at(-1)!.date);
    expect(replaced.at(-1)?.dailyLogs).toHaveLength(2345);
  });
});
