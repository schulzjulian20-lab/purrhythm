import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { statusFor } from "../../components/status";
import { addDays, classifyDate, computeCycleInfo, DEFAULT_PROFILE, predictUpcoming } from "../cycle-engine";

const days = history("2026-09-01", [28, 28]); // erwartet 2026-11-24, ±3
const at = (daysLate: number) => {
  const today = addDays("2026-11-24", daysLate);
  return { today, info: computeCycleInfo(days, DEFAULT_PROFILE, today)! };
};

describe("A16: eigener Zustand „überfällig“", () => {
  it("innerhalb der Spanne wird die Periode erwartet, danach ist sie überfällig", () => {
    const within = at(3);
    expect(within.info.phase).toBe("pms");
    expect(statusFor(within.info, within.today).name).toBe("Periode wird erwartet");
    const after = at(4);
    expect(after.info.phase).toBe("overdue");
    expect(statusFor(after.info, after.today).name).toBe("Periode überfällig");
  });

  it("die Prognose bleibt am ursprünglichen Termin und rutscht nicht auf heute", () => {
    const { info, today } = at(2);
    expect(predictUpcoming(info, today, 1)[0].periodStart).toBe("2026-11-24");
    expect(classifyDate(today, days, info, today)).toBe("predicted-period");
    expect(classifyDate("2026-11-29", days, info, today)).toBe("none");
  });

  it("ab Tag 7 keine neue Vorhersage", () => {
    const { info, today } = at(7);
    expect(predictUpcoming(info, today, 6)).toEqual([]);
    expect(classifyDate(addDays(today, 3), days, info, today)).toBe("none");
  });
});
