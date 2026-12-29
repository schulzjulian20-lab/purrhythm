/** Quellen der medizinischen Texte. `opened`: an diesem Tag geöffnet und gegen die Aussagen gelesen. */
export interface Source {
  title: string;
  publisher: string;
  url: string;
  opened: string;
}

const source = (publisher: string, title: string, url: string): Source => ({ publisher, title, url, opened: "2026-12-26" });

export const SOURCES = {
  "fp-zyklus": source("familienplanung.de (BIÖG)", "Der Menstruationszyklus", "https://www.familienplanung.de/kinderwunsch/fruchtbarkeit-geschlechtsorgane/menstruationszyklus/"),
  "fp-eisprung": source("familienplanung.de (BIÖG)", "Der Eisprung und die fruchtbaren Tage", "https://www.familienplanung.de/kinderwunsch/schwanger-werden/schwanger-werden-der-eisprung-und-die-fruchtbaren-tage/"),
  "fp-test": source("familienplanung.de (BIÖG)", "Der Schwangerschaftstest", "https://www.familienplanung.de/verhuetung/verhuetungspannen/schwangerschaftstest/"),
  "fp-pille": source("familienplanung.de (BIÖG)", "Pille", "https://www.familienplanung.de/verhuetung/verhuetungsmethoden/pille/"),
  "fp-minipille": source("familienplanung.de (BIÖG)", "Minipille", "https://www.familienplanung.de/verhuetung/verhuetungsmethoden/minipille/"),
  "gi-regelschmerzen": source("gesundheitsinformation.de (IQWiG)", "Regelschmerzen", "https://www.gesundheitsinformation.de/regelschmerzen.html"),
  "gi-pms": source("gesundheitsinformation.de (IQWiG)", "Prämenstruelles Syndrom (PMS)", "https://www.gesundheitsinformation.de/praemenstruelles-syndrom-pms.html"),
  "gi-endometriose": source("gesundheitsinformation.de (IQWiG)", "Endometriose", "https://www.gesundheitsinformation.de/endometriose.html"),
  "gi-pilz": source("gesundheitsinformation.de (IQWiG)", "Scheidenpilz", "https://www.gesundheitsinformation.de/pilzinfektion-der-vagina-scheidenpilz.html"),
  "gi-vaginose": source("gesundheitsinformation.de (IQWiG)", "Bakterielle Scheideninfektion", "https://www.gesundheitsinformation.de/bakterielle-scheideninfektion.html"),
  "nhs-periods": source("NHS", "Periods", "https://www.nhs.uk/conditions/periods/"),
  "nhs-missed": source("NHS", "Missed or late periods", "https://www.nhs.uk/symptoms/missed-or-late-periods/"),
  "nhs-heavy": source("NHS", "Heavy periods", "https://www.nhs.uk/conditions/heavy-periods/"),
  "nhs-discharge": source("NHS", "Vaginal discharge", "https://www.nhs.uk/symptoms/vaginal-discharge/"),
  "nhs-pms": source("NHS", "PMS (premenstrual syndrome)", "https://www.nhs.uk/conditions/pre-menstrual-syndrome/"),
  "figo-2023": source("Jain et al. 2023, FIGO", "Abnormal uterine bleeding: the FIGO systems", "https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/"),
  "bull-2019": source("Bull et al. 2019", "Real-world menstrual cycle characteristics (612 613 cycles)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244/"),
  "wilcox-1995": source("Wilcox et al. 1995", "Timing of intercourse in relation to ovulation", "https://pubmed.ncbi.nlm.nih.gov/7477165/"),
  "akin-2001": source("Akin et al. 2001", "Continuous low-level topical heat in dysmenorrhea", "https://pubmed.ncbi.nlm.nih.gov/11239634/"),
  "jo-2018": source("Jo & Lee 2018", "Heat therapy for primary dysmenorrhea", "https://pubmed.ncbi.nlm.nih.gov/30389956/"),
  "ichd-menstrual": source("ICHD-3", "Pure menstrual migraine without aura", "https://ichd-3.org/appendix/a1-migraine/a1-1-migraine-without-aura/a1-1-1-pure-menstrual-migraine-without-aura/"),
  "ichd-estrogen": source("ICHD-3", "8.3.3 Estrogen-withdrawal headache", "https://ichd-3.org/8-headache-attributed-to-a-substance-or-its-withdrawal/8-3-headache-attributed-to-substance-withdrawal/8-3-3-estrogen-withdrawal-headache/"),
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

/** Feste Nummer für die Fußnoten im Wissens-Bereich. */
export const sourceNumber = (id: SourceId) => Object.keys(SOURCES).indexOf(id) + 1;
