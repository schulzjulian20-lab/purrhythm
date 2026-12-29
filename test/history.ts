import { addDays, type PeriodDayInput } from "../src/lib/cycle-engine";

/** n aufeinanderfolgende Periodentage ab start. */
export function period(start: string, length = 5): PeriodDayInput[] {
  return Array.from({ length }, (_, i) => ({ date: addDays(start, i) }));
}

/** Perioden, die genau im Abstand `cycleLengths[i]` beginnen, ab `first`. */
export function history(first: string, cycleLengths: number[], periodLength = 5): PeriodDayInput[] {
  let start = first;
  const days = period(start, periodLength);
  for (const len of cycleLengths) {
    start = addDays(start, len);
    days.push(...period(start, periodLength));
  }
  return days;
}

/** Tag `n` (1 = erster Periodentag) nach dem letzten Start des Verlaufs. */
export function lastStart(first: string, cycleLengths: number[]): string {
  return cycleLengths.reduce((s, len) => addDays(s, len), first);
}
