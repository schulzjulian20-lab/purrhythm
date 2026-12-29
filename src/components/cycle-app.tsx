"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_ONLY, type DemoMode } from "@/lib/demo-mode";
import { REPO_URL } from "@/lib/brand";
import { currentPlatform, installFirst, isStandalone } from "@/lib/platform";
import { useApp } from "@/lib/store";
import { useBackLayer } from "./back-layer";
import { useTips } from "./context-tip";
import { DiscoverSheet, spotlight } from "./discover";
import { Dock, reachableTab, TAB_KEY, TABS, type Tab } from "./dock";
import type { DiscoverId } from "@/lib/discover";
import { CalendarView, keptCalendarDraft } from "./calendar";
import type { CatHandle } from "./cat";
import { DoctorReportView } from "./doctor-report";
import { InstallGuide, Login, Splash } from "./gates";
import { HistoryView } from "./history";
import { HeartSvg } from "./icons";
import { KnowledgeSheet } from "./knowledge-sheet";
import { knowledgePhase } from "@/lib/cycle-knowledge";
import { gamesShown, isOn } from "@/lib/view-prefs";
import { LogSheet, type SavedInfo } from "./log-sheet";
import { Onboarding } from "./onboarding";
import { GameSheet, GamesView, type GameId } from "./pause-corner";
import { ProfileButton, ProfileSheet } from "./profile";
import { Sky } from "./sky";
import { TodayView } from "./today";
import { useWorldSync, WorldSwitch } from "./world-switch";
import { LANG_NAMES, LANGS } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/react";

const INSTALL_SKIP_KEY = "cycle_install_skip_v1";

