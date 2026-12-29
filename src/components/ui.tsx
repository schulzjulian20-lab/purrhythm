"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./icons";
import { useI18n } from "@/lib/i18n/react";

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="toggle-hit"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle" data-on={checked} />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const style = {
    width: `calc((100% - 6px) / ${options.length})`,
    transform: `translateX(${idx * 100}%)`,
  } as CSSProperties;
  return (
    <div className="seg" role="group" aria-label={label}>
      <span className="seg-ind" style={style} />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  value,
  min,
  max,
  onChange,
  unit,
  label,
  big,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  unit: [string, string];
  label: string;
  big?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className={`stepper${big ? " big" : ""}`} role="group" aria-label={label}>
      <button type="button" aria-label={t.common.less(label)} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" />
      </button>
      <output aria-live="polite">
        {value}
        <small>{value === 1 ? unit[0] : unit[1]}</small>
      </output>
      <button type="button" aria-label={t.common.more(label)} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

export function Row({ title, sub, children, col }: { title: ReactNode; sub?: ReactNode; children?: ReactNode; col?: boolean }) {
  return (
    <div className={`row${col ? " col" : ""}`}>
      <div className="row-t">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </div>
      {children}
    </div>
  );
}
