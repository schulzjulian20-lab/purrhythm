import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/store", () => ({
  useApp: () => ({ unreadNotes: [], today: "2026-12-20", profile: {}, markNoteRead: () => {}, reactToNote: () => {} }),
}));
// ohne DOM: Portale an Ort und Stelle ausgeben
vi.mock("react-dom", async (load) => ({ ...(await load<typeof import("react-dom")>()), createPortal: (node: unknown) => node }));

import { LoveNoteEnvelope } from "./love-note";
import { PartnerAsk } from "./partner-ask";

describe("Partner-Funktion ist standardmäßig aus", () => {
  it("weder Zettel noch Rückfrage stehen im Seiteninhalt, auch nicht versteckt", () => {
    vi.stubGlobal("document", { body: {} });
    expect(renderToStaticMarkup(createElement(LoveNoteEnvelope, { onThanks: () => {} }))).toBe("");
    expect(renderToStaticMarkup(createElement(PartnerAsk, { open: false, today: "2026-12-20", onClose: () => {} }))).toBe("");
    vi.unstubAllGlobals();
  });
});
