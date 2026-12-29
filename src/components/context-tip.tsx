"use client";

import { useCallback, useRef, useState } from "react";
import { readTips, writeTips, type TipId } from "@/lib/tips";
import { useI18n } from "@/lib/i18n/react";
import { Icon, type IconName } from "./icons";

export interface Tips {
  /** Noch nicht gesehen? In der Demo nie. */
  open: (id: TipId) => boolean;
  /** War der Hinweis schon beim Öffnen der App erledigt? So folgt nicht sofort der nächste. */
  settled: (id: TipId) => boolean;
  dismiss: (id: TipId) => void;
}

export function useTips(demo: boolean): Tips {
  const [done, setDone] = useState<readonly TipId[]>(readTips);
  const [before] = useState(done);
  const latest = useRef(done);
  const dismiss = useCallback(
    (id: TipId) => {
      if (demo || latest.current.includes(id)) return;
      latest.current = [...latest.current, id];
      writeTips(latest.current);
      setDone(latest.current);
    },
    [demo],
  );
  return { open: (id) => !demo && !done.includes(id), settled: (id) => before.includes(id), dismiss };
}

/** Eine Zeile Hilfe an Ort und Stelle, mit × für immer weg. */
export function ContextTip({ icon, text, action, onClose }: { icon: IconName; text: string; action?: { label: string; onClick: () => void }; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <aside className="ctip rise" aria-label={t.tips.label}>
      <Icon name={icon} />
      <div>
        <p>{text}</p>
        {action && (
          <button type="button" className="ctip-go" onClick={action.onClick}>
            {action.label}
            <Icon name="r" />
          </button>
        )}
      </div>
      <button type="button" className="ctip-x" aria-label={t.tips.dismiss} onClick={onClose}>
        <Icon name="x" />
      </button>
    </aside>
  );
}
