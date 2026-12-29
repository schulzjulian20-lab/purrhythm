"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { notifyPartner } from "@/lib/notify-partner";
import { PARTNER_ENABLED } from "@/lib/partner";
import { useI18n } from "@/lib/i18n/react";

const KEY = "cycle.partnerAsk";

/** Wurde heute schon gefragt (Ja oder Nein)? Dann nicht nochmal nachhaken. */
export function askedToday(today: string): boolean {
  try {
    return localStorage.getItem(KEY) === today;
  } catch {
    return false;
  }
}

function rememberAsked(today: string) {
  try {
    localStorage.setItem(KEY, today);
  } catch {
    /* privater Modus: dann eben nochmal fragen */
  }
}

type Phase = "ask" | "sending" | "done" | "error";

/**
 * Ruhige Karte bei „Traurig“: „Soll ich kurz Bescheid geben?“ (nur mit Partner-Funktion)
 * Genau zwei schlichte Antworten. Klappt sich danach von selbst wieder zu.
 */
export function PartnerAsk(props: PartnerAskProps) {
  return PARTNER_ENABLED ? <PartnerAskCard {...props} /> : null;
}

type PartnerAskProps = { open: boolean; today: string; onClose: () => void; ref?: Ref<HTMLDivElement> };

function PartnerAskCard({ open, today, onClose, ref }: PartnerAskProps) {
  const { lang, t } = useI18n();
  const p = t.partner;
  const [phase, setPhase] = useState<Phase>("ask");
  const [msg, setMsg] = useState("");
  const [prevOpen, setPrevOpen] = useState(open);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setPhase("ask");
      setMsg("");
    }
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const yes = async () => {
    setPhase("sending");
    const r = await notifyPartner(lang);
    setMsg(r.message);
    if (r.ok) {
      rememberAsked(today);
      setPhase("done");
      timer.current = setTimeout(onClose, 3200);
    } else {
      setPhase("error");
    }
  };

  const no = () => {
    rememberAsked(today);
    onClose();
  };

  return (
    <div ref={ref} className={`ja-wrap${open ? " on" : ""}`} inert={!open}>
      <div className="ja-in">
        <div className="ja" role="group" aria-labelledby="ja-q">
          {phase === "done" ? (
            <p className="ja-q ja-done" role="status">
              <span className="ja-dot" aria-hidden="true" />
              {msg}
            </p>
          ) : (
            <>
              <p className="ja-q" id="ja-q">
                {phase === "error" ? msg : p.ask}
              </p>
              <div className="ja-btns">
                <button type="button" className="ja-b ja-yes" onClick={() => void yes()} disabled={phase === "sending"}>
                  {phase === "sending" ? p.sending : phase === "error" ? p.retry : p.yes}
                </button>
                <button type="button" className="ja-b" onClick={phase === "error" ? onClose : no} disabled={phase === "sending"}>
                  {phase === "error" ? t.common.close : p.no}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
