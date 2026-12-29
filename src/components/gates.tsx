"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useApp } from "@/lib/store";
import { catAvatar } from "./cat";
import { Icon } from "./icons";
import { APP_NAME } from "@/lib/brand";
import { currentIosBrowser } from "@/lib/platform";
import { InstallSteps } from "./install-steps";
import { Rich } from "./rich";
import { useI18n } from "@/lib/i18n/react";
import { LangSwitch } from "./lang-switch";

/** `local`: ohne Konto auf iPhone und iPad, vor der ersten Eingabe. */
export function InstallGuide({ local = false, onContinueInBrowser }: { local?: boolean; onContinueInBrowser: () => void }) {
  const { t } = useI18n();
  const g = t.gates;
  return (
    <main className="gate">
      <div className="install-cat" aria-hidden="true">
        <Image src={catAvatar(3)} alt="" width={104} height={104} priority />
      </div>
      <h1>{local ? g.homeFirstTitle : g.installTitle}</h1>
      <p className="sub" style={{ maxWidth: "34ch" }}>
        <Rich text={local ? g.homeFirstSub : g.installSub} />
      </p>
      <div className="card" style={{ width: "100%", maxWidth: 344, marginTop: 20, padding: "18px 18px", textAlign: "left" }}>
        <InstallSteps note={!local} />
        {/* Außerhalb von Safari steht der passende Hinweis schon in der Anleitung */}
        {currentIosBrowser() === "safari" && (
          <p className="hint" style={{ marginTop: 14, marginBottom: 0, fontSize: 12.5, lineHeight: 1.45 }}>
            {g.whatsapp}
          </p>
        )}
      </div>
      <button type="button" className="btn btn-s" style={{ marginTop: 18 }} onClick={onContinueInBrowser}>
        {local ? g.startInBrowser : g.continueInBrowser}
      </button>
      <div className="gate-lang">
        <LangSwitch />
      </div>
    </main>
  );
}

export function Splash() {
  const { t } = useI18n();
  return (
    <div className="gate splash" aria-busy="true">
      <span className="moon-mark">
        <Icon name="moon" />
      </span>
      <p className="wordmark">{APP_NAME}</p>
      <span className="sr-only">{t.app.loading}</span>
    </div>
  );
}

export function Login() {
  const { auth } = useApp();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(t.gates.missing);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await auth.signIn(email, password);
    setBusy(false);
    if (res.error) setError(res.error);
  };

  return (
    <main className="gate">
      <span className="moon-mark">
        <Icon name="moon" />
      </span>
      <h1>{t.gates.welcome}</h1>
      <p className="sub" style={{ maxWidth: "30ch" }}>
        {t.gates.signInOnce}
      </p>
      <form className="form" onSubmit={submit} noValidate>
        <label htmlFor="li-mail">{t.gates.email}</label>
        <input
          id="li-mail"
          className="field"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="li-pw">{t.gates.password}</label>
        <input
          id="li-pw"
          className="field"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-p btn-block" style={{ marginTop: 8 }} disabled={busy}>
          {busy ? t.common.wait : t.gates.signIn}
        </button>
      </form>
      <div className="gate-lang">
        <LangSwitch />
      </div>
    </main>
  );
}
