"use client";

import { useMemo, type CSSProperties } from "react";
import { levelShare, levelTitle, levelTrend, levelWord, summarizeLevel, type LevelKind } from "@/lib/levels";
import type { DailyLogRow } from "@/lib/types";
import { dictOf, type Lang } from "@/lib/i18n";
import { arcDots } from "./dither";
import { fmtDec } from "./format";
import { RangePickerChip, type RangeUi } from "./history-insights";
import { Icon } from "./icons";
import { whenSeen } from "./seen";
import { useI18n } from "@/lib/i18n/react";

/** Halbkreis, links unten beginnend; `pathLength="100"` macht den Füllstand zu einer reinen Prozentzahl. */
const ARC = "M12 62A48 48 0 0 1 108 62";
const DOTS = arcDots();

/** Grenzen zwischen den fünf Stufen als feine Punkte auf der Bahn. */
const TICKS = [1, 2, 3, 4].map((n) => {
  const a = Math.PI * (1 - n / 5);
  return { x: (60 + 48 * Math.cos(a)).toFixed(2), y: (62 - 48 * Math.sin(a)).toFixed(2) };
});

function trendChip(kind: LevelKind, trend: number | null, lang: Lang) {
  if (trend === null) return null;
  const t = dictOf(lang).levels;
  if (trend === 0) {
    return (
      <span className="la-t">
        <span className="la-tv same">{t.sameAsBefore}</span>
      </span>
    );
  }
  // Mehr Energie ist gut, weniger Schmerz ist gut
  const good = kind === "energy" ? trend > 0 : trend < 0;
  return (
    <span className={`la-t${good ? " good" : ""}`}>
      <span className="la-tv">
        <Icon name="r" className={trend > 0 ? "up" : "down"} />
        <span>
          {fmtDec(Math.abs(trend), lang)} <span className="sr-only">{t.points}</span>
          {trend > 0 ? t.higher : t.lower}
        </span>
      </span>{" "}
      <span>{t.thanBefore}</span>
    </span>
  );
}

/** Energie & Schmerzen als zwei Mond-Bögen nebeneinander: Durchschnitt im Zeitraum, darunter der Trend zum Zeitraum davor. */
export function LevelArcs({
  logs,
  rng,
  kinds,
}: {
  logs: readonly DailyLogRow[];
  rng: RangeUi;
  kinds: readonly LevelKind[];
}) {
  const { prev, prevOk } = rng;
  const { from, to } = rng.range;
  const { t } = useI18n();
  const arcs = useMemo(
    () =>
      kinds.map((kind) => {
        const cur = summarizeLevel(logs, kind, from, to);
        return { kind, cur, trend: prevOk ? levelTrend(cur, summarizeLevel(logs, kind, prev.from, prev.to)) : null };
      }),
    [logs, kinds, from, to, prev.from, prev.to, prevOk],
  );
  const any = arcs.some((a) => a.cur.days > 0);

  return (
    <section ref={whenSeen} className="card tn tn-honey arcc seen rise" style={{ ["--s" as string]: 2 }} aria-labelledby="lv-h">
      <div className="sec-h">
        <h2 id="lv-h">{kinds.length === 1 ? t.levels.title[kinds[0]] : t.levels.both}</h2>
        <RangePickerChip {...rng} compare />
      </div>
      {any ? (
        <div className={`la-grid n${kinds.length}`} key={`${from}${to}`}>
          {arcs.map((a) => (
            <Arc key={a.kind} {...a} />
          ))}
        </div>
      ) : (
        <p className="la-none">{t.levels.none}</p>
      )}
    </section>
  );
}

function Arc({ kind, cur, trend }: { kind: LevelKind; cur: ReturnType<typeof summarizeLevel>; trend: number | null }) {
  const { lang, t } = useI18n();
  const share = levelShare(cur.avg);
  const word = levelWord(kind, cur.avg, lang);
  const title = levelTitle(kind, lang);
  const label = cur.avg !== null ? t.levels.arc(title, fmtDec(cur.avg, lang), word, cur.days) : t.levels.arcEmpty(title);

  return (
    <div className={`la la-${kind}${cur.avg === null ? " empty" : ""}`}>
      <h3>{title}</h3>
      <div className="la-fig" role="img" aria-label={label}>
        <svg viewBox="0 0 120 70" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`la-g-${kind}`} gradientUnits="userSpaceOnUse" x1="12" y1="62" x2="96" y2="20">
              <stop className="g0" offset="0" />
              <stop className="g1" offset="0.7" />
            </linearGradient>
            <mask id={`la-m-${kind}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="70">
              <rect width="120" height="70" fill="#8a8a8a" />
              <path d={DOTS} fill="#fff" />
            </mask>
          </defs>
          <path className="la-track" d={ARC} pathLength={100} />
          {share > 0 && TICKS.map((t) => <circle key={t.x} className="la-tick" cx={t.x} cy={t.y} r="1.4" />)}
          {/* key: nach einem Zeitraumwechsel füllt sich der Bogen neu */}
          {share > 0 && (
            <g key={share} className="la-glow" style={{ "--share": share * 100 } as CSSProperties}>
              <g mask={`url(#la-m-${kind})`}>
                <path className="la-fill" d={ARC} pathLength={100} stroke={`url(#la-g-${kind})`} />
              </g>
              <g className="la-moon">
                <circle className="pearl" cx="12" cy="62" r="7" />
                <circle className="core" cx="12" cy="62" r="2.7" />
              </g>
            </g>
          )}
        </svg>
        <span className="la-c" aria-hidden="true">
          <b>{cur.avg !== null ? fmtDec(cur.avg, lang) : "–"}</b>
          <small>{cur.avg !== null ? word : t.levels.open}</small>
        </span>
      </div>
      <p className="la-d">{cur.avg !== null ? t.common.days(cur.days) : t.levels.nothing}</p>
      {trendChip(kind, trend, lang)}
    </div>
  );
}
