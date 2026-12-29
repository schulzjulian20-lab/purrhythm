"use client";

/**
 * App-Store (Local-first)
 *
 * Quelle der Wahrheit auf dem Gerät ist IndexedDB. Jede Änderung wird sofort lokal gespeichert
 * und (wenn Supabase konfiguriert + eingeloggt ist) über eine Outbox mit der Cloud abgeglichen.
 * Ohne Supabase-Umgebungsvariablen läuft die App komplett lokal (Modus "local") — ideal zum Testen.
 *
 * UI-Vertrag: `useApp()` — siehe `AppContextValue`.
 */

import { uid } from "./uid";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  classifyDate,
  computeCycleInfo,
  computeStats,
  afterPill,
  buildDoctorReport,
  predictUpcoming,
  toISODate,
  type CycleInfo,
  type CycleStats,
  type DayKind,
  type PillRange,
  type DoctorReport,
  type FlowIntensity,
  type PredictedCycle,
} from "./cycle-engine";
import {
  applyProfilePatch,
  clearLocalData,
  enqueue,
  getKV,
  loadSnapshot,
  mergeDailyLog,
  mergeLog,
  mergeNote,
  mergePeriodDays,
  mergeProfile,
  patchPeriodDayRows,
  putNote,
  readOutbox,
  replaceLocalData,
  type DailyLogPatch,
  type LocalSnapshot,
  type ProfilePatch,
} from "./db";
import { makeBackup, type AppBackup } from "./backup";
import { buildDemoSnapshot, translateDemoNotes } from "./demo-snapshot";
import { applyLangToDocument, readDeviceLang, rememberLang } from "./i18n/device";
import { DEMO_ONLY, isPreviewHost, resolveDemo, withDemoParam, writeStoredDemo, type DemoMode } from "./demo-mode";
import type { OwnSymptom } from "./own-symptoms";
import { cleanViewPrefs, visibleLogs, type ViewPrefs } from "./view-prefs";
import { computePillDay, DEFAULT_PILL_PREFS, pillDayKind, pillRanges, type PillDayInfo, type PillPrefs } from "./pill";
import { deviceTimeZone } from "./reminders";
import { detectPushSupport } from "./push-register";
import { clearLegacyPin } from "./pin";
import { onboardingDays } from "./last-period";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";
import { keepStorage } from "./storage-persist";
import { syncAll } from "./sync";
import { dictOf, type Lang } from "./i18n";
import { LangContext } from "./i18n/react";
import { resolveWorld, type World } from "./theme";
import {
  DEFAULT_APP_PROFILE,
  type DailyLogRow,
  type LoveNote,
  type PeriodDayPatch,
  type PeriodDayRow,
  type Profile,
  type SyncStatus,
} from "./types";

export type AuthStatus = "loading" | "local" | "signed-out" | "signed-in";

export interface OnboardingInput {
  displayName?: string;
  /** Erster Tag der letzten Periode (ISO); optional im Pillen-Modus. */
  lastPeriodStart?: string | null;
  cycleLength: number;
  periodLength: number;
  /** Optional: Starttage 2–3 früherer Perioden (ISO); Länge = periodLength. */
  pastPeriodStarts?: string[];
  /** Optional: die einzeln gewählten Tage der letzten Periode (ISO). Ohne sie zählen Start und `periodLength`. */
  lastPeriodDays?: string[];
  /** Optional: Pillen-Konfiguration direkt aus dem Onboarding. */
  pillPrefs?: PillPrefs;
}

export type { LogPatch, PeriodDayPatch } from "./types";

