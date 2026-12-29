import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { dictOf } from "@/lib/i18n";
import { DEFAULT_PILL_PREFS } from "@/lib/pill";
import { DEFAULT_APP_PROFILE } from "@/lib/types";
import { cleanViewPrefs } from "@/lib/view-prefs";

afterEach(() => {
  vi.resetModules();
  for (const m of ["@/lib/store", "@/lib/i18n/react", "@/lib/push-client"]) vi.doUnmock(m);
});

async function settings(lang: "de" | "en", app: object = {}) {
  vi.resetModules();
  vi.doMock("@/lib/i18n/react", () => ({ useI18n: () => ({ lang, t: dictOf(lang) }) }));
  vi.doMock("@/lib/push-client", () => ({ usePush: () => ({}) }));
  vi.doMock("@/lib/store", () => ({
    useApp: () => ({
      profile: DEFAULT_APP_PROFILE,
      pill: DEFAULT_PILL_PREFS,
      viewPrefs: cleanViewPrefs(undefined),
      auth: { status: "local", configured: false },
      syncStatus: "local",
      today: "2026-12-20",
      now: new Date(2026, 11, 20, 12, 0),
      info: null,
      ...app,
    }),
  }));
  const { ProfileView } = await import("./profile");
  const none = () => {};
  return renderToStaticMarkup(createElement(ProfileView, { embedded: true, onToast: none, onOpenReport: none, onOpenDiscover: none }));
}

const decode = (s: string) => s.replaceAll("&amp;", "&").replaceAll("&#x27;", "'");

it.each(["de", "en"] as const)("Einstellungen: sechs Gruppen, die Sprache steht ganz oben (%s)", async (lang) => {
  const p = dictOf(lang).profile;
  const html = decode(await settings(lang, { demoAvailable: true }));
  const heads = [...html.matchAll(/<p class="set-h">([^<]+)<\/p>/g)].map((m) => m[1]);
  expect(heads).toEqual([p.you, p.cycle, p.reminders, p.display, p.logging, p.data]);
  expect(html.indexOf(">Deutsch</button>")).toBeLessThan(html.indexOf("<input"));

  const order = [p.language, p.nameAsk, p.cycleLength, p.periodLength, p.takePill, p.dayNight, p.accent, p.showFertile, p.showCat, p.showMood, p.showGames, p.weekStart, dictOf(lang).customize.title, p.doctorTitle, dictOf(lang).backup.saveTitle, dictOf(lang).backup.restoreTitle, p.demo];
  const at = order.map((title) => html.indexOf(`<b>${title}</b>`));
  expect(at.every((i) => i > 0)).toBe(true);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(html).toContain(p.sync.local);
});

it("mit Pille stehen alle Angaben dazu beim Zyklus, die fruchtbaren Tage entfallen", async () => {
  const p = dictOf("de").profile;
  const html = decode(await settings("de", { pill: { ...DEFAULT_PILL_PREFS, enabled: true, packStart: "2026-12-10" } }));
  const [cycle, display] = [html.indexOf(`>${p.cycle}<`), html.indexOf(`>${p.display}<`)];
  for (const title of [p.scheme, dictOf("de").pill.inactive, p.packStart]) {
    expect(html.indexOf(`<b>${title}</b>`)).toBeGreaterThan(cycle);
    expect(html.indexOf(`<b>${title}</b>`)).toBeLessThan(display);
  }
  expect(html).not.toContain(p.showFertile);
});