function readInstallSkip(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(INSTALL_SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

/** Boot: Splash → InstallGuide (nur im Browser; ohne Konto nur auf iPhone und iPad) → Login → Onboarding → App. */
export function CycleApp() {
  const app = useApp();
  const [installSkipped, setInstallSkipped] = useState(false);
  useWorldSync();

  const continueInBrowser = useCallback(() => {
    setInstallSkipped(true);
    try {
      sessionStorage.setItem(INSTALL_SKIP_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const standalone = app.ready ? isStandalone() : true;
  const skipped = installSkipped || (app.ready && readInstallSkip());

  let screen: React.ReactNode;
  if (!app.ready || app.auth.status === "loading") screen = <Splash />;
  else if (app.auth.status === "signed-out" && !standalone && !skipped) {
    screen = <InstallGuide onContinueInBrowser={continueInBrowser} />;
  } else if (app.auth.status === "signed-out") screen = <Login />;
  // Neues Gerät / frisch installierte PWA: erst den Cloud-Stand abwarten, sonst springt die App ins Onboarding
  else if (app.profileLoading) screen = <Splash />;
  else if (
    installFirst({
      local: app.auth.status === "local",
      demo: app.demoMode !== null,
      onboarded: app.profile.onboarding_completed,
      standalone,
      skipped,
      platform: currentPlatform(),
    })
  ) {
    screen = <InstallGuide local onContinueInBrowser={continueInBrowser} />;
  } else if (!app.profile.onboarding_completed) screen = <Onboarding />;
  else screen = <MainApp />;

  return (
    <div className="app">
      <Sky />
      <div className="topfade" aria-hidden="true" />
      {screen}
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState<{ text: string; on: boolean; undo?: () => void }>({ text: "", on: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string, undo?: () => void) => {
    setToast({ text, on: true, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast((t) => ({ ...t, on: false })), undo ? 7000 : 2600);
  }, []);
  const hide = useCallback(() => setToast((t) => ({ ...t, on: false })), []);
  // Die Meldung macht Platz, sobald weitergearbeitet wird. „Rückgängig“ bleibt beim reinen Umsehen (Tage, Monate, Reiter) stehen.
  const { on, undo } = toast;
  useEffect(() => {
    if (!on) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest(".toast")) return;
      if (undo && (!el?.closest("button, a, input, label") || el.closest("[data-iso], .mnav, .dock"))) return;
      hide();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [on, undo, hide]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { toast, show, hide };
}

function MainApp() {
  const app = useApp();
  const { t } = useI18n();
  const { today } = app;
  const { toast, show: toastShow, hide: toastHide } = useToast();
  /** Hinweise an Ort und Stelle; wer die Funktion von selbst benutzt, braucht sie nicht mehr. */
  const tips = useTips(app.demoMode !== null);
  const { dismiss: dismissTip } = tips;
  /** Neu geladen mitten im Eintragen: gleich dorthin zurück. */
  const [kept] = useState(() => keptCalendarDraft(app.demoMode, today));
  const [tab, setTab] = useState<Tab>(kept ? "kalender" : "heute");
  const games = gamesShown(app.viewPrefs);
  // Spiele gerade ausgeblendet (hier oder auf einem anderen Gerät): der offene Reiter weicht auf „Heute“ aus
  if (reachableTab(tab, games) !== tab) setTab(reachableTab(tab, games));
  const [sheet, setSheet] = useState<{ open: boolean; date: string; customize?: boolean }>({ open: false, date: today });
  const [calSel, setCalSel] = useState(kept?.draft.anchor ?? today);
  // Läuft die App über Mitternacht weiter, wandert die Auswahl „heute“ mit – sonst würde „Bearbeiten“ den Vortag treffen
  const [calDay, setCalDay] = useState(today);
  if (today !== calDay) {
    setCalDay(today);
    if (calSel === calDay) setCalSel(today);
  }
  const [calEditing, setCalEditingRaw] = useState(kept !== null);
  /** Kurz nach dem Eintragen bleibt die Leiste gesperrt: ein zweiter Tipp auf „Speichern“ träfe sonst einen Reiter. */
  const [dockRest, setDockRest] = useState(false);
  const setCalEditing = useCallback((v: boolean) => {
    setCalEditingRaw(v);
    if (v) {
      toastHide();
      dismissTip("calendar");
      return;
    }
    setDockRest(true);
    setTimeout(() => setDockRest(false), 450);
  }, [toastHide, dismissTip]);
  const [report, setReport] = useState(false);
  const [game, setGame] = useState<GameId | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [know, setKnow] = useState(false);
  const [discover, setDiscover] = useState(false);
  /** Richtung des letzten Tab-Wechsels; „x“ = Demo umgeschaltet (Inhalt blendet ruhig über). */
  const [dir, setDir] = useState<"l" | "r" | "x" | null>(null);
  const catRef = useRef<CatHandle | null>(null);

  const go = (to: Tab) => {
    const t = reachableTab(to, games);
    if (t === tab) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setDir(TABS.findIndex((x) => x.id === t) > TABS.findIndex((x) => x.id === tab) ? "l" : "r");
    setTab(t);
    if (t !== "kalender") setCalEditingRaw(false);
    window.scrollTo({ top: 0 });
  };

  useBackLayer(tab !== "heute", () => go("heute"));

  const closeReport = useCallback(() => setReport(false), []);
  const openSheet = useCallback(
    (date: string, customize = false) => {
      toastHide();
      if (tab === "kalender") dismissTip("calendar");
      setSheet({ open: true, date, customize });
    },
    [toastHide, dismissTip, tab],
  );
  const closeSheet = useCallback(() => setSheet((s) => ({ ...s, open: false })), []);
  const closeGame = useCallback(() => setGame(null), []);
  const openProfile = useCallback(() => setProfileOpen(true), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const openKnow = useCallback(() => setKnow(true), []);
  const closeKnow = useCallback(() => setKnow(false), []);
  const openReport = useCallback(() => setReport(true), []);
  const reportFromKnow = useCallback(() => {
    setKnow(false);
    setTimeout(openReport, 260);
  }, [openReport]);
  const openBackup = useCallback(() => {
    openProfile();
    spotlight("#pf-backup");
  }, [openProfile]);
  const closeDiscover = useCallback(() => setDiscover(false), []);
  const discoverFromProfile = useCallback(() => {
    setProfileOpen(false);
    setTimeout(() => setDiscover(true), 260);
  }, []);
  /** Aus der Kurzanleitung direkt an die Stelle: Fenster zu, hin, kurz aufleuchten lassen. */
  const showFeature = (id: DiscoverId) => {
    setDiscover(false);
    const jump: Record<DiscoverId, () => void> = {
      period: () => {
        go("kalender");
        spotlight(".ed-pill, .cal-nav-k");
      },
      log: () => openSheet(today),
      ring: () => {
        go("heute");
        spotlight(".ringbox, .empty-hero");
      },
      customize: () => openSheet(today, true),
      history: () => {
        go("verlauf");
        spotlight(".vtabs");
      },
      know: openKnow,
      report: openReport,
      backup: openBackup,
      games: () => {
        go("spiele");
        spotlight(".pz-menu");
      },
    };
    setTimeout(jump[id], 260);
  };
  const info = app.info;
  const curPhase = knowledgePhase(info, app.pillToday !== null);

  const onSaved = (s: SavedInfo) => {
    closeSheet();
    setCalSel(s.date);
    const isToday = s.date === today;
    toastShow(isToday && isOn(app.viewPrefs, "showCat") ? t.app.savedToday : t.app.saved);
    if (tab === "heute") {
      setTimeout(() => {
        catRef.current?.hop();
        catRef.current?.hearts(3);
      }, 300);
    }
  };

  return (
    <>
      {app.demoMode && (
        <DemoBanner
          mode={app.demoMode}
          onMode={(m) => {
            const world = app.profile.theme_mode;
            setDir("x");
            app.setDemoMode(m);
            // Die neuen Demo-Daten bringen ein frisches Profil mit: die gewählte Tag-/Nacht-Welt soll dabei stehen bleiben
            void app.updateProfile({ theme_mode: world });
          }}
          onEnd={() => app.setDemoMode(null)}
        />
      )}
      <ProfileButton onOpen={openProfile} />
      <WorldSwitch onToast={toastShow} />
      <main className={`view${dir ? ` enter-${dir}` : ""}`} key={app.demoMode ? `${tab}-${app.demoMode}` : tab} aria-label={t.nav[TAB_KEY[tab]]}>
        {tab === "heute" && (
          <TodayView
            catRef={catRef}
            onOpenSheet={openSheet}
            onEditPeriod={(near) => {
              if (near) setCalSel(near);
              setCalEditing(true);
              go("kalender");
            }}
            onToast={toastShow}
            onOpenPause={() => go("spiele")}
            onOpenBackup={openBackup}
            tips={tips}
          />
        )}
        {tab === "kalender" && (
          <CalendarView
            selected={calSel}
            onSelect={setCalSel}
            onOpenSheet={openSheet}
            editing={calEditing}
            onEditing={setCalEditing}
            onToast={toastShow}
            tips={tips}
          />
        )}
        {tab === "spiele" && <GamesView onPlay={setGame} playing={game} />}
        {tab === "verlauf" && (
          <HistoryView
            onOpenReport={openReport}
            onOpenKnowledge={openKnow}
            onOpenSheet={openSheet}
            onOpenDay={(iso) => {
              setCalSel(iso);
              go("kalender");
            }}
          />
        )}
        {app.demoMode && (
          <footer className="demo-foot">
            {t.app.demoFoot}
            {IMPRINT_URL && (
              <a href={IMPRINT_URL} target="_blank" rel="noreferrer">
                {t.app.imprint}
              </a>
            )}
          </footer>
        )}
      </main>

      <Dock tab={tab} games={games} away={calEditing} inert={calEditing || dockRest} onTab={go} onLog={() => openSheet(today)} />

      <div className={`toast${toast.on ? " on" : ""}`} role="status" aria-live="polite">
        <span className="ti">
          <HeartSvg />
        </span>
        <span>{toast.text}</span>
        {toast.undo && (
          <button
            type="button"
            className="toast-undo"
            tabIndex={toast.on ? 0 : -1}
            onClick={() => {
              toast.undo?.();
              toastHide();
            }}
          >
            {t.app.undo}
          </button>
        )}
      </div>

      <LogSheet open={sheet.open} date={sheet.date} startCustomize={sheet.customize} onClose={closeSheet} onSaved={onSaved} />
      <GameSheet game={game} onClose={closeGame} />
      <ProfileSheet open={profileOpen} onClose={closeProfile} onToast={toastShow} onOpenReport={openReport} onOpenDiscover={discoverFromProfile} />
      <DiscoverSheet open={discover} games={games} onClose={closeDiscover} onShow={showFeature} />
      <KnowledgeSheet open={know} current={curPhase} onClose={closeKnow} onOpenReport={reportFromKnow} />
      {report && <DoctorReportView onClose={closeReport} />}
    </>
  );
}

/** Nur für die Ausprobier-Seite: Link zu Name und Anschrift. */
const IMPRINT_URL = process.env.NEXT_PUBLIC_IMPRINT_URL;

const DEMO_MODES: readonly DemoMode[] = ["pill", "cycle"];

/** Schwebende Kapsel, nur in der 9-Monats-Demo (`?demo=…`): Modus und Sprache umschalten oder beenden. */
function DemoBanner({ mode, onMode, onEnd }: { mode: DemoMode; onMode: (m: DemoMode) => void; onEnd: () => void }) {
  const { lang, t } = useI18n();
  const { setLanguage } = useApp();
  return (
    <aside className="demo-bar" aria-label={t.app.demoLabel}>
      <div className="demo-in">
        <span className="demo-t">{t.app.demoTitle}</span>
        <div className="demo-seg" role="group" aria-label={t.app.demoData}>
          {DEMO_MODES.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => mode !== m && onMode(m)}>
              {m === "pill" ? t.app.demoPill : t.app.demoCycle}
            </button>
          ))}
        </div>
        <div className="demo-seg demo-l" role="group" aria-label={t.profile.language}>
          {LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} aria-label={LANG_NAMES[l]} onClick={() => lang !== l && void setLanguage(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        {DEMO_ONLY ? (
          <a className="demo-end" href={REPO_URL} target="_blank" rel="noreferrer">
            {t.app.demoGet}
          </a>
        ) : (
          <button type="button" className="demo-end" onClick={onEnd}>
            {t.app.demoEnd}
          </button>
        )}
      </div>
    </aside>
  );
}
