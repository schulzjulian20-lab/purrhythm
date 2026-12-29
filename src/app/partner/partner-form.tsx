"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Sky } from "@/components/sky";
import { Row, Toggle } from "@/components/ui";
import { useI18n } from "@/lib/i18n/react";
import { PartnerPushButton } from "./partner-push";
import { RecentNotes, type SentNote } from "./recent-notes";

const STICKERS = ["💜", "🐱", "🌙", "⭐", "🌸", "☕", "🤗", "☀️"];
const MAX_LENGTH = 600;
/** Ab hier zählt die Anzeige herunter, davor wäre sie nur Unruhe. */
const SHOW_LEFT = 100;

/** `warn`: der Zettel ist gespeichert, aber der Push kam nicht an. */
type Status = { tone: "ok" | "warn" | "err"; text: string };

export function PartnerForm({ authed: initial, languageSwitch }: { authed: boolean; languageSwitch: React.ReactNode }) {
  const { lang, t: dict } = useI18n();
  const t = dict.partnerPage;
  const [authed, setAuthed] = useState(initial);
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [sticker, setSticker] = useState<string | null>("💜");
  const [push, setPush] = useState(true);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentNote[]>([]);

  const load = useCallback(async () => {
    // Offline bleibt die zuletzt geladene Liste stehen
    const res = await fetch("/api/partner/note", { headers: { "Accept-Language": lang } }).catch(() => null);
    if (res?.ok) setSent((await res.json()).notes ?? []);
  }, [lang]);

  useEffect(() => {
    if (!authed) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [authed, load]);

  /** `null`: keine Verbindung. */
  const post = (url: string, body: object) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "Accept-Language": lang }, body: JSON.stringify(body) }).catch(() => null);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const res = await post("/api/partner/login", { secret });
    setBusy(false);
    if (res?.ok) setAuthed(true);
    else setStatus({ tone: "err", text: (await res?.json().catch(() => null))?.error ?? t.failed });
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const res = await post("/api/partner/note", { message, sticker, push });
    const json = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setStatus({ tone: "err", text: json?.error ?? t.sendFailed });
    setMessage("");
    const p = json?.push;
    if (!push) setStatus({ tone: "ok", text: t.sentWithoutPush });
    else if (p && "error" in p) setStatus({ tone: "warn", text: t.pushError(p.error) });
    else if (p && p.sent === 0) setStatus({ tone: "warn", text: t.noDevice });
    else setStatus({ tone: "ok", text: t.sentOk });
    void load();
  }

  // Steht immer im Dokument, sonst lesen Vorleseprogramme die erste Meldung nicht vor
  const feedback = (
    <div role="status" className="pt-status">
      {status && (
        <p className={`is-${status.tone}`}>
          <Icon name={status.tone === "ok" ? "check" : "info"} />
          {status.text}
        </p>
      )}
    </div>
  );
  const left = MAX_LENGTH - message.length;

  return (
    <div className="pt" lang={lang}>
      <Sky />
      <div className="topfade" aria-hidden="true" />
      <main className={authed ? undefined : "pt-gate"}>
        <header className="pt-h">
          <div>
            <p className="pt-eyebrow">{t.eyebrow}</p>
            {authed && <h1>{t.heading}</h1>}
          </div>
          {languageSwitch}
        </header>

        {!authed ? (
          <form onSubmit={login} className="card pt-card pt-login">
            <span className="moon-mark">
              <Icon name="moon" />
            </span>
            <h1>{t.gateHeading}</h1>
            <p className="pt-lead">{t.gateText}</p>
            <label htmlFor="pt-secret">{t.secret}</label>
            <input id="pt-secret" className="field" type="password" autoComplete="current-password" value={secret} onChange={(e) => setSecret(e.target.value)} />
            <div>
              <button className="btn btn-p btn-block" disabled={busy || !secret}>
                {t.enter}
              </button>
              {feedback}
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={send} className="card pt-card">
              <textarea
                className="field"
                aria-label={t.placeholder}
                placeholder={t.placeholder}
                maxLength={MAX_LENGTH}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              {left <= SHOW_LEFT && <p className="pt-left">{t.left(left)}</p>}
              <h2 id="pt-stickers">{t.stickers}</h2>
              <div className="pt-stickers" role="group" aria-labelledby="pt-stickers">
                {STICKERS.map((s) => (
                  <button type="button" key={s} aria-pressed={sticker === s} onClick={() => setSticker(sticker === s ? null : s)}>
                    <span>{s}</span>
                  </button>
                ))}
              </div>
              <Row title={t.withPush} sub={t.withPushSub}>
                <Toggle checked={push} onChange={setPush} label={t.withPush} />
              </Row>
              <div>
                <button className="btn btn-p btn-block" disabled={busy || !message.trim()}>
                  {busy ? t.sending : t.send}
                </button>
                {feedback}
              </div>
            </form>

            <RecentNotes notes={sent} />
            <PartnerPushButton />
          </>
        )}
      </main>
    </div>
  );
}
