import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Dock, reachableTab, type Tab } from "./dock";

const render = (games: boolean, tab: Tab = "heute") =>
  renderToStaticMarkup(createElement(Dock, { tab, games, away: false, inert: false, onTab: () => {}, onLog: () => {} }));

/** Reihenfolge der Knöpfe; das Plus hat nur ein aria-label. */
const order = (html: string) =>
  [...html.matchAll(/<button[^>]*class="(tab|fab)"[^>]*>.*?<\/button>/g)].map((m) => (m[1] === "fab" ? "+" : /<span>([^<]+)<\/span>/.exec(m[0])![1]));

describe("Leiste unten", () => {
  it("mit Spielen: vier Reiter, das Plus in der Mitte", () => {
    const html = render(true);
    expect(order(html)).toEqual(["Heute", "Kalender", "+", "Spiele", "Verlauf"]);
    expect(html).not.toContain("split");
    expect(html).not.toContain("dock-tabs");
  });

  it("ohne Spiele: drei Reiter in der Leiste, das Plus rechts daneben", () => {
    const html = render(false);
    expect(order(html)).toEqual(["Heute", "Kalender", "Verlauf", "+"]);
    expect(html).toContain('class="dock split"');
    expect(html).toMatch(/<div class="dock-tabs">.*Verlauf.*<\/div><button[^>]*class="fab"/);
  });

  it("die Markierung sitzt in beiden Leisten unter dem offenen Reiter", () => {
    expect(render(true, "verlauf")).toContain("--ti:3;--tg:76px");
    expect(render(false, "verlauf")).toContain("--ti:2;--tg:0px");
    expect(render(false, "verlauf").match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("ausgeblendete Spiele führen zu „Heute“, alle anderen Reiter bleiben", () => {
    expect(reachableTab("spiele", false)).toBe("heute");
    expect(reachableTab("spiele", true)).toBe("spiele");
    for (const tab of ["heute", "kalender", "verlauf"] as const) expect(reachableTab(tab, false)).toBe(tab);
  });
});
