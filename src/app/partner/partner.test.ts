import { readFileSync } from "node:fs";
import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dictOf, type Lang } from "@/lib/i18n";
import { LangContext } from "@/lib/i18n/react";
import { PartnerForm } from "./partner-form";
import { PartnerPushButton } from "./partner-push";
import { PartnerShell } from "./partner-shell";
import { RecentNotes, type SentNote } from "./recent-notes";

type Props = { children?: ReactNode; type?: string; "aria-pressed"?: boolean; "aria-expanded"?: boolean; onClick?: () => void; onSubmit?: (e: object) => Promise<void>; onChange?: (e: object) => void };
type Find = (hit: (p: Props, type: unknown) => boolean) => Props;

function search(node: ReactNode, hit: (p: Props, type: unknown) => boolean): Props | null {
  for (const el of Children.toArray(node)) {
    if (!isValidElement<Props>(el)) continue;
    const found = hit(el.props, el.type) ? el.props : search(el.props.children, hit);
    if (found) return found;
  }
  return null;
}

/** Zeichnet `view` und führt je Durchlauf einen Schritt aus. Jeder Schritt muss einen neuen Durchlauf auslösen, außer dem letzten. */
function play(lang: Lang, view: () => ReactNode, ...steps: ((find: Find) => void)[]): string {
  function Probe() {
    const el = view();
    steps.shift()?.((hit) => search(el, hit)!);
    return el;
  }
  return renderToStaticMarkup(createElement(LangContext.Provider, { value: lang }, createElement(Probe)));
}

const NOTES: SentNote[] = [
  { id: "1", message: "Denk an dich", sticker: "🌙", is_read: true, reacted: true, created_at: "2026-12-20T18:30:00Z" },
  { id: "2", message: "Bis später", sticker: null, is_read: false, reacted: false, created_at: "2026-12-19T08:05:00Z" },
];
const form = (authed: boolean) => () => PartnerForm({ authed, languageSwitch: null });
const submitEvent = { preventDefault: () => {} };

afterEach(() => vi.unstubAllGlobals());

describe("Partner-Seite", () => {
  it.each(["de", "en"] as const)("zeigt ohne Anmeldung nur das Geheimwort (%s)", (lang) => {
    const t = dictOf(lang).partnerPage;
    const html = play(lang, form(false));
    for (const text of [t.eyebrow, t.gateHeading, t.gateText, t.secret, t.enter]) expect(html).toContain(text);
    expect(html).toContain('type="password"');
    expect(html).not.toContain("<textarea");
    expect(html).not.toMatch(/[–—]/);
  });

  it("meldet mit dem eingegebenen Geheimwort an", async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetch);
    let done: Promise<void> | undefined;
    play(
      "en",
      form(false),
      (find) => find((p) => p.type === "password").onChange!({ target: { value: "geheim-wort" } }),
      (find) => (done = find((_, type) => type === "form").onSubmit!(submitEvent)),
    );
    await done;
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/partner/login");
    expect(init).toMatchObject({ method: "POST", headers: { "Accept-Language": "en" } });
    expect(JSON.parse(init.body as string)).toEqual({ secret: "geheim-wort" });
  });

  it.each(["de", "en"] as const)("zeigt angemeldet Textfeld, acht Sticker und den Push-Schalter (%s)", (lang) => {
    const t = dictOf(lang).partnerPage;
    const html = play(lang, form(true));
    for (const text of [t.heading, t.stickers, t.withPush, t.send]) expect(html).toContain(text);
    expect(html.match(/<button[^>]*aria-pressed/g)).toHaveLength(8);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/);
    // Ohne Text geht nichts raus
    expect(html).toMatch(/<button class="btn btn-p btn-block" disabled=""/);
    expect(html).not.toMatch(/[–—]/);
  });

  it("schickt Text, Sticker und Push-Wunsch ab", async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ ok: true, notes: [] }));
    vi.stubGlobal("fetch", fetch);
    let done: Promise<void> | undefined;
    play(
      "de",
      form(true),
      (find) => find((_, type) => type === "textarea").onChange!({ target: { value: "Hallo du" } }),
      (find) => find((p) => p["aria-pressed"] === false).onClick!(),
      (find) => (done = find((_, type) => type === "form").onSubmit!(submitEvent)),
    );
    await done;
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/partner/note");
    expect(JSON.parse(init.body as string)).toEqual({ message: "Hallo du", sticker: "🐱", push: true });
  });

  it.each([false, true])("bleibt ohne Verbindung nicht im Wartezustand hängen (angemeldet: %s)", async (authed) => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    let done: Promise<void> | undefined;
    play("de", form(authed), (find) => (done = find((_, type) => type === "form").onSubmit!(submitEvent)));
    await expect(done).resolves.toBeUndefined();
  });

  it("schaltet die Sprache kompakt neben der Überschrift um", () => {
    const html = renderToStaticMarkup(createElement(PartnerShell, { authed: true }));
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(header).toContain("<h1>");
    expect(header).toContain('aria-label="Deutsch" aria-pressed="false">DE<');
    expect(header).toContain('aria-label="English" aria-pressed="true">EN<');
  });

  it("wartet mit der Push-Karte, bis der Zustand des Geräts feststeht", () => {
    expect(renderToStaticMarkup(createElement(PartnerPushButton))).toBe("");
  });

  it("hält Abstand zu Statusleiste und Home-Balken", () => {
    const css = readFileSync("src/app/partner/partner.css", "utf8");
    const root = css.slice(css.indexOf(".pt {"), css.indexOf("}", css.indexOf(".pt {")));
    expect(root).toContain("padding-top: calc(env(safe-area-inset-top, 0px) + 20px)");
    expect(root).toContain("padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 32px)");
    expect(play("de", form(true))).toMatch(/^<div class="pt" lang="de">/);
  });
});

describe("Zuletzt gesendet", () => {
  const list = () => RecentNotes({ notes: NOTES });
  const toggle = (find: Find) => find((p) => p["aria-expanded"] !== undefined).onClick!();

  it.each(["de", "en"] as const)("ist anfangs zugeklappt und zeigt die Anzahl (%s)", (lang) => {
    const t = dictOf(lang).partnerPage;
    const html = play(lang, list);
    expect(html).toContain(t.recent);
    expect(html).toContain('<span class="pt-count">2</span>');
    expect(html).toContain('aria-expanded="false" aria-controls="pt-recent-list"');
    expect(html).toMatch(/id="pt-recent-list"[^>]*data-open="false" inert=""/);
  });

  it("klappt beim Antippen auf und wieder zu", () => {
    const open = play("de", list, toggle);
    expect(open).toContain('aria-expanded="true"');
    expect(open).toMatch(/id="pt-recent-list"[^>]*data-open="true">/);
    expect(play("de", list, toggle, toggle)).toContain('aria-expanded="false"');
  });

  it("zeigt je Zettel Sticker, Text, Zeitpunkt und Status", () => {
    const t = dictOf("de").partnerPage;
    const [first, second] = play("de", list, toggle).split("<li>").slice(1);
    for (const text of ["🌙", "Denk an dich", 'dateTime="2026-12-20T18:30:00Z"', `${t.read}<`, t.reacted]) expect(first).toContain(text);
    expect(second).toContain(t.unread);
    expect(second).not.toContain(t.reacted);
    expect(second).not.toContain("pt-tile");
  });

  it("fehlt, solange es keine Zettel gibt", () => {
    expect(play("de", () => RecentNotes({ notes: [] }))).toBe("");
  });
});
