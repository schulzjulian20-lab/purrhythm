import { Fragment, type ReactNode } from "react";

/** Setzt `**fett**` und `{name}`-Platzhalter eines Wörterbuch-Texts in Elemente um. */
export function Rich({ text, slots = {} }: { text: string; slots?: Record<string, ReactNode> }) {
  return text.split(/(\*\*[^*]+\*\*|\{\w+\})/).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
    const slot = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{slot ? slots[slot] : part}</Fragment>;
  });
}
