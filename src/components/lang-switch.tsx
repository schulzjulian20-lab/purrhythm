"use client";

import { LANG_NAMES, LANGS, type Lang } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/react";
import { useApp } from "@/lib/store";
import { Segmented } from "./ui";

/** Sprache umschalten; wirkt sofort, ohne Neuladen. */
export function LangSwitch() {
  const { lang, t } = useI18n();
  const { setLanguage } = useApp();
  return (
    <Segmented<Lang>
      label={t.profile.language}
      value={lang}
      onChange={(v) => void setLanguage(v)}
      options={LANGS.map((value) => ({ value, label: LANG_NAMES[value] }))}
    />
  );
}
