import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBackup } from "../backup";
import { MAX_VALID_CYCLE, MIN_VALID_CYCLE } from "../cycle-engine";

const load = (avg_cycle_length: number) => {
  const r = parseBackup({ app: "cycle", version: 1, exported_at: "2026-12-01T00:00:00Z", profile: { avg_cycle_length }, period_days: [], daily_logs: [] });
  return r.ok ? r.data.profile!.avg_cycle_length : null;
};

describe("K4: eine Grenze für die Zykluslänge", () => {
  it("Sicherung und Schema nutzen 15–90", () => {
    expect([MIN_VALID_CYCLE, MAX_VALID_CYCLE]).toEqual([15, 90]);
    expect([load(15), load(90), load(14), load(91)]).toEqual([15, 90, 28, 28]);
    expect(readFileSync("supabase/schema.sql", "utf8")).toContain("check (avg_cycle_length between 15 and 90)");
  });
});
