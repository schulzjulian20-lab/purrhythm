"use client";

import { MIN_VALID_CYCLE, MAX_VALID_CYCLE } from "@/lib/cycle-engine";
import { useEffect, useRef, useState } from "react";
import { parseBackupText, MAX_BACKUP_BYTES, type AppBackup } from "@/lib/backup";
import { DEMO_ONLY, type DemoMode } from "@/lib/demo-mode";
import { REMINDERS_AVAILABLE } from "@/lib/features";
import { usePush, type PushApi } from "@/lib/push-client";
import { changeScheme, DEFAULT_PILL_PREFS, type PillInactive, type PillPrefs, type PillRegimen } from "@/lib/pill";
import { useApp } from "@/lib/store";
import type { ReminderPrefs } from "@/lib/types";
import { seedDemo } from "./demo-data";
import { LangSwitch } from "./lang-switch";
import { LogSettings } from "./log-settings";
import { Icon } from "./icons";
import { useSheetChrome, useSheetDrag } from "./sheet-drag";
import { Row, Segmented, Stepper, Toggle } from "./ui";
import { DisplaySettings } from "./display-settings";
import { ReminderCard } from "./reminder-card";
import { saveFile } from "@/lib/save-file";
import { LOCALE, type Lang } from "@/lib/i18n";
import { PARTNER_ENABLED } from "@/lib/partner";
import { currentPlatform } from "@/lib/platform";
import { useI18n } from "@/lib/i18n/react";

/** Feste Reihenfolge (Object.keys würde „28“ als Zahl-Schlüssel nach vorn sortieren). */
const PILL_ORDER: PillRegimen[] = ["21+7", "24+4", "28"];

const IMPRINT_URL = process.env.NEXT_PUBLIC_IMPRINT_URL;

/** Dezentes Profil-Icon oben rechts neben Sonne/Mond (44 × 44 Trefferfläche). */
export function ProfileButton({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="pf-btn" onClick={onOpen} aria-label={t.profile.open}>
      <span className="pf-ic">
        <Icon name="user" />
      </span>
    </button>
  );
}

