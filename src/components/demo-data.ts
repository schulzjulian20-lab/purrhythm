import { addDays, type FlowIntensity } from "@/lib/cycle-engine";
import type { LogPatch } from "@/lib/store";

/**
 * Demo-Zyklen für ~6 Monate samt einiger Tageseinträge (nur Testmodus).
 * Gebaut ausschließlich aus `setPeriodDays` und `saveLog`.
 */
export async function seedDemo(
  today: string,
  setPeriodDays: (dates: string[], flow: FlowIntensity | null) => Promise<void>,
  saveLog: (date: string, patch: LogPatch) => Promise<void>,
  note: string,
) {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];

  // Neueste zuerst: Zykluslängen und Periodendauern (ein Ausreißer ist bewusst nicht dabei)
  const lengths = [28, 29, 27, 28, 30, 28, 27];
  const periodLens = [5, 5, 4, 5, 6, 5, 5];
  const flowByDay: FlowIntensity[] = ["medium", "heavy", "medium", "light", "spotting", "spotting"];

  const byFlow: Record<FlowIntensity, string[]> = { spotting: [], light: [], medium: [], heavy: [] };
  const logs = new Map<string, LogPatch>();
  let start = addDays(today, -9);
  const starts: string[] = [];
  for (let c = 0; c < lengths.length; c++) {
    starts.push(start);
    const pl = periodLens[c];
    for (let i = 0; i < pl; i++) {
      const d = addDays(start, i);
      if (d > today) continue;
      byFlow[flowByDay[Math.min(i, flowByDay.length - 1)]].push(d);
      if (i < 3 && rnd() < 0.8) {
        logs.set(d, {
          symptoms: [...new Set([pick(["kraempfe", "kraempfe", "rueckenschmerzen", "muedigkeit"]), ...(rnd() < 0.4 ? ["kopfschmerzen"] : [])])],
          moods: [pick(["kuschelig", "muede", "kuschelig", "traurig"])],
        });
      }
    }
    // Mitte & PMS-Tage
    const len = lengths[c];
    const mid = addDays(start, Math.round(len / 2) - 1);
    if (mid <= today && rnd() < 0.85) logs.set(mid, { moods: [pick(["strahlend", "entspannt", "strahlend"])], discharge: "eiweiss" });
    for (let k = 1; k <= 3; k++) {
      const d = addDays(start, len - k);
      if (d <= today && d > addDays(start, pl) && rnd() < 0.6) {
        logs.set(d, {
          symptoms: [pick(["heisshunger", "blaehbauch", "brustspannen", "akne"])],
          moods: [pick(["gereizt", "muede", "kuschelig"])],
        });
      }
    }
    if (c + 1 < lengths.length) start = addDays(start, -lengths[c + 1]);
  }
  logs.set(addDays(starts[1], 2), { ...(logs.get(addDays(starts[1], 2)) ?? {}), note });

  for (const flow of Object.keys(byFlow) as FlowIntensity[]) {
    if (byFlow[flow].length) await setPeriodDays(byFlow[flow], flow);
  }
  for (const [date, patch] of [...logs.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    await saveLog(date, patch);
  }
  return { cycles: starts.length, logs: logs.size };
}
