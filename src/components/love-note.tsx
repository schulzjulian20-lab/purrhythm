"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toISODate } from "@/lib/cycle-engine";
import { LOCALE, type Lang } from "@/lib/i18n";
import { PARTNER_ENABLED } from "@/lib/partner";
import { useApp } from "@/lib/store";
import type { LoveNote } from "@/lib/types";
import { fmtLong, relativeDay } from "./format";
import { HEART_PATH, HeartSvg, Icon } from "./icons";
import { useI18n } from "@/lib/i18n/react";

const WORD_STICKERS: Record<string, string> = { heart: "💜", cat: "🐱", moon: "🌙", star: "⭐", flower: "🌸", tea: "☕" };
function stickerOf(s: string | null): string | null {
  if (!s) return null;
  if (WORD_STICKERS[s]) return WORD_STICKERS[s];
  return /[a-z]/i.test(s) ? null : s;
}

const timeOf = (iso: string, lang: Lang) => new Date(iso).toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit" });

type Stage = "closed" | "show" | "away";

/**
 * „Kleiner Zettel für dich“: Postkarte-Overlay — nur sichtbar, solange ungelesene Zettel da sind.
 * Mehrere Zettel kommen nacheinander (ältester zuerst).
 */
export function LoveNoteEnvelope(props: { onThanks: () => void }) {
  return PARTNER_ENABLED ? <Envelope {...props} /> : null;
}

function Envelope({ onThanks }: { onThanks: () => void }) {
  const { unreadNotes, today, markNoteRead, reactToNote } = useApp();
  const { lang, t } = useI18n();
  const p = t.partner;
  const note: LoveNote | undefined = unreadNotes[unreadNotes.length - 1];
  const [stage, setStage] = useState<Stage>("closed");
  const [openNote, setOpenNote] = useState<LoveNote | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const thanksBtn = useRef<HTMLButtonElement>(null);
  const cardBtn = useRef<HTMLButtonElement>(null);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => clear, []);

  const open = () => {
    if (!note) return;
    clear();
    setOpenNote(note);
    setStage("show");
    later(() => thanksBtn.current?.focus({ preventScroll: true }), 420);
  };

  const close = (thanks: boolean) => {
    const current = openNote;
    clear();
    if (thanks && current && !current.reacted) {
      void reactToNote(current.id);
    }
    setStage("away");
    later(() => {
      setStage("closed");
      setOpenNote(null);
      if (thanks && current) {
        void markNoteRead(current.id);
        onThanks();
      } else {
        cardBtn.current?.focus({ preventScroll: true });
      }
    }, 340);
  };

  useEffect(() => {
    if (stage === "closed") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const visible = Boolean(note);
  const shown = openNote ?? note;
  const ltClass = ["lt", stage !== "closed" && "show", stage === "away" && "away"].filter(Boolean).join(" ");
  const sticker = stickerOf(shown?.sticker ?? null) ?? "💜";

  return (
    <>
      <div className={`note-wrap${visible ? "" : " gone"}`} inert={!visible}>
        <div className="note-in">
          <button type="button" className="note" ref={cardBtn} onClick={open} aria-label={p.open}>
            <svg className="note-env" viewBox="0 0 50 38" aria-hidden="true">
              <rect x="1.5" y="3" width="47" height="33" rx="7" fill="var(--env)" stroke="var(--line-ink)" strokeWidth="1.6" />
              <path d="M3 6 L25 22 L47 6" fill="none" stroke="var(--line-ink)" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M2.5 34 L19 19 M47.5 34 L31 19" stroke="var(--line-ink)" strokeWidth="1.2" opacity=".35" />
              <circle cx="25" cy="21" r="7.5" fill="var(--per)" />
              <path transform="translate(20.4 16.6) scale(.38)" fill="#fff" d={HEART_PATH} />
            </svg>
            {unreadNotes.length > 1 ? (
              <span className="note-dot note-count">{unreadNotes.length}</span>
            ) : (
              <span className="note-dot" />
            )}
            <span className="note-t">
              <b>{unreadNotes.length > 1 ? p.many(unreadNotes.length) : p.one}</b>
              <small>
                {note ? p.tapToOpen(relativeDay(toISODate(new Date(note.created_at)), today, lang), timeOf(note.created_at, lang)) : " "}
              </small>
            </span>
            <span className="note-go">
              <Icon name="r" />
            </span>
          </button>
        </div>
      </div>

      {createPortal(
        <div
          className={ltClass}
          role="dialog"
          aria-modal="true"
          aria-label={p.one}
          inert={stage === "closed"}
        >
          <div className="lt-scrim" onClick={() => close(false)} />
          <div className="lt-stage">
            <div className="lt-hearts" aria-hidden="true" key={shown?.id ?? "none"}>
              <span className="lt-hf" style={{ left: "16%", ["--dx" as string]: "-22px", ["--dy" as string]: "-120px", ["--rot" as string]: "-16deg", animationDelay: "0.12s" }}>💜</span>
              <span className="lt-hf" style={{ left: "48%", ["--dx" as string]: "10px", ["--dy" as string]: "-152px", ["--rot" as string]: "12deg", animationDelay: "0.22s" }}>🩷</span>
              <span className="lt-hf" style={{ left: "78%", ["--dx" as string]: "22px", ["--dy" as string]: "-118px", ["--rot" as string]: "18deg", animationDelay: "0.18s" }}>💜</span>
              <span className="lt-hf" style={{ left: "32%", ["--dx" as string]: "-8px", ["--dy" as string]: "-164px", ["--rot" as string]: "-8deg", animationDelay: "0.3s" }}>✨</span>
            </div>

            <article className="postcard">
              <span className="pc-stamp" aria-hidden="true">{sticker}</span>
              <p className="paper-d">{shown ? fmtLong(toISODate(new Date(shown.created_at)), lang) : ""}</p>
              <p className="paper-m">{shown?.message}</p>
              <p className="paper-s">{p.signature}</p>
            </article>

            <div className="lt-actions">
              <button type="button" className="btn btn-p lt-thanks" ref={thanksBtn} onClick={() => close(true)}>
                <HeartSvg />
                <span>{p.thanks}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
