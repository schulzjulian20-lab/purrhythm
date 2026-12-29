import type { SVGProps } from "react";

export const HEART_PATH =
  "M12 21s-7.8-4.7-9.6-9.6C1.2 8 3.2 4.6 6.7 4.4c2.2-.1 3.9 1.1 5.3 3 1.4-1.9 3.1-3.1 5.3-3 3.5.2 5.5 3.6 4.3 7C19.8 16.3 12 21 12 21z";
export const STAR_PATH = "M6 .5c.5 3 1.5 4 5.5 5.5-4 1.5-5 2.5-5.5 5.5C5.5 8.5 4.5 7.5.5 6 4.5 4.5 5.5 3.5 6 .5z";
const DROP_PATH = "M6 1C6 1 1.2 7 1.2 10.2a4.8 4.8 0 0 0 9.6 0C10.8 7 6 1 6 1z";

type P = SVGProps<SVGSVGElement>;
const S = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ICONS = {
  sun: (
    <g {...S} strokeWidth={2.2}>
      <circle cx="12" cy="12" r="4.2" fill="currentColor" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </g>
  ),
  moon: <path fill="currentColor" d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a.6.6 0 0 0-.8-.7A9.4 9.4 0 1 0 20.9 15.4a.6.6 0 0 0-.7-.8z" />,
  today: (
    <g {...S} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 6.2a5.8 5.8 0 1 0 5.8 5.8" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </g>
  ),
  cal: (
    <g {...S} strokeWidth={1.9}>
      <rect x="3.6" y="5" width="16.8" height="15.4" rx="4.4" />
      <path d="M8 3v3.6M16 3v3.6M3.8 10h16.4" />
      <circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none" />
    </g>
  ),
  chart: <path {...S} strokeWidth={1.9} d="M5 20V13M10 20V7M15 20v-9M20 20V4.5" />,
  user: (
    <g {...S} strokeWidth={1.9}>
      <circle cx="12" cy="8.6" r="3.9" />
      <path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6" />
    </g>
  ),
  games: (
    <g {...S} strokeWidth={1.9}>
      <path d="M7.6 7h8.8a4.6 4.6 0 0 1 4.4 3.3l1 3.6a2.9 2.9 0 0 1-4.9 2.8L15 14.8H9l-1.9 1.9a2.9 2.9 0 0 1-4.9-2.8l1-3.6A4.6 4.6 0 0 1 7.6 7z" />
      <path d="M8.2 9.8v3.2M6.6 11.4h3.2" />
      <circle cx="15.4" cy="10.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="17.4" cy="12.6" r="1" fill="currentColor" stroke="none" />
    </g>
  ),
  plus: <path {...S} strokeWidth={2.6} d="M12 5v14M5 12h14" />,
  minus: <path {...S} strokeWidth={2.6} d="M5 12h14" />,
  x: <path {...S} strokeWidth={2.3} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  l: <path {...S} strokeWidth={2.3} d="M14.5 6l-6 6 6 6" />,
  r: <path {...S} strokeWidth={2.3} d="M9.5 6l6 6-6 6" />,
  heart: <path fill="currentColor" d={HEART_PATH} />,
  sliders: (
    <g {...S} strokeWidth={2}>
      <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
      <circle cx="16" cy="8" r="2.6" />
      <circle cx="8" cy="16" r="2.6" />
    </g>
  ),
  check: <path {...S} strokeWidth={2.4} d="M5 12.5l4.4 4.4L19 7.5" />,
  share: (
    <g {...S} strokeWidth={1.9}>
      <path d="M12 3.5v11M8 7.2l4-3.7 4 3.7" />
      <path d="M8.5 10.5H7a2.5 2.5 0 0 0-2.5 2.5v5A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-5a2.5 2.5 0 0 0-2.5-2.5h-1.5" />
    </g>
  ),
  addSquare: (
    <g {...S} strokeWidth={1.9}>
      <rect x="3.8" y="3.8" width="16.4" height="16.4" rx="4.4" />
      <path d="M12 8v8M8 12h8" />
    </g>
  ),
  bell: (
    <g {...S} strokeWidth={1.9}>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.8h-15z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </g>
  ),
  lock: (
    <g {...S} strokeWidth={1.9}>
      <rect x="5" y="10.5" width="14" height="10" rx="3" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </g>
  ),
  back: (
    <g {...S} strokeWidth={1.9}>
      <path d="M9 5.5h9.5A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5H9L3.5 12z" />
      <path d="M11.5 9.5l5 5M16.5 9.5l-5 5" />
    </g>
  ),
  pen: (
    <g {...S} strokeWidth={1.9}>
      <path d="M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.7 18.5z" />
      <path d="M13.8 7l3.2 3.2" />
    </g>
  ),
  doc: (
    <g {...S} strokeWidth={1.9}>
      <path d="M7 3.5h7l4.5 4.5v10A2.5 2.5 0 0 1 16 20.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5z" />
      <path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h5" />
    </g>
  ),
  refresh: (
    <g {...S} strokeWidth={2.1}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 4.5v4h4" />
    </g>
  ),
  print: (
    <g {...S} strokeWidth={1.9}>
      <path d="M7 9V3.5h10V9" />
      <rect x="3.5" y="9" width="17" height="8" rx="2.5" />
      <path d="M7 14.5h10v6H7z" />
    </g>
  ),
  undo: <path {...S} strokeWidth={2.2} d="M9.2 5.6 4.8 10l4.4 4.4M5.2 10h9.3a4.9 4.9 0 0 1 0 9.8h-2.8" />,
  play: <path {...S} strokeWidth={2.1} d="M8 5.6v12.8a.9.9 0 0 0 1.4.75l9.6-6.4a.9.9 0 0 0 0-1.5L9.4 4.85A.9.9 0 0 0 8 5.6z" />,
  pill: (
    <g {...S} strokeWidth={1.9} transform="rotate(-45 12 12)">
      <rect x="3" y="7.8" width="18" height="8.4" rx="4.2" />
      <path d="M12 7.8v8.4" />
    </g>
  ),
  sparkle: <path fill="currentColor" transform="translate(0 0) scale(2)" d={STAR_PATH} />,
  drop: <path fill="currentColor" transform="translate(6 4) scale(1)" d={DROP_PATH} />,
  info: (
    <g {...S} strokeWidth={2}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="7.7" r="1.15" fill="currentColor" stroke="none" />
    </g>
  ),
  search: (
    <g {...S} strokeWidth={2.1}>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.6 15.6 4.4 4.4" />
    </g>
  ),
  book: (
    <g {...S} strokeWidth={1.9}>
      <path d="M12 6.6C10.2 5.2 7.6 4.6 4.5 4.8v12.8c3.1-.2 5.7.4 7.5 1.8 1.8-1.4 4.4-2 7.5-1.8V4.8c-3.1-.2-5.7.4-7.5 1.8z" />
      <path d="M12 6.6v12.8" />
    </g>
  ),
  note: (
    <g {...S} strokeWidth={1.9}>
      <path d="M6.5 3.8h11a2 2 0 0 1 2 2v12.4a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V5.8a2 2 0 0 1 2-2z" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
    </g>
  ),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, ...rest }: { name: IconName } & P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...rest}>
      {ICONS[name]}
    </svg>
  );
}

