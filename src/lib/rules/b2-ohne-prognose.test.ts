import { knowledgePhase } from "../cycle-knowledge";
import { describe, expect, it } from "vitest";
import { history } from "../../../test/history";
import { addDays, computeCycleInfo, DEFAULT_PROFILE, lateStage, predictUpcoming } from "../cycle-engine";

// Vier Perioden im Abstand von 100 Tagen: alle Zyklen sind Ausreißer
const days = history("2026-02-15", [100, 100, 100]);

describe("B2: ohne verlässliche Prognose kein Rechenwert aus dem Startwert", () => {
  it("kein Eisprung, kein fruchtbares Fenster, nicht fruchtbar", () => {
    const info = computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-26")!;
    expect(info.reliable).toBe(false);
    expect(info).toMatchObject({ cycleDay: 15, ovulationDate: null, fertileWindow: null, isFertileToday: false });
    expect(info.phase).toBe("follicular");
    expect(predictUpcoming(info, "2026-12-26")).toEqual([]);
  });

  it("nie verspätet: die 28 Tage sind kein erwarteter Termin", () => {
    const today = addDays("2026-12-12", 44);
    const info = computeCycleInfo(days, DEFAULT_PROFILE, today)!;
    expect(info).toMatchObject({ isLate: false, daysLate: 0, practiceHint: false });
    expect(info.phase).not.toBe("overdue");
    expect(lateStage(info)).toBeNull();
  });

  it("das Wissen behauptet keine aktuelle Phase, mit Pille auch nicht", () => {
    expect(knowledgePhase(computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-26"), false)).toBeNull();
    expect(knowledgePhase(computeCycleInfo(days, DEFAULT_PROFILE, "2026-12-13"), false)).toBe("menstruation");
    const regular = computeCycleInfo(history("2026-09-20", [28, 28, 28]), DEFAULT_PROFILE, "2026-12-21");
    expect(knowledgePhase(regular, false)).toBe("follicular");
    expect(knowledgePhase(regular, true)).toBeNull();
    expect(knowledgePhase(null, false)).toBeNull();
  });

  it("der Hinweis ab 90 Tagen ohne neue Periode bleibt", () => {
    const info = computeCycleInfo(days, DEFAULT_PROFILE, addDays("2026-12-12", 95))!;
    expect(lateStage(info)).toEqual({ test: null, practice: "urgent" });
  });
});
