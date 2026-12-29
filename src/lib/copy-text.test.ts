import { afterEach, expect, it, vi } from "vitest";
import { copyText } from "./copy-text";

afterEach(() => vi.unstubAllGlobals());

const field = () => ({ style: {}, select: vi.fn(), setSelectionRange: vi.fn(), remove: vi.fn(), value: "" });
const page = (el: object, execCommand: () => boolean) => vi.stubGlobal("document", { createElement: () => el, body: { appendChild: vi.fn() }, execCommand });

it("nimmt die Zwischenablage des Browsers", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  expect(await copyText("https://x.example/")).toBe(true);
  expect(writeText).toHaveBeenCalledWith("https://x.example/");
});

it.each([
  ["gesperrt", { clipboard: { writeText: async () => Promise.reject(new Error("NotAllowedError")) } }],
  ["fehlt", {}],
])("Zwischenablage %s: der Weg über das Textfeld, ohne Reste auf der Seite", async (_, nav) => {
  vi.stubGlobal("navigator", nav);
  const el = field();
  page(el, () => true);
  expect(await copyText("https://x.example/")).toBe(true);
  expect(el.value).toBe("https://x.example/");
  expect(el.remove).toHaveBeenCalledOnce();
});

it("meldet ehrlich, wenn beides nicht geht", async () => {
  vi.stubGlobal("navigator", {});
  page(field(), () => false);
  expect(await copyText("x")).toBe(false);
  page(field(), () => {
    throw new Error("blocked");
  });
  expect(await copyText("x")).toBe(false);
});
