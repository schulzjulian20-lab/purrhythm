"use client";

import Image, { type StaticImageData } from "next/image";
import { useImperativeHandle, useRef, type Ref } from "react";
import type { CycleInfo } from "@/lib/cycle-engine";
import p1 from "../../public/cat-art/opt/cat-1-menstruation-480.webp";
import p2 from "../../public/cat-art/opt/cat-2-follikel-480.webp";
import p3 from "../../public/cat-art/opt/cat-3-eisprung-480.webp";
import p4 from "../../public/cat-art/opt/cat-4-luteal-480.webp";
import a1 from "../../public/cat-art/opt/cat-1-menstruation-192.webp";
import a2 from "../../public/cat-art/opt/cat-2-follikel-192.webp";
import a3 from "../../public/cat-art/opt/cat-3-eisprung-192.webp";
import a4 from "../../public/cat-art/opt/cat-4-luteal-192.webp";
import mStrahlend from "../../public/cat-art/opt/mood-strahlend-480.webp";
import mEntspannt from "../../public/cat-art/opt/mood-entspannt-480.webp";
import mKuschelig from "../../public/cat-art/opt/mood-kuschelig-480.webp";
import mMuede from "../../public/cat-art/opt/mood-muede-480.webp";
import mGereizt from "../../public/cat-art/opt/mood-gereizt-480.webp";
import mTraurig from "../../public/cat-art/opt/mood-traurig-480.webp";
import type { Dict } from "@/lib/i18n";
import { ditherImage } from "./dither";
import { HEART_PATH } from "./icons";
import { useI18n } from "@/lib/i18n/react";

export type CatPhase = 1 | 2 | 3 | 4;
type MoodArtId = keyof Dict["cat"]["moods"];
const hasMoodArt = (id: string): id is MoodArtId => id in MOOD_ART;

/** Freigestellte Katzen (transparent): schweben frei im Ring, in Tag- und Nacht-Welt. */
const ART: Record<CatPhase, { img: StaticImageData; avatar: StaticImageData }> = {
  1: { img: p1, avatar: a1 },
  2: { img: p2, avatar: a2 },
  3: { img: p3, avatar: a3 },
  4: { img: p4, avatar: a4 },
};

/** Stimmungs-Katzen: wechseln sofort im Ring, sobald bei „Wie fühlst du dich heute?“ gewählt wird. */
const MOOD_ART: Record<MoodArtId, { img: StaticImageData }> = {
  strahlend: { img: mStrahlend },
  entspannt: { img: mEntspannt },
  kuschelig: { img: mKuschelig },
  muede: { img: mMuede },
  gereizt: { img: mGereizt },
  traurig: { img: mTraurig },
};

/** Kleines Katzenbild (z. B. für Spielkarten). */
export const catAvatar = (phase: CatPhase) => ART[phase].avatar;

const DOTS = { 1: ditherImage(a1.src), 2: ditherImage(a2.src), 3: ditherImage(a3.src), 4: ditherImage(a4.src) };

/** Katze aus Rasterpunkten, reine Zierde. */
export const DotsCat = ({ phase }: { phase: CatPhase }) => <span className="dots-cat" ref={DOTS[phase]} aria-hidden="true" />;

/** menstruation → 1, follicular → 2, ovulation oder fruchtbar → 3, luteal/pms → 4 */
export function catPhaseFor(info: CycleInfo | null): CatPhase {
  if (!info) return 2;
  if (info.phase === "menstruation") return 1;
  if (info.phase === "ovulation" || info.isFertileToday) return 3;
  if (info.phase === "follicular") return 2;
  return 4;
}

