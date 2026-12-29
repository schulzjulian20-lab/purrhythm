/** "HH:MM" → Minuten seit Mitternacht; bei ungültiger Eingabe der Fallback. */
export function parseTimeToMinutes(time: string | null | undefined, fallback: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(time ?? "") ?? /^(\d{1,2}):(\d{2})/.exec(fallback)!;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return parseTimeToMinutes(fallback, "00:00");
  return h * 60 + min;
}
