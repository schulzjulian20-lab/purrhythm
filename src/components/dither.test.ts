import { describe, expect, it } from "vitest";
import { arcDots, ditherAlpha, ringDots } from "./dither";

const count = (d: string) => d.split("M").length - 1;

describe("Punktraster", () => {
  it("wird zum Fuß hin dichter und lässt nie Löcher", () => {
    const mean = (density: number) => {
      let sum = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) sum += ditherAlpha(x, y, density);
      return sum / 16;
    };
    expect(mean(0)).toBeGreaterThan(0.2);
    expect(mean(0.5)).toBeGreaterThan(mean(0));
    expect(mean(1)).toBeCloseTo(1);
  });

  it("zeichnet Eingetragenes voll und Geschätztes lückig", () => {
    const solid = count(ringDots(0, 60, 119, 90));
    const estimated = count(ringDots(0, 60, 119));
    expect(estimated).toBeLessThan(solid * 0.9);
    expect(estimated).toBeGreaterThan(solid * 0.3);
  });

  it("deckt einen Bogen über 0° hinweg ab", () => {
    expect(count(ringDots(300, 350, 119))).toBeGreaterThan(50);
    expect(count(arcDots())).toBeGreaterThan(300);
  });
});
