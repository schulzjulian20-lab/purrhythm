"use client";

import { useEffect, useState } from "react";
import { isLang, LANG_NAMES, LANGS, type Lang } from "@/lib/i18n";
import { readDeviceLang } from "@/lib/i18n/device";
import { LangContext, useI18n } from "@/lib/i18n/react";
import { PartnerForm } from "./partner-form";

const PARTNER_LANG_KEY = "cycle:partner-lang";

/** Die Partner-Seite gehört einer anderen Person und hat deshalb ihre eigene Sprachwahl. */
export function PartnerShell({ authed }: { authed: boolean }) {
  const [lang, setLang] = useState<Lang>("en");

  useEffect(() => {
    const t = setTimeout(() => {
      const stored = localStorage.getItem(PARTNER_LANG_KEY);
      setLang(isLang(stored) ? stored : readDeviceLang());
    }, 0);
    return () => clearTimeout(t);
  }, []);

  function choose(next: Lang) {
    localStorage.setItem(PARTNER_LANG_KEY, next);
    setLang(next);
  }

  return (
    <LangContext.Provider value={lang}>
      <PartnerForm authed={authed} languageSwitch={<PartnerLangSwitch onChange={choose} />} />
    </LangContext.Provider>
  );
}

/** Kurz als „DE | EN“ neben der Überschrift; der volle Name steht für Vorleseprogramme dabei. */
function PartnerLangSwitch({ onChange }: { onChange: (l: Lang) => void }) {
  const { lang, t } = useI18n();
  return (
    <div className="seg pt-switch" role="group" aria-label={t.profile.language}>
      <span className="seg-ind" style={{ transform: `translateX(${LANGS.indexOf(lang) * 100}%)` }} />
      {LANGS.map((value) => (
        <button key={value} type="button" lang={value} aria-label={LANG_NAMES[value]} aria-pressed={value === lang} onClick={() => onChange(value)}>
          {value.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
