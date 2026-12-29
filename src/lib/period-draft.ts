/**
 * Entwurf beim Eintragen der Periode im Kalender: rechnet aus, was ein Tipp auf einen Tag ändert.
 * Rein und ohne React. Gespeichert wird erst, wenn der Entwurf bestätigt ist.
 */

import { addDays, diffDays, PERIOD_GAP_TOLERANCE } from "./cycle-engine";

/** So nah beieinander gehören zwei Tage zur selben Blutung (wie in `bleedingEpisodes`). */
const NEAR = PERIOD_GAP_TOLERANCE + 1;

export interface PeriodDraft {
  days: ReadonlySet<string>;
  /** Zuletzt angetippter Tag. */
  anchor: string | null;
  /** Vom letzten Tipp neu angelegte Tage: derselbe Tipp noch einmal nimmt sie zurück. */
  filled: readonly string[];
}

export const startDraft = (days: Iterable<string>): PeriodDraft => ({ days: new Set(days), anchor: null, filled: [] });

/**
 * Tipp auf einen Tag:
 * - gewählter Tag → wieder abgewählt (direkt nach dem Ausfüllen: das Ausgefüllte ganz zurück)
 * - freier Tag nahe einer Blutung → verlängert sie lückenlos bis dorthin
 * - freier Tag weit weg → erster Tag einer neuen Periode, mit üblicher Länge ausgefüllt
 *   (nie über heute hinaus und nie bis an die nächste Periode heran)
 *
 * `keep`: Tage mit Schmierblutung, die beim Ausfüllen unverändert bleiben.
 */
export function tapDay(draft: PeriodDraft, day: string, opts: { today: string; length: number; keep?: ReadonlySet<string> }): PeriodDraft {
  if (day > opts.today) return draft;
  const days = new Set(draft.days);

  if (days.has(day)) {
    const undo = draft.anchor === day && draft.filled.length > 0 ? draft.filled : [day];
    for (const d of undo) days.delete(d);
    return { days, anchor: day, filled: [] };
  }

  const next = [day];
  const near = nearest(days, day);
  if (near) {
    const step = near < day ? -1 : 1;
    for (let d = addDays(day, step); d !== near; d = addDays(d, step)) next.push(d);
  } else {
    let last = day;
    for (let i = 1; i < opts.length; i++) {
      const d = addDays(day, i);
      if (d > opts.today || nearest(days, d)) break;
      if (opts.keep?.has(d)) continue;
      // Hinter langer Schmierblutung finge sonst eine zweite Blutung an
      if (diffDays(last, d) > NEAR) break;
      next.push(d);
      last = d;
    }
  }
  const filled = next.filter((d) => d === day || !opts.keep?.has(d));
  for (const d of filled) days.add(d);
  return { days, anchor: day, filled };
}

/** Nächster gewählter Tag, der zur selben Blutung zählen würde (bei Gleichstand der frühere). */
function nearest(days: ReadonlySet<string>, day: string): string | null {
  for (let i = 1; i <= NEAR; i++) {
    if (days.has(addDays(day, -i))) return addDays(day, -i);
    if (days.has(addDays(day, i))) return addDays(day, i);
  }
  return null;
}

/** Die Blutung rund um den zuletzt angetippten Tag, für die Zusammenfassung. */
export function draftSpan(draft: PeriodDraft): { start: string; end: string; length: number } | null {
  if (!draft.anchor) return null;
  const at = draft.days.has(draft.anchor) ? draft.anchor : nearest(draft.days, draft.anchor);
  if (!at) return null;
  let start = at;
  let end = at;
  for (const d of [...draft.days].sort().reverse()) if (d < start && diffDays(d, start) <= NEAR) start = d;
  for (const d of [...draft.days].sort()) if (d > end && diffDays(end, d) <= NEAR) end = d;
  return { start, end, length: diffDays(start, end) + 1 };
}

/** Was sich gegenüber dem gespeicherten Stand ändert. */
export function draftChanges(draft: PeriodDraft, saved: ReadonlySet<string>): { add: string[]; remove: string[] } {
  return {
    add: [...draft.days].filter((d) => !saved.has(d)).sort(),
    remove: [...saved].filter((d) => !draft.days.has(d)).sort(),
  };
}