export interface AppContextValue {
  /** IndexedDB geladen (vorher Splash zeigen). */
  ready: boolean;
  /** Heutiger lokaler Kalendertag `YYYY-MM-DD`; aktualisiert sich über Mitternacht. */
  today: string;
  /** Aktuelle Uhrzeit, minütlich aktualisiert (für Begrüßung / Tag-Nacht). */
  now: Date;
  profile: Profile;
  periodDays: PeriodDayRow[];
  dailyLogs: DailyLogRow[];
  /** Alle Zettel, neueste zuerst. */
  notes: LoveNote[];
  /** Ungelesene Zettel (für den Briefumschlag auf Heute), neueste zuerst. */
  unreadNotes: LoveNote[];
  /** Zyklusstatus heute; null solange keine Periode geloggt ist. */
  info: CycleInfo | null;
  stats: CycleStats;
  upcoming: PredictedCycle[];
  /** Pillen-Einstellungen (immer vollständig, mit Standardwerten ergänzt). */
  pill: PillPrefs;
  /** Blister-Tag heute; null, wenn die Pille aus ist oder kein Startdatum bekannt ist. */
  pillToday: PillDayInfo | null;
  /** Blister-Tag für ein beliebiges Datum (null ohne aktive Pille). */
  pillDayFor: (date: string) => PillDayInfo | null;
  /** Pillen-Abschnitte (auch frühere). */
  pillSpans: PillRange[];
  /** Pille abgesetzt, noch keine Periode seither. */
  sincePill: { since: string; days: number } | null;
  /** Aktive Welt (Tag/Nacht) unter Berücksichtigung von theme_mode. */
  world: World;
  syncStatus: SyncStatus;
  /** Angemeldet, aber das Profil vom Server ist noch nicht da (erster Abgleich läuft): Splash statt Onboarding zeigen. */
  profileLoading: boolean;

  auth: {
    status: AuthStatus;
    email: string | null;
    /** Supabase ist konfiguriert (sonst lokaler Modus). */
    configured: boolean;
    signIn: (email: string, password: string) => Promise<{ error: string | null }>;
    signOut: () => Promise<void>;
  };

  /** Hilfen für Kalender/Verlauf. */
  dayKind: (date: string) => DayKind;
  logFor: (date: string) => DailyLogRow | undefined;
  /** Was angezeigt wird; Einträge ohne die ausgeblendeten Angaben. Zum Bearbeiten und für den Arztbericht gilt `logFor`/`dailyLogs`. */
  viewPrefs: ViewPrefs;
  /** Selbst benannte Symptome, auch entfernte (für Namen und Farben alter Einträge). */
  ownSymptoms: readonly OwnSymptom[];
  shownLogs: DailyLogRow[];
  shownLogFor: (date: string) => DailyLogRow | undefined;
  periodDayFor: (date: string) => PeriodDayRow | undefined;
  doctorReport: (months?: number) => DoctorReport;

  /** Periodentag setzen (flow) oder entfernen (null). */
  setPeriodDay: (date: string, flow: FlowIntensity | null) => Promise<void>;
  /** Mehrere Tage auf einmal setzen/entfernen (Kalender-Bearbeitung, Onboarding). */
  setPeriodDays: (dates: string[], flow: FlowIntensity | null) => Promise<void>;
  /** Antworten an vorhandenen Periodentagen ablegen (z. B. „war wirklich so lang“). */
  patchPeriodDays: (dates: string[], patch: PeriodDayPatch) => Promise<void>;
  /** Tageseintrag mergen; sind danach alle Felder leer, wird er gelöscht. */
  saveLog: (date: string, patch: DailyLogPatch) => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  /** Sprache umschalten: sofort, ohne Neuladen; steht danach im Profil. */
  setLanguage: (lang: Lang) => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  markNoteRead: (id: string) => Promise<void>;
  reactToNote: (id: string) => Promise<void>;
  /** Manuell abgleichen (z. B. Pull-to-refresh oder Button in den Einstellungen). */
  syncNow: () => Promise<void>;
  /** Aktueller Stand als JSON-Sicherung (Profil, Periodentage, Tageseinträge). */
  makeBackup: () => AppBackup;
  /** Geprüfte Sicherung einspielen: ersetzt Periodentage & Einträge auf dem Gerät und gleicht die Cloud an. */
  restoreBackup: (b: AppBackup) => Promise<void>;
  /**
   * Löscht alle Daten auf diesem Gerät, mit Konto auch auf dem Server, und lädt die App neu.
   * Liefert eine Fehlermeldung, wenn nichts gelöscht werden konnte.
   */
  deleteAllData: () => Promise<string | null>;
  /** Nur im lokalen Modus (ohne Supabase) vorhanden, sonst null: legt einen Beispiel-Zettel an. */
  devTools: null | {
    addDemoNote: (message?: string, sticker?: string | null) => Promise<void>;
  };
  /**
   * 9-Monats-Demo (`?demo=pill` / `?demo=cycle`): läuft rein im Arbeitsspeicher — ohne Login-Sperre,
   * ohne IndexedDB, ohne Supabase. `null` im normalen Betrieb.
   */
  demoMode: DemoMode | null;
  /** Demo umschalten (pill ⇄ cycle, sofort im Speicher) oder mit `null` beenden (Seite lädt ohne `?demo=` neu, Sandbox wird verworfen). */
  setDemoMode: (mode: DemoMode | null) => void;
  /** Darf die 9-Monats-Demo hier geschaltet werden? Nur auf Preview-Hosts/localhost – nie in der Produktion. */
  demoAvailable: boolean;
}

