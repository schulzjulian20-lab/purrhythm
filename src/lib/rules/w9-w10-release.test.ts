import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("W9/W10", () => {
  it("Zoomen ist erlaubt", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).not.toMatch(/maximumScale|userScalable/);
  });

  it("package.json nennt die kleinste Node-Version", () => {
    expect(JSON.parse(readFileSync("package.json", "utf8")).engines?.node).toBeTruthy();
  });
});
