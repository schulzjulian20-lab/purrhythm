import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { dictOf, langFromHeader, type Dict } from "../i18n";

let admin: SupabaseClient | null = null;

/** Service-Role-Client (umgeht RLS). Nur in Route-Handlern verwenden, niemals im Browser. */
export function getAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ApiError(503, "unconfigured");
  if (!admin) admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export type ServerErrorKey = keyof Dict["server"];

/** Fehler mit Wörterbuch-Schlüssel; die Sprache wird erst bei der Antwort gewählt. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public key: ServerErrorKey,
  ) {
    super(dictOf("de").server[key]);
  }
}

/** Nutzer aus dem `Authorization: Bearer <access_token>`-Header (Supabase-Session der App). */
export async function requireUser(req: Request): Promise<{ id: string; email: string | null }> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new ApiError(401, "signedOut");
  const { data, error } = await getAdmin().auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "badSession");
  return { id: data.user.id, email: data.user.email ?? null };
}

export function errorResponse(e: unknown, req?: Request): Response {
  const t = dictOf(langFromHeader(req?.headers.get("accept-language"))).server;
  if (e instanceof ApiError) return Response.json({ error: t[e.key] }, { status: e.status });
  console.error(e);
  return Response.json({ error: t.unexpected }, { status: 500 });
}
