"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { b64ToUint8, detectPushSupport, subscribeAndRegister } from "@/lib/push-register";
import { useI18n } from "@/lib/i18n/react";

type State = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

/** Gerät der Partner-Person für „Bescheid geben“-Nachrichten anmelden. */
export function PartnerPushButton() {
  const { lang, t: dict } = useI18n();
  const t = dict.partnerPage;
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const detected = detectPushSupport().state;
      let s: State = detected === "default" ? "off" : detected;
      if (s === "off") {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub && Notification.permission === "granted") s = "on";
      }
      if (alive) setState(s);
    })().catch(() => alive && setState("unsupported"));
    return () => {
      alive = false;
    };
  }, []);

  // Die Sprache der Seite gilt auch für die Push-Nachricht: nach einem Wechsel neu melden
  useEffect(() => {
    if (state !== "on") return;
    // Nur melden, nie abmelden: scheitert es (offline), bleibt das Abo bestehen
    void (async () => {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (!sub) return;
      await fetch("/api/partner/push", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept-Language": lang },
        body: JSON.stringify(sub.toJSON()),
      });
    })().catch(() => {});
  }, [state, lang]);

  async function enable() {
    setError(null);
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) return setError(t.noKey);
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.ready;
      await subscribeAndRegister(reg, b64ToUint8(key), "/api/partner/push", {}, lang);
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : dict.push.enableFailed);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/partner/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  const hint: Partial<Record<State, string>> = {
    "needs-install": t.needsInstall,
    unsupported: t.unsupported,
    denied: t.denied,
  };

  if (state === "loading") return null;
  return (
    <section className="card pt-card pt-push" aria-labelledby="pt-push-h">
      <div className="pt-push-h">
        <span className="pt-tile">
          <Icon name="bell" />
        </span>
        <h2 id="pt-push-h">{t.pushHeading}</h2>
        {state === "on" && (
          <span className="pt-tag is-ok">
            <Icon name="check" />
            {t.pushOn}
          </span>
        )}
      </div>
      <p>{hint[state] ?? (state === "on" ? t.pushActive : t.pushWant)}</p>
      {state === "off" && (
        <div>
          <button type="button" onClick={enable} disabled={busy} className="btn btn-s btn-block">
            {t.pushEnable}
          </button>
          <div role="status" className="pt-status">
            {error && (
              <p className="is-err">
                <Icon name="info" />
                {error}
              </p>
            )}
          </div>
        </div>
      )}
      {state === "on" && (
        <button type="button" onClick={disable} disabled={busy} className="pt-quiet">
          {t.pushDisable}
        </button>
      )}
    </section>
  );
}