export function Drop({ outline, small }: { outline?: boolean; small?: boolean }) {
  return (
    <svg viewBox="0 0 12 16" aria-hidden="true" className={`${outline ? "o" : ""} ${small ? "sm" : ""}`}>
      <path d={DROP_PATH} />
    </svg>
  );
}

export function StarMark(props: P) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" {...props}>
      <path d={STAR_PATH} />
    </svg>
  );
}

export function HeartSvg(props: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d={HEART_PATH} />
    </svg>
  );
}

/* ============================================================
   Wetter- & Wohlfühl-Stimmungen (bewusst keine Katzengesichter)
   ============================================================ */
const CLOUD =
  "M10.5 29C6.4 29 4.8 23.4 8.7 21.6 8.3 16.6 13.4 14 16.6 16.5 18.3 11.9 25.4 11.4 27.1 16.8 31.6 16.6 34.4 21.8 31.4 25.4 32.5 27.6 31 29 29.3 29Z";

const happyEyes = (y: number, x1: number, x2: number) => (
  <path className="fl" d={`M${x1 - 2.2} ${y + 0.8}q2.2-2.6 4.4 0M${x2 - 2.2} ${y + 0.8}q2.2-2.6 4.4 0`} />
);
const dotEyes = (y: number, x1: number, x2: number, r = 1.35) => (
  <g className="face">
    <circle cx={x1} cy={y} r={r} />
    <circle cx={x2} cy={y} r={r} />
  </g>
);

