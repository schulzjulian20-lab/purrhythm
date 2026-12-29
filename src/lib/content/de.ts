/**
 * Alle medizinischen Texte auf Deutsch. Jede Aussage steht als `s("…", "quelle")`.
 * Eine englische Fassung bekommt dieselbe Form (`Medical`) und dieselben Quellen-IDs.
 */
import { APP_NAME } from "../brand";
import { note, s } from "./statement";

export const DE = {
  disclaimer: note("Privates Open-Source-Projekt zum Tagebuchführen. Nicht als Medizinprodukt geprüft oder zugelassen. Nicht zur Verhütung oder Familienplanung geeignet."),
  knowledgeIntro: note("Die Texte fassen die unten genannten Quellen kurz zusammen. Sie ersetzen keine Untersuchung und keine Beratung."),

  phases: {
    menstruation: {
      title: "Menstruation (Periode)",
      daysHint: [s("Der Zyklus beginnt mit dem ersten Tag der Blutung. Sie kann 2 bis 7 Tage dauern, meist sind es etwa 5.", "fp-zyklus", "nhs-periods")],
      hormones: [
        s("Mit der Blutung wird ein Teil der Gebärmutterschleimhaut ausgeschieden.", "fp-zyklus"),
        s("Botenstoffe namens Prostaglandine sorgen dafür, dass sich die Gebärmutter zusammenzieht.", "gi-regelschmerzen"),
      ],
      body: [s("Viele spüren Krämpfe im Unterleib, manchmal auch Rückenschmerzen, Übelkeit oder Kopfschmerzen.", "gi-regelschmerzen")],
      selfCare: [
        s("Wärmepflaster oder Wärmegürtel können die Schmerzen lindern. Dafür gibt es Hinweise aus Studien.", "gi-regelschmerzen", "jo-2018"),
        s("Eine Wärmflasche oder ein warmes Bad empfinden viele als wohltuend.", "gi-regelschmerzen"),
        s("Spazierengehen oder leichte Bewegung verschafft manchen Erleichterung.", "gi-regelschmerzen"),
      ],
      nutritionAndMove: [s("Für Nahrungsergänzungsmittel gegen Regelschmerzen gibt es keine Belege.", "gi-regelschmerzen")],
    },
    follicular: {
      title: "Follikelphase",
      daysHint: [
        note("In der App: die Zeit nach der Periode bis zum Eisprung."),
        s("Medizinisch beginnt die Follikelphase schon am ersten Tag der Periode. Wie lange es bis zum Eisprung dauert, ist verschieden.", "fp-eisprung", "bull-2019"),
      ],
      hormones: [s("In einem Eierstock reift die nächste Eizelle, und die Gebärmutterschleimhaut baut sich neu auf.", "fp-zyklus")],
      body: [s("Kurz vor dem Eisprung wird der Zervixschleim flüssiger.", "fp-zyklus", "fp-eisprung")],
      selfCare: [s("Wenn du den Ausfluss notierst, lernst du dein eigenes Muster kennen.", "fp-eisprung")],
      nutritionAndMove: [],
    },
    ovulation: {
      title: "Eisprung & fruchtbares Fenster",
      daysHint: [s("Etwa 12 bis 16 Tage vor der nächsten Periode.", "nhs-periods")],
      hormones: [s("Eine reife Eizelle löst sich aus dem Eierstock. Sie kann etwa 24 Stunden lang befruchtet werden.", "fp-eisprung")],
      body: [s("Nach dem Eisprung steigt die Aufwachtemperatur um etwa 0,2 °C.", "fp-eisprung")],
      selfCare: [
        s("Fruchtbar sind etwa 6 Tage: die 5 Tage vor dem Eisprung und der Tag des Eisprungs.", "wilcox-1995", "fp-eisprung"),
        s("Ein Kalender kann den Eisprung nur schätzen. Infekt, Schlafmangel, Reise oder Stress können ihn um Tage verschieben.", "fp-eisprung"),
      ],
      nutritionAndMove: [],
    },
    luteal: {
      title: "Lutealphase",
      daysHint: [s("Nach dem Eisprung bis zur nächsten Periode, im Schnitt etwa 12 bis 13 Tage.", "bull-2019")],
      hormones: [s("Der Körper bildet vermehrt Progesteron, während Östrogen abfällt.", "gi-pms")],
      body: [s("In dieser Zeit können Beschwerden vor der Periode beginnen.", "gi-pms")],
      selfCare: [note("Die App zeigt die letzten 5 Tage davon getrennt als PMS-Tage. Das ist eine Einteilung der App, keine eigene Zyklusphase.")],
      nutritionAndMove: [],
    },
    pms: {
      title: "PMS-Tage (vor der Periode)",
      daysHint: [note("In der App: die letzten 5 Tage vor der erwarteten Periode.")],
      hormones: [s("Die Ursachen von PMS sind nicht abschließend geklärt. Vermutlich reagieren manche besonders empfindlich auf Abbauprodukte von Progesteron.", "gi-pms")],
      body: [s("Möglich sind Brustspannen, Wassereinlagerungen, Heißhunger, Erschöpfung, Gereiztheit oder gedrückte Stimmung, einige Tage bis zwei Wochen vor der Periode.", "gi-pms")],
      selfCare: [
        s("Ausreichend Schlaf und regelmäßige Bewegung werden oft empfohlen.", "nhs-pms"),
        s("Manche probieren weniger Alkohol und Kaffee oder salzarmes Essen. Ob das hilft, ist wenig untersucht.", "gi-pms"),
      ],
      nutritionAndMove: [s("Für Magnesium, Vitamin B6 oder Kalzium gibt es nur wenige Belege.", "nhs-pms", "gi-pms")],
    },
  },

  qa: [
    {
      id: "kraempfe",
      category: "beschwerden",
      categoryLabel: "Beschwerden",
      question: "Was hilft gegen Periodenkrämpfe?",
      shortAnswer: s("Schmerzmittel wie Ibuprofen oder Naproxen wirken. Viele nutzen auch Wärme oder Bewegung. In der Apotheke erfährst du, was für dich passt.", "gi-regelschmerzen"),
      details: [
        s("Wärmepflaster und Wärmegürtel können lindern, in einer Studie ähnlich gut wie Ibuprofen.", "akin-2001", "gi-regelschmerzen"),
        s("Zu Wärme gibt es bisher nur wenige, kleine Studien.", "jo-2018"),
        s("Joggen, Yoga oder Gymnastik können helfen.", "gi-regelschmerzen"),
        s("Sind die Schmerzen sehr stark oder werden sie stärker, lass sie ärztlich abklären. Dahinter kann zum Beispiel eine Endometriose stecken.", "gi-regelschmerzen", "gi-endometriose"),
      ],
      tags: ["krämpfe", "schmerzen", "unterbauch", "wärmflasche", "endometriose", "periode"],
    },
    {
      id: "pms",
      category: "beschwerden",
      categoryLabel: "Beschwerden",
      question: "Warum bin ich vor der Periode so empfindlich (PMS)?",
      shortAnswer: s("Ganz geklärt ist das nicht. Die hormonellen Schwankungen spielen eine Rolle, vermutlich zusammen mit Botenstoffen wie Serotonin.", "gi-pms"),
      details: [
        s("Das ist kein „Anstellen“: Manche sind dadurch im Alltag deutlich beeinträchtigt.", "gi-pms"),
        s("Ein Tagebuch über mindestens 2 bis 3 Monate hilft, ein Muster zu erkennen.", "gi-pms", "nhs-pms"),
        s("Belasten dich die Stimmungstiefs sehr, sprich mit einer Ärztin oder einem Arzt. Auch für die schwere Form (PMDS) gibt es Behandlungen.", "gi-pms"),
      ],
      tags: ["pms", "stimmung", "traurig", "gereizt", "pmds", "hormone"],
    },
    {
      id: "kopfschmerz",
      category: "beschwerden",
      categoryLabel: "Beschwerden",
      question: "Woher kommen Kopfschmerzen rund um die Periode?",
      shortAnswer: s("Kopfschmerzen können mit dem Zyklus zusammenhängen. Bei der menstruellen Migräne kommen die Attacken um den Beginn der Blutung.", "ichd-menstrual"),
      details: [
        s("Typisch für menstruelle Migräne: vom zweiten Tag vor bis zum dritten Tag der Blutung, in mindestens 2 von 3 Zyklen.", "ichd-menstrual"),
        s("Wird östrogenhaltige Verhütung unterbrochen, etwa in der Pillenpause, kann ein Entzugskopfschmerz auftreten.", "ichd-estrogen"),
        s("Trag Kopfschmerzen ein: Am Muster lässt sich menstruelle Migräne erkennen.", "ichd-menstrual"),
      ],
      tags: ["kopfschmerzen", "migräne", "östrogen"],
    },
    {
      id: "ausfluss",
      category: "ausfluss",
      categoryLabel: "Ausfluss",
      question: "Was bedeuten die verschiedenen Arten von Ausfluss?",
      shortAnswer: s("Ausfluss ist normal und verändert sich im Lauf des Zyklus.", "nhs-discharge", "fp-eisprung"),
      details: [
        s("Rund um den Eisprung ist er oft klarer und nasser.", "nhs-discharge"),
        s("Lass abklären: veränderten Geruch, Farbe oder Konsistenz, Juckreiz oder Wundsein, Schmerzen beim Wasserlassen oder im Unterbauch, Blutungen zwischen den Perioden oder nach dem Sex.", "nhs-discharge"),
        s("Weißlich-krümelig mit Juckreiz oder Brennen kann Scheidenpilz sein, dünn, grau-weiß und fischig riechend eine bakterielle Vaginose. Bitte nicht selbst raten.", "gi-pilz", "gi-vaginose", "nhs-discharge"),
      ],
      tags: ["ausfluss", "zervixschleim", "cremig", "wässrig", "spinnbar", "normal"],
    },
    {
      id: "verspaetung",
      category: "zyklus",
      categoryLabel: "Zyklus",
      question: "Meine Periode ist zu spät. Ist das normal?",
      shortAnswer: s("Verschiebungen kommen oft vor, zum Beispiel durch Stress, wenig Schlaf oder Krankheit.", "fp-test", "nhs-missed"),
      details: [
        s("Wenn eine Schwangerschaft möglich ist: Ein Test ist ab dem Tag sicher, an dem die Periode kommen sollte.", "fp-test"),
        s("Ist er negativ und die Periode bleibt aus, wiederhole ihn nach ein paar Tagen.", "fp-test"),
        s("Bei Erwachsenen gelten 24 bis 38 Tage als normale Zykluslänge (FIGO). Der NHS nennt 21 bis 35 Tage.", "figo-2023", "nhs-periods"),
        s("Regelmäßig heißt nach FIGO: höchstens 7 bis 9 Tage Unterschied zwischen kürzestem und längstem Zyklus, je nach Alter.", "figo-2023"),
        s("Bleibt die Periode dreimal hintereinander aus oder wird sie unregelmäßig, geh zur Ärztin oder zum Arzt.", "nhs-missed"),
      ],
      tags: ["spät", "verspätet", "unregelmäßig", "stress", "zykluslänge", "schwangerschaftstest"],
    },
    {
      id: "verhuetung",
      category: "zyklus",
      categoryLabel: "Zyklus",
      question: "Kann ich mich bei der Verhütung auf die Eisprung-Anzeige verlassen?",
      shortAnswer: s("Nein. Eine Kalender-Rechnung kann im aktuellen Zyklus ganz danebenliegen.", "fp-eisprung"),
      details: [
        s("Auch bei regelmäßigem Zyklus kann sich der Eisprung um ein paar Tage verschieben.", "fp-eisprung"),
        note(`${APP_NAME} ist nicht zur Verhütung oder Familienplanung gedacht.`),
      ],
      tags: ["eisprung", "fruchtbar", "verhütung", "sicherheit"],
    },
    {
      id: "wann-aerztin",
      category: "aerztin",
      categoryLabel: "Wann zur Ärztin?",
      question: "Wann sollte ich zur Frauenärztin oder zum Frauenarzt?",
      shortAnswer: s("Wenn Blutungen oder Schmerzen deinen Alltag stark einschränken.", "nhs-heavy", "gi-regelschmerzen"),
      details: [
        s("Binde oder Tampon alle 1 bis 2 Stunden wechseln, Blutgerinnsel größer als etwa 2,5 cm oder eine Blutung länger als 7 Tage.", "nhs-heavy"),
        s("Blutungen zwischen den Perioden oder nach dem Sex.", "nhs-heavy", "nhs-discharge"),
        s("Starke Schmerzen während der Periode.", "nhs-heavy", "gi-regelschmerzen"),
        s("Zyklen, die dauerhaft kürzer als 24 oder länger als 38 Tage sind.", "figo-2023", "nhs-missed"),
        s("Die Periode ist dreimal hintereinander ausgeblieben.", "nhs-missed"),
        note("Den Bericht zum Vorzeigen findest du im Verlauf."),
      ],
      tags: ["ärztin", "arzt", "gynäkologin", "stark", "blutung", "schmerzen", "warnzeichen"],
    },
    {
      id: "pille-vergessen",
      category: "zyklus",
      categoryLabel: "Pille & Zyklus",
      question: "Pille vergessen. Was jetzt?",
      shortAnswer: s("Es kommt auf die Pille und die Verspätung an. Schau in die Packungsbeilage und frag in Apotheke oder Praxis.", "fp-pille", "fp-minipille"),
      details: [
        s("Kombipillen wirken nicht mehr sicher, wenn sie mehr als 12 Stunden zu spät genommen werden (Ausnahme Nomegestrol: 24 Stunden). Nennt deine Packungsbeilage eine andere Grenze, gilt die Packungsbeilage.", "fp-pille"),
        s("Minipillen dürfen höchstens 3 Stunden (Levonorgestrel), 12 Stunden (Desogestrel) oder 24 Stunden (Drospirenon) zu spät genommen werden, sonst wirken sie nicht mehr sicher.", "fp-minipille"),
        s("Nach ungeschütztem Sex zählt schnelle Beratung. Eine „Pille danach“ kann infrage kommen.", "fp-pille", "fp-minipille"),
        s("Erbrechen oder starker Durchfall innerhalb von 3 Stunden nach der Einnahme kann die Wirkung aufheben. Frag dann in der Apotheke oder Praxis, was zu tun ist.", "fp-pille", "fp-minipille"),
      ],
      tags: ["pille", "vergessen", "verhütung", "blister", "spät", "schutz"],
    },
    {
      id: "pille-kein-eisprung",
      category: "zyklus",
      categoryLabel: "Pille & Zyklus",
      question: `Warum zeigt ${APP_NAME} bei aktiver Pille keinen Eisprung an?`,
      shortAnswer: s("Kombipillen unterdrücken den Eisprung, Minipillen mit Desogestrel oder Drospirenon ebenfalls. Minipillen mit Levonorgestrel unterdrücken ihn nicht zuverlässig.", "fp-pille", "fp-minipille"),
      details: [
        s("Die Blutung in den Tagen ohne Wirkstoff ist meist schwächer und kürzer als eine natürliche Periode.", "fp-pille"),
        note(`${APP_NAME} blendet bei aktiver Pille Eisprung und fruchtbares Fenster aus und zeigt stattdessen den Blister.`),
      ],
      tags: ["pille", "eisprung", "blister", "abbruchblutung", "pause"],
    },
  ],

  late: {
    title: "Periode noch nicht da?",
    test: {
      calm: s("Falls eine Schwangerschaft möglich ist, ist ein Test jetzt aussagekräftig. Ist er negativ und die Periode bleibt weiter aus, wiederhole ihn nach ein paar Tagen.", "fp-test"),
      clear: s("Die erwartete Periode ist seit mindestens einer Woche ausgeblieben. Falls eine Schwangerschaft möglich ist, mach jetzt einen Test.", "fp-test"),
    },
    practice: {
      visit: s("Bleibt die Periode weiter aus, lohnt sich ein Termin in der gynäkologischen Praxis.", "nhs-missed"),
      urgent: s("Seit mindestens 90 Tagen ist keine neue Periode eingetragen. Ab dieser Grenze rät dir die App: Lass das ärztlich abklären.", "nhs-missed"),
    },
  },

  afterPill: {
    title: "Vorhersagen ab der ersten Periode",
    body: s("Vorhersagen gibt es ab der ersten Periode. Nach dem Absetzen der Pille spielt sich der Zyklus normalerweise innerhalb weniger Monate wieder ein.", "fp-pille"),
  },

  fertileHidden: {
    title: "Kein fruchtbares Fenster",
    afterPill: s("Nach dem Absetzen der Pille kann es einige Monate dauern, bis sich der Zyklus eingespielt hat. Fruchtbare Tage schätzt die App erst wieder nach drei Zyklen.", "fp-pille"),
    short: s("Deine Zyklen sind im Schnitt kürzer als 24 Tage. Fruchtbare Tage lassen sich dann nicht seriös schätzen.", "figo-2023", "bull-2019"),
    long: s("Deine Zyklen sind im Schnitt länger als 38 Tage. Fruchtbare Tage lassen sich dann nicht seriös schätzen.", "figo-2023", "bull-2019"),
    irregular: s("Deine Zyklen schwanken stark. Fruchtbare Tage lassen sich dann nicht seriös schätzen.", "figo-2023", "fp-eisprung"),
    askFirst: note("Ein Zyklus war viel länger als deine anderen. Beantworte zuerst die Rückfrage dazu: Vielleicht fehlt nur ein Eintrag."),
    practice: s("Wenn das so bleibt, lohnt sich ein Termin in der gynäkologischen Praxis.", "nhs-missed", "figo-2023"),
  },

  forecast: {
    ovulation: s("Voraussichtlich um diesen Tag. Der echte Eisprung kann früher oder später liegen.", "fp-eisprung"),
    fertile: s("Voraussichtlich fruchtbare Tage. Sie sind geschätzt und können sich verschieben.", "wilcox-1995", "fp-eisprung"),
    buffer: s("Ein zusätzlicher Tag nach dem geschätzten Eisprung, weil er sich verschieben kann.", "fp-eisprung"),
    pillBreak: s("In den Tagen ohne Wirkstoff kommt es meist zu einer Blutung, oft schwächer und kürzer.", "fp-pille"),
    withdrawal: s("Abbruchblutung möglich", "fp-pille"),
  },

  pillLate: s(
    "„Später“ oder „vergessen“? Das Zeitfenster hängt vom Präparat ab: bei Kombipillen meist 12 Stunden, bei Minipillen je nach Wirkstoff 3, 12 oder 24 Stunden. Was dann gilt, steht in der Packungsbeilage; Apotheke oder Praxis helfen weiter. Nach ungeschütztem Sex ist schneller Rat wichtig.",
    "fp-pille",
    "fp-minipille",
  ),

  discharge: {
    trocken: s("Kaum spürbarer Schleim.", "fp-eisprung"),
    klebrig: s("Dicker und klebrig.", "nhs-discharge"),
    cremig: s("Weißlich und weich.", "nhs-discharge"),
    waessrig: s("Dünn und nass. Kurz vor dem Eisprung wird der Zervixschleim flüssiger.", "fp-eisprung", "nhs-discharge"),
    eiweiss: s("Klar und dehnbar, oft rund um den Eisprung. Allein ist das kein sicheres Zeichen.", "nhs-discharge", "fp-eisprung"),
    ungewoehnlich: s("Gut, dass du's notierst. Ändern sich Geruch, Farbe oder Konsistenz, frag in der Praxis nach.", "nhs-discharge"),
  },

  regularity: {
    regular: note("Pünktlicher als ich beim Abendessen."),
    "slightly-irregular": s("Etwas Bewegung drin, an der Grenze zu unregelmäßig.", "figo-2023"),
    irregular: s("Deine Zyklen schwanken deutlich. Bleibt das so, sprich es in der Praxis an.", "figo-2023", "nhs-missed"),
    unknown: note("Nach ein paar Zyklen kann ich dir mehr erzählen."),
    askFirst: note("Ein Zyklus war viel länger. Beantworte zuerst die Rückfrage auf „Heute“."),
  },

  typicalBand: s("Das Band zeigt 24 bis 38 Tage, den normalen Bereich nach FIGO.", "figo-2023"),
};

export type Medical = typeof DE;
