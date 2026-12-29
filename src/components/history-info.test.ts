import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/lib/i18n/en";
import { de } from "@/lib/i18n/de";
import { DEFAULT_VIEW_PREFS } from "@/lib/view-prefs";

const app = vi.hoisted(() => ({ stats: {} as Record<string, unknown>, info: null as unknown }));
vi.mock("@/lib/store", () => ({
  useApp: () => ({
    stats: app.stats,
    info: app.info,
    profile: { avg_cycle_length: 28, avg_period_length: 5 },
    shownLogs: [],
    periodDays: [],
    viewPrefs: DEFAULT_VIEW_PREFS,
    today: "2026-12-20",
    pillToday: null,
    pillSpans: [],
  }),
}));
vi.mock("./cycle-history", () => ({ CycleCard: () => null }));

import { HistoryView, StatsInfoButton, StatsNotes } from "./history";

const noop = () => {};
const view = () => renderToStaticMarkup(createElement(HistoryView, { onOpenReport: noop, onOpenKnowledge: noop, onOpenDay: noop, onOpenSheet: noop }));
const NOTES = [de.history.basis, de.history.forecastBasis(28), de.history.excluded(1)];

describe("Verlauf: Erklärungen zu den Kennzahlen", () => {
  beforeEach(() => {
    app.stats = { avgCycleLength: 31, avgPeriodLength: 4, cycleStdDev: 2, shortestCycle: 27, longestCycle: 33, regularity: "regular", validCycleCount: 5, excludedCycles: 1 };
    app.info = { reliable: true, cycleLength: 28 };
  });

  it("sind anfangs zugeklappt und stehen nur im Aufklapper", () => {
    const html = view();
    const button = /<button[^>]*class="st-i"[^>]*>/.exec(html)![0];
    expect(button).toContain('aria-expanded="false"');
    expect(button).toContain(`aria-label="${de.history.statsInfo}"`);
    const id = /aria-controls="([^"]+)"/.exec(button)![1];
    const fold = html.indexOf(`<div class="fold" id="${id}" inert=""`);
    expect(fold).toBeGreaterThan(-1);
    for (const n of NOTES) {
      expect(html.split(n)).toHaveLength(2);
      expect(html.indexOf(n)).toBeGreaterThan(fold);
    }
  });

  it("zeigen nur, was zutrifft; ohne Erklärung gibt es kein (i)", () => {
    app.stats = { ...app.stats, excludedCycles: 0 };
    app.info = { reliable: true, cycleLength: 31 };
    expect(view()).toContain(NOTES[0]);
    expect(view()).not.toContain(de.history.forecastBasis(31));
    app.stats = { ...app.stats, avgCycleLength: null, validCycleCount: 0 };
    expect(view()).not.toContain("st-i");
    expect(view()).not.toContain("st-notes");
  });

  it("ein Tipp auf (i) meldet das Umschalten, offen sind sie sichtbar und bedienbar", () => {
    const onToggle = vi.fn();
    StatsInfoButton({ open: false, id: "x", label: "", onToggle }).props.onClick();
    expect(onToggle).toHaveBeenCalledOnce();
    expect(renderToStaticMarkup(createElement(StatsInfoButton, { open: true, id: "x", label: "", onToggle }))).toContain('aria-expanded="true"');
    const html = renderToStaticMarkup(createElement(StatsNotes, { open: true, id: "x", notes: NOTES }));
    expect(html).toContain('class="fold on" id="x"');
    expect(html).not.toContain("inert");
  });

  it("die Beschriftung kommt ohne Gedankenstrich aus", () => {
    for (const s of [de.history.statsInfo, en.history.statsInfo]) expect(s).not.toMatch(/[–—]/);
  });
});
