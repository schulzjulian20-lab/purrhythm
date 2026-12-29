import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addDays, bleedingEpisodes, buildDoctorReport, classifyDate, computeCycleInfo, DEFAULT_PROFILE, diffDays, type PeriodDayInput } from "./cycle-engine";
import { draftChanges, draftSpan, startDraft, tapDay, type PeriodDraft } from "./period-draft";

/** Zufällige Tipp-Folgen über gut zwei Monate; der Jahreswechsel und kommende Tage sind dabei. */
const TODAY = "2027-01-20";
const day = fc.integer({ min: -70, max: 3 }).map((n) => addDays(TODAY, n));
const setup = fc.record({
  saved: fc.uniqueArray(day.filter((d) => d <= TODAY), { maxLength: 15 }),
  spotting: fc.uniqueArray(day.filter((d) => d <= TODAY), { maxLength: 4 }),
  length: fc.integer({ min: 1, max: 10 }),
  taps: fc.array(day, { minLength: 1, maxLength: 25 }),
});
const rows = (days: Iterable<string>, spotting: Iterable<string> = []): PeriodDayInput[] => [
  ...[...days].map((date) => ({ date, flow_intensity: "medium" as const })),
  ...[...spotting].map((date) => ({ date, flow_intensity: "spotting" as const })),
];
const blocks = (days: ReadonlySet<string>) => bleedingEpisodes(rows(days)).length;
const sorted = (s: ReadonlySet<string>) => [...s].sort();

/** Viele Läufe brauchen auf einem ausgelasteten Rechner mehr als die üblichen 5 Sekunden. */
const SLOW = 30_000;

describe("Periode eintragen: beliebige Tipp-Folgen", () => {
  it("jeder Tipp tut genau, was die Anleitung verspricht", async () => {
    await fc.assert(
      fc.property(setup, ({ saved, spotting, length, taps }) => {
        const keep = new Set(spotting.filter((d) => !saved.includes(d)));
        const opts = { today: TODAY, length, keep };
        let draft: PeriodDraft = startDraft(saved);
        for (const d of taps) {
          const before = draft;
          draft = tapDay(draft, d, opts);
          if (d > TODAY) {
            expect(draft).toBe(before);
            continue;
          }
          expect(draft.days.has(d)).toBe(!before.days.has(d));
          expect(sorted(draft.days).every((x) => x <= TODAY)).toBe(true);
          const span = draftSpan(draft);
          if (span) expect(span.length).toBe(diffDays(span.start, span.end) + 1);

          if (!before.days.has(d)) {
            // Nichts Vorhandenes geht verloren, und derselbe Tipp noch einmal stellt den alten Stand her
            expect([...before.days].every((x) => draft.days.has(x))).toBe(true);
            expect(sorted(tapDay(draft, d, opts).days)).toEqual(sorted(before.days));
            const near = [...before.days].some((x) => Math.abs(diffDays(x, d)) <= 3);
            if (near) expect(blocks(draft.days)).toBeLessThanOrEqual(blocks(before.days));
            else {
              expect(blocks(draft.days)).toBe(blocks(before.days) + 1);
              expect(draft.days.size - before.days.size).toBeLessThanOrEqual(length);
            }
            expect(span).not.toBeNull();
          }
        }
      }),
      { numRuns: 1500 },
    );
  }, SLOW);

  it("das Ergebnis passt überall zusammen: Kalender, Zyklustag und Bericht", async () => {
    await fc.assert(
      fc.property(setup, ({ saved, spotting, length, taps }) => {
        const keep = new Set(spotting.filter((d) => !saved.includes(d)));
        const draft = taps.reduce((acc, d) => tapDay(acc, d, { today: TODAY, length, keep }), startDraft(saved));
        const base = new Set(saved);
        const { add, remove } = draftChanges(draft, base);
        for (const d of remove) base.delete(d);
        for (const d of add) base.add(d);
        expect(sorted(base)).toEqual(sorted(draft.days));

        const days = rows(base, [...keep].filter((d) => !base.has(d)));
        const info = computeCycleInfo(days, DEFAULT_PROFILE, TODAY);
        for (const d of base) expect(["period", "bleeding"]).toContain(classifyDate(d, days, info, TODAY));
        expect(info === null).toBe(base.size === 0);
        if (info) {
          expect(base.has(info.lastPeriodStart)).toBe(true);
          expect(info.cycleDay).toBe(diffDays(info.lastPeriodStart, TODAY) + 1);
          expect(info.nextPeriodStart > info.lastPeriodStart).toBe(true);
        }
        expect(() => buildDoctorReport(days, [], TODAY, 6)).not.toThrow();
      }),
      { numRuns: 1500 },
    );
  }, SLOW);
});
