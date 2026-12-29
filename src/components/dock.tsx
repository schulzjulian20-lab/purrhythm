"use client";

import type { CSSProperties } from "react";
import { useI18n } from "@/lib/i18n/react";
import { Icon, type IconName } from "./icons";

export type Tab = "heute" | "kalender" | "spiele" | "verlauf";

export const TABS: readonly { id: Tab; icon: IconName }[] = [
  { id: "heute", icon: "today" },
  { id: "kalender", icon: "cal" },
  { id: "spiele", icon: "games" },
  { id: "verlauf", icon: "chart" },
];
export const TAB_KEY = { heute: "today", kalender: "calendar", spiele: "games", verlauf: "history" } as const;

/** Sind die Spiele ausgeblendet, führt jeder Weg dorthin zu „Heute“. */
export const reachableTab = (tab: Tab, games: boolean): Tab => (tab === "spiele" && !games ? "heute" : tab);

interface DockProps {
  tab: Tab;
  /** Aus: drei Reiter in einer Leiste, das Plus steht rechts daneben. */
  games: boolean;
  away: boolean;
  inert: boolean;
  onTab: (tab: Tab) => void;
  onLog: () => void;
}

export function Dock({ tab, games, away, inert, onTab, onLog }: DockProps) {
  const { t } = useI18n();
  const tabs = TABS.filter((x) => reachableTab(x.id, games) === x.id);
  const at = tabs.findIndex((x) => x.id === tab);
  const indicator = <span className="tab-ind" style={{ "--ti": at, "--tg": games && at >= 2 ? "76px" : "0px" } as CSSProperties} aria-hidden="true" />;
  const button = (x: (typeof TABS)[number]) => (
    <button key={x.id} type="button" className="tab" aria-current={tab === x.id ? "page" : undefined} onClick={() => onTab(x.id)}>
      <Icon name={x.icon} />
      <span>{t.nav[TAB_KEY[x.id]]}</span>
    </button>
  );
  const plus = (
    <button type="button" className="fab" onClick={onLog} aria-label={t.nav.log}>
      <Icon name="plus" />
    </button>
  );

  return (
    <nav className={`dock${games ? "" : " split"}${away ? " away" : ""}`} inert={inert} aria-label={t.nav.label}>
      {games ? (
        <>
          {indicator}
          {tabs.slice(0, 2).map(button)}
          {plus}
          {tabs.slice(2).map(button)}
        </>
      ) : (
        <>
          <div className="dock-tabs">
            {indicator}
            {tabs.map(button)}
          </div>
          {plus}
        </>
      )}
    </nav>
  );
}
