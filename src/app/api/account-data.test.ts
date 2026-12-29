import { describe, expect, it, vi } from "vitest";

const deleted: string[] = [];
let failing: string | null = null;

vi.mock("@/lib/server/admin", () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  return {
    ApiError,
    requireUser: async (req: Request) => {
      if (!req.headers.get("authorization")) throw new ApiError(401, "signedOut");
      return { id: "ich", email: null };
    },
    getAdmin: () => ({
      from: (table: string) => ({
        delete: () => ({
          eq: async (column: string, value: string) => {
            if (table === failing) return { error: { message: "kaputt" } };
            deleted.push(`${table}.${column}=${value}`);
            return { error: null };
          },
        }),
      }),
    }),
    errorResponse: (e: unknown) => Response.json({ error: "x" }, { status: e instanceof ApiError ? e.status : 500 }),
  };
});

import { DELETE } from "./account/data/route";

const call = (headers: Record<string, string> = { authorization: "Bearer t" }) => DELETE(new Request("http://x", { method: "DELETE", headers }));

describe("D1: Alle Daten des eigenen Kontos löschen", () => {
  it("verlangt eine Anmeldung", async () => {
    expect((await call({})).status).toBe(401);
    expect(deleted).toEqual([]);
  });

  it("löscht jede Tabelle, nur für das eigene Konto", async () => {
    expect((await call()).status).toBe(200);
    expect(deleted.sort()).toEqual(
      ["daily_logs.user_id=ich", "love_notes.recipient_user_id=ich", "period_days.user_id=ich", "profiles.user_id=ich", "push_subscriptions.user_id=ich", "reminder_deliveries.user_id=ich"],
    );
  });

  it("meldet einen Fehler, statt Erfolg vorzutäuschen", async () => {
    failing = "daily_logs";
    expect((await call()).status).toBe(500);
  });
});
