/** JSON-Objekt aus der Anfrage; kaputtes JSON oder etwas anderes als ein Objekt ergibt ein leeres. */
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}
