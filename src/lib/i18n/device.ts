/**
 * Sprache des Geräts: die zuletzt gewählte, sonst die des Browsers (Deutsch), sonst Englisch.
 * Im Profil gespeichert gewinnt immer das Profil; der Spiegel in localStorage gilt, solange es keines gibt.
 */
import { BASE_PATH } from "../base-path";
import { dictOf, isLang, type Lang } from ".";

export const LANG_KEY = "cycle:lang";

/** `?lang=de` oder `?lang=en` in der URL (z. B. für internationale Demo-Links). */
export function parseLangParam(search: string): Lang | null {
  const v = new URLSearchParams(search).get("lang")?.trim().toLowerCase();
  return isLang(v) ? v : null;
}

export function readDeviceLang(): Lang {
  if (typeof window !== "undefined") {
    const fromUrl = parseLangParam(window.location.search);
    if (fromUrl) return fromUrl;
  }
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (isLang(stored)) return stored;
  } catch {
    /* privater Modus o. Ä. */
  }
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("de") ? "de" : "en";
}

export function rememberLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* dann entscheidet beim nächsten Start der Browser */
  }
}

export const manifestHref = (lang: Lang) => `${BASE_PATH}/${lang === "de" ? "manifest.de.webmanifest" : "manifest.webmanifest"}`;

export function applyLangToDocument(lang: Lang) {
  document.documentElement.lang = lang;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (meta) meta.content = dictOf(lang).meta.description;
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  // Die Partner-Seite hat ihr eigenes Manifest
  if (link && !link.href.includes("/partner/")) link.href = manifestHref(lang);
}

/** Setzt `<html lang>` vor dem ersten Bild, damit Screenreader gleich richtig vorlesen. */
export const LANG_BOOT_SCRIPT = `(function(){try{var p=new URLSearchParams(document.location.search).get("lang");var l=(p==="de"||p==="en")?p:localStorage.getItem("${LANG_KEY}");if(l!=="de"&&l!=="en")l=String(navigator.language||"").toLowerCase().indexOf("de")===0?"de":"en";document.documentElement.lang=l}catch(e){}})();`;