/** Profil als eigenes Vollbild-Sheet: „Zurück“ oder nach unten wischen schließt. */
export function ProfileSheet({ open, onClose, onToast, onOpenReport, onOpenDiscover }: { open: boolean; onClose: () => void; onToast: (t: string) => void; onOpenReport: () => void; onOpenDiscover: () => void }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(open);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  if (open && !shown) setShown(true);

  useEffect(() => {
    if (open) {
      bodyRef.current?.scrollTo({ top: 0 });
      return;
    }
    const timer = setTimeout(() => setShown(false), 520);
    return () => clearTimeout(timer);
  }, [open]);

  useSheetChrome(open, onClose, titleRef, ".pf-sheet");
  useSheetDrag({ open, onClose, sheetRef, scrimRef, bodyRef });

  return (
    <>
      <div ref={scrimRef} className={`scrim${open ? " on" : ""}`} onClick={onClose} aria-hidden="true" />
      <div ref={sheetRef} className={`sheet pz pf-sheet${open ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="pf-title" inert={!open}>
        <div className="sh-top" data-sheet-handle>
          <div className="grab" aria-hidden="true" />
          <div className="pz-h">
            <button type="button" className="pz-back" onClick={onClose} aria-label={t.common.back}>
              <Icon name="l" />
              <span>{t.common.back}</span>
            </button>
            <h2 id="pf-title" ref={titleRef} tabIndex={-1}>
              {t.profile.title}
            </h2>
            <span className="pz-h-sp" />
          </div>
        </div>
        <div className="pz-b pf-b" ref={bodyRef}>
          {shown && <ProfileView embedded onToast={onToast} onOpenReport={onOpenReport} onOpenDiscover={onOpenDiscover} />}
        </div>
      </div>
    </>
  );
}

export function ProfileView({ onToast, onOpenReport, onOpenDiscover, embedded = false }: { onToast: (t: string) => void; onOpenReport: () => void; onOpenDiscover: () => void; embedded?: boolean }) {
  const app = useApp();
  const { profile, updateProfile, auth, syncStatus, devTools, pill, today } = app;
  const push = usePush();
  const { t } = useI18n();
  const o = t.profile;
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [logSettings, setLogSettings] = useState(false);
  const taps = useRef<{ n: number; t: number }>({ n: 0, t: 0 });

  /** Versteckte Entwickler-Ecke: 5× schnell auf die Fußzeile tippen. */
  const tapFooter = () => {
    if (!devTools) return;
    const now = Date.now();
    const tp = taps.current;
    tp.n = now - tp.t < 700 ? tp.n + 1 : 1;
    tp.t = now;
    if (tp.n >= 5) {
      tp.n = 0;
      setDevOpen((v) => !v);
      onToast(devOpen ? o.cornerHidden : o.cornerShown);
    }
  };

  const rp = profile.reminder_prefs;
  // Auf dem gespeicherten Stand rechnen: ein anderer Tab kann inzwischen etwas geändert haben
  const setRp = (patch: Partial<ReminderPrefs>) => void updateProfile((p) => ({ reminder_prefs: { ...p.reminder_prefs, ...patch } }));
  const setPill = (patch: Partial<PillPrefs>) => void updateProfile((p) => ({ pill_prefs: changeScheme({ ...DEFAULT_PILL_PREFS, ...p.pill_prefs }, patch, today) }));

  const commitName = () => {
    if (nameDraft === null) return;
    const v = nameDraft.trim();
    if (v !== profile.display_name) void updateProfile({ display_name: v });
    setNameDraft(null);
  };

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {!embedded && (
        <header className="hd rise" style={{ ["--s" as string]: 0 }}>
          <p className="eyebrow">{o.eyebrow}</p>
          <h1>{o.heading}</h1>
        </header>
      )}

      <div className="rise" style={{ ["--s" as string]: 1 }}>
        <p className="set-h">{o.you}</p>
        <div className="card set">
          <div className="row col" style={{ gap: 10, paddingTop: 12, paddingBottom: 12 }}>
            <span className="row-t">
              <b>{o.language}</b>
            </span>
            <LangSwitch />
          </div>
          <div className="row col" style={{ gap: 8, paddingTop: 12, paddingBottom: 12 }}>
            <label htmlFor="pf-name" className="row-t">
              <b>{o.nameAsk}</b>
            </label>
            <input
              id="pf-name"
              className="field"
              value={nameDraft ?? profile.display_name}
              maxLength={40}
              autoComplete="given-name"
              enterKeyHint="done"
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
          </div>
          <button type="button" className="row lgs-row" onClick={onOpenDiscover}>
            <span className="row-t">
              <b>{t.discover.title}</b>
              <small>{t.discover.start}</small>
            </span>
            <Icon name="r" />
          </button>
        </div>
      </div>

      <div className="rise" style={{ ["--s" as string]: 2 }}>
        <p className="set-h">{o.cycle}</p>
        <div className="card set">
          <Row title={o.cycleLength} sub={o.learns}>
            <Stepper value={profile.avg_cycle_length} min={MIN_VALID_CYCLE} max={MAX_VALID_CYCLE} unit={t.common.dayUnit} label={o.cycleLength} onChange={(v) => void updateProfile({ avg_cycle_length: v })} />
          </Row>
          <Row title={o.periodLength}>
            <Stepper value={profile.avg_period_length} min={2} max={10} unit={t.common.dayUnit} label={o.periodLength} onChange={(v) => void updateProfile({ avg_period_length: v })} />
          </Row>
          <Row title={o.takePill} sub={pill.enabled ? o.showsBlister : o.wouldShowBlister}>
            <Toggle
              checked={pill.enabled}
              onChange={(v) => setPill({ enabled: v })}
              label={o.takePill}
            />
          </Row>
          {pill.enabled && (
            <>
              <div className="row col" style={{ gap: 10, paddingTop: 12 }}>
                <span className="row-t">
                  <b>{o.scheme}</b>
                </span>
                <Segmented<PillRegimen>
                  label={o.scheme}
                  value={pill.regimen}
                  onChange={(v) => setPill({ regimen: v })}
                  options={PILL_ORDER.map((id) => ({ value: id, label: t.pill.regimens[id].label }))}
                />
              </div>
              {pill.regimen !== "28" && (
                <div className="row col" style={{ gap: 10, paddingTop: 12 }}>
                  <span className="row-t">
                    <b>{t.pill.inactive}</b>
                  </span>
                  <Segmented<PillInactive>
                    label={t.pill.inactive}
                    value={pill.inactive ?? "pause"}
                    onChange={(v) => setPill({ inactive: v })}
                    options={[
                      { value: "pause", label: t.pill.pause },
                      { value: "tablets", label: t.pill.tablets },
                    ]}
                  />
                </div>
              )}
              <Row title={o.packStart} sub={o.packStartSub(t.pill.regimens[pill.regimen].sub)}>
                <input
                  type="date"
                  className="field time-in date-in"
                  aria-label={o.packStart}
                  value={pill.packStart ?? today}
                  max={today}
                  onChange={(e) => e.target.value && setPill({ packStart: e.target.value })}
                />
              </Row>
              {REMINDERS_AVAILABLE && (
                <Row title={o.daily} sub={o.dailySub}>
                  <Toggle checked={pill.reminderEnabled} onChange={(v) => setPill({ reminderEnabled: v })} label={o.dailyLabel} />
                </Row>
              )}
              {REMINDERS_AVAILABLE && pill.reminderEnabled && (
                <Row title={t.common.time}>
                  <input
                    type="time"
                    className="field time-in"
                    aria-label={o.pillTime}
                    value={pill.reminderTime}
                    onChange={(e) => e.target.value && setPill({ reminderTime: e.target.value })}
                  />
                </Row>
              )}
            </>
          )}
        </div>
      </div>

      {REMINDERS_AVAILABLE ? <div className="rise" style={{ ["--s" as string]: 2 }}>
        <p className="set-h">{o.remindersAndPush}</p>
        <div className="card set">
          {pill.enabled ? (
            <Row title={o.withPill} sub={o.withPillSub} />
          ) : (
            <>
            <Row title={o.gentle} sub={o.gentleSub}>
              <Toggle checked={rp.enabled} onChange={(v) => setRp({ enabled: v })} label={o.reminders} />
            </Row>
            {rp.enabled && (
              <>
                <Row title={t.common.time} sub={o.whenBest}>
                  <input
                    type="time"
                    className="field time-in"
                    aria-label={o.reminderTime}
                    value={rp.time}
                    onChange={(e) => e.target.value && setRp({ time: e.target.value })}
                  />
                </Row>
                <Row title={o.beforePeriod}>
                  <Stepper value={rp.daysBeforePeriod} min={0} max={7} unit={o.beforeUnit} label={o.beforeLabel} onChange={(v) => setRp({ daysBeforePeriod: v })} />
                </Row>
                <Row title={o.onFirstDay}>
                  <Toggle checked={rp.onPeriodStart} onChange={(v) => setRp({ onPeriodStart: v })} label={o.onFirstDayLabel} />
                </Row>
                <Row title={o.fertileWindow}>
                  <Toggle checked={rp.fertileWindow} onChange={(v) => setRp({ fertileWindow: v })} label={o.fertileWindowLabel} />
                </Row>
                <Row title={o.pmsHint} sub={o.pmsHintSub}>
                  <Toggle checked={rp.pmsHint} onChange={(v) => setRp({ pmsHint: v })} label={o.pmsHint} />
                </Row>
              </>
            )}
            </>
          )}
          <PushBlock push={push} onToast={onToast} />
        </div>
      </div> : <ReminderCard />}

      <DisplaySettings />

      <div className="rise" style={{ ["--s" as string]: 3 }}>
        <p className="set-h">{o.logging}</p>
        <div className="card set">
          <button type="button" className="row lgs-row" aria-expanded={logSettings} onClick={() => setLogSettings((v) => !v)}>
            <span className="row-t">
              <b>{t.customize.title}</b>
              <small>{t.customize.sub}</small>
            </span>
            <Icon name="r" />
          </button>
        </div>
        {logSettings && <LogSettings />}
      </div>

      <div className="rise" style={{ ["--s" as string]: 4 }}>
        <p className="set-h">{o.data}</p>
        <button type="button" className="card doc-link" onClick={onOpenReport}>
          <span className="doc-link-ic" aria-hidden="true">
            <Icon name="doc" />
          </span>
          <span className="doc-link-t">
            <b>{o.doctorTitle}</b>
            <small>{o.doctorSub}</small>
          </span>
          <Icon name="r" className="doc-link-go" />
        </button>
        <BackupBlock onToast={onToast} />
        {(app.demoAvailable || app.demoMode) && (
          <div className="card set">
            <div className={`row col demo-pick${app.demoMode ? " on" : ""}`}>
              <span className="row-t">
                <b>{o.demo}</b>
              </span>
              <Segmented<"off" | DemoMode>
                label={o.demo}
                value={app.demoMode ?? "off"}
                onChange={(v) => {
                  if (v === (app.demoMode ?? "off")) return;
                  const world = profile.theme_mode;
                  app.setDemoMode(v === "off" ? null : v);
                  // Wechsel zwischen den Demos bringt ein frisches Profil mit: gewählte Tag-/Nacht-Welt behalten
                  if (v !== "off" && app.demoMode) void updateProfile({ theme_mode: world });
                }}
                options={[
                  ...(DEMO_ONLY ? [] : [{ value: "off" as const, label: o.demoOff }]),
                  { value: "pill", label: t.app.demoPill },
                  { value: "cycle", label: t.app.demoCycle },
                ]}
              />
              <small className="demo-pick-sub">
                <span>{o.demoNote1}</span> <span>{o.demoNote2}</span>
              </small>
            </div>
          </div>
        )}
      </div>

      <div className="acct rise" style={{ ["--s" as string]: 5 }}>
        <span className={`sync-dot ${syncStatus}`} aria-hidden="true" />
        <span className="acct-t">
          {o.sync[syncStatus]}
          {auth.status === "signed-in" && auth.email ? <small>{auth.email}</small> : null}
        </span>
        {auth.status === "signed-in" && (
          <>
            <button type="button" className="acct-b" aria-label={o.syncNow} disabled={syncStatus === "syncing"} onClick={() => void app.syncNow()}>
              <Icon name="refresh" />
            </button>
            {auth.configured && (
              <button type="button" className="acct-out" onClick={() => void auth.signOut()}>
                {o.signOut}
              </button>
            )}
          </>
        )}
      </div>

      {devTools && devOpen && (
        <div className="rise" style={{ ["--s" as string]: 0 }}>
          <p className="set-h">{o.testCorner}</p>
          <div className="card set">
            {PARTNER_ENABLED && <Row title={o.sampleNote} sub={o.sampleNoteSub}>
              <button
                type="button"
                className="btn btn-s"
                style={{ minHeight: 44, padding: "0 16px" }}
                disabled={busy !== null}
                onClick={() =>
                  run("note", async () => {
                    await devTools.addDemoNote(
                      t.partner.sampleNotes[app.notes.length % t.partner.sampleNotes.length],
                      ["💜", "🌙", "☕", "🌸"][app.notes.length % 4],
                    );
                    onToast(o.noteReady);
                  })
                }
              >
                {o.add}
              </button>
            </Row>}
            <Row title={o.demoCycles} sub={o.demoCyclesSub}>
              <button
                type="button"
                className="btn btn-s"
                style={{ minHeight: 44, padding: "0 16px" }}
                disabled={busy !== null}
                onClick={() =>
                  run("seed", async () => {
                    const r = await seedDemo(app.today, app.setPeriodDays, app.saveLog, t.demo.notes[0]);
                    onToast(o.seeded(r.cycles, r.logs));
                  })
                }
              >
                {busy === "seed" ? o.seeding : o.seed}
              </button>
            </Row>
          </div>
        </div>
      )}
      <button type="button" className="foot" onClick={tapFooter} aria-label={o.footLabel}>
        {o.foot}
      </button>
      {IMPRINT_URL && (
        <p className="demo-foot" style={{ marginTop: 0 }}>
          <a href={IMPRINT_URL} target="_blank" rel="noreferrer">
            {t.app.imprint}
          </a>
        </p>
      )}
    </>
  );
}

const fmtExported = (iso: string, lang: Lang) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" });
};

/** „Sicherung speichern / einspielen“: kleine JSON-Datei für Gerätewechsel oder ganz ohne Cloud. */
/** Aufgeklappte Rückfrage samt Knöpfen ins Bild holen. */
const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

function BackupBlock({ onToast }: { onToast: (t: string) => void }) {
  const app = useApp();
  const { lang, t } = useI18n();
  const o = t.backup;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppBackup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    const backup = app.makeBackup();
    const json = JSON.stringify(backup, null, 2);
    const name = o.fileName(app.today);
    const file = new File([json], name, { type: "application/json" });
    try {
      // iPhone: Teilen-Menü („In Dateien sichern“); sonst klassischer Download
      if (await saveFile(file, o.fileTitle)) onToast(o.saved(backup.period_days.length, backup.daily_logs.length));
    } catch {
      setError(o.saveFailed);
    }
  };

  const pick = async (f: File | undefined) => {
    setError(null);
    setPending(null);
    if (!f) return;
    if (f.size > MAX_BACKUP_BYTES) {
      setError(o.tooBig);
      return;
    }
    try {
      const res = parseBackupText(await f.text(), undefined, lang);
      if (res.ok) setPending(res.data);
      else setError(res.error);
    } catch {
      setError(o.unreadable);
    }
  };

  const restore = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await app.restoreBackup(pending);
      onToast(o.restored(pending.period_days.length, pending.daily_logs.length));
      setPending(null);
    } catch {
      setError(o.restoreFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card set" id="pf-backup">
      <Row title={o.saveTitle} sub={o.saveSub}>
        <button type="button" className="btn btn-s" style={{ minHeight: 44, padding: "0 16px" }} onClick={() => void save()}>
          <Icon name="share" /> {t.common.save}
        </button>
      </Row>
      <Row title={o.restoreTitle} sub={o.restoreSub}>
        <button type="button" className="btn btn-s" style={{ minHeight: 44, padding: "0 16px" }} onClick={() => fileRef.current?.click()}>
          {o.restore}
        </button>
      </Row>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label={o.pickFile}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {!app.demoMode && <DeleteAll />}
      {error && (
        <p className="err bk-msg" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <div className="bk-confirm" ref={intoView} role="alertdialog" aria-labelledby="bk-h" aria-describedby="bk-d">
          <b id="bk-h">{o.confirm(fmtExported(pending.exported_at, lang))}</b>
          <p id="bk-d">{o.confirmText(pending.period_days.length, pending.daily_logs.length)}</p>
          <div className="bk-act">
            <button type="button" className="btn btn-ghost" onClick={() => setPending(null)} disabled={busy}>
              {t.common.cancel}
            </button>
            <button type="button" className="btn btn-p" onClick={() => void restore()} disabled={busy}>
              {busy ? o.restoring : o.yes}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** „Alle Daten löschen“ mit Rückfrage. */
function DeleteAll() {
  const app = useApp();
  const { t } = useI18n();
  const o = t.erase;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cloud = app.auth.configured;

  return (
    <>
      <Row title={o.title} sub={cloud ? o.subCloud : o.subLocal}>
        <button type="button" className="btn btn-danger" style={{ minHeight: 44, padding: "0 16px" }} onClick={() => setAsking(true)}>
          {o.button}
        </button>
      </Row>
      {error && (
        <p className="err bk-msg" role="alert">
          {error}
        </p>
      )}
      {asking && (
        <div className="bk-confirm" ref={intoView} role="alertdialog" aria-labelledby="del-h" aria-describedby="del-d">
          <b id="del-h">{o.ask}</b>
          <p id="del-d">
            {o.text}
            {cloud ? o.accountStays : ""}
          </p>
          <div className="bk-act">
            <button type="button" className="btn btn-ghost" onClick={() => setAsking(false)} disabled={busy}>
              {t.common.cancel}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                const failed = await app.deleteAllData();
                if (failed) {
                  setError(failed);
                  setBusy(false);
                  setAsking(false);
                }
              }}
            >
              {busy ? o.busy : o.yes}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function PushBlock({ push, onToast }: { push: PushApi; onToast: (t: string) => void }) {
  const { state, busy, error } = push;
  const { t } = useI18n();
  const o = t.push;
  return (
    <div className="row col" style={{ gap: 10 }}>
      <div className="row-t">
        <b>{o.title}</b>
        <small>
          {state === "subscribed"
            ? o.active
            : state === "default"
              ? (PARTNER_ENABLED ? o.wantAll : o.want)
              : state === "needs-install"
                ? o.needsInstall
                : state === "denied"
                  ? currentPlatform() === "ios"
                    ? o.deniedIos
                    : o.denied
                  : o.unsupported}
        </small>
      </div>
      {error && <p className="err">{error}</p>}
      {state === "default" && (
        <button
          type="button"
          className="btn btn-p w-full"
          disabled={busy}
          onClick={async () => {
            const ok = await push.enable();
            if (ok) onToast(o.on);
          }}
        >
          <Icon name="bell" /> {busy ? t.common.wait : o.enable}
        </button>
      )}
      {state === "subscribed" && (
        <div className="grid gap-2">
          <button
            type="button"
            className="btn btn-s w-full"
            disabled={busy}
            onClick={async () => {
              const ok = await push.sendTest();
              if (ok) onToast(o.testSent);
            }}
          >
            {o.test}
          </button>
          <button type="button" className="btn btn-ghost w-full" disabled={busy} onClick={() => void push.disable()}>
            {o.disable}
          </button>
        </div>
      )}
    </div>
  );
}
