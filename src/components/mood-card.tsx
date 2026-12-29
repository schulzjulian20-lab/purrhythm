"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { moodById, moods } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n/react";
import { countDays, inRange } from "@/lib/insights";
import type { DailyLogRow } from "@/lib/types";
import { ditherUp } from "./dither";
import { fmtShort, fmtShortYear } from "./format";
import { RangePickerChip, type RangeUi } from "./history-insights";
import { MoodIcon } from "./icons";
import { whenSeen } from "./seen";

/** Stimmungen als Säulen. Oben steht, was gewählt ist; ohne Wahl die häufigste. */
export function MoodCard({ logs, rng }: { logs: readonly DailyLogRow[]; rng: RangeUi }) {
  const { lang, t } = useI18n();
  const h = t.history;
  const { range } = rng;
  const [picked, setPicked] = useState<string | null>(null);
  const items = useMemo(
    () =>
      moods(lang).map((m) => ({
        ...m,
        n: countDays(logs, range, (l) => l.moods.includes(m.id)),
        last: logs.reduce<string | null>((d, l) => (inRange(l.date, range) && l.moods.includes(m.id) && (d === null || l.date > d) ? l.date : d), null),
      })),
    [logs, range, lang],
  );
  const total = useMemo(() => countDays(logs, range, (l) => l.moods.some((id) => moodById(id))), [logs, range]);
  const max = Math.max(1, ...items.map((m) => m.n));
  const top = items.reduce((a, b) => (b.n > a.n ? b : a));
  const cur = items.find((m) => m.id === picked) ?? top;

  const lastDay = (iso: string) => (iso.slice(0, 4) === range.to.slice(0, 4) ? fmtShort : fmtShortYear)(iso, lang).replaceAll(" ", "\u00a0");

  return (
    <section ref={whenSeen} className="card tn tn-honey moodc seen rise" style={{ ["--s" as string]: 4 }} aria-labelledby="mood-h">
      <div className="sec-h">
        <h2 id="mood-h">{h.moods}</h2>
        <RangePickerChip {...rng} />
      </div>
      {total === 0 ? (
        <p className="la-none">{h.moodsNone}</p>
      ) : (
        <>
          <div role="status">
          <div className="mood-top" key={cur.id} style={{ "--mt": cur.tint } as CSSProperties}>
            <span className="mf">
              <MoodIcon id={cur.id} />
            </span>
            <p>
              <b>
                {cur.label}
                {cur === top && <em>{h.moodTop}</em>}
              </b>
              <span>{cur.last ? `${h.moodDays(cur.n, total)}, ${h.moodLast(lastDay(cur.last))}` : h.moodNever}</span>
            </p>
          </div>
          </div>
          <div className="mstat" key={`${range.from}${range.to}`}>
            {items.map((m, i) => (
              <button
                key={m.id}
                type="button"
                className="ms"
                style={{ "--mt": m.tint, "--i": i } as CSSProperties}
                aria-pressed={cur.id === m.id}
                aria-label={h.moodTimes(m.label, m.n)}
                onClick={() => setPicked(m.id)}
              >
                <b>{m.n}</b>
                <span className="track">{m.n > 0 && <span className="col" ref={ditherUp} style={{ height: `${Math.max(8, (m.n / max) * 100)}%` }} />}</span>
                <span className="mf">
                  <MoodIcon id={m.id} />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
