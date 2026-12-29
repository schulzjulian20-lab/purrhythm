import { dictOf, type Lang } from "./i18n";
import { currentPlatform, isStandalone } from "./platform";

export type PushSupportState = "unsupported" | "needs-install" | "denied" | "default";

export function b64ToUint8(b64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function detectPushSupport(): { state: PushSupportState; standalone: boolean } {
  if (typeof window === "undefined") return { state: "unsupported", standalone: false };
  const standalone = isStandalone();
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (currentPlatform() === "ios" && !standalone) return { state: "needs-install", standalone };
  if (!supported) return { state: "unsupported", standalone };
  if (Notification.permission === "denied") return { state: "denied", standalone };
  return { state: "default", standalone };
}

/**
 * Gerät für Web-Push anmelden: Abo beim Browser holen und dem Server melden.
 * Ohne React, damit der Fehlerfall testbar ist.
 */
export async function subscribeAndRegister(
  reg: ServiceWorkerRegistration,
  applicationServerKey: Uint8Array<ArrayBuffer>,
  url: string,
  headers: Record<string, string> = {},
  lang: Lang = "de",
): Promise<void> {
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }));
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept-Language": lang, ...headers },
      body: JSON.stringify(sub.toJSON()),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? dictOf(lang).push.registerFailed);
  } catch (e) {
    // Der Server kennt das Abo nicht: wieder verwerfen, sonst zeigt die App „aktiv“ ohne je etwas zu empfangen
    await sub.unsubscribe().catch(() => {});
    throw e;
  }
}
