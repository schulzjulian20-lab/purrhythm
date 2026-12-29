import { afterEach, expect, it, vi } from "vitest";
import { uid } from "./uid";

afterEach(() => vi.unstubAllGlobals());

it("liefert auch ohne randomUUID (kein HTTPS) gültige, verschiedene UUIDs", () => {
  const real = globalThis.crypto;
  vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array<ArrayBuffer>) => real.getRandomValues(a) });
  const a = uid();
  expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(uid()).not.toBe(a);
});
