"use client";

import { ACCENTS } from "@/lib/accent";
import { useI18n } from "@/lib/i18n/react";
import { useApp } from "@/lib/store";
import type { ThemeMode } from "@/lib/types";
import { accentOf, cleanViewPrefs, isOn, sectionShown, setAccent, setOn, setWeekStart, weekStartOf, type ShowKey, type ViewPrefs, type WeekStart } from "@/lib/view-prefs";
import { Row, Segmented, Toggle } from "./ui";

/** Einstellungen → Anzeige & Aussehen: Tag und Nacht, Farbe, was zu sehen ist, Wochenstart. */
export function DisplaySettings() {
  const { profile, viewPrefs, pill, updateProfile } = useApp();
  const { t } = useI18n();
  const o = t.profile;
  const change = (fn: (p: ViewPrefs) => ViewPrefs) => void updateProfile((p) => ({ view_prefs: fn(cleanViewPrefs(p.view_prefs)) }));
  const accent = accentOf(viewPrefs);
  const show = (key: ShowKey, title: string, sub: string) => (
    <Row title={title} sub={sub}>
      <Toggle checked={isOn(viewPrefs, key)} onChange={(v) => change((p) => setOn(p, key, v))} label={title} />
    </Row>
  );

  return (
    <div className="rise" style={{ ["--s" as string]: 3 }}>
      <p className="set-h">{o.display}</p>
      <div className="card set">
        <div className="row col" style={{ gap: 10, paddingTop: 12, paddingBottom: 12 }}>
          <span className="row-t">
            <b>{o.dayNight}</b>
          </span>
          <Segmented<ThemeMode>
            label={o.dayNight}
            value={profile.theme_mode}
            onChange={(v) => void updateProfile({ theme_mode: v })}
            options={[
              { value: "auto", label: o.auto },
              { value: "light", label: o.day },
              { value: "dark", label: o.night },
            ]}
          />
        </div>
        {profile.theme_mode === "auto" && (
          <>
            <Row title={o.dayFrom}>
              <input
                type="time"
                className="field time-in"
                aria-label={o.dayFrom}
                value={profile.day_start}
                onChange={(e) => e.target.value && void updateProfile({ day_start: e.target.value })}
              />
            </Row>
            <Row title={o.nightFrom}>
              <input
                type="time"
                className="field time-in"
                aria-label={o.nightFrom}
                value={profile.night_start}
                onChange={(e) => e.target.value && void updateProfile({ night_start: e.target.value })}
              />
            </Row>
          </>
        )}
        <div className="row col" style={{ gap: 10, paddingTop: 12, paddingBottom: 12 }}>
          <span className="row-t">
            <b>{o.accent}</b>
          </span>
          <div className="swatches" role="group" aria-label={o.accent}>
            {ACCENTS.map((id) => (
              <button key={id} type="button" className={`swatch sw-${id}`} aria-pressed={id === accent} onClick={() => change((p) => setAccent(p, id))}>
                <i aria-hidden="true" />
                {o.accents[id]}
              </button>
            ))}
          </div>
        </div>
        {!pill.enabled && (
          <Row title={o.showFertile} sub={o.showFertileSub}>
            <Toggle checked={profile.show_fertile !== false} onChange={(v) => void updateProfile({ show_fertile: v })} label={o.showFertile} />
          </Row>
        )}
        {show("showCat", o.showCat, o.showCatSub)}
        {/* Ist die Stimmung ganz ausgeblendet, gibt es auch keine Karte zum Umschalten */}
        {sectionShown(viewPrefs, "mood") && show("showTodayMood", o.showMood, o.showMoodSub)}
        {show("showGames", o.showGames, o.showGamesSub)}
        <div className="row col" style={{ gap: 10, paddingTop: 12, paddingBottom: 12 }}>
          <span className="row-t">
            <b>{o.weekStart}</b>
          </span>
          <Segmented<WeekStart>
            label={o.weekStart}
            value={weekStartOf(viewPrefs)}
            onChange={(v) => change((p) => setWeekStart(p, v))}
            options={[
              { value: "mon", label: o.monday },
              { value: "sun", label: o.sunday },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
