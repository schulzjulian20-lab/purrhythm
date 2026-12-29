import { expect, it } from "vitest";
import { de } from "./i18n/de";
import { en } from "./i18n/en";
import { parseTips, TIPS } from "./tips";

it("kaputte oder fremde Angaben ergeben einen leeren Stand", () => {
  for (const raw of [null, "", "x", "3", "null", '{"ring":1}', '["quatsch"]']) expect(parseTips(raw)).toEqual([]);
  expect(parseTips('["learning","ring","ring"]')).toEqual(["ring", "learning"]);
});

it("was der frühere Rundgang schon gezeigt hat, kommt nicht noch einmal", () => {
  expect(parseTips(null, '{"found":["period","ring","backup"]}')).toEqual(["ring", "calendar"]);
});

it("jeder Hinweis steht in beiden Sprachen", () => {
  for (const d of [de, en]) for (const id of TIPS) expect(d.tips[id]).toBeTruthy();
});
