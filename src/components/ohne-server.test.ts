import { readFileSync } from "node:fs";
import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dictOf } from "@/lib/i18n";
import { keepStorage } from "@/lib/storage-persist";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function available(env: Record<string, string>) {
  vi.resetModules();
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) vi.stubEnv(k, env[k] ?? "");
  return (await import("@/lib/features")).REMINDERS_AVAILABLE;
}

describe("ohne Server", () => {
  it("bietet Push-Erinnerungen nur an, wenn Supabase und VAPID-Schlüssel eingerichtet sind", async () => {
    const sb = { NEXT_PUBLIC_SUPABASE_URL: "https://x.example", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" };
    expect(await available({})).toBe(false);
    expect(await available(sb)).toBe(false);
    expect(await available({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "v" })).toBe(false);
    expect(await available({ ...sb, NEXT_PUBLIC_VAPID_PUBLIC_KEY: "v" })).toBe(true);
  });

  it("verspricht im ersten Schritt der Einrichtung keine Erinnerung", async () => {
    await available({});
    vi.doMock("@/lib/store", () => ({ useApp: () => ({ today: "2026-12-20", profile: { reminder_prefs: {} } }) }));
    vi.doMock("next/image", () => ({ default: () => null }));
    const { Onboarding } = await import("./onboarding");
    const html = renderToStaticMarkup(createElement(Onboarding));
    expect(html).toContain(dictOf("de").onboarding.yesSubLocal);
    expect(html).not.toMatch(/Erinnerung/);
    vi.doUnmock("@/lib/store");
    vi.doUnmock("next/image");
  });

  describe("Einstellungen → Erinnerungen", () => {
    type Props = { children?: ReactNode; onClick?: () => void; onChange?: (e: object) => void; "aria-label"?: string; label?: string };

    /** Zeichnet die Karte; `act` bekommt beim ersten Durchlauf ihre Elemente und kann etwas antippen. */
    async function card(lang: "de" | "en", pill: object = {}, act?: (find: (hit: (p: Props) => boolean) => Props) => void) {
      await available({});
      const { DEFAULT_PILL_PREFS } = await import("@/lib/pill");
      const updateProfile = vi.fn<(patch: (p: object) => { pill_prefs: object }) => Promise<void>>(async () => {});
      vi.doMock("@/lib/i18n/react", () => ({ useI18n: () => ({ lang, t: dictOf(lang) }) }));
      vi.doMock("@/lib/store", () => ({ useApp: () => ({ today: "2026-12-20", pill: { ...DEFAULT_PILL_PREFS, ...pill }, updateProfile }) }));
      const { ReminderCard } = await import("./reminder-card");
      const search = (node: ReactNode, hit: (p: Props) => boolean): Props | null => {
        for (const el of Children.toArray(node)) {
          if (!isValidElement<Props>(el)) continue;
          const found = hit(el.props) ? el.props : search(el.props.children, hit);
          if (found) return found;
        }
        return null;
      };
      let acted = false;
      function Probe() {
        const el = ReminderCard();
        if (!acted) {
          acted = true;
          act?.((hit) => search(el, hit)!);
        }
        return el;
      }
      const html = renderToStaticMarkup(createElement(Probe));
      vi.doUnmock("@/lib/store");
      vi.doUnmock("@/lib/i18n/react");
      return { html, updateProfile };
    }

    it.each(["de", "en"] as const)("sagt ehrlich, dass es ohne Server nur mit Wecker oder Apple Erinnerungen geht (%s)", async (lang) => {
      const o = dictOf(lang).localReminders;
      const esc = (x: string) => x.replaceAll("'", "&#x27;");
      const cycle = (await card(lang)).html;
      const pill = (await card(lang, { enabled: true })).html;
      for (const html of [cycle, pill]) {
        expect(html).toContain(dictOf(lang).profile.reminders);
        expect(html).toContain(esc(o.offline));
        expect(html).toMatch(lang === "de" ? /Apple Erinnerungen/ : /Apple Reminders/);
        expect(html).not.toMatch(/\.ics|calendar\.google|Google/);
        expect(html).not.toMatch(/[–—]/);
      }
      expect(cycle).toContain(o.offlinePeriod);
      expect(cycle).not.toContain(o.offlinePill);
      expect(pill).toContain(o.offlinePill);
      expect(pill).not.toContain(o.offlinePeriod);
    });

    it.each(["de", "en"] as const)("nennt die kostenlose eigene Kopie und verlinkt Anleitung und KI-Hilfe (%s)", async (lang) => {
      const { html } = await card(lang);
      for (const word of ["Vercel", "Supabase", "PMS", lang === "de" ? "kostenlos" : "free"]) expect(html).toContain(word);
      expect(html).toContain(`/blob/main/docs/DEPLOY${lang === "de" ? ".de" : ""}.md"`);
      expect(html).toContain("/blob/main/AI-SETUP.md");
    });

    it("behält den Pillen-Hinweis auf Heute mit Uhrzeit, aber nur im Pillenmodus", async () => {
      const o = dictOf("de").localReminders;
      const on = await card("de", { enabled: true, reminderEnabled: true, reminderTime: "20:00" });
      expect(on.html).toContain(o.onToday);
      expect(on.html).toContain('value="20:00"');
      const off = await card("de", { enabled: true, reminderEnabled: false });
      expect(off.html).toContain(o.onToday);
      expect(off.html).not.toContain('type="time"');
      const cycle = await card("de");
      expect(cycle.html).not.toContain(o.onToday);
      expect(cycle.html).not.toContain('type="time"');
    });

    it("speichert Schalter und Uhrzeit für den Hinweis auf Heute", async () => {
      const o = dictOf("de").localReminders;
      const pill = { enabled: true, reminderEnabled: true, reminderTime: "20:00" };
      const r = await card("de", pill, (find) => {
        (find((p) => p.label === o.onToday).onChange as unknown as (v: boolean) => void)(false);
        find((p) => p["aria-label"] === dictOf("de").profile.pillTime).onChange!({ target: { value: "21:30" } });
      });
      const [toggle, time] = r.updateProfile.mock.calls.map(([patch]) => patch({ pill_prefs: pill }).pill_prefs);
      expect(toggle).toMatchObject({ reminderEnabled: false, reminderTime: "20:00" });
      expect(time).toMatchObject({ reminderEnabled: true, reminderTime: "21:30" });
    });

    it.each(["de", "en"] as const)("hebt Push hervor, bis die Karte weggeklickt ist, danach bleibt nur der Link (%s)", async (lang) => {
      const store = new Map<string, string>();
      vi.stubGlobal("window", {});
      vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
      const o = dictOf(lang).localReminders;
      const short = o.pushShort.replaceAll("'", "&#x27;");

      const before = (await card(lang)).html;
      expect(before).toContain(o.pushTitle);
      expect(before).not.toContain(short);

      const after = (await card(lang, {}, (find) => find((p) => p["aria-label"] === o.pushDismiss).onClick!())).html;
      const { PUSH_NOTE_KEY } = await import("@/lib/push-note");
      expect(store.get(PUSH_NOTE_KEY)).toBe("1");
      // „Alle Daten löschen“ räumt nur Schlüssel mit diesem Anfang auf
      expect(PUSH_NOTE_KEY).toMatch(/^cycle(?!-auth)/);

      for (const html of [after, (await card(lang)).html]) {
        expect(html).not.toContain(o.pushTitle);
        expect(html).toContain(short);
        expect(html.split(`/blob/main/${o.guideUrl}"`)).toHaveLength(2);
        // Der Weg ohne Server bleibt immer stehen
        expect(html).toContain(o.offlineTitle);
      }
    });

    it("verkraftet einen gesperrten Speicher", async () => {
      const blocked = () => {
        throw new Error("blocked");
      };
      vi.stubGlobal("window", {});
      vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
      const { dismissPushNote, pushNoteDismissed } = await import("@/lib/push-note");
      expect(dismissPushNote).not.toThrow();
      expect(pushNoteDismissed()).toBe(false);
    });

    it("weder App noch Anleitungen erwähnen noch Kalenderdateien", () => {
      for (const f of ["README.md", "docs/README.de.md", "docs/GUIDE.md", "docs/GUIDE.de.md", "AI-SETUP.md", "src/lib/i18n/de.ts", "src/lib/i18n/en.ts"]) {
        expect(readFileSync(f, "utf8"), f).not.toMatch(/\.ics\b|Google (Calendar|Kalender)|calendar file|Kalenderdatei/i);
      }
    });
  });

  it.each(["de", "en"] as const)("nennt auf dem iPhone vor der Einrichtung den Grund und lässt den Browser offen (%s)", async (lang) => {
    vi.stubGlobal("navigator", { userAgent: "iPhone", maxTouchPoints: 5 });
    vi.doMock("@/lib/i18n/react", () => ({ useI18n: () => ({ lang, t: dictOf(lang) }) }));
    vi.doMock("@/lib/store", () => ({ useApp: () => ({ setLanguage: async () => {} }) }));
    vi.doMock("next/image", () => ({ default: () => null }));
    const { InstallGuide } = await import("./gates");
    const html = renderToStaticMarkup(createElement(InstallGuide, { local: true, onContinueInBrowser: () => {} }));
    const g = dictOf(lang).gates;
    for (const text of [g.homeFirstTitle, g.startInBrowser]) expect(html).toContain(text);
    expect(html).toContain("Safari");
    // Konto und Push gibt es hier nicht
    expect(html).not.toMatch(/einmal|once|Erinnerung|reminder/);
    expect(html).not.toMatch(/[–—]/);
    for (const m of ["@/lib/store", "@/lib/i18n/react", "next/image"]) vi.doUnmock(m);
  });

  describe("Anleitung zum Installieren auf dem iPhone", () => {
    const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
    async function guide(lang: "de" | "en", userAgent: string, standalone = false) {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: standalone }), location: { origin: "https://x.example" } });
      vi.stubGlobal("navigator", { userAgent, maxTouchPoints: 5 });
      vi.doMock("@/lib/i18n/react", () => ({ useI18n: () => ({ lang, t: dictOf(lang) }) }));
      const { InstallSteps } = await import("./install-steps");
      const html = renderToStaticMarkup(createElement(InstallSteps));
      vi.doUnmock("@/lib/i18n/react");
      return html;
    }

    it.each(["de", "en"] as const)("Google App: Hinweis und Knopf stehen ganz oben (%s)", async (lang) => {
      const o = dictOf(lang).install;
      const html = await guide(lang, `${UA} GSA/376.0 Mobile/15E148 Safari/604.1`);
      expect(html).toContain(o.copyLink);
      expect(html.indexOf(o.inApp)).toBeGreaterThan(-1);
      expect(html.indexOf(o.inApp)).toBeLessThan(html.indexOf('class="seg"'));
      expect(html).not.toMatch(/[–—]/);
    });

    it("Chrome bekommt nur den Hinweis zur Adressleiste, Safari und die installierte App keinen", async () => {
      const o = dictOf("de").install;
      const chrome = await guide("de", `${UA} CriOS/138.0 Mobile/15E148 Safari/604.1`);
      expect(chrome).toContain("oben rechts in der Adressleiste");
      expect(chrome).not.toContain(o.copyLink);
      for (const html of [await guide("de", `${UA} Version/18.5 Mobile/15E148 Safari/604.1`), await guide("de", `${UA} Mobile/15E148`, true)]) {
        expect(html).not.toContain(o.copyLink);
        expect(html).not.toContain("oben rechts in der Adressleiste");
      }
    });
  });

  it("bittet um dauerhaften Speicher und verkraftet Browser ohne diese Funktion", async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { storage: { persisted: async () => false, persist } });
    expect(await keepStorage()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
    vi.stubGlobal("navigator", {});
    expect(await keepStorage()).toBe(false);
  });
});
