"use client";

import { createContext, useContext, useMemo } from "react";
import { dictOf, type Lang } from "./index";

/** Die Sprache der Oberfläche. `AppProvider` setzt sie; ohne Provider gilt Deutsch. */
export const LangContext = createContext<Lang>("de");

export function useI18n() {
  const lang = useContext(LangContext);
  return useMemo(() => ({ lang, t: dictOf(lang) }), [lang]);
}
