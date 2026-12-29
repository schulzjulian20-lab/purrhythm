import type { SourceId } from "./sources";

/** Eine medizinische Aussage mit Beleg. */
export interface Statement {
  text: string;
  src: readonly SourceId[];
}

/** Ein Hinweis dazu, was die App tut. Keine medizinische Aussage; die erlaubten prüft `content.test.ts`. */
export interface AppNote {
  text: string;
  app: true;
}

export const s = (text: string, ...src: [SourceId, ...SourceId[]]): Statement => ({ text, src });
export const note = (text: string): AppNote => ({ text, app: true });
