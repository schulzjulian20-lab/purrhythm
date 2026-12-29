import { describe, expect, it } from "vitest";
import { symptoms } from "@/lib/catalog";
import { symptomColor, symptomDot } from "./symptom-tone";

describe("Symptomfarben", () => {
  it("jedes Symptom hat eine eigene Farbe, keine ist die Ersatzfarbe", () => {
    const colors = symptoms().map((s) => symptomColor(s.id));
    expect(new Set([...colors, symptomColor("unbekannt")]).size).toBe(symptoms().length + 1);
  });

  it("ein Tag zeigt höchstens vier Farben", () => {
    expect(symptomDot([])).toBeUndefined();
    expect(symptomDot(["akne"])).not.toContain("conic");
    expect(symptomDot(symptoms().map((s) => s.id))!.match(/#/g)).toHaveLength(4);
  });
});
