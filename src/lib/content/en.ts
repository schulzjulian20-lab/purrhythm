/**
 * All medical texts in English. Same structure as `de.ts` and the same source IDs per statement.
 * Each statement says what the German one says: not stronger, not weaker.
 */
import { APP_NAME } from "../brand";
import type { Medical } from "./de";
import { note, s } from "./statement";

export const EN: Medical = {
  disclaimer: note("A personal open-source project for keeping a diary. Not tested or approved as a medical device. Not suitable for contraception or family planning."),
  knowledgeIntro: note("These texts briefly summarise the sources listed below. They do not replace an examination or medical advice."),

  phases: {
    menstruation: {
      title: "Menstruation (period)",
      daysHint: [s("The cycle begins on the first day of bleeding. Bleeding can last 2 to 7 days, usually about 5.", "fp-zyklus", "nhs-periods")],
      hormones: [
        s("With the bleeding, part of the womb lining is shed.", "fp-zyklus"),
        s("Messenger substances called prostaglandins make the womb contract.", "gi-regelschmerzen"),
      ],
      body: [s("Many people feel cramps in the lower abdomen, sometimes also back pain, nausea or headaches.", "gi-regelschmerzen")],
      selfCare: [
        s("Heat patches or heat belts can relieve the pain. Some studies suggest this.", "gi-regelschmerzen", "jo-2018"),
        s("Many find a hot water bottle or a warm bath soothing.", "gi-regelschmerzen"),
        s("Going for a walk or gentle movement brings some people relief.", "gi-regelschmerzen"),
      ],
      nutritionAndMove: [s("There is no evidence that food supplements help with period pain.", "gi-regelschmerzen")],
    },
    follicular: {
      title: "Follicular phase",
      daysHint: [
        note("In the app: the time after your period until ovulation."),
        s("In medicine, the follicular phase starts on the first day of the period. How long it takes until ovulation varies.", "fp-eisprung", "bull-2019"),
      ],
      hormones: [s("In one of the ovaries the next egg matures, and the womb lining builds up again.", "fp-zyklus")],
      body: [s("Shortly before ovulation, cervical mucus becomes thinner and more fluid.", "fp-zyklus", "fp-eisprung")],
      selfCare: [s("If you note your discharge, you get to know your own pattern.", "fp-eisprung")],
      nutritionAndMove: [],
    },
    ovulation: {
      title: "Ovulation & fertile window",
      daysHint: [s("About 12 to 16 days before the next period.", "nhs-periods")],
      hormones: [s("A mature egg is released from the ovary. It can be fertilised for about 24 hours.", "fp-eisprung")],
      body: [s("After ovulation, your waking temperature rises by about 0.2 °C.", "fp-eisprung")],
      selfCare: [
        s("About 6 days are fertile: the 5 days before ovulation and the day of ovulation.", "wilcox-1995", "fp-eisprung"),
        s("A calendar can only estimate ovulation. An illness, lack of sleep, travel or stress can shift it by days.", "fp-eisprung"),
      ],
      nutritionAndMove: [],
    },
    luteal: {
      title: "Luteal phase",
      daysHint: [s("After ovulation until the next period, about 12 to 13 days on average.", "bull-2019")],
      hormones: [s("The body makes more progesterone, while oestrogen falls.", "gi-pms")],
      body: [s("Symptoms before your period can begin during this time.", "gi-pms")],
      selfCare: [note("The app shows the last 5 days of this separately as PMS days. That is how the app divides it, not a cycle phase of its own.")],
      nutritionAndMove: [],
    },
    pms: {
      title: "PMS days (before your period)",
      daysHint: [note("In the app: the last 5 days before the expected period.")],
      hormones: [s("The causes of PMS are not fully understood. Some people are probably especially sensitive to breakdown products of progesterone.", "gi-pms")],
      body: [s("Possible symptoms are breast tenderness, water retention, food cravings, exhaustion, irritability or low mood, a few days up to two weeks before your period.", "gi-pms")],
      selfCare: [
        s("Enough sleep and regular movement are often recommended.", "nhs-pms"),
        s("Some try less alcohol and coffee, or food that is low in salt. Whether this helps has been little studied.", "gi-pms"),
      ],
      nutritionAndMove: [s("There is little evidence for magnesium, vitamin B6 or calcium.", "nhs-pms", "gi-pms")],
    },
  },

  qa: [
    {
      id: "kraempfe",
      category: "beschwerden",
      categoryLabel: "Symptoms",
      question: "What helps with period cramps?",
      shortAnswer: s("Painkillers such as ibuprofen or naproxen work. Many people also use heat or movement. A pharmacist can tell you what is right for you.", "gi-regelschmerzen"),
      details: [
        s("Heat patches and heat belts can bring relief, in one study about as well as ibuprofen.", "akin-2001", "gi-regelschmerzen"),
        s("Only a few small studies have looked at heat.", "jo-2018"),
        s("Jogging, yoga or gentle exercises may help.", "gi-regelschmerzen"),
        s("If the pain is very bad or getting worse, have it checked by a doctor. The cause can be endometriosis, for example.", "gi-regelschmerzen", "gi-endometriose"),
      ],
      tags: ["cramps", "pain", "tummy", "hot water bottle", "endometriosis", "period"],
    },
    {
      id: "pms",
      category: "beschwerden",
      categoryLabel: "Symptoms",
      question: "Why am I so sensitive before my period (PMS)?",
      shortAnswer: s("It is not fully understood. Hormone fluctuations play a role, probably together with messenger substances such as serotonin.", "gi-pms"),
      details: [
        s("This is not “making a fuss”: for some people, it affects everyday life considerably.", "gi-pms"),
        s("A diary over at least 2 to 3 months helps to spot a pattern.", "gi-pms", "nhs-pms"),
        s("If the low moods weigh on you a lot, talk to a doctor. There are treatments for the severe form (PMDD) too.", "gi-pms"),
      ],
      tags: ["pms", "mood", "sad", "irritable", "pmdd", "hormones"],
    },
    {
      id: "kopfschmerz",
      category: "beschwerden",
      categoryLabel: "Symptoms",
      question: "Why do I get headaches around my period?",
      shortAnswer: s("Headaches can be linked to the cycle. With menstrual migraine, the attacks come around the start of the bleeding.", "ichd-menstrual"),
      details: [
        s("Typical for menstrual migraine: from two days before to the third day of bleeding, in at least 2 out of 3 cycles.", "ichd-menstrual"),
        s("When contraception containing oestrogen is paused, for example during the pill break, a withdrawal headache can occur.", "ichd-estrogen"),
        s("Log your headaches: menstrual migraine can be recognised by the pattern.", "ichd-menstrual"),
      ],
      tags: ["headache", "migraine", "oestrogen", "estrogen"],
    },
    {
      id: "ausfluss",
      category: "ausfluss",
      categoryLabel: "Discharge",
      question: "What do the different kinds of discharge mean?",
      shortAnswer: s("Discharge is normal and changes over the course of the cycle.", "nhs-discharge", "fp-eisprung"),
      details: [
        s("Around ovulation it is often clearer and wetter.", "nhs-discharge"),
        s("Get it checked: a change in smell, colour or texture, itching or soreness, pain when peeing or in the lower abdomen, bleeding between periods or after sex.", "nhs-discharge"),
        s("Whitish and crumbly with itching or burning can be thrush; thin, grey-white and smelling fishy can be bacterial vaginosis. Please don't just guess.", "gi-pilz", "gi-vaginose", "nhs-discharge"),
      ],
      tags: ["discharge", "cervical mucus", "creamy", "watery", "stretchy", "normal"],
    },
    {
      id: "verspaetung",
      category: "zyklus",
      categoryLabel: "Cycle",
      question: "My period is late. Is that normal?",
      shortAnswer: s("Delays are common, for example due to stress, too little sleep or illness.", "fp-test", "nhs-missed"),
      details: [
        s("If pregnancy is possible: a test is reliable from the day your period was due.", "fp-test"),
        s("If it is negative and your period still doesn't come, repeat it after a few days.", "fp-test"),
        s("For adults, 24 to 38 days counts as a normal cycle length (FIGO). The NHS gives 21 to 35 days.", "figo-2023", "nhs-periods"),
        s("According to FIGO, regular means: at most 7 to 9 days' difference between the shortest and longest cycle, depending on age.", "figo-2023"),
        s("If you miss three periods in a row or your periods become irregular, see a doctor.", "nhs-missed"),
      ],
      tags: ["late", "delayed", "irregular", "stress", "cycle length", "pregnancy test"],
    },
    {
      id: "verhuetung",
      category: "zyklus",
      categoryLabel: "Cycle",
      question: "Can I rely on the ovulation display for contraception?",
      shortAnswer: s("No. A calendar calculation can be completely wrong for the current cycle.", "fp-eisprung"),
      details: [
        s("Even with a regular cycle, ovulation can shift by a few days.", "fp-eisprung"),
        note(`${APP_NAME} is not meant for contraception or family planning.`),
      ],
      tags: ["ovulation", "fertile", "contraception", "safety"],
    },
    {
      id: "wann-aerztin",
      category: "aerztin",
      categoryLabel: "When to see a doctor?",
      question: "When should I see a doctor?",
      shortAnswer: s("When bleeding or pain severely limit your everyday life.", "nhs-heavy", "gi-regelschmerzen"),
      details: [
        s("Changing a pad or tampon every 1 to 2 hours, blood clots larger than about 2.5 cm, or bleeding for more than 7 days.", "nhs-heavy"),
        s("Bleeding between periods or after sex.", "nhs-heavy", "nhs-discharge"),
        s("Severe pain during your period.", "nhs-heavy", "gi-regelschmerzen"),
        s("Cycles that are consistently shorter than 24 or longer than 38 days.", "figo-2023", "nhs-missed"),
        s("You have missed three periods in a row.", "nhs-missed"),
        note("You'll find the report to show your doctor under History."),
      ],
      tags: ["doctor", "gynaecologist", "gynecologist", "heavy", "bleeding", "pain", "warning signs"],
    },
    {
      id: "pille-vergessen",
      category: "zyklus",
      categoryLabel: "Pill & cycle",
      question: "Missed a pill. What now?",
      shortAnswer: s("It depends on which pill you take and how many hours late you take it. Check the package leaflet and ask a pharmacist or doctor.", "fp-pille", "fp-minipille"),
      details: [
        s("Combined pills no longer work reliably if taken more than 12 hours late (exception nomegestrol: 24 hours). If your package leaflet gives a different limit, follow the leaflet.", "fp-pille"),
        s("Mini-pills can be taken at most 3 hours (levonorgestrel), 12 hours (desogestrel) or 24 hours (drospirenone) late, otherwise they no longer work reliably.", "fp-minipille"),
        s("After unprotected sex, getting advice quickly matters. The “morning-after pill” may be an option.", "fp-pille", "fp-minipille"),
        s("Vomiting or severe diarrhoea within 3 hours of taking it can stop the pill from working. Ask a pharmacist or doctor what to do then.", "fp-pille", "fp-minipille"),
      ],
      tags: ["pill", "missed", "contraception", "pack", "late", "protection"],
    },
    {
      id: "pille-kein-eisprung",
      category: "zyklus",
      categoryLabel: "Pill & cycle",
      question: `Why doesn't ${APP_NAME} show ovulation while I'm on the pill?`,
      shortAnswer: s("Combined pills suppress ovulation, and so do mini-pills with desogestrel or drospirenone. Mini-pills with levonorgestrel do not suppress it reliably.", "fp-pille", "fp-minipille"),
      details: [
        s("The bleeding on the hormone-free days is usually lighter and shorter than a natural period.", "fp-pille"),
        note(`While the pill is turned on in the app, ${APP_NAME} hides ovulation and the fertile window and shows your pill pack instead.`),
      ],
      tags: ["pill", "ovulation", "pack", "withdrawal bleeding", "break"],
    },
  ],

  late: {
    title: "Period not here yet?",
    test: {
      calm: s("If pregnancy is possible, a test is reliable now. If it is negative and your period still doesn't come, repeat it after a few days.", "fp-test"),
      clear: s("Your expected period is at least a week late. If pregnancy is possible, take a test now.", "fp-test"),
    },
    practice: {
      visit: s("If your period still doesn't come, it's worth making an appointment with a doctor or gynaecologist.", "nhs-missed"),
      urgent: s("No new period has been logged for at least 90 days. This is the limit at which the app advises you to have it checked by a doctor.", "nhs-missed"),
    },
  },

  afterPill: {
    title: "Forecasts start with your first period",
    body: s("Forecasts are available from your first period on. After stopping the pill, the cycle normally settles again within a few months.", "fp-pille"),
  },

  fertileHidden: {
    title: "No fertile window",
    afterPill: s("After stopping the pill, it can take a few months for the cycle to settle. The app only estimates fertile days again after three cycles.", "fp-pille"),
    short: s("Your cycles are shorter than 24 days on average. Fertile days then cannot be estimated reliably.", "figo-2023", "bull-2019"),
    long: s("Your cycles are longer than 38 days on average. Fertile days then cannot be estimated reliably.", "figo-2023", "bull-2019"),
    irregular: s("Your cycles vary a lot. Fertile days then cannot be estimated reliably.", "figo-2023", "fp-eisprung"),
    askFirst: note("One cycle was much longer than your other cycles. Answer the question about it first: maybe an entry is just missing."),
    practice: s("If it stays like this, it's worth making an appointment with a doctor or gynaecologist.", "nhs-missed", "figo-2023"),
  },

  forecast: {
    ovulation: s("Expected around this day. Actual ovulation can be earlier or later.", "fp-eisprung"),
    fertile: s("Expected fertile days. They are estimated and can shift.", "wilcox-1995", "fp-eisprung"),
    buffer: s("One extra day after the estimated ovulation, because it can shift.", "fp-eisprung"),
    pillBreak: s("On the hormone-free days there is usually bleeding, often lighter and shorter.", "fp-pille"),
    withdrawal: s("Withdrawal bleeding possible", "fp-pille"),
  },

  pillLate: s(
    "“Late” or “missed”? The time window depends on the product: usually 12 hours for combined pills; 3, 12 or 24 hours for mini-pills, depending on the active ingredient. What applies to you is in the package leaflet; a pharmacist or doctor can help. After unprotected sex, getting advice quickly is important.",
    "fp-pille",
    "fp-minipille",
  ),

  discharge: {
    trocken: s("Hardly any noticeable mucus.", "fp-eisprung"),
    klebrig: s("Thicker and sticky.", "nhs-discharge"),
    cremig: s("Whitish and soft.", "nhs-discharge"),
    waessrig: s("Thin and wet. Shortly before ovulation, cervical mucus becomes thinner and more fluid.", "fp-eisprung", "nhs-discharge"),
    eiweiss: s("Clear and stretchy, often around ovulation. On its own it is not a reliable sign.", "nhs-discharge", "fp-eisprung"),
    ungewoehnlich: s("Good that you're logging it. If smell, colour or texture change, ask a doctor.", "nhs-discharge"),
  },

  regularity: {
    regular: note("More punctual than me at dinner time."),
    "slightly-irregular": s("A bit of variation, borderline irregular.", "figo-2023"),
    irregular: s("Your cycles vary noticeably. If it stays like this, bring it up with a doctor.", "figo-2023", "nhs-missed"),
    unknown: note("After a few cycles I can tell you more."),
    askFirst: note("One cycle was much longer. Answer the question on “Today” first."),
  },

  typicalBand: s("The band shows 24 to 38 days, the normal range according to FIGO.", "figo-2023"),
};
