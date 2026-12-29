import { errorResponse, getAdmin, requireUser } from "@/lib/server/admin";

/** Alles, was zum eigenen Konto gespeichert ist. Das Konto selbst bleibt bestehen. */
const TABLES = [
  ["period_days", "user_id"],
  ["daily_logs", "user_id"],
  ["reminder_deliveries", "user_id"],
  ["push_subscriptions", "user_id"],
  ["love_notes", "recipient_user_id"],
  ["profiles", "user_id"],
] as const;

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);
    const admin = getAdmin();
    for (const [table, column] of TABLES) {
      const { error } = await admin.from(table).delete().eq(column, user.id);
      if (error) throw new Error(error.message);
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e, req);
  }
}
