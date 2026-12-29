import { describe, expect, it } from "vitest";
import { resolveWorld, worldForTime } from "./theme";

const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m);

describe("Tag-/Nacht-Welt", () => {
  it("Standard: Tag 07:00–19:59, Nacht 20:00–06:59", () => {
    expect(worldForTime(at(6, 59))).toBe("night");
    expect(worldForTime(at(7, 0))).toBe("day");
    expect(worldForTime(at(19, 59))).toBe("day");
    expect(worldForTime(at(20, 0))).toBe("night");
    expect(worldForTime(at(0, 0))).toBe("night");
  });
  it("respektiert angepasste Zeiten", () => {
    expect(worldForTime(at(21, 30), "08:00", "22:00")).toBe("day");
    expect(worldForTime(at(7, 30), "08:00", "22:00")).toBe("night");
  });
  it("manueller Modus übersteuert die Uhrzeit", () => {
    const base = { day_start: "07:00", night_start: "20:00" };
    expect(resolveWorld({ ...base, theme_mode: "dark" }, at(12))).toBe("night");
    expect(resolveWorld({ ...base, theme_mode: "light" }, at(23))).toBe("day");
    expect(resolveWorld({ ...base, theme_mode: "auto" }, at(23))).toBe("night");
  });
});
