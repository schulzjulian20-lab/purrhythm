/** Einstieg für die medizinischen Texte. Weitere Sprachen werden hier gewählt. */
import type { Lang } from "../i18n";
import { DE, type Medical } from "./de";
import { EN } from "./en";

const MEDICAL_BY_LANG: Record<Lang, Medical> = { de: DE, en: EN };

export const medicalOf = (lang: Lang = "de"): Medical => MEDICAL_BY_LANG[lang];

export { SOURCES, sourceNumber, type SourceId } from "./sources";
export type { Medical } from "./de";
export type { AppNote, Statement } from "./statement";
