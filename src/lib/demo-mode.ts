/**
 * 9-Monats-Demo (`?demo=pill` / `?demo=cycle`): läuft rein im Arbeitsspeicher.
 * Diese Datei ist bewusst winzig und frei von React/IndexedDB/Supabase, damit auch
 * Netzwerk-Helfer (Push, „Bescheid geben“) die Demo erkennen und stillhalten können.
 */

export type DemoMode = "pill" | "cycle";

export const DEMO_PARAM = "demo";

/** `?demo=pill` → "pill", `?demo=cycle` → "cycle", alles andere → null. */
export function parseDemoParam(search: string): DemoMode | null {
  const v = new URLSearchParams(search).get(DEMO_PARAM);
  return v === "pill" || v === "cycle" ? v : null;
}

/** Setzt (mode) oder entfernt (null) den Demo-Parameter in einer relativen/absoluten URL; Pfad, Hash und andere Parameter bleiben. */
export function withDemoParam(href: string, mode: DemoMode | null): string {
  const url = new URL(href, "https://app.invalid");
  if (mode) url.searchParams.set(DEMO_PARAM, mode);
  else url.searchParams.delete(DEMO_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}

export const DEMO_STORAGE_KEY = "cycle-demo-mode";

/** Öffentliche Demo-Instanz: Umschalter im Profil und gemerkte Demo nur mit `NEXT_PUBLIC_ENABLE_DEMO=1` oder lokal. */
export function isPreviewHost(hostname: string, enabled: boolean = process.env.NEXT_PUBLIC_ENABLE_DEMO === "1"): boolean {
  const h = hostname.trim().toLowerCase();
  if (!h) return false;
  return enabled || h === "localhost" || h === "127.0.0.1";
}

/** Reine Ausprobier-Seite: startet immer mit der Demo und lässt sich nicht in die echte App umschalten. */
export const DEMO_ONLY = process.env.NEXT_PUBLIC_DEMO_ONLY === "1";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null; // z. B. blockierter Speicher
  }
}

/** Gemerkte Demo (nur auf Preview-Hosts), sonst null. */
export function readStoredDemo(hostname: string, storage: StorageLike | null = defaultStorage()): DemoMode | null {
  if (!isPreviewHost(hostname) || !storage) return null;
  try {
    const v = storage.getItem(DEMO_STORAGE_KEY);
    return v === "pill" || v === "cycle" ? v : null;
  } catch {
    return null;
  }
}

/** Merkt die Demo (mode) bzw. vergisst sie (null) – nur auf Preview-Hosts; auf Produktion passiert nichts. */
export function writeStoredDemo(hostname: string, mode: DemoMode | null, storage: StorageLike | null = defaultStorage()): void {
  if (!isPreviewHost(hostname) || !storage) return;
  try {
    if (mode) storage.setItem(DEMO_STORAGE_KEY, mode);
    else storage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    /* Speicher voll/blockiert – Demo läuft dann nur bis zum Neuladen */
  }
}

/** Aktive Demo einer Seite: `?demo=` gewinnt (und wird auf Preview-Hosts gemerkt), sonst die gemerkte (nur Preview-Host). Die Ausprobier-Seite zeigt ohne Angabe den Zyklus. */
export function resolveDemo(search: string, hostname: string, storage: StorageLike | null = defaultStorage(), demoOnly: boolean = DEMO_ONLY): DemoMode | null {
  const fromUrl = parseDemoParam(search);
  if (demoOnly) return fromUrl ?? "cycle";
  if (fromUrl) {
    writeStoredDemo(hostname, fromUrl, storage);
    return fromUrl;
  }
  return readStoredDemo(hostname, storage);
}

/** Läuft die aktuelle Seite im Demo-Modus? (nur im Browser; auf dem Server immer false) */
export function isDemoUrl(): boolean {
  return typeof window !== "undefined" && resolveDemo(window.location.search, window.location.hostname) !== null;
}
