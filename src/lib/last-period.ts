/**
 * Letzte Periode beim Einstieg: was ein Tipp auf einen Tag ändert, welche Dauer sich daraus ergibt
 * und welche Tage am Ende gespeichert werden. Rein und ohne React.
 */

import { addDays, diffDays, PERIOD_GAP_TOLERANCE } from "./cycle-engine";

export const MIN_PERIOD = 2;
export const MAX_PERIOD = 10;
/** Dauer zum schnellen Antippen; alles andere geht über die einzelnen Tage. */
export const QUICK_LENGTHS = [3, 4, 5, 6, 7] as const;

/** `length` Tage ab `start`, nie über heute hinaus. */
export const daysFrom = (start: string, length: number, today: string): string[] =>
  Array.from({ length }, (_, i) => addDays(start, i)).filter((d) => d <= today);

/**
 * Tipp auf einen Tag (`days` ist sortiert):
 * - gewählter Tag → abgewählt. Reißt das eine zu große Lücke, endet die Periode davor.
 * - früher als der einzige gewählte Tag → neuer Starttag
 * - nah genug für dieselbe Periode → lückenlos bis dorthin verlängert
 * - weiter weg → neuer Starttag
 */
export function tapLastPeriod(days: readonly string[], day: string, today: string): string[] {
  if (day > today) return [...days];
  if (days.includes(day)) {
    const rest = days.filter((d) => d !== day);
    const cut = rest.findIndex((d, i) => i > 0 && diffDays(rest[i - 1], d) > PERIOD_GAP_TOLERANCE + 1);
    return cut < 0 ? rest : rest.slice(0, cut);
  }
  if (!days.length || (days.length === 1 && day < days[0])) return [day];
  const first = days[0];
  const last = days[days.length - 1];
  const from = day < first ? day : day > last ? addDays(last, 1) : day;
  const to = day < first ? addDays(first, -1) : day;
  if (diffDays(day < first ? day : first, day > last ? day : last) >= MAX_PERIOD) return [day];
  const added = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
  return [...days, ...added].sort();
}

/**
 * Periodendauer als Startwert für den nächsten Schritt. Nur der Starttag sagt noch nichts über die Dauer,
 * und eine Periode bis heute kann weitergehen: dann gilt mindestens der übliche Wert.
 */
export function lengthOf(days: readonly string[], today: string, usual: number): number {
  const n = days.length;
  if (n < 2) return usual;
  return Math.min(MAX_PERIOD, Math.max(MIN_PERIOD, days[n - 1] === today ? Math.max(n, usual) : n));
}

/** Tage, die der Einstieg speichert: frühere Perioden mit üblicher Dauer, die letzte genau wie gewählt. */
export function onboardingDays(
  input: { lastPeriodStart?: string | null; lastPeriodDays?: readonly string[]; pastPeriodStarts?: readonly string[]; periodLength: number },
  today: string,
): string[] {
  const exact = (input.lastPeriodDays ?? []).filter((d) => d <= today);
  const starts = [...(input.pastPeriodStarts ?? []), ...(!exact.length && input.lastPeriodStart ? [input.lastPeriodStart] : [])];
  return [...new Set([...starts.flatMap((s) => daysFrom(s, input.periodLength, today)), ...exact])].sort();
}