const MOOD_ART: Record<string, React.ReactNode> = {
  strahlend: (
    <>
      <g stroke="#F6A93B" strokeWidth="2.6" strokeLinecap="round">
        <path d="M20 2.8v3.4M20 33.8v3.4M7.8 7.8l2.4 2.4M29.8 29.8l2.4 2.4M2.8 20h3.4M33.8 20h3.4M7.8 32.2l2.4-2.4M29.8 10.2l2.4-2.4" />
      </g>
      <circle className="o" cx="20" cy="20" r="10.6" fill="#FFD66B" />
      {happyEyes(18.6, 16.2, 23.8)}
      <path className="fl" d="M17 23.2q3 2.8 6 0" />
      <ellipse className="blush" cx="13.6" cy="22.4" rx="2.2" ry="1.3" />
      <ellipse className="blush" cx="26.4" cy="22.4" rx="2.2" ry="1.3" />
    </>
  ),
  entspannt: (
    <>
      <path className="o" d="M20 36c0-6 1-9.5 3.6-12.6" fill="none" stroke="#3F8F7A" />
      <path className="o" d="M23.4 30.6c3.6-.4 6.4-2.8 7.4-6.6-3.8-.2-6.8 2.2-7.4 6.6z" fill="#8FDCC8" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle
          key={a}
          className="o"
          cx={20 + 7.2 * Math.sin((a * Math.PI) / 180)}
          cy={16 - 7.2 * Math.cos((a * Math.PI) / 180)}
          r="5.6"
          fill="#A8E6E0"
        />
      ))}
      <circle className="o" cx="20" cy="16" r="5.4" fill="#FFE7A0" />
      <path className="fl" d="M17.4 15.6q1.1 1.2 2.2 0M20.4 15.6q1.1 1.2 2.2 0" />
      <path className="fl" d="M18.9 18q1.1.9 2.2 0" />
    </>
  ),
  kuschelig: (
    <>
      <path className="fl" d="M15 9.5c-1.6-2 1.6-3 0-5.2M20.5 9.5c-1.6-2 1.6-3 0-5.2" style={{ opacity: 0.55 }} />
      <path className="o" d="M8 13.5h20v10.5a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z" fill="#F9B4C7" />
      <path className="o" d="M28 16.5h1.8a4.2 4.2 0 0 1 0 8.4H27.6" fill="none" />
      <path transform="translate(13.2 17.2) scale(.4)" d={HEART_PATH} fill="#fff" opacity=".9" />
      <path className="o" d="M5.5 33.5h25" fill="none" />
    </>
  ),
  muede: (
    <>
      <path className="o" d="M26.8 28.6A12.6 12.6 0 0 1 14.2 8.2a.9.9 0 0 0-1-1.2 13.6 13.6 0 1 0 15 22.8.9.9 0 0 0-1.4-1.2z" fill="#D7C8FF" />
      <path className="fl" d="M12.6 21.4q1.6 1.5 3.2 0" />
      <path className="fl" d="M15 25.6q1.1.7 2.2 0" />
      <ellipse className="blush" cx="11.4" cy="24.6" rx="1.8" ry="1.1" />
      <text x="25" y="13" fontSize="9" fontWeight="900" className="zz" fontFamily="var(--f-round)">
        z
      </text>
      <text x="30.5" y="8" fontSize="6.5" fontWeight="900" className="zz" fontFamily="var(--f-round)">
        z
      </text>
    </>
  ),
  gereizt: (
    <>
      <path className="o" d={CLOUD} fill="#FFC4AE" transform="translate(0 -4)" />
      <path className="o" d="M21.6 26.5l-4.4 6.6h3.6l-2.2 5.4 6.8-8h-3.8l2.4-4z" fill="#FFD15C" />
      <path className="fl" d="M14 16.6l3.2 1.2M26 16.6l-3.2 1.2" />
      {dotEyes(19.6, 16, 24)}
      <path className="fl" d="M18.2 23.2q1.8-1.4 3.6 0" />
    </>
  ),
  traurig: (
    <>
      <path className="o" d={CLOUD} fill="#C9DBF7" transform="translate(0 -5)" />
      {dotEyes(17.4, 16, 24, 1.45)}
      <path className="fl" d="M18 22.4q2-1.6 4 0" />
      <g fill="#7FA9EC">
        <path d="M12.6 28.5c1.4 2.4 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .6-2 2-4.4z" />
        <path d="M20 30c1.4 2.4 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .6-2 2-4.4z" />
        <path d="M27.4 28.5c1.4 2.4 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .6-2 2-4.4z" />
      </g>
    </>
  ),
};

