"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/react";
import { activeOwn, OWN_MAX, OWN_NAME_MAX, ownId, type OwnSymptom } from "@/lib/own-symptoms";
import { useApp } from "@/lib/store";
import { uid } from "@/lib/uid";
import { addSymptom, cleanViewPrefs, removeSymptom, renameSymptom } from "@/lib/view-prefs";
import { Icon } from "./icons";
import { symptomStyle } from "./symptom-tone";

/** Legt ein eigenes Symptom an und liefert die ID (oder die des gleichnamigen vorhandenen), sonst `null`. */
export function useAddSymptom() {
  const { updateProfile } = useApp();
  return async (name: string): Promise<string | null> => {
    const fresh = ownId(uid());
    let id: string | null = null;
    await updateProfile((p) => {
      const r = addSymptom(cleanViewPrefs(p.view_prefs), name, fresh);
      id = r.id;
      return { view_prefs: r.prefs };
    });
    return id;
  };
}

/** Eigene Symptome haben kein Bild, sondern ihren Anfangsbuchstaben. */
export function OwnLetter({ name }: { name: string }) {
  return (
    <b className="own-l" aria-hidden="true">
      {([...name][0] ?? "").toLocaleUpperCase()}
    </b>
  );
}

/** „+ Eigenes“: öffnet an Ort und Stelle ein Namensfeld. `value: null` = zugeklappt. */
export function AddSymptom({ value, onValue, onAdd }: { value: string | null; onValue: (v: string | null) => void; onAdd: () => void }) {
  const { t } = useI18n();
  const o = t.customize;
  const { ownSymptoms } = useApp();
  if (activeOwn(ownSymptoms).length >= OWN_MAX) return <p className="hint own-full">{o.ownFull(OWN_MAX)}</p>;
  if (value === null)
    return (
      <button type="button" className="own-open" onClick={() => onValue("")}>
        <Icon name="plus" />
        {o.ownSymptom}
      </button>
    );
  return (
    <form
      className="own-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onAdd();
      }}
    >
      <input
        className="field"
        autoFocus
        value={value}
        maxLength={OWN_NAME_MAX}
        enterKeyHint="done"
        autoComplete="off"
        aria-label={o.ownName}
        placeholder={o.ownExample}
        onChange={(e) => onValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
          onValue(null);
        }}
      />
      <button type="submit" className="btn btn-s" disabled={!value.trim()}>
        {o.ownAdd}
      </button>
      <button type="button" className="ibtn sm" aria-label={t.common.cancel} onClick={() => onValue(null)}>
        <Icon name="x" />
      </button>
    </form>
  );
}

function OwnRow({ s }: { s: OwnSymptom }) {
  const { t } = useI18n();
  const o = t.customize;
  const { dailyLogs, ownSymptoms, updateProfile } = useApp();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== s.name) void updateProfile((p) => ({ view_prefs: renameSymptom(cleanViewPrefs(p.view_prefs), s.id, draft) }));
    setDraft(null);
  };
  return (
    <li className="tn-sym" style={symptomStyle(s.id, ownSymptoms)}>
      <span className="sp-ic">
        <OwnLetter name={s.name} />
      </span>
      <input
        className="field"
        value={draft ?? s.name}
        maxLength={OWN_NAME_MAX}
        enterKeyHint="done"
        autoComplete="off"
        aria-label={o.ownRename(s.name)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <button
        type="button"
        className="ibtn sm"
        aria-label={o.ownRemove(s.name)}
        onClick={() => void updateProfile((p) => ({ view_prefs: removeSymptom(cleanViewPrefs(p.view_prefs), s.id, dailyLogs.some((l) => l.symptoms.includes(s.id))) }))}
      >
        <Icon name="x" />
      </button>
    </li>
  );
}

/** Eigene Symptome anlegen, umbenennen, entfernen (in „Eintragen anpassen“). */
export function OwnSymptoms() {
  const { t } = useI18n();
  const { ownSymptoms } = useApp();
  const add = useAddSymptom();
  const [name, setName] = useState<string | null>(null);
  const mine = activeOwn(ownSymptoms);
  return (
    <div className="own">
      {mine.length > 0 && (
        <ul>
          {mine.map((s) => (
            <OwnRow key={s.id} s={s} />
          ))}
        </ul>
      )}
      <AddSymptom
        value={name}
        onValue={setName}
        onAdd={() => {
          void add(name ?? "");
          setName(null);
        }}
      />
      {mine.length > 0 && <p className="hint">{t.customize.ownKept}</p>}
    </div>
  );
}
