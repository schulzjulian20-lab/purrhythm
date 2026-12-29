import type { CSSProperties } from "react";

interface Star {
  x: number;
  y: number;
  d: number;
  dl: number;
  r: number;
  sparkle: boolean;
  lilac: boolean;
}

/** Deterministische Sterne (gleich auf Server und Gerät). */
const STARS: Star[] = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  return Array.from({ length: 30 }, (_, i) => ({
    x: +(rnd() * 380 + 5).toFixed(1),
    y: +(rnd() * 470 + 40).toFixed(1),
    d: +(3 + rnd() * 3).toFixed(2),
    dl: +(-rnd() * 5).toFixed(2),
    r: +(0.6 + rnd() * 1.1).toFixed(2),
    sparkle: i % 5 === 0,
    lilac: i % 3 === 0,
  }));
})();

export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <div className="sunwash" />
      <svg className="stars" viewBox="0 0 390 520" preserveAspectRatio="xMidYMin slice">
        {STARS.map((s, i) => {
          const style = { "--d": `${s.d}s`, "--dl": `${s.dl}s` } as CSSProperties;
          return s.sparkle ? (
            <g key={i} transform={`translate(${s.x} ${s.y}) scale(${(0.55 + s.r / 3).toFixed(2)})`}>
              <path
                className="st"
                style={style}
                d="M0-6c.6 3.6 1.4 4.4 6 6-4.6 1.6-5.4 2.4-6 6-.6-3.6-1.4-4.4-6-6 4.6-1.6 5.4-2.4 6-6z"
              />
            </g>
          ) : (
            <circle key={i} className={`st${s.lilac ? " l" : ""}`} style={style} cx={s.x} cy={s.y} r={s.r} />
          );
        })}
      </svg>
    </div>
  );
}
