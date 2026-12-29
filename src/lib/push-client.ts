"use client";

import { useCallback, useEffect, useState } from "react";
import { isDemoUrl } from "./demo-mode";
import { useI18n } from "./i18n/react";
import { b64ToUint8, detectPushSupport, subscribeAndRegister, type PushSupportState } from "./push-register";
import { getSupabase } from "./supabase/client";

export type PushState = PushSupportState | "subscribed";

export interface PushApi {
  state: PushState;
  /** Läuft als installierte Home-Screen-App. */
  standalone: boolean;
  busy: boolean;
  error: string | null;
  /** Fragt nach Erlaubnis und meldet dieses Gerät an (muss aus einem Tipp heraus aufgerufen werden). */
  enable: () => Promise<boolean>;
  disable: () => Promise<void>;
  /** Server schickt eine Test-Benachrichtigung an dieses Konto. */
  sendTest: () => Promise<boolean>;
}

async function authHeader(): Promise<Record<string, string>> {
  const sb = getSupabase();
  const token = (await sb?.auth.getSession())?.data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function usePush(): PushApi {
  const { lang, t: dict } = useI18n();
  const t = dict.push;
  const [{ state, standalone }, setDetected] = useState<{ state: PushState; standalone: boolean }>({
    state: "unsupported",
    standalone: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const detected = detectPushSupport();
      let nextState: PushState = detected.state;
      if (nextState === "default" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub && Notification.permission === "granted") nextState = "subscribed";
      }
      if (alive) setDetected({ state: nextState, standalone: detected.standalone });
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const enable = useCallback(async () => {
    setError(null);
    if (isDemoUrl()) {
      setError(t.demoOff);
      return false;
    }
    const d = detectPushSupport();
    if (d.state === "needs-install" || d.state === "unsupported") {
      setDetected(d);
      return false;
    }
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) {
      setError(t.noKey);
      return false;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setDetected({ state: permission === "denied" ? "denied" : "default", standalone: d.standalone });
        return false;
      }
      const reg = await navigator.serviceWorker.ready;
      await subscribeAndRegister(reg, b64ToUint8(key), "/api/push/subscribe", await authHeader(), lang);
      setDetected({ state: "subscribed", standalone: d.standalone });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t.enableFailed);
      return false;
    } finally {
      setBusy(false);
    }
  }, [lang, t]);

  const disable = useCallback(async () => {
    if (isDemoUrl()) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", "Accept-Language": lang, ...(await authHeader()) },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setDetected((d) => ({ ...d, state: "default" }));
    } finally {
      setBusy(false);
    }
  }, [lang]);

  const sendTest = useCallback(async () => {
    setError(null);
    if (isDemoUrl()) {
      setError(t.demoOff);
      return false;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST", headers: { "Accept-Language": lang, ...(await authHeader()) } });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? t.testFailed);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t.testFailed);
      return false;
    } finally {
      setBusy(false);
    }
  }, [lang, t]);

  return { state, standalone, busy, error, enable, disable, sendTest };
}
