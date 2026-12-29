import type { Profile, ThemeMode } from "./types";

export type World = "day" | "night";

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Tag-Welt ab `day_start` (Standard 07:00), Nacht-Welt ab `night_start` (Standard 20:00). */
export function worldForTime(now: Date, dayStart = "07:00", nightStart = "20:00"): World {
  const t = now.getHours() * 60 + now.getMinutes();
  const d = minutes(dayStart);
  const n = minutes(nightStart);
  if (d === n) return "day";
  return d < n ? (t >= d && t < n ? "day" : "night") : t >= d || t < n ? "day" : "night";
}

export function resolveWorld(
  profile: Pick<Profile, "theme_mode" | "day_start" | "night_start">,
  now: Date,
): World {
  const mode: ThemeMode = profile.theme_mode;
  if (mode === "dark") return "night";
  if (mode === "light") return "day";
  return worldForTime(now, profile.day_start, profile.night_start);
}
