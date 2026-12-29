import { expect, it } from "vitest";
import { DISCOVER, discoverCards, EMPTY_DISCOVERED, parseDiscovered } from "./discover";
import { de } from "./i18n/de";
import { en } from "./i18n/en";

it("kaputte oder fremde Angaben ergeben einen leeren Stand", () => {
  for (const raw of [null, "", "x", "3", "null", '{"found":3}']) expect(parseDiscovered(raw)).toEqual(EMPTY_DISCOVERED);
  expect(parseDiscovered('{"found":["games","quatsch","games","log"],"hidden":true}')).toEqual({ found: ["log", "games"], hidden: true });
});

it("jede Funktion ist in beiden Sprachen erklärt", () => {
  for (const d of [de, en]) expect(Object.keys(d.discover.items).sort()).toEqual([...DISCOVER].sort());
});

it("ohne Spiele fehlt nur die Spiele-Karte", () => {
  expect(discoverCards(true)).toEqual(DISCOVER);
  expect(discoverCards(false)).toEqual(DISCOVER.filter((id) => id !== "games"));
});
