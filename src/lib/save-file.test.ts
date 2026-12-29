import { afterEach, describe, expect, it, vi } from "vitest";
import { saveFile } from "./save-file";

const UA = {
  ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36",
};
const backup = () => new File(['{"app":"cycle"}'], "a.json", { type: "application/json" });

/** Browser-Attrappe: merkt sich geteilte Daten und angeklickte Links. */
function browser(platform: keyof typeof UA, opts: { canShare?: boolean; standalone?: boolean; share?: () => Promise<void> } = {}) {
  const share = vi.fn<(data: ShareData) => Promise<void>>(opts.share ?? (async () => {}));
  const links: { href: string; download: string }[] = [];
  vi.stubGlobal("window", { matchMedia: () => ({ matches: opts.standalone ?? false }) });
  vi.stubGlobal("navigator", { userAgent: UA[platform], maxTouchPoints: 5, share, ...(opts.canShare === undefined ? {} : { canShare: () => opts.canShare }) });
  vi.stubGlobal("document", {
    body: { appendChild: () => {} },
    createElement: () => ({
      href: "",
      download: "",
      click() {
        links.push({ href: this.href, download: this.download });
      },
      remove() {},
    }),
  });
  return { share, links };
}

describe("saveFile", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("teilt auf dem iPhone nur die Datei, ohne Titel", async () => {
    const b = browser("ios", { canShare: true, standalone: true });
    const file = backup();
    expect(await saveFile(file, "Titel")).toBe(true);
    expect(b.share).toHaveBeenCalledExactlyOnceWith({ files: [file] });
    expect(b.links).toEqual([]);
  });

  it("gilt als abgebrochen, wenn das Teilen-Menü geschlossen wird", async () => {
    const b = browser("ios", { canShare: true, share: () => Promise.reject(new DOMException("", "AbortError")) });
    expect(await saveFile(backup(), "Titel")).toBe(false);
    expect(b.links).toEqual([]);
  });

  it.each([undefined, false])("meldet in der Home-Bildschirm-App einen Fehler statt still herunterzuladen (canShare: %s)", async (canShare) => {
    const b = browser("ios", { canShare, standalone: true });
    await expect(saveFile(backup(), "Titel")).rejects.toThrow();
    expect(b.links).toEqual([]);
  });

  it.each(["ios", "android", "desktop"] as const)("lädt auf %s herunter, wenn der Browser keine Dateien teilen kann", async (platform) => {
    const b = browser(platform, { canShare: false });
    expect(await saveFile(backup(), "Titel")).toBe(true);
    expect(b.share).not.toHaveBeenCalled();
    expect(b.links).toEqual([{ href: expect.stringMatching(/^blob:/), download: "a.json" }]);
  });

  it("teilt auf Android mit Titel", async () => {
    const b = browser("android", { canShare: true });
    const file = backup();
    await saveFile(file, "Titel");
    expect(b.share).toHaveBeenCalledExactlyOnceWith({ files: [file], title: "Titel" });
  });
});