/** Alle Phasen- und Stimmungs-Bilder vorab laden, damit beim Tippen oder Scrubben nichts aufblitzt. */
export function preloadCats() {
  for (const a of [...Object.values(ART), ...Object.values(MOOD_ART)]) {
    const img = new window.Image();
    img.decoding = "async";
    img.src = a.img.src;
  }
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface CatHandle {
  hop: () => void;
  hearts: (n?: number) => void;
}

function hopEl(el: HTMLElement | null) {
  if (!el || reduced()) return;
  el.animate(
    [
      { transform: "none" },
      { transform: "translateY(2px) scale(1.05, 0.94)", offset: 0.18 },
      { transform: "translateY(-8px) scale(0.98, 1.03)", offset: 0.45 },
      { transform: "translateY(0) scale(1.03, 0.97)", offset: 0.72 },
      { transform: "none" },
    ],
    { duration: 620, easing: "cubic-bezier(.16,1,.3,1)" },
  );
}

function spawnHearts(box: HTMLElement | null, n: number, origin: { x: number; y: number }) {
  if (!box) return;
  const r = reduced();
  for (let i = 0; i < n; i++) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", HEART_PATH);
    svg.appendChild(path);
    const off = i - (n - 1) / 2;
    const size = i === Math.floor(n / 2) ? 22 : 17;
    svg.style.width = svg.style.height = `${size}px`;
    svg.style.left = `${origin.x + off * 22 + Math.random() * 8 - size / 2}px`;
    svg.style.top = `${origin.y + Math.random() * 12}px`;
    box.appendChild(svg);
    const dx = off * 18 + (Math.random() * 10 - 5);
    const anim = svg.animate(
      r
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }]
        : [
            { opacity: 0, transform: "translate(0,0) scale(.3) rotate(0deg)" },
            { opacity: 1, offset: 0.15 },
            { opacity: 0, transform: `translate(${dx}px,-84px) scale(1.1) rotate(${off * 16}deg)` },
          ],
      { duration: 1250, delay: i * 90, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" },
    );
    anim.onfinish = () => svg.remove();
  }
}

/**
 * Die freigestellte Katze schwebt frei in der Ringmitte: weicher Aura-Schein dahinter,
 * sanfter Schlagschatten, atmet, hüpft und verschenkt Herzchen. Kein Kreis-Sticker mehr.
 */
export function CatMedallion({
  phase,
  mood,
  ref,
  onPet,
  className = "cat-btn",
  heartsBox,
  priority,
  interactive = true,
}: {
  phase: CatPhase;
  /** Optionale aktive Stimmung – überschreibt das Phasen-Bild im Ring mit der passenden Emotions-Katze. */
  mood?: string | null;
  ref?: Ref<CatHandle>;
  onPet?: () => void;
  className?: string;
  /** Container für Herzchen (Standard: eigener Container). */
  heartsBox?: React.RefObject<HTMLDivElement | null>;
  priority?: boolean;
  interactive?: boolean;
}) {
  const hopRef = useRef<HTMLDivElement>(null);
  const ownHearts = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      hop: () => hopEl(hopRef.current),
      hearts: (n = 3) => {
        const box = heartsBox?.current ?? ownHearts.current;
        const root = rootRef.current;
        if (!box || !root) return;
        const b = box.getBoundingClientRect();
        const c = root.getBoundingClientRect();
        spawnHearts(box, n, { x: c.left - b.left + c.width / 2, y: c.top - b.top + c.height * 0.32 });
      },
    }),
    [heartsBox],
  );

  const { t } = useI18n();
  const moodId = mood && hasMoodArt(mood) ? mood : null;
  const moodArt = moodId ? MOOD_ART[moodId] : undefined;
  const alt = moodId ? t.cat.moods[moodId] : t.cat.phases[phase - 1];
  const art = moodArt ?? ART[phase];
  const artKey = moodArt ? `m-${mood}` : `p-${phase}`;
  const inner = (
    <>
      <span className="cat-glow" aria-hidden="true" />
      <div className="cat-hop" ref={hopRef}>
        <div className="cat-breath cat-fade" key={artKey}>
          <Image src={art.img} alt={interactive ? "" : alt} sizes="160px" loading="eager" fetchPriority={priority ? "high" : undefined} unoptimized draggable={false} />
        </div>
      </div>
      {!heartsBox && <div className="hearts" ref={ownHearts} />}
    </>
  );

  if (!interactive) {
    return (
      <div className={className} ref={(el) => void (rootRef.current = el)}>
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={className}
      ref={(el) => void (rootRef.current = el)}
      onClick={onPet}
      aria-label={t.cat.pet(alt)}
    >
      {inner}
    </button>
  );
}

export { hopEl };
