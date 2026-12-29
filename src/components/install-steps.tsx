"use client";

import { useState } from "react";
import { copyText } from "@/lib/copy-text";
import { useI18n } from "@/lib/i18n/react";
import { appRootUrl, currentIosBrowser, currentPlatform, type Platform } from "@/lib/platform";
import { Icon } from "./icons";
import { Rich } from "./rich";
import { Segmented } from "./ui";

const PLATFORMS: readonly Platform[] = ["ios", "android", "desktop"];

/** So kommt die App als Symbol aufs Gerät. Das eigene Gerät ist vorgewählt, die anderen sind einen Tipp entfernt. `note`: Hinweis zum getrennten Speicher am iPhone. */
export function InstallSteps({ note = true }: { note?: boolean }) {
  const { t } = useI18n();
  const [platform, setPlatform] = useState(currentPlatform);
  const [browser] = useState(currentIosBrowser);
  const slots = { share: <Icon name="share" />, add: <Icon name="addSquare" /> };
  return (
    <div className="inst">
      {platform === "ios" && browser === "inapp" && <OpenInSafari />}
      {platform === "ios" && browser === "chrome" && (
        <p className="inst-note top">
          <Icon name="info" />
          <span>
            <Rich text={t.install.iosChrome} slots={slots} />
          </span>
        </p>
      )}
      <Segmented label={t.install.device} value={platform} onChange={setPlatform} options={PLATFORMS.map((value) => ({ value, label: t.install.tabs[value] }))} />
      <ol className="howto" key={platform}>
        {t.install[platform].map((step, i) => (
          <li key={i}>
            <span className="n">{i + 1}</span>
            <span>
              <Rich text={step} slots={slots} />
            </span>
          </li>
        ))}
      </ol>
      {note && platform === "ios" && (
        <p className="inst-note">
          <Icon name="info" />
          <span>
            <Rich text={t.install.iosNote} />
          </span>
        </p>
      )}
    </div>
  );
}

/** Google App, Discord und Co. können nichts auf den Home-Bildschirm legen: Adresse mitnehmen und in Safari einfügen. */
function OpenInSafari() {
  const { t } = useI18n();
  const o = t.install;
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = typeof window === "undefined" ? "" : appRootUrl(window.location.origin);
  return (
    <div className="inst-safari">
      <p>
        <Icon name="info" />
        <span>{o.inApp}</span>
      </p>
      <button type="button" className="btn btn-p w-full" onClick={async () => setCopied(await copyText(url))}>
        {copied && <Icon name="check" />} {o.copyLink}
      </button>
      <p className="inst-copied" role="status">
        {copied === true && o.copied}
        {copied === false && o.copyFailed}
      </p>
      {copied === false && <input className="field" readOnly value={url} aria-label={o.address} onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
