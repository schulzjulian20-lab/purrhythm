"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { LOCALE } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/react";

export interface SentNote {
  id: string;
  message: string;
  sticker: string | null;
  is_read: boolean;
  reacted: boolean;
  created_at: string;
}

/** Zuletzt gesendete Zettel: anfangs zugeklappt, die Zahl steht schon im Kopf. */
export function RecentNotes({ notes }: { notes: SentNote[] }) {
  const { lang, t: dict } = useI18n();
  const t = dict.partnerPage;
  const [open, setOpen] = useState(false);
  if (notes.length === 0) return null;
  return (
    <section className="card pt-recent">
      <h2>
        <button type="button" className="pt-recent-h" aria-expanded={open} aria-controls="pt-recent-list" onClick={() => setOpen((v) => !v)}>
          <span>{t.recent}</span>
          <span className="pt-count">{notes.length}</span>
          <Icon name="r" />
        </button>
      </h2>
      {/* Bleibt für `aria-controls` stehen; zugeklappt ist die Liste mit `inert` weder antippbar noch vorlesbar */}
      <div id="pt-recent-list" className="pt-fold" data-open={open} inert={!open}>
        <ul>
          {notes.map((n) => (
            <li key={n.id}>
              {n.sticker && (
                <span className="pt-tile" aria-hidden="true">
                  {n.sticker}
                </span>
              )}
              <div>
                <p>{n.message}</p>
                <div className="pt-meta">
                  <time dateTime={n.created_at}>{new Date(n.created_at).toLocaleString(LOCALE[lang], { dateStyle: "short", timeStyle: "short" })}</time>
                  <span className={`pt-tag${n.is_read ? " is-ok" : ""}`}>
                    {n.is_read && <Icon name="check" />}
                    {n.is_read ? t.read : t.unread}
                  </span>
                  {n.reacted && <span className="pt-tag is-love">{t.reacted}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
