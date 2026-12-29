"use client";

import { useState } from "react";
import { REPO_URL } from "@/lib/brand";
import { useI18n } from "@/lib/i18n/react";
import { changeScheme, DEFAULT_PILL_PREFS, type PillPrefs } from "@/lib/pill";
import { dismissPushNote, pushNoteDismissed } from "@/lib/push-note";
import { useApp } from "@/lib/store";
import { Icon } from "./icons";
import { Row, Toggle } from "./ui";

/** Erinnerungen ohne Server: mit Pille der Hinweis auf Heute, dann ehrlich der einfachste Weg und der Weg zu echten Push-Nachrichten. */
export function ReminderCard() {
  const { pill, today, updateProfile } = useApp();
  const { t } = useI18n();
  const o = t.localReminders;
  const [noteOpen, setNoteOpen] = useState(() => !pushNoteDismissed());
  const guide = `${REPO_URL}/blob/main/${o.guideUrl}`;
  const setPill = (patch: Partial<PillPrefs>) => void updateProfile((p) => ({ pill_prefs: changeScheme({ ...DEFAULT_PILL_PREFS, ...p.pill_prefs }, patch, today) }));

  return (
    <div className="rise" style={{ ["--s" as string]: 2 }}>
      <p className="set-h">{t.profile.reminders}</p>
      <div className="card set">
        {pill.enabled && (
          <>
            <Row title={o.onToday} sub={o.onTodaySub}>
              <Toggle checked={pill.reminderEnabled} onChange={(v) => setPill({ reminderEnabled: v })} label={o.onToday} />
            </Row>
            {pill.reminderEnabled && (
              <Row title={t.common.time}>
                <input
                  type="time"
                  className="field time-in"
                  aria-label={t.profile.pillTime}
                  value={pill.reminderTime}
                  onChange={(e) => e.target.value && setPill({ reminderTime: e.target.value })}
                />
              </Row>
            )}
          </>
        )}
        <div className="row rem-off">
          <Icon name="bell" />
          <div className="row-t">
            <b>{o.offlineTitle}</b>
            <p>{o.offline}</p>
            <p>{pill.enabled ? o.offlinePill : o.offlinePeriod}</p>
          </div>
        </div>
        {!noteOpen && (
          <p className="hint rem-own">
            <a href={guide} target="_blank" rel="noreferrer">
              {o.pushShort}
            </a>
          </p>
        )}
      </div>
      {noteOpen && (
        <aside className="ctip rem-push" aria-label={o.pushTitle}>
          <Icon name="sparkle" />
          <div>
            <b>{o.pushTitle}</b>
            <p>{o.push}</p>
            <p>{o.pushHow}</p>
            <div className="rem-push-go">
              <a className="ctip-go" href={guide} target="_blank" rel="noreferrer">
                {o.pushGuide}
                <Icon name="r" />
              </a>
              <a className="ctip-go" href={`${REPO_URL}/blob/main/AI-SETUP.md`} target="_blank" rel="noreferrer">
                {o.pushAi}
                <Icon name="r" />
              </a>
            </div>
          </div>
          <button
            type="button"
            className="ctip-x"
            aria-label={o.pushDismiss}
            onClick={() => {
              dismissPushNote();
              setNoteOpen(false);
            }}
          >
            <Icon name="x" />
          </button>
        </aside>
      )}
    </div>
  );
}
