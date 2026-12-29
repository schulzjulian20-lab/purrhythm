import type { ReactNode } from "react";
import type { CalFilter } from "@/lib/calendar-filter";
import { dictOf, type Lang } from "@/lib/i18n";

export interface FilterChip {
  id: CalFilter;
  label: string;
  mark: ReactNode;
}

/**
 * Die Filter-Chips des Tage-Finders, nur für echte Einträge (keine Prognosen):
 * ohne Pille Periode · Symptome; mit Pille zusätzlich Pillenpause (nur bei Schema mit Pause) und Pille.
 */
export function filterChips(pillMode: boolean, hasBreak = true, lang: Lang = "de", tablets = false, symptoms = true): FilterChip[] {
  const t = dictOf(lang).finder;
  return [
    { id: "period", label: t.period, mark: <i className="lg-per" /> },
    ...(pillMode
      ? [
          ...(hasBreak ? [{ id: "pill-break" as const, label: tablets ? dictOf(lang).pill.inactiveShort : t.pillBreak, mark: <i className="lg-brk" /> }] : []),
          { id: "pill" as const, label: t.pill, mark: <i className="lg-pm" /> },
        ]
      : []),
    ...(symptoms ? [{ id: "symptoms" as const, label: t.symptoms, mark: <i className="lg-sym" /> }] : []),
  ];
}