export function MoodIcon({ id }: { id: string }) {
  return (
    <svg className="wx" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {MOOD_ART[id] ?? <circle cx="20" cy="20" r="9" fill="currentColor" />}
    </svg>
  );
}

/* ============================================================
   Symptom-Glyphen · warmes Duotone (feine Kontur + zarte Füllfläche in der Pill-Farbe)
   24er Raster, Farbe kommt über currentColor aus der Pill (aktiv: weiß auf Vollton).
   ============================================================ */
/** Zarte Füllfläche (Duotone-Hintergrund) */
const SF = { fill: "currentColor", fillOpacity: 0.26 } as const;
/** Kleiner Vollton-Akzent */
const SA = { fill: "currentColor", stroke: "none" } as const;

const SYM_ART: Record<string, React.ReactNode> = {
  /* Krämpfe: Blitz mit Schmerzwellen */
  kraempfe: (
    <>
      <path {...SF} strokeWidth={1.8} d="M13 3.5 7.5 12.5h4.3L10.5 20.5l6.5-9.5h-4.3L13 3.5Z" />
      <path strokeWidth={1.6} d="M4 9c-.8 1.8-.8 4.2 0 6M20 9c.8 1.8.8 4.2 0 6" />
    </>
  ),
  /* Kopfschmerzen: Kopfprofil mit kleinem Pochen */
  kopfschmerzen: (
    <>
      <path
        {...SF}
        d="M8.5 19.5v-2.2A6.3 6.3 0 0 1 5.5 12a6.5 6.5 0 0 1 12.7-1.8l1.1 2.4c.3.7-.1 1.4-.9 1.5l-.9.1v1.8a2.5 2.5 0 0 1-2.5 2.5H13v1"
      />
      <path {...SA} d="M12.5 7.2 10.2 11h2.2l-1 3.3 3-4.2h-2l.1-2.9Z" />
    </>
  ),
  /* Rückenschmerzen: Profil-Silhouette mit geschwungenem Rücken, Schmerzpunkt + Strahlen am unteren Rücken */
  rueckenschmerzen: (
    <g transform="translate(-1 0)">
      <circle {...SF} cx="10.6" cy="4.5" r="2.4" />
      <path
        {...SF}
        d="M11.2 7.4C9.2 7.6 8 8.8 7.9 10.8v3c0 1.8 1 3 1.1 4.8l.2 2.4h5.4c.2-1.4.7-2.4.4-3.8-.3-1.3-1.4-1.8-1.4-3.2s1.4-2.4 1-4.2c-.3-1.4-1.6-2.2-3.4-2.4Z"
      />
      <circle {...SA} cx="11.6" cy="14.6" r="1.3" />
      <path strokeWidth={1.5} d="M16 12.6l2-1M16.4 14.8h2.3M16 17l2 1" />
    </g>
  ),
  /* Müdigkeit: leerer Akku */
  muedigkeit: (
    <>
      <rect {...SF} strokeWidth={1.8} x="2.5" y="7" width="16.5" height="10" rx="3" />
      <rect {...SA} x="5" y="9.5" width="3.5" height="5" rx="1" />
      <path strokeWidth={2.2} d="M21.2 10v4" />
    </>
  ),
  /* Blähbauch: dicke, weiche Wolke */
  blaehbauch: (
    <>
      <path {...SF} strokeWidth={1.8} d="M7 17.5h10.5a4 4 0 0 0 .6-7.9A5.5 5.5 0 0 0 7.4 8.2 3.8 3.8 0 0 0 7 17.5Z" />
      <path strokeWidth={1.6} d="M8.5 13.5h7" />
    </>
  ),
  /* Heißhunger: Cupcake mit Kirsche */
  heisshunger: (
    <>
      <path {...SF} d="M6.5 12.5h11l-1.3 6.5a1.5 1.5 0 0 1-1.5 1.2H9.3a1.5 1.5 0 0 1-1.5-1.2l-1.3-6.5Z" />
      <path strokeWidth={1.2} d="M10.2 14.6l.3 3.6M13.8 14.6l-.3 3.6" />
      <path {...SF} d="M5.5 12.5a3 3 0 0 1 2.5-3.2A4.2 4.2 0 0 1 16 9.3a3 3 0 0 1 2.5 3.2Z" />
      <circle {...SA} cx="12" cy="5.5" r="1.8" />
      <path strokeWidth={1.3} d="M12.6 3.9c.3-.9.9-1.4 1.8-1.6" />
    </>
  ),
  /* Brustspannen: zarter BH / Bustier */
  brustspannen: (
    <>
      <path d="M5.5 6.5v4.2M18.5 6.5v4.2" />
      <path
        {...SF}
        d="M3.5 11.5c0 3.3 2.3 5.5 5 5.5 1.5 0 2.6-.9 3.5-2.2.9 1.3 2 2.2 3.5 2.2 2.7 0 5-2.2 5-5.5l-1.8-1c-2.2 0-4.2 1.1-6.7 2.8C9.5 11.6 7.5 10.5 5.3 10.5l-1.8 1Z"
      />
    </>
  ),
  /* Übelkeit: Schwindel-Gesicht mit Wellenmund */
  uebelkeit: (
    <>
      <circle {...SF} cx="12" cy="12" r="8.5" />
      <path strokeWidth={1.5} d="M7.8 9.2l2.4 1.6m0-1.6-2.4 1.6M13.8 9.2l2.4 1.6m0-1.6-2.4 1.6" />
      <path strokeWidth={1.8} d="M8 15c1-1.3 2-1.3 3 0s2 1.3 3 0 2-1.3 3 0" />
    </>
  ),
  /* Unreine Haut: eleganter ovaler Handspiegel mit Zierhals, Griff und feinen Glanzlinien */
  akne: (
    <>
      <ellipse {...SF} cx="12" cy="8.2" rx="5.5" ry="6.3" />
      <path strokeWidth={1.4} d="M9.3 9l3.1-3.1M10.3 11.2l1.5-1.5" />
      <path {...SF} strokeWidth={1.4} d="M10.7 14.5h2.6l-.45 1.7h-1.7Z" />
      <path strokeWidth={2.4} d="M12 16.5v4.3" />
    </>
  ),
  /* Schlecht geschlafen: Halbmond & Zzz */
  schlaflos: (
    <>
      <path {...SF} d="M15.2 15.2A6.5 6.5 0 0 1 8.8 6a6.5 6.5 0 1 0 8.8 8.8 6.4 6.4 0 0 1-2.4.4Z" />
      <path strokeWidth={1.8} d="M14.5 5h4.2l-4.2 4.2h4.2" />
    </>
  ),
  /* Geschützter Sex: Schutzschild mit Herz */
  sex_geschuetzt: (
    <>
      <path {...SF} strokeWidth={1.7} d="M12 3.2 4.9 5.8v5.4c0 4.4 3 7.6 7.1 9.5 4.1-1.9 7.1-5.1 7.1-9.5V5.8L12 3.2Z" />
      <path {...SA} transform="translate(8.35 8.5) scale(.305)" d={HEART_PATH} />
    </>
  ),
  /* Ungeschützter Sex: offener (gestrichelter) Schild mit Herz */
  sex_ungeschuetzt: (
    <>
      <path strokeWidth={1.7} strokeDasharray="2.3 2.7" d="M12 3.2 4.9 5.8v5.4c0 4.4 3 7.6 7.1 9.5 4.1-1.9 7.1-5.1 7.1-9.5V5.8L12 3.2Z" />
      <path {...SA} transform="translate(8.35 8.5) scale(.305)" d={HEART_PATH} />
    </>
  ),
  /* Kondom: Folienpäckchen mit Ring */
  kondom: (
    <>
      <rect {...SF} strokeWidth={1.7} x="3.2" y="6.6" width="17.6" height="10.8" rx="2.6" />
      <circle strokeWidth={1.6} cx="12" cy="12" r="3.1" />
      <path strokeWidth={1.3} d="M6.2 6.6v2M17.8 6.6v2M6.2 15.4v2M17.8 15.4v2" />
    </>
  ),
  /* Orgasmus: Funkeln */
  orgasmus: (
    <>
      <path {...SF} strokeWidth={1.6} d="M11 3.4c.7 4.4 1.8 5.5 6.2 6.2-4.4.7-5.5 1.8-6.2 6.2-.7-4.4-1.8-5.5-6.2-6.2 4.4-.7 5.5-1.8 6.2-6.2Z" />
      <path {...SA} d="M18.2 14.2c.3 1.9.8 2.4 2.7 2.7-1.9.3-2.4.8-2.7 2.7-.3-1.9-.8-2.4-2.7-2.7 1.9-.3 2.4-.8 2.7-2.7Z" />
      <circle {...SA} cx="5.6" cy="18.6" r="1.3" />
    </>
  ),
  /* Solo: eine Person mit kleinem Herz */
  solo: (
    <>
      <circle {...SF} strokeWidth={1.7} cx="10.8" cy="9.6" r="3.3" />
      <path strokeWidth={1.7} d="M4.6 20.2c.7-3.5 3.1-5.4 6.2-5.4s5.5 1.9 6.2 5.4" />
      <path {...SA} transform="translate(15.6 2.8) scale(.3)" d={HEART_PATH} />
    </>
  ),
  /* Lust: kleine, mittlere, große Flamme */
  lust_low: (
    <path {...SF} strokeWidth={1.7} transform="translate(3.6 5.8) scale(.72)" d="M12 3c.5 3-3.8 5.4-3.8 10a3.8 3.8 0 0 0 7.6 0c0-1.7-.8-2.8-1.6-3.8.1 1.4-.6 2-1.2 2.2C13.6 8.7 13.1 5.2 12 3Z" />
  ),
  lust_normal: (
    <path {...SF} strokeWidth={1.7} transform="translate(1.2 2.4) scale(.9)" d="M12 3c.5 3-3.8 5.4-3.8 10a3.8 3.8 0 0 0 7.6 0c0-1.7-.8-2.8-1.6-3.8.1 1.4-.6 2-1.2 2.2C13.6 8.7 13.1 5.2 12 3Z" />
  ),
  lust_high: (
    <>
      <path {...SF} strokeWidth={1.7} transform="translate(-.4 .6) scale(1.02)" d="M12 3c.5 3-3.8 5.4-3.8 10a3.8 3.8 0 0 0 7.6 0c0-1.7-.8-2.8-1.6-3.8.1 1.4-.6 2-1.2 2.2C13.6 8.7 13.1 5.2 12 3Z" />
      <path strokeWidth={1.5} d="M19 5.4v3M17.5 6.9h3M5.2 3.6v2.2M4.1 4.7h2.2" />
    </>
  ),
};

export function SymptomIcon({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...S} strokeWidth={1.7}>
      {SYM_ART[id] ?? <circle cx="12" cy="12" r="6" />}
    </svg>
  );
}
