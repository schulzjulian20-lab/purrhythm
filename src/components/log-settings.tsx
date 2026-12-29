"use client";

import { labelFor } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n/react";
import { levelTitle } from "@/lib/levels";
import { symptomLabel } from "@/lib/own-symptoms";
import { useApp } from "@/lib/store";
import { cleanViewPrefs, itemShown, moveSection, sectionItems, sectionShown, setShown, type SectionId, type ViewPrefs } from "@/lib/view-prefs";
import { Icon } from "./icons";
import { OwnSymptoms } from "./own-symptoms";
import { symptomStyle } from "./symptom-tone";
import { Toggle } from "./ui";

/** „Eintragen anpassen“: Bereiche ein- und ausblenden, umsortieren, einzelne Angaben abwählen. Gilt sofort. */
export function LogSettings() {
  const { viewPrefs, ownSymptoms, updateProfile } = useApp();
  const { lang, t } = useI18n();
  const o = t.customize;
  const change = (fn: (p: ViewPrefs) => ViewPrefs) => void updateProfile((p) => ({ view_prefs: fn(cleanViewPrefs(p.view_prefs)) }));

  const title: Record<SectionId, string> = { mood: t.log.mood, levels: t.levels.both, symptoms: t.log.symptoms, discharge: t.log.discharge, sex: t.log.sexAndLibido, note: t.log.notes };
  const itemLabel = (id: string) =>
    id === "energy" || id === "pain" ? levelTitle(id, lang) : id === "sex_pair" ? o.sexPair : id === "libido" ? t.log.libido : labelFor(id, lang);
  const label = (section: SectionId, item: string) => (section === "symptoms" ? symptomLabel(item, ownSymptoms, lang) : itemLabel(item));

  return (
    <div className="lgs">
      <p className="hint">{o.intro}</p>
      <ul>
        {viewPrefs.order.map((id, i) => {
          const on = sectionShown(viewPrefs, id);
          return (
            <li key={id} className={`card${on ? "" : " off"}`}>
              <div className="lgs-h">
                <b>{title[id]}</b>
                <button type="button" className="ibtn sm" disabled={i === 0} aria-label={o.up(title[id])} onClick={() => change((p) => moveSection(p, id, -1))}>
                  <Icon name="r" className="up" />
                </button>
                <button type="button" className="ibtn sm" disabled={i === viewPrefs.order.length - 1} aria-label={o.down(title[id])} onClick={() => change((p) => moveSection(p, id, 1))}>
                  <Icon name="r" className="down" />
                </button>
                <Toggle checked={on} label={o.show(title[id])} onChange={(v) => change((p) => setShown(p, id, v))} />
              </div>
              {on && sectionItems(viewPrefs, id).length > 0 && (
                <div className="lgs-items" role="group" aria-label={o.items(title[id])}>
                  {sectionItems(viewPrefs, id).map((item) => {
                    const shown = itemShown(viewPrefs, item);
                    return (
                      <button
                        key={item}
                        type="button"
                        className={id === "symptoms" ? "tn-sym" : undefined}
                        style={id === "symptoms" ? symptomStyle(item, ownSymptoms) : undefined}
                        aria-pressed={shown}
                        onClick={() => change((p) => setShown(p, item, !shown))}
                      >
                        <Icon name={shown ? "check" : "plus"} />
                        {label(id, item)}
                      </button>
                    );
                  })}
                </div>
              )}
              {on && id === "symptoms" && <OwnSymptoms />}
            </li>
          );
        })}
      </ul>
      <p className="hint">{o.kept}</p>
    </div>
  );
}
