/**
 * Push-Adressen kommen vom Gerät und werden später vom Server aufgerufen. Erlaubt sind nur
 * öffentlich aussehende `https`-Adressen, damit niemand den Server auf interne Ziele lenkt.
 */
const MAX_LENGTH = 1024;
const INTERNAL = [".local", ".internal", ".localhost", ".lan", ".home.arpa"];

export function validPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/\.+$/, "");
  // IP-Literale: `URL` schreibt auch Kurz- und Zahlenformen von IPv4 aus; IPv6 steht in Klammern
  if (!host || host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) return false;
  // Namen ohne Punkt gibt es nur im eigenen Netz (auch „localhost“)
  return host.includes(".") && !INTERNAL.some((end) => host.endsWith(end));
}

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const key = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 256;

/** Push-Anmeldung eines Geräts aus dem Anfrage-Inhalt; null, wenn etwas fehlt oder nicht passt. */
export function parseSubscription(body: Record<string, unknown>): PushSubscriptionInput | null {
  const keys = (body.keys ?? {}) as Record<string, unknown>;
  return validPushEndpoint(body.endpoint) && key(keys.p256dh) && key(keys.auth) ? { endpoint: body.endpoint, p256dh: keys.p256dh, auth: keys.auth } : null;
}
