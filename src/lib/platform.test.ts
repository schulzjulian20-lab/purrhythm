import { describe, expect, it } from "vitest";
import { appRootUrl, installFirst, iosBrowserOf, platformOf } from "./platform";

describe("D7: Plattform für Installationshinweise", () => {
  it("erkennt iOS, Android und Desktop", () => {
    expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1")).toBe("ios");
    // iPadOS meldet sich als Mac mit Touch
    expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1", 5)).toBe("ios");
    expect(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile Safari/537.36", 5)).toBe("android");
    expect(platformOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36")).toBe("desktop");
    expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1")).toBe("desktop");
  });
});

describe("Safari oder nicht: nur dort steht „Zum Home-Bildschirm“ an der beschriebenen Stelle", () => {
  const kit = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const phone = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) ${kit}`;
  const mac = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${kit}`;

  it.each([
    ["Safari", `${phone} Version/18.5 Mobile/15E148 Safari/604.1`, 5, "safari"],
    ["Safari auf dem iPad", `${mac} Version/18.5 Safari/605.1.15`, 5, "safari"],
    ["Chrome", `${phone} CriOS/138.0.7204.119 Mobile/15E148 Safari/604.1`, 5, "chrome"],
    ["Chrome auf dem iPad", `${mac} CriOS/138 Version/18.5 Safari/605.1.15`, 5, "chrome"],
    ["Google App", `${phone} GSA/376.0.778127816 Mobile/15E148 Safari/604.1`, 5, "inapp"],
    ["Firefox", `${phone} FxiOS/140.0 Mobile/15E148 Safari/605.1.15`, 5, "inapp"],
    ["Edge", `${phone} Version/18.0 EdgiOS/137.0.3296.92 Mobile/15E148 Safari/604.1`, 5, "inapp"],
    ["DuckDuckGo", `${phone} Version/18.5 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15`, 5, "inapp"],
    ["Discord", `${phone} Mobile/15E148 Discord/280.0`, 5, "inapp"],
    ["Instagram", `${phone} Mobile/15E148 Instagram 385.0.0.33.75 (iPhone15,2; iOS 18_5; de_DE)`, 5, "inapp"],
    ["Facebook", `${phone} Mobile/15E148 [FBAN/FBIOS;FBAV/519.0.0.43.107;FBDV/iPhone15,2]`, 5, "inapp"],
    ["LinkedIn", `${phone} Mobile/15E148 [LinkedInApp]/9.30.2230`, 5, "inapp"],
    ["Reddit und andere ohne eigene Kennung", `${phone} Mobile/15E148`, 5, "inapp"],
    ["Android", "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/138 Mobile Safari/537.36", 5, null],
    ["Google App auf Android", "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/138 Mobile Safari/537.36 GSA/16.25", 5, null],
    ["Safari am Mac", `${mac} Version/18.5 Safari/605.1.15`, 0, null],
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/138 Safari/537.36", 0, null],
  ] as const)("%s", (_, ua, touch, expected) => {
    expect(iosBrowserOf(ua, touch)).toBe(expected);
  });

  it("die kopierte Adresse ist die Startseite ohne Zusätze", () => {
    expect(appRootUrl("https://x.example")).toBe("https://x.example/");
  });
});

describe("Erst installieren, dann eintragen", () => {
  const phone = { local: true, demo: false, onboarded: false, standalone: false, skipped: false, platform: "ios" } as const;

  it("kommt ohne Konto auf dem iPhone vor der Einrichtung", () => {
    expect(installFirst(phone)).toBe(true);
  });

  it.each([
    ["als App vom Home-Bildschirm", { standalone: true }],
    ["nach „Trotzdem im Browser starten“", { skipped: true }],
    ["in der Demo", { demo: true }],
    ["nach der Einrichtung", { onboarded: true }],
    ["mit Konto", { local: false }],
    ["auf Android", { platform: "android" }],
    ["am Computer", { platform: "desktop" }],
  ] as const)("kommt nicht %s", (_, patch) => {
    expect(installFirst({ ...phone, ...patch })).toBe(false);
  });
});
