import { BASE_PATH } from "./base-path";

export type Platform = "ios" | "android" | "desktop";

/** Für Installations- und Benachrichtigungs-Hinweise. iPadOS meldet sich als „Macintosh“, hat aber Touch. */
export function platformOf(userAgent: string, touchPoints = 0): Platform {
  if (/iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return "ios";
  return /Android/.test(userAgent) ? "android" : "desktop";
}

export const currentPlatform = (): Platform =>
  typeof navigator === "undefined" ? "desktop" : platformOf(navigator.userAgent, navigator.maxTouchPoints);

export type IosBrowser = "safari" | "chrome" | "inapp";

/** Diese Browser und Apps schreiben ebenfalls „Safari/“ in ihre Kennung oder zeigen Seiten in einem eigenen Fenster. */
const NOT_SAFARI = /CriOS|FxiOS|Focus\/|EdgiOS|OPiOS|OPT\/|OPX\/|YaBrowser|GSA\/|DuckDuckGo|Ddg\/|Discord|Instagram|FBAN|FBAV|LinkedInApp|WhatsApp|\bLine\/|Telegram|Reddit|Snapchat|Pinterest|TikTok|BytedanceWebview|MicroMessenger/i;

/**
 * Welcher Browser auf iPhone und iPad? "inapp" steht für alles außer Safari und Chrome, etwa die Google App oder Discord.
 * Apps, die Links in Apples eigener Safari-Ansicht öffnen, melden sich als Safari und sind nicht zu unterscheiden.
 */
export function iosBrowserOf(userAgent: string, touchPoints = 0): IosBrowser | null {
  if (platformOf(userAgent, touchPoints) !== "ios") return null;
  if (/CriOS/i.test(userAgent)) return "chrome";
  return /Safari\//i.test(userAgent) && !NOT_SAFARI.test(userAgent) ? "safari" : "inapp";
}

/** Als App auf dem Home-Bildschirm fehlt „Safari/“ in der Kennung: dort gibt es nichts mehr zu installieren. */
export const currentIosBrowser = (): IosBrowser | null =>
  typeof navigator === "undefined" || isStandalone() ? null : iosBrowserOf(navigator.userAgent, navigator.maxTouchPoints);

/** Adresse der App ohne Zusätze wie `?demo=`. */
export const appRootUrl = (origin: string): string => `${origin}${BASE_PATH}/`;

/** Läuft die App über ihr Symbol auf dem Home-Bildschirm? */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * iPhone und iPad ohne Konto: Safari und die App auf dem Home-Bildschirm speichern getrennt.
 * Deshalb kommt das Hinzufügen vor der ersten Eingabe, sonst blieben die Einträge in Safari zurück.
 */
export function installFirst(s: { local: boolean; demo: boolean; onboarded: boolean; standalone: boolean; skipped: boolean; platform: Platform }): boolean {
  return s.local && s.platform === "ios" && !s.demo && !s.onboarded && !s.standalone && !s.skipped;
}