const Ctx = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}

const EMPTY: LocalSnapshot = { profile: null, periodDays: [], dailyLogs: [], notes: [] };
const nowIso = () => new Date().toISOString();
/** Der Kalender blickt 12 Monate voraus: bei kurzen Zyklen sind das bis zu ~20 Zyklen. */
const FORECAST_CYCLES = 22;
const NO_OWN: readonly OwnSymptom[] = [];

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [snap, setSnap] = useState<LocalSnapshot>(EMPTY);
  const [now, setNow] = useState<Date>(() => new Date());
  const [authStatus, setAuthStatus] = useState<AuthStatus>(isSupabaseConfigured ? "loading" : "local");
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  /** Demo-Sandbox aktiv? Dann wird nichts auf dem Gerät oder in der Cloud gespeichert. */
  const [demoMode, setDemoModeState] = useState<DemoMode | null>(null);
  const demoRef = useRef<DemoMode | null>(null);
  const [demoAvailable, setDemoAvailable] = useState(false);

  const snapRef = useRef<LocalSnapshot>(EMPTY);
  /** Aktualisiert Ref (für async Aktionen) und State synchron. */
  const update = useCallback((fn: (prev: LocalSnapshot) => LocalSnapshot) => {
    snapRef.current = fn(snapRef.current);
    setSnap(snapRef.current);
  }, []);
  const runSyncRef = useRef<() => Promise<void>>(async () => {});
  const syncing = useRef(false);
  const syncAgain = useRef(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Zählt lokale Schreibaktionen: hat sich der Wert während eines Abgleichs geändert, darf der Serverstand den Speicher nicht überschreiben. */
  const writes = useRef(0);
  /** Laufende Schreibvorgänge: solange welche offen sind, wird nicht neu geladen. */
  const pending = useRef(0);
  /** Datengeneration der geladenen Daten; wechselt mit „Alle Daten löschen“ (auch in einem anderen Tab). */
  const epoch = useRef<string | undefined>(undefined);
  /** Meldet Änderungen an die anderen offenen Tabs. */
  const channel = useRef<BroadcastChannel | null>(null);
  const announce = useCallback((what: "changed" | "erased") => channel.current?.postMessage(what), []);

  /** Aktuellen Stand vom Gerät holen (Änderungen anderer Tabs). */
  const refresh = useCallback(async () => {
    if (demoRef.current || pending.current) return;
    const before = writes.current;
    const fresh = await loadSnapshot();
    if (fresh.epoch !== epoch.current) window.location.reload();
    else if (writes.current === before && !pending.current) update(() => fresh);
  }, [update]);

  /** Schreibt aufs Gerät. `false`: inzwischen wurde alles gelöscht, dann nur neu laden. */
  const persist = useCallback(
    async (work: () => Promise<boolean>) => {
      pending.current++;
      try {
        if (!(await work())) window.location.reload();
        else announce("changed");
      } finally {
        // Danach zählt der zusammengeführte Stand vom Gerät
        if (--pending.current === 0) await refresh();
      }
    },
    [announce, refresh],
  );

  const profile = snap.profile ?? DEFAULT_APP_PROFILE;
  /** Gilt, solange im Profil noch keine Sprache steht. Vor dem Laden: Englisch wie im vorab gerenderten HTML. */
  const [deviceLang, setDeviceLang] = useState<Lang>("en");
  const lang: Lang = profile.language ?? deviceLang;
  const today = toISODate(now);

  /* ── Laden ── */
  useEffect(() => {
    let alive = true;
    (async () => {
      // Demo-Sandbox: komplett im Arbeitsspeicher — IndexedDB wird nicht einmal geöffnet
      setDemoAvailable(isPreviewHost(window.location.hostname));
      const device = readDeviceLang();
      setDeviceLang(device);
      const demo = resolveDemo(window.location.search, window.location.hostname);
      if (demo) {
        demoRef.current = demo;
        const calm = DEMO_ONLY || !isPreviewHost(window.location.hostname);
        update(() => buildDemoSnapshot(demo, toISODate(new Date()), device, calm));
        setDemoModeState(demo);
        setAuthStatus("local");
        setReady(true);
        return;
      }
      // Die App-PIN gibt es nicht mehr: einen früher gespeicherten Code entfernen, damit nichts gesperrt bleibt
      const [s] = await Promise.all([loadSnapshot(), clearLegacyPin().catch(() => {})]);
      if (!alive) return;
      epoch.current = s.epoch;
      update(() => s);
      setReady(true);
      // Hat der Browser bei der Einrichtung abgelehnt, klappt es oft, sobald die App installiert ist
      if (s.profile?.onboarding_completed && detectPushSupport().standalone) void keepStorage();
    })().catch((e) => {
      console.error("Could not load local data", e);
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [update]);

  /* ── Mehrere Tabs (die Demo bleibt außen vor) ── */
  useEffect(() => {
    if (!ready || demoRef.current) return;
    const bc = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("cycle-sync");
    channel.current = bc;
    if (bc) bc.onmessage = (e) => (e.data === "erased" ? window.location.reload() : void refresh());
    const onVis = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      bc?.close();
      channel.current = null;
    };
  }, [ready, refresh]);

  /* ── Sprache ── */
  const profileLang = snap.profile?.language;
  useEffect(() => {
    if (profileLang) rememberLang(profileLang);
  }, [profileLang]);
  useEffect(() => {
    if (ready) applyLangToDocument(lang);
  }, [ready, lang]);

  /* ── Uhr (Mitternacht, Tag/Nacht) ── */
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 30_000);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  /* ── Auth ── */
  useEffect(() => {
    if (resolveDemo(window.location.search, window.location.hostname)) return; // Demo: keine Cloud-Sitzung anfassen
    const sb = getSupabase();
    if (!sb) return;
    let alive = true;
    let answered = false;
    // Schon einmal angemeldet? Dann sofort mit den Daten vom Gerät starten: ohne Netz
    // braucht Supabase für ein abgelaufenes Token ~25 s, bis es eine Antwort gibt.
    if (window.localStorage.getItem("cycle-auth")) {
      void getKV<string>("synced_user")
        .catch(() => undefined)
        .then((uid) => {
          if (!alive || answered || !uid) return;
          setUserId(uid);
          setAuthStatus("signed-in");
        });
    }
    sb.auth.getSession().then(async ({ data, error }) => {
      if (!alive) return;
      answered = true;
      if (data.session) {
        setUserId(data.session.user.id);
        setEmail(data.session.user.email ?? null);
        setAuthStatus("signed-in");
        return;
      }
      // Offline auf iOS-PWA nach >1h: abgelaufenes JWT nicht als Logout werten,
      // solange ein lokal synchronisiertes Konto vorliegt.
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      if (offline || error) {
        const cachedUid = await getKV<string>("synced_user").catch(() => undefined);
        if (!alive) return;
        if (cachedUid) {
          setUserId(cachedUid);
          setAuthStatus("signed-in");
          setSyncStatus("offline");
          return;
        }
      }
      setUserId(null);
      setEmail(null);
      setAuthStatus("signed-out");
    });
    const { data: sub } = sb.auth.onAuthStateChange((evt, session) => {
      if (session) {
        setUserId(session.user.id);
        setEmail(session.user.email ?? null);
        setAuthStatus("signed-in");
      } else if (evt === "SIGNED_OUT") {
        setUserId(null);
        setEmail(null);
        setAuthStatus("signed-out");
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  /* ── Abgleich ── */
  const runSync = useCallback(async () => {
    if (demoRef.current) return;
    const sb = getSupabase();
    if (!sb || !userId) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    if (syncing.current) {
      syncAgain.current = true;
      return;
    }
    syncing.current = true;
    setSyncStatus("syncing");
    try {
      // Ohne gültige Sitzung nie abgleichen: der Server würde leere Listen liefern und die lokalen Daten überschreiben
      if (!(await sb.auth.getSession()).data.session) throw new Error("No valid session");
      const writesBefore = writes.current;
      const fresh = await syncAll(sb, userId);
      if (writes.current !== writesBefore || (await readOutbox()).length > 0) {
        // Währenddessen wurde lokal etwas geändert: den (veralteten) Serverstand nicht drüberbügeln, gleich noch einmal abgleichen
        syncAgain.current = true;
      } else {
        // Profil: lokaler Stand gewinnt, wenn der Server noch keinen kennt (Erststart)
        const stored = await loadSnapshot();
        if (stored.epoch !== epoch.current) return window.location.reload();
        update((prev) => ({ ...fresh, profile: fresh.profile ?? prev.profile }));
        announce("changed");
        if (!fresh.profile && stored.profile) {
          await enqueue({ table: "profile", op: "upsert", key: "profile", payload: stored.profile });
          syncAgain.current = true;
        }
      }
      setSyncStatus("synced");
    } catch (e) {
      console.warn("Sync failed", e);
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      syncing.current = false;
      if (syncAgain.current) {
        syncAgain.current = false;
        setTimeout(() => void runSyncRef.current(), 300);
      }
    }
  }, [userId, update, announce]);
  useEffect(() => {
    runSyncRef.current = runSync;
  }, [runSync]);

  const scheduleSync = useCallback(() => {
    if (!isSupabaseConfigured || demoRef.current) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => void runSyncRef.current(), 400);
  }, []);

  useEffect(() => {
    if (!ready || authStatus !== "signed-in") return;
    const first = setTimeout(() => void runSync(), 0);
    // Nach längerer Offline-Zeit ist das Token abgelaufen: erst erneuern, dann abgleichen
    const onOnline = () => {
      void (async () => {
        await getSupabase()?.auth.refreshSession().catch(() => {});
        await runSync();
      })();
    };
    const onVis = () => document.visibilityState === "visible" && void runSync();
    const onOffline = () => setSyncStatus("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ready, authStatus, runSync]);

  /* ── Kontrollierter Neuversuch nach einem Abgleich-Fehler (online, aber z. B. Token gerade erst erneuert) ── */
  const retries = useRef(0);
  useEffect(() => {
    if (syncStatus === "synced") retries.current = 0;
    if (syncStatus !== "error" || authStatus !== "signed-in" || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    const delay = [4_000, 12_000, 40_000][Math.min(retries.current, 2)];
    const id = setTimeout(() => {
      retries.current++;
      void (async () => {
        await getSupabase()?.auth.refreshSession().catch(() => {});
        await runSyncRef.current();
      })();
    }, delay);
    return () => clearTimeout(id);
  }, [syncStatus, authStatus]);

  /* ── Schreib-Aktionen ── */
  // Erst sofort im Speicher zeigen, dann auf dem Gerät in den aktuellen Stand einarbeiten
  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      writes.current++;
      update((s) => ({ ...s, profile: applyProfilePatch(s.profile ?? DEFAULT_APP_PROFILE, patch, nowIso()) }));
      if (demoRef.current) return;
      await persist(async () => (await mergeProfile(epoch.current, patch, isSupabaseConfigured)) !== null);
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const setPeriodDays = useCallback(
    async (dates: string[], flow: FlowIntensity | null) => {
      const unique = [...new Set(dates)];
      const created = nowIso();
      writes.current++;
      update((s) => {
        const map = new Map(s.periodDays.map((d) => [d.date, d]));
        for (const date of unique) {
          if (flow) map.set(date, { ...map.get(date), date, flow_intensity: flow, created_at: map.get(date)?.created_at ?? created });
          else map.delete(date);
        }
        return { ...s, periodDays: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)) };
      });
      if (demoRef.current) return;
      await persist(() => mergePeriodDays(epoch.current, unique, flow, isSupabaseConfigured, created));
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const patchPeriodDays = useCallback(
    async (dates: string[], patch: PeriodDayPatch) => {
      writes.current++;
      const wanted = new Set(dates);
      update((s) => ({ ...s, periodDays: s.periodDays.map((d) => (wanted.has(d.date) ? { ...d, ...patch } : d)) }));
      if (demoRef.current) return;
      await persist(() => patchPeriodDayRows(epoch.current, dates, patch, isSupabaseConfigured));
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const setPeriodDay = useCallback((date: string, flow: FlowIntensity | null) => setPeriodDays([date], flow), [setPeriodDays]);

  const saveLog = useCallback(
    async (date: string, patch: DailyLogPatch) => {
      writes.current++;
      update((s) => {
        const row = mergeLog(s.dailyLogs.find((l) => l.date === date), date, patch, nowIso());
        const rest = s.dailyLogs.filter((l) => l.date !== date);
        return { ...s, dailyLogs: row ? [...rest, row].sort((a, b) => a.date.localeCompare(b.date)) : rest };
      });
      if (demoRef.current) return;
      await persist(async () => (await mergeDailyLog(epoch.current, date, patch, isSupabaseConfigured)) !== null);
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      if (!demoRef.current) void keepStorage();
      const dates = onboardingDays(input, toISODate(new Date()));
      if (dates.length > 0) {
        await setPeriodDays(dates, "medium");
        // Im Onboarding genannte Starts sind Perioden, auch wenn sie dicht aufeinander folgen
        await patchPeriodDays(dates, { counts_as_period: true });
      }
      const name = input.displayName?.trim();
      await updateProfile((current) => ({
        ...(name ? { display_name: name } : {}),
        avg_cycle_length: input.cycleLength,
        avg_period_length: input.periodLength,
        ...(input.pillPrefs ? { pill_prefs: input.pillPrefs } : {}),
        time_zone: deviceTimeZone(),
        language: current.language ?? lang,
        onboarding_completed: true,
      }));
    },
    [setPeriodDays, patchPeriodDays, updateProfile, lang],
  );

  const patchNote = useCallback(
    async (id: string, patch: Partial<Pick<LoveNote, "is_read" | "read_at" | "reacted">>) => {
      if (!snapRef.current.notes.some((n) => n.id === id)) return;
      writes.current++;
      update((s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
      if (demoRef.current) return;
      await persist(() => mergeNote(epoch.current, id, patch, isSupabaseConfigured));
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const backupNow = useCallback(() => makeBackup(snapRef.current.profile, snapRef.current.periodDays, snapRef.current.dailyLogs), []);

  const restoreBackup = useCallback(
    async (b: AppBackup) => {
      if (!demoRef.current) void keepStorage();
      writes.current++;
      const profile = b.profile ? { ...b.profile, onboarding_completed: true, updated_at: nowIso() } : null;
      // Ältere Sicherungen kennen keine Sprache: dann bleibt die aktuelle
      update((s) => ({
        ...s,
        profile: profile ? { ...(s.profile?.language ? { language: s.profile.language } : {}), ...profile } : s.profile,
        periodDays: [...b.period_days],
        dailyLogs: [...b.daily_logs],
      }));
      if (demoRef.current) return;
      await persist(() => replaceLocalData({ profile, periodDays: b.period_days, dailyLogs: b.daily_logs }, epoch.current, isSupabaseConfigured));
      scheduleSync();
    },
    [persist, scheduleSync, update],
  );

  const markNoteRead = useCallback((id: string) => patchNote(id, { is_read: true, read_at: nowIso() }), [patchNote]);
  const reactToNote = useCallback((id: string) => patchNote(id, { reacted: true }), [patchNote]);

  const setLanguage = useCallback(
    async (next: Lang) => {
      rememberLang(next);
      setDeviceLang(next);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", next);
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
      }
      if (demoRef.current) update((s) => translateDemoNotes(s, next));
      // Ohne Profil (vor dem Onboarding) nichts anlegen: ein leeres Profil würde beim ersten Abgleich den Server überschreiben
      if (snapRef.current.profile) await updateProfile({ language: next });
    },
    [update, updateProfile],
  );

  /* Erinnerungen folgen der Zeitzone des zuletzt genutzten Geräts und brauchen eine Sprache im Profil */
  const storedZone = snap.profile?.time_zone;
  const zoneDue = isSupabaseConfigured && ready && !demoMode && Boolean(snap.profile?.onboarding_completed);
  useEffect(() => {
    if (!zoneDue) return;
    const zone = deviceTimeZone();
    const patch: Partial<Profile> = {
      ...(zone && zone !== storedZone ? { time_zone: zone } : {}),
      ...(profileLang ? {} : { language: deviceLang }),
    };
    if (Object.keys(patch).length) void updateProfile(patch);
  }, [zoneDue, storedZone, profileLang, deviceLang, updateProfile]);

  /* ── Auth-Aktionen ── */
  const signIn = useCallback(async (mail: string, password: string) => {
    const sb = getSupabase();
    const t = dictOf(lang).gates;
    if (!sb) return { error: t.notConfigured };
    const { error } = await sb.auth.signInWithPassword({ email: mail.trim(), password });
    if (!error) return { error: null };
    const msg = /invalid login/i.test(error.message)
      ? t.wrongLogin
      : /network|fetch/i.test(error.message)
        ? t.noNetwork
        : error.message;
    return { error: msg };
  }, [lang]);

  const signOut = useCallback(async () => {
    await getSupabase()?.auth.signOut();
  }, []);

  /* ── Abgeleitete Werte ── */
  const pill = useMemo<PillPrefs>(() => ({ ...DEFAULT_PILL_PREFS, ...(profile.pill_prefs ?? {}) }), [profile.pill_prefs]);
  const pillSpans = useMemo(() => pillRanges(pill), [pill]);
  const cycleProfile = useMemo(
    () => ({
      avgCycleLength: profile.avg_cycle_length,
      avgPeriodLength: profile.avg_period_length,
      lutealPhaseLength: profile.luteal_phase_length,
      showFertile: profile.show_fertile,
      pill: pillSpans,
    }),
    [profile.avg_cycle_length, profile.avg_period_length, profile.luteal_phase_length, profile.show_fertile, pillSpans],
  );

  const info = useMemo(() => computeCycleInfo(snap.periodDays, cycleProfile, today), [snap.periodDays, cycleProfile, today]);
  const stats = useMemo(() => computeStats(snap.periodDays, today, 12, { pill: pillSpans }), [snap.periodDays, today, pillSpans]);
  const sincePill = useMemo(() => afterPill(snap.periodDays, pillSpans, today), [snap.periodDays, pillSpans, today]);
  const upcoming = useMemo(() => (info ? predictUpcoming(info, today, 4) : []), [info, today]);
  const world = resolveWorld(profile, now);
  const unreadNotes = useMemo(() => snap.notes.filter((n) => !n.is_read), [snap.notes]);

  const pillDayFor = useCallback((date: string) => computePillDay(pill, date, lang), [pill, lang]);
  const pillToday = useMemo(() => computePillDay(pill, today, lang), [pill, today, lang]);

  const dayKind = useCallback(
    (date: string): DayKind => pillDayKind(pill, date, snap.periodDays, today) ?? classifyDate(date, snap.periodDays, info, today, FORECAST_CYCLES, pillSpans),
    [pill, pillSpans, snap.periodDays, info, today],
  );
  const logFor = useCallback((date: string) => snap.dailyLogs.find((l) => l.date === date), [snap.dailyLogs]);
  const viewPrefs = useMemo(() => cleanViewPrefs(profile.view_prefs), [profile.view_prefs]);
  const shownLogs = useMemo(() => visibleLogs(snap.dailyLogs, viewPrefs), [snap.dailyLogs, viewPrefs]);
  const shownLogFor = useCallback((date: string) => shownLogs.find((l) => l.date === date), [shownLogs]);
  const periodDayFor = useCallback((date: string) => snap.periodDays.find((d) => d.date === date), [snap.periodDays]);
  const doctorReport = useCallback(
    (months = 12) => buildDoctorReport(snap.periodDays, snap.dailyLogs, today, months, pillSpans),
    [snap.periodDays, snap.dailyLogs, today, pillSpans],
  );

  const devTools = useMemo(
    () =>
      isSupabaseConfigured || demoMode
        ? null
        : {
            addDemoNote: async (message = dictOf(lang).partner.defaultNote, sticker: string | null = "💜") => {
              const note: LoveNote = {
                id: uid(),
                message,
                sticker,
                is_read: false,
                read_at: null,
                reacted: false,
                created_at: nowIso(),
              };
              update((s) => ({ ...s, notes: [note, ...s.notes] }));
              await putNote(note);
              announce("changed");
            },
          },
    [update, demoMode, lang, announce],
  );

  const deleteAllData = useCallback(async () => {
    if (demoRef.current) return null;
    const sb = getSupabase();
    if (sb) {
      // Erst der Server: scheitert das, bleibt auch auf dem Gerät alles stehen
      try {
        const token = (await sb.auth.getSession()).data.session?.access_token;
        const res = token ? await fetch("/api/account/data", { method: "DELETE", headers: { Authorization: `Bearer ${token}`, "Accept-Language": lang } }) : null;
        if (!res?.ok) return dictOf(lang).erase.failed;
      } catch {
        return dictOf(lang).erase.offline;
      }
    }
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      await (await reg?.pushManager?.getSubscription())?.unsubscribe();
    } catch {
      /* ohne Push-Unterstützung gibt es nichts abzumelden */
    }
    await clearLocalData();
    // Bestwerte, Ansichts-Merker usw.; die Anmeldung (`cycle-auth`) bleibt
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) if (key.startsWith("cycle") && !key.startsWith("cycle-auth")) storage.removeItem(key);
    }
    announce("erased");
    update(() => EMPTY);
    window.location.reload();
    return null;
  }, [update, lang, announce]);

  /** Demo umschalten (im Speicher) bzw. beenden/starten (Seite neu laden → Sandbox verworfen, echte Daten wieder da). */
  const setDemoMode = useCallback(
    (mode: DemoMode | null) => {
      if (mode && demoRef.current) {
        demoRef.current = mode;
        const calm = DEMO_ONLY || !isPreviewHost(window.location.hostname);
        update(() => buildDemoSnapshot(mode, toISODate(new Date()), lang, calm));
        setDemoModeState(mode);
        writeStoredDemo(window.location.hostname, mode);
        window.history.replaceState(null, "", withDemoParam(window.location.href, mode));
        return;
      }
      writeStoredDemo(window.location.hostname, mode);
      window.location.assign(withDemoParam(window.location.href, mode));
    },
    [update, lang],
  );

  const value: AppContextValue = {
    ready,
    today,
    now,
    profile,
    periodDays: snap.periodDays,
    dailyLogs: snap.dailyLogs,
    notes: snap.notes,
    unreadNotes,
    info,
    stats,
    upcoming,
    pill,
    pillToday,
    pillDayFor,
    pillSpans,
    sincePill,
    world,
    syncStatus,
    profileLoading: authStatus === "signed-in" && snap.profile === null && (syncStatus === "local" || syncStatus === "syncing"),
    auth: { status: authStatus, email, configured: isSupabaseConfigured && !demoMode, signIn, signOut },
    dayKind,
    logFor,
    viewPrefs,
    ownSymptoms: viewPrefs.own ?? NO_OWN,
    shownLogs,
    shownLogFor,
    periodDayFor,
    doctorReport,
    setPeriodDay,
    setPeriodDays,
    patchPeriodDays,
    saveLog,
    updateProfile,
    setLanguage,
    completeOnboarding,
    markNoteRead,
    reactToNote,
    syncNow: runSync,
    makeBackup: backupNow,
    restoreBackup,
    deleteAllData,
    devTools,
    demoMode,
    setDemoMode,
    demoAvailable,
  };

  return (
    <Ctx.Provider value={value}>
      <LangContext.Provider value={lang}>{children}</LangContext.Provider>
    </Ctx.Provider>
  );
}
