// Every Hebrew string the site shows, from docs/copy.md.
// Figures never appear here: a `{…}` place in copy.md is filled by a Num on the page.
import { defined } from "@finance-tool/schema";
import { countPhrase } from "./lib/count";
import type { EmptyBecause, FeeCap, FundDocument, SourceStanding } from "@finance-tool/schema";
import type { CautiousWay, ChangeKind, CountryTaxName, FlagForm, ForeignInvestmentFundStatement, FundStatement, HeldKind, InsideTaxParts, NotKnown, TaxIndexStatement } from "@finance-tool/engine";
import type { IndexError } from "./lib/index-draft";
import type { IndexProvider } from "./lib/index-provider";
import type { EntryError } from "./lib/custom-entries";
import type { FundSite, TaseSite, Where } from "./lib/fund-id";
import type { FundYearsCurrency, YearsCurrency } from "./lib/index-years";
import type { FeeKindId } from "./lib/fee-deal/core";
import type { NetReadingWhy } from "./lib/labels";
import type { DatedKind, DoubtKind, FlagKind, ReaderKind } from "./lib/reader-kind";

/**
 * F-04, D84: the tax index a Tel Aviv foreign fund's own annex states under its ruling, said as the fund's statement and not a rule: the
 * main currency's exchange rate (its Hebrew name) or the CPI. The catch sheet of a figure that rests on it and the fund's chip both say it
 * from the statement here.
 */
function taxIndexStated(st: TaxIndexStatement): string {
  return `${st.index === "fx" ? `מס רווחי הון מחושב לפי שער ה${currencyWord(st.currency)}` : "מס רווחי הון מחושב לפי מדד המחירים לצרכן"}: כך כתוב בנספח הישראלי לתשקיף של הקרן, לפי החלטת מיסוי שהקרן קיבלה מרשות המסים. זו הצהרה של הקרן, ואין נוסח רשמי של רשות המסים שמאשר אותה.`;
}
/**
 * TXS-14, D119: a fund's own document naming it a foreign-investment fund with its principal currency, said as the fund's statement, and the
 * site's reading of TXS OQ26 that runs it on that currency, as TXS-14's own text says it (`readingDoubt` says the same law). The catch sheet
 * of a figure that rests on it says it from the statement here.
 */
function foreignInvestmentFundStated(st: ForeignInvestmentFundStatement): string {
  const c = currencyWord(st.currency);
  return `מס רווחי הון מחושב לפי שער ה${c}: במסמך של הקרן כתוב שהיא קרן נאמנות להשקעות חוץ, ושהמטבע העיקרי שלה הוא ה${c}. בקרן כזו הרווח נמדד מול שער המטבע העיקרי שלה לפי תקנות מ־2003. אין נוסח רשמי שאומר אם הן עדיין בתוקף, והאתר קורא אותן כבתוקף.`;
}
/**
 * F-92 (b)'s fees `c` a fund's shortfall is measured beyond, after "מעבר": an Israeli fund's fixed and variable management fees and its
 * trustee's, a foreign fund's yearly expense ratio alone (its documents print one figure, TER).
 */
const beyondFees = (israeli: boolean): string => (israeli ? "לדמי הניהול ולשכר הנאמן" : "לדמי הניהול השנתיים (TER)");
/**
 * F-92 (b): which fees a fund's years are set against: those its reports print it charged each year (`charged`, an Israeli annual report),
 * today's listed fees where its documents print none (`listed`, a foreign fund's), or each where it has them (`mixed`).
 */
export type YearFees = "charged" | "listed" | "mixed";
const feesOfYears = (fees: YearFees, many: boolean): string =>
  fees === "charged" ? (many ? "שגבתה בכל שנה" : "שגבתה") : fees === "listed" ? "שהיא גובה היום" : "שגבתה בכל שנה שהדוח מראה, ובשנים האחרות לאלה שהיא גובה היום";
/** What the site does with a fund's stated tax index, after the statement on the fund's chip. */
const taxIndexRanked = "האתר מחשב לפיה את מס רווחי הון של הקרן הזו בלבד, ומדרג אותה.";
/** A currency's Hebrew name (`invest.currencies`), else its ISO code: what a label or a statement names it by. */
export function currencyWord(code: string): string {
  return invest.currencies[code] ?? code;
}

/**
 * The first two sentences of an inside tax's doubt: that the tax can be lower, since the run takes the end that leaves less; then both ends
 * a year, on the whole index or on its US shares alone (method F-107).
 */
const insideTaxRange = (low: string, high: string, parts: InsideTaxParts): string =>
  `${parts === "part" ? "המס על הדיבידנדים של המניות האמריקניות בתוך הקרן" : "המס על הדיבידנדים בתוך הקרן"} יכול להיות נמוך יותר, ויישאר לכם יותר. הוא ${low} עד ${high} בשנה, והחישוב לפי ${high}, הקצה שמשאיר לכם פחות.`;

/** What the tax inside a fund at two ends does to the reader's money in one short sentence (`DoubtPart.line`). */
const insideTaxLine = (parts: InsideTaxParts): string =>
  `${parts === "part" ? "המס על הדיבידנדים של המניות האמריקניות בתוך הקרן" : "המס על הדיבידנדים בתוך הקרן"} יכול להיות נמוך יותר, ויישאר לכם יותר.`;

/**
 * The index provider whose own rule a net version's deduction is, before the sentence that says it (D30: an institution's rule is said only
 * in a sentence that names it; labels.ts `netRuleProvider`); nothing where the rule is general.
 */
const netByProvider = (provider: string | null): string => (provider !== null && provider !== "" ? `לפי ${provider}, ` : "");

/**
 * What a net version deducts, in the net labels' words (method F-133, (e)): each publisher whose net deduction the site reads deducts from
 * each regular cash dividend the company country's full rate for a holder with no treaty, S&P Dow Jones Indices' by ETF-126, MSCI's by
 * ETF-49 and TXF-59; one text, whatever rule an index's net deduction is.
 */
const netDeducts = "גרסת הנטו של המדד מנכה מכל דיבידנד רגיל את מלוא המס שמדינת החברה גובה ממי שלא נהנה מאמנה.";

/** Why the site reads a swap fund with no years as paying its net index (labels.ts `NetReadingWhy`, F-133 (a)), in the reading's label. */
const netReadingBecause: Readonly<Record<NetReadingWhy, string>> = {
  "no-document": "על הקרן הזו אין באתר מסמך שאומר מול איזו גרסה של המדד היא נמדדת.",
  "not-said": "לא הזנתם מול איזו גרסה של המדד הקרן נמדדת.",
  "said-gross": "הזנתם שהקרן נמדדת מול גרסת הברוטו של המדד, אבל לא הגרסה הזו קובעת מה העסקה משלמת.",
};

/**
 * The doubt of a figure that rests on the cautious reading of a fund's tax index the site does not know (`numbers.readingDoubt`): an Israeli
 * fund whose documents do not say whether it is a foreign-investment fund, or that the person typed (TXS-14, TXS OQ26, method G-40), and a
 * TASE foreign fund the person typed, whose annex the site did not read (TXF-04, TXF OQ10, method G-35). The run took the reading that
 * leaves less (method §13), so the tax can only be lower.
 */
const taxIndexUnknownDoubt = {
  kind: "reading",
  line: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר.",
  text: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר. לא ידוע אם הרווח בקרן הזו נמדד מול שער המטבע שלה או מול מדד המחירים לצרכן, ולכן המס חושב בשתי הדרכים, והמספר כאן לפי הדרך שמשאירה לכם פחות.",
} as const satisfies { readonly kind: DoubtKind; readonly line: string; readonly text: string };

/**
 * The doubt of a figure that rests on the cautious reading of the tax index of a fund bought on a line in another currency than its index's
 * (`numbers.readingDoubt` "TXF-03"; TXF-03, TXF OQ34, method F-65): which currency the law takes its units to be denominated in is open, so
 * the run took the reading that leaves less (method §13) and the tax can only be lower. `law`, a collected fund, where the law alone is
 * open; `documents`, a fund the person typed, whose class's currency the site does not know either. The readings split only where the two
 * currencies' paths differ: on the pages, at the dollar's bounds (method F-94). By the reading taken (`DenominationCautiousLabel.taken`):
 * `line`, the currency the fund is bought in held still while the index's moves, which the words say; `index`, the index's currency's, where
 * that leaves less (a loss at a falling dollar, TXF-03), and the words say no currency held. A hedged class would split only at an A-03 of
 * its own currency, which no page runs.
 */
const denominationDoubt = {
  law: {
    line: { kind: "reading", line: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר.", text: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר. המספר כאן מניח ששער המטבע שבו הקרן נקנית לא זז מול השקל, בזמן ששער המטבע של המדד זז. אין נוסח רשמי שאומר אם הרווח ביחידה שנקנית במטבע אחר מזה שהמדד מחושב בו נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע של המדד. לכן המס חושב בשתי הדרכים, והמספר כאן הוא לפי הדרך שמשאירה לכם פחות." },
    index: { kind: "reading", line: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר.", text: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר. אין נוסח רשמי שאומר אם הרווח ביחידה שנקנית במטבע אחר מזה שהמדד מחושב בו נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע של המדד. המספר כאן לפי שער המטבע של המדד. לכן המס חושב בשתי הדרכים, והמספר כאן הוא לפי הדרך שמשאירה לכם פחות." },
  },
  documents: {
    line: { kind: "reading", line: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר.", text: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר. המספר כאן מניח ששער המטבע שבו הקרן נקנית לא זז מול השקל, בזמן ששער המטבע של המדד זז. אין נוסח רשמי שאומר אם הרווח ביחידה שנקנית במטבע אחר מזה שהמדד מחושב בו נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע של המדד. את הקרן הזו הזנתם, כך שגם לא ידוע באיזה מטבע סוג היחידות שלה. לכן המס חושב בשתי הדרכים, והמספר כאן הוא לפי הדרך שמשאירה לכם פחות." },
    index: { kind: "reading", line: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר.", text: "מס רווחי ההון בפועל יכול להיות נמוך יותר, ויישאר לכם יותר. אין נוסח רשמי שאומר אם הרווח ביחידה שנקנית במטבע אחר מזה שהמדד מחושב בו נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע של המדד. את הקרן הזו הזנתם, כך שגם לא ידוע באיזה מטבע סוג היחידות שלה. המספר כאן לפי שער המטבע של המדד. לכן המס חושב בשתי הדרכים, והמספר כאן הוא לפי הדרך שמשאירה לכם פחות." },
  },
} as const satisfies Readonly<Record<"law" | "documents", Readonly<Record<"line" | "index", { readonly kind: DoubtKind; readonly line: string; readonly text: string }>>>>;

/** A name's gender and number, which the words after it agree with: masculine, feminine, and each plural. */
export type NameForm = "m" | "f" | "mp" | "fp";

export const site = {
  name: "מקור",
  tagline: "להבין חיסכון והשקעה בישראל, עם מקור לכל מספר.",
  search: "חיפוש",
  searchPlaceholder: "הדביקו שם של מוצר, מסלול או מונח",
  menu: "תפריט",
  close: "סגירה",
  /** The sign at a sheet's bottom edge while more of it lies below (a still shot's fade alone read as content cut off). */
  moreBelow: "יש עוד למטה",
  back: "חזרה",
  currentPage: "העמוד הנוכחי",
  menuItems: [
    { href: "/guide", label: "מדריך", current: "guide" },
    { href: "/companies", label: "חברות ומסלולים", current: "decoder" },
    { href: "/rules", label: "חוקים וכללים", current: "rules" },
    { href: "/parameters", label: "פרמטרים", current: "parameters" },
    { href: "/indices", label: "השקעה במדד" }, // D28, 2026-10-25
    { href: "/deal", label: "עמלות" }, // the fee page (D112); founder, 2026-11-13: "it should have a link from the header". Its breadcrumb is this word
  ] as const,
  notCovered: { href: "/not-covered", label: "מה האתר עוד לא מכסה" },
  // the menu's second group, the home crumb, the footer lines, back to top
  menuBehind: "מאחורי הקלעים",
  homeCrumb: "ראשי",
  footerNote: "אתר אישי, לא מסחרי, בלי קישורי שיווק. הכול נשמר במכשיר שלכם",
  /** The newest date any figure on the site was checked: not the date of the prices on a page, which say their own. */
  footerAsOf: "הנתון האחרון באתר נבדק ב־",
  toTop: "חזרה למעלה",
  footer: [
    { href: "/parameters", label: "פרמטרים" },
    { href: "/not-covered", label: "מה האתר עוד לא מכסה" },
  ],
} as const;

export const numbers = {
  legend: {
    sourced: "ממקור",
    entered: "הזנתם",
  },
  /** the tag on a figure or rate that rests on the site's own reading of official texts (the engine's "reading" label, a rate whose reach no official text states); not a secondary source, which is a press article or a forum post. */
  reading: "קריאה של האתר",
  // a figure whose rate or fee takes effect after today; the date follows the maqaf
  startsOn: "נכנס לתוקף ב־",
  details: "פרטים",
  unknown: "לא ידוע",
  /** The unit of the regulator's amounts (data-schema 2, `nis_millions`): `25,706.14 מיליון ₪`. */
  nisMillions: "מיליון ₪",
  /** After a figure in percentage points (data-schema 2, `percentage_points`): `3.3 נקודות אחוז`. */
  percentagePoints: "נקודות אחוז",
  /**
   * The word of a shekel figure's short form, always with two decimals (`2.30 מיליארד ₪`, lib/format.ts `nisBillions`): a figure of a
   * billion or more on a phone, of a thousand billion or more on a computer, from a hundred million in a row that writes one of its
   * figures short, and the track pages' managed money from a thousand million.
   */
  billion: "מיליארד",
  /** A chart tick's short form (lib/format.ts `compactNis`): `200 אלף ₪`, `1.5 מיליון ₪`, and from a billion `billion`'s word (`93.5 מיליארד ₪`). */
  compact: { thousand: "אלף", million: "מיליון" },
  /** A count of years and of months in words (lib/format.ts `fmt.years`, `fmt.months`): "שנה", "שנתיים", "5 שנים". */
  yearWords: { one: "שנה", two: "שנתיים", many: "שנים" },
  monthWords: { one: "חודש", two: "חודשיים", many: "חודשים" },
  agorotPerDollar: "אגורות לכל דולר", // as Psagot's price list prints it, part 5: "1.5 אגורות עבור כל דולר"
  /** A sum in agorot, the figure of a conversion's price per dollar on the fee page, whose words say "לכל דולר" after it. */
  agorot: "אגורות",
  inTradeCurrency: "במטבע העסקה", // a bound printed in whatever currency the trade is in (data-schema §3.6a item 1)
  parameter: "פרמטר של האתר",
  staleSince: "לא עודכן מאז",
  weak: { secondary: "משני", institution: "לפי החברה" },
  /** A figure the record itself doubts (SiteValue.doubt): the word in its label and the title over the doubt in its sheet. */
  doubt: "יש ספק",
  /**
   * The doubt of a figure that rests on the site's cautious reading of an open case (lib/value.ts `readingDoubtOf`), by the case's rule: the
   * site does not know the fund well enough to apply its own reading, its readings split, and the run took the one that leaves less (method
   * §13, product D119). Its sheet opens the rule beside it. A text for each thing the site may not know of the fund (the engine's
   * `NotKnown`): `status`, its documents do not say whether it is a foreign-investment fund; `documents`, the person typed the fund and the
   * site read none of them. Each with its kind for the reader (lib/reader-kind.ts `DoubtKind`), whose chip heads it in the catch's sheet.
   * Both tax-index cases say one thing to the reader, the tax index not known (`taxIndexUnknownDoubt`).
   */
  readingDoubt: {
    "TXF-04": { documents: taxIndexUnknownDoubt },
    "TXS-14": { status: taxIndexUnknownDoubt, documents: taxIndexUnknownDoubt },
  } as Readonly<Record<string, Partial<Readonly<Record<NotKnown, { readonly kind: DoubtKind; readonly line: string; readonly text: string }>>>>>,
  /** The doubt of TXF OQ34's cautious reading, by why the site holds no reading of its own (the engine's `DenominationCautiousLabel`). */
  denominationDoubt,
  /**
   * The doubt of a figure that rests on a fund's inside tax at two ends (method F-107, "One reading, or two ends", lib/value.ts
   * `readingDoubtOf`): both ends as percents of the fund a year, what of the index they are on (the engine's `InsideTaxParts`: the whole
   * index or its US shares alone), and why there are two, by the engine's `CautiousWay`, each with its kind for the reader
   * (lib/reader-kind.ts `DoubtKind`): what a fund's holdings bear where they do not say it is not known.
   */
  insideTaxDoubt: {
    futures: { kind: "not-known", line: insideTaxLine, text: (low: string, high: string, parts: InsideTaxParts) => `${insideTaxRange(low, high, parts)} הקרן עוקבת אחרי המדד בחוזים עתידיים, והאתר לא מצא בכללים שקרא כמה מס על הדיבידנדים יש במחיר של חוזה עתידי.` },
    mixed: { kind: "not-known", line: insideTaxLine, text: (low: string, high: string, parts: InsideTaxParts) => `${insideTaxRange(low, high, parts)} הקרן עוקבת אחרי המדד בשילוב של דרכים, והמס על הדיבידנדים שונה בין הדרכים. לא ידוע כמה מהקרן בכל דרך.` },
    "way-not-recorded": { kind: "not-known", line: insideTaxLine, text: (low: string, high: string, parts: InsideTaxParts) => `${insideTaxRange(low, high, parts)} במסמכים של הקרן שהאתר קרא לא כתוב אם היא מחזיקה את המניות או עוקבת אחרי המדד בעסקת החלף או בחוזים עתידיים, והמס שונה בין הדרכים.` },
    "swap-deduction-unknown": { kind: "not-known", line: insideTaxLine, text: (low: string, high: string, parts: InsideTaxParts) => `${insideTaxRange(low, high, parts)} הקרן עוקבת אחרי המדד בעסקת החלף, ומה שהעסקה מנכה מהדיבידנדים נקבע בתנאים שלה. האתר לא יודע כמה מנכה גרסת הנטו של מדד שהוספתם, ולכן הקצה הגבוה הוא השיעור הגבוה ביותר שהמדינות של החברות במדד מנכות מדיבידנד.` },
    "country-no-row": { kind: "not-known", line: insideTaxLine, text: (low: string, high: string, parts: InsideTaxParts) => `${insideTaxRange(low, high, parts)} זה תלוי במדינה שבה הקרן רשומה, ולאתר אין שיעורים למדינה שבחרתם. הקצוות הם השיעור הנמוך והגבוה של קרן שרשומה באירלנד או בלוקסמבורג, ובקרן שמחלקת גם בארה״ב, כשהבקשה של הקרן לשיעור מופחת מתקבלת.` },
  } satisfies Readonly<Record<CautiousWay, { readonly kind: DoubtKind; readonly line: (parts: InsideTaxParts) => string; readonly text: (low: string, high: string, parts: InsideTaxParts) => string }>>,
  /**
   * The doubt of a figure that rests on a fund's gap whose index's version is not said (method F-92 (d), the engine's
   * `GapVersionCautiousLabel`): a record's years whose documents do not state it, or a typed fund's gap whose version the person did not
   * say; read at the net version, which charges at least what the gross one would.
   */
  gapVersionDoubt: {
    years: { kind: "not-known", line: "העלות של הקרן יכולה להיות נמוכה יותר, ויישאר לכם יותר.", text: "העלות של הקרן יכולה להיות נמוכה יותר, ויישאר לכם יותר. המסמכים של הקרן לא אומרים מול איזו גרסה של המדד היא נמדדת, ולכן החישוב קורא את הפער שלה בשנים שהדוחות שלה מראים מול גרסת הנטו, שמשאירה לכם פחות. אם הוא נמדד מול גרסת הברוטו, המס שהקרן שילמה כבר בתוכו, והעלות נמוכה יותר." },
    entered: { kind: "not-known", line: "העלות של הקרן יכולה להיות נמוכה יותר, ויישאר לכם יותר.", text: "העלות של הקרן יכולה להיות נמוכה יותר, ויישאר לכם יותר. לא בחרתם מול איזו גרסה של המדד נמדד הפרש העקיבה שהזנתם, ולכן החישוב קורא אותו מול גרסת הנטו, שמשאירה לכם פחות. אם הוא נמדד מול גרסת הברוטו, המס שהקרן שילמה כבר בתוכו, והעלות נמוכה יותר. אפשר לבחור את הגרסה בעריכת הקרן." },
  } satisfies Readonly<Record<"years" | "entered", { readonly kind: DoubtKind; readonly line: string; readonly text: string }>>,
  yes: "כן",
  no: "לא",
  /** values the rule records write as English words, shown in Hebrew */
  // and the deposit records' linkage and tax bucket, and a parameter's wrapper: a sheet with no word of its own
  enums: { unlinked: "לא צמוד", cpi: "צמוד למדד", none: "אין", free: "חינם", unlinked_15: "ריבית לא צמודה", linked_25: "ריבית צמודה", makam: "מק״מ" } as Readonly<Record<string, string>>,
  monthsHe: { January: "בינואר", February: "בפברואר", March: "במרץ", April: "באפריל", May: "במאי", June: "ביוני", July: "ביולי", August: "באוגוסט", September: "בספטמבר", October: "באוקטובר", November: "בנובמבר", December: "בדצמבר" } as Readonly<Record<string, string>>,
} as const;

export const strength = {
  primary: { label: "מקור ראשי", line: "הנתון נלקח מנוסח החוק, מהתקנות או מהגוף שמפרסם אותו." },
  research: { label: "מחקר", line: "הנתון נלקח ממחקר שפורסם, על מה שקרה בעבר. זה לא חוק, וזו לא תחזית." },
  institution: { label: "לפי החברה", line: "הנתון נלקח ממסמך של החברה, לא מהחוק או מהרשות." },
  secondary: { label: "מקור משני", line: "הנתון נלקח מכתבה או מאתר מידע, לא מהמקור עצמו." },
  open: { label: "שאלה פתוחה", line: "עוד לא נמצא מקור שעונה על זה, ולכן האתר לא מחשב את זה." },
  entered: { label: "הזנתם", line: "הזנתם את הערך הזה." },
} as const;

/**
 * One word for each state of a figure that has no number, the same in every cell, row and sheet head: a figure not collected yet, one its
 * source did not report, and one there is none of (a rule says so, or the product has none). Each says what is missing, never a value
 * beside it (wording.md, missing data).
 */
export const emptyWords = {
  notCollected: "עוד לא נאסף",
  notReported: "עוד לא דווח",
  none: "אין",
} as const;

export const buttons = {
  resetOne: "חזרה לערך ההתחלתי",
  // the reset at the far end of a field's label line, before the start value as the field shows it: "חזרה ל־10", "חזרה ל־12,000 ₪"
  resetTo: "חזרה ל־",
  // a slider's reset (kit RangeField): the word alone, the start value shown once in the field's box
  resetWord: "איפוס",
  resetAll: "חזרה לערכי ההתחלה",
  resetEntered: "לאפס את הערכים שהזנתם",
  // the ± beside a number that may be below zero (kit NumberField `signed`): a phone's number pad has no minus
  flipSign: "החלפת הסימן",
  showTable: "הצגה כטבלה",
  hideTable: "הסתרת הטבלה",
  openSource: "פתיחת המקור",
  copy: "העתקה",
  copied: "הועתק",
} as const;

export const home = {
  searchLabel: "מה ראיתם באפליקציה, בפרסומת או בדוח?",
  /** Three groups by what the reader came to do. Each comparison row's title is its page's own title; its line says what the page answers. */
  understand: {
    head: "להבין",
    // the kinds themselves (P-10), each opening its guide page, and a link to the whole list
    title: "סוג של חיסכון",
    line: "מה זה, כמה זה עולה ואיך זה ממוסה",
    href: "/guide",
    all: "לכל סוגי החיסכון במדריך",
  },
  compare: {
    head: "להשוות",
    // "הריבית הקבועה הגבוהה לשנה על 10,000 ₪: 3.25% בבנק ירושלים": the deposits page's own heading figure at its start
    deposits: { lead: "הריבית הקבועה הגבוהה לשנה על ", colon: ": ", atBank: " בבנק ", plain: "הריבית של כל בנק, לכל תקופה ולכל סכום" },
    tracks: "כמה כל מסלול גובה, במה הוא מושקע ומה הוא השיג בעבר",
    indices: "באיזה חשבון ובאיזו קרן הכי זול להחזיק מדד לאורך זמן",
    companies: "כל המוצרים והמסלולים של חברה, עם הסבר לכל אחד",
  },
  check: {
    head: "לבדוק מה אמרו לכם",
    lead: "מה כתוב על זה בחוק ובתנאים של החברות, ואיפה. למשל:",
    /** An example claim as its row shows it, in quotation marks. */
    quoted: (claim: string) => `״${claim}״`,
    all: "לכל החוקים והכללים",
  },
} as const;

export const search = {
  label: "חיפוש",
  hint: "אפשר להדביק את השם בדיוק כמו שהוא מופיע באפליקציה, בפרסומת או בדוח.",
  tooShort: "הקלידו לפחות שתי אותיות.",
  groups: { product: "מוצרים", track: "מסלולים וקופות", term: "מונחים", guide: "עמודי מדריך", bank: "בנקים ומוצרי בנק", company: "חברות מנהלות", notcovered: "עוד לא באתר" },
  // the row lines for numbers, and "also called"
  fundWord: "קופה",
  securityWord: "מספר נייר",
  notCoveredLine: "מוצר שהאתר עוד לא מכסה",
  also: "נקרא גם:",
  termLine: "מונח · מוסבר בעמוד",
  // a guide's row: its page by its own name, or by another name it is also known by; the part of a guide that answers a question
  guideLine: "עמוד המדריך",
  guideAbout: "עמוד המדריך על",
  sectionLine: "חלק מעמוד המדריך",
  tracksLine: "השוואה של המסלולים בכל החברות",
  /** The guide group's heading when a comparison page stands beside the guide. */
  guideAndCompare: "מדריך והשוואה",
  more: "הצגת כל התוצאות בקבוצה",
  clear: "ניקוי",
  /** In place of any answer when the index of names did not load (components/search.tsx, `SearchFailed`), and its retry. */
  failed: "החיפוש לא נטען.",
  /** Above the answer when the second file, the texts of the rules and the terms, did not load: the names are still searched. */
  textsFailed: "החיפוש בתוך הטקסטים של הכללים והמונחים לא נטען.",
  retry: "לנסות שוב",
  empty: {
    title: "עוד לא באתר",
    bodyBefore: "את השם ״",
    bodyAfter: "״ עוד אין באתר.",
    underButton: "העתיקו את השם ושלחו אותו למי ששלח לכם את האתר, כדי שיתווסף. ההעתקה גם שומרת אותו במכשיר שלכם.", // saved only on the copy click
    notProduct: "זה לא שם של מוצר? ראו מה האתר עוד לא מכסה",
    copyFailed: "ההעתקה לא הצליחה. סמנו את השם והעתיקו אותו ידנית.",
    links: { companies: "לרשימת החברות", shorter: "לחפש רק חלק מהשם" },
  },
} as const;

export const guideIndex = {
  title: "מדריך",
  lede: "הסבר פשוט לכל סוג של חיסכון והשקעה שהאתר מכסה.",
  /** The list's groups (D123), by what the reader wants to do; their order and entries are in lib/guide-list.ts. */
  groups: {
    soon: "כסף שצריך בקרוב",
    salary: "חיסכון מהמשכורת",
    own: "חיסכון שפותחים לבד",
    market: "להשקיע בשוק ההון",
    ideas: "מושגים שכדאי להבין קודם",
    indices: "מדדים מוכרים",
  },
  /** Each entry's name and its one line. A line says only what the rule base and the glossary hold. */
  entries: {
    "current-account": { name: "חשבון עובר ושב", line: "מה קורה לכסף שנשאר בחשבון הבנק" },
    deposit: { name: "פיקדון ותוכנית חיסכון", line: "כסף שמפקידים בבנק לתקופה, ומקבלים עליו ריבית" },
    "money-market-fund": { name: "קרן כספית", line: "קרן שמשקיעה בנכסים קצרים עם סיכון נמוך, כמו מק״מ ופיקדונות" },
    makam: { name: "מק״מ", line: "הלוואה קצרה למדינה, עד שנה" },
    "keren-hishtalmut": { name: "קרן השתלמות", line: "חיסכון מהמשכורת שאחרי 6 שנים אפשר למשוך בלי מס הכנסה" },
    pension: { name: "קרן פנסיה", line: "חיסכון לקצבה חודשית בפרישה, עם ביטוח למקרה מוות או נכות" },
    "provident-for-annuity": { name: "קופת גמל לקצבה", line: "חיסכון לפרישה, בלי הביטוח שבקרן פנסיה" },
    "kupat-gemel-lehashkaa": { name: "קופת גמל להשקעה", line: "חיסכון שמפקידים אליו בעצמכם, ואפשר למשוך ממנו מתי שרוצים" },
    "child-savings": { name: "חיסכון לכל ילד", line: "הכסף שהביטוח הלאומי מפקיד כל חודש לילד שמקבלים עליו קצבת ילדים" },
    "brokerage-account": { name: "חשבון ניירות ערך", line: "החשבון שבו קונים ומוכרים מניות, איגרות חוב וקרנות" },
    funds: { name: "קרנות נאמנות וקרנות סל", line: "דרך להחזיק סל שלם של ניירות ערך בקנייה אחת" },
    "bond-fund": { name: "קרן אג״ח", line: "קרן שמחזיקה הרבה איגרות חוב: כזו שלא נגמרת, וכזו שנגמרת בתאריך קבוע" },
    share: { name: "מניה", line: "חלק בבעלות על חברה, ולמה המחיר שלה זז" },
    bond: { name: "איגרת חוב", line: "הלוואה למדינה או לחברה שאפשר למכור, ולמה המחיר שלה זז עם הריבית" },
    index: { name: "מדד", line: "רשימה של מניות או של איגרות חוב, ומספר שמראה בכמה השתנה השווי שלהן" },
    "investment-track": { name: "מסלול השקעה", line: "הכללים שקובעים במה מושקע הכסף שלכם בקרן פנסיה, בקופת גמל, בקרן השתלמות או בפוליסת חיסכון" },
  },
  last: { title: "מה האתר עוד לא מכסה", line: "מוצרים שהאתר מכיר אבל עוד לא מסביר עד הסוף" },
} as const;

// A guide of its own, no product id; the prose is in content/guide/limited-bond-fund.tsx
export const limitedBondFund = {
  title: "קרן אג״ח שתקופת קיומה מוגבלת",
  lede: "קרן נאמנות שמחזיקה איגרות חוב שנגמרות בערך באותה שנה, ומתפרקת במועד שנקבע מראש. יש שקוראים לה קרן בולט, ויש שקוראים לה קרן אג״ח לפדיון.",
  searchNames: ["קרן אג״ח שתקופת קיומה מוגבלת", "קרן בולט", "קרנות בולט", "אג״ח בולט", "אג״ח לפדיון"],
  sections: [
    { id: "what", title: "מה זה" },
    { id: "compare", title: "לעומת איגרת חוב וקרן אג״ח רגילה" },
    { id: "who", title: "מי מציע, ובכמה" },
    { id: "end", title: "מה קורה בסוף" },
    { id: "tax", title: "מס" },
    { id: "risks", title: "סיכונים" },
  ],
};

// A guide of its own on funds of every kind (D55), no product id; the prose is in content/guide/mutual-funds.tsx
export const mutualFunds = {
  title: "קרנות נאמנות",
  lede: "קרן סל, קרן מחקה פתוחה וקרן כספית הן כולן קרנות נאמנות לפי אותו חוק: מנהל קרן משקיע את הכסף, ונאמן מחזיק את הנכסים בשביל בעלי היחידות.",
  searchNames: ["קרנות נאמנות", "קרן נאמנות", "קרן סל", "קרנות סל", "קרן מחקה", "קרנות מחקות", "קרן מחקה פתוחה", "קרן פתוחה", "קרן סגורה", "ETF"],
  sections: [
    { id: "what", title: "מה זה" },
    { id: "kinds", title: "סוגי הקרנות" },
    { id: "trade", title: "קנייה ומכירה" },
    { id: "cost", title: "כמה זה עולה" },
    { id: "safety", title: "מי מחזיק את הכסף" },
    { id: "tax", title: "מיסוי" },
  ],
};

export const guide = {
  indexTitle: "בעמוד הזה",
  // D6: makam, a government bond and a money-market fund are bought inside an account, not a container of their own
  // {held}: the words that state the rules the record cites for where the security is held (D116); {accounts}: every wrapper its record's
  // `held_in` names, since those rules are about all of them
  heldIn: {
    one: "{held} {accounts}. מי יכול לפתוח את החשבון, מי מפקח עליו ואיך שומרים בו את הנכסים: בעמוד שלו.",
    many: "{held} {accounts}. מי יכול לפתוח כל אחד מהם, מי מפקח עליו ואיך שומרים בו את הנכסים: בעמוד שלו.",
  },
  heldInWords: "קונים ומחזיקים בתוך",
  /** Before the last of the wrappers a security is held in ("חשבון ניירות ערך, X או Y"). */
  heldInOr: "או",
  sections: [
    { id: "what", title: "מה זה" },
    { id: "use", title: "למה משתמשים בזה" }, // directly under "מה זה"
    { id: "different", title: "מה מייחד" }, // D29: shown only on a page with a visual; guide.tsx filters it
    { id: "worth", title: "שווה לדעת" }, // knowledge layer 2026-10-24 (W6): shown only on wrappers with a P-09 block; guide.tsx filters it
    { id: "who", title: "מי מציע ומי מפקח" },
    { id: "inout", title: "כסף נכנס ויוצא" },
    { id: "cost", title: "כמה זה עולה" },
    { id: "tax", title: "מיסוי" },
    { id: "risk", title: "סיכונים ומה לא מוגן" },
  ] as const,
  /** A section whose usual title does not fit this guide. */
  sectionTitles: {
    "current-account": { use: "כמה כסף להחזיק בעו״ש" },
  } as Readonly<Record<string, Readonly<Record<string, string>>>>,
  exposuresRow: "במה אפשר להשקיע:",
  // D6: on a wrapper's page, the securities bought inside it that have a page of their own (makam, bonds, money-market funds)
  securitiesRow: "מה קונים בתוכו, ולכל אחד עמוד משלו:",
  companiesShow: "הצגת החברות",
  companiesHide: "הסתרת החברות",
  graphTitle: "מה קורה לכסף לאורך הזמן",
  // the sentence names only what the run has: fees and tax, tax alone, fees alone, or neither (a current account at 0%)
  // a run on a tariff (a securities account, makam, a bond) charges commissions and custody beside a fund's own fee: "דמי ניהול" alone is a
  // managing company's or a fund manager's percentage (glossary), so its words name both
  headline: {
    before: "נשאר לכם אחרי",
    afterBoth: "אחרי דמי ניהול ומס",
    afterTax: "אחרי מס",
    afterFees: "אחרי דמי ניהול",
    afterBothTariff: "אחרי עמלות, דמי ניהול ומס",
    afterFeesTariff: "אחרי עמלות ודמי ניהול",
    real: "בהתחשב באינפלציה",
  },
  // the headline says it is an example and names its inputs; each gap is filled by a Num
  // a cash-like page runs on a rate, not a return; a lump-sum page (lumpSumIds) names one amount, with no monthly deposit
  // where a deposit ceiling kept part of the amounts out of the run (F-05), the sentence names them as what the counted part came from,
  // so it never says that money the run did not count leaves the result
  headlineExample: { lead: "דוגמה:", counted: "מה שנכנס מתוך", plus: "ועוד", perMonth: "בחודש, בתשואה של", perMonthCash: "בחודש, בריבית של", lump: "בתשואה של", lumpCash: "בריבית של", perYear: "בשנה, משאירים לכם אחרי", perYearCounted: "בשנה, משאיר לכם אחרי" },
  // the fees band is what was charged, a total to date, not a rate
  legend: { net: "נשאר לכם", tax: "מס", fees: "דמי ניהול שנגבו", feesTariff: "עמלות ודמי ניהול שנגבו", contributions: "ההפקדות שלכם" },
  chips: { amount_now: "סכום היום", monthly_deposit: "הפקדה חודשית", horizon_years: "תקופה", "A-01": "תשואה בשנה", cash_rate: "ריבית בשנה", "A-02": "אינפלציה בשנה", all: "כל ההנחות" },
  readout: { today: "היום", year: "שנה" },
  table: { year: "שנה", contributions: "ההפקדות שלכם", fees: "דמי ניהול שנגבו", feesTariff: "עמלות ודמי ניהול שנגבו", tax: "מס", net: "נשאר לכם" },
  graphAria: { before: "גרף: הכסף לאורך", after: "הנתונים המלאים בטבלה." },
  rulesLine: "חוקים וכללים:",
  markers: { free: "אפשר למשוך מכאן", age: "גיל" },
  enteredReturnCaption: "הקו המקווקו מבוסס על תשואה שהזנתם, לא על הערכה של האתר.",
  enteredRateCaption: "הקו המקווקו מבוסס על ריבית שהזנתם, לא על זו שפורסמה או על הנחה של האתר.",
  blockedBand: "לא מחושב: שאלה פתוחה",
  /** Before the rule a run stopped on where no reading of its case exists (a method gap); the gap's line in `flags` follows. */
  blockedGapBand: "לא מחושב:",
  figureNotUpdated: { before: "הנתון לא עודכן:", middle: "היה בתוקף עד", after: "עד שהוא יעודכן, האתר לא מחשב את הגרף.", link: "לפרטים" },
  appliesToYou: "לפי מה שהזנתם",
  employeesOnly: "לשכירים בלבד",
  selfEmployedOnly: "לעצמאים בלבד",
  whoLine: "לכל חברה יש עמוד עם כל המסלולים שלה.",
  allCompanies: "לכל החברות",
  // the cap column's head says whose cap it is: the fee regulations' on a provident guide, the law's elsewhere
  feeTable: { type: "סוג", base: "על מה נגבה", cap: { regs: "התקרה שבתקנות", law: "תקרה בחוק" } },
  /** What the cap column's head says, for a phone, where the fees stand as rows with no heads: the first sentence under the table. */
  feeCapsPhone: { regs: "אלה התקרות שבתקנות.", law: "כאן מופיעים סוגי העלויות, ותקרה כשיש תקרה בחוק." },
  /** Under the table: where the prices actually charged are. */
  feeNote: "כמה העמיתים שילמו בממוצע, בכל חברה ובכל מסלול, מופיע בעמוד של החברה.",
  feeNoteOther: "הסכומים בפועל נקבעים אצל הגורם המציע.",
  /** Under a fee's cap on a provident guide with several managers' lists collected (F-105): the range over every collected manager. */
  // F-105: the rates the documents print, not a price for the whole period (a rate under the cap is a discount, A-19); no sentence ends on a number, whose full stop RTL draws before it
  // a count opening a sentence read as a decimal after the full stop (".9"), "print only the cap" read as "charge it" or "hide
  // the price", and a range from the lowest to the cap read as "most companies are in between", so the count at the cap comes first
  // the range said once, under the table, for both fees; under each cap only how many write the cap alone
  // ("the exact same paragraph appears twice"). D83: the discount, its period and when it can end earlier (PF-14)
  listRange: {
    before: "אצל",
    of: "מתוך",
    managers: "החברות המנהלות שנאספו, במסמכים כתובה רק התקרה שבתקנות.",
    note: {
      // the count under each fee read as repeated; when both fees have the same count it is said here once
      atCapBoth: { before: "אצל", of: "מתוך", after: "החברות המנהלות שנאספו, במסמכים כתובה רק התקרה, גם מחיסכון וגם מהפקדה." },
      agreement: "מה שגובים בפועל נקבע בהסכם אישי.",
      others: "אצל שאר החברות כתובים במסמכים שיעורים נמוכים יותר. הנמוכים ביותר הם",
      balance: "מחיסכון",
      deposit: "מהפקדה",
      and: "ו־",
      kind: { discount: "בתקופת ההנחה", offer: "בהצעה מותנית, לא במחיר מחייב", plain: "" } as Readonly<Record<string, string>>,
      discountFor: "רשות שוק ההון מחייבת שהנחה כזו תימשך לפחות",
      // "at least 5 years" beside "it can end earlier" read as a contradiction, so the exceptions are part of the same sentence
      // `except` is the words that state PF-14, when the discount can end earlier (D116)
      discountFrom: { before: "מהיום שהחברה מתחילה לגבות את דמי הניהול המוזלים,", except: "חוץ ממקרים שהרשות מונה", after: ", למשל חצי שנה אחרי שמפסיקים להפקיד, או כשמושכים כסף או מעבירים אותו לקופה אחרת או למסלול אחר." },
      // PF OQ18: a lump sum and no more deposits may or may not count as deposits stopping; the run takes the cautious reading and ends the discount after six months (A-19)
      lumpSum: { before: "כשמפקידים פעם אחת ולא מפקידים שוב, לא ברור אם זה נחשב הפסקת הפקדות, וזו שאלה פתוחה", after: "." },
      discountEnd: "בתום ההנחה מותר לחברה להעלות את דמי הניהול עד התקרה.",
    },
  },
  feeRange: { caps: "לפי רשות שוק ההון, ב־", of: "מתוך", tracks: "המסלולים, אלה שדיווחו על דמי ניהול, העמיתים שילמו", inYear: "בשנת", average: "בממוצע", to: "עד", reported: "בשנה, תלוי במסלול. כמה הם שילמו בכל חברה ובכל מסלול מופיע בעמוד של החברה." },
  taxSteps: { deposit: "בהפקדה", during: "כל עוד הכסף בפנים", exit: "כשמושכים" },
  // the study fund's deposit-side row by employment (TXH-04, TXH-01, TXH-03 for employees; TXH-05 for the self-employed)
  hishtalmutDeposit: {
    unknown: { headline: "תלוי אם אתם שכירים או עצמאים", employee: "שכירים:", selfEmployed: "עצמאים:" },
    employee: { headline: "ההפקדה שלכם לא מקטינה את מס ההכנסה", text: "היא יורדת מהשכר אחרי מס. הפקדת המעסיק עד הגבול לא נחשבת הכנסה כשהיא נכנסת לקרן. מה שמעל הגבול ממוסה כשכר." },
    employeeShort: "ההפקדה שלכם יורדת מהשכר אחרי מס, ולא מקטינה את מס ההכנסה. הפקדת המעסיק עד הגבול לא נחשבת הכנסה כשהיא נכנסת לקרן. מה שמעל הגבול ממוסה כשכר.",
    selfEmployed: { headline: "ההפקדה מקטינה את מס ההכנסה, עד תקרה", before: "אפשר להפחית מההכנסה מהעסק או מהמקצוע עד", middle: "ממנה, ורק על הכנסה של עד", after: "בשנה, ופחות למי שגם שכיר. זה גבול נפרד מהגבול של הפטור כשמושכים." },
  },
  related: "כדאי להכיר גם:",
  checklist: { blocked: "חסום:", considered: "נלקח בחשבון", uncovered: "עוד לא נלקח בחשבון", blockedMark: "חסום: שאלה פתוחה", expand: "מאיפה זה", blockedLast: "עד שהשאלה תיסגר, האתר לא מחשב את זה.", intro: "כך האתר בודק כל מוצר, מול אותן שאלות. כאן מה שעוד פתוח. את כל הבדיקות אפשר לפתוח למטה.", showAll: "הצגת כל הבדיקות", hideAll: "הסתרת הבדיקות" },
  pcChooseHint: "בחרו מסלול כדי לראות את כל הפרטים ומה לבדוק", // from the approved company mockup
  sliderAria: "מחוון",
} as const;

/** A beginner guide (D122): the headings every one has, and each guide's own two. */
export const beginnerGuide = {
  facts: "מה חשוב לדעת",
  deeper: "רוצים להעמיק?",
  related: "כדאי להכיר גם",
  /** Facts beside the guide's subject, not part of it: today the note on other countries (D114). */
  didYouKnow: "הידעת?",
  /** The heading of what the thing is. The chart's heading is its card's own question (`guideSignature.pages`). */
  pages: {
    "keren-hishtalmut": { explain: "מה זו קרן השתלמות" },
    "kupat-gemel-lehashkaa": { explain: "מה זו קופת גמל להשקעה" },
    // named as the guide list names it; the line under the name is the makam term's explanation, as the approved drawing has it
    makam: { explain: "מה זה מק״מ", name: guideIndex.entries.makam.name },
    // one guide for the daily and the renewable money-market fund (D123): named, and introduced, as the guide list names it
    "money-market-fund-daily": { explain: "מה זו קרן כספית", name: guideIndex.entries["money-market-fund"].name, lede: guideIndex.entries["money-market-fund"].line },
    // one guide for the comprehensive and the general fund (D123): it is named, and its lede is, as the guide list names it
    "pension-comprehensive": { explain: "מה זו קרן פנסיה", name: guideIndex.entries.pension.name, lede: guideIndex.entries.pension.line },
  },
} as const;

/**
 * The guides with no product record behind them (idea guides, lib/idea-guides.ts), in the beginner shape (D122): each one's name, the line
 * under it and the heading of what it is, as the guide list names it, and the words of its one chart.
 */
export const ideaGuide = {
  pages: {
    "market-index": { explain: "מה זה מדד", name: guideIndex.entries.index.name, lede: guideIndex.entries.index.line },
    "investment-track": { explain: "מה זה מסלול השקעה", name: guideIndex.entries["investment-track"].name, lede: guideIndex.entries["investment-track"].line },
    share: { explain: "מה זו מניה", name: guideIndex.entries.share.name, lede: guideIndex.entries.share.line },
    bond: { explain: "מה זו איגרת חוב", name: guideIndex.entries.bond.name, lede: guideIndex.entries.bond.line },
  },
  /**
   * The share guide's chart (method F-137): a price that falls by the percent the reader sets, the rise it needs to return, and where a rise
   * of the same percent leaves it. The title is a finding: "אחרי ירידה של {fall}, צריך עלייה של {rise} כדי לחזור".
   */
  fallRise: {
    title: { before: "אחרי ירידה של", middle: ", צריך עלייה של", after: "כדי לחזור" },
    fall: "בכמה המחיר ירד",
    /** The three bars, in the story's order: the price paid, after the fall, after a rise of the same percent. */
    bars: { start: "מחיר בקנייה", after: "אחרי הירידה", back: "אחרי עלייה באותו אחוז" },
    need: "העלייה שצריך כדי לחזור למחיר בקנייה",
    /** Under the rise: "מניה שקניתם ב־{start} וירדה ב־{fall} שווה {after}. עלייה של אותם {fall} מחזירה אותה רק ל־{back}." */
    tip: { bought: "מניה שקניתם", at: "ב־", fell: "וירדה", worth: "שווה", rise: "עלייה של אותם", back: "מחזירה אותה רק", to: "ל־" },
    example: "מספרים לדוגמה, חישוב בלבד. העלייה מחושבת על המחיר אחרי הירידה, שהוא נמוך יותר, ולכן אותו אחוז מחזיר פחות.",
    /** What each computed figure is, on its sheet. */
    about: { start: "המחיר בקנייה בדוגמה", after: "המחיר אחרי הירידה", back: "המחיר אחרי עלייה באותו אחוז", need: "העלייה שצריך כדי לחזור למחיר בקנייה" },
  },
  /**
   * The track guide's chart (method F-135): for a product and a track name, every track of that name across the companies at its stock
   * share. The title is a finding, ״<name>״ <product, plural>: from the lowest to the highest share; the line under it counts the tracks.
   */
  trackSpread: {
    products: {
      "kupat-gemel-lehashkaa": { label: "קופת גמל להשקעה", plural: "בקופות גמל להשקעה" },
      "keren-hishtalmut": { label: "קרן השתלמות", plural: "בקרנות השתלמות" },
      "provident-for-annuity": { label: "קופת גמל לתגמולים", plural: "בקופות גמל לתגמולים" },
    },
    /** The names as the chart writes them, by F-135's name. */
    names: { "משולב סחיר": "משולב סחיר", כללי: "כללי", מניות: "מניות", 'אשראי ואג"ח': "אשראי ואג״ח", 'אשראי ואג"ח עם מניות': "אשראי ואג״ח עם מניות" },
    productLabel: "מוצר",
    nameLabel: "שם המסלול",
    title: { from: "מ־", to: "עד", after: "במניות" },
    /** Under the title: every track of a different company, or some companies with more than one track of the name. */
    each: { before: "כל נקודה היא מסלול בשם הזה של חברה אחרת,", after: "חברות." },
    some: { before: "כל נקודה היא מסלול אחד בשם הזה:", tracks: "מסלולים של", after: "חברות, כי לחלק מהחברות יש יותר ממסלול אחד בשם הזה." },
    axis: "חשיפה למניות, כאחוז מהכסף במסלול",
    /** What the list sets for each name, on the chart, by F-135's name: its figures go after `before`, the second after `to`, then `after`. */
    rules: {
      "משולב סחיר": { before: "הרשימה לא קובעת כמה במניות, רק", after: "לפחות במניות ובאיגרות חוב יחד" },
      כללי: { before: "לשם הזה הרשימה", stated: "לא קובעת", after: "תמהיל" },
      מניות: { before: "השם מחייב", to: "עד", after: "במניות" },
      'אשראי ואג"ח': { before: "הרשימה לא קובעת כמה במניות, רק", after: "לפחות באיגרות חוב, בהלוואות ובפיקדונות" },
      'אשראי ואג"ח עם מניות': { before: "השם מתיר עד", after: "במניות" },
    },
    /** The line the "?" after the stocks name's rule opens (CAT-44): the words that state the rule, and the rest of the sentence. */
    above100: { before: "החשיפה למניות כוללת חשיפה", stated: "דרך נגזרים", after: ", ולכן יכולה לעבור", hundred: "100%" },
    /** The reading under the chart: a dot picked, or none yet. */
    reading: { after: "במניות" },
    noneYet: "געו בנקודה כדי לראות של איזה מסלול היא.",
  },
  /** The index guide's chart (method F-134): a small index the reader builds, each row's weight and change, and what the index did. */
  indexMove: {
    question: "מה מזיז את המדד?",
    lead: "בנו מדד קטן: לכל אחד ברשימה משקל ושינוי. ערך המדד זז לפי המשקל של כל אחד בהתחלה כפול השינוי שלו, כל עוד הרשימה והמשקלות לא מתעדכנים.",
    kind: { label: "סוג המדד", shares: "מניות", goods: "מוצרים (כמו מדד המחירים)" },
    heads: { name: "ברשימה", weight: "משקל", change: "שינוי" },
    /** Each row's fields, by the row's name: "המשקל של חברה א". */
    fields: { name: "השם בשורה", weight: "המשקל של", change: "השינוי של" },
    /** The example rows' names, in the order of their round numbers (the chart's `EXAMPLES`). */
    names: { shares: ["חברה א", "חברה ב", "חברה ג", "חברה ד"], goods: ["דיור", "מזון", "תחבורה", "ביגוד"] },
    start: "ערך המדד בהתחלה",
    startError: "הזינו ערך גדול מאפס.",
    result: { change: "השינוי במדד", points: "בנקודות", after: "ערך המדד אחרי" },
    example: "דוגמה: מספרים עגולים, לא נתונים אמיתיים.",
    weightSum: { before: "המשקלות שהזנתם מסתכמים ב־", after: ", ולכן כל אחד חושב כחלק מהסכום הזה." },
    /** Where every weight is zero: no part has a share of the index, so nothing moves it. */
    weightZero: "כל המשקלות הם אפס, ולכן שום דבר לא מזיז את המדד. הזינו משקל גדול מאפס לפחות בשורה אחת.",
    /** Beside the goods (`kind.goods`): the consumer price index is the same sum, as the CBS computes it (ETF-127). */
    goodsRule: { before: "גם מדד המחירים לצרכן מחושב כך:", stated: "ממוצע משוקלל", after: "של השינוי במחיר של כל מוצר ושירות בסל." },
    /** What each computed figure is, on its sheet. */
    about: { change: "השינוי במדד", points: "השינוי במדד בנקודות", after: "ערך המדד אחרי השינוי" },
  },
} as const;

export const values = {
  title: "ההנחות של הגרף",
  fields: { amount_now: "סכום היום", monthly_deposit: "הפקדה חודשית", horizon_years: "כמה שנים", "A-01": "תשואה בשנה", cash_rate: "ריבית בשנה", "A-02": "אינפלציה בשנה", age: "גיל", employment: "סוג ההעסקה" },
  optional: "(לא חובה)",
  employment: { employee: "שכירים", "self-employed": "עצמאים" },
  units: { nis: "₪", pct: "%", years: "שנים", usd: "$", eur: "€", gbp: "£", agorot: numbers.agorot },
  hints: { return: "התשואה ההתחלתית היא דוגמה, לא תחזית.", cashCommon: { before: "הריבית ההתחלתית היא הריבית שהכי הרבה בנקים משלמים בעו״ש:", prefix: "ב־", of: "מתוך", after: "הבנקים שנאספו. ריבית שתזינו תחול על כל היתרה." }, cashPublished: "הריבית שהבנק פרסם. ריבית שתזינו תחול על כל היתרה.", cashAssumption: "הריבית ההתחלתית היא ריבית בנק ישראל: הנחה של האתר, לא התשואה של המוצר הזה.", cashRenews: { deposit: "אחרי התקופה הראשונה זו הנחה: בכל חידוש הפיקדון מקבל את הריבית שהבנק מפרסם באותו יום. הגרף מניח שהריבית הזו נשארת כמו היום.", "savings-plan": "אחרי התקופה הראשונה זו הנחה: תוכנית חדשה מקבלת את הריבית שהבנק מפרסם באותו יום. הגרף מניח שהריבית הזו נשארת כמו היום." }, asOf: "נכון ל־", inflation: "בכמה המחירים עולים בשנה, בממוצע.", deposits: "החישוב מניח שההפקדה החודשית עולה כל חודש עם המחירים.", age: "מסמן בגרף גילים שבהם החוקים והכללים משתנים.", employment: "מסמן בעמוד את החלקים שנוגעים לכם." },
  returnNote: "תשואה שתזינו תסומן בגרף בקו מקווקו, כי היא שלכם ולא של האתר.",
  returnNoteCash: "ריבית שתזינו תסומן בגרף בקו מקווקו, כי היא שלכם.",
  agePlaceholder: "למשל 30", // from the approved mockup
  errors: {
    nan: "הזינו מספר.",
    whole: "הזינו סכום בשקלים שלמים.",
    // a point and three digits in a whole amount ("1.000"): a thousands separator or a decimal point, it cannot be told which
    dotThousands: "לא ברור אם הנקודה מפרידה אלפים. הזינו את הסכום בלי נקודה.",
    negative: "הסכום לא יכול להיות שלילי.",
    positive: "הזינו סכום גדול מאפס.",
    /** Before the largest amount a field takes (P-05 `ranges.amount`): "הזינו סכום עד 1,000,000,000 ₪." */
    tooLarge: "הזינו סכום עד",
    years: ["הזינו מספר שנים בין", "ל־"],
    yearsWhole: "הזינו מספר שלם של שנים.",
    age: ["הזינו גיל בין", "ל־"],
    ageWhole: "הזינו גיל בשנים שלמות.",
    pct: ["הזינו אחוז בין", "ל־"],
  },
  loading: "טוען…",
} as const;

export const provenance = {
  /** A "{ID:figure.from}" slot whose figure gives no start date: it holds from now, as the run reads it from its first month ("מהיום"). */
  fromNoDate: "היום",
  /** A flag's own figure (`Flag.amount`) in its words' `{amount}`, after the effect it bounds; a flag with no figure leaves the place empty. */
  runAmount: (n: string) => `, עד כ־${n}`,
  /** A Maya citation inside a Hebrew source title, said in Hebrew: the data's "(Maya filing 1725200, PDF)" read backwards in a Hebrew line. */
  maya: { filing: "דיווח במאיה", published: "פורסם", fundPage: "דף הקרן במאיה", maya: "מאיה" },
  sourced: {
    source: "מקור",
    publisher: "פורסם על ידי",
    checked: "נבדק",
    from: "בתוקף מתאריך",
    to: "בתוקף עד",
    rule: "חוק או כלל",
    /** The same label over more than one chip. */
    rules: "חוקים וכללים",
    forYear: "תקף לשנת",
    englishTitle: "שם המקור באנגלית",
    localFile: "קובץ נתונים של האתר",
    noValue: "הנתון הזה לא נמצא במקור, ולכן האתר לא מציג מספר.",
    /**
     * Why a figure has no number, by the reason its record gives (`empty_because`, data-schema 1), said once in its sheet; null where the
     * sheet says it otherwise: a figure a rule says there is none of has that rule's chip.
     */
    emptyBecause: {
      "too-young": "המסלול או המוצר קיים פחות זמן מהתקופה שהנתון מכסה, ולכן אין לו עוד נתון עליה.",
      "none-by-rule": null,
      "not-reported": "הנתון הזה לא דווח במקור.",
      "not-collected": "הנתון הזה עוד לא נאסף.",
      "not-applicable": "אין נתון כזה במוצר הזה מטבעו.",
      unknown: "הנתון הזה חסר במקור, ולא ידוע למה.",
    } satisfies Readonly<Record<EmptyBecause, string | null>>,
    notYetInForce: "עד אז הנתון הזה עוד לא חל. הוא מוצג כפי שפורסם.",
  },
  /** A glossary card's other names; each is drawn with its gershayim (copy 10.4). */
  termAlso: "נקרא גם:",
  /** A term the page holds no explanation of: its card has only the term's name. */
  termNotHere: "העמוד הזה לא כולל את ההסבר של המונח הזה.",
  computed: {
    /** In a calculated figure's catch sheet, over the inputs its weak strength comes from, by their strength. */
    weakInputs: { institution: "בין הערכים שנכנסו לחישוב, אלה לפי מסמך של החברה:", secondary: "בין הערכים שנכנסו לחישוב, אלה ממקור משני:" },
    doubtedInputs: "בין הערכים שנכנסו לחישוב, על אלה יש ספק:",
    /** Over a difference's or a sum's lines (the kit's FormulaBlock receipt). */
    working: "החישוב",
    /** D84, D119: in a calculated figure's catch sheet, over the fund's own statements it rests on, each said with its document linked under it. */
    statements: "הצהרות של הקרן שנכנסו לחישוב",
    /** Each statement's sentence, by the term it states. */
    statement: {
      /** F-04: the tax index the fund's annex states under its ruling: the main currency's exchange rate, or the CPI. */
      "tax-index": taxIndexStated,
      /** TXS-14, D119: the fund's document naming it a foreign-investment fund, and the principal currency the site's reading runs it on. */
      "foreign-investment-fund": foreignInvestmentFundStated,
    } satisfies { readonly [T in FundStatement["term"]]: (st: Extract<FundStatement, { readonly term: T }>) => string },
    /** A fund statement's document, linked at its page, named by what it is (`statementDocName`), never its full citation. */
    statementDoc: (title: string, page: number) => `${title}, עמוד ${page}`,
    /** What a statement's document is: the fund's report, else its document. */
    statementDocName: { report: "הדוח של הקרן", other: "המסמך של הקרן" },
    /**
     * What a reading does to the money, said first in the sheet of a figure that rests on it, before the rule's own reason (`ReadingPart`).
     * TXF-11: the run taxes an accumulating foreign fund at sale only, on the site's
     * reading (the securities ledger's reading label).
     */
    readingEffect: {
      // the run taxes an accumulating foreign fund on its gain at sale only, with no yearly tax on what it accumulates; at a foreign broker the
      // tax is paid by advance (TXF-22), so the words say when the gain is taxed, not when the tax is collected
      "TXF-11": "המס על הרווח בקרן מחושב רק כשמוכרים, בלי מס שנתי על מה שהקרן צוברת: כך האתר קורא את החוק לקרן זרה צוברת.",
      // G-35, F-04: the CPI against the fund's currency; which leaves more depends on which rises more (A-02 against A-03), so no direction
      "TXF-04": "מס רווחי ההון יכול להיות שונה מזה שבחישוב.",
      // G-40, F-04: the principal currency against the CPI, the same condition the other way round (A-03 above A-02 overstates what is kept)
      "TXS-14": "מס רווחי ההון יכול להיות שונה מזה שבחישוב.",
      // F-20: a foreign fund's distribution taxed as a foreign company's dividend; no rule says the other way's rate
      "TXF-08": "המס על החלוקות של הקרן יכול להיות שונה מזה שבחישוב.",
      // F-04: a typed Israeli fund run on the exempt track; a taxable fund's own tax and its holder's differ, and no rule read sets them
      // against each other, so no direction
      "TXS-24": "אם הקרן חייבת במס, המס עליה ועל הרווח שלכם יכול להיות שונה מזה שבחישוב.",
    } as Partial<Readonly<Record<string, string>>>,
    /** In the sheet a list's or a view's mark opens, over the catches every calculated figure there carries. */
    listCatch: { column: "נכון לכל המספרים שהאתר חישב בעמודה הזו.", list: "נכון לכל המספרים שהאתר חישב כאן." } as Readonly<Record<"column" | "list", string>>,
    /** The same, over the catches only some of them carry: what those figures are, by their names there, never their values. */
    listCatchOf: (names: string) => `חל על ${names}.`,
    /** The same, where the figures that carry it have no name there to say. */
    listCatchSome: "חל על חלק מהמספרים כאן.",
    /** The line under a list's head that says what every row carries alike (`ListCatchLine`): the list's words for all its rows, then what it says. */
    listLineOf: (every: string, said: string) => `${every}: ${said}`,
    /**
     * What such a line says of a catch with no words of its own (`catchSentence`): a source's strength, a stale figure, an open rule, and a
     * reading whose rule's record says no reason.
     */
    listLine: {
      reading: "המספר נשען על קריאה של האתר.",
      "not-known": "יש במספר חלק שלא ידוע.",
      institution: "המספר נשען על מספר לפי החברה.",
      secondary: "המספר נשען על מקור משני.",
      stale: "המספר נשען על נתון שלא עודכן.",
    } satisfies Partial<Readonly<Record<ReaderKind, string>>>,
    /** In the sheet of a calculated figure whose sources' terms require a line beside it (the ECB's rates): over its sources, and the date of the figures it was calculated from. */
    obliged: { sources: "מחושב מהנתונים של", dated: "הנתונים מיום" },
  },
  // a flag with no sentence of its own
  flagOther: "יש הערה על החישוב הזה, שעוד לא נכתבה במילים.",
  /** The word over the key to a formula's symbols (`formulaKeys`, the kit's FormulaBlock), kept for the step-by-step explanation of a
   *  page's main result. */
  formulaSheet: { where: "כאשר:" },
  // one chip for every id (IdRef) and the open-question sheet
  idRef: { parameter: "פרמטר", question: "שאלה פתוחה", questionChip: "פרטים" }, // questionChip: an open question's chip says a word, not its code
  questionSheet: {
    what: "עוד לא נמצא לזה מקור ברור, בחוק או אצל הרשות.",
    status: "מצב",
    blocks: "מה היא עוצרת",
    // the status line, from data/open-questions.json (an answered question is deleted from the rule base)
    statuses: { open: "פתוחה", narrowed: "פתוחה בחלקה: חלק ממנה כבר נענה" } as Readonly<Record<string, string>>,
  },
  // what math proves (docs/method.md section 14): the chip says a word, never the code; several make one chip with their count
  // ("הוכחות · 2"). The sheet's own words are in content/proofs.ts.
  proofChip: { one: "הוכחה", many: "הוכחות" },
  proofSheet: {
    when: "מתי זה נכון",
    notCovered: "מה זה לא מכסה",
    full: "ההוכחה המלאה, באנגלית",
  },
  entered: { line: "הזנתם את הערך הזה.", instead: "במקום:" },
  // `more` folds the parameter file's general line away from the clicked number's own line
  parameter: { why: "למה הערך הזה", more: "עוד על הפרמטר", noRationale: "ערך שהאתר קבע בעצמו. הוא לא בא מהחוק.", /** The way out of a parameter's sheet, to its card on the parameters page. */ onPage: "לפרמטר בעמוד הפרמטרים" },
  stale: { before: "לא עודכן מאז", middle: "בדרך כלל מתעדכן", cadence: { daily: "כל יום", monthly: "כל חודש", quarterly: "כל רבעון", yearly: "כל שנה" } },
  unit: {
    nis_per_month: "בחודש",
    pct_per_year: "בשנה",
    // the word after a figure that has no sign of its own
    months: "חודשים",
    years: "שנים",
    days: "ימים",
    business_days: "ימי עסקים",
  },
} as const;

export const rule = {
  set: "חוקים וכללים",
  title: "חוק או כלל",
  conditions: "תנאים וחריגים",
  figures: "המספרים",
  source: "מקור",
  topic: "נושא",
  checked: "נבדק",
  recheck: "ייבדק שוב",
  all: "לכל החוקים והכללים",
  open: { title: "שאלה פתוחה:", unknown: "מה עוד לא ידוע", waiting: "מה מחכה לתשובה", last: "בינתיים האתר לא מחשב את זה." },
  dimensions: "נוגע ל",
  /** A code whose record the page holds neither in full nor by its head: its card has only the code. */
  noText: "העמוד הזה לא כולל את הפרטים של הכלל הזה.",
  /** A record whose plain-words text is not written yet: its card heads with the rule base's own title. */
  noPlainText: "הנוסח במילים פשוטות עוד לא נכתב. הכותרת מופיעה כפי שהיא במאגר החוקים והכללים.",
  // the "מקור" row of a rule with no link yet
  sourceMissing: "הקישור למקור עוד לא צורף.",
  /** A card whose rule the page does not ship, when its fetch failed (components/provenance-sheets.tsx, `CardOnWay`), and its retry. */
  loadFailed: "הפרטים לא נטענו.",
  retry: "לנסות שוב",
} as const;

export const rulesPage = {
  title: "חוקים וכללים",
  lede: "כל חוק וכל כלל שהאתר משתמש בו, עם המקור שלו. מה שהמקור שלו חלש יותר מסומן, ושאלה פתוחה מסומנת במנעול.",
  openQuestions: "שאלות פתוחות בנושא הזה",
  filter: "חיפוש לפי מספר, כותרת או טקסט",
  filterNone: "שום דבר לא מתאים לחיפוש.",
  filterMatching: "תואמים",
  // Hebrew names of the rule-base topics, from the il-finance index; copy.md 3.14
  groups: {
    "tax-general.md": "מס: כללי",
    "tax-interest-deposits-bonds.md": "מס: ריבית, פיקדונות ואג״ח",
    "tax-securities-israeli.md": "מס: ניירות ערך וקרנות ישראליות",
    "tax-securities-foreign.md": "מס: ניירות ערך וקרנות זרות",
    "tax-pension-gemel-lekitzba.md": "מס: פנסיה וקופת גמל לקצבה",
    "tax-hishtalmut.md": "מס: קרן השתלמות",
    "tax-gemel-lehashkaa-ira-child.md": "מס: קופת גמל להשקעה, ניהול אישי וחיסכון לכל ילד",
    "bank-current-account-deposits.md": "עובר ושב ופיקדונות",
    "mutual-funds-and-money-market-funds.md": "קרנות נאמנות וקרנות כספיות",
    "etfs-and-index-funds.md": "קרנות סל וקרנות מחקות",
    "brokerage-account.md": "חשבון ניירות ערך",
    "government-bonds-and-makam.md": "אג״ח ממשלתיות ומק״מ",
    "kupat-gemel-lehashkaa.md": "קופת גמל להשקעה",
    "keren-hishtalmut.md": "קרן השתלמות",
    "pension-and-gemel-lekitzba.md": "פנסיה וקופת גמל לקצבה",
    "child-savings.md": "חיסכון לכל ילד",
    "ira-self-directed.md": "ניהול אישי",
    "provident-family-common.md": "חוקים וכללים משותפים לכל קופות הגמל",
    "regulators-and-protection.md": "מי מפקח ומה מוגן",
    "tracks-catalogue-and-decoder.md": "מסלולים והקטלוג",
    "bank-product-names.md": "שמות מוצרים בכל בנק",
    "switching-and-transfers.md": "מעבר בין גופים והעברת כספים",
    "corporate-bonds.md": "אג״ח קונצרניות",
    "fx-and-structured-deposits.md": "מט״ח ופיקדונות מובנים",
    "managed-and-robo-portfolios.md": "תיקים מנוהלים ותיקים דיגיטליים",
    "reits-and-gold-funds.md": "קרנות ריט וקרנות זהב",
    "savings-policies-and-executive-insurance.md": "פוליסות חיסכון וביטוח מנהלים",
    "tax-insurance-and-amendment-190.md": "מס: ביטוח ותיקון 190",
    "tax-tier2-other.md": "מס: מט״ח, אג״ח קונצרניות, ריט, זהב ותיקים מנוהלים",
  } as Readonly<Record<string, string>>,
  /** Topic name when a file is not in the map above: never a file name. */
  topicOther: "נושא נוסף במאגר החוקים והכללים",
} as const;

/** The Hebrew topic name of a rule-base file (never the file name). */
export function topicName(file: string): string {
  return rulesPage.groups[file] ?? rulesPage.topicOther;
}

export const parametersPage = {
  title: "פרמטרים של האתר",
  lede: "החלטות שהאתר מקבל בעצמו, כמו מתי שתי אפשרויות נחשבות שקולות. הן לא באות מהחוק, ואי אפשר לשנות אותן מהעמוד. ליד כל אחת כתוב איזה עמוד משתמש בה.",
  rows: { why: "למה", usedIn: "משמש ב:" },
  // Hebrew names of the parameters a live page reads (lib/parameter-pages.ts); copy.md 3.15. The search lists the same ones.
  names: {
    "P-01": "סף תיקו",
    "P-02": "גבולות בדיקת הרגישות",
    "P-05": "התרחיש לדוגמה",
    "P-09": "העובדות שהאתר מבליט",
    "P-10": "סוגי החיסכון שבעמוד הראשון",
    "P-11": "הסכומים שאפשר לבחור בעמוד הפיקדונות",
    "P-12": "שנה רחוקה מהמדד",
  } as Readonly<Record<string, string>>,
  /** The pages a parameter is used on, each a link (lib/parameter-pages.ts). */
  pages: {
    home: "העמוד הראשי",
    guide: "עמודי המדריך",
    rules: "עמוד החוקים והכללים",
    indices: "עמוד המדדים",
    deposits: "עמוד הפיקדונות",
  } as Readonly<Record<string, string>>,
  /** Over the kinds of saving the first page names (P-10), each its guide's name. */
  homeKinds: "בעמוד הראשון, לפי הסדר:",
  noCeiling: "ללא תקרה",
  /** Hebrew label of every parameter field, keyed by method id and field path ({name} is the assumption a bound moves). copy.md 3.15 */
  fields: {
    "P-01.value": "הפרש יחסי שמתחתיו שתי אפשרויות שקולות",
    "P-12.value": "פער בשנה אחת בין הקרן למדד שמעליו האתר שואל אם זו הקרן הנכונה",
    "P-02.bounds.lo": "{name}: הגבול התחתון",
    "P-02.bounds.hi": "{name}: הגבול העליון",
    "P-05.inputs.amount_now": "סכום התחלתי",
    "P-05.inputs.monthly_deposit": "הפקדה חודשית",
    "P-05.inputs.horizon_years": "אופק",
    "P-05.inputs.A-01": "תשואה שנתית ברוטו למוצרי שוק",
    "P-05.inputs.A-02": "אינפלציה שנתית",
    "P-05.inputs.cash_rate": "ריבית למוצרים דמויי מזומן",
    "P-05.inputs.annual_income": "הכנסה שנתית ברוטו",
    "P-05.sliders.monthly_deposit.min": "מחוון ההפקדה החודשית: מינימום",
    "P-05.sliders.monthly_deposit.max": "מחוון ההפקדה החודשית: מקסימום",
    "P-05.sliders.monthly_deposit.segments.0.to": "מחוון ההפקדה החודשית: סוף החלק הראשון",
    "P-05.sliders.monthly_deposit.segments.0.step": "מחוון ההפקדה החודשית: גודל צעד בחלק הראשון",
    "P-05.sliders.monthly_deposit.segments.1.to": "מחוון ההפקדה החודשית: סוף החלק השני",
    "P-05.sliders.monthly_deposit.segments.1.step": "מחוון ההפקדה החודשית: גודל צעד בחלק השני",
    "P-05.sliders.monthly_deposit.segments.2.step": "מחוון ההפקדה החודשית: גודל צעד בחלק השלישי",
    "P-05.sliders.horizon_years.min": "מחוון האופק: מינימום",
    "P-05.sliders.horizon_years.max": "מחוון האופק: מקסימום",
    "P-05.sliders.horizon_years.step": "מחוון האופק: גודל צעד",
    "P-05.sliders.amount_now.min": "מחוון הסכום של היום: מינימום",
    "P-05.sliders.amount_now.max": "מחוון הסכום של היום: מקסימום",
    "P-05.sliders.amount_now.segments.0.to": "מחוון הסכום של היום: סוף החלק הראשון",
    "P-05.sliders.amount_now.segments.0.step": "מחוון הסכום של היום: גודל צעד בחלק הראשון",
    "P-05.sliders.amount_now.segments.1.to": "מחוון הסכום של היום: סוף החלק השני",
    "P-05.sliders.amount_now.segments.1.step": "מחוון הסכום של היום: גודל צעד בחלק השני",
    "P-05.sliders.amount_now.segments.2.step": "מחוון הסכום של היום: גודל צעד בחלק השלישי",
    "P-05.sliders.A-01.min": "מחוון התשואה: מינימום",
    "P-05.sliders.A-01.max": "מחוון התשואה: מקסימום",
    "P-05.sliders.A-01.step": "מחוון התשואה: גודל צעד",
    "P-05.sliders.A-02.min": "מחוון האינפלציה: מינימום",
    "P-05.sliders.A-02.max": "מחוון האינפלציה: מקסימום",
    "P-05.sliders.A-02.step": "מחוון האינפלציה: גודל צעד",
    "P-05.sliders.change_share.min": "גרף השינויים בעמוד המדדים: הקצה השמאלי",
    "P-05.sliders.change_share.max": "גרף השינויים בעמוד המדדים: הקצה הימני",
    "P-05.sliders.change_share.step": "גרף השינויים בעמוד המדדים: גודל צעד",
    "P-05.sliders.change_share.start": "גרף השינויים בעמוד המדדים: השינוי שמוצג בהתחלה",
    "P-05.ranges.age.min": "גיל מותר בשדה: מינימום",
    "P-05.ranges.age.max": "גיל מותר בשדה: מקסימום",
    "P-05.ranges.pct.min": "אחוז שנתי מותר בשדה: מינימום",
    "P-05.ranges.pct.max": "אחוז שנתי מותר בשדה: מקסימום",
    "P-05.ranges.amount.min": "סכום מותר בשדה: מינימום",
    "P-05.ranges.amount.max": "סכום מותר בשדה: מקסימום",
    "P-05.ranges.interest.min": "ריבית שנתית מותרת בשדה: מינימום",
    "P-05.ranges.interest.max": "ריבית שנתית מותרת בשדה: מקסימום",
    "P-11.steps.0": "סכום 1",
    "P-11.steps.1": "סכום 2",
    "P-11.steps.2": "סכום 3",
    "P-11.steps.3": "סכום 4",
    "P-11.steps.4": "סכום 5",
    "P-11.steps.5": "סכום 6",
  } as Readonly<Record<string, string>>,
  /** Names of the assumptions a P-02 bound moves (method.md 2.2), in words only. */
  boundNames: {
    "A-01": "תשואה שנתית ברוטו",
    "A-02": "אינפלציה שנתית",
    "A-03": "שינוי שער המטבע מול השקל",
    "A-06": "עלות בתוך הקרן",
    fee_rates: "מכפיל של כל עמלה",
    horizon: "שינוי באופק, בשנים",
  } as Readonly<Record<string, string>>,
  yearsWord: "שנים",
} as const;

export const companies = {
  title: "מה חברה מציעה לי",
  back: "חברות ומסלולים",
} as const;

/** The companies page (lib/company-focus.ts): every company beside one in focus, filtered by a kind of product, a product and a name. */
export const companyFocus = {
  search: "חיפוש חברה",
  typeLabel: "סוג מוצר",
  productLabel: "מוצר",
  /** The four kinds of product, the designer's grouping. */
  types: { all: "הכול", savings: "גמל, השתלמות ופנסיה", funds: "קרנות", trade: "מסחר בניירות ערך", bank: "פיקדונות" },
  trayHint: "בחירת סוג מוצר פותחת כאן את המוצרים שלו. אפשר גם ללחוץ על מוצר אצל החברה שבפוקוס.",
  groups: { houses: "בתי השקעות", managers: "חברות מנהלות", banks: "בנקים" },
  /** A company's name in the list, by page id, where the site's short name (lib/providers.ts `shortName`) still runs to two lines in its
   *  narrow column. The pane beside the list and the search keep the full name. */
  shortNames: {
    "interactive-israel": "אינטראקטיב",
    "interactive-brokers": "IBKR",
    "513173393": "אלטשולר",
    "513611509": "ילין",
    "520019688": "מבטחים",
    "512245812": "מנורה",
    "mizrahi-tefahot": "מזרחי",
  } as Readonly<Record<string, string>>,
  /** A group head's count while a filter or a search is on: "9 מ־13". */
  of: (shown: string, total: string) => `${shown} מ־${total}`,
  companies: { one: "חברה אחת", two: "שתי חברות", many: "חברות" },
  units: {
    tracks: { one: "מסלול אחד", two: "שני מסלולים", many: "מסלולים" },
    funds: { one: "קרן אחת", two: "שתי קרנות", many: "קרנות" },
    deposits: { one: "פיקדון אחד", two: "שני פיקדונות", many: "פיקדונות" },
    plans: { one: "תוכנית אחת", two: "שתי תוכניות", many: "תוכניות" },
  },
  has: "יש",
  fullPage: "לעמוד המלא",
  tariffAt: "התעריפון נאסף ב־",
  assets: "כסף מנוהל",
  fees: "דמי ניהול מהחיסכון",
  to: "עד",
  tariffGroups: "בתעריפון:",
  /** The date of a bank product's records: one day, or the oldest and the newest. */
  asOf: { one: "לפי פרסום הבנק, נכון ל־", from: "לפי פרסום הבנק, נכון לימים ", to: "עד " },
  more: "עוד בעמוד המלא",
  terms: "מה כתוב במסמכים",
  /** The arrow's spoken name. */
  open: (product: string, company: string) => `${product} בעמוד של ${company}`,
  /** The pane's name on a phone, where it opens over the list. */
  close: "סגירה",
  documents: "למסמכים של גופים שאין להם עמוד כאן",
  /** The phone's folded filters: what is chosen, and its words; the search in it as typed. */
  fold: { more: "שינוי", less: "סגירה" },
  quoted: (q: string) => `״${q}״`,
} as const;

export const company = {
  /** D36: both fees on every row, the words after each figure. The legal cap is the caption over its fee's head and the direct expenses the
   *  line of the savings fee's "?"; a phone, with no heads, has both under the table. */
  fees: {
    savings: "מהחיסכון",
    deposits: "מהפקדה",
    cap: "התקרה בתקנות:",
    /** Before the age a cap binds from, and its colon: "התקרה בתקנות אחרי גיל 21:" (CS-18). */
    capAfterAge: "התקרה בתקנות אחרי גיל",
    capSavings: "מהחיסכון,",
    capDeposits: "מהפקדה",
    /** The direct expenses: `stated` is the words that state PF-10 (D116); a "?" sheet, which shows a string, joins both. */
    direct: { stated: "בנוסף לדמי הניהול יורדות מהקופה הוצאות ישירות", after: "(עמלות מסחר, משמורת ועוד), שלא מופיעות כאן: הן נראות בתשואה, לא כשורה בחשבון." },
  },
  /** The labels beside a track's name (lib/track-labels.ts): facts about this track only (D35). */
  labels: { new: "חדש" } as Readonly<Record<string, string>>,
  /** A track whose readings leave open whether new members may join (`joining_open`, CAT OQ36): the tag beside its name in a list, and the
   *  sentence on its page, each with the question's chip. */
  joiningOpen: { tag: "הצטרפות: שאלה פתוחה", sentence: "אם אפשר להצטרף היום למסלול הזה, זו שאלה פתוחה" },
  /** The track page's note when another track has its name (the company page's same-name banners went with its old list). */
  sameName: { distinct: "שני מסלולים באותו שם: שתי קופות נפרדות" },
  oldData: "נתוני הרשות לא עודכנו מאז",
  default: "ברירת המחדל",
  /** D34: the exposure bars in the track table, and two rows of the track page (F-87, F-88). */
  stock: {
    column: "חשיפה בסוף {period}",
    rowStock: "חשיפה למניות בסוף {period}",
    rowCurrency: "חשיפה למט״ח בסוף {period}",
    stocks: "מניות",
    currency: "מט״ח",
    about: "החלק מנכסי המסלול שחשוף לשוק המניות בסוף",
    aboutCurrency: "החלק מנכסי המסלול שחשוף למטבע חוץ בסוף",
    missing: emptyWords.notReported,
    noAssets: "אין נכסים",
    /** The sheet's note on a share above 100% only: the circular's exposure counts what is held plus exposure through derivatives on it, and that the dataset's field is that exposure is the site's reading of its name (CAT-44). */
    above100: { line: "החשיפה כאן עוברת את 100% מנכסי המסלול, כנראה כי היא כוללת גם חשיפה דרך נגזרים.", text: "החשיפה כאן עוברת את 100% מנכסי המסלול. חוזר של רשות שוק ההון מגדיר חשיפה כך שהיא כוללת גם חשיפה דרך נגזרים על אותו נכס, ולכן היא יכולה לעבור את 100%. האתר מסיק משם השדה שהנתון כאן הוא החשיפה הזו." },
    noteMissing: "המסלול לא דיווח לרשות את סך הנכסים או את החשיפה לתקופה הזו.",
    noteNoAssets: "המסלול דיווח לרשות על סך נכסים 0 לתקופה הזו, ולכן אין חלק לחשב.",
  },
} as const;

/**
 * The head line of each regulator figure a track shows (data-schema 3.13), by its field in the CMA file: what the number is and when.
 * A fee average takes its calendar year (CAT-36); the amounts and the yields take the report month, as `fmt.period` writes it.
 */
export const cmaAbout = {
  avg_annual_management_fee: (year: string) => `ממוצע דמי הניהול מהחיסכון שנגבו בפועל ב־${year}`,
  avg_deposit_fee: (year: string) => `ממוצע דמי הניהול מההפקדות שנגבו בפועל ב־${year}`,
  total_assets: (period: string) => `סך נכסי המסלול בסוף ${period}`,
  stock_market_exposure: (period: string) => `החשיפה של המסלול לשוק המניות בסוף ${period}`,
  foreign_currency_exposure: (period: string) => `החשיפה של המסלול למטבע חוץ בסוף ${period}`,
  avg_annual_yield_3y: (period: string) => `התשואה השנתית הממוצעת ל־3 שנים, בדיווח של המסלול ל${period}`,
  avg_annual_yield_5y: (period: string) => `התשואה השנתית הממוצעת ל־5 שנים, בדיווח של המסלול ל${period}`,
} as const satisfies Readonly<Record<string, (when: string) => string>>;

export const track = {
  fundLine: "קופה",
  /** The fund number as a link to the track's page on the regulator's Gemel-Net (Pensia-Net has no page per fund). */
  gemelNet: { label: "מסלול {id} באתר גמל נט של רשות שוק ההון", page: "עמוד המסלול בגמל נט" },
  labels: { manager: "חברה מנהלת", product: "סוג מוצר", classification: "סיווג", holds: "במה הכסף מושקע", feeBalance: "דמי ניהול מחיסכון", feeDeposit: "דמי ניהול מהפקדה", period: "נכון לחודש", inception: "נפתח ב־" },
  /** The regulator's own words for the figure in members' reports ("דמי ניהול שנגבו בפועל"; CAT-37, which each value's sheet cites). */
  feeBalanceLabel: "ממוצע דמי הניהול מחיסכון שנגבו בפועל בשנת {year}",
  feeDepositLabel: "ממוצע דמי הניהול מהפקדה שנגבו בפועל בשנת {year}",
  feeWhole: "לקרן כולה",
  /** A child-savings fee is what members past National Insurance's age paid, spread over the whole track (CS OQ9); the label's caution
   * "?" says the rest (`trackBrowser.childFee`). */
  feeOver21: "על כל המסלול",
  feeNotReported: emptyWords.notReported,
  /** An empty deposit-fee average that PF-06 explains: the product has no deposit fee. */
  feeNone: "אין",
  sameNameElsewhere: "יש מסלול נוסף באותו שם.",
  toOther: "למסלול השני",
  /** The link beside the product's name to its guide page. */
  toGuide: "לעמוד המדריך",
  /** The heading over what the site took into account for this track's product. */
  checklist: "מה לבדוק",
} as const;

export const notCovered = {
  title: "מה האתר עוד לא מכסה",
  lede: "אפשרויות חיסכון והשקעה שהאתר מכיר, ועוד אין להן עמוד במדריך. בכל שורה: מה זה, והשאלה שעוד פתוחה.",
  empty: "כרגע לכל מה שהאתר מכיר יש עמוד במדריך.",
  alsoCalled: "נקרא גם",
  covered: { line: "כל סוגי החיסכון וההשקעה שהאתר כן מכסה מופיעים במדריך.", link: "למדריך" },
  /** The link to the source of the row's sentence, right under it. */
  toSource: "למקור",
  /** Why the row has no guide yet: the open question in its own words, or how many when there are several (the fold lists them). */
  openOne: "שאלה פתוחה: {question}",
  openMany: "{n} שאלות עוד פתוחות",
  /** No question left open: what is still missing. */
  remaining: "לכל השאלות יש תשובה. נותר: {list}",
  remainingItems: { record: "נתונים עם מקור", formula: "שיטת חישוב" } as Readonly<Record<string, string>>,
  /** The fold under each row: the rest of what is known. */
  known: "מה כבר ידוע",
  openHeading: "השאלות שעוד פתוחות",
  narrowed: "לחלק מהשאלה כבר יש תשובה, לפי הכללים האלה:", // "…, לפי" before the chip read as cut off
  /** copy.md 7 (D23): `stated` is the words that state the institution's answer, which open it (D116). */
  institution: { stated: "יש תשובה של מוסד", after: ". האתר מחשב לפיה ומסמן ״לפי החברה״. אבל היא לא סוגרת שאלת מס לצורך מעבר לכיסוי מלא." },
  answeredHeading: "שאלות שכבר יש להן תשובה",
  /**
   * An answered question in words, by the row's id and the rules that answered it joined with a space (the rule base keeps no
   * answered question). Each is the line the question's sheet had, and opens the rules that answered it.
   */
  answeredTopics: {
    "savings-policies": {
      "TXA-28": "האם מעבר של פוליסת חיסכון לחברת ביטוח אחרת הוא אירוע מס",
      "INS-25": "תקרה בתקנות לדמי הניהול בפוליסת חיסכון",
      "TXA-08 TXA-28": "האם אפשר להעביר פוליסת חיסכון לחברת ביטוח אחרת",
    },
    "foreign-currency-deposits": { "TXI-25 TX2-01": "המס על פיקדון במטבע חוץ כשהמטבע יורד" },
    "managed-portfolios": { "TX2-15 TX2-17": "איך ממוסה תיק השקעות מנוהל, כולל מע״מ על דמי הניהול" },
    reits: { "RG-07 RG-08": "מה קורה לקרן להשקעות במקרקעין שלא חילקה כנדרש, ומי מאשר את מעמדה" },
    "amendment-190-deposits": {
      "TXA-30": "המקור לתקרות הגיל ולתנאים של גיל 60 ושל שלושה תלושי שכר בהיוון קצבה מוכרת",
      "TXA-19": "האם תקרת ההיוון הפטור כוללת גם היוון של קצבה מוכרת",
    },
  } as Readonly<Record<string, Readonly<Record<string, string>>>>,
  sourceLead: "המקור של ההגדרה:",
  checked: "נבדק ב־{date}",
  rulesLead: "הכללים שנאספו עד עכשיו:",
  // what the site does not compare or do, from product.md section 4; this is by design, not a gap to fill
  wontDo: {
    title: "מה האתר לא משווה ולא עושה",
    lede: "אלה לא חסרים זמניים. האתר בנוי כך, ועל כל זה לא תמצאו כאן תשובה.",
    items: [
      "הלוואות: משכנתאות ואשראי צרכני",
      "ביטוח, חוץ מפוליסות חיסכון ומביטוח מנהלים",
      "בחירת מניות, מסחר ונגזרים",
      "נדל״ן פיזי ומוצרי הון פרטי",
      "דירוג לפי תשואה בעבר",
      "חלוקה אוטומטית של הכסף בין מטרות",
      "ביצוע פעולות: אין כאן קנייה, העברה או הגשת בקשה",
      "חשבון משתמש: אין כניסה, והמידע שלכם נשאר במכשיר",
    ],
  },
} as const;

/** Plain-Hebrew reasons a run can fail with, carried as `messageHe` on a failure result (copy.md 7.1, txh-limit). No engine message reaches the page. */
export const runFailure = {
  employerAboveTotal: "הפקדת המעסיק שהזנתם גבוהה מסך ההפקדה החודשית. בדקו שסכום ההפקדה כולל את חלק העובד וחלק המעסיק.",
  blocked: "החישוב הזה תלוי בשאלה פתוחה, ולכן האתר לא מחשב אותו.",
  figureNotUpdated: "אחד הנתונים בחישוב לא עודכן, ולכן האתר לא מחשב אותו.",
  generic: "האתר לא הצליח להריץ את החישוב עם הערכים שבהנחות.",
} as const;

export const system = {
  calcFailed: "האתר לא הצליח לחשב את הגרף. רעננו את העמוד ונסו שוב.",
  wentWrong: { title: "משהו השתבש", line: "האתר לא הצליח להציג את העמוד הזה. אפשר לרענן, או לחזור לעמוד הראשי.", home: "לעמוד הראשי", reload: "לרענן את העמוד" },
  /** A script on the page failed after it was drawn (components/failure-notice.tsx): figures may not follow what was changed since. */
  pageFailed: { title: "משהו בעמוד השתבש", line: "ייתכן שחלק מהמספרים כאן לא התעדכנו.", reload: "לרענן את העמוד", close: "סגירה" },
  /** A tool on the page failed on what it was given (components/tool-boundary.tsx): the rest of the page stands. */
  toolFailed: { title: "האתר לא הצליח לחשב את החלק הזה", line: "שאר העמוד לא נפגע.", reload: "לרענן את העמוד", resetFields: "לאפס את השדות" },
  notFound: { title: "העמוד הזה לא קיים. אולי הקישור ישן.", home: "לעמוד הראשי", search: "לחיפוש" },
  loading: "טוען…",
} as const;

/**
 * The line a link to a page shows when it is pasted in a chat (lib/page-meta.ts), for a page with no line of its own under its
 * title, and the lines made from a page's data. A page that has such a line (a guide's, the documents page's) gives that one.
 */
export const pagePreview = {
  companies: "בתי השקעות, חברות מנהלות ובנקים, ומה כל אחד מציע: גמל, השתלמות ופנסיה, קרנות, מסחר בניירות ערך ופיקדונות.",
  tracks: "כל המסלולים בכל החברות, מוצר אחר מוצר: ממוצע דמי הניהול, החשיפה, התשואה והכסף המנוהל, מנתוני רשות שוק ההון.",
  fees: "מזינים את העמלות של עסקה אחת, כמו שהיא, והאתר מראה מה היא גובה, על מה ומתי.",
  notFound: "בכתובת הזו אין עמוד באתר.",
  /** A company's or a bank's page, after its "מה יש ב…" (companyPage.whatsIn). */
  company: (whatsIn: string) => `${whatsIn}: המוצרים, התנאים והעמלות, עם מקור לכל מספר.`,
  /** A track's page: whose track it is, and in which product when the site knows it. */
  track: (company: string, product: string | null) =>
    `מסלול${product !== null && product !== "" ? ` ${inName(product)}` : ""} של ${company}: ממוצע דמי הניהול ובמה הכסף מושקע, מנתוני רשות שוק ההון.`,
  /** One of the rules page's five questions, with its line (rulesFront.shelves). */
  shelf: (line: string) => `חוקים וכללים: ${line}.`,
  /** A guide or an exposure page whose record has no line of its own. */
  guide: (name: string) => `מה זה ${name}, איך הכסף נכנס ויוצא, המס והעלויות.`,
} as const;

/** Hebrew names of the formulas a sheet names (method.md F-IDs); copy.md 3.8. */
export const formulaNames: Readonly<Record<string, string>> = {
  "A-06": "העלות בתוך הקרן: סכום כל מרכיביה",
  // a method assumption with a formula of its own: half of the spread a fund publishes, the cost of one exchange trade
  "A-08": "חצי ממרווח הקנייה והמכירה",
  "F-31": "ההטבה במס על הפקדה לפנסיה, לשכיר שהוא לא עמית מוטב",
  "F-32": "ההטבה במס על הפקדה לפנסיה, לעמית מוטב ולעצמאי",
  // blocked: the balance before the annuity, which needs the funds' conversion factors
  "F-49": "פנסיה מגיל הפרישה: הסכום בקופה לפני הקצבה",
  "F-53": "דמי הביטוח בקרן הפנסיה",
  "F-86": "טווח הריבית בפיקדון לשנה בבנקים",
  "F-97": "ההפקדות לקרן השתלמות מול התקרה",
  "F-98": "המס שמנוכה במשיכה מוקדמת, ומה שחוזר אחרי דוח",
  "F-03": "מדד המחירים לאורך התוכנית",
  "F-129": "שורות הקבלה, בלי להתחשב באינפלציה",
  "F-130": "מה שהאינפלציה מורידה",
  "F-132": "תשואת החלוקה ב־12 החודשים האחרונים, מהתשלומים והמחיר שהמנהל מפרסם",
  "F-131": "איזה חשבון הכי זול בכל סכום היום והפקדה חודשית, ואיפה חשבון אחר זול יותר בבירור",
  "F-05": "ההפקדות לאורך הזמן",
  "F-06": "ערך בהתחשב באינפלציה",
  "F-106": "סך ההפקדות במחירים של היום",
  "F-107": "מס על הדיבידנדים בתוך הקרן",
  "F-133": "מה שמדד נטו מנכה, והפיגור של הקרן ממנו",
  "F-134": "כמה כל חלק מזיז את המדד, ובכמה נקודות",
  "F-135": "הטווח של החשיפה למניות במסלולים בשם אחד",
  "F-137": "העלייה שצריך כדי לחזור אחרי ירידה",
  "F-109": "קנייה ביחידות שלמות, והכסף שמחכה ליחידה",
  "F-110": "התקופות של העסקה: מתי כל עמלה משתנה",
  "F-111": "על מה כל עמלה נגבית, ומה מצטבר יחד",
  "F-112": "הסכומים שהמחירים בעסקה מסמנים",
  "F-113": "מחיר שהוזן מול התקרה",
  "F-114": "המקרה שהעמלה נקראת בו",
  "F-115": "מחיר שמשתנה לפי הגודל, בכל גודל",
  "F-116": "הנחה מהמחיר",
  "F-117": "עמלה של צד שלישי",
  "F-121": "עמלה של קרן שהורדה לתקופה קצובה",
  "F-122": "העמלה שנגבתה בפועל בממוצע, לידיעה בלבד",
  "F-123": "העלות באחוזים מהסכום",
  "F-124": "הסכום שבו הסכומים הקבועים שווים לאחוזים",
  "F-125": "שנה ממש מתחת למדרגה וממש מעליה",
  "F-126": "חודש בלי פעולה ובלי החזקה",
  "F-127": "הפעולה שמכסה עמלה שמתקזזת",
  "F-128": "חשבון שהמחיר שלו לפי העסקה שלכם",
  "F-08": "חשבון הכסף חודש אחרי חודש",
  "F-09": "השווי במשיכה",
  "F-10": "העלות בתוך הקרן",
  "F-11": "דמי ניהול מהפקדה",
  "F-14": "דמי ניהול פיקדון ניירות ערך",
  "F-15": "דמי ניהול מחיסכון",
  "F-16": "דמי ניהול לחודש",
  "F-20": "מס על חלוקות מקרן או ממניה", // the brokerage guide's "while the money is in" step showed only this code
  "F-21": "מס על ריבית פיקדון",
  "F-22": "מס על ריבית תוכנית חיסכון",
  "F-23": "קרן כספית: המס בזמן ההחזקה",
  "F-24": "מס על דמי ניכיון במק״מ",
  "F-25": "מס על קופון באג״ח ממשלתית",
  "F-26": "מס על ריבית בעו״ש",
  "F-27": "קופת גמל: אין מס כל עוד הכסף בפנים",
  "F-40": "מס על רווח במכירת ניירות ערך",
  "F-41": "מס על ריבית שנצברה בפיקדון במשיכה",
  "F-46": "קרן השתלמות: המס במשיכה",
  "F-50": "חיסכון לכל ילד: המס במשיכה",
  "F-51": "ניהול אישי: המס במשיכה",
  "F-33": "הפקדה בלי הטבת מס",
  "F-43": "מס נוסף על הכנסה גבוהה",
  "F-44": "מס במשיכה מקופת גמל להשקעה",
  "F-42": "מגיל שישים: מדרגות המס המופחתות על הרווח", // the kupat gemel lehashkaa lump sum's tax from 60 opens on it
  "F-67": "הגרף בעמודי המדריך",
  // names for the formulas a sheet shows beside its id, so no sheet opens on a bare code
  "F-17": "דמי ניהול קבועים בחשבון",
  "F-18": "עמלה על ריבית ודיבידנד",
  "F-30": "הפקדה שעולה לכם אותו סכום נטו",
  "F-47": "קרן השתלמות: משיכה מוקדמת",
  "F-60": "מה עולה להשאיר כסף בעו״ש",
  "F-61": "כמה דמי הניהול עולים לאורך הזמן",
  "F-62": "האם כדאי להתמקח על דמי הניהול",
  "F-63": "עלות העמלות אצל הספק",
  "F-64": "השוואת כל המסלולים של גוף",
  "F-65": "קרנות חלופיות לאותה חשיפה",
  "F-66": "עלות המעבר לקרן אחרת",
  "F-68": "הממוצע שהרשות מפרסמת לסיווג",
  "F-72": "איחוד חשבונות",
  "F-80": "דירוג האפשרויות והשוואה ביניהן",
  "F-84": "שער חליפין מחושב משערי הבנק המרכזי האירופי",
  "F-85": "הריבית שהכי הרבה בנקים משלמים בעו״ש",
  "F-104": "ספירת תנאי השבירה בפיקדונות שנאספו",
  "F-108": "הריבית הגבוהה מבין ההצעות שהסכום פותח",
  "F-87": "החלק מנכסי המסלול שחשוף למניות",
  "F-88": "החלק מנכסי המסלול שחשוף למטבע חוץ",
  "F-99": "הנכסים של חברה במוצר: סכום הנכסים של המסלולים שלה",
  "F-100": "טווח דמי הניהול בקבוצה, וסדר הקבוצות לפי החשיפה למניות",
  "F-89": "כמה שינוי באחוז ממספר אחד משנה את מה שנשאר",
  "F-90": "מה נשאר בסוף כשכל מספר משתנה באותו אחוז",
  /** the index pages ("חישוב של האתר F-92" says nothing; an id stands beside words, never alone) */
  "F-91": "העלות לפי מי שגובה אותה: החשבון, הקרן והמדינה",
  "F-92": "חישוב הפער של הקרן מהמדד, לפי הדוחות שלה",
  "F-105": "דמי הניהול לפי התעריפונים של כל המנהלים",
  "F-93": "השינוי בשער הדולר מול השקל בשנים שעברו",
  "F-94": "עם נטרול מט״ח או בלי: ההפרש לפי שער הדולר",
  "F-95": "מה עשו הקרנות מכל סוג באותן שנים",
  "F-96": "הכסף בקרן השתלמות, שלב אחרי שלב",
  B3: "אפשרות שהכסף בה נעול עד סוף התקופה",
  /** Shown when a formula has no name above: no code in place of words. */
  _other: "חישוב של האתר",
};

/**
 * The key to each formula's symbols on its sheet: for
 * every formula docs/method.md writes as math ($`…`$), what each symbol stands for, its TeX as in the formula; and, when the entry has more
 * than one formula, a name for each, in the entry's order. `lib/formula-tex.test.ts` keeps this and method.md in step.
 */
export const formulaKeys: Readonly<Record<string, { readonly lines?: readonly string[]; readonly symbols: readonly (readonly [tex: string, words: string])[] }>> = {
  "F-05": {
    lines: ["כשההפקדה עולה עם האינפלציה, כך שבהתחשב בה היא קבועה", "כשההפקדה קבועה בשקלים"],
    symbols: [
      ["C_m", "ההפקדה בכל חודש, בשקלים של אותו חודש"],
      ["C", "ההפקדה החודשית בתוכנית, במחירים של היום"],
      ["I_m", "מדד המחירים באותו חודש, ביחס להיום (היום הוא 1)"],
    ],
  },
  "F-91": {
    symbols: [
      ["L_f", "שורה של החשבון בקבלה, עם החלק שלה במה שאף עמלה לבדה לא מסבירה"],
      ["\\ell_f", "מה שהעמלה בשורה גובה לבדה"],
      ["fees", "מה שהחשבון גובה, כל העמלות יחד"],
      ["S", "מה שכל עמלות החשבון גובות, כל אחת לבדה, יחד"],
    ],
  },
  "F-129": {
    lines: ["כל שורה בלי להתחשב באינפלציה", "ההפקדות, כל אחת בשקלים של החודש שלה", "השורות מצטרפות למה שנשאר אחרי החשבון והקרן, בלי להתחשב באינפלציה"],
    symbols: [
      ["Y^{nom}", "השורה בלי להתחשב באינפלציה"],
      ["Y", "אותה שורה בהתחשב באינפלציה"],
      ["I_T", "פי כמה המחירים משתנים עד סוף התוכנית"],
      ["D^{nom}", "סך ההפקדות, כל אחת בשקלים של החודש שבו היא מופקדת"],
      ["C_m", "ההפקדה בחודש m, בשקלים של אותו חודש"],
      ["X^{nom}", "ההפקדות עם התשואה בלבד, בלי להתחשב באינפלציה"],
      ["fees^{nom}", "מה שהחשבון גובה, בלי להתחשב באינפלציה"],
      ["W^{nom}", "מה שעשה הכסף שחיכה ליחידה שלמה, בלי להתחשב באינפלציה"],
      ["fund^{nom}", "מה שהקרן גובה, בלי להתחשב באינפלציה"],
      ["B^{nom}", "מה שנשאר אחרי החשבון והקרן, בלי להתחשב באינפלציה"],
    ],
  },
  "F-130": {
    lines: ["מה שהאינפלציה מורידה ממה שנשאר אחרי החשבון והקרן", "מה שנשאר אחרי החשבון והקרן, בהתחשב באינפלציה, פחות חלק המדינה, גם הוא בהתחשב באינפלציה"],
    symbols: [
      ["inflation", "מה שהאינפלציה מורידה ממה שנשאר אחרי החשבון והקרן"],
      ["B^{nom}", "מה שנשאר אחרי החשבון והקרן, בלי להתחשב באינפלציה"],
      ["B^{real}", "אותו סכום בהתחשב באינפלציה"],
      ["state", "חלק המדינה, בהתחשב באינפלציה"],
      ["V", "מה שנשאר, בהתחשב באינפלציה"],
    ],
  },
  "F-131": {
    lines: ["החשבון שמשאיר הכי הרבה, בכל סכום היום והפקדה חודשית", "כמה הוא לפני החשבון הבא, ביחס לסף התיקו: 0 כשהם שווים, 1 מהסף והלאה"],
    symbols: [
      ["p_1(a, m)", "החשבון שמשאיר הכי הרבה"],
      ["p_2", "החשבון הבא אחריו"],
      ["s(a, m)", "כמה הראשון לפני הבא: מתחת ל־1 הם בערך אותו דבר"],
      ["θ", "סף התיקו של האתר"],
      ["V^{real}_T", "מה שנשאר בסוף, אחרי העמלות והמס, בהתחשב באינפלציה"],
      ["a", "סכום היום"],
      ["m", "ההפקדה החודשית"],
      ["p", "חשבון ניירות ערך"],
      ["u", "הקרן שבקבלה"],
    ],
  },
  "F-106": {
    symbols: [
      ["P", "סך ההפקדות, במחירים של היום"],
      ["C_0", "הסכום שמפקידים היום"],
      ["C", "ההפקדה החודשית, במחירים של היום"],
      ["n", "מספר השנים"],
    ],
  },
  "F-107": {
    symbols: [
      ["w", "המס על הדיבידנדים בתוך הקרן, כחלק מהקרן בשנה"],
      ["\\rho_p", "שיעור המס על הדיבידנדים של חלק במדד, לקרן הזו"],
      ["y_p", "תשואת הדיבידנד של החלק במדד"],
      ["s_p", "משקל החלק במדד (1 במדד שכולו חלק אחד)"],
    ],
  },
  "F-133": {
    lines: ["מה שגרסת הנטו של המדד מנכה", "מה שהקרן עולה מעבר לדמי הניהול, כולל המס על הדיבידנדים בתוכה"],
    symbols: [
      ["D", "מה שגרסת הנטו של המדד מנכה מהדיבידנדים, כחלק מהמדד בשנה"],
      ["\\tau_p", "שיעור הניכוי של גרסת הנטו על הדיבידנדים של חלק במדד"],
      ["y_p", "תשואת הדיבידנד של החלק במדד"],
      ["s_p", "משקל החלק במדד"],
      ["s", "ממוצע הפיגור של הקרן אחרי גרסת הנטו, מעבר לדמי הניהול ולשכר הנאמן שגבתה"],
    ],
  },
  "F-06": {
    lines: ["סכום בהתחשב באינפלציה", "סכום שלא גדל, בסוף התקופה ובהתחשב באינפלציה", "מה שהופקד, בהתחשב באינפלציה"],
    symbols: [
      ["V", "סכום בשקלים של אותו חודש"],
      ["I_m", "מדד המחירים באותו חודש, ביחס להיום (היום הוא 1)"],
      ["I_T", "מדד המחירים בסוף התקופה, ביחס להיום"],
      ["P", "מה שהופקד, בהתחשב באינפלציה"],
      ["C_0", "הסכום שמפקידים היום"],
      ["C_m", "ההפקדה בכל חודש, בשקלים של אותו חודש"],
      ["T", "מספר החודשים בתוכנית"],
    ],
  },
  "F-60": {
    symbols: [
      ["M", "כמה עולה לכם בחודש להשאיר את הכסף בעו״ש"],
      ["B", "הסכום בעו״ש, בלי החלק שצריך להישאר זמין"],
      [String.raw`r_{\text{cc}}`, "הריבית השנתית בעו״ש, אחרי המס על הריבית"],
      [String.raw`r_{\text{alt}}`, "התשואה השנתית נטו באפשרות נזילה אחרת: קרן כספית, פיקדון לחודש או מק״מ"],
    ],
  },
  "F-84": {
    symbols: [
      ["S_c", "כמה שקלים עולה יחידה אחת של המטבע"],
      [String.raw`E_{\text{ILS}}`, "כמה שקלים שווה אירו אחד, לפי שער הייחוס של הבנק המרכזי האירופי"],
      ["E_c", "כמה יחידות של המטבע שווה אירו אחד, באותו יום"],
    ],
  },
  "F-135": {
    lines: ["החשיפה הנמוכה ביותר למניות במסלולים בשם הזה", "החשיפה הגבוהה ביותר"],
    symbols: [
      ["s_i", "החלק מנכסי המסלול שחשוף למניות, בכל מסלול בשם הזה"],
      ["low", "החשיפה הנמוכה ביותר"],
      ["high", "החשיפה הגבוהה ביותר"],
    ],
  },
  "F-87": {
    symbols: [
      ["s", "החלק מנכסי המסלול שחשוף למניות, באחוזים"],
      ["E", "הסכום שחשוף למניות, לפי דיווח המסלול לרשות שוק ההון"],
      ["A", "כל הנכסים של המסלול, באותו דיווח"],
    ],
  },
  "F-88": {
    symbols: [
      ["c", "החלק מנכסי המסלול שחשוף למטבע חוץ, באחוזים"],
      ["X", "הסכום שחשוף למטבע חוץ, לפי דיווח המסלול לרשות שוק ההון"],
      ["A", "כל הנכסים של המסלול, באותו דיווח"],
    ],
  },
  "F-93": {
    lines: ["שער הדולר בסוף כל חודש", "השינוי בשער בשנה קלנדרית", "השינוי הממוצע לשנה, בכל תקופה באורך התוכנית"],
    symbols: [
      ["r_t", "כמה שקלים עלה דולר אחד בסוף חודש"],
      [String.raw`\text{ILS}_t`, "כמה שקלים היה שווה אירו אחד באותו יום, לפי שער הייחוס של הבנק המרכזי האירופי"],
      [String.raw`\text{USD}_t`, "כמה דולרים היה שווה אירו אחד באותו יום"],
      [String.raw`r_{\text{Dec}(y)}`, "השער בסוף דצמבר של השנה"],
      [String.raw`r_{\text{Dec}(y-1)}`, "השער בסוף דצמבר של השנה הקודמת"],
      ["H", "מספר השנים בתוכנית"],
      ["r_{t+12H}", "השער בסוף התקופה, אחרי מספר השנים בתוכנית"],
    ],
  },
  "F-99": {
    symbols: [
      ["S", "הנכסים של החברה במוצר: הסכום של כל המסלולים שלה בו"],
      ["A_i", "הנכסים של מסלול אחד של החברה, בסוף החודש שדווח לרשות שוק ההון"],
    ],
  },
};

/**
 * What an engine flag means and what kind of catch it is for the reader (lib/reader-kind.ts), which picks the mark after the figure and the
 * chip over the line in its sheet: a kind in words, or a date the figure changes on, named by the rule figure whose start it is
 * (`RuleFigureRef`, the rule and its figure's key, as a slot names them), which the chip says.
 */
/** A rule's figure, by the rule's id and the figure's key in its record, as a slot `{RULE:key}` names it. */
export interface RuleFigureRef {
  readonly rule: string;
  readonly figure: string;
}

/**
 * A flag's words: its kind for the reader, its note (`text`), and `line`, what it does to the reader's money in one short sentence.
 */
export type FlagWords = (
  /**
   * `forms`: the other wordings of its text, by the flag's `Flag.form` (G-20's `unread`), each with the same line unless `formLines` gives
   * the wording a line of its own (G-23's `tax`, which says the other way from its own).
   */
  | { readonly kind: FlagKind; readonly line: string; readonly text: string; readonly forms?: Partial<Readonly<Record<FlagForm, string>>>; readonly formLines?: Partial<Readonly<Record<FlagForm, string>>> }
  /** `left`: where it is a flag about the account's cost, its words on a figure of what is left, which a lower cost raises (`SiteValue.costFlags`), and `leftLine` their line. */
  | { readonly kind: "date"; readonly on: RuleFigureRef; readonly line: string; readonly text: string; readonly left?: string; readonly leftLine?: string; readonly forms?: undefined }
) &
  FlagPlace;

/**
 * Where a card is said, where it is not by a mark on the figure it is raised on (design.md, "Say a catch only where it earns it"): `steps`,
 * only in the step-by-step explanation of the figure, by its `step` sentence where it has one (else the step's own words already say it);
 * `kept`, nowhere today, its words kept for a page that may need them. Either way the figure carries no mark for it.
 */
export type FlagPlace = { readonly said?: "steps" | "kept"; readonly step?: string };

/** What each engine flag means, in one line (method.md §12; copy.md 3.8), and its kind for the reader (`FlagWords`). */
export const flags: Readonly<Record<string, FlagWords>> = {
  // F-107 at TXF-16's rate, which a fund obtains only if it passes the treaty's limitation-on-benefits article (TXF OQ7, method G-33)
  // F-51, F-20: a US fund's dividends inside an IRA, withheld at the 30% with no treaty (TXF-13), since whether an exempt Israeli provident
  // fund is a resident the treaty's 25% reaches is open (TXK OQ7, TXK-18)
  "TXK-OQ7": { kind: "not-known", line: "יכול להישאר לכם יותר.", text: "יכול להישאר לכם יותר. החישוב הניח שארה״ב מנכה 30% מהדיבידנד של הקרן בתוך ה־IRA, השיעור למי שלא נהנה מאמנת המס. לא ברור אם קופת גמל ישראלית נהנית מהאמנה עם ארה״ב, שבה השיעור נמוך יותר, והאתר לא מצא על זה מסמך." },
  // F-12 at Interactive Israel's European minimum, 2.5 in the trade's currency, beside its collection sentence (BRK OQ25)
  "BRK-OQ25": { kind: "not-known", line: "עמלת המינימום בקנייה ובמכירה יכולה להיות בפועל שונה מזו שכאן.", text: "עמלת המינימום בקנייה ובמכירה יכולה להיות בפועל שונה מזו שכאן. היא חושבה לפי 2.5 במטבע העסקה, כלשון התעריפון. אותו עמוד אומר גם שהעמלה נגבית במטבע הראשי של הבורסה, ולא אומר איך זה מתיישב עם מינימום בעסקה בדולרים." },
  // F-107: a rate a country's treaty or law gives a fund, where it is not settled that this fund obtains it, or a region bounded only over
  // the countries the rule base has read (TXF OQ29, G-33, G-44)
  "TXF-OQ29": { kind: "not-known", line: "המס על הדיבידנדים בתוך הקרן יכול להיות בפועל שונה מזה שכאן.", text: "המס על הדיבידנדים בתוך הקרן יכול להיות בפועל שונה מזה שכאן. הוא חושב לפי שיעורי המס של המדינות שיש עליהן כלל באתר. לא סגור אם כל מדינה מקבלת את הבקשה של הקרן לשיעור מופחת, ובמדד שיש בו מדינות אחרות, יכול להיות להן שיעור אחר." },
  // F-107 (b) on an Israeli fund (TXF-57), a cell whose lower rate the fund may not obtain: the United States' treaty rate, which turns on
  // whether an exempt fund meets the treaty's resident test (TXS OQ24), and another country's, where no text read settles whether it gives
  // an Israeli fund a lower one (TXF OQ30); the run takes the lower rate on a claim cell and the domestic one on a starred cell, so the tax
  // can differ either way (method G-33 (1)). TXS-OQ24 shows this card (`flagSaidBy`).
  "TXF-OQ30": { kind: "not-known", line: "המס שמדינות זרות מנכות מהדיבידנדים בתוך הקרן יכול להיות שונה מזה שכאן, ולכן גם מה שיישאר לכם.", text: "המס שמדינות זרות מנכות מהדיבידנדים בתוך הקרן יכול להיות שונה מזה שכאן, ולכן גם מה שיישאר לכם. לא ידוע אם המדינות של החברות במדד נותנות לקרן ישראלית שיעור מופחת." },
  "TXF-OQ7": { kind: "not-known", line: "המס האמריקני על הדיבידנדים בתוך הקרן יכול להיות גבוה יותר, ויישאר לכם פחות.", text: "המס האמריקני על הדיבידנדים בתוך הקרן יכול להיות גבוה יותר, ויישאר לכם פחות. הוא חושב לפי השיעור שהאמנה בין ארצות הברית לאירלנד קובעת לקרן אירית, וקרן מקבלת אותו רק אם היא עומדת בתנאי האמנה. האתר לא יודע אם הקרן הזו עומדת בהם." },
  // F-04, method §13 (`acrossReadings`): a fund whose tax index the site does not know, run under both readings, beside a figure both give:
  // an Israeli fund whose foreign-investment status is not known (TXS-14, TXS OQ26) or a TASE foreign fund whose annex states no index and
  // whose documents the site did not read (TXF-04, TXF OQ10). TXF-OQ10 shows this card (`flagSaidBy`).
  // kept: a figure both readings give the same changes no choice, so no figure carries it (design.md)
  "TXS-OQ26": { said: "kept", kind: "not-known", line: "מס רווחי ההון כאן יוצא אותו דבר אם הרווח בקרן נמדד מול שער המטבע שלה או מול מדד המחירים לצרכן.", text: "מס רווחי ההון כאן יוצא אותו דבר אם הרווח בקרן נמדד מול שער המטבע שלה או מול מדד המחירים לצרכן. לא ידוע מול מה הוא נמדד בקרן הזו, והחישוב נעשה בשתי הדרכים." },
  // F-65, method §13 (`acrossReadings`): a fund bought on a line in another currency than its index's, run under both readings of TXF OQ34
  // (TXF-03), beside a figure both give.
  // kept: a figure both readings give the same changes no choice, so no figure carries it (design.md)
  "TXF-OQ34": { said: "kept", kind: "not-known", line: "מס רווחי ההון כאן יוצא אותו דבר אם הרווח בקרן נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע שהמדד מחושב בו.", text: "מס רווחי ההון כאן יוצא אותו דבר אם הרווח בקרן נמדד מול שער המטבע שבו היא נקנית או מול שער המטבע שהמדד מחושב בו. לא ידוע מול מה הוא נמדד בקרן הזו, והחישוב נעשה בשתי הדרכים." },
  "G-14": { kind: "not-known", line: "בפועל יכול להישאר לכם פחות.", text: "בפועל יכול להישאר לכם פחות. הקופה מורידה מהכסף גם הוצאות ישירות, בנוסף לדמי הניהול, וההוצאות של המסלול עוד לא נאספו ולא נכללו בחישוב." },
  // an open reading every reading of which gave the same run (method §13, `acrossReadings`), at a falling CPI: F-119's brackets and frozen
  // amounts (TXG-09, TXG OQ17) or F-120's KGL-03 ceiling (KGL OQ15), each under the same three readings (open-readings.ts `fallReadings`).
  // KGL-OQ15 shows this card (`flagSaidBy`).
  // kept: a sum every reading gives alike changes no choice; the guides' timelines have no step-by-step that takes a flag's line
  "TXG-OQ17": { said: "kept", kind: "not-known", line: "באינפלציה שלילית הסכום כאן לא תלוי בשאלה שהחוק משאיר פתוחה.", text: "באינפלציה שלילית הסכום כאן לא תלוי בשאלה שהחוק משאיר פתוחה. החוק לא אומר מה ירידה של המדד עושה לסכומים בחוק שעולים איתו: אם הם יורדים, נשארים כמו שהיו, או שהירידה מתקזזת מעלייה מאוחרת יותר. החישוב נעשה בכל אחת מהדרכים, ובכולן יצא אותו סכום." },
  // A-30: a yearly cap on deposits reached in the run date's tax year, which the run starts with nothing deposited (method F-01)
  "A-30": { kind: "assumption", line: "אם כבר הפקדתם השנה, נשאר לכם להפקיד עד סוף השנה פחות ממה שבחישוב.", text: "אם כבר הפקדתם השנה, נשאר לכם להפקיד עד סוף השנה פחות ממה שבחישוב. הפקדות שכבר עשיתם השנה נספרות בתקרה השנתית ומקטינות אותה, והחישוב מתחיל כאילו לא הפקדתם עוד מתחילת השנה." },
  "G-16": { kind: "assumption", line: "הסכום כאן יכול להיות גבוה ממה שאפשר למשוך בסוף התקופה.", text: "הסכום כאן יכול להיות גבוה ממה שאפשר למשוך בסוף התקופה. יש אז כסף בפיקדון שעוד לא הסתיים, והחישוב מחשיב אותו כאילו הסתיים באותו יום, עם הריבית שנצברה עד אז, ולא מחשב שבירת פיקדון. בפיקדון שאי אפשר לשבור, הכסף משתחרר רק כשהפיקדון מסתיים או בתחנת יציאה." }, // F-41: the run prices a piece inside its term at the horizon as matured and prices no break; an unlinked piece at an exit point takes G-34 instead (method G-16)
  "G-34": { kind: "assumption", line: "הסכום שמקבלים יכול להיות שונה מהסכום כאן, כי בסוף התקופה יש כסף בפיקדון שעוד לא הסתיים, והחישוב מניח שמושכים אותו אז בתחנת יציאה עם כל הריבית שנצברה.", text: "הסכום שמקבלים יכול להיות שונה מהסכום כאן, כי בסוף התקופה יש כסף בפיקדון שעוד לא הסתיים, והחישוב מניח שמושכים אותו אז בתחנת יציאה עם כל הריבית שנצברה. תחנת יציאה היא מועד שבו אפשר למשוך בלי לשבור את הפיקדון, אבל מה משלמים בה, ואם צריך להודיע מראש, קובע כל בנק בתנאי הפיקדון." }, // F-41: an unlinked piece at an exit point on the last day is priced with interest to date; it can be withdrawn there without a break (BANK-27); what an exit point pays and the notice it needs are each product's terms, not in the records, and a product may pay less or more (BANK OQ20, method G-34)
  // said under the receipt's tax line (`step`): every option's tax is the tax after the annual return, so it changes no choice (design.md)
  "G-21": { said: "steps", step: "זה המס אחרי הדוח השנתי.", kind: "assumption", line: "מה שמנוכה במקור יכול להיות שונה מהמס כאן, שהוא המס אחרי הדוח השנתי.", text: "מה שמנוכה במקור יכול להיות שונה מהמס כאן, שהוא המס אחרי הדוח השנתי. חלק מהמס, או החזר של חלק ממנו, מוסדר רק בדוח השנתי." },
  "PF-13": { kind: "assumption", line: "ההנחה בדמי הניהול יכולה להסתיים מוקדם יותר, {PF-14:months_after_deposits_stop} אחרי שההפקדות נפסקות או כשמושכים או מעבירים כסף, ואז יישאר לכם פחות.", text: "ההנחה בדמי הניהול יכולה להסתיים מוקדם יותר, {PF-14:months_after_deposits_stop} אחרי שההפקדות נפסקות או כשמושכים או מעבירים כסף, ואז יישאר לכם פחות. בחישוב היא נמשכת {PF-13:min_discount_years}, התקופה הקצרה ביותר שחוזר רשות שוק ההון מתיר, גם אם החברה כתבה תקופה קצרה יותר." },
  // D87, now the cautious reading (guidelines/research.md step 6): one deposit and no more, the run ends the discount after six months (PF OQ18)
  "PF-OQ18": { kind: "reading", line: "ייתכן שההנחה בדמי הניהול תימשך, ויישאר לכם יותר.", text: "ייתכן שההנחה בדמי הניהול תימשך, ויישאר לכם יותר. בחישוב היא מסתיימת {PF-14:months_after_deposits_stop} אחרי ההפקדה, כי חוזר של רשות שוק ההון מתיר להעלות דמי ניהול {PF-14:months_after_deposits_stop} אחרי שההפקדות נפסקות. האתר לא מצא אם זה חל על מי שהפקיד פעם אחת בלבד." },
  // the relief on a deposit (F-30 to F-33's credit and deductions, TXH-05's deduction, F-97's year grossed up) is valued against the year's tax
  // at the brackets, with no credit points taken off (TXP-01, TXP OQ20); credit points come off that same tax (TXG-05), and the site values the
  // relief at most at the tax that is left (for a credit, TXP OQ20's cautious reading), so the relief can be lower. Raised where the 2¼ points
  // TXG-36 counts for a resident (s.34, s.36) would lower the figure by P-01; a person with more points can lose more. `tax`: the points the
  // tax on the person's income leaves unused come off the year's whole tax, the tax a run charges included (TXG-05), so it can be lower; tax
  // withheld without them comes back through a return or form 0135 (TXG-25), and payroll gives them month by month (TXG-36), so F-52's
  // salary tax is withheld without them only where they were not given; raised where they would leave P-01 more (method G-23)
  "G-23": {
    kind: "assumption",
    line: "ההטבה במס כאן יכולה להיות נמוכה יותר.",
    text: "ההטבה במס כאן יכולה להיות נמוכה יותר. בחישוב של האתר ההטבה לא גדולה מהמס שלכם, והוא חישב את המס בלי {TXG-36:resident_points} נקודות זיכוי ועוד {TXG-36:travel_points} נקודה בעד נסיעה, שנספרות בחישוב המס של תושב ישראל. עם נקודות נוספות, למשל לאישה או בעד ילדים, היא יכולה לרדת עוד, והאתר לא יודע כמה נקודות יש לכם.",
    forms: { tax: "המס כאן יכול להיות נמוך יותר, ויישאר לכם יותר. האתר חישב אותו בלי {TXG-36:resident_points} נקודות זיכוי ועוד {TXG-36:travel_points} נקודה בעד נסיעה, שנספרות בחישוב המס של תושב ישראל, ומה שהמס על שאר ההכנסה שלכם לא ניצל מהן יכול לרדת גם מהמס כאן. האתר לא יודע כמה נקודות יש לכם, ואת המס שכבר נוכה במקור בלי הנקודות האלה אפשר לקבל בחזרה בדוח שנתי או בבקשה להחזר מס בטופס 0135." },
    formLines: { tax: "המס כאן יכול להיות נמוך יותר, ויישאר לכם יותר." },
  },
  // F-31, F-32: the s.45A credit is capped at the year's tax, the rest lost on the cautious reading (TXP-01, TXP OQ20); that tax leaves out
  // credit points, which G-23 says (method G-23). `floor`: only the relief at the 2¼-point floor is capped, so the figure counts the whole
  // credit and only G-23's possible fall rests on the reading; on a reading that refunds or carries the part above the tax, the credit at the
  // floor would not fall (method G-23 (a), `ReliefReading.atFloor`)
  "TXP-OQ20": {
    kind: "reading",
    line: "החלק של הזיכוי שמעל המס שלכם באותה שנה לא נספר כאן, ואם החוק מחזיר אותו, תקבלו יותר.",
    text: "החלק של הזיכוי שמעל המס שלכם באותה שנה לא נספר כאן, ואם החוק מחזיר אותו, תקבלו יותר. הזיכוי נספר עד גובה מס ההכנסה שלכם באותה שנה. האתר לא מצא חוק שמחזיר את החלק שמעל המס או מעביר אותו לשנים הבאות.",
    forms: { floor: "אם החוק מחזיר את החלק של הזיכוי שמעל המס, ההטבה כאן יורדת פחות, או לא יורדת בכלל. הסכום כאן כולל את כל הזיכוי, אבל עם נקודות הזיכוי שלכם המס יכול להיות נמוך מהזיכוי. האתר לא מצא חוק שמחזיר את החלק שמעל המס או מעביר אותו לשנים הבאות, ולכן חישב שהחלק הזה הולך לאיבוד." },
    formLines: { floor: "אם החוק מחזיר את החלק של הזיכוי שמעל המס, ההטבה כאן יורדת פחות, או לא יורדת בכלל." },
  },
  "CS-18": { kind: "assumption", line: "דמי הניהול אחרי גיל עשרים ואחת יכולים להיות נמוכים יותר, ואז יישאר לכם יותר.", text: "דמי הניהול אחרי גיל עשרים ואחת יכולים להיות נמוכים יותר, ואז יישאר לכם יותר. הם חושבו לפי התקרה שבתקנות, ובקופה שלכם השיעור יכול להיות נמוך ממנה." }, // the child-savings fee after 21 runs on CS-18's cap unless the person enters a rate (F-54)
  "TXK-06": { kind: "assumption", line: "מי שמגיש דוח שנתי או בקשת החזר מס יכול לקבל חלק מהמס כאן בחזרה.", text: "מי שמגיש דוח שנתי או בקשת החזר מס יכול לקבל חלק מהמס כאן בחזרה. המס כאן הוא מה שהחברה המנהלת מנכה במקור, {TXK-26:withholding_on_gains} מהרווח הריאלי, כי בחישוב הזה לא מגישים דוח או בקשה. למי שמלאו לו {TXG-04:age} מדרגות המס המופחתות חלות קודם על הרווח." }, // F-44 applies the brackets (F-42); the flag marks only a run with the refund not claimed (A-14 off). The manager withholds 25% of the gains (TXK-26, Tax Authority file 856), so the flat rate is what is withheld, not an upper bound
  "TXK-26": { kind: "assumption", line: "בלי דוח שנתי או בקשת החזר מס, המס יכול להיות גבוה מהסכום כאן, שהוא המס אחרי ההחזר.", text: "בלי דוח שנתי או בקשת החזר מס, המס יכול להיות גבוה מהסכום כאן, שהוא המס אחרי ההחזר. החברה המנהלת מנכה במקור {TXK-26:withholding_on_gains} מהרווח הריאלי. למי שמלאו לו {TXG-04:age} מדרגות המס המופחתות חלות קודם, ועל חלק הרווח שהמדרגה שלו נמוכה מזה מקבלים את ההפרש בחזרה אחרי הדוח." }, // the kupat gemel lehashkaa exit from 60 settles against the manager's withholding (TXK-26), not G-21 (a bank's or TASE member's withholding). That withholding is 25% of the gains (Tax Authority file 856), the maximum rate of TXK-06, so no part is above it
  "BANK-35": { kind: "date", line: "מ{BANK-35:account_fee_up_to_2_actions.from} אפשר לשלם פחות מהסכום כאן.", leftLine: "מ{BANK-35:account_fee_up_to_2_actions.from} יכול להישאר לכם יותר, כי אפשר לשלם פחות על חשבון העו״ש.", on: { rule: "BANK-35", figure: "account_fee_up_to_2_actions" }, left: "מ{BANK-35:account_fee_up_to_2_actions.from} יכול להישאר לכם יותר, כי אפשר לשלם פחות על חשבון העו״ש. צו של נגיד בנק ישראל קובע אז תקרה לדמי הניהול של חשבון עו״ש לפי מספר הפעולות בחודש, ובחשבון עם עד שתי פעולות בחודש היא נמוכה ממה שהחישוב סופר בחודש על ״חשבון עובר ושב בבנק״. האתר לא מצא בכללים שקרא אם קנייה חודשית של ניירות ערך, או ההעברה שמשלמת עליה, נספרת כפעולה, ולכן החישוב לא מחיל את התקרה.", text: "מ{BANK-35:account_fee_up_to_2_actions.from} אפשר לשלם פחות מהסכום כאן. צו של נגיד בנק ישראל קובע אז תקרה לדמי הניהול של חשבון עו״ש לפי מספר הפעולות בחודש, ובחשבון עם עד שתי פעולות בחודש היא נמוכה ממה שנספר כאן בחודש על ״חשבון עובר ושב בבנק״. האתר לא מצא בכללים שקרא אם קנייה חודשית של ניירות ערך, או ההעברה שמשלמת עליה, נספרת כפעולה, ולכן החישוב לא מחיל את התקרה." }, // D64: F-102 keeps the prices for the whole plan; the indices page flags the first month from the cap's start charged above the cap for 0 to 2 actions, the fee page a year of holding in a period that reaches it, where the deal's current accounts together are above it; a cap with no start reads "מהיום" (`provenance.fromNoDate`)
  "G-32": { kind: "not-known", line: "ייתכן שהמס כאן מעט גבוה מדי, ויישאר לכם מעט יותר.", text: "ייתכן שהמס כאן מעט גבוה מדי, ויישאר לכם מעט יותר. על כל דיבידנד נגבה סכום בשביל הגוף ששומר את ניירות הערך בחו״ל, והחישוב לא הפחית אותו מהרווח במכירה. החוק מפחית מהרווח את דמי המשמרת של שנת המכירה, ולא ברור אם גם הסכום הזה נחשב דמי משמרת." }, // D67: F-103 stays out of the sale gain; the engine flags a charge in the exit tax year (method G-32)
  // F-49 (method G-03): the balance at the horizon is not the annuity it pays (PEN-28); the annuity and its exempt part need each fund's
  // conversion factors, not collected (PEN OQ7; TXP-14 to TXP-17), so none is computed; the part above the minimum annuity may be commuted
  // (PEN-28, TXA-20). PEN-OQ7 shows this card (`flagSaidBy`).
  "G-03": { kind: "not-known", line: "זה הסכום שיצטבר בקופה, לא הקצבה שתקבלו ממנו.", text: "זה הסכום שיצטבר בקופה, לא הקצבה שתקבלו ממנו. כמה תהיה הקצבה, וכמה ממנה פטור ממס, תלוי במקדמי ההמרה של הקרן, ואין כאן חישוב שלה. את החלק של הקצבה שמעל סכום הקצבה המזערי אפשר גם להוון לסכום חד־פעמי." },
  // A-17 entered, the tables not collected (method G-12)
  "G-12": { kind: "assumption", line: "דמי הביטוח בקרן הפנסיה כאן הם האחוז שהזנתם, ולא של קרן מסוימת.", text: "דמי הביטוח בקרן הפנסיה כאן הם האחוז שהזנתם, ולא של קרן מסוימת. הטבלאות של דמי הביטוח בכל קרן עוד לא נאספו." },
  // F-32 leaves out TXP-07's extra credit and TXP-08's enlarged deduction (method G-13); flagged for a self-employed person and from 50
  "G-13": { kind: "not-known", line: "ההטבה במס יכולה להיות גבוהה יותר, אם חלה עליכם אחת משתי הטבות שהחישוב לא כולל.", text: "ההטבה במס יכולה להיות גבוהה יותר, אם חלה עליכם אחת משתי הטבות שהחישוב לא כולל. האחת זיכוי נוסף לעצמאי, שחל בתנאים מסוימים, והשנייה ניכוי מוגדל מגיל 50." },
  // F-24 charges TXI-11's 15% on the makam discount, interest on an unlinked asset (method G-09)
  // said by the makam guide's tax line, which names the rate where it applies it (the makam's `taxBase` lines)
  "G-09": { said: "steps", kind: "assumption", line: "המס על דמי הניכיון במק״ם חושב לפי 15%, השיעור שבחוק על ריבית מנכס לא צמוד.", text: "המס על דמי הניכיון במק״ם חושב לפי 15%, השיעור שבחוק על ריבית מנכס לא צמוד." },
  // F-25 leaves out the accrued interest a purchase between coupon dates pays, a payment the method assumes; its tax is open (TXI OQ5, method G-10)
  "G-10": { kind: "not-known", line: "הסכום כאן לא כולל את הריבית שהצטברה מאז התשלום הקודם.", text: "הסכום כאן לא כולל את הריבית שהצטברה מאז התשלום הקודם. כשקונים אג״ח בין שני מועדי תשלום של ריבית, האתר מניח שמשלמים אותה גם למוכר. לא ברור איך הסכום הזה ממוסה." },
  // F-40 takes the real gain at no less than zero and carries no loss; F-25 sets a government bond's loss at the sale, and at the sales that pay
  // its fees, against the same bond's coupons of that year (TXI-17 (a)) and carries the rest nowhere; F-08 step 5 leaves a year's loss on the
  // sales that pay a holding's fees unused; F-24 sets a makam year's loss against no discount (TXI OQ22) and carries it nowhere, so the year
  // with the loss may not be the exit's. What the loss could lower: gains and securities' interest of its year, or later gains through a
  // return (TXS-17, TXS-18) (method G-07)
  "G-07": { kind: "not-known", line: "יכול להיות שהמס כאן גבוה מדי.", text: "יכול להיות שהמס כאן גבוה מדי, כי באחת משנות החישוב יש הפסד ממכירה שהחישוב לא קיזז. הפסד כזה אפשר לקזז מרווחים אחרים שלכם באותה שנה, או להעביר לשנים הבאות אם מגישים דוח שנתי. החישוב לא עושה את זה, ולכן ההפסד לא מוריד כאן את המס." },
  // a loss carried from an earlier leg offset the gain (TXS-18; circular 10/2025 s.4.3: a return for both years)
  "TXS-18": { kind: "assumption", line: "בלי דוח שנתי לשנה שבה היה ההפסד ולשנה שבה מקזזים אותו, המס יכול להיות גבוה מהסכום כאן.", text: "בלי דוח שנתי לשנה שבה היה ההפסד ולשנה שבה מקזזים אותו, המס יכול להיות גבוה מהסכום כאן. החישוב קיזז מהרווח הפסד משנים קודמות, והפסד כזה עובר לשנים הבאות רק אם הגשתם דוח שנתי לשתי השנים." },
  // F-09, F-24, F-25 at a withholding house: the purchase and sale commissions and the exit year's custody and account fees its own
  // documents do not say it counts are left out of the gain, the cautious reading of TXS OQ12. Whether the withholder counts the transaction
  // commissions is not settled: the chain of references to s.88 has a gap at the repealed s.105יא and no Tax Authority text says it (TXS-06,
  // TXS OQ12 (a)); the fees it deducts only with the Director's approval, not found (reg. 8, TXS OQ12 (b)). `{amount}` is the run's bound, what the run could leave more (a makam's is a difference in what is left, the others' in the
  // tax, which the money left moves by), raised only from P-01 of what is left (method G-20). `unread`: the house's documents were not read
  // for it, or the account was typed by hand (`Flag.form`)
  "G-20": {
    kind: "not-known",
    line: "יכול להישאר לכם יותר, כי החישוב לא הוריד מהרווח עמלות ודמי ניהול חשבון.",
    text: "יכול להישאר לכם יותר{amount}, כי החישוב לא הוריד מהרווח עמלות, דמי משמרת ודמי ניהול חשבון שהאתר לא מצא במסמכים של החברה שהיא מורידה כשהיא מנכה את המס. החוק לא אומר בבירור אם מי שמנכה את המס צריך להוריד מהרווח את עמלות הקנייה והמכירה, והאתר לא מצא מסמך של רשות המסים שאומר את זה. את דמי המשמרת ודמי ניהול החשבון התקנות מאפשרות לו להוריד רק באישור של רשות המסים, והאתר לא מצא אישור כזה.",
    forms: { unread: "יכול להישאר לכם יותר{amount}, כי החישוב לא הוריד מהרווח עמלות, דמי משמרת ודמי ניהול חשבון, והאתר לא בדק אם החברה מורידה אותם כשהיא מנכה את המס. החוק לא אומר בבירור אם מי שמנכה את המס צריך להוריד מהרווח את עמלות הקנייה והמכירה, והאתר לא מצא מסמך של רשות המסים שאומר את זה. את דמי המשמרת ודמי ניהול החשבון התקנות מאפשרות לו להוריד רק באישור של רשות המסים, והאתר לא מצא אישור כזה." },
  },
  // F-24: a makam held to redemption, its discount taxed as interest (TXI-11) with the purchase and redemption commissions left out; whether a
  // commission lowers that discount is TXI open question 21 (method G-39)
  "G-39": { kind: "not-known", line: "יכול להישאר לכם יותר, כי המס על דמי הניכיון של המק״ם חושב בלי להפחית מהם את עמלות הקנייה והפדיון.", text: "יכול להישאר לכם יותר, כי המס על דמי הניכיון של המק״ם חושב בלי להפחית מהם את עמלות הקנייה והפדיון. האתר לא מצא במקורות אם עמלה מקטינה את דמי הניכיון החייבים במס." },
  // F-120 at a falling CPI: a figure linked to the CPI every 1 January, of a rule no open reading covers, has no reading (method G-38); the
  // timeline's band shows this beside the rule the run stopped on (CS-03 on the child savings guides)
  "G-38": { kind: "not-known", line: "כשהאינפלציה בחישוב שלילית, אין חישוב לשנים שאחרי השנה הראשונה.", text: "כשהאינפלציה בחישוב שלילית, אין חישוב לשנים שאחרי השנה הראשונה. הסכום של הכלל הזה מתעדכן בכל 1 בינואר לפי עליית המדד, והאתר לא מצא במקורות מה קורה לו כשהמדד יורד, ואין לו הנחה משלו." },
  // F-21, F-22, F-24, F-25, F-26 at a rate below zero: the rule base holds no rule for the tax on interest below zero (method G-41);
  // the timeline's band shows this beside the rule that would tax the interest, for a negative rate kept on the device or imported
  "G-41": { kind: "not-known", line: "אין חישוב לריבית מתחת לאפס, ואפשר להזין ריבית מ־0% ומעלה.", text: "אין חישוב לריבית מתחת לאפס, ואפשר להזין ריבית מ־0% ומעלה. האתר לא מצא בכללים שקרא איך ממוסה ריבית כזו." },
  // F-22 for a savings plan whose terms are not read as paying out at the plan's end: the run locks each monthly deposit on its own, the
  // method's convention (method G-42, BANK OQ12); the sheet of a figure that rests on it says so
  "G-42": { kind: "assumption", line: "בתוכנית עצמה הכסף יכול להשתחרר במועדים אחרים מאלה שבחישוב.", text: "בתוכנית עצמה הכסף יכול להשתחרר במועדים אחרים מאלה שבחישוב. החישוב נועל כל הפקדה חודשית לבדה, לתקופת התוכנית מהיום שהופקדה, אבל כל בנק קובע את זה בתנאי התוכניות שלו, ובחלק מהתוכניות זה אחרת." },
  // F-20: a distribution at a foreign broker is not withheld in Israel; its advance is due by 30 April after the tax year (TXF-21), and the run charges it in the month
  "TXF-21": { kind: "assumption", line: "את המס על דיבידנד או ריבית שהקרן מחלקת משלמים בפועל מאוחר יותר ממה שבחישוב, עד 30 באפריל של השנה שאחרי.", text: "את המס על דיבידנד או ריבית שהקרן מחלקת משלמים בפועל מאוחר יותר ממה שבחישוב, עד 30 באפריל של השנה שאחרי. בבית השקעות בחו״ל לא מנכים אותו בישראל, ומשלמים אותו בעצמכם במקדמה. החישוב מחשיב אותו כאילו שולם כבר בחודש החלוקה." },
  // F-09: a sale at a foreign broker is not withheld in Israel; the gain is reported with an advance by 31 July and 31 January, and a return is due (TXF-22); the run charges it in the month of the sale
  "TXF-22": { kind: "assumption", line: "את מס רווחי ההון משלמים בפועל מאוחר יותר ממה שבחישוב, שמחשיב אותו כאילו שולם כבר בחודש המכירה.", text: "את מס רווחי ההון משלמים בפועל מאוחר יותר ממה שבחישוב, שמחשיב אותו כאילו שולם כבר בחודש המכירה. בבית השקעות בחו״ל לא מנכים אותו בישראל, וחייבים להגיש דוח שנתי. מדווחים על הרווח ומשלמים מקדמה בעצמכם: עד 31 ביולי על מכירות של ינואר עד יוני, ועד 31 בינואר על מכירות של יולי עד דצמבר." },
  // F-107: US-situs holdings above TXF-27's filing threshold; for a fund organised as a trust, US situs is TXF-27's reading with its gaps stated; Israel has no estate tax treaty with the United States
  "TXF-27": { kind: "not-known", line: "העיזבון שלכם עשוי לשלם לארצות הברית מס עיזבון, שהחישוב לא כולל, ולישראל אין איתה אמנה על מס עיזבון.", text: "העיזבון שלכם עשוי לשלם לארצות הברית מס עיזבון, שהחישוב לא כולל, ולישראל אין איתה אמנה על מס עיזבון. ההחזקה בקרן אמריקנית עוברת כאן את הסף שמעליו עיזבון של מי שלא אזרח ארצות הברית ולא תושב בה חייב בדיווח לרשויות המס שם. בקרן שהתאגדה כנאמנות ולא כחברה זו קריאה של האתר שיש בה פערים: לא נמצא טקסט שקובע שקרן כזו נחשבת חברה אמריקנית לעניין מס העיזבון." },
  // F-44: a kupat gemel lehashkaa balance already held whose gain is not known; the annual report states no tax a withdrawal would bear (PF-36)
  "PF-36": { kind: "not-known", line: "ייתכן שיישאר לכם פחות: המס במשיכה לא חושב.", text: "ייתכן שיישאר לכם פחות: המס במשיכה לא חושב. בכסף שכבר נמצא בקופה צריך לדעת כמה ממנו הוא רווח, והאתר לא יודע את זה. גם הדוח השנתי של הקופה לא מראה את המס שיחול במשיכה." },
  // F-30 between the two sides of TXP-03's threshold: the run deposits up to it as a beneficiary member
  "TXP-03": { kind: "assumption", line: "הטבת המס שלכם יכולה להיות שונה מזו שכאן.", text: "הטבת המס שלכם יכולה להיות שונה מזו שכאן. ההפקדות שלכם בשנה קרובות לסף שמעליו אתם עמית מוטב, 16% מהשכר הממוצע במשק, והטבת המס שונה משני צדי הסף. החישוב לוקח הפקדה בדיוק עד הסף, עם ההטבה של עמית מוטב." },
  // the comprehensive fund's monthly deposit ceiling (PEN-08); routing the excess to the general fund (PEN-10) is not modelled
  "PEN-08": { kind: "not-known", line: "חלק מההפקדה החודשית יעבור בפועל לקרן אחרת, והחישוב לא כולל את זה.", text: "חלק מההפקדה החודשית יעבור בפועל לקרן אחרת, והחישוב לא כולל את זה. ההפקדה עוברת את תקרת ההפקדה לקרן פנסיה מקיפה, והחלק שמעל התקרה עובר לקרן פנסיה כללית של אותה חברה." },
  // F-47 charges income tax only on gains taxed at the brackets (TXG-27, TXG OQ2(b); method G-27)
  "G-27": { kind: "not-known", line: "ייתכן שיישאר לכם פחות.", text: "ייתכן שיישאר לכם פחות. על רווח שנמשך לפני הזמן וממוסה לפי מדרגות המס עשויים לחול גם ביטוח לאומי ומס בריאות, והחישוב כולל רק את מס ההכנסה." },
  // F-50's bank route runs on the rate entered (A-26); the Ministry of Finance's dataset holds each bank's rates (CS-23)
  "CS-23": { kind: "assumption", line: "הריבית בחיסכון בבנק היא הריבית שהזנתם.", text: "הריבית בחיסכון בבנק היא הריבית שהזנתם. הריביות של כל הבנקים מתפרסמות במאגר הנתונים של משרד האוצר, ומתעדכנות בערך כל יומיים." },
  // compare and the indices page: the foreign funds traded abroad (G-29), a fee on distributions (F-18)
  "G-29": { kind: "not-known", line: "לא כל הקרנות הזרות שנסחרות בחו״ל מושוות כאן אחת־אחת.", text: "לא כל הקרנות הזרות שנסחרות בחו״ל מושוות כאן אחת־אחת. אין להן רשימה מלאה, ולכן האתר משווה רק את אלה שאסף, והשאר הן שורה אחת." },
  "F-18": { kind: "not-known", line: "בפועל יכול להישאר לכם פחות.", text: "בפועל יכול להישאר לכם פחות. העמלה על חלוקת רווחים לא נכללה בחישוב." },
  "TXP-11": { kind: "not-known", line: "בפועל תשלמו יותר מס הכנסה ממה שבחישוב.", text: "בפועל תשלמו יותר מס הכנסה ממה שבחישוב. הפקדת המעסיק לפיצויים עוברת את תקרת הפיצויים, שחלה על כל חודש בנפרד, והחלק שמעל התקרה הוא הכנסת עבודה כבר במועד ההפקדה. החישוב לא כולל את המס עליו." }, // the monthly test is circular 4/2019 s.2.1.1 (TXP-11); the engine flag had been the open question
};

/**
 * A flag whose card is another flag's, by its code: the engine raises both, each named by the method, and the reader sees the one card
 * wherever either is raised, once where both are (design.md, "Each thing is said once on a page"; `flagCard`).
 */
export const flagSaidBy: Readonly<Record<string, string>> = {
  "PEN-OQ7": "G-03",
  "KGL-OQ15": "TXG-OQ17",
  "TXF-OQ10": "TXS-OQ26",
  "TXS-OQ24": "TXF-OQ30",
};

/** The code whose card (`flags`) a flag shows: its own, or the one that says it (`flagSaidBy`). */
export const flagCard = (code: string): string => flagSaidBy[code] ?? code;

/** Labels of the values a computation reads, shown in the number sheet (copy.md 3.8 "ערכים שנכנסו לחישוב"). */
export const computedInputs = {
  /** Hebrew names for the input keys the engine and the site's lifts write in English; a key not here (already Hebrew) is shown as written */
  names: {
    amount: "הסכום שנבדק",
    stock_market_exposure: "החשיפה לשוק המניות",
    foreign_currency_exposure: "החשיפה למטבע חוץ",
    total_assets: "סך נכסי המסלול",
    rate: "הריבית שהוצעה",
    baseline: "הריבית בעו״ש",
    balance: "היתרה",
    keep: "מה שחייב להישאר זמין",
    fee: "סוג דמי הניהול",
    fund_classification: "סיווג הקרן",
    specialization: "התמחות",
    period: "התקופה",
    count: "מספר המסלולים",
    statistic: "סוג הממוצע",
    real_value_without_fee: "הערך בהתחשב באינפלציה, בלי העמלה",
    real_value_with_fees: "הערך בהתחשב באינפלציה, עם העמלות",
    real_value_without_fees: "הערך בהתחשב באינפלציה, בלי העמלות",
    real_value_at_new_rate: "הערך בהתחשב באינפלציה, בשיעור החדש",
    real_value_without_provider_fees: "הערך בהתחשב באינפלציה, בלי עמלות הספק",
    real_value_with_provider_fees: "הערך בהתחשב באינפלציה, עם עמלות הספק",
    nominal_value_without_provider_fees: "הערך בלי עמלות הספק, בשקלים של השנה הראשונה",
    nominal_value_with_provider_fees: "הערך עם עמלות הספק, בשקלים של השנה הראשונה",
    real_value_no_switch: "הערך בלי מעבר, בהתחשב באינפלציה",
    real_value_with_switch: "הערך עם המעבר, בהתחשב באינפלציה",
    fee_line: "שורת העמלה",
    new_rate: "השיעור החדש",
    total_drag: "כל העלות",
    sum_of_line_costs: "סכום עלויות השורות",
    horizon_months: "מספר החודשים",
    month: "החודש",
    at_month: "חודש המעבר",
    tax_at_switch: "מס במכירה במעבר",
    level: "רמת העמלות",
    lines: "שורות העמלה",
    wrapper: "המוצר",
    share: "החלק שעובר",
    move: "הסכום שעובר",
    rule_ids: "החוקים והכללים",
  } as Record<string, string>,
  /** The inputs of a fee the site works out from a price list's line or a fund's record (instruments.server.ts): A-08, F-17, F-51. */
  fee: {
    medianSpread: "המרווח החציוני שהקרן מפרסמת",
    perPeriod: "דמי הניהול לכל תקופה",
    monthsPerPeriod: "חודשים בכל תקופה",
    periodsPerYear: "תקופות בשנה",
  },
  /** Values the engine writes in English (the `statistic` input, a fee level): shown in Hebrew. */
  valueWords: { mean: "ממוצע", median: "חציון", list: "תעריפון", average: "ממוצע הרשות", entered: "שהזנתם" } as Readonly<Record<string, string>>,
  amountNow: "סכום היום",
  monthly: "הפקדה חודשית",
  years: "שנים",
  grossReturn: "תשואה בשנה",
  cashRate: "ריבית בשנה",
  inflation: "אינפלציה בשנה",
  /** The age the person entered on the device. */
  age: "הגיל שהזנתם",
  balanceFee: "דמי ניהול מחיסכון",
  depositFee: "דמי ניהול מהפקדה",
  directExpenses: "הוצאות ישירות",
  paidIn: "סך ההפקדות",
  realGain: "רווח ריאלי",
  taxRate: "שיעור המס",
  /** A makam's tax on its discount at each redemption (TXI-11, method G-09), named on the timeline's tax wherever the run charged it. */
  discountTaxRate: "מס על הניכיון",
  /** The timeline's tax as an input of what is left: the whole of it, along the way and at the exit, as the figure it opens is named. */
  taxTotal: "כל המס",
  fees: "דמי ניהול",
  // a run on a tariff: commissions and custody beside a fund's own fee
  feesTariff: "עמלות ודמי ניהול",
  about: {
    headline: "מה שנשאר אחרי דמי ניהול ומס, אם מושכים בסוף התקופה",
    headlineTariff: "מה שנשאר אחרי עמלות, דמי ניהול ומס, אם מושכים בסוף התקופה",
    net: "מה שנשאר אם מושכים בסוף שנה",
    tax: "המס אם מושכים בסוף שנה",
    /** The timeline's tax: what the run takes along the way and at the exit together (F-67's two series). */
    taxTotal: "כל המס, בדרך ובמשיכה, אם מושכים בסוף שנה",
    fees: "דמי הניהול שנגבו עד סוף שנה",
    feesTariff: "העמלות ודמי הניהול שנגבו עד סוף שנה",
    contributions: "כל מה שהפקדתם עד סוף שנה",
    realGain: "הרווח שמעבר לעליית המחירים, עד סוף שנה",
  },
} as const;

/** Fixed lines of the guide's key-value, fee and tax blocks, keyed by what the record says; copy.md 3.5a. */
export const guideBlocks = {
  // what the rule base found on withdrawals; each figure is a Num on the page
  withdrawal: {
    // `value` is the words that state PF-46 (D116); `after` follows them
    daysCount: { label: "מתי מתחילים לספור את הימים", value: "מבקשה מלאה", after: ", לא מהבקשה הראשונה. עיכוב בגלל פרטים שחסרו בבקשה לא נחשב איחור." },
    unlawful: { label: "בקשה למשוך שלא כדין", before: "לפני התשלום הקופה חייבת לקיים שיחת שירות, או, בסכום של עד", after: ", לשלוח הודעה דיגיטלית. היא משלמת רק אחרי אישור מפורש שלכם." },
    lowIncome: { label: "משיכה בלי ניכוי מס בגלל הכנסה נמוכה", before: "עד ההפרש בין ההכנסה שלכם ושל בן או בת הזוג, מכל מקור, כולל הכנסות פטורות, לבין", one: "בחודש, או", after: "בחודש למי שיש לו ילד מתחת לגיל 18. ההצהרה היא על אחד משני החודשים שלפני הבקשה, ותקפה לאותו חודש ולשני החודשים שאחריו.", wageBefore: "הסכומים הם שכר המינימום לחודש", wageFrom: "מ־", wageAfter: ", ופעמיים שכר המינימום. הם משתנים כששכר המינימום משתנה, ב־1 באפריל של כל שנה." },
  },
  ceiling: {
    perYearAll: "לשנה, לכל אדם בכל הקופות יחד",
    taxYear: "שנת המס",
    // one line per `ceiling.per` value the records use (the year line is the one above)
    per: {
      person_per_calendar_year: "לשנה, לכל אדם בכל הקופות יחד",
      person_per_month: "לחודש, לכל אדם",
      // the regulation caps the index-tracking money, the pension or savings test's and a new account's, less capital money (IRA-07 (ב))
      person_total_across_all_ira_accounts: "בסך הכול, לכל אדם בכל חשבונות הניהול האישי יחד, על חלק מסוגי הכסף",
      person_total_across_all_study_fund_accounts: "בסך הכול, לכל אדם בכל חשבונות קרן ההשתלמות יחד",
    } as Readonly<Record<string, string>>,
    labelTotal: "תקרה על הסכום הכולל",
  },
  exit: {
    anyTime: "בכל עת, את כל הכסף או חלק ממנו",
    labelWithdraw: "משיכה",
    labelFree: "מתי הכסף פנוי",
    // an exit at an age is when a pension may start (PEN-26, PEN-30), not when the money is free: only some of it may be drawn before
    labelAtAge: "מתי אפשר להתחיל לקבל קצבה",
    labelDays: "תוך כמה זמן הכסף אצלכם",
    upTo: "עד",
    businessDays: "ימי עסקים",
    // a payout time that only one company was read for (D30): the company is named, the others were not checked
    onlyAt: { before: "כך אצל", after: ". אצל האחרים לא נבדק" },
    labelSwitch: "מעבר בין מסלולים וקופות", // was "מעבר בין מסלולים"; the lines under it also cover moving to another fund, a pension fund or another company
    labelCeiling: "תקרת הפקדה",
    // one line per `lawful_exit.kind` (data-schema 3.3); each number is a Num on the page; copy.md 3.5a
    atMaturity: "בסוף התקופה שנקבעה בהסכם",
    atMaturityTerm: { before: "בתום", after: "" },
    afterYears: { before: "כשעוברות", after: "מההפקדה הראשונה" },
    atAge: { before: "מגיל", after: "" },
    atChildAge: { before: "כשהילד מגיע לגיל", after: "" },
    tradingDay: "בכל יום מסחר, במחיר של אותו יום",
    otherKind: "לפי התנאים שבחוקים ובכללים",
  },
  fees: {
    balance: { name: "דמי ניהול מחיסכון", base: "כל שנה, מכל הכסף שנצבר", after: "בשנה" },
    // a fund's own management fee (units of a fund, MF-16): the manager's yearly percentage, inside the unit price
    balanceFund: { name: "דמי ניהול", base: "כל שנה, מנכסי הקרן, בתוך מחיר היחידה", after: "בשנה" },
    deposit: { name: "דמי ניהול מהפקדה", base: "מכל סכום שמפקידים", after: "מכל הפקדה" },
    direct_expenses: { name: "הוצאות ישירות", base: "נוספות על דמי הניהול: עלויות כמו קנייה ומכירה של ההשקעות, מהקופה", cap: "לא נמצאה תקרה כוללת" },
    exit: { name: "דמי יציאה", base: "כשמושכים", cap: "אין ברשימת החיובים שבחוק" },
    // the other fee bases of the schema (`feeBase`), name and what they are charged on; copy.md 3.5a
    trade: { name: "עמלת קנייה ומכירה", base: "מכל פעולת קנייה או מכירה" },
    custody: { name: "דמי ניהול פיקדון ניירות ערך", base: "כל תקופה, על ניירות הערך שבחשבון" },
    fx: { name: "המרת מטבע", base: "מכל המרה של שקלים למטבע זר או חזרה" },
    fixed_period: { name: "דמי חשבון קבועים", base: "כל חודש או רבעון, בלי קשר לסכום" },
    distribution_handling: { name: "טיפול בריבית ובדיבידנד", base: "מכל תשלום ריבית או דיבידנד שנכנס לחשבון" },
    spread: { name: "מרווח קנייה ומכירה", base: "בכל קנייה ומכירה בבורסה, כחלק מהמחיר" },
    creation_redemption: { name: "עמלת יצירה ופדיון", base: "כשההזמנה עוברת למנהל הקרן ולא לבורסה" },
    transfer_out: { name: "העברה החוצה", base: "כשמעבירים את הכסף למוסד אחר" },
    corporate_event: { name: "עלות לכל אירוע חברה", base: "על כל אירוע חברה, כמו דיבידנד, בנייר ערך שמוחזק בחו״ל" },
    load: { name: "הוספה", base: "נוסף על מחיר היחידה בקנייה, והולך למנהל הקרן ולא לקרן" },
    redemption_deduction: { name: "ניכוי בפדיון", base: "ממחיר הפדיון, רק אם הסכם הקרן קובע ניכוי כזה" },
    variable_management: { name: "דמי ניהול משתנים", base: "לפי הפער בין הקרן למדד, נוסף על דמי הניהול הקבועים. כשהקרן מפגרת אחרי המדד, המנהל משלם לה" },
    trustee: { name: "שכר נאמן", base: "כל שנה, מנכסי הקרן, בתוך מחיר היחידה" },
    insurance_premium: { name: "דמי ביטוח", base: "כל חודש, מהחיסכון, על כיסוי למקרה מוות או נכות" },
    upTo: "עד",
    zeroCap: "לא גובים",
    // a record's empty cap: no cap was found in the law and the rules read, which is as sure as the rule base is (MF-20: "No cap found")
    noCap: "לא נמצאה תקרה בחוק",
    // a cap that binds some providers only (the record's `binds`): the cell names them, and the line under it says what holds elsewhere
    bindsLead: { banks: "בבנק:", banks_and_fund_distributors: "בבנק:" } as Readonly<Record<string, string>>,
    bindsOthers: {
      banks: "בבית השקעות לא נמצאה תקרה בחוק.",
      banks_and_fund_distributors: "גם מפיץ של הקרן שהוא לא משווק השקעות, ויש לו הסכם הפצה איתה, לא רשאי לגבות. בבית השקעות שהוא משווק השקעות, כמו רוב בתי ההשקעות, לא נמצאה תקרה בחוק.",
    } as Readonly<Record<string, string>>,
    // the case a cap holds in alone (the record's `caveat`)
    caveat: {
      closing_account: "כשסוגרים את החשבון ומעבירים את ניירות הערך לחשבון שלכם בגוף אחר, ועוד הוצאות צד שלישי.",
      distribution_agreement: "בנק, או מפיץ אחר של הקרן שהוא לא משווק השקעות, לא רשאי לגבות מכם על קנייה, החזקה או פדיון של היחידות כשיש לו הסכם הפצה עם הקרן.",
    } as Readonly<Record<string, string>>,
    // SW-33: while the account stays open, the supervised price
    openTransfer: { before: "כשהחשבון נשאר פתוח: עד", after: "ועוד מה שהבנק שילם לצד שלישי." },
    // a line under a cap that its record states in its notes only, by guide and fee base
    capNote: {
      "brokerage-account": { custody: "בבנק לא גובים אותם על מק״מ ועל יחידות של קרן כספית." },
    } as Readonly<Record<string, Readonly<Record<string, string>>>>,
    tariffSet: "לפי התעריפון של הגורם המציע",
    unitAfter: { pct_per_year: "בשנה", pct_of_deposit: "מכל הפקדה", pct_of_trade: "מכל פעולה", pct_of_balance_per_period: "בכל תקופה", nis_per_month: "בחודש", nis_per_trade: "לכל פעולה", nis: "", pct: "" } as Readonly<Record<string, string>>,
  } as Readonly<Record<string, any>>,
  taxSteps: {
    "F-33": { headline: "ההפקדה לא מקטינה את המס", text: "אין עליה ניכוי ואין זיכוי." },
    "F-27": { headline: "אין מס על הרווחים", text: "גם מעבר בין מסלולים לא ממוסה.", textSwitchOpen: "המס משולם רק כשמושכים את הכסף." },
    "F-44": { before: "עד", after: "מהרווח הריאלי", text: "כלומר מהרווח שמעבר לעליית המחירים." },
    // every other formula a wrapper record may name (method.md 5 to 9); one headline and one sentence each; copy.md 3.5a
    "F-20": { headline: "מס על חלוקות מקרן או ממניה", text: "על כל דיבידנד או חלוקה משלמים מס כשהם משולמים. החישוב מניח שהסכום נטו מושקע מחדש. בקרן שהיא עצמה חייבת במס, הקרן משלמת את המס ולא אתם." },
    "F-21": { headline: "מס על הריבית בסוף כל פיקדון", text: "הבנק מנכה את המס מהריבית בסוף התקופה, והסכום נטו נפתח מחדש כפיקדון." },
    "F-22": { headline: "מס על הריבית כשמושכים", text: "המס לא מבדיל בין תוכנית חיסכון לפיקדון: הבנק מנכה אותו מהריבית כשמושכים את הכסף." },
    "F-23": { headline: "בקרן כספית פטורה אין מס בזמן ההחזקה", text: "חלוקות, אם יש, ממוסות כשהן משולמות. בקרן שהיא עצמה חייבת במס, הקרן משלמת את המס ולא אתם." },
    "F-24": { headline: "ההפרש בין מחיר הקנייה לפדיון נחשב ריבית", text: "המס על ההפרש מנוכה בפדיון, וסדרה חדשה נקנית מהסכום נטו." },
    "F-25": { headline: "מס על כל תשלום ריבית", text: "המס מנוכה בכל תשלום, והקופון נטו נקנה מחדש." },
    "F-26": { headline: "מס על הריבית כשהיא נזקפת", text: "הבנק מנכה את המס מהריבית בכל חודש שבו היא נכנסת לחשבון." },
    "F-30": { headline: "הפקדה שעלותה נטו שווה לסכום שבחרתם" },
    "F-31": { headline: "זיכוי במס על ההפקדה לפנסיה, לשכירים" },
    "F-32": { headline: "זיכוי או ניכוי במס על ההפקדה: לעצמאים ולמי שנחשב עמית מוטב" },
    "F-40": { headline: "מס על הרווח במכירה", text: "בבנק או אצל חבר בורסה המס מנוכה במכירה, מהרווח הריאלי או מהרווח הנומינלי, לפי סוג הנכס." },
    "F-41": { headline: "המס כבר נוכה מהריבית ששולמה", text: "בחישוב, פיקדון שעוד פתוח ביום המשיכה נחשב כאילו הסתיים באותו יום, והריבית שנצברה בו ממוסה." },
    "F-42": { headline: "מגיל שישים: מדרגות המס שלכם", text: "על רווחים מסוימים חלות מדרגות המס של האדם, אם הן נמוכות מהשיעור הקבוע." },
    "F-43": { headline: "מס נוסף על הכנסה גבוהה", text: "מי שההכנסה השנתית שלו עוברת סף שבחוק משלם מס נוסף, דרך הדוח השנתי." },
    "F-45": { headline: "העברה לקצבה מגיל הפרישה המוקדמת" },
    "F-46": { before: "כשעוברות", after: "שנים מההפקדה הראשונה, אין מס", text: "גם על ההפקדות וגם על הרווח, חוץ מרווח על כסף שהופקד מעל הגבול." },
    "F-47": { headline: "משיכה מוקדמת מקרן השתלמות" },
    "F-48": { headline: "משיכה מוקדמת מפנסיה" },
    "F-49": { headline: "קצבה בפרישה" },
    "F-50": { headline: "חיסכון לכל ילד: מס על הרווח במשיכה", text: "ההפקדות והתוספת מההורה לא נחשבות הכנסה. המס משולם במשיכה, ורק על הרווח." },
    "F-51": { headline: "ניהול אישי: המס לפי סוג הקופה", text: "חשבון בניהול אישי ממוסה לפי סוג הקופה שהוא אושר כמוה: קרן השתלמות כמו קרן השתלמות, קופה לקצבה כמו קופה לקצבה." },
    "F-52": { headline: "כסף שהמעסיק מפקיד" },
    "F-53": { headline: "דמי הביטוח בקרן הפנסיה" },
    "F-54": { headline: "חיסכון לכל ילד: ההפקדות של המדינה", text: "הביטוח הלאומי מפקיד סכום חודשי עד שהילד מגיע לגיל שבו ההפקדות נפסקות, והסכום מתעדכן פעם בשנה." },
  } as Readonly<Record<string, Readonly<Record<string, string>>>>,
  /** The rate line under a tax-at-exit step, one per rate its record cites; the rate itself is a Num between `before` and `after`. */
  exitRates: {
    realBasis: { before: "", after: "מהרווח הריאלי" },
    realLinkedBond: { before: "אג״ח צמודה למדד:", after: "מהרווח הריאלי" },
    nominalBasis: { before: "", after: "מהרווח הנומינלי" },
    unlinkedInterest: { before: "ריבית לא צמודה:", after: "מהריבית, מנוכה בבנק" },
    // TXI-02: the tax is "not exceeding" the rate, and the bank withholds all of it (TXI-08); lower brackets can apply (TXI-19)
    linkedInterestCeiling: { before: "ריבית צמודה למדד: עד", after: "מהריבית הריאלית. הבנק מנכה את מלוא השיעור. למי שזכאי למדרגות מס נמוכות יותר, המס יכול להיות נמוך יותר" },
    linkedInterest: { before: "ריבית צמודה למדד:", after: "מהריבית הריאלית, מנוכה בבנק" },
    hishtalmutExcess: { before: "על הרווח הזה: עד", after: "מהחלק שמעל האינפלציה" },
    childProvident: { before: "במסלול קופת גמל: עד", after: "מהרווח הריאלי" },
    childBankLinked: { before: "בבנק, פיקדון צמוד למדד: עד", after: "מהרווח הריאלי" },
    childBankUnlinked: { before: "בבנק, פיקדון לא צמוד:", after: "מהרווח הנומינלי" },
  } as Readonly<Record<string, { readonly before: string; readonly after: string }>>,
  /** Shown on a tax step whose formula the site does not compute yet. */
  notComputed: { text: "האתר עוד לא מחשב את זה", releaseBefore: "יתווסף בגרסה", releaseAfter: "" },
  regulatorNames: { CMA: "רשות שוק ההון, ביטוח וחיסכון", BoI: "בנק ישראל", ISA: "רשות ניירות ערך", MoF: "משרד האוצר" } as Readonly<Record<string, string>>,
  /** What each figure of a provident guide's list-fee range is (F-105), for its number sheet. */
  listRange: {
    about: {
      low: "השיעור הנמוך ביותר שכתוב במסמכים של החברות המנהלות שנאספו",
      managers: "כמה חברות מנהלות שדמי הניהול שלהן נאספו מהמסמכים שלהן",
      atCap: "אצל כמה מהחברות האלה כתובה במסמכים רק התקרה שבתקנות",
      capInput: "התקרה שבתקנות",
    },
  },
  /** The product terms an illustrative run read (values sheet and panel). */
  terms: {
    title: "תנאי המוצר בדוגמה",
    line: "הערכים האלה נלקחו מהנתונים של האתר. אי אפשר לשנות אותם מכאן.",
    // copy.md 10.3: the word is "תעריפון"; a managing company's example takes its management fees, not a tariff
    whose: "התנאים והתעריפון בדוגמה הם של",
    // a deposit's example reads the bank's deposit terms and no tariff
    whoseDeposit: "התנאים בדוגמה הם של",
    whoseManager: "דמי הניהול בדוגמה הם של",
    // a money-market fund's example: the fund's own fees are its manager's, and the trade and custody lines are the bank route's: no trade
    // fee under a distribution agreement (MF-26, and MF-71 for what that leaves a bank to charge), no custody fee (BRK-17's ban)
    whoseFund: "דמי הניהול של הקרן בדוגמה הם של",
    bankRoute: "הדוגמה מניחה שהקרן נקנית דרך בנק שיש לו הסכם הפצה איתה. בנק כזה לא גובה עליה עמלת קנייה ומכירה ודמי ניהול פיקדון.",
    // a fee of the fund the record could not collect: the run counts it as 0
    notCollected: "לא נאסף, ולכן לא נכלל בחישוב",
    // a deposit's own term, in place of the label "תקופה", which on the same card names the years the chart runs
    depositTerm: "תקופת הפיקדון",
    // after a custody rate or bound charged per period, by the months in the period: "0.03% ברבעון", never a bare "0.03%"
    perPeriod: { 1: "בחודש", 3: "ברבעון", 6: "בחצי שנה", 12: "בשנה" } as Readonly<Record<number, string>>,
    // F-80, F-86: the example rests on the site's pick over every collected institution, never on one bank as the general case
    pick: {
      accountCount: "כמה בנקים ובתי השקעות שהתעריפון שלהם נאסף ושהאתר מחשב בשבילם את הדוגמה",
      /** Among a count's inputs, a house's document after the first it is priced on (a provident manager's bylaws). */
      moreDocument: (name: string, n: number | null) => (n === null ? `${name}, מסמך נוסף` : `${name}, מסמך נוסף ${n}`),
      account: { before: "הבחירה של האתר: מבין", after: "הבנקים ובתי ההשקעות שנאספו, התעריפון הזה משאיר לכם הכי הרבה כסף בתוכנית לדוגמה. אצל האחרים העמלות שונות." },
      // F-80, P-01: houses within the tie threshold of the top; the example runs on the first and crowns none
      tied: { before: "מבין", middle: "הבנקים ובתי ההשקעות שנאספו, התעריפונים של", and: "ושל", tie: "שקולים בתוכנית לדוגמה: ההפרש ביניהם קטן מסף התיקו של האתר", after: "ולכן האתר לא בוחר ביניהם. הדוגמה מחושבת לפי התעריפון של", end: "אצל האחרים נשאר לכם פחות." },
      managerCount: "כמה חברות מנהלות שדמי הניהול שלהן נאספו מהמסמכים שלהן",
      // "cheapest" is by what the documents say; most companies write only the cap and set the price in each member's agreement
      // "אצלה נשאר הכי הרבה" read as the most staying with the company; the savers are named
      manager: { before: "הבחירה של האתר: מבין", after: "החברות המנהלות שדמי הניהול שלהן נאספו, במסמכים של החברה הזו כתובים דמי הניהול הנמוכים ביותר, גם מחיסכון וגם מהפקדה. לכן בתוכנית לדוגמה נשאר לחוסכים בחברה הזו הכי הרבה כסף. בהסכם אישי חברה אחרת יכולה לגבות פחות." },
      // F-80: managers whose prices are the same in every month; the example runs on the first and crowns none
      managerTied: { before: "מבין", middle: "החברות המנהלות שדמי הניהול שלהן נאספו, דמי הניהול של", and: "ושל", after: "הם הנמוכים ביותר ושווים זה לזה, ולכן האתר לא בוחר בין החברות. הדוגמה מחושבת לפי דמי הניהול של", end: "בהסכם אישי חברה אחרת יכולה לגבות פחות." },
      // A-19, F-16: a printed rate under the bylaws' cap is a discount that lasts at least PF-13's period and may then rise to the cap
      // D83: the period below is the regulator's minimum (discount) or the company's own longer one (discountOwn); PF-14's
      // earlier end is said in words, and the example's assumption that it does not come (A-19)
      // PF OQ18: whether one deposit and no more counts as deposits stopping is open, said between the earlier end and the rest
      // the earlier ends are said once, in the note under the fee table; here only that the example assumes none comes
      // "נמשכת את כל תקופת ההנחה" said nothing; the example assumes the discount does not end early
      discount: "דמי ניהול נמוכים מהתקרה שבתקנון הם הנחה. רשות שוק ההון מחייבת לתת את ההנחה לפחות לתקופה שכתובה למטה, חוץ ממקרים שהיא מונה. הדוגמה מניחה שההנחה לא מסתיימת לפני הזמן, ושבסופה דמי הניהול עולים לתקרה.",
      discountOwn: "דמי ניהול נמוכים מהתקרה שבתקנון הם הנחה. לפי מסמכי החברה ההנחה נמשכת לאורך התקופה שלמטה, יותר זמן ממה שרשות שוק ההון מחייבת. הדוגמה מניחה שההנחה לא מסתיימת לפני הזמן, ושבסופה דמי הניהול עולים לתקרה.",
      deposit: { before: "הדוגמה היא הפיקדון האמצעי מבין", after: "הפיקדונות הרגילים לשנה שנאספו ושאי אפשר לשבור אותם, אחד מכל בנק. היא לא הריבית הגבוהה בשוק ולא בחירה של האתר." },
    },
    labels: {
      listBalance: "דמי ניהול מחיסכון",
      listDeposit: "דמי ניהול מהפקדה",
      discountBalance: "דמי ניהול מחיסכון בתקופת ההנחה",
      discountDeposit: "דמי ניהול מהפקדה בתקופת ההנחה",
      // "לפחות 5 שנים" beside the earlier ends read as a contradiction; the example runs exactly this period (A-19)
      // "אחרי ההנחה, עד" made 1.05% read as a fixed rate; the label says it is the most the company may charge
      discountYears: "תקופת ההנחה בדוגמה",
      discountMonths: "תקופת ההנחה",
      // Hebrew editor: the glossary's fee names, as the labels above them, with "לכל היותר" to say it is a most
      afterBalance: "דמי ניהול מחיסכון אחרי תקופת ההנחה, לכל היותר",
      afterDeposit: "דמי ניהול מהפקדה אחרי תקופת ההנחה, לכל היותר",
      term: "תקופה",
      linkage: "הצמדה",
      couponEvery: "תדירות הקופון",
      balanceCeiling: "תקרת היתרה שנושאת ריבית",
      tradeRate: "עמלת קנייה ומכירה",
      tradeMin: "עמלת קנייה ומכירה, מינימום",
      tradeMax: "עמלת קנייה ומכירה, מקסימום",
      tradeFlat: "עמלה קבועה לפעולה קטנה",
      tradeFlatUpTo: "העמלה הקבועה חלה על פעולה עד",
      redeemRate: "עמלת פדיון",
      redeemMin: "עמלת פדיון, מינימום",
      redeemMax: "עמלת פדיון, מקסימום",
      redeemFlat: "עמלה קבועה לפדיון קטן",
      redeemFlatUpTo: "העמלה הקבועה חלה על פדיון עד",
      standingRate: "עמלת קנייה בהוראת קבע",
      standingMin: "עמלת קנייה בהוראת קבע, מינימום",
      standingMax: "עמלת קנייה בהוראת קבע, מקסימום",
      custodyRate: "דמי ניהול פיקדון ניירות ערך",
      custodyMin: "דמי ניהול פיקדון ניירות ערך, מינימום",
      custodyMax: "דמי ניהול פיקדון ניירות ערך, מקסימום",
      fxRate: "עמלת המרת מטבע",
      monthlyFee: "דמי חשבון קבועים",
      iraManagerFee: "דמי ניהול של החברה המנהלת",
      fundManagement: "דמי ניהול של הקרן",
      fundVariable: "דמי ניהול משתנים של הקרן",
      fundTrustee: "שכר הנאמן של הקרן",
      fundManagementPromotion: "דמי ניהול של הקרן במבצע, עד סוף המבצע",
      fundVariablePromotion: "דמי ניהול משתנים של הקרן במבצע, עד סוף המבצע",
      fundTrusteePromotion: "שכר הנאמן של הקרן במבצע, עד סוף המבצע",
      fundTracking: "הפרש העקיבה של הקרן",
      // A-07 from the fund's reports (F-92 (b), F-133 (b)): the row shows the figure's own label, naming its years (`feeLabels`)
      fundReportGap: "פיגור הקרן מעבר לדמי הניהול ולשכר הנאמן",
      fundWithholding: "מס זר שנגבה בתוך הקרן",
      // A-11 by F-107 or F-133, the figure the indices page lists as the fund's inside tax (`invest.pair.fundInputs.insideTax`)
      fundInsideTax: "מס על הדיבידנדים בתוך הקרן",
      fundHalfSpread: "חצי ממרווח הקנייה והמכירה",
      // the regulator's own words for the figure in members' reports (CAT-37, which the value's sheet cites)
      regBalance: "ממוצע דמי הניהול מחיסכון שנגבו בפועל בשנת {year} (לא תעריפון)",
      regDeposit: "ממוצע דמי הניהול מהפקדה שנגבו בפועל בשנת {year} (לא תעריפון)",
    } as Readonly<Record<string, string>>,
    linkage: { unlinked: "לא צמוד", cpi: "צמוד למדד", prime: "צמוד לפריים" } as Readonly<Record<string, string>>,
  },
} as const;

/** Exposure pages (flows 6.6): section headings, kind names and the lines between; copy.md 3.6. */
export const exposurePage = {
  sections: [
    { id: "what", title: "מה זה" },
    { id: "hold", title: "איך מחזיקים את זה" },
    { id: "risk", title: "סיכונים" },
  ] as const,
  openDetails: "יש שאלות פתוחות",
  kinds: { equity_index: "מדד מניות", bond_index: "מדד אג״ח", cash_like: "מזומן ודומיו", mixed: "תמהיל של כמה סוגי נכסים", commodity: "סחורות", other: "אחר" } as Readonly<Record<string, string>>,
  kindLabel: "סוג",
  currencyLabel: "מטבע",
  holdLine: "המוצרים שבהם אפשר להחזיק את החשיפה הזו.",
  holdNone: "עוד לא נאספו המוצרים שמחזיקים את זה.",
  toIndices: "להשוואת החשבונות והקרנות על המדד",
  /** A product's tag on an exposure page, by what its open questions leave out (D105): the pension products are blocked by conversion
   *  factors not collected, not by an unclear tax. */
  openBlock: { tax: "עוד לא ברור איך זה ממוסה כאן: שאלה פתוחה", annuity: "האתר עוד לא מחשב כאן את הקצבה: חסרים מקדמי ההמרה", other: "האתר עוד לא מחשב את זה כאן: שאלה פתוחה" },
  toGuide: "לעמוד המדריך",
  noProse: "הטקסט של העמוד הזה עוד לא נכתב.",
  guideGroup: "עמודי מדריך על מה שהכסף מושקע בו",
} as const;

/** Catalogue lines on the company and track pages (flows 6.11, 6.12); copy.md 3.11 and 3.12. */
export const catalogue = {
  alsoCalled: "נקרא גם",
  seenAt: "מקור:",
  seenOn: "· נראה ב־",
  unassigned: { title: "שמות שעוד לא שויכו", line: "שמות שהחברה משתמשת בהם ושעוד לא שויכו למסלול בנתוני הרשות." },
  search: "שם מהקטלוג",
} as const;

// Release 3: the track workbench and the entry points (docs/copy.md 7.0, 7.3, 7.5; flows 12.3, 12.5). The strings the
// build added are in copy.md 7.3's "Added 2026-10-24" table, keyed by path.
// ---------------------------------------------------------------- the track browser (D54)

/** "כל המסלולים בכל החברות" at /tracks: every company's tracks of one product, from the approved prototype (8dd1f013:research/specs/2026-11-03-track-browser). */
/** The "?" beside a label that opens its glossary card, and its "!" variant (kit/help-mark.tsx). */
export const help = {
  markLabel: "מה זה {about}",
  /** The "!" variant: a fact added to a figure, not what its label means. */
  noteLabel: "עוד על {about}",
  /** The mark after a calculated figure that carries a catch (kit CatchMark). */
  catchLabel: "מה צריך לדעת על {about}",
  /** The chip that heads each part of a catch's sheet, by the catch's kind for the reader (kit KindChip): a weak source's is its strength's
   *  one word (docs/copy.md 1); a dated kind's chip is its date, after `aheadFrom` or `provenance.stale.before`. */
  kindChip: { assumption: "בהנחה ש…", reading: "קריאה של האתר", "not-known": "לא ידוע", institution: strength.institution.label, secondary: strength.secondary.label } satisfies Readonly<Record<Exclude<ReaderKind, DatedKind>, string>>,
  /** A date chip's lead before the day a figure comes into force: "מ־01.01.2028". */
  aheadFrom: "מ־",
};

export const trackBrowser = {
  title: "כל המסלולים בכל החברות",
  tabs: { aria: "איך לראות את החברות והמסלולים", byCompany: "לפי חברה", byProduct: "לפי מוצר", deposits: "פיקדונות בבנקים" },
  /** A phone's "?" by the page's title, whose rows have no heads: how to read the list. `dates` (the fees' year, the figures' date), then
   *  `own` (the source, the companies' order); the columns' cards follow. */
  pageHelp: {
    about: "איך לקרוא את הרשימה",
    own: "מנתוני רשות שוק ההון. החברות מסודרות מהגדולה לקטנה לפי הכסף המנוהל.",
    dates: (year: string | null, period: string) => `${year !== null && year !== "" ? `דמי הניהול הם הממוצע שנגבה ב־${year}. ` : ""}החשיפה, התשואה והכסף המנוהל נכונים לסוף ${period}.`,
  },
  controls: {
    product: "מוצר",
    search: "חיפוש",
    searchPlaceholder: "שם המסלול או החברה",
    kind: "במה הכסף מושקע",
    kindAll: "הכול",
    /** In place of the kinds, on a product the regulator does not sort by kind (the pension funds). */
    noKinds: "הרשות לא מסווגת את המסלולים של המוצר הזה לפי סוג ההשקעה.",
    sort: "מיון",
  },
  /** The phone's folded controls: "קרן השתלמות · מניות · מיון לפי דמי ניהול". */
  fold: { kindAll: "כל סוגי ההשקעה", sort: "מיון לפי ", more: "שינוי", less: "סגירה" },
  /** Counting words for a product's tracks; the guide link is under the products. */
  count: {
    tracksNone: "אין מסלולים",
    tracksOne: "מסלול אחד",
    tracksTwo: "שני מסלולים",
    tracksMany: "מסלולים",
    outOf: "מתוך",
    whatIs: "מה זה",
  },
  /** Each sort's name, in the phone's sort control and its folded line. */
  sorts: {
    name: { label: "שם" },
    fee: { label: "דמי ניהול מהחיסכון" },
    dep: { label: "דמי ניהול מהפקדה" },
    stock: { label: "חשיפה למניות" },
    assets: { label: "כסף מנוהל" },
  },
  /** The heading of a group: "16 מסלולים · כסף מנוהל 19.1 מיליארד ₪ · דמי ניהול מהחיסכון: מ־0.54% עד 0.61%". */
  group: {
    assets: "כסף מנוהל",
  },
  columns: {
    track: "המסלול",
    company: "החברה",
    fund: "קופה",
    /** The full table's fee head, its year beside it in muted words, over the two heads that sort. */
    fee: "דמי ניהול",
    feeSavings: "מהחיסכון",
    feeDeposits: "מהפקדה",
    exposure: "חשיפה למניות ולמט״ח",
    /** The past yield's head: a past record, and in the muted line under it, before fees and tax (the "?" holds the whole sentence). */
    yield: "תשואת עבר שנתית ממוצעת",
    beforeFees: "לפני דמי ניהול ומס",
    assets: "כסף מנוהל",
    open: "פתיחה",
    /** A company page's shorter table, one figure a cell (designer's mock, 2026-11-10); its date is the caption over the columns it holds.
     *  `past` is the one head over the two past yields, each column's years (`yield.years3`, `yield.years5`) under it. */
    short: { fee: "דמי ניהול מהחיסכון", deposit: "מהפקדה", stocks: "מניות", currency: "מט״ח", past: "תשואת עבר", assets: "כסף מנוהל" },
    /** Under a fee head, muted: the year whose average the column shows; with no year, the word alone. */
    average: "ממוצע {year}",
    averageNoYear: "ממוצע",
    /** Under a head of the full table, muted: the date of its figures. */
    endOf: "סוף {period}",
    /** A company page's caption over the columns whose figures share one date. */
    asOf: "נכון לסוף {period}",
  },
  /** Over a company page's table: what its dates are, and a deposit fee every track shares. The fees' year and the figures' date are said
   * on a phone, whose rows have no heads; from md the fee heads and the caption over the columns say them. */
  feeAverage: (year: string, wholeFund = false) => `דמי הניהול הם הממוצע שנגבה ב־${year}${wholeFund ? " בקרן כולה" : ""}. `,
  /** On a phone, whose rows have no heads, over a pension product's list: whose the fees are (CAT-39). */
  wholeFund: "בקרן פנסיה דמי הניהול הם של הקרן כולה, לא של המסלול: כל המסלולים של קרן אחת מראים אותם דמי ניהול.",
  /** Behind a child-savings fee's caution "?" (its head, its label, a phone's "?" over the list): what the figure is, as the rule base reads
   *  it, with CS-18's age; the open question's code becomes its chip in the sheet (CS OQ9). `about`: the "?"'s spoken name and the sheet's
   *  title where the "?" is the child fee's alone. */
  childFee: {
    about: "דמי ניהול בחיסכון לכל ילד",
    help: (age: string) => `בחיסכון לכל ילד דמי הניהול כאן הם, לפי קריאה של האתר, מה שעמיתים מעל גיל ${age} שילמו, בממוצע על כל הנכסים של המסלול. עד הגיל הזה הביטוח הלאומי משלם את דמי הניהול. זה לא המחיר שהקופה גובה. שאלה פתוחה CS OQ9.`,
  },
  dates: (period: string) => `החשיפה, התשואה והכסף המנוהל נכונים לסוף ${period}.`,
  depositOnce: "דמי ניהול מהפקדה, בכל המסלולים:",
  /** A company page's link to the product's tracks at every company: "קרן השתלמות בכל החברות". */
  inAll: (name: string) => `${name} בכל החברות`,
  yield: { phone: "תשואה שנתית ממוצעת", years3: "3 שנים", years5: "5 שנים", young: emptyWords.none, missing: emptyWords.notReported, emptyNote: { before: "השדה ריק בנתוני הרשות: לא פורסמה למסלול תשואה שנתית ממוצעת ל־", after: " שנים." }, selfManaged: "בניהול אישי: כל חוסך מחליט במה להשקיע", selfManagedShort: "כל חוסך מחליט במה להשקיע" },
  assets: { million: "מיליון ₪", missing: emptyWords.notReported, emptyNote: "השדה ריק בנתוני הרשות: לא פורסם כמה כסף מנוהל במסלול.", phone: "כסף מנוהל" },
  /** The sheets' headers of the two group figures (F-99, F-100), and of the whole list's fee range on the count line. */
  about: { assets: "הכסף שהחברה מנהלת במוצר, בכל המסלולים יחד", feeLow: "הנמוך מדמי הניהול מהחיסכון שדווחו למסלולים בקבוצה", feeHigh: "הגבוה מדמי הניהול מהחיסכון שדווחו למסלולים בקבוצה" },
  noResult: { before: "אין מסלולים שמתאימים לחיפוש ״", after: "״." },
  /** The guide's link to a product's tracks: "כל המסלולים של קופת גמל להשקעה בכל החברות". */
  guideLink: { before: "כל המסלולים של ", after: " בכל החברות" },
  /** What each "?" explains, for its spoken name; on a phone, the line above the list that opens the same cards. */
  help: { fee: "דמי ניהול ממוצעים", deposit: "דמי ניהול ממוצעים מהפקדה", assets: "כסף מנוהל", exposure: "חשיפה למניות ולמט״ח", past: "תשואת עבר", phoneLead: "מה אומרים המספרים:" },
  /** The past yield's whole caution: the "?" beside its head, and on a phone, whose rows have no heads, under the list. */
  pastNote: "התשואה היא תשואת עבר כמו שהרשות מפרסמת אותה: לפני דמי הניהול ולפני מס. היא לא אומרת מה יקרה בהמשך, ולכן אין מיון לפיה.",
  oldData: "נתוני הרשות לא עודכנו מאז",
  /** At the end of a phone's track row opened in place under its company. */
  openTrack: "לעמוד המסלול",
} as const;

/**
 * The deposits page (D92, `/deposits`): every bank's standard shekel deposits side by side. The count line, the fold, the grid's cells
 * and the notes; the deposit's own words (break, exits, kinds) are r4catalogue's, as on the bank pages.
 */
export const depositBrowser = {
  title: "פיקדונות בכל הבנקים",
  /** The page's line: `stated` is the words that state BANK-13 and BANK-50 (an annual nominal rate, before tax), which open them (D116). */
  lead: { before: "הריבית שהבנקים מפרסמים לפיקדון בשקלים,", stated: "בשנה ולפני המס", after: ", לא הצעה אישית." },
  /** At the end of the list's heading line, the days the rates in the list were read: "נקרא מאתרי הבנקים ב־09.11.2026", or where the
   *  rows were read on several days, "נקרא מאתרי הבנקים מ־23.10.2026 עד 14.11.2026". */
  read: { one: "נקרא מאתרי הבנקים ב־", from: "נקרא מאתרי הבנקים מ־", to: "עד " },
  controls: {
    amount: "כמה מפקידים",
    picks: "סכומים מוכנים",
    kind: "סוג הריבית",
    show: "להציג גם",
    conditional: "הצעות עם תנאי",
    linked: "צמודות למדד",
    sort: "מיון",
  },
  terms: { day: "יום", week: "שבוע", m1: "חודש", m3: "3 חודשים", m6: "6 חודשים", y1: "שנה", y2: "שנתיים", y3: "3 שנים" },
  /** The chart's chips on a phone, where eight stand across the width; `termsTiny` under 360 px. */
  termsShort: { day: "יום", week: "שבוע", m1: "חודש", m3: "3 ח׳", m6: "6 ח׳", y1: "שנה", y2: "שנתיים", y3: "3 שנים" },
  termsTiny: { day: "יום", week: "שבוע", m1: "חודש", m3: "3 ח׳", m6: "6 ח׳", y1: "שנה", y2: "2 ש׳", y3: "3 ש׳" },
  /** "23 הצעות לשנה", "אין פיקדון ליום". */
  termFor: { day: "ליום", week: "לשבוע", m1: "לחודש", m3: "ל־3 חודשים", m6: "ל־6 חודשים", y1: "לשנה", y2: "לשנתיים", y3: "ל־3 שנים" },
  /** "על 10,000 ₪ בשנה". */
  termIn: { day: "ביום", week: "בשבוע", m1: "בחודש", m3: "ב־3 חודשים", m6: "ב־6 חודשים", y1: "בשנה", y2: "בשנתיים", y3: "ב־3 שנים" },
  kinds: { fixed: "קבועה", variable: "משתנה" },
  kindWords: { fixed: "בריבית קבועה", variable: "בריבית משתנה" },
  count: { offers: "הצעות", offerOne: "הצעה אחת", offerTwo: "שתי הצעות" },
  /** The chart over the list: a bar for each term, the highest rate open to everyone at the amount. */
  chart: {
    title: { fixed: "ריבית קבועה בשנה: הגבוהה בכל תקופה, ב־", variable: "ריבית משתנה בשנה: הגבוהה בכל תקופה, ב־" },
    titleNoAmount: { fixed: "ריבית קבועה בשנה: הגבוהה בכל תקופה", variable: "ריבית משתנה בשנה: הגבוהה בכל תקופה" },
    axis: "תקופת הפיקדון",
    none: "אין",
    gap: { otherKind: { fixed: "רק משתנה", variable: "רק קבועה" }, unknownAtAmount: "לא ידוע בסכום הזה", notAtAmount: "לא בסכום הזה", none: "אין הצעות" },
    /** A column's spoken name: "שנה: 3.25% בבנק ירושלים". */
    atBank: " בבנק ",
    chosen: "נבחרה",
    /** After a bound in a row's box. */
    minWord: "מינימום",
    maxWord: "מקסימום",
  },
  /** The list's heading: "23 הצעות לשנה. הגבוהה: 3.25% בבנק ירושלים, כ־325 ₪ על 10,000 ₪". */
  heading: { best: "הגבוהה: ", atBank: " בבנק ", on: " על " },
  empty: {
    noAmountTitle: "כמה מפקידים?",
    noAmount: "כתבו כמה מפקידים, והרשימה תראה את הפיקדונות שאפשר לפתוח בסכום הזה.",
    /** "אין פיקדון ליום בריבית קבועה". */
    none: "אין פיקדון ",
    otherKindOnly: { fixed: "לתקופה הזאת הבנקים מפרסמים רק ריבית משתנה.", variable: "לתקופה הזאת הבנקים מפרסמים רק ריבית קבועה." },
    /** "אין פיקדון לשנה בריבית קבועה שאפשר לפתוח ב־100 ₪". */
    atAmount: " שאפשר לפתוח ב־",
  },
  columns: { bank: "הבנק והפיקדון", rate: "ריבית בשנה", amount: "סכום להפקדה", access: "גישה לכסף לפני הסוף", interestOn: "על ", beforeTax: "לפני המס על הריבית" },
  /** The phone's sort, where there are no column heads to press. */
  sortPhone: { rate: "ריבית גבוהה קודם", min: "סכום נמוך קודם" },
  access: { exit: "יציאה ", firstAfter: "יציאה ראשונה אחרי ", some: "יש תחנות יציאה", locked: "נעול עד סוף התקופה" },
  /** The line of an offer under the first of its name. */
  variant: { withExits: "אותו פיקדון, עם תחנות יציאה", withWords: "אותו פיקדון, עם ", noExits: "אותו פיקדון, בלי תחנות יציאה", same: "אותו פיקדון, ", from: "מ־", plain: "אותו פיקדון" },
  interest: {
    inputs: { rate: "הריבית שהבנק מפרסם", amount: "הסכום שמפקידים", effective: "הריבית האפקטיבית שהבנק מפרסם", periods: "כמה פעמים בשנה הבנק מחשב ריבית" },
    /** A term over a year whose record says nothing of how the product calculates interest (BANK-50, BANK OQ21). */
    unknown: "לא ידוע: הבנק לא מפרסם כמה פעמים בשנה הוא מחשב ריבית",
    about: "הריבית על הסכום, לפני המס על הריבית, ",
    about2: "כ־",
    underOne: "פחות מ־⁦1 ₪⁩",
    variableNote: { text: "הריבית שתקבלו יכולה להיות גבוהה או נמוכה מזו שכאן. זו ריבית משתנה, והחישוב לפי הריבית של היום.", line: "הריבית שתקבלו יכולה להיות גבוהה או נמוכה מזו שכאן." },
  },
  fold: { more: "עוד ", less: "להציג פחות", change: "שינוי", close: "סגירה" },
  /** The linked offers, after the rest when their chip is on. */
  linkedLead: "צמודות למדד",
  linkedLine: ". הריבית באה בנוסף להצמדה, ולכן הן לא מדורגות מול השאר.",
  /** The tag of a linked row. */
  linked: { cpi: "צמוד למדד", fx: "צמוד למט״ח" },
  /** The folded group under the list: "22 הצעות שאי אפשר לפתוח ב־10,000 ₪"; where the table of one of them does not say whether it takes the amount, `orUnknown`. */
  closed: { before: "שאי אפשר לפתוח ב־", orUnknown: "שאי אפשר לפתוח, או שלא ידוע אם אפשר לפתוח, ב־" },
  help: { rate: "הריבית שהבנק מפרסם", exits: "תחנות יציאה", break: "שבירת פיקדון", phoneLead: "מה אומרות המילים:" },
  grid: {
    title: { fixed: "הריבית הקבועה הגבוהה בכל בנק ולכל תקופה, ב־", variable: "הריבית המשתנה הגבוהה בכל בנק ולכל תקופה, ב־" },
    line: "בשנה, לפני המס על הריבית. הקישו על משבצת כדי לראות את ההצעות של הבנק ברשימה.",
    helpAbout: "מה יש בכל משבצת",
    helpText:
      "נספרות רק הצעות לא צמודות למדד, שהבנק לא כותב שהן רק לחלק מהלקוחות. ״ועוד״ סופר את שאר ההצעות של הבנק לאותה תקופה, מכל סוג.",
    about: "הריבית הגבוהה מבין ההצעות של הבנק לתקופה הזו שאפשר לפתוח בסכום שבחרתם",
    bank: "בנק",
    more: "ועוד",
    /** A sheet line of a bank that prints one name for several amounts: "· מ־250,000 ₪". */
    from: "מ־",
    gap: { none: "לא מציע", otherKind: { fixed: "רק ריבית משתנה", variable: "רק ריבית קבועה" }, otherOffers: "רק הצעות אחרות", conditionalOnly: "רק עם תנאי", unknownAtAmount: "לא ידוע בסכום הזה", notAtAmount: "לא בסכום הזה" },
    /** The cell's button: "להצעות של לאומי לשנה ברשימה, 1.8%". */
    goTo: { before: "להצעות של ", middle: " ל", after: " ברשימה" },
    /** The highest cell of a column: framed, and said. */
    best: "הגבוהה בתקופה",
    scale: { aria: "סולם הצבע", lead: "ככל שהריבית גבוהה יותר, המשבצת בהירה יותר. במסגרת: הגבוהה בכל תקופה." },
    phoneHalves: ["עד 3 חודשים", "מ־6 חודשים עד 3 שנים"],
  },
  /** On the bank-deposit guide, where it names the banks. */
  guideLink: "להשוואת הפיקדונות של כל הבנקים, תקופה לצד תקופה",
  search: { names: ["פיקדונות בכל הבנקים", "השוואת פיקדונות", "ריבית על פיקדון בבנקים", "פיקדון בנקאי בכל הבנקים"], line: "השוואה של הפיקדונות בכל הבנקים" },
} as const;

/** What is left of the track workbench's strings (its page became the track browser): the fee table's empty-cell key and the entrance to transfer. */
export const r3workbench = {
  // what the sheet of an unreported fee says first, then the reason when the data gives one (moved there from a key under the table)
  missingNote: "השדה ריק בנתוני הרשות.",
  entry: {
    transfer: { label: "העברה למכשיר אחר", href: "/transfer" },
  },
} as const;

/**
 * The fee page (method §10.6, components/fee-deal): one deal, its fees as the person typed them, read with no plan and no total. A fee base
 * the records list is named by the guide's words (`guideBlocks.fees`); the four fees they do not list are named in `names`. The figures are
 * `Num`s and fields; these are the words around them.
 */
export const feeDeal = {
  title: "העמלות בעסקה שלכם",
  lede: "מזינים עסקה אחת בדיוק כמו שהיא: כל עמלה, ממה היא נגבית, המינימום והתקרה שלה, ואיך היא משתנה עם השנים. האתר מראה מה העסקה גובה, על מה, ומתי.",
  /** The word the header and the menu call the page by. */
  crumb: defined(site.menuItems.find((m) => m.href === "/deal"), "site.menuItems.find((m) => m.href === /deal) is there").label,
  loading: "טוען…",
  failed: "הנתונים של העמוד לא נטענו. אפשר לרענן את הדף ולנסות שוב.",
  /** The four fees the records' bases do not list (shapes.ts), and the name of a fee of the person's own before they name it. */
  names: { fund_management: "דמי הניהול של הקרן", fx_spread: "הפרש שער בהמרה", current_account: "חשבון עובר ושב בבנק", own: "עמלה משלכם" } as Readonly<Record<string, string>>,
  /**
   * The grammar of each fee's name (the guide's names and the four above), by its kind, for a word that agrees with it: its gender and
   * number (`m`, `f`, `mp`, `fp`), and for a fee that can be a sum on the account its name with the article ("דמי החשבון הקבועים"). A fee
   * of the person's own has none: a sentence about it keeps the form that agrees with nothing.
   */
  nameForms: {
    balance: { g: "mp" },
    deposit: { g: "mp" },
    direct_expenses: { g: "fp" },
    exit: { g: "mp" },
    trade: { g: "f" },
    custody: { g: "mp", the: "דמי ניהול פיקדון ניירות הערך" },
    fx: { g: "f" },
    fixed_period: { g: "mp", the: "דמי החשבון הקבועים" },
    distribution_handling: { g: "m" },
    spread: { g: "m" },
    creation_redemption: { g: "f" },
    transfer_out: { g: "f" },
    corporate_event: { g: "f" },
    load: { g: "f" },
    redemption_deduction: { g: "m" },
    variable_management: { g: "mp" },
    trustee: { g: "m" },
    insurance_premium: { g: "mp" },
    fund_management: { g: "mp" },
    fx_spread: { g: "m" },
    current_account: { g: "m", the: "החשבון העובר ושב בבנק" },
  } satisfies Readonly<Record<Exclude<FeeKindId, "own">, { readonly g: NameForm; readonly the?: string }>>,
  /** "Larger than", after a name that is the subject, agreeing with it ("דמי החשבון הקבועים גדולים מדמי ניהול הפיקדון"). */
  larger: { m: " גדול מ", f: " גדולה מ", mp: " גדולים מ", fp: " גדולות מ" } satisfies Readonly<Record<NameForm, string>>,
  /** The rate a cost curve converts a bound in another currency at (F-84), by the currencies a bound may be typed in, as a value's input. */
  rateNames: { USD: "שער הדולר בשקלים", EUR: "שער האירו בשקלים", GBP: "שער הלירה שטרלינג בשקלים" } as Readonly<Record<string, string>>,
  /** The bar under the page's head: the deal's name and where it is kept. */
  bar: {
    label: "העסקה",
    /** The name a deal shows before the person gives one: its kind's, or a new deal's before a kind is chosen. */
    namePlaceholder: (kind: string | null) => (kind !== null && kind !== "" ? `${kind} שלי` : "עסקה חדשה"),
    saved: "נשמרת במכשיר הזה",
    unsaved: "המכשיר הזה לא שומר אותה",
  },
  /** What each group of fees is charged on (F-111), as a group's heading. */
  on: {
    "action:trade": "על כל קנייה או מכירה",
    "action:conversion": "על כל המרה",
    "action:deposit": "על כל הפקדה",
    "action:distribution": "על כל תשלום של ריבית או דיבידנד",
    "action:transfer_out": "על כל העברה החוצה",
    "action:none": "על פעולות אחרות",
    held: "על מה שמוחזק, בכל שנה",
    /** The same for a product that saves (one whose fees are charged from the savings): what has built up. */
    heldSaved: "על מה שנצבר, בכל שנה",
    account: "על החשבון, בלי קשר לסכום",
    cover: "על הכיסוי הביטוחי",
    unsaid: "בלי לומר על מה",
  } as Readonly<Record<string, string>>,
  /** A side of a trade, where a sale is priced apart from a purchase or a fee is charged on one of them alone. */
  sides: { buy: "בקנייה", sell: "במכירה" } as Readonly<Record<string, string>>,
  /** A price in words around its figures. */
  price: {
    free: "חינם",
    /** After an action's rate: what it is a share of, by the fee; `default` for the rest. */
    of: { default: "מהפעולה", fx: "מההמרה", fx_spread: "מההמרה", deposit: "מההפקדה", distribution_handling: "מכל תשלום", transfer_out: "מההעברה", exit: "מהמשיכה", insurance_premium: "מההפקדה" } as Readonly<Record<string, string>>,
    /** Before a bound, after a comma. */
    min: "מינימום ",
    max: "מקסימום ",
    /** After a share of what is held, beside its period. */
    held: "ממה שמוחזק",
    heldSaved: "ממה שנצבר",
    /** The months a rate is for, or a sum's period. */
    per: { 1: "בחודש", 3: "ברבעון", 6: "בחצי שנה", 12: "בשנה" } as Readonly<Record<number, string>>,
    /** How often a share of what is held is charged, where it is charged more often than its rate's period. */
    charged: { 1: "נגבה כל חודש", 3: "נגבה כל רבעון", 6: "נגבה כל חצי שנה", 12: "נגבה פעם בשנה" } as Readonly<Record<number, string>>,
    /** After a sum on each action, or a builder row's rate, by the fee. */
    perAction: { default: "לכל פעולה", fx: "לכל המרה", fx_spread: "לכל המרה", deposit: "לכל הפקדה", insurance_premium: "לכל הפקדה", exit: "לכל משיכה", transfer_out: "לכל העברה", corporate_event: "לכל אירוע", distribution_handling: "לכל תשלום" } as Readonly<Record<string, string>>,
    insideFund: "בתוך הקרן",
    /** After a sum for each unit traded (a price per unit, F-12). */
    perUnit: "לכל יחידה",
    /**
     * A flat price for a small action, before the rest of the price: "{flat} לכל המרה עד {upTo}. מעל זה {the price}" (F-12, F-13). A
     * percent maximum is said as a maximum, with what it is a share of: ", מקסימום 25% מהפעולה".
     */
    flat: { upTo: " עד ", above: ". מעל זה " },
    /** After the panel's flat price and its words, before the sum it holds up to: "[2.85 $] לכל המרה, עד המרה של [50 $]". */
    flatSep: ",",
    /** Between a fee's name and its price. */
    sep: ": ",
  },
  /**
   * Where a figure a template filled is from, in the note a press on its box opens: a house's price list, with the page of the document
   * where the record names one, or the regulator's data on a track; for a cell whose cases hold a figure from different places, each
   * case's (the person's own is `numbers.legend.entered`).
   */
  figureFrom: {
    list: "מהתעריפון של ",
    page: ", עמ׳ ",
    cma: "מנתוני רשות שוק ההון",
    /** A figure the cases of one cell hold from different places: each case's value, then where it is from ("בסניף: הזנתם"). */
    at: ": ",
    each: " · ",
  },
  /** The deal at a glance (F-110 to F-113). */
  /** The fees the reading leaves out, above its panels. */
  /** What the reading leaves out, above it. */
  leftOut: {
    /** Fees left out of every reading until their prices' months are in order, by name. */
    unread: "לא נקראות עד שהתאריכים שלהן מסודרים: ",
    /** The deal has fees, and none has its price yet. */
    noneRead: "עוד אין בעסקה עמלה עם מחיר.",
    /** Every fee of the deal with a price is switched off in its card's corner. */
    allOff: "כל העמלות בעסקה לא בחישוב.",
  },
  /** A price against its legal cap (F-113). */
  standing: {
    tag: { below: "מתחת לתקרה", at: "בתקרה", above: "מעל התקרה", none: "לא נמצאה תקרה בחוק" } as Readonly<Record<string, string>>,
    /** "{price}, שהם {share} מהתקרה." */
    share: { before: ", שהם ", after: " מהתקרה." },
    /** In a builder row's line: "{share} מהתקרה". */
    shareShort: " מהתקרה",
    at: "זה המקסימום שמותר לגבות.",
    above: "יותר ממה שמותר לגבות. הערך נשאר כמו שהוזן, והאתר לא מתקן אותו.",
    banned: "אסור לגבות עמלה כזו. הערך נשאר כמו שהוזן, והאתר לא מתקן אותו.",
    otherForm: "המחיר הוזן בצורה שהתקרה לא מודדת, ולכן הוא לא נבדק מולה.",
    notSourced: "לתקרה אין מקור שנבדק, ולכן המחיר לא נבדק מולה.",
    /** Whom a cap binds where it binds some providers only (its record's `binds`), and why the price is then not judged. */
    binds: { banks: "התקרה חלה רק על בנקים.", banks_and_fund_distributors: "התקרה חלה על בנקים, ועל מפיץ של הקרן שהוא לא משווק השקעות ויש לו הסכם הפצה עם הקרן." } as Readonly<Record<string, string>>,
    bindsUnjudged: " העסקה לא אומרת שהיא בבנק, ולכן המחיר לא נבדק מולה.",
    /**
     * A cap that holds only in a case the deal does not state (its record's `caveat`, F-113): what it says, after the cap's figure, or after
     * "לא נמצאה תקרה בחוק" where the record sets none. No price is judged against it.
     */
    caveat: {
      closing_account: "התקרה חלה בבנק, כשסוגרים את החשבון ומעבירים את הניירות לחשבון שלכם בגוף אחר. הכללים מזכירים לצידה גם הוצאות צד שלישי. כשהחשבון נשאר פתוח חל מחיר אחר, בפיקוח. לכן המחיר לא נבדק מולה.",
      distribution_agreement: "בנק, או מפיץ אחר של הקרן שהוא לא משווק השקעות, לא רשאי לגבות מכם על קנייה או פדיון של יחידות הקרן כשיש לו הסכם הפצה עם הקרן.",
    } satisfies Readonly<Record<NonNullable<FeeCap["caveat"]>, string>>,
    /** A cap that holds only in a case the deal does not state (F-113): its standing's tag, by the caveat, and the title of the "?" after it, which opens the caveat's words. */
    caveatTag: { closing_account: "לא נבדק: רק בסגירת חשבון", distribution_agreement: "לא נבדק: תלוי בהסכם הפצה" } satisfies Readonly<Record<NonNullable<FeeCap["caveat"]>, string>>,
    caveatAbout: "מתי התקרה חלה",
    /** The cap's line: its figure, with its unit's words after it. */
    capLine: "התקרה: ",
    /** What the cap's figure (or "לא נמצאה תקרה בחוק") opens, said before it by a screen reader: the fee's cap and the rules that set it. */
    capRules: (fee: string) => `התקרה על ${fee} והחוקים שקובעים אותה`,
    /** What "לא נמצאה תקרה בחוק" opens, said before it by a screen reader: the rules on the fee. */
    noCapRules: (fee: string) => `החוקים על ${fee}`,
    /** The spoken name of the rules that ban a fee here. */
    bannedRules: (fee: string) => `החוקים שאוסרים את ${fee}`,
    /** After a standing's tag on a card or in the glance, for a screen reader: pressing it leads to the fee's row of the law card. */
    toLaw: ", מה החוק קובע עליה",
    /** Before a price's standing: the month its price ends, or the month it starts. */
    until: "עד ",
    from: "מ־",
    now: "היום ",
  },
  /** The two columns that enter the deal: what it is, in steps, and its fees. */
  builder: {
    title: "על מה העסקה",
    kind: "סוג המוצר",
    kindChange: "להחליף",
    kindsAria: "סוגי המוצרים",
    close: "סגירה",
    track: "החברה והמסלול",
    trackNone: "לא נבחרו (לא חובה)",
    trackPick: "לבחור מסלול",
    /** The step of the house's price list the deal was filled from, where the kind has price lists; its button opens them, and a pick opens a new deal. */
    house: "תעריפון",
    houseNone: "לא נבחר (לא חובה)",
    housePick: "לבחור תעריפון",
    houseOther: "לבחור תעריפון אחר",
    /** The step that fills the deal from a price list, and its button opens the price lists. */
    fill: "מילוי מתעריפון",
    fees: "העמלות בעסקה",
    /** After a bound in a row's box. */
    minWord: "מינימום",
    maxWord: "מקסימום",
    /** The spoken name of the button that opens a fee in its panel. */
    open: (name: string) => `לפתוח את ${name}`,
    add: "אפשר להוסיף:",
    /** The fees a deal can still take, in the toolbox's column while no fee is open, each with the group heading of what it charges on. */
    palette: "אפשר להוסיף",
    paletteHint: "מקישים על עמלה, או גוררים אותה אל העסקה.",
    paletteHintTap: "מקישים על עמלה כדי להוסיף אותה.",
    unread: "התאריכים של המחירים לא מסודרים, ולכן העמלה לא נקראת.",
    /** The line a fee just taken away leaves in its place, before its name. */
    removed: "הוסרה מהעסקה: ",
    /** The line another kind of product leaves where it took several fees away, before their names. */
    removedMany: "הוסרו מהעסקה: ",
    /** The line in the panel of a fee just filled from a house's price list. */
    filled: (house: string) => `העמלה מולאה מהתעריפון של ${house}`,
    /** The action on the undo line that puts the deal back as it was. */
    undo: "ביטול",
    /** A field's spoken name: the fee, then the figure. */
    fieldName: (fee: string, field: string) => `${fee}, ${field}`,
    /** The facts a row says beside its prices. */
    facts: {
      /** A fee whose rate or sum nobody typed yet: it is not read until it is. */
      noPrice: "עוד לא הוזן מחיר",
      insideFund: "נגבים בתוך הקרן",
    },
  },
  /**
   * A fee the reading leaves out because a figure of its price is not given yet (lib/fee-deal/unpriced.ts): its card's note, the line under
   * the cell that misses it, and the reading's tab for an action whose every fee is so.
   */
  unpriced: {
    /** The note's lead, agreeing with the fee's name (`nameForms`; a fee of the person's own takes `m`): "לא מחושבת: חסר מחיר בניירות ערך בתל אביב, באינטרנט ובאפליקציה." */
    label: { m: "לא מחושב", f: "לא מחושבת", mp: "לא מחושבים", fp: "לא מחושבות" } as Readonly<Record<string, string>>,
    /** After it, the cases named inside a sentence (`casesWhere`; none for a fee whose price changes by nothing). */
    noPrice: (where: string | null) => (where !== null && where !== "" ? `חסר מחיר ${where}.` : "חסר מחיר."),
    /** The link after the note: to the case whose price is missing, or to the price of a fee whose price changes by nothing. */
    toCase: "למקרה הזה",
    toPrice: "למחיר",
    /** What a price is missing, by the figure (`Missing`): the cell's line ("חסר הסכום ליחידה."), and the reading's line about the fee. */
    missing: { rate: "חסר האחוז", unit: "חסר הסכום ליחידה", sum: "חסר הסכום", price: "חסר מחיר" } as Readonly<Record<string, string>>,
    /** What is missing as the cell's line says it, a sentence of its own. */
    line: (missing: string) => `${missing}.`,
    /** The reading's button that opens where it is missing, by the figure. */
    enter: { rate: "להזין את האחוז", unit: "להזין את הסכום", sum: "להזין את הסכום", price: "להזין את המחיר" } as Readonly<Record<string, string>>,
    /** The reading's tab whose every fee is so, in place of its chart: "קנייה או מכירה עוד לא מחושבת" (`male`: "מחושב"). */
    tab: (noun: string, male: boolean) => `${noun} עוד לא ${male ? "מחושב" : "מחושבת"}`,
    /**
     * Its line about each fee: "בעמלת קנייה ומכירה חסר הסכום ליחידה, בניירות ערך בתל אביב, באינטרנט ובאפליקציה."; `fee`, its name after the
     * lead `feeIn`, and `missing`, the figure (`missing`).
     */
    feeIn: "ב־",
    feeLine: (fee: string, missing: string, where: string | null) => (where !== null && where !== "" ? `${fee} ${missing}, ${where}.` : `${fee} ${missing}.`),
    /**
     * A case named inside a sentence: the lead a named value takes by its thing, where its words say no place of their own ("ניירות ערך
     * בתל אביב" is said "בניירות ערך בתל אביב"; "בסניף" as it is); between its things; and between two cases.
     */
    inSentence: { what: "ב־", held: "ב־", track: "ב־" } as Readonly<Record<string, string>>,
    thingSep: ", ",
    caseSep: "; ",
  },
  /** The left column: every field of the chosen fee. */
  panel: {
    title: "העמלה שבחרתם",
    ownName: "שם העמלה",
    forms: { free: "חינם", action: "אחוז מכל פעולה", held: "אחוז ממה שמוחזק", sum: "סכום קבוע", perAction: "סכום לכל פעולה", perUnit: "סכום לכל יחידה", perDollar: "אגורות לכל דולר" } as Readonly<Record<string, string>>,
    /** The price parts beyond a rate and its bounds, by the name the reading's sheets give them (values.ts `inputKey`; reading.ts `UNIT_PRICE_KEY`). */
    parts: { cap: "המקסימום באחוזים", flat: "המחיר הקבוע לפעולה קטנה", upTo: "עד כמה חל המחיר הקבוע", discount: "ההנחה", third: "העמלה של הצד השלישי", thirdMin: "המינימום של הצד השלישי", thirdMax: "המקסימום של הצד השלישי", refund: "ההחזר", perSecurity: "המקסימום לכל נייר ערך", unitPrice: "מחיר יחידה" },
    howMuch: "כמה",
    min: "מינימום",
    max: "מקסימום",
    /** An empty bound's box. */
    empty: "—",
    /** The spoken name of the price's currency, the choice in a box of it (the sum per unit's, else the minimum's), for all its sums. */
    currency: "המטבע של הסכומים",
    currencies: { ILS: "שקלים", USD: "דולרים", EUR: "אירו", GBP: "לירות שטרלינג" } as Readonly<Record<string, string>>,
    signs: { ILS: "₪", USD: "$", EUR: "€", GBP: "£" } as Readonly<Record<string, string>>,
    per: "לכל",
    perOptions: { 1: "לחודש", 3: "לרבעון", 6: "לחצי שנה", 12: "לשנה" } as Readonly<Record<number, string>>,
    every: "נגבה כל",
    everyOptions: { 1: "חודש", 3: "רבעון", 6: "חצי שנה", 12: "שנה" } as Readonly<Record<number, string>>,
    sumEvery: "כל כמה זמן",
    sumEveryOptions: { 1: "בחודש", 3: "ברבעון", 6: "בחצי שנה", 12: "בשנה" } as Readonly<Record<number, string>>,
    /** A sum past what a deal keeps (model.ts, `SUM_MAX`). */
    tooLarge: "הזינו סכום עד מיליארד ₪.",
    perCharge: "לכל חיוב",
    /** The percent maximum (a share of the action that the fee never passes, F-12), after its box the action it is a share of. */
    cap: "מקסימום באחוזים",
    /** Before the sum the flat price holds up to, by the fee: "[2.85 $] לכל המרה, עד המרה של [50 $]". */
    upTo: { default: "עד פעולה של", fx: "עד המרה של" } as Readonly<Record<string, string>>,
    /** The last price, which holds on with no end. */
    noEnd: "מכאן והלאה",
    /**
     * A price that changes with time (F-110): the divider between two prices ("מ־" and the month the later starts, its box's spoken name,
     * its bin), and the line a change taken away leaves.
     */
    change: {
      from: "מ־",
      month: "החודש שהמחיר משתנה בו",
      remove: "להסיר את השינוי במחיר",
      removed: "השינוי במחיר הוסר: המחיר שאחריו חזר להיות המחיר שלפניו.",
      /** A month the prices change in already, refused at the box that asks where a price splits: "המחיר כבר משתנה ב־05.2027.". */
      taken: (month: string) => `המחיר כבר משתנה ב־\u2066${month}\u2069.`,
    },
    salePrices: "המחיר במכירה",
    /** Over the purchase's prices where the sale is priced apart. */
    buyPrices: "המחיר בקנייה",
    /** The bin beside it: the sale priced as the purchase again. */
    saleRemove: "להסיר את המחיר הנפרד למכירה",
    oneSide: { buy: "נגבית רק בקנייה", sell: "נגבית רק במכירה" } as Readonly<Record<string, string>>,
    remove: "להסיר את העמלה",
    /** Opens the site's explanation of the fee (its glossary card). */
    whatIs: "מה זה",
    /** Fills this fee's price from a house's price list. */
    fill: "למלא מתעריפון",
    /** Closes the panel; no fee is chosen then. */
    close: "סגירה",
  },
  /**
   * A fee whose price changes by things (F-114), its cases, the parts of a price and the toolbox that adds them (rows.ts, panel.ts, toolbox.ts), the
   * reading's picks (reading.ts) and what the reading states without computing (method §10.6, "What the page states and does not compute").
   */
  cases: {
    /** The head of a fee's cases, before the things it changes by. */
    changesBy: "המחיר משתנה לפי",
    /** Each thing a price may change by, as a chip and as a part in the toolbox (shapes.ts, `ByKind`). */
    things: { what: "מה קונים", held: "מה מחזיקים", channel: "הערוץ", track: "המסלול", currency: "המטבע", actionSize: "גודל הפעולה", portfolioSize: "גודל התיק", volume: "היקף המסחר בחודש", count: "מספר הפעולות בחודש", own: "תנאי משלכם" } as Readonly<Record<string, string>>,
    /** The size of the action, by the fee: its own action's size ("גודל ההמרה"); `default` for a fee on a purchase or a sale. */
    actionSize: { default: "גודל הפעולה", fx: "גודל ההמרה", fx_spread: "גודל ההמרה", deposit: "גודל ההפקדה", insurance_premium: "גודל ההפקדה", exit: "גודל המשיכה", transfer_out: "גודל ההעברה", distribution_handling: "גודל התשלום" } as Readonly<Record<string, string>>,
    /** The values the site names, by thing (shapes.ts, `LIST_IDS`). */
    values: {
      what: { tase: "ניירות ערך בתל אביב", mutualFunds: "קרנות נאמנות", moneyMarket: "קרנות כספיות", makam: "מק״מ", us: "ניירות ערך בחו״ל, בארה״ב", europe: "ניירות ערך בחו״ל, באירופה", world: "ניירות ערך בחו״ל, בשאר העולם" } as Readonly<Record<string, string>>,
      channel: { branch: "בסניף", phone: "בטלפון", direct: "באינטרנט ובאפליקציה" } as Readonly<Record<string, string>>,
      currency: { USD: "מדולר או לדולר", EUR: "מאירו או לאירו", GBP: "מלירה שטרלינג או ללירה שטרלינג", other: "ממטבע אחר או למטבע אחר" } as Readonly<Record<string, string>>,
    },
    /**
     * A case naming every value abroad but those another case names: "מחוץ ל" and theirs ("בחו״ל, מחוץ לארה״ב"); several joined by "ול"
     * ("מחוץ לארה״ב ולאירופה").
     */
    outside: { lead: "מחוץ ל", and: " ול", names: { us: "ארה״ב", europe: "אירופה", world: "שאר העולם" } as Readonly<Record<string, string>> },
    /** A case's value that is any value of its thing, said fainter than a named one. */
    any: { what: "בכל מה שקונים", held: "בכל מה שמוחזק", channel: "בכל ערוץ", track: "בכל מסלול", currency: "בכל מטבע", actionSize: "בכל גודל", portfolioSize: "בכל גודל תיק", volume: "בכל היקף", count: "בכל מספר", own: "בכל ערך" } as Readonly<Record<string, string>>,
    /** A range's step: up to its top, or above the last top; the unit after a count of units or of actions. */
    upTo: "עד ",
    over: "מעל ",
    units: { units: "יחידות", actions: "פעולות" } as Readonly<Record<string, string>>,
    /** Between a case's values for two things. */
    sep: " · ",
    /** A case's row, spoken: the button that opens it, before its values. */
    openCase: "לפתוח את המקרה: ",
    /**
     * The workbench's table of a fee's cases (band-layout.ts): each part row's head, the price's by what every case's price is (a share, a
     * sum, else a price); a ladder's step between
     * two tops ("100,000 עד 500,000 ₪"); a step's top typed in place, spoken; and the place of a grid no case holds, spoken.
     */
    /** A value of the person's own typed with a name the list has already. */
    valueTaken: "״{name}״ כבר ברשימה.",
    /** The plus under a grid's row, and the quiet button after the parts said once for every case, that open the toolbox on all those cases (after its plus). */
    rowAdd: { strip: "חלק לכל השורה", allCases: "חלק לכל המקרים" },
    /** The parts every case holds alike, said once over the cases' band: the row's spoken name, and where a cell of it stands, for its bin. */
    everyCase: { parts: "החלקים שבכל המקרים", where: "בכל המקרים" },
    rowHeads: { rate: "שיעור", sum: "סכום", price: "מחיר", min: "מינימום", max: "מקסימום", cap: "מקסימום באחוזים", flat: "מחיר קבוע לפעולה קטנה", maxPerSecurity: "מקסימום לכל נייר ערך", discount: "הנחה", third: "צד שלישי", until: "שינוי במחיר", offset: "קיזוז", refund: "החזר", notes: "עוד על המחיר" } as Readonly<Record<string, string>>,
    /** Read as rows, the line of the parts one cell holds for every case, led by the thing's any-words ("בכל מסלול:") where every value has a case, else by `everyCase.where` (case-words.ts, `onceLead`). */
    onceLead: "{any}:",
    stepBetween: " עד ",
    stepTop: "הגבול העליון של המדרגה",
    /** A top typed in place that would not stay between its neighbours: "בין 100,000 ל־500,000". */
    stepTopRange: (from: string, to: string | null) => (to === null ? `מעל ${from}` : `בין ${from} ל־${to}`),
    emptyPlace: "להוסיף מקרה כאן: ",
    /**
     * The add slots of a fee's table: a case ("+ מקרה"), a ladder's step ("+ מדרגה"), a grid's row or column by its thing's name; the
     * question a step asks (its boundary alone, and what it does), and the line under a grid's new values.
     */
    addSlot: { case: "מקרה", step: "מדרגה" },
    /**
     * The plus knobs beside a table's heads, spoken and in their title: at the heads' end, a case, a step, or a value of the thing by its
     * kind; between two heads, the same with the two it stands between; and the head menu's inserts, before or after that head.
     */
    addKnob: {
      case: "הוספת מקרה",
      step: "הוספת מדרגה",
      value: { what: "הוספת סוג של מה שקונים", held: "הוספת סוג של מה שמחזיקים", channel: "הוספת ערוץ", track: "הוספת מסלול", currency: "הוספת מטבע", own: "הוספת ערך" } as Readonly<Record<string, string>>,
      between: "{add} בין ״{a}״ ל״{b}״",
    },
    insertMenu: { before: "הוספה לפני", after: "הוספה אחרי" },
    /** The ✕ at the end of one part line in a cell, after a long rest on it: what it takes from the case ("להסיר מהמקרה: מקסימום"). */
    partOff: "להסיר מהמקרה: {part}",
    /** A closed fee card's duplicate in its corner under the pointer (its bin there says `panel.remove`), and the same in its grip's menu. */
    /** The undo line of a grid's whole case pasted over other cases' prices ("מק״מ · בסניף: המחיר הוחלף."). */
    pastedWhole: "{where}: המחיר הוחלף.",
    feeCorner: { duplicate: "לשכפל את העמלה" },
    addStep: { ask: "{thing}: איפה הגבול של המדרגה החדשה?", note: "המדרגה שהגבול נופל בה תתפצל לשתיים, ושתיהן יישארו במחיר שלה עד שתשנו אותו.", field: "הגבול החדש", taken: "יש כבר מדרגה שמתחילה כאן." },
    /** The switch above a grid of a fee that changes by three things, spoken. */
    switchLabel: "המקרים של",
    /** The line an undone case or thing leaves (undo.ts). */
    caseRemoved: "המקרה הוסר.",
    /**
     * What a grip lifts and a knob stretches (lifted.ts, fee-cases.tsx): the undo line of a thing dropped in the bin or of a stretch that
     * fills a grid's empty place, why another fee does not take a part, each grip's spoken name and menu, a knob's spoken name and how far
     * it reaches, the words under a cell that covers its whole row, a copied row's or column's name, and the question of one case split by
     * a thing.
     */
    lifted: {
      step: "המדרגה {name} נמחקה.",
      row: "השורה ״{name}״ נמחקה.",
      column: "העמודה ״{name}״ נמחקה.",
      cases: "המקרים הוסרו.",
      stretched: "המחיר חל עכשיו גם על התאים שלידו.",
      /** A cell stretched over neighbours that held their own: what they held is written over, and the undo brings it back. */
      stretchedOver: "המחיר חל עכשיו גם על התאים שלידו, במקום מה שהיה בהם.",
      /** One note taken away alone; a part dropped on a case that had that row's part ("מה שהיה ב״מינימום״ הוחלף."). */
      noteRemoved: "ההערה נמחקה.",
      replaced: "מה שהיה ב״{what}״ הוחלף.",
      /** A part applied to a head's cases that replaced what some of them held, each named by what tells it apart ("באינטרנט ובאפליקציה: מה שהיה ב״מקסימום״ הוחלף."). */
      replacedIn: "{where}: מה שהיה ב״{what}״ הוחלף.",
      /** A case dropped on a grid's place no case holds. */
      movedCase: "המקרה עבר למקום הריק.",
      /** Two cases of a grid that swapped places, one dropped on the other's cell. */
      swappedCases: "שני המקרים החליפו מקומות.",
      /** A cell stretched back: where it left, and the line of what it took there ("בסניף: המינימום נמחק."). */
      shrunk: "{where}: {what}",
      part: { price: "המחיר נמחק.", min: "המינימום נמחק.", max: "המקסימום נמחק.", cap: "המקסימום באחוזים נמחק.", flat: "המחיר הקבוע לפעולה קטנה נמחק.", maxPerSecurity: "המקסימום לכל נייר ערך נמחק.", discount: "ההנחה נמחקה.", third: "העמלה של הצד השלישי נמחקה.", until: "השינוי במחיר נמחק.", offset: "הקיזוז נמחק.", refund: "ההחזר נמחק.", notes: "ההערות על המחיר נמחקו." },
      notHere: "העמלה הזו לא יכולה לקבל את החלק הזה.",
      /**
       * A part of a later price lifted onto another fee with no price starting that month ("לעמלה הזו אין מחיר שמתחיל באוגוסט 2027."), and
       * a part of a sale priced apart onto one whose sale is priced as its purchase.
       */
      noPriceFrom: "לעמלה הזו אין מחיר שמתחיל ב{month}.",
      noSale: "לעמלה הזו אין מחיר אחר למכירה.",
      /**
       * A sum moved onto a price counted in another currency: a figure carries its own, and one currency serves all of a price's sums, so a
       * price that keeps a sum in another does not take it ("המקסימום בשקלים והמינימום כאן בדולרים."); a head names each case it left out.
       */
      currency: {
        sumIn: { ILS: "בשקלים", USD: "בדולרים", EUR: "באירו", GBP: "בלירות שטרלינג", trade: "במטבע העסקה" } as Readonly<Record<string, string>>,
        sumOf: { amount: "המחיר", min: "המינימום", max: "המקסימום", flat: "המחיר הקבוע לפעולה קטנה", upTo: "הסכום שעד אליו המחיר קבוע", refund: "ההחזר" } as Readonly<Record<string, string>>,
        clash: "{moved} {from} ו{other} כאן {here}",
        shekelsOnly: "{moved} {from}, וכל הסכומים כאן בשקלים",
        leftOut: "{where}: לא השתנה, כי {why}.",
      },
      /** A grip's spoken name, before what it lifts; `colOnly`, the last case's, which only duplicates it. */
      grip: { col: "להזיז או למחוק את המקרה: ", colOnly: "לשכפל את המקרה: ", step: "למחוק את המדרגה: ", row: "להזיז את השורה: ", column: "להזיז את העמודה: ", cell: "להזיז או למחוק: ", partRow: "למחוק את השורה: ", thing: "להחליף בין השורות לעמודות: " },
      menu: { duplicateRow: "שכפול השורה", duplicateColumn: "שכפול העמודה", up: "הזזה למעלה", down: "הזזה למטה", before: "הזזה ימינה", after: "הזזה שמאלה", remove: "מחיקה", swap: "החלפה בין השורות לעמודות", swapWith: "החלפה עם {thing}", addRow: "הוספת חלק לכל השורה", addAllCases: "הוספת חלק לכל המקרים", applyRow: "להחיל על כל השורה", applyAll: "להחיל על כל המקרים" },
      /** A carried thing's words, which the bin says while it is over it ("משחררים כדי למחוק: השורה ״בסניף״"). */
      name: { row: "השורה ״{name}״", column: "העמודה ״{name}״", step: "המדרגה {name}", case: "המקרה ״{name}״", partRow: "השורה ״{name}״" },
      copyName: "{name} (עותק)",
      knob: "למתוח את המחיר על התאים שלידו",
      /** A cell's own bin, in its corner: what it takes away ("למחוק: מקסימום · מק״מ"). */
      binCell: "למחוק: {where}",
      knobDown: "למתוח את המחיר על התאים שמעליו ומתחתיו",
      /** A figure at rest, which a tap turns into its box: "לשנות: מינימום". */
      edit: "לשנות: ",
      reach: "חל על {k} מתוך {n} {things}",
      things: { what: "סוגים", held: "סוגים", channel: "ערוצים", track: "מסלולים", currency: "מטבעות", actionSize: "גדלים", portfolioSize: "גדלים", volume: "היקפים", count: "מספרים", own: "ערכים" } as Readonly<Record<string, string>>,
      splitNote: "רק המקרה הזה יתפצל: כל ערך שתסמנו יתחיל במחיר שלו, ושאר המקרים יחולו בכל ערך.",
      splitRefused: "אי אפשר לפצל רק את המקרה הזה: מקרה אחר היה נקרא אז במחיר אחר. אפשר להוסיף את התנאי לכל העמלה.",
    },
    /**
     * The line a thing taken away leaves (undo.ts), naming it as the menu did: how many cases merged into how many, that none merged, or
     * that the fee kept one case's price, the person's track's where a case is theirs (`slimOwn`), else the first case's.
     */
    /** A thing added at one tap from the toolbox, split at once into its usual values (things.ts `usualBy`), on its undo line. */
    byAdded: "המחיר משתנה עכשיו לפי {thing}: {values}. את הערכים משנים ומוסיפים בכותרות.",
    /** The toolbox's line while it adds to every case of a fee at once ("+ חלק לכל המקרים"), in place of `addTo`. */
    addToAll: "להוסיף לכל המקרים",
    /** The toolbox's line while it adds to every case of a grid's row at once, before the row's value: "להוסיף לכל השורה: בארה״ב". */
    addToRow: "להוסיף לכל השורה: ",
    /**
     * Why a card is off while the toolbox adds to several cases at once (toolbox.ts `CasesOff`), under its group: it is set in each case on
     * its own, some cases have it and others not, the cases would ask its amount in different currencies or over different periods, or a
     * case's price cannot hold it.
     */
    /** Between a group's cards and their reason, where the group's off cards have several reasons: "מינימום, מקסימום: …". */
    offOf: ": ",
    casesOff: {
      perCase: "מוסיפים את זה בכל מקרה לבד, אחרי שפותחים אותו.",
      someHave: "אין ערך אחד לכולם, כי רק בחלק מהמקרים זה כבר קיים.",
      currencies: "סכום אחד לא מתאים לכולם, כי המקרים במטבעות שונים.",
      periods: "ערך אחד לא מתאים לכולם, כי המקרים סופרים את זה לתקופות שונות.",
      cannot: "אי אפשר להוסיף לכולם, כי יש מקרים שהמחיר שלהם לא יכול לקבל את זה.",
    },
    /** The purchase's price in a line where the sale is priced apart, before it: "בקנייה: 0.25% לכל פעולה". */
    buySaid: "בקנייה: ",
    /** A sale priced apart in a line, before its price: "במכירה: חינם". */
    saleSaid: "במכירה: ",
    /** A value the "+" beside a thing's heads adds in the person's words, renamed in its head: "מסלול 3". */
    newValue: "{noun} {n}",
    /** A head's grip menu: its value's name typed again in place (a double-click on the head does the same). */
    renameValue: "לשנות שם",
    /** The field a head's name is typed in. */
    renameLabel: "שם חדש: {name}",
    /** The two tracks a fee is split into at one tap, renamed in their heads. */
    usualTracks: ["מסלול 1", "מסלול 2"],
    byRemoved: {
      merged: "המחיר כבר לא משתנה לפי {thing}: {from} מקרים הם עכשיו {to}.",
      kept: "המחיר כבר לא משתנה לפי {thing}. המקרים נשארו כמו שהם, כי הם שונים גם בדבר אחר.",
      slim: "המחיר כבר לא משתנה לפי {thing}. נשאר המחיר של המקרה הראשון.",
      slimOwn: "המחיר כבר לא משתנה לפי {thing}. נשאר המחיר של המסלול שלכם.",
    },
    /**
     * The line a price's charge taken away by its bin leaves (undo.ts): the price charges nothing now, and what went with the charge, by
     * name ("המחיר עכשיו חינם, והמינימום והמקסימום הוסרו.").
     */
    formChanged: {
      plain: "המחיר עכשיו חינם.",
      lost: "המחיר עכשיו חינם, ו{parts} {verb}.",
      one: "הוסר",
      many: "הוסרו",
      and: "ו",
      parts: {
        min: "המינימום",
        max: "המקסימום",
        cap: "המקסימום באחוזים",
        flat: "המחיר הקבוע לפעולה קטנה",
        maxPerSecurity: "המקסימום לכל נייר ערך",
        discount: "ההנחה",
        third: "העמלה של הצד השלישי",
        offset: "הקיזוז מול עמלה אחרת",
        refund: "ההחזר",
        unfilled: "ההערה על הוראה שלא בוצעה",
        unfilledClerk: "ההערה על הוראה דרך פקיד שלא בוצעה",
        unfilledClerkAbroad: "ההערה על הוראה דרך פקיד שלא בוצעה",
        capRead: "ההערה על המקסימום באחוזים",
        partial: "ההערה על ביצוע חלקי",
        inTrade: "הסכומים במטבע של העסקה",
      },
    },
    /**
     * A thing of the band's head, opened while its fee is open: its values in the cases, the action that drops it, and what that does. The
     * cases that merge keep the person's track's price where one of them is theirs (`mergeOwn`, `slimOwn`), else the first one's.
     */
    thingMenu: {
      title: "המקרים מבחינים בין:",
      stop: "להפסיק להבחין לפי {thing}",
      merge: "{from} מקרים יהיו {to}: מקרים שנבדלים רק בזה יאוחדו, במחיר של הראשון מהם.",
      mergeOwn: "{from} מקרים יהיו {to}: מקרים שנבדלים רק בזה יאוחדו, במחיר של המסלול שלכם אם הוא ביניהם, ואחרת במחיר של הראשון מהם.",
      kept: "המקרים יישארו כמו שהם, כי הם שונים גם בדבר אחר.",
      slim: "לעמלה יישאר מחיר אחד: המחיר של המקרה הראשון.",
      slimOwn: "לעמלה יישאר מחיר אחד: המחיר של המסלול שלכם.",
    },
    /** The toolbox: what it adds to, how, and its groups' heads. */
    addTo: "להוסיף למקרה: ",
    /**
     * A place a held card can go (places.ts `placeWords`), in its landing copy's spoken name: one of the open case's prices, "למחיר במכירה
     * מינואר 2027" (`sides` only where the sale is priced apart; a price's months where its side has several), or the case or a slim fee
     * as a whole.
     */
    place: { price: "למחיר", sides: { buy: "בקנייה", sell: "במכירה" } as Readonly<Record<string, string>>, from: "מ־", until: "עד ", case: "למקרה", fee: "לעמלה" },
    /** The landing copy of a held card at a place it can go, spoken: "להוסיף ״הנחה % מהמחיר״ למחיר מינואר 2027". */
    addHere: "להוסיף ״{card}״ {place}",
    /**
     * The toolbox's line while a card is held, in place of its hint: what is being added (the card's words), and what to do, by the kind of
     * place it goes (places.ts `Place`), where its landing copy stands: in each price; at the foot of each side's prices, the divider it
     * adds (the month a price changes from); the case as a whole (a card has one such place, so it is added at once, and these words stand
     * for the kind's sake). Its button, `dealCases.toolbox.letGo`, lets the card go.
     */
    hold: {
      price: "מוסיפים {card}: מקישים על המקום המסומן במחיר שאליו להוסיף.",
      side: "מוסיפים {card}: מקישים על המקום המסומן בסוף המחירים בקנייה או בסוף המחירים במכירה.",
      fee: "מוסיפים {card}: מקישים על המקום המסומן במקרה.",
    },
    /** The line "+ התאריך" in the line above, while it is held: "מוסיפים תאריך שהמחיר משתנה בו: …". */
    dateHeld: "תאריך שהמחיר משתנה בו",
    /** Why a charge's card is off: every price of the case already charges, in another way; the bin of what a price charges makes it free. */
    charging: "כל המחירים כבר גובים בדרך אחרת. כדי לגבות בדרך הזו, מסירים קודם את מה שגובים במחיר.",
    /** Why the card "חינם" is off: no price of the case charges anything. */
    allFree: "כל המחירים כאן כבר חינם.",
    groups: { charge: "כמה גובים", off: "מה יורד מהמחיר", bound: "מינימום ומקסימום", by: "המחיר משתנה לפי", rule: "כללי הגבייה" } as Readonly<Record<string, string>>,
    /** The toolbox's line under "המחיר משתנה לפי" that splits the price at a month: "+ התאריך". */
    dateLine: "התאריך",
    /** The toolbox's rows of what the price changes by: what is bought and where, a size or an amount. */
    byRows: { what: "מה ואיפה", size: "גודל וכמות" },
    /** A part of a price, as a toolbox card and as the open case's line; `perAction` and `of` follow the fee (`price.perAction`, `price.of`). */
    parts: {
      perUnit: "לכל יחידה",
      /** A conversion's price for each dollar converted, around its box: "[1.5] אגורות לכל דולר" (Psagot's "1.5 אגורות עבור כל דולר"). */
      perDollar: { sign: numbers.agorot, tail: "לכל דולר" },
      discount: { lead: "הנחה ", tail: " מהמחיר", alsoMin: ", גם על המינימום" },
      third: "ועוד עמלה של צד שלישי",
      /** A third party's fee named in the list's words: "ועוד עמלת הברוקר". */
      thirdOf: "ועוד עמלת ",
      thirdNone: "בלי סכום בתעריפון",
      /** Before the month a later price starts, centred on the line between two prices at rest: "מינואר 2027". */
      from: "מ־",
      min: "מינימום ",
      max: "מקסימום ",
      /** Before a price's figure its source prints as the most it may be (`Sourced.ceiling`): a conversion's spread, "עד 0.8% לכל המרה" (F-13). */
      ceiling: "עד ",
      /** A held share's maximum on each security, after its sum: "מקסימום 7,500 ₪ לכל נייר ערך בכל חיוב" (§10.6's stated parts). */
      perSecurity: { each: " לכל נייר ערך", charge: " בכל חיוב" },
      /** After a bound's sum: on each action, by the fee (`price.perAction` names the action). */
      boundPer: { default: "לפעולה", fx: "להמרה", fx_spread: "להמרה" } as Readonly<Record<string, string>>,
      offset: "מתקזזת מול עמלה אחרת",
      /** An offset against a named fee: "מתקזזת מול {fee} של אותו חודש". */
      offsetOf: { lead: "מתקזזת מול ", tail: " של אותו חודש" },
      /** Sums in the trade's currency that the list prints for some currencies only (data-schema §3.6a item 1): a trade in another has no bound. */
      inTradeFor: (currencies: readonly string[]) => `הסכומים במטבע של העסקה, רק לעסקאות ב${andList(currencies)}`,
      refund: "החזר ",
      notes: { unfilled: "גם על הוראה שלא בוצעה", unfilledClerk: "במינימום על הוראה דרך פקיד שלא בוצעה, לא בקרנות נאמנות", unfilledClerkAbroad: "במינימום על הוראה דרך פקיד שלא בוצעה", capRead: "המקסימום באחוזים גובר על המינימום, לפי קריאת האתר", partial: "כל ביצוע חלקי בנפרד", inTrade: "הסכומים במטבע של העסקה", sale: "מכירה במחיר אחר" } as Readonly<Record<string, string>>,
      flat: { lead: "מחיר קבוע ", tail: " עד " },
      /** The toolbox's card of a flat price for a small action, by the fee: "מחיר קבוע לפעולה קטנה, עד ☐", a conversion's "להמרה קטנה". */
      /** In a discount in edit: the switch that takes it off the minimum too. */
      discountOnMin: "גם על המינימום",
      /** In a third party's fee in edit: whose fee it is, in the list's words, and the form of its price. */
      thirdWho: "שם הצד השלישי",
      thirdForm: "המחיר של הצד השלישי",
      /** In an offset in edit, before its fee is chosen. */
      offsetPick: "בחרו עמלה",
    },
    /** Why a thing cannot be added. */
    full: "המחיר יכול להשתנות לפי שלושה דברים לכל היותר.",
    /** Adding a thing: the question for its values, asked once, and what the copies come to. */
    ask: {
      what: "לפי מה קונים: מה קונים לפי התעריפון שלכם?",
      held: "לפי מה מחזיקים: מה מחזיקים לפי התעריפון שלכם?",
      channel: "לפי הערוץ: אילו ערוצים יש בתעריפון שלכם?",
      currency: "לפי המטבע: אילו מטבעות יש בתעריפון שלכם?",
      track: "לפי המסלול: אילו מסלולים יש בתעריפון שלכם?",
      own: "תנאי משלכם: מה התנאי, ומה הערכים שלו?",
      range: "{thing}: עד כמה חל המחיר הראשון?",
    } as Readonly<Record<string, string>>,
    /** Each copied case, by the thing: "כל מקרה יועתק לכל ערוץ שסימנתם, עם המחיר שלו." */
    copies: { lead: "כל מקרה יועתק לכל ", tail: " שסימנתם, עם המחיר שלו.", range: "כל מקרה יועתק ל״עד״ ול״מעל״, עם המחיר שלו.", count: "{from} מקרים יהיו {to}." },
    /** The noun a copy is made for, by the thing. */
    copyNoun: { what: "סוג", held: "סוג", channel: "ערוץ", currency: "מטבע", track: "מסלול", own: "ערך" } as Readonly<Record<string, string>>,
    /** The line for a value in the person's own words under a list's values, by the thing where it has its own, else the general one. */
    otherValue: "משהו אחר, בשם משלכם",
    otherBy: { channel: "ערוץ אחר" } as Partial<Readonly<Record<string, string>>>,
    /** Adds a value typed in the person's words to the values asked, ticked. */
    addValue: "להוסיף לרשימה",
    /** A condition of the person's own, its name asked first. */
    ownLabel: "התנאי, במילים שלכם",
    add: "להוסיף",
    cancel: "ביטול",
    /** A case's slot, opened: what it names, several may be ticked; a track by name with the person's own; a range's step. */
    slot: {
      list: "{thing} במקרה הזה. אפשר לסמן כמה.",
      trackName: "שם המסלול, כמו שהוא כתוב אצלכם",
      myTrack: "זה המסלול שלי",
      range: "{thing} במקרה הזה",
      before: "המקרה שלפניו: ",
      /** A value of the person's own, typed under a list: its name, and for what is bought or held, where it is bought and its currency. */
      ownName: "השם, כמו שהוא כתוב אצלכם",
      /** A typed value's name, by the thing where it has its own words (a track's). */
      nameBy: { track: "שם המסלול, כמו שהוא כתוב אצלכם" } as Partial<Readonly<Record<string, string>>>,
      ownPlace: "איפה זה נקנה",
      israel: "בארץ",
      abroad: "בחו״ל",
      ownCurrency: "המטבע",
      /** A foreign currency the value does not name (a value saved so). */
      otherCurrency: "מטבע אחר",
      /** A range's unit, spoken. */
      unit: "היחידה",
    },
    /** The reading's first line: the picks it is read for. */
    readFor: "קוראים את העסקה בשביל",
    readForLine: "כל עמלה נקראת במקרה שבחרתם כאן. עמלה שמשתנה לפי גודל הפעולה נקראת בכל הגדלים, בגרף שלמטה.",
    /** A fee the picks give no case (F-114), as its line in the glance and its slim line say it. */
    unmatched: "בתעריפון שהוזן אין מחיר למה שבחרתם, ולכן העמלה לא נקראת.",
    /** A fee whose sums are in the action's currency, read for something bought in a currency the deal does not know. */
    noCurrency: "הסכומים שלה במטבע של העסקה, ובמה שבחרתם המטבע לא ידוע. לכן העמלה לא נקראת.",
    /** A fee whose sums in the trade's currency the list prints for other currencies only (F-114, data-schema §3.6a item 1). */
    notPrinted: "התעריפון לא מדפיס את הסכומים שלה למטבע של מה שבחרתם, רק למטבעות אחרים, ולכן העמלה לא נקראת.",
    /** A fee the law bans here (the rule table's ban), as its card, its line in the glance and the law card say it, before its rules. */
    ban: {
      /** `stated` is the words that state the ban, which open its rules (D116). */
      law: { before: "כללי הבנקאות", stated: "אוסרים על בנק לגבות אותה על מה שבחרתם", after: ", ולכן היא לא עולה כלום." },
      /** Where the rules ban it only read together (MF-71): the site's reading, not their words. */
      reading: { before: "לפי כללי הבנקאות, בקריאת האתר,", stated: "בנק לא גובה אותה על מה שבחרתם", after: ", ולכן היא לא עולה כלום." },
      /** BANK-51: a new bank, for five years from its licence, is outside the rules' closed list and tariffs (ss. 9ט, 9י). */
      newBank: "בנק חדש, בחמש השנים הראשונות מהרישיון שלו, לא כפוף לכללים האלה.",
      /** MF-71: the distribution fee a bank may charge on money-market units where the fund's manager has no agreement with it, around its figure (`distribution_fee_max_without_agreement`). */
      distribution: { before: "על יחידות של קרן כספית בנק עדיין יכול לגבות עמלת הפצה של עד", after: "בשנה, אם אין לו הסכם הפצה עם מנהל הקרן." },
    },
    /** What the reading states without computing (§10.6), after the fee's name and ": ". */
    stated: {
      third: "נוספת עמלה של צד שלישי בלי סכום בתעריפון, ולכן הפעולה עולה יותר ממה שמוצג.",
      thirdOf: { lead: "נוספת עמלת ", tail: " בלי סכום בתעריפון, ולכן הפעולה עולה יותר ממה שמוצג." },
      offset: { lead: "מתקזזת מול ", tail: " של אותו חודש, עד הסכום שלה. האתר מראה אותה בסכום המלא." },
      refund: { lead: "יש החזר של ", tail: ". האתר לא מנכה אותו." },
      unfilled: "נגבית גם על הוראה שלא בוצעה.",
      /** At a bank, in the terms of the Bank of Israel's fee rules (BRK-71, notes to part 4(א)(1)); `stated` is the words that state BRK-71 (D116). */
      unfilledClerk: { lead: "בניירות ערך בבורסה בתל אביב, חוץ מקרנות נאמנות, ", stated: "הוראה שניתנה דרך פקיד ולא בוצעה מסיבה שתלויה בכם נגבית במינימום", tail: "." },
      /** At a bank, abroad, in the terms of the fee rules' own line for securities abroad (BRK-71, part 4(א)(4) note 1). */
      unfilledClerkAbroad: { lead: "בניירות ערך בחו״ל, ", stated: "הוראה שניתנה דרך פקיד ולא בוצעה מסיבה שתלויה בכם נגבית במינימום", tail: "." },
      /** A list that prints a percent maximum beside a minimum and does not say which wins on a small action (F-12). */
      capRead: "התעריפון מפרסם מינימום וגם מקסימום באחוזים, ולא אומר מה משלמים בפעולה קטנה. האתר מחשב לפי המקסימום באחוזים, ואם המינימום הוא שחל, פעולה קטנה עולה יותר.",
      partial: "כל ביצוע חלקי נגבה בנפרד, ולכן הוראה שמתבצעת בחלקים יכולה לעלות את המינימום יותר מפעם אחת.",
    },
    /**
     * A step of a fee read across sizes (F-115), after the fee's name: "המרת מטבע, עד 100 $", "המרת מטבע, מעל 100 $"; and a step's top,
     * where the fee's price changes ("ב־100 $ משתנה המחיר של המרת מטבע.").
     */
    step: { from: ", מעל ", to: ", עד ", edge: { before: "ב־", mid: " משתנה המחיר של {name}." } },
  },
  /** The reading's section under the columns (method §10.6, `readingOf`). */
  reading: "קוראים את העסקה",
  /** In the reading's place where reading the deal failed: the deal above still stands, and a change to it reads it again. */
  /** The reading's notice where it could not be read; `reset` clears the unit's price typed beside a chart, which may be what broke it. */
  readFailed: { title: "האתר לא הצליח לקרוא את העסקה", line: "אפשר לשנות את העסקה למעלה, והאתר יקרא אותה שוב.", reset: "למחוק את מחיר היחידה" },
  /**
   * In a part of the deal's place where drawing the deal failed (components/fee-deal/page.tsx, `DealPanel`): the deal stays saved as it is,
   * and `reset` puts a new deal on screen in its place, so the page goes on with the bar and its list of saved deals.
   */
  dealFailed: { title: "האתר לא הצליח להציג את העסקה", line: "העסקה נשארת שמורה במכשיר, ב״העסקאות שלי״.", reset: "לפתוח עסקה חדשה" },
  read: {
    /** The periods of F-110: the timeline's stops and its headline. */
    periods: {
      today: "היום",
      here: "אתם כאן",
      /** Before a period's first month in its title ("ממרץ 2027"), and before the month it ends; before a change's month in the headline ("בינואר 2027"). */
      from: "מ־",
      at: "ב־",
      until: "עד ",
      /** Before the months left in today's period (a computed figure). */
      left: "עוד ",
      /**
       * A price that changed at the period's start, after the fee's name, by how it changed and the name's gender and number: "דמי חשבון
       * קבועים עולים ל־80 ₪ בחודש.", the new price and a full stop after it. A fee whose price falls to nothing stops, and no price is said:
       * "דמי חשבון קבועים מפסיקים להיגבות."
       */
      change: {
        starts: { m: " מתחיל להיגבות: ", f: " מתחילה להיגבות: ", mp: " מתחילים להיגבות: ", fp: " מתחילות להיגבות: " },
        rises: { m: " עולה ל־", f: " עולה ל־", mp: " עולים ל־", fp: " עולות ל־" },
        falls: { m: " יורד ל־", f: " יורדת ל־", mp: " יורדים ל־", fp: " יורדות ל־" },
        changes: { m: " משתנה: ", f: " משתנה: ", mp: " משתנים: ", fp: " משתנות: " },
      } satisfies Readonly<Record<Exclude<ChangeKind, "ends">, Readonly<Record<NameForm, string>>>>,
      stops: { m: " מפסיק להיגבות.", f: " מפסיקה להיגבות.", mp: " מפסיקים להיגבות.", fp: " מפסיקות להיגבות." } satisfies Readonly<Record<NameForm, string>>,
      /** After a changed price, and between two changes. */
      changeEnd: ". ",
      /** The headline: one change, after its month ("בינואר 2027 …"), with the fee's name. */
      one: { starts: "נגמר הפטור מ{name}", ends: "המחיר של {name} יורד לאפס", rises: "המחיר של {name} עולה", falls: "המחיר של {name} יורד", changes: "המחיר של {name} משתנה" } as Readonly<Record<string, string>>,
      /** After a rise to or past the cap. */
      toCap: { at: " עד התקרה", above: " אל מעל התקרה" } as Readonly<Record<string, string>>,
      /** Several fees that all start after a free time. */
      starts: { one: "עמלה אחת מתחילה אחרי תקופת פטור", two: "שתי עמלות מתחילות אחרי תקופת פטור", many: "{n} עמלות מתחילות אחרי תקופת פטור" },
      /** Several changes at one month: the month's lead, then how many prices change. */
      oneMonth: { lead: "ב־", count: { one: "מחיר אחד", two: "שני מחירים", many: "{n} מחירים" }, after: " בעסקה", verb: " משתנים " },
      /** Changes at several months: up to three by month, more by their count and the first. */
      months: { lead: "העסקה משתנה ", at: "ב־", and: "וב־", sep: ", ", count: { one: "פעם אחת", two: "פעמיים", many: "{n} פעמים" }, first: ", הראשונה ב־" },
    },
    /** What one action costs by its size (F-112, F-123): a tab per action and side the deal prices, by the key `{action}:{side}`. */
    action: {
      kicker: "מה עולה פעולה, לפי הגודל",
      tabs: { "trade:all": "קנייה או מכירה", "trade:buy": "קנייה", "trade:sell": "מכירה", "conversion:all": "המרה", "conversion:buy": "המרה בקנייה", "conversion:sell": "המרה במכירה", "deposit:all": "הפקדה", "distribution:all": "תשלום של ריבית או דיבידנד", "transfer_out:all": "העברה החוצה" } as Readonly<Record<string, string>>,
      /** The tabs' spoken name. */
      tabsName: "הפעולה",
      /** The action in a sentence, by its tab's key or its action, and the gender the words after it take (`f` where not listed). */
      noun: { trade: "קנייה", "trade:sell": "מכירה", conversion: "המרה", deposit: "הפקדה", distribution: "תשלום", transfer_out: "העברה", none: "פעולה" } as Readonly<Record<string, string>>,
      male: { distribution: true } as Readonly<Record<string, boolean>>,
      /**
       * The headline where a minimum, a cap or a flat price decides below a sum, by an action at the axis's start: "קנייה של 1,000 ₪ עולה
       * 39 ₪, שהם 3.9% ממנה. רק מ־13,000 ₪ המחיר יורד ל־0.3%". The gender is the noun's.
       */
      below: { costs: " עולה ", which: ", שהם ", of: { f: " ממנה", m: " ממנו" }, only: ". רק מ־", falls: " המחיר יורד ל־" },
      /**
       * The headline where a maximum decides above a sum: "מעל 2,300,000 ₪ המקסימום קובע" where the action has one fee, and "מעל 50,000 ₪
       * המחיר של {fee} נעצר על 50 ₪" where it has several, since the others still charge above it.
       */
      max: { before: "מעל ", after: " המקסימום קובע", of: " המחיר של ", stops: " נעצר על " },
      marks: { one: "העלות משנה התנהגות בסכום אחד", two: "העלות משנה התנהגות בשני סכומים", many: "העלות משנה התנהגות ב־{n} סכומים" },
      part: { min: "המינימום", cap: "המקסימום באחוזים", flat: "המחיר הקבוע", sum: "המחיר", free: "הפטור", max: "המקסימום", rate: "האחוז" } as Readonly<Record<string, string>>,
      /** The sub, where several fees add to the headline's rate: "ה־0.45% הם {fee} 0.25% ועוד {fee} 0.2%." */
      above: { lead: "ה־", are: " הם ", and: " ועוד ", end: "." },
      /**
       * A maximum above a sum: "מעל 2,300,000 ₪ המחיר נעצר על 6,900 ₪, ובאחוזים הוא יורד עוד." where the action has one fee, and "מעל
       * 312,000 ₪ המחיר של {fee} נעצר על 780 ₪." where it has several.
       */
      maxAt: { lead: "מעל ", stops: " המחיר נעצר על ", falls: ", ובאחוזים הוא יורד עוד", of: " המחיר של ", feeStops: " נעצר על ", end: "." },
      sameSale: "מכירה עולה אותו דבר.",
      /** The amount under the chart, by the tab's key or its action. */
      x: { trade: "גודל הקנייה (₪)", "trade:sell": "גודל המכירה (₪)", conversion: "גודל ההמרה (₪)", deposit: "גודל ההפקדה (₪)", distribution: "גודל התשלום (₪)", transfer_out: "גודל ההעברה (₪)" } as Readonly<Record<string, string>>,
      /** The zones over the chart: which part decides there. */
      zones: { min: "מינימום", cap: "מקסימום באחוזים", flat: "מחיר קבוע", sum: "סכום קבוע", rate: "אחוז", max: "מקסימום" } as Readonly<Record<string, string>>,
      /** Over the value axis where the curve leaves its top: its value at the axis's start, an amount in shekels. */
      over: (share: string, at: string) => `↑ ${share} ב־${at}`,
      /** The reader's point, as a control's spoken name. */
      point: "גודל הפעולה בגרף",
      /** The reading beside the chart: "{noun} של {amount}", and the share's words after it, by the tab's key or its action. */
      of: " של ",
      share: { trade: "מהקנייה", "trade:sell": "מהמכירה", conversion: "מההמרה", deposit: "מההפקדה", distribution: "מהתשלום", transfer_out: "מההעברה" } as Readonly<Record<string, string>>,
      /**
       * Why a part costs what it does, by how far it is from its rate alone: "המקסימום חוסך 7,500 ₪: לפי 0.3% זה היה 14,400 ₪." or
       * "המינימום מוסיף 9 ₪: לפי 0.3% זה היה 30 ₪."; where that is not known, "המינימום, 39 $, קובע". Every part's name is masculine.
       */
      why: { sep: ", ", decides: ", קובע", adds: " מוסיף ", saves: " חוסך ", alone: ": לפי ", would: " זה היה ", end: "." },
      /**
       * A stretch the axis does not reach, under the chart, by the part that decides it (`part`, `why`): "עמלת קנייה ומכירה עד 100 ₪:
       * המחיר הקבוע, 4 ₪, קובע." or "עמלת המרה עד 10 $: חינם."
       */
      under: { upTo: " עד ", sep: ": ", end: "." },
      bar: "העלות לפי עמלה",
      /** Over the lanes: the deciding part of one fee, or of each of several. */
      lanes: "מה קובע את המחיר",
      lanesEach: "מה קובע את המחיר של כל עמלה",
      /** A part's words on its lane, before its figure; a part free of charge. */
      lane: { min: "מינימום ", max: "מקסימום ", cap: "עד ", flat: "", sum: "", rate: "", free: "חינם" } as Readonly<Record<string, string>>,
      /** On a phone, between a lane's name and the period its parts are per: "דמי ניהול פיקדון ניירות ערך · ברבעון". */
      lanePer: " · ",
      /** The reading at the point on one line, over the chart where the card stands under it: "קנייה של 18,650 ₪ (5,714 $): 144 ₪, 0.77% מהקנייה". */
      line: { sep: ": ", and: ", " },
      /** Where nothing varies: one number, a share or a sum, in every size. */
      one: { share: " מכל {noun}, בכל גודל", sum: " לכל {noun}, בכל גודל" },
      /** The action in the one number's words, by its tab's key, where it is not the noun: a tab of both sides costs the same on each. */
      oneNoun: { "trade:all": "קנייה או מכירה" } as Readonly<Record<string, string>>,
    },
    /** What a year of holding costs by the amount held (F-112, F-123, F-124, F-125). */
    held: {
      kicker: "מה עולה להחזיק, לפי הסכום",
      kickerSaved: "מה עולה שנה של חיסכון, לפי הסכום שנצבר",
      today: "היום",
      /** The periods' spoken name. */
      periodsName: "התקופה",
      /** The headline: "עד 25,446 ₪, הסכומים הקבועים עולים בשנה יותר מכל האחוזים"; a later period's month before it, with a comma. */
      cross: { lead: "עד ", after: ", הסכומים הקבועים עולים בשנה יותר מכל האחוזים", month: ", " },
      /**
       * The headline with no crossover and one mark, by what changes there: "עד 600,000 ₪ המינימום קובע" where the chart has one fee; where
       * it has several, the fee whose minimum or maximum it is, since the others still charge ("עד 600,000 ₪ המחיר של {name} הוא המינימום");
       * where one fee's price changes, its name.
       */
      mark: {
        minEnd: { lead: "עד ", after: " המינימום קובע", named: " המחיר של {name} הוא המינימום" },
        maxStart: { lead: "מעל ", after: " המקסימום קובע", named: " המחיר של {name} נעצר במקסימום" },
        edge: { lead: "ב־", after: " המחיר משתנה", named: " המחיר של {name} משתנה" },
      },
      falls: "ככל שמה שמוחזק גדל, שנה עולה פחות באחוזים. ",
      fallsSaved: "ככל שמה שנצבר גדל, שנה עולה פחות באחוזים. ",
      /** The shares band by band above the crossover: "מעל 25,446 ₪ האחוזים קובעים: 0.896% בשנה עד 100,000 ₪, 0.7% עד 500,000 ₪ ו־0.5% מעל זה, כל אחד על כל הסכום." */
      bands: { lead: "מעל ", decides: " האחוזים קובעים: ", perYear: " בשנה", upTo: " עד ", sep: ", ", and: " ו־", above: " מעל זה", whole: ", כל אחד על כל הסכום", end: "." },
      x: "הסכום שמוחזק (₪)",
      xSaved: "הסכום שנצבר (₪)",
      /** The axis's name on a phone. */
      xShort: "הסכום שמוחזק (₪)",
      xShortSaved: "הסכום שנצבר (₪)",
      /** The layers' groups, named on the chart. */
      groups: { share: "אחוזים", sum: "סכומים קבועים" } satisfies Readonly<Record<HeldKind, string>>,
      lanes: "מה קובע את המחיר של כל עמלה, לפי הסכום",
      /** The "?" after the name of a lane whose maximum is on each security held: the chart charges it on one security (F-14). */
      perSecurity: "האתר מחשב כאילו מחזיקים נייר ערך אחד: אם מחזיקים כמה ניירות ערך, העמלה יכולה להיות גבוהה יותר ממה שמוצג.",
      laneGroups: { share: "אחוזים ממה שמוחזק", shareSaved: "אחוזים ממה שנצבר", sum: "סכומים קבועים" },
      /**
       * Over the crossover's point, by how the two kinds meet there (F-124): costing the same, or at a cut past which the shares cost more,
       * the sums still more at the cut itself.
       */
      crossMark: { same: "כאן הקבועים שווים לאחוזים", past: "מעל זה האחוזים עולים יותר" } satisfies Readonly<Record<"same" | "past", string>>,
      /**
       * At a drop, by what the fee whose step ends there does over it (F-125), then the two years: "האחוז החדש חל על כל הסכום:", "מעל
       * הסכום הזה המחיר של {name} יורד:" or "מעל הסכום הזה לא גובים {name}:", and "101,000 ₪ עולים 935 ₪ בשנה, ו־99,000 ₪ עולים 1,115 ₪".
       */
      drop: { share: "האחוז החדש חל על כל הסכום:", falls: "מעל הסכום הזה המחיר של {name} יורד:", stops: "מעל הסכום הזה לא גובים {name}:", costs: " עולים ", year: " בשנה, ו־" },
      /** The reading at an amount: "שנה על 60,000 ₪", and its share "1.28% ממה שמוחזק". */
      box: { head: "שנה על ", share: " ממה שמוחזק", shareSaved: " ממה שנצבר", sep: " · " },
      range: { lead: "הסכומים בגרף:", from: "מ־", to: "עד", unit: "₪", reset: "חזרה לטווח שבפתיחה", hint: "אפשר גם לגרור על הגרף כדי להתקרב לטווח", fromName: "הסכום הקטן בגרף", toName: "הסכום הגדול בגרף" },
      /** Where nothing varies: one number, a share or a sum, at every amount; and a period in which every fee on what is held is free. */
      one: { share: " בשנה ממה שמוחזק, בכל סכום", sum: " בשנה, בכל סכום" },
      free: "בתקופה הזאת אף עמלה לא נגבית על ההחזקה",
    },
    /** Around a chart: the rate a sum in another currency enters it at, a chart that cannot be drawn, and the unit's price a sum per unit needs. */
    chart: {
      /** The rate a sum in another currency is worked out at: on a chart (`before`), or in one number with no chart (`one`). */
      rate: { before: (plural: string) => `סכום ב${plural} נכנס לגרף בשקלים: `, one: (plural: string) => `סכום ב${plural} מחושב בשקלים: `, per: { USD: " לדולר", EUR: " לאירו", GBP: " ללירה שטרלינג" } as Readonly<Record<string, string>>, date: ", לפי השער של " },
      undrawn: (plural: string) => `אין כאן גרף: מינימום או מקסימום בעסקה הוא ב${plural}, ולאתר אין עכשיו שער שלו.`,
      unitPrice: "מחיר יחידה",
      unitWhy: "{name} היא לפי יחידות, ולכן הגרף צריך את מחיר היחידה.",
    },
    /** The deal's periods on a line (F-110, F-126, F-127). */
    timeline: {
      kicker: "מה משתנה ומתי",
      noEnd: "בלי סוף",
      /** What a month with nothing in it costs: "חודש בלי פעולה ובלי החזקה עולה 19 ₪: חשבון עובר ושב 9 ₪ ומנוי לנתוני מסחר 10 ₪." */
      idle: { lead: "חודש בלי פעולה ובלי החזקה עולה ", parts: ": ", sep: ", ", and: " ו", end: "." },
      /** A price that changed: from, an arrow, to. */
      arrow: " ← ",
      /**
       * An offset fee and the action that covers it, by the offset fee's gender and number: "{fee} מתקזזים מול {fee} של אותו חודש, עד
       * הסכום שלה: קנייה או מכירה של 67 ₪ ומעלה מכסה אותם." The sum it is offset up to is the other fee's: its word, by that fee's (`theirs`).
       */
      covers: {
        m: { offsets: " מתקזז מול ", own: " של אותו חודש, עד הסכום ", from: " ומעלה מכסה אותו.", any: " מכסה אותו." },
        f: { offsets: " מתקזזת מול ", own: " של אותו חודש, עד הסכום ", from: " ומעלה מכסה אותה.", any: " מכסה אותה." },
        mp: { offsets: " מתקזזים מול ", own: " של אותו חודש, עד הסכום ", from: " ומעלה מכסה אותם.", any: " מכסה אותם." },
        fp: { offsets: " מתקזזות מול ", own: " של אותו חודש, עד הסכום ", from: " ומעלה מכסה אותן.", any: " מכסה אותן." },
      } as Readonly<Record<string, { readonly offsets: string; readonly own: string; readonly from: string; readonly any: string }>>,
      theirs: { m: "שלו: ", f: "שלה: ", mp: "שלהם: ", fp: "שלהן: " } as Readonly<Record<string, string>>,
      /**
       * Beside a month with nothing in it where the deal's provider is a bank (method F-126): directive 415's bound on a deposit account
       * with no activity, stated, and that the rules do not say whether it reaches such a month.
       */
      bank: { lead: "בבנק, ", stated: "עמלת ניהול של חשבון פיקדון שאין בו תנועה לא תעלה על יתרת הזכות בחשבון", tail: ". הכללים לא אומרים אם זה חל על חודש בלי פעולה ובלי החזקה, ולכן האתר לא מחשב את זה." },
      /** The action that covers it: "קנייה או מכירה של", or any one of them ("כל קנייה או מכירה"). */
      coverOf: " של ",
      any: "כל ",
      /** The action in the cover's sentence, by the action and side. */
      coverNoun: { "trade:all": "קנייה או מכירה", "trade:buy": "קנייה", "trade:sell": "מכירה", "conversion:all": "המרה", "deposit:all": "הפקדה", "transfer_out:all": "העברה", "distribution:all": "תשלום" } as Readonly<Record<string, string>>,
    },
    /** The law rows of F-113. */
    law: {
      kicker: "מה החוק קובע",
      above: { one: "עמלה אחת גבוהה ממה שמותר לגבות", two: "שתי עמלות גבוהות ממה שמותר לגבות", many: "{n} עמלות גבוהות ממה שמותר לגבות" },
      at: { one: "עמלה אחת מגיעה למקסימום שמותר לגבות", two: "שתי עמלות מגיעות למקסימום שמותר לגבות", many: "{n} עמלות מגיעות למקסימום שמותר לגבות" },
      below: "העמלות שנבדקו מול התקרה מתחתיה",
      /** No number in it: one fee, or several. */
      noCap: { one: "לעמלה שבעסקה לא נמצאה תקרה בחוק", several: "לעמלות שבעסקה לא נמצאה תקרה בחוק" },
      notJudged: "אף מחיר בעסקה לא נבדק מול תקרה",
      /** A fee the law bans here, where no price is above or at its cap. */
      banned: { one: "עמלה אחת בעסקה בנק לא גובה, לפי כללי הבנקאות", several: "יש בעסקה עמלות שבנק לא גובה, לפי כללי הבנקאות" },
      /** Before a price after the first: the month it starts. */
      from: "מ־",
      /** Between a fee's name and its one price on the name's line: "העברה החוצה · 0.25% מההעברה". */
      priceSep: " · ",
    },
  },
  /** The bar's end: the deals this device keeps, a link to the deal, and the template picker. */
  end: {
    deals: "העסקאות שלי",
    /** The list's spoken name. */
    dealsName: "העסקאות שנשמרו במכשיר הזה",
    newDeal: "עסקה חדשה",
    words: { confirm: "למחוק את העסקה מהמכשיר הזה?", confirmYes: "מחיקה", confirmNo: "ביטול", rename: "שינוי השם", remove: "מחיקת העסקה", renameField: "שם העסקה" },
    link: "קישור לעסקה",
    copied: "הקישור הועתק",
    /** The line a saved deal just deleted leaves under the bar, before its name. */
    deleted: "נמחקה מהמכשיר: ",
    /** A saved securities-account deal's strip ends with this link: the deal against every house, on the indices page. */
    onIndices: "לראות את העסקה מול כל הבתים, בהשקעה במדד",
    /** Under a saved deal's name in the list: its product, and the day it was last saved (`savedOn` before the date). */
    savedOn: "נשמרה ב־",
    /** Closes the line that says a template opened a new deal. */
    dismiss: "סגירה",
    /** The clipboard refused: the address to copy by hand. */
    copyBlocked: "ההעתקה לא הצליחה. אפשר להעתיק את הקישור מכאן:",
    linkField: "הקישור לעסקה",
    /** Said once a template opened a new deal: from a house's price list, or from a track. */
    opened: { house: (name: string) => `נפתחה עסקה חדשה מהתעריפון של ${name}.`, track: (name: string) => `נפתחה עסקה חדשה מהמסלול ${name}.` },
    /** After it, where the device keeps deals. */
    kept: " העסקה הקודמת שמורה ב״העסקאות שלי״.",
    /** The deal is too big for a link that opens again, so the button copied nothing. */
    tooLong: "הקישור לא הועתק: העסקה גדולה מדי לקישור שאפשר לפתוח.",
    /** A link that did not open, above the kind chooser: `failed` before why (lib/fee-deal/link.ts, `LinkFailure`). */
    failed: "הקישור לעסקה לא נפתח: ",
    failedWhy: {
      empty: "אין בו עסקה.",
      broken: "חסר בו חלק, או שהשתנה בו תו.",
      version: "הוא נכתב בגרסה של האתר שהעמוד לא קורא.",
      wrapper: "סוג המוצר שבו לא קיים באתר.",
      track: "המסלול שבו לא נמצא בנתונים של האתר.",
    } as Readonly<Record<string, string>>,
    /** Fees of a link's deal that did not open, each named with why (`FeeLeftOut`); the rest of the deal opened. */
    left: {
      one: (what: string) => `עמלה אחת מהקישור לא נכנסה לעסקה: ${what}. שאר העסקה נפתחה.`,
      many: (n: number, what: string) => `${n} עמלות מהקישור לא נכנסו לעסקה: ${what}. שאר העסקה נפתחה.`,
      /** A fee of a kind the site does not know. */
      kind: "עמלה מסוג שהאתר לא מכיר",
      /** A fee whose prices in the link are not prices, after its name. */
      prices: " (המחירים שלה בקישור פגומים)",
    },
    /** Stored deals the page could not open, which stay stored as they are (lib/fee-deal/store.ts). */
    unread: (n: number) => (n === 1 ? "עסקה אחת ששמורה במכשיר לא נפתחה. היא נשארת שמורה כמו שהיא." : `${n} עסקאות ששמורות במכשיר לא נפתחו. הן נשארות שמורות כמו שהן.`),
    /** The deal on screen was deleted in another tab: it is no longer saved until kept again. */
    deletedElsewhere: "העסקה הזו נמחקה בלשונית אחרת, והשינויים בה לא נשמרים.",
    keepAnyway: "לשמור בכל זאת",
  },
  /** A change refused because the deal would pass what one deal may hold (lib/fee-deal/limits.ts), said at the fee, with the limit's number. */
  limits: {
    stages: (n: number) => `לא נוסף: אפשר עד ${n - 1} שינויים במחיר.`,
    cases: (n: number) => `לא נוסף: בעמלה אחת אפשר עד ${n} מקרים.`,
    tops: (n: number) => `לא נוספה מדרגה: אפשר עד ${n + 1} מדרגות.`,
    values: (n: number) => `לא נוסף: אפשר עד ${n} ערכים במה שהמחיר משתנה לפיו.`,
    fees: (n: number) => `לא נוספה: בעסקה אחת אפשר עד ${n} עמלות.`,
    picks: (n: number) => `לא נבחר: אפשר עד ${n} בחירות לקריאת העסקה.`,
  } as Readonly<Record<string, (n: number) => string>>,
  /** The template picker (a sheet). */
  picker: {
    house: { title: "לבחור תבנית", lede: "העמלות מהתעריפון האחרון של כל בית.", group: "בתי השקעות ובנקים" },
    track: { title: "לבחור מסלול", lede: "הבחירה ממלאת את דמי הניהול של המסלול מהממוצע שרשות שוק ההון מפרסמת: מהחיסכון, ומההפקדה כשיש לה נתון." },
    /** After a track's yearly fee on the savings, at its row's end. */
    saving: "בשנה מהחיסכון",
    /** After the lede where the picker was opened from the bar, whose pick opens a new deal (not from the builder's track step). */
    newDeal: "הבחירה פותחת עסקה חדשה, והעסקה שעל המסך נשארת כמו שהיא.",
    search: "חיפוש לפי שם",
    clear: "ניקוי החיפוש",
    none: "אין תבנית בשם הזה.",
    /** Under a price list: how many of its lines it leaves out of the deal, or that it has none for what the deal holds. */
    leaves: { one: "שורה אחת לא נכנסת", two: "שתי שורות לא נכנסות", many: "{n} שורות לא נכנסות" },
    noHolding: "אין בו שורות למה שהעסקה מחזיקה",
  },
  /** What a template filled and left out, in the builder. */
  filled: {
    /** On the line of what the price leaves out: how many of the template's lines or fees stayed out of the deal, whose words open them. */
    count: {
      house: (n: number) => (n === 1 ? "שורה אחת מהתעריפון" : `${n} שורות מהתעריפון`),
      track: (n: number) => (n === 1 ? "דבר אחד מהמסלול" : `${n} דברים מהמסלול`),
    },
    /** The sheet they open: its title and lead. */
    title: { house: (name: string) => `מה לא נכנס מהתעריפון של ${name}`, track: (name: string) => `מה לא נכנס מהמסלול ${name}` },
    lead: { house: "השורות האלה בתעריפון לא נכנסו לעסקה, כל אחת מהסיבה שמעליה.", track: "אלה לא נכנסו לעסקה מהמסלול." },
    /** Why a price list's line fills nothing (templates.ts, `LeftWhy`). */
    why: {
      "per-dollar": "מחיר המרה באגורות לכל דולר, ולידו מינימום, מקסימום או מחיר לפי גודל ההמרה: העסקה לא יכולה לרשום אותם יחד.",
      "per-dollar-spread": "מחיר המרה באגורות לכל דולר, ולידו מרווח בשער שהתעריפון מגביל: האתר לא מחשב את השניים יחד, ולכן ההמרה לא נכנסת.",
      "bound-currency": "מינימום ומקסימום בשני מטבעות, או מינימום ומקסימום על מה שמוחזק שלא בשקלים: העסקה לא יכולה לרשום אותם.",
      ambiguous: "שתי שורות בתעריפון חלות על העמלה, והתעריפון לא אומר איזו מהן.",
      "no-value": "שורה בלי מחיר.",
      "no-period": "אחוז ממה שמוחזק בלי תדירות גבייה: העסקה לא יודעת כל כמה זמן הוא נגבה.",
      plan: "מחיר של תוכנית מסוימת, כמו הוראת קבע: חל רק עליה.",
      "set-aside": "מחיר שמופיע בתעריפון, אבל המסמכים של הבית לא מראים שלקוח רגיל יכול לקבל אותו.",
      "another-line": "שורה אחרת של אותה עמלה היא זו שחלה על מה שהעסקה מחזיקה.",
      "other-base": "עמלה שהתבנית לא ממלאת.",
      "spread-unpriced": "המרה בלי עמלה, אבל עם מרווח בשער שהתעריפון לא מגביל: העסקה לא מחשבת את המרווח, ולכן ההמרה עולה בפועל יותר.",
      /** BRK-72 part 4(א)(1) and footnote 4: the line prices tracking funds and listed funds, and no other mutual fund. */
      "bank-funds": "לפי כללי העמלות של בנק ישראל, בבנק השורה הזו לא מתמחרת קרן נאמנות אקטיבית. לכן לקרן כזו אין כאן מחיר קנייה ומכירה. קרן מחקה פתוחה מתומחרת כמו ניירות ערך בתל אביב, ואפשר לבחור בזה בקריאה.",
      "spread-on-top": "על ההמרה נוסף מרווח בשער שהתעריפון לא מגביל: העסקה לא מחשבת את המרווח, ולכן ההמרה עולה בפועל יותר.",
      redemption: "מחיר לפדיון במועד הפירעון: חל רק על פדיון כזה, לא על קנייה ומכירה.",
      /** A conversion only on a purchase, and no single line of the list converts the sale (F-13). */
      "no-sale-line": "המרה שחלה רק בקנייה, ובתעריפון אין שורה אחת שחלה על ההמרה במכירה. העסקה לא מנחשת את מחיר ההמרה במכירה, ולכן ההמרה לא נכנסת.",
      /** A yearly share of what is held, charged on a fund's units by its type (a bank's distribution fee, BRK-16 part 4(ב)(2), MF-71). */
      "distribution-yearly": "עמלת הפצה בשנה על יחידות של קרן נאמנות, לפי סוג הקרן: העסקה עוד לא יכולה לרשום אחוז בשנה ממה שמוחזק בעמלה הזו, ולכן היא לא נכנסת.",
      /** A custody maximum the list prints with no scope (`max_per: unstated`, data-schema §3.6a item 2): left out, the cautious reading. */
      "max-scope-unstated": "התעריפון מדפיס מקסימום לדמי המשמרת בלי לומר אם הוא לכל נייר ערך או לכל הפיקדון, ולכן העסקה לא מחילה אותו. אם הוא חל, תשלמו פחות.",
      "same-price": "שורה אחרת של אותה עמלה נוקבת אותו מחיר על אותם דברים, והעסקה מחזיקה אותו פעם אחת.",
      "fx-to-fx": "המרה ממטבע זר למטבע זר: קנייה בשקלים לא עוברת בה, ולכן העסקה מחזיקה את ההמרה משקלים.",
      unavailable: "מחיר לסוג נייר ערך שהמסמכים של הבית לא מראים שלקוח פרטי יכול לקנות אצלו.",
      "no-holding": "בתעריפון אין שורות למה שהעסקה מחזיקה, ולכן לא נכנסה ממנו אף עמלה.",
      "none-by-rule": "בתקנות דמי הניהול אין למוצר הזה דמי ניהול מההפקדה, רק מהחיסכון.",
      "track-no-value": "בנתונים של רשות שוק ההון אין מספר כזה למסלול הזה.",
    } as Readonly<Record<string, string>>,
  },
} as const;

/** The input names of the fee page's readings (values.ts `inputKey`, `deal:` and the fee's kind): each fee's figure, its bounds and its
 *  yearly figure, by the fee's name. A second fee of one kind, and any after it, is numbered in its key (`deal:custody 2.min`); the sheet
 *  names it from these, the number after the fee's name (provenance-sheets.tsx, `inputName`). Added to the sheet's names here, where the
 *  fee names above and the guide's are both defined. */
function dealInputNames(): Readonly<Record<string, string>> {
  const out: Record<string, string> = { cap: "התקרה", account_sums: "הסכומים הקבועים בשנה", custody_rate: "האחוז ממה שמוחזק בשנה" };
  // the rate a curve converts a bound in another currency at (reading.ts, `rateKey`)
  for (const [code, name] of Object.entries(feeDeal.rateNames)) out[`deal:rate:${code}`] = name;
  const kinds = [...Object.keys(guideBlocks.fees).filter((k) => typeof guideBlocks.fees[k] === "object" && guideBlocks.fees[k].name), ...Object.keys(feeDeal.names)];
  for (const k of kinds) {
    const name: string = guideBlocks.fees[k]?.name ?? defined(feeDeal.names[k], "feeDeal.names[k] is there");
    out[`deal:${k}`] = name;
    out[`deal:${k}.min`] = `${name}: המינימום`;
    out[`deal:${k}.max`] = `${name}: המקסימום`;
    out[`deal:${k}.yearly`] = `${name}, בשנה`;
    for (const part of ["cap", "flat", "upTo", "discount", "third", "thirdMin", "thirdMax", "refund", "perSecurity"] as const) out[`deal:${k}.${part}`] = `${name}: ${feeDeal.panel.parts[part]}`;
  }
  out["deal:unit-price"] = feeDeal.panel.parts.unitPrice;
  // the amount a chart reads at, what it costs there, and the top of a step a drop is at (charts.ts)
  out["deal:amount"] = "הסכום שבגרף";
  out["deal:cost"] = "העלות בסכום הזה";
  out["deal:rate-alone"] = "מה שהאחוז לבד היה גובה";
  out["deal:step-top"] = "הסכום שבו המדרגה נגמרת";
  return out;
}
for (const [key, name] of Object.entries(dealInputNames())) computedInputs.names[key] ??= name;

/** A link into the fee page from a page of what a deal can be of (a guide, a track): the page by its title. */
export const feePageLink = `לעמוד ״${feeDeal.title}״`;

export const r3transfer = {
  title: "העברה למכשיר אחר",
  lede: "קובץ אחד עם כל מה שהזנתם. בלי חשבון, בלי שרת: הקובץ עובר רק לאן שאתם שולחים אותו.",
  exportHeading: "לשמור קובץ מהמכשיר הזה",
  contents: { goals: "מטרות", holdings: "החזקות", names: "שמות שלא קוטלגו", inputs: "המספרים שהזנתם לתוכנית", versions: "גרסת האתר והנתונים" },
  caution: "הקובץ מכיל את הסכומים והשכר שהזנתם. שלחו אותו רק למי שאתם רוצים שיראה אותם.",
  buttons: { share: "שיתוף", download: "הורדה", copy: "העתקה", copied: "הועתק" },
  fileName: "שם הקובץ:",
  nothing: "עוד אין מה לשמור.",
  copyBlocked: "ההעתקה לא הצליחה. סמנו והעתיקו מכאן.",
  importHeading: "לטעון קובץ ממכשיר אחר",
  chooseFile: "בחירת קובץ",
  dropZone: "או גררו לכאן",
  paste: "או הדביקו כאן",
  previewCreated: { before: "נוצר ב־", mid: "גרסת אתר" },
  previewCounts: { goals: "מטרות", holdings: "החזקות", names: "שמות שלא קוטלגו" },
  previewOld: "קובץ מגרסה ישנה. הוא יומר בטעינה.",
  mode: { add: "להוסיף למה שיש במכשיר", replace: "להחליף את מה שיש במכשיר" },
  modeLabel: "מה לעשות עם מה שיש במכשיר", // copy.md 7.4
  replaceConfirm: { text: "להחליף? מה שיש במכשיר הזה יימחק.", yes: "להחליף", no: "ביטול" },
  load: "לטעון",
  afterImport: { before: "נטען:", goals: "מטרות", holdings: "החזקות", tag: "מסומנים ״יובא ב־" },
  duplicates: "פריטים זהים כבר היו במכשיר ולא נטענו שוב.",
  deleteImportedConfirm: { text: "למחוק מהמכשיר הזה את כל מה שיובא?", yes: "מחיקה", no: "ביטול" },
  deleteImported: "מחיקת מה שיובא",
  deleted: "מה שיובא נמחק.", // copy.md 7.4
  errors: {
    newer: "הקובץ נוצר בגרסה חדשה יותר של האתר. רעננו את העמוד ונסו שוב.",
    format: "זה לא קובץ של מקור.",
    damaged: "הקובץ פגום: חלק ממנו חסר או השתנה. לא שונה כלום במכשיר.",
    invalidBefore: "הקובץ לא תקין:",
    invalidAfter: ". לא שונה כלום במכשיר.",
    unreadable: "האתר לא הצליח לקרוא את הקובץ.",
    shareFailed: "השיתוף לא הושלם. אפשר להוריד או להעתיק.",
  },
  unavailable: "אי אפשר לשמור במכשיר הזה. מה שנטען יישאר רק בזמן הביקור.", // copy.md 7.4, the release 2 note for import
  // each count in its Hebrew form; the digit shows (inside a Num) only in `many`
  forms: {
    holdings: { one: "החזקה אחת", two: "שתי החזקות", many: "החזקות" },
    names: { one: "שם אחד שלא קוטלג", two: "שני שמות שלא קוטלגו", many: "שמות שלא קוטלגו" },
    offers: { one: "הצעה שהזנתם", two: "שתי הצעות שהזנתם", many: "הצעות שהזנתם" },
    variants: { one: "חשיפה עם הנחות שהזנתם", two: "שתי חשיפות עם הנחות שהזנתם", many: "חשיפות עם הנחות שהזנתם" },
    ticks: { one: "סימון אחד ב״איך עוברים״", two: "שני סימונים ב״איך עוברים״", many: "סימונים ב״איך עוברים״" },
    ownRates: { one: "ריבית שהזנתם להשוואה", two: "שתי ריביות שהזנתם להשוואה", many: "ריביות שהזנתם להשוואה" },
    deals: { one: "עסקה שמורה אחת בעמוד העמלות", two: "שתי עסקאות שמורות בעמוד העמלות", many: "עסקאות שמורות בעמוד העמלות" },
    // the indices page's own entries, and the plan numbers a load added (the export and the preview say only that the file holds them: `contents.inputs`)
    indices: { one: "מדד אחד שהוספתם", two: "שני מדדים שהוספתם", many: "מדדים שהוספתם" },
    funds: { one: "קרן אחת שהזנתם", two: "שתי קרנות שהזנתם", many: "קרנות שהזנתם" },
    accounts: { one: "חשבון ניירות ערך אחד שהזנתם", two: "שני חשבונות ניירות ערך שהזנתם", many: "חשבונות ניירות ערך שהזנתם" },
    inputs: { one: "מספר אחד לתוכנית", two: "שני מספרים לתוכנית", many: "מספרים לתוכנית" },
  },
  // one person per device; Safari deletes a site's storage after seven days of use without a tap, click or key on it, and a copy on the
  // Home Screen, which it spares, keeps storage of its own that starts empty (guidelines/code.md, "In the browser")
  onePerDevice: "האתר שומר מכשיר אחד לאדם אחד: אין בו פרופילים נפרדים.",
  erasedNote: "כדאי לשמור קובץ מהעמוד הזה: ספארי מוחק את מה שנשמר כאן אחרי שבוע של גלישה בלי לחיצה או הקלדה באתר, ובאתר שנוסף למסך הבית זה לא קורה, אבל הוא מתחיל ריק.",
  // the load's report is true
  nothingNew: "בקובץ אין שום דבר חדש: הכול כבר במכשיר הזה.",
  duplicatesForms: { one: "פריט אחד זהה כבר היה במכשיר ולא נטען שוב.", two: "שני פריטים זהים כבר היו במכשיר ולא נטענו שוב." }, // A91: the singular and dual of `duplicates`
  sideFailed: "ההצעות, ההנחות והסימונים לא נשמרו במכשיר הזה.",
  rejectedHeading: "לא ייטענו, כי שדה בהם לא תקין:",
  rejectedItem: "{kind} {at}, {field}: {problem}.",
  /** A plan number left out: its name, not its key in the file. */
  rejectedInput: "{kind} ״{name}״: {problem}.",
  rejectedKinds: { holding: "החזקה", input: "מספר בתוכנית", offers: "הצעה", variants: "הנחות לחשיפה", ticks: "סימונים", ownRates: "ריבית שהוזנה", deals: "עסקה שמורה" }, // ownRates:
  rejectedProblems: {
    structure: "המבנה לא תקין",
    "not-number": "לא מספר",
    negative: "מתחת לאפס",
    "over-100": "מעל 100",
    date: "לא תאריך",
    wrapper: "סוג חיסכון לא מוכר",
    "gain-over-balance": "גדול מהיתרה",
    "not-whole": "לא מספר שלם",
  },
  /** A plan number outside its bound: "לא בין 1 ל־40"; a bound with no top, "מתחת ל־…". */
  outOfBound: { between: ["לא בין", "ל־"], below: "מתחת ל־" },
  /** The plan numbers by their key in the file, for a line about one left out; a key not here is shown as it is. */
  rejectedInputs: { amount_now: "סכום היום", monthly_deposit: "הפקדה חודשית", horizon_years: "שנים", "A-01": "תשואה בשנה", "A-02": "אינפלציה בשנה", cash_rate: "ריבית בשנה", annual_income: "הכנסה שנתית", age: "גיל", employment: "סוג ההעסקה", insurance: "דמי הביטוח בקרן הפנסיה" },
  rejectedFields: {
    id: "המזהה",
    holding: "ההחזקה", wrapperId: "סוג החיסכון", company: "החברה", order: "הסדר", track: "המסלול", balance: "היתרה",
    feeBalance: "דמי הניהול מחיסכון", feeDeposit: "דמי הניהול מהפקדה", directExpenses: "הוצאות ישירות", monthlyOwn: "ההפקדה החודשית שלכם",
    monthlyEmployer: "ההפקדה החודשית של המעסיק", embeddedGain: "הרווח שבתוך היתרה", statementDate: "תאריך הדוח", firstDeposit: "ההפקדה הראשונה",
  },
  // the file's top-level fields, for "הקובץ לא תקין: {field}" (was the field's name in English)
  refusalFields: {
    state: "תוכן הקובץ", exported: "תאריך הייצוא", version: "גרסת הקובץ", site: "פרטי האתר", goals: "המטרות", inputs: "הערכים במדריך",
    holdings: "ההחזקות", uncatalogued: "השמות שלא קוטלגו", imports: "רשימת הטעינות",
  },
} as const;

// ---------------------------------------------------------------- release 4: banks and brokers in the catalogue (docs/copy.md 8.0, 8.4, 8.5)
/**
 * The companies list's headings, the bank and broker pages (flows 32, 33). Strings are copy.md 8.4 and 8.5 as
 * written; the ones the build added are in copy.md 8.4's "Added 2026-10-24" table, keyed by path.
 * Figures never appear here: a `{…}` place is filled by a Num.
 */
/** D33: a group's companies shown as one company, under the name people know it by; copy.md 8.7. */
export const brands = {
  searchLine: "בית השקעות",
  members: "כולל את החברות:",
  listHeading: "כל המוצרים של",
  funds: {
    groups: { etf: "קרנות סל", tracking: "קרנות מחקות", "money-market": "קרנות כספיות", other: "קרנות נאמנות" },
    count: { one: "קרן אחת", two: "שתי קרנות", many: "קרנות" },
    /** Over a company page's fund table: which funds it holds. Where the fees come from is the fee head's ("לפי הדוח של הקרן"), and on a
     *  phone the line over the list that opens the fees' cards under that head. */
    collected: "רק הקרנות שהאתר אסף עליהן דוח, לא כל הקרנות של החברה.",
    /** The fund table (design-system 11 "Lists of products"): the head carries the words, the cell the value. */
    columns: { name: "שם הקרן", number: "מספר נייר", index: "המדד", kind: "סוג הקרן", fees: "דמי ניהול לפי הדוח של הקרן" },
    /** The "?" by the fees' head: one sheet of the three glossary terms, under this line. The names are the glossary's keys. */
    feeTerms: ["דמי ניהול קבועים", "דמי ניהול משתנים", "שכר נאמן"],
    feeHelpLead: "בכל שורה שלושה מספרים מהדוח של הקרן:",
    feeWords: { fixed: "קבועים", variable: "משתנים", trustee: "נאמן" },
    /** The phone row's lead before the three fees, and the word before the index's name (the head the phone has not got). */
    phoneFees: "דמי ניהול:",
    indexWord: "מדד",
    numberWord: "מספר נייר",
    /** The number is the link to the fund's own page, an ETF's on the exchange's market site and any other fund's on Maya (fund-id.ts `israeliFundPage`); this is its spoken name. */
    pageLink: { "tase-market": (n: string) => `${n}, בדף הקרן באתר הבורסה`, maya: (n: string) => `${n}, בדף הקרן במאיה` } satisfies Readonly<Record<TaseSite, (n: string) => string>>,
    moneyMarketKinds: { daily: "קרן כספית יומית", renewable: "קרן כספית מתחדשת" },
  },
} as const;

/** The company pages' template (components/company/): the side list, the overview, the product views. */
export const companyPage = {
  overview: "סקירה",
  navLabel: "המוצרים של החברה",
  /** "מה יש במיטב", "מה יש ב־IBI": the overview's heading. */
  whatsIn: (name: string) => (/^[A-Za-z0-9]/.test(name) ? `מה יש ב־${name}` : `מה יש ב${name}`),
  whatsInBank: "מה יש בבנק",
  /** The list's groups, the names of the kinds of product on /companies. */
  groups: { savings: "גמל, השתלמות ופנסיה", funds: "קרנות", trade: "מסחר בניירות ערך" },
  /** The folded list on a phone: what is shown, and its words. */
  fold: { shown: "מוצג:", more: "מוצרים אחרים", less: "סגירה" },
  units: {
    funds: (n: number) => countPhrase(n, { one: "קרן אחת", two: "שתי קרנות", many: "קרנות" }),
    deposits: (n: number) => countPhrase(n, { one: "פיקדון אחד", two: "שני פיקדונות", many: "פיקדונות" }),
    plans: (n: number) => countPhrase(n, { one: "תוכנית אחת", two: "שתי תוכניות", many: "תוכניות" }),
  },
  /** The overview's line of a product. */
  overviewLine: { rate: "ריבית בשנה:", to: "עד", assets: "כסף מנוהל:", fees: "דמי ניהול מהחיסכון:", asOf: "נכון לסוף ", funds: "קרנות שהאתר אסף עליהן דוח" },
  /** A bank's overview row: the fact's label over its figure (designer's mocks, 2026-11-10). */
  overviewFact: {
    /** The range's label: its periods, and the linkage of its records where it names one (a linked rate is not ranged with an unlinked). */
    rate: (period: string | null, linkage: string | null = null) => ["ריבית בשנה", linkage, period].filter(Boolean).join(", "),
    /** The linkage the label names: the records of the range are of this one, while the product holds others too, or a linked one alone. */
    linkage: { none: "לא צמודה", cpi: "צמודה למדד", fx: "צמודה למט״ח" } as Readonly<Record<string, string>>,
    /** A current account's rate, where the bank pays it only on its conditions (the product's part spells them out). */
    current: (conditional: boolean) => (conditional ? "ריבית בשנה על יתרת זכות, בתנאים" : "ריבית בשנה על יתרת זכות"),
    /** A current account's rate of 0: the bank pays no interest on it (BANK-09), the figure's word in place of "0%". */
    noInterest: "הבנק לא משלם ריבית",
    parts: "מה יש בו",
    /** The date of the records the range is from: one day, or the oldest and the newest ("נכון לימים 23.10.2026 עד 13.11.2026"). */
    asOf: { one: "נכון ל־", from: "נכון לימים ", to: "עד " },
  },
  /** A manager's overview table. */
  overviewTable: {
    cols: { product: "המוצר", count: "כמה", assets: "כסף מנוהל", fees: "דמי ניהול", go: "פתיחה" },
    fundsFees: (n: number) => (n === 1 ? "לפי הדוח של הקרן" : "לפי הדוח של כל קרן"),
    tariff: "לפי התעריפון",
    /** Where the table holds tracks, the heads say what their figures are: the fee range's words and the money's date as muted lines under
     *  the heads. */
    heads: { fees: (year: string | null) => (year !== null && year !== "" ? `הממוצע שנגבה ב־${year}, מהחיסכון: מהזול ליקר` : "במסלולים: מהחיסכון, מהזול ליקר"), assets: (period: string) => `נכון לסוף ${period}` },
    /** On a phone, whose rows have no heads, the same in a note under the table; the date of managed money comes before `end`. */
    note: { fees: (year: string | null) => (year !== null && year !== "" ? `דמי הניהול במסלולים הם הממוצע שנגבה ב־${year}, מהחיסכון, מהמסלול הזול ליקר.` : "דמי הניהול במסלולים הם מהחיסכון, מהמסלול הזול ליקר."), assets: "הכסף המנוהל נכון לסוף ", end: "." },
  },
  deposits: {
    /** The date of the table's records: one day, or the oldest and the newest. */
    asOf: { one: "לפי פרסום הבנק, נכון ל־", from: "לפי פרסום הבנק, נכון לימים ", to: "עד " },
    sharedDeposits: "נכון לכל הפיקדונות בטבלה:",
    sharedPlans: "נכון לכל התוכניות בטבלה:",
    /** The same over a table of one row. */
    sharedDeposit: "נכון לפיקדון שבטבלה:",
    sharedPlan: "נכון לתוכנית שבטבלה:",
    beforeTax: "הריבית שנתית ונומינלית, לפני המס על הריבית.",
    amount: "כמה מפקידים",
    allAmounts: "כל הסכומים",
    fixed: "קבועה",
    variable: "משתנה",
    cols: { deposit: "הפיקדון", plan: "התוכנית", amount: "סכום ההפקדה", rate: "ריבית בשנה", rateBand: "ריבית בשנה, לפי סכום ההפקדה" },
    compare: "השוואה לפיקדונות בבנקים אחרים",
    /** The spoken name of a row's fold button. */
    detail: (name: string) => `פרטים על ${name}`,
    /** The fold button's marks: what its details hold that should not hide silently. */
    marks: { note: "יש הערה של הבנק", doubt: "יש ספק בנתון", stale: "הנתון לא עודכן" },
    /** The tax said once for each linkage, in the shared box. */
    taxIn: { none: "בפיקדון לא צמוד", cpi: "בפיקדון צמוד למדד", fx: "בפיקדון צמוד למט״ח" },
    taxOf: { unlinked: "המס של ריבית לא צמודה", linked: "המס של ריבית צמודה" },
    taxRates: "השיעורים בעמוד המדריך.",
    /** The shared box in plain sentences (designer's mocks, 2026-11-10). */
    say: {
      rate: "הריבית נומינלית, שנתית ולפני המס על הריבית.",
      rateType: { fixed: "הריבית קבועה.", variable: "הריבית משתנה." },
      unlinked: { deposits: "הפיקדונות לא צמודים.", plans: "התוכניות לא צמודות.", deposit: "הפיקדון לא צמוד.", plan: "התוכנית לא צמודה." },
      /** A savings plan's term, when every plan in the table has the same one. */
      term: "התקופה:",
      renew: { no: "אין חידוש אוטומטי", yes: "יש חידוש אוטומטי", upTo: (n: string) => `חידוש אוטומטי עד ${n} פעמים` },
      /** "אין אפשרות שבירה, ואין חידוש אוטומטי." */
      // a break's words and a renewal's in one sentence: the break's words open their rules (D116), so the sentence is built of parts
      and: { mid: ", ו", end: "." },
      exits: (x: string) => `תחנות יציאה: ${x}.`,
    },
    modelWord: "דגם",
    /** Under the table: the product's guide page, which says how its interest is taxed. */
    whatIsTax: (name: string) => `מה זה ${name}, ואיך הריבית ממוסה`,
  },
  docs: {
    about: (product: string) => `מה כתוב במסמכים על ${product}`,
    more: (company: string) => `עוד במסמכים של ${company}`,
    line: "תנאים שכתובים במסמכים של החברה ולא בחוק. בחברה אחרת הם יכולים להיות שונים. לחיצה על המספר פותחת את הרשומה המלאה.",
    /** The overview's lead over the entries about none of the products (designer's mocks, 2026-11-10). */
    moreLine: (whose: string) => `תנאים שכתובים במסמכים של ${whose} ולא בחוק. מה שנוגע למוצר אחד מופיע אצל המוצר.`,
    bank: "הבנק",
    /** The side list's link to a product's entries. */
    part: (n: number) => `מה כתוב במסמכים · ${n}`,
  },
  /** A small label over a bank's side list. */
  bankList: "בעמוד של הבנק",
} as const;

export const r4catalogue = {
  headings: { fundManagers: "מנהלי קרנות" },
  classWord: { bank: "בנק", broker: "בית השקעות" },
  fundManagerCount: "קרנות",
  ledeIntro: "כל מה שהבנק מציע, עם הסבר לכל מוצר.",
  ledeDeposits: "הפיקדונות לפי פרסום הבנק, נכון ל־",
  ledeTariff: "התעריפון נאסף ב־",
  groups: { deposits: "פיקדונות", savings: "תוכניות חיסכון", current: "עו״ש", brokerage: "חשבון ניירות ערך" },
  groupLink: "מה זה",
  count: { one: "מוצר אחד", two: "שני מוצרים", many: "מוצרים" },
  depositsNotCollected: { before: "עוד לא נאספו פיקדונות ותוכניות חיסכון של ", after: "." },
  rateTableLink: "לטבלת הריביות של הבנק",
  alsoCalled: "נקרא גם",
  labels: {
    type447: "סוג לפי הוראה 447",
    term: "תקופה",
    rateType: "סוג הריבית",
    rate: "שיעור הריבית המוצעת (נומינלי שנתי), לפני מס",
    asOf: "נכון ליום",
    linkage: "הצמדה",
    tax: "מס על הריבית",
    amount: "סכום",
    breakTerms: "שבירה",
    exits: "תחנות יציאה",
    autoRenew: "חידוש אוטומטי",
  },
  term: { months: "חודשים", none: "ללא תקופה", day: "יום אחד", twoDays: "יומיים", days: "ימים", year: "שנה", twoYears: "שנתיים", years: "שנים" },
  rateType: { fixed: "ריבית קבועה", variable: "ריבית משתנה:", prime: "פריים", less: "פחות", more: "ועוד" },
  linkage: { none: "לא צמוד", cpi: "צמוד למדד", fx: "צמוד למט״ח" },
  /** A deposit's tax bucket, by its kind of interest; the rate is its rule's figure, which the sheet's rule opens. */
  tax: { unlinked: "ריבית לא צמודה", linked: "ריבית צמודה" },
  /** A deposit's amounts on every page (lib/deposit-kind.ts `amountRangeForm`): "מ־1,000 ₪", "1,000 עד 50,000 ₪", "עד 50,000 ₪", "ללא מינימום". */
  amount: { from: "מ־", fromWord: "מ", fromDay: "מיום", to: "עד", noMin: "ללא מינימום", above: "מעל", notIncluded: "(לא כולל)" },
  breakWord: { not_allowed: "אין אפשרות שבירה", with_penalty: "שבירה בקנס", none: "שבירה בלי קנס" },
  // a deposit that cannot be broken but has exit points: "אין אפשרות שבירה" alone read as "the money is locked" beside its exits
  breakAtExits: "אין אפשרות שבירה. אפשר למשוך רק בתחנות היציאה",
  /** The same said on a row's exits, where a table's shared box says only "אין אפשרות שבירה" since not every deposit in it has exits. */
  onlyAtExits: "אפשר למשוך רק בתחנות היציאה",
  breakDisclosure: "הבנק כותב:",
  exits: {
    every: "כל",
    none: "אין",
    some: "יש",
    someCard: "יש (המועדים בתנאי הבנק)",
    // a first exit point later than the interval after it (Leumi's prime plan: "בתום 6 חודשים, וכל 3 חודשים לאחר מכן")
    afterThen: (first: string, every: string) => `אחרי ${first}, ואז כל ${every}`,
    // a first exit point with no interval in the record
    firstAfter: (first: string) => `הראשונה אחרי ${first}`,
  },
  // a deposit's kind (`variant`) as a label chip on the bank page: what sets it apart from the bank's plain deposit
  kindLabels: {
    "deposit-campaign": { text: "מבצע", explain: "בטבלת הריביות של הבנק הפיקדון הזה מסומן כמבצע. מה צריך כדי לקבל את הריבית שלו כתוב בתנאי הבנק." },
    "deposit-new-customers": { text: "רק למצטרפים חדשים", explain: "הבנק מציע את הפיקדון רק למי שמצטרף אליו עד תאריך מסוים, והבנק מפרסם את התאריך. מי שכבר לקוח של הבנק לא יכול לפתוח אותו." },
    "deposit-closed-system": { text: "בלי עו״ש בבנק הזה", explain: "פיקדון במערכת סגורה: פותחים בבנק הזה חשבון שמחזיק רק את הפיקדונות, בלי חשבון עו״ש. הכסף מגיע רק מחשבון שלכם בבנק אחר וחוזר רק אליו." },
    "deposit-interest-during-term": { text: "ריבית במהלך התקופה", explain: "הבנק משלם את הריבית במהלך התקופה, לא רק בסופה. כל כמה זמן, כתוב בתנאי הבנק." },
    "deposit-best-of": { text: "בחירה בסוף התקופה", explain: "בסוף התקופה הבנק משלם את הטוב מבין כמה דרכים לחשב את הרווח. אילו דרכים, ומה קורה ביציאה לפני הזמן, כתוב בתנאי הבנק." },
  },
  /** The lead of the line that links a deposit kind's sheet to the bank's own table. */
  kindDoc: "טבלת הריביות של הבנק",
  /** The record's own conditions (`conditions_he`), on its card. */
  conditionsLead: "בתנאי הבנק:",
  // a deposit's kind on a sheet line, where its name repeats at the bank and its table prints no code (F-104)
  depositKind: {
    fixed: "ריבית קבועה",
    variable: "ריבית משתנה",
    cpi: "צמוד למדד",
    fx: "צמוד למטבע חוץ",
    exits: "תחנת יציאה",
    // a first exit point with no interval in the record, and exit points whose timing the record does not give
    exitFirstAfter: (first: string) => `תחנת יציאה ראשונה אחרי ${first}`,
    // no comma inside: the words stand in a list that is itself joined by commas
    exitAfterThen: (first: string, every: string) => `תחנת יציאה אחרי ${first} ואז כל ${every}`,
    exitsSome: "עם תחנות יציאה",
  },
  autoRenewWord: { yes: "כן", no: "לא", upTo: "עד", times: "פעמים" },
  currentConditions: "תנאי הריבית, כפי שהבנק כותב",
  /** BANK-13 and BANK-14: a rate published under directive 447 is the minimum the bank pays for the deposit type. */
  // `stated` is the words that state BANK-13, the minimum rates a bank publishes (D116)
  notAnOffer: { before: "הריבית היא", stated: "המינימום שהבנק מפרסם לסוג הפיקדון", after: ", לא הצעה אליכם." },
  rowLinks: { whatIs: "מה זה" },
  /** copy.md 8.4: the page's "נכון ליום" is after the day the record was read (flow 33, point 11); no string in copy.md */
  asOfAfterRead: "התאריך מאוחר מיום הקריאה",
  card: {
    collectedAt: ", נאסף ב־",
    notice: "הודעה על שינוי בעמלות",
    /** the index page with this house picked */
    compare: "להשוואה מול שאר הבנקים ובתי ההשקעות",
    stale: { before: "התעריפון נאסף ב־", after: ". ייתכן שהשתנה מאז." },
    minimum: "מינימום לפתיחת חשבון",
    minimumNone: "לא נמצא בתעריפון",
    /** the fees as a table (the account "should have a standard way"): the heads carry the words */
    cols: { covers: "על מה נגבה", price: "המחיר", where: "איפה זה כתוב" },
    /** the short link in the table's column: the page of the price list, or of another document named in the row */
    page: (n: number) => `עמוד ${n}`,
    inTariff: "בתעריפון",
    otherDoc: "במסמך אחר",
    /** a fee charged on each transfer of securities out, after its amount; a price per share, after its amount */
    perTransfer: "להעברה",
    perShare: "למניה",
    /** what a fee on the account itself is charged on, in the row of the price list's table */
    onAccount: {
      fixed_period: "בלי קשר לסכום שבחשבון",
      transfer_out: "כשמעבירים את ניירות הערך לחשבון שלכם בגוף פיננסי אחר",
    },
    /**
     * a distribution fee (MF-24): the fund manager pays it to the house the units are held through, under a distribution agreement. A
     * bank's price list prints it as a line charged to the unit's buyer ("עמלת הפצה מרוכש יחידת השתתפות"): without an agreement for the
     * fund a bank may charge the holder up to that fee (MF-26), which `chargeable` says in sight on a bank's card
     */
    distribution: {
      name: "עמלת הפצה",
      who: (to: string) => `מנהל הקרן משלם אותה ${to} על יחידות הקרן שמחזיקים דרכו, כשיש ביניהם הסכם הפצה.`,
      /** At a bank, the weak line with the fee's strip: what may fall on the reader stays in sight, its rules in the strip's "?". */
      chargeable: "בלי הסכם הפצה הבנק רשאי לגבות אותה מכם.",
      toBank: "לבנק",
      toBroker: "לבית ההשקעות",
    },
    bounds: { min: "מינימום", max: "מקסימום" },
    /** a bound charged on each trade, after its amount */
    perTrade: "לפעולה",
    /** what a custody maximum applies to, after its amount (data-schema §3.6a item 2): each security, the whole deposit, or, where the list does not say, that it is not known and why */
    maxScope: { security: "לכל נייר ערך", deposit: "לכל הפיקדון", unstated: "המחירון לא כותב אם לכל נייר ערך או לכל הפיקדון" },
    /** a percentage fee whose documents print no bound: the site charges none, and says so rather than leave the cell blank */
    noBound: { min: "ללא", max: "ללא" },
    /** a flat price for a small conversion or order (F-12, F-13), after its amount and before the sum it holds up to: "3.30 $ להמרה של עד 99 $" */
    flatUpTo: { fx: "להמרה של עד", trade: "לפעולה של עד" },
    factsTitle: "פתיחת חשבון ופיקוח",
    regulator: "הגוף המפקח",
    tase: "חבר בורסה",
    protectionDisclosure: "מה מגן על הכסף",
    channel: { direct: "ערוצים ישירים", branch: "סניף" },
    /** copy.md 8.4: how often a custody percentage is charged; the tariff states the period, copy.md names none */
    period: { month: "לחודש", quarter: "לרבעון", year: "לשנה" },
    /** D57 amended: the details of a house's account stand on its page, each as its own part of the card */
    priceFor: "למי המחירים כאן",
    /** the two-way switch over the fee table, where the price list prices a fee by channel */
    channelPick: "איפה נותנים את ההוראה",
    whereTariff: (page?: number) => (page !== undefined && page !== 0 && !Number.isNaN(page) ? `בתעריפון, עמוד ${page}` : "בתעריפון"),
    // a document whose name already says its page is not given the page twice
    whereOther: (title: string, page?: number) => (page !== undefined && page !== 0 && !Number.isNaN(page) && !/עמ'|עמוד/.test(title) ? `${title}, עמוד ${page}` : title),
    /** a conversion spread the binding documents do not limit is never shown as zero (D56) */
    spreadNotLimited: "מרווח ההמרה: המסמכים לא קובעים לו תקרה",
    spreadUpTo: "מרווח ההמרה: עד",
    /** a conversion line between two foreign currencies, beside the shekel one (the price lists' own words, "המרה בין שני מטבעות זרים") */
    fxToFx: "בין שני מטבעות זרים",
    linesTitle: "העמלות",
    /** under the fee table, where some fee is priced by channel */
    channelNote: "שורה שהמחיר שלה תלוי בערוץ מסומנת בשם הערוץ, והמספרים שלה מתחלפים במקום כשמחליפים ערוץ.",
    /** under the can-buy list, when one document says it all */
    canBuyFrom: "לפי",
    canBuy: {
      title: "מה אפשר לקנות כאן",
      state: { yes: "אפשר", no: "אי אפשר", unknown: "לא ברור" } as Readonly<Record<"yes" | "no" | "unknown", string>>,
      source: "איפה זה כתוב",
    },
    claims: {
      title: "מה כתוב בפרסום, ומה במסמכים",
      lead: "המחירים כאן הם לפי התעריפון והתקנונים, המסמכים שמחייבים את החברה. מה שכתוב בפרסום שלה לא תמיד תואם אותם:",
    },
    groupsTitle: "מחירים לקבוצות ומבצעים",
    groupsLead: "המחירים האלה לא נכנסים להשוואה בין הבנקים ובתי ההשקעות, כי הם תלויים במי שקונה. ההשוואה מחשבת לפי המחיר ללקוח רגיל.",
  },
  regulators: { BoI: "בנק ישראל", ISA: "רשות ניירות ערך", CMA: "רשות שוק ההון, ביטוח וחיסכון" },
  instrumentClasses: {
    etf_units: "קרן סל",
    tase_foreign_fund_units: "קרן חוץ הנסחרת בבורסה",
    tase_shares_bonds: "מניות ואיגרות חוב",
    mutual_fund_units: "יחידות של קרן נאמנות",
    foreign_securities: "ניירות ערך זרים",
    makam: "מק״מ",
    money_market_units: "קרן כספית",
    tase_bonds: "איגרות חוב בבורסה בתל אביב",
  },
  missingTariff: "התעריפון עוד לא נאסף.",
  missingLinks: { tariffPageBefore: "לעמוד התעריפון של ", compare: "להשוואה מול שאר הבנקים ובתי ההשקעות (הבנק מופיע שם בלי מחיר)", /* copy.md 8.4: the broker's form of the parenthesis */ compareBroker: "להשוואה מול שאר הבנקים ובתי ההשקעות (בית ההשקעות מופיע שם בלי מחיר)" },
  brokerClassLine: "בית השקעות, חבר בורסה שהוא לא בנק",
  searchGroupBank: "בנקים ומוצרי בנק",
} as const;

/** "ו" before a word: a ו before a word that starts with ו takes a maqaf, so the two don't run together ("ו־וואן זירו", not "ווואן זירו"),
 *  and so does one before a Latin word or a figure (wording.md: a maqaf between a prefix and a number, code or Latin word). */
const andWord = (w: string): string => `ו${/^[ו\p{Script=Latin}\d]/u.test(w) ? "־" : ""}${w}`;
/** "א, ב וג": a list in running Hebrew, "ו" before the last. */
export const andList = (items: readonly string[]): string => {
  const last = items[items.length - 1] ?? "";
  return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} ${andWord(last)}`;
};

/** Group prices (D43): the line under a house's row and its sub-rows, on the indices page and on the house's page (kit/group-prices.tsx). */
export const groupPrices = {
  colWho: "מי",
  colCheaper: "מה זול יותר",
  colEnds: "עד מתי",
  noFund: "המסמך לא מזכיר קרנות",
  fundsOnly: (fees: readonly string[]) => `המסמך מזכיר קרנות רק לגבי ${andList(fees)}`,
  fees: { trade: "קנייה ומכירה", custody: "דמי הניהול", trade_israel: "קנייה ומכירה בארץ", trade_abroad: "קנייה ומכירה בחוץ לארץ", custody_israel: "דמי הניהול בארץ", custody_abroad: "דמי הניהול בחוץ לארץ" } as Readonly<Record<string, string>>,
  noFundNote: "כשהמסמך לא מזכיר קרנות, לא ידוע אם המחיר חל גם על קרן מחקה או על קרן סל.",
  sources: "איפה זה כתוב:",
  atPage: (n: number) => `עמוד ${n}`,
  atRows: (rows: readonly number[]) => (rows.length === 1 ? `שורה ${String(rows[0])}` : `שורות ${rows.slice(0, -1).join(", ")} ו־${String(rows[rows.length - 1])}`),
  /** a house with no group price on securities says why */
  states: {
    none_on_securities: "יש נספח לקבוצות, אבל אין בו מחיר לניירות ערך.",
    no_mention: "במסמכים שנקראו לא מוזכרת קבוצה עם מחיר אחר.",
    not_read: "האתר לא הצליח לקרוא את המחירים לקבוצות.",
  } as Readonly<Record<string, string>>,
};

/** A claim of a house's advertising set against its binding documents (D57; kit/claim-check.tsx). */
export const claims = {
  verdict: { contradicted: "המסמך אומר אחרת", offer: "רק בתנאים", not_found: "לא כתוב במסמכים" } as Readonly<Record<string, string>>,
  fee: { custody: "דמי משמרת", account: "דמי טיפול", trade: "קנייה ומכירה", conversion: "המרת מטבע", standing_order: "הוראת קבע" } as Readonly<Record<string, string>>,
  ad: "בפרסום",
  binding: "במסמך המחייב",
  notFound: "במסמכים המחייבים זה לא כתוב. המסמך שנבדק:",
  seen: (date: string) => `נראה ב־${date}`,
  dated: (date: string) => `מ־${date}`,
  quote: (words: string) => `״${words}״`,
  atPage: (title: string, page: number) => `${title}, עמוד ${page}`,
};

// Release 4: words of the index page's house and fund rows (docs/copy.md 8.0, 8.1, 8.2; flows 15.1, 15.2). The
// strings the build added are in the "Added 2026-10-24" tables of copy.md 8.0, 8.1 and 8.2, keyed by path. A `{…}` of
// copy.md is a function argument; every figure is a value object rendered by the provenance number, never typed here.
export const r4workbench = {
  // ---- 8.0 everywhere
  levels: { list: "תעריפון", average: "ממוצע שפורסם", entered: "ההצעה שלכם" },
  regulators: { BoI: "בנק ישראל", ISA: "רשות ניירות ערך", CMA: "רשות שוק ההון, ביטוח וחיסכון" } as Readonly<Record<string, string>>,
  notComparable: {
    dataMissing: "התעריפון לא נאסף.",
    noLine: (cls: string) => `בתעריפון אין שורה ל${cls}.`,
    // a house whose trade lines abroad name one exchange only (One Zero: "ניירות ערך זרים הנסחרים בארה״ב"), and a fund on the other
    // a fund typed with no exchange given and not registered in the United States: the site does not know where it trades, so the sentence does not say
    otherVenue: (houseVenue: "us" | "europe", fundVenue: "us" | "europe" | null) =>
      `בחשבון הזה קונים בחו״ל רק ניירות ערך שנסחרים ${houseVenue === "us" ? "בארה״ב" : "באירופה"}, ${fundVenue === null ? "ולא ידוע איפה הקרן הזו נסחרת." : fundVenue === "us" ? "והקרן הזו נסחרת בארה״ב." : "והקרן הזו נסחרת באירופה."}`,
    noLineChannel: (cls: string, channel: string) => `בתעריפון אין שורה ל${cls} ב${channel}.`,
    noAverage: (cls: string) => `לא נאסף ממוצע לשורות שחלות על ${cls}.`,
    lineWithoutValue: (name: string) => `בשורה ״${name}״ חסר ערך בתעריפון.`,
    /** F-12, F-114: the list's own words print the line's minimum for some currencies only (`trade_currencies`), and the fund trades in another: no price */
    notPrintedForCurrency: (name: string, printed: readonly string[], currency: string) => `אין כאן מחיר לעסקה ב${currency}: בשורה ״${name}״ המינימום מודפס רק לעסקאות ב${andList(printed)}, ולעסקה כזו התעריפון לא קובע מינימום.`,
    /** copy.md 8.0: the engine refuses a tariff whose lines it cannot choose between (a plan, a sub-class); the page says so rather than guess a price */
    ambiguous: (cls: string) => `בתעריפון יש כמה שורות שחלות על ${cls}, ולאתר אין עדיין דרך לבחור ביניהן בלי לנחש:`,
    /** a fee per unit bought, and the fund's unit price is not collected */
    needsSharePrice: "העמלה בתעריפון נקבעת לפי מספר היחידות, ומחיר היחידה של הקרן עוד לא נאסף.",
    /** a minimum or fee in a foreign currency the site has no rate for */
    needsFxRate: "התעריפון קובע עמלה במטבע חוץ, ולאתר אין שער למטבע הזה.",
    /** the engine cannot read the tariff without guessing */
    recordError: "האתר לא מצליח לקרוא את התעריפון הזה בלי לנחש, ולכן לא מחשב לו מחיר.",
  },
  noAverage: "אין ממוצע שנאסף",
  notPrinted: "לא מודפס",
  instrumentClasses: {
    etf_units: "קרן סל",
    tase_shares_bonds: "מניות ואיגרות חוב",
    mutual_fund_units: "יחידות של קרן נאמנות",
    foreign_securities: "ניירות ערך זרים",
    tase_foreign_fund_units: "קרן חוץ הנסחרת בבורסה",
    makam: "מק״מ",
    money_market_units: "קרן כספית",
  } as Readonly<Record<string, string>>,
  domicile: { IL: "ישראל", IE: "אירלנד", LU: "לוקסמבורג", US: "ארה״ב" } as Readonly<Record<string, string>>,
  links: {
    /** the index page, where every house is priced */
    providersCompare: "להשוואת הבנקים ובתי ההשקעות",
  },

  // ---- 8.1 the channel words the index page reads
  providers: {
    behaviour: {
      orders: "פעולות בחודש",
      channelOptions: { direct: "ערוצים ישירים" },
    },
  },
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Knowledge layer (8dd1f013:research/knowledge/2026-10-24-synthesis.md). Keys are fixed; the Hebrew editor
// polishes the values. docs/copy.md gets a section listing these strings.
// ---------------------------------------------------------------------------------------------------------------

/** The source block under a rule's text and in the number sheet (synthesis §3.3). */
export const sourceBlock = {
  checked: "נבדק",
  mayHaveChanged: "מאז ייתכן שהנוסח השתנה.",
  pdfTag: "PDF",
  more: { one: "עוד מקור אחד", two: "עוד שני מקורות", many: "עוד {n} מקורות" },
  /** The word after "נבדק {date} ·" when the source is not the law or an official body's own text: a study, a company's document, an article. */
  weak: { research: "מחקר", institution: "לפי החברה", secondary: "מקור משני" } as Readonly<Record<string, string>>,
  /** A place cited in a document that has no locator of its own: its page, or the passage its quoted words open at. */
  page: "עמוד {n}",
  passage: "המקום במסמך",
  /** The word after "נבדק {date} ·" for a source that is not the binding text in force (its `standing`, data-schema 3.1). */
  standing: {
    draft: "טיוטה, לא בתוקף",
    bill: "הצעת חוק",
    superseded: "נוסח שכבר לא בתוקף",
    "consolidated-not-binding": "נוסח משולב, לא הנוסח המחייב",
    translation: "תרגום",
    "foreign-view": "מקור מחו״ל",
    "does-not-answer": "לא קובע את הכלל בעצמו",
  } satisfies Readonly<Record<SourceStanding, string>>,
  /** The one-line citation the copy button writes: "{claim} — {publisher}, {document}, {locator}. {url} (נבדק {date})" */
  citation: { checked: "נבדק", copied: "הועתק" }, // was "ההפניה הועתקה."; the box's own label turns into it
  /** The lede sentence of the rules pages' legend: where a text comes from and what a date is. */
  legendLine: "הכול נכתב מנוסח החוק או ממסמך של הרשות כשאפשר. מה שנלקח ממסמך של חברה מסומן לידו. התאריך הוא היום שבו האתר קרא את המקור.",
} as const;

/**
 * Hebrew for the `update_rule` words the rule records carry (shown beside a figure with its tax year). "fixed in regulation" covers every
 * binding text below a law that the records cite with it (regulations, a regulator's circulars and directives, the exchange's rules and index rules), so
 * its word names none of them in particular. "fixed in document" is a figure that the document the figure cites fixes without binding
 * anyone at large (a tax ruling, a report, an index provider's own methodology): it says the figure is as that document, shown in the source line, has it.
 */
export const updateRules = {
  "fixed in law": "קבוע בחוק",
  "cpi-linked 1 jan": "מתעדכן ב־1 בינואר לפי מדד המחירים לצרכן",
  "average-wage-linked": "מתעדכן לפי השכר הממוצע",
  "provider-set": "החברה קובעת",
  "fixed in regulation": "קבוע בכללים",
  "fixed in document": "קבוע במסמך המקור",
  market: "לפי השוק",
  founder: "פרמטר של האתר",
  frozen: "מוקפא בשנים {years}",
  "set yearly": "נקבע מחדש בכל שנה",
} as const;

/**
 * Who a rule applies to (D30; 8dd1f013:research/specs/2026-10-25-rules-scope/spec.md §4): the rule card's label and lines by
 * scope, the chip of a company's term, "תלוי בחברה", the company pages' section, the rules page's line and the search group.
 * `{names}` is a Hebrew list ("הראל ואלטשולר שחם"), `{name}` one company.
 */
export const scopeWords = {
  // "על {names}": a record about companies that rests on none of their documents
  tag: { general: "חל על כולם", institution: "של {names}", unsettled: "לא הוכח שחל על כולם", about: "על {names}" },
  line: {
    institution: "נמצא במסמכים של {names}. בחברות אחרות זה יכול להיות אחרת.",
    /** A company's term whose tag above already names the companies whose documents say it. */
    institutionTagged: "בחברות אחרות זה יכול להיות אחרת.",
    notTheirs: "המקורות כאן הם לא מסמכים של {names}.",
    /** Under the tag "לא הוכח שחל על כולם", which says it may hold everywhere: the companies whose documents say it, and that no official source was found. */
    unsettledSeen: "נמצא במסמכים של {names}. האתר לא מצא לזה מקור רשמי.",
    unsettled: "האתר לא מצא לזה מקור רשמי.",
  },
  /** The card's foot: where the company's terms are listed, one link per company. */
  allAt: "לכל מה שהאתר מצא אצל {name}",
  allNoCompany: "לכל מה שלא נכלל ככלל",
  /** A record the rule base keeps that is not a rule (a list, a count, a site's terms, a company's tariff): its card's tag and, when it cites a company's document, its line. */
  notRule: {
    tag: "לא נכלל ככלל",
    /** The tag and the card's foot say it is not a rule and where it is kept: the line names only whose documents it was found in. */
    lineOwn: "נמצא במסמכים של {names}.",
  },
  /** The card's foot of a general rule on a page about one product. */
  rulesOf: "לכל החוקים והכללים של {product}",
  /** The chip of a record that names several companies: "לאומי ועוד 3". */
  chipMore: { one: "ועוד אחת", two: "ועוד שתיים", many: "ועוד {n}" },
  /** Where a property is each company's own: the guide's line and checklist mark, with the companies as links. */
  varies: "תלוי בחברה",
  /** On a guide's row: the companies named are the ones read, not the whole market. */
  variesExamples: "תלוי בחברה, לדוגמה",
  variesBank: "תלוי בבנק",
  noPage: {
    title: "מה כתוב במסמכים של חברות שאין להן עמוד כאן",
    // what no company's section lists: the records the rule base keeps that are not rules
    none: { title: "לא נכלל ככלל: פרסומים, ספירות ונתונים", line: "מה שהאתר שומר עם המקור, אבל לא מציג ככלל.", fold: "הרשימה המלאה" },
  },
  /** The rules page: company terms are not listed there. */
  rulesLine: { before: "כאן רק חוקים וכללים שלא תלויים בחברה מסוימת. מה שכתוב רק במסמכים של חברה מסוימת מופיע בעמוד של אותה חברה.", link: "לרשימת החברות" },
  searchGroup: "אצל חברות מסוימות",
  /** "and" before the last name of a list: joined to a Hebrew name, with a maqaf before a Latin one (copy.md 10.4). */
  and: { hebrew: "ו", latin: "ו־" },
} as const;

/** Additions to the rule card (synthesis §3.3). */
export const ruleCardMore = {
  forTaxYear: "לשנת המס",
  /** Before the rules a record's Source line points to (`derived_from`), which stand beside its own sources: a pointer, not a derivation. */
  seeAlso: "ראו גם:",
  /** A general rule's pointers to companies' terms: named examples, never a derivation. */
  examples: "לדוגמה:",
  stable: "לא משתנה מעצמו",
  /** Before the edge of a bracket table's top bracket, which has none of its own: "מעל 721,560 ₪". */
  above: "מעל",
  usesLead: "משפיע על",
  usesEngine: "החישובים באתר",
  usesNone: "רקע בלבד: לא נכנס לחישוב ולא מוצג בעמוד אחר.",
  // "הפניה" for a citation; a better Hebrew word: "מראה מקום", on a box that shows the citation
  copyCitation: "העתקת מראה המקום",
  citationLabel: "מראה מקום",
} as const;

/** The rules page's whole rule, opened from its row (`RuleDetail`). */
export const rulesDetail = {
  sourcesHead: "מקורות",
} as const;

/** The rules page: a field, the products, the five questions and every rule as a row; a rule's detail beside the list or on its own. */
export const rulesFront = {
  title: "חוקים וכללים",
  lede: "אמרו לכם משהו על הכסף, או שאתם קוראים תנאים של בנק או של חברה אחרת? כתבו את זה כאן, ותראו מה כתוב על זה, ואיפה.",
  // the claim field: what a person was told, checked against the law and against what each company wrote; a rule's id opens that rule
  ask: {
    label: "מה אמרו לכם, מה קראתם בתנאים, או מספר של חוק או כלל",
    placeholder: "מה אמרו לכם, או מספר כלל כמו TXH-09",
    clear: "ניקוי",
    examplesLead: "למשל:",
    examples: ["מותר לבנק לשנות עמלה בלי להודיע", "אפשר למשוך קרן השתלמות אחרי 3 שנים", "אם הברוקר פושט רגל, הכסף אובד"],
  },
  facts: { title: "שווה לדעת", more: "עוד עובדות", toRule: "לפירוט המלא" },
  /** The product list: on a computer beside the rules, on a phone a button that opens it. */
  nav: {
    label: "מוצר",
    title: "בחירת מוצר",
    groups: { bank: "בבנק", market: "בשוק ההון", provident: "גמל והשתלמות", pension: "פנסיה", other: "אחר" } as Readonly<Record<string, string>>,
    count: "{n} חוקים וכללים",
    countOne: "חוק או כלל אחד",
  },
  changingOnly: "רק מה שעומד להשתנות",
  questions: "לפי השאלה",
  none: "אין חוק או כלל שעומד להשתנות במוצר הזה.",
  row: { sources: "{n} מקורות", sourceOne: "מקור אחד", recheck: "ייבדק שוב", more: "ועוד {n}", openPart: "יש בו שאלה פתוחה" },
  detail: {
    back: "לרשימה",
    empty: "בחרו חוק או כלל מהרשימה, והנוסח המלא והמקורות שלו יופיעו כאן.",
    companies: "מה כתוב על זה בתקנונים של חברות",
    companiesDocs: "{n} מסמכים",
    companiesDocOne: "מסמך אחד",
  },
  claim: {
    tabs: { law: "בחוק ובכללים", companies: "אצל חברות" },
    product: "מוצר",
    question: "שאלה",
    all: "הכול",
    filter: "סינון",
    top: "ההתאמה הקרובה ביותר",
    more: "עוד {n} חוקים וכללים",
    moreOne: "עוד חוק או כלל אחד",
    near: "לא נמצאה התאמה מלאה. אלה הכי קרובים.",
    nothing: "לא נמצא שום דבר. אפשר לנסות במילים אחרות, או לבחור אחת הדוגמאות.",
    lawNone: "אין כאן חוק או כלל שמתאימים למה שכתבתם ולסינון יחד.",
    lawAll: "לכל ה־{n}",
    companiesLine: "כל מסמך חל רק על החברה שלו. הקישור פותח את העמוד במסמך שבו הנושא מופיע. האתר לא מסכם מה כתוב שם.",
    companiesNone: "במסמכי החברות שהאתר קרא אין כרגע נושא שמתאים למה שכתבתם.",
    groups: { bank: "בנקים", fund: "קופות גמל וקרנות השתלמות", other: "ברוקרים ובתי השקעות" },
    cols: { company: "חברה", document: "מסמך", edition: "מהדורה", where: "איפה כתוב" },
    page: "עמוד {n}",
    noEdition: "לא צוינה",
    companyRead: "מה שהאתר כבר קרא בתנאים של חברות",
  },
  shelves: {
    state: { name: "מה המדינה לוקחת", line: "מס בהפקדה, בדרך ובמשיכה, פטורים, מה חייב בדיווח" },
    costs: { name: "מה הבנק, בית ההשקעות או החברה המנהלת לוקחים", line: "דמי ניהול ותקרות, עמלות, הנחות שנגמרות, מינימום" },
    access: { name: "מה אפשר לעשות עם הכסף", line: "מתי אפשר למשוך, איך עוברים, מי רשאי להצטרף, תקרות הפקדה" },
    protection: { name: "מי מפקח ומה מוגן", line: "מי מפקח, מה קורה אם החברה קורסת, מה מבוטח" },
    structure: { name: "איך המוצר בנוי", line: "מטבע, חלוקה, מדדים, מה כתוב בדוח ואיך קוראים לדברים" },
  } as Readonly<Record<string, { readonly name: string; readonly line: string }>>,
  /** Sub-group names per rule-base file, the reader's words (no "מס:" prefix); a file not listed keeps rulesPage.groups. */
  subgroups: {
    "tax-securities-israeli.md": "מניות, קרנות ואג״ח בבורסה בישראל",
    "tax-securities-foreign.md": "קרנות וניירות ערך מחו״ל",
    "tax-interest-deposits-bonds.md": "ריבית: פיקדונות, מק״מ ואג״ח ממשלתיות",
    "tax-hishtalmut.md": "המס על קרן השתלמות",
    "tax-pension-gemel-lekitzba.md": "המס על פנסיה וקופת גמל לקצבה",
    "tax-gemel-lehashkaa-ira-child.md": "המס על קופת גמל להשקעה, ניהול אישי וחיסכון לכל ילד",
    "tax-general.md": "מדרגות המס, מס יסף וביטוח לאומי",
    "tax-insurance-and-amendment-190.md": "פוליסות חיסכון ותיקון 190 (עוד לא באתר)",
    "tax-tier2-other.md": "מט״ח, אג״ח קונצרניות, ריט, זהב ותיקים מנוהלים (עוד לא באתר)",
  } as Readonly<Record<string, string>>,
  products: { all: "כל המוצרים", common: "משותף לכל הקופות", tier2: "עוד לא באתר" },
  /** `/rules/<shelf>`, the old addresses of the five questions: the line that leads on to the page, opened on that question. */
  presetAll: "לחוקים והכללים על השאלה הזו",
} as const;

/** The documents page (synthesis §3.5). */
export const documents = {
  title: "מסמכים",
  lede: "המסמכים שמאגר החוקים והכללים נקרא מהם: חוקים, תקנות, חוזרים ומדריכים של הרשויות, ומסמכים של בנקים וחברות. לכל מסמך, מה שנשען עליו.",
  sections: { laws: "חוקים ותקנות", regulators: "רשויות ומפקחים", exchange: "הבורסה", institutions: "מסמכים של בנקים וחברות", research: "מחקרים" },
  kinds: { law: "חוק", regulation: "תקנות", circular: "חוזר", regulator_page: "עמוד באתר הרשות", official_pdf: "מסמך רשמי", exchange_rules: "הנחיות הבורסה", institution_doc: "מסמך של החברה", study: "מחקר", article: "כתבה", dataset: "מאגר נתונים", form: "טופס", other: "מסמך" } as Readonly<Record<string, string>>,
  rulesLead: "מה שנשען על המסמך:",
  more: { one: "עוד מסמך אחד", many: "עוד {n} מסמכים", line: "מסמכים שרק חוק או כלל אחד או שניים נשענים עליהם: עמודים של חברות ומקורות נוספים." },
  rulesMore: "עוד {n}",
  checked: "נבדק לאחרונה",
  open: "למסמך",
  /** In an opened kind of document while its cards come, and if they could not. */
  loading: "טוען…",
  failed: "המסמכים לא נטענו. רעננו את העמוד ונסו שוב.",
  data: {
    title: "נתונים שהאתר קרא",
    lede: "תעריפונים, תנאי פיקדונות, דוחות של קרנות וסדרות נתונים, כל אחד עם התאריך שבו נקרא ועם העמוד באתר שמשתמש בו.",
    tariffs: "תעריפונים",
    tariffLine: "תעריפון {provider}",
    linesAfter: " שורות בתעריפון",
    /** A price list the site has not read: every record marked so names a list that exists and could not be read (a human check, a page
     *  with no text) or a price left open, never a house with no published list, so it is "not collected", as on the company's card (D105). */
    missing: "התעריפון עוד לא נאסף",
    funds: "קרנות שהאתר קרא",
    fundsLine: "קרנות שהאתר קרא אחת־אחת מהדוח של מנהל הקרן. זו לא רשימה של כל הקרנות בבורסה.",
    deposits: "תנאי פיקדונות",
    series: "סדרות נתונים",
    latest: "הערך האחרון",
    datasets: "נתוני הרשות",
    datasetsLine: "המסלולים והקופות שהרשות מפרסמת, בעמוד ״חברות ומסלולים״.",
    toPage: "לעמוד שמשתמש בזה",
  },
} as const;

/**
 * "What makes it different" on a guide page (D29, 8dd1f013:research/specs/2026-10-25-guide-signatures/spec.md): the frame, then one block per
 * visual. Builder G1 owns the cash-like pages (`account`, `deposit`, `plan`, `ladder`, `renewable`, `makam`, `bond`); builder G2 adds its own keys.
 */
export const guideSignature = {
  indexTitle: "מה מייחד",
  /** What the mark after a visual's question says things about, its spoken name and its sheet's title: the figures the visual calculated. */
  viewFigures: "המספרים בחישוב הזה",
  titleBefore: "מה מייחד", // without "את" ("מה מייחד קרן כספית מתחדשת")
  pages: {
    "current-account": { name: "חשבון עובר ושב", question: "כמה עולה להשאיר כסף בעו״ש?", alt: "קרן כספית יומית", altId: "money-market-fund-daily", altLine: "אותו כסף, בקרן שנפדית בכל יום מסחר. כך נראה ההפרש." },
    "savings-plan": { name: "תוכנית חיסכון", question: "מתי אפשר לקחת את הכסף?", alt: "פיקדון בנקאי חד־פעמי", altId: "bank-deposit", altLine: "אותו סכום בפיקדון אחד שנפתח בבת אחת." },
    "money-market-fund-daily": { name: "קרן כספית יומית", question: "כמה מהר הכסף חוזר, ומה הוא מרוויח עד אז?", alt: "עו״ש ופיקדון לשנה", altId: "current-account", altLine: "הסולם מראה איפה הקרן עומדת מול עו״ש ומול פיקדון לשנה." },
    makam: { name: "מק״מ", question: "מה קורה אם מוכרים לפני הפדיון?", alt: "פיקדון לשנה", altId: "bank-deposit", altLine: "בפיקדון לשנה היציאה לפני הסוף תלויה בבנק. במק״מ אפשר למכור בכל יום מסחר עד יום המסחר האחרון בסדרה, במחיר של אותו יום." },
    "keren-hishtalmut": { name: "קרן השתלמות", question: "כמה כסף נשאר לכם, ומתי?", alt: "", altId: "", altLine: "" },
    // shown on the bond guide (an idea guide), whose chart it is: the question only
    "government-bond": { name: "אג״ח ממשלתית", question: "מה קורה למחיר כשהריבית זזה?", alt: "", altId: "", altLine: "" },
    "pension-comprehensive": { name: "קרן חדשה מקיפה", question: "מאיפה בא כל שקל מההפקדה, ומה הוא קונה?", alt: "", altId: "", altLine: "כאן אין השוואה למוצר מחוץ לפנסיה: חיסכון לפנסיה הוא חובה לשכיר, לפי צו ההרחבה, וגם לעצמאי. שכיר יכול לבחור קרן מקיפה או קופת גמל לקצבה עם כיסוי למקרה מוות או נכות. ההבדלים ביניהן כתובים בעמוד." },
    "provident-for-annuity": { name: "תגמולים ואישית לפיצויים", question: "מאיפה בא כל שקל מההפקדה, ומה הוא קונה?", alt: "", altId: "", altLine: "כאן אין השוואה למוצר מחוץ לפנסיה: חיסכון לפנסיה הוא חובה לשכיר, לפי צו ההרחבה, וגם לעצמאי. שכיר יכול לקיים כאן את החובה במקום קרן מקיפה, אם יש לו כיסוי למקרה מוות או נכות, באותה קופה או במקום אחר." },
  } as Readonly<Record<string, { readonly name: string; readonly question: string; readonly alt: string; readonly altId: string; readonly altLine: string }>>,
  altBefore: "הכי קרוב לזה, באותה החזקה:",
  altLinkBefore: "לעמוד של",
  timeline: { summary: "שחקו עם המספרים שלכם", hide: "הסתרת המספרים", lead: "גרף לדוגמה של כסף שנכנס, גדל לפי הנחה ויוצא אחרי עלויות ומס. אפשר לשנות כל הנחה." },
  common: {
    notComputed: "עוד לא חושב",
    rangeTo: "עד", // a range is "1.55% עד 2.25%", not a dash (wording.md)
    // one sentence for the rate most banks pay on a current account, on the current-account page and under the money-market ladder
    // "רוב" only where the rate is more than half the banks' (F-85 is the most common rate, which may be a half or less)
    commonRate: { before: "רוב הבנקים משלמים בעו״ש", beforeMode: "הריבית הנפוצה ביותר בעו״ש היא", of: "מתוך", after: "הבנקים שנאספו." },
    // after the fund's line in the legend: its return, the site's assumption (a caution: its short form stays in sight), and a "?" with why
    fundAssumption: { note: "בשנה, הנחה של האתר", about: "התשואה שהאתר מניח לקרן", help: "האתר לא אסף תשואה שפורסמה לקרן כספית, ולכן הקרן רצה כאן על תשואה שהאתר מניח. היא לא הבטחה ולא תחזית." },
    years: "כמה שנים",
    todayMoney: "הסכומים בהתחשב באינפלציה, אחרי מס ועלויות.",
    drag: "גררו את הסמן, הקישו על הציר או השתמשו בחצים.",
    inputNames: {
      balance: "היתרה",
      years: "מספר השנים",
      amount: "הסכום",
      monthly: "ההפקדה החודשית",
      rate: "הריבית שפורסמה",
      ceiling: "תקרת היתרה שנושאת ריבית",
      term: "תקופת הפיקדון",
      assumption: "הריבית שהאתר מניח",
      maxInterval: "המרווח המרבי בין מועדים",
      coupon: "הקופון שהאתר מניח",
      couponEvery: "תדירות הקופון",
      ret: "התשואה שהאתר מניח",
      inflation: "האינפלציה שהאתר מניח",
    },
    outOfRange: { before: "הסכום מחוץ לטווח שהריבית שפורסמה נקבעה לו:", middle: "עד", after: "." },
    gaps: {
      depositBreak: "הבנק מתאר שבירה בתנאים שהאתר עוד לא מחשב.",
      accountBanks: "הריביות שהבנקים מפרסמים על יתרה בעו״ש עוד לא נאספו.",
      depositBanks: "הריביות שהבנקים מפרסמים על פיקדון לשנה עוד לא נאספו.",
    } as Readonly<Record<string, string>>,
    gapFallback: "הנתונים לזה עוד לא נאספו.",
  },
  account: {
    balance: "יתרה בעו״ש",
    // G3: the page leads with 0%; most banks pay nothing on a current account, and the interest of the few that do is a fold
    headline: { lead: "אחרי", inAccount: "בעו״ש שווים", today: { before: "בהתחשב", prefix: "ב", term: "אינפלציה", after: ":" }, less: "פחות", more: "יותר", same: "בלי שינוי" },
    mostPayNothing: "רוב הבנקים לא משלמים ריבית על עו״ש, ולכן הכסף מאבד מערכו בקצב עליית המחירים.",
    modePaysNothing: "הריבית הנפוצה ביותר על עו״ש היא אפס, ובבנק כזה הכסף מאבד מערכו בקצב עליית המחירים.",
    todayMoney: { before: "בהתחשב באינפלציה: כל סכום מוצג לפי מה שהוא יקנה במחירים של היום. המחירים עולים", after: "בשנה (הנחה של האתר), ולכן סכום שלא גדל קונה פחות עם השנים. הסכומים אחרי מס ועלויות." },
    axisNote: "הציר האנכי לא מתחיל באפס, כדי שההפרש ייראה.",
    fold: {
      title: "חלק מהבנקים כן משלמים ריבית, בתנאים ועל סכום קטן בלבד",
      anchorId: "current-account-banks",
      rateHelp: "כך כל בנק פרסם את הריבית שלו בלוח הריביות לפי הוראה 447 של בנק ישראל. היא לא מגיעה לכל לקוח: כל בנק קובע תנאים.",
      // `max.tax` is the words that state TXI-08, the bank taking the tax off the interest (D116)
      columns: { bank: "בנק", rate: "ריבית בשנה", who: "למי היא מגיעה", max: { before: "בשנה על", after: ",", tax: "אחרי מס" } },
      until: "עד",
      silent: {
        title: "לא משלמים ריבית",
        nothing: "כלום",
        // `rest.stated` is the words that state BANK-09 (D116)
        sentence: { one: "כתב בפרסום שלו", many: "כתבו בפרסום שלהם", rest: { before: "את המשפט שבנק ישראל", stated: "דורש", after: "מבנק שלא מציע ריבית:" }, quote: "״לא מוצעת ריבית על יתרת זכות״." },
        printedZero: { mid: "כתב בפרסום ריבית", end: "." },
      },
      /**
       * A paying bank whose own condition on the balance the balance entered breaks (F-26, `balance_conditions`): nothing at that balance,
       * and the condition in the bank's figure. By what the condition measures, its bound, and whether the figure itself is in: the words
       * before the figure, the prefix joined to it, and the words after it.
       */
      broken: {
        word: "כלום ביתרה הזו",
        lead: "הבנק משלם רק",
        daily_balance: {
          min: { in: { before: "כשהיתרה בעו״ש היא", prefix: "", after: " ומעלה בכל יום" }, out: { before: "כשהיתרה בעו״ש גבוהה", prefix: "מ־", after: " בכל יום" } },
          max: { in: { before: "כשהיתרה בעו״ש לא עולה על", prefix: "", after: " בכל יום" }, out: { before: "כשהיתרה בעו״ש נמוכה", prefix: "מ־", after: " בכל יום" } },
        },
        average_balance: {
          min: { in: { before: "כשהיתרה החודשית הממוצעת היא", prefix: "", after: " ומעלה" }, out: { before: "כשהיתרה החודשית הממוצעת גבוהה", prefix: "מ־", after: "" } },
          max: { in: { before: "כשהיתרה החודשית הממוצעת לא עולה על", prefix: "", after: "" }, out: { before: "כשהיתרה החודשית הממוצעת נמוכה", prefix: "מ־", after: "" } },
        },
        total_assets: {
          min: { in: { before: "כשסך הנכסים בחשבון הוא", prefix: "", after: " ומעלה" }, out: { before: "כשסך הנכסים בחשבון גבוה", prefix: "מ־", after: "" } },
          max: { in: { before: "כשסך הנכסים בחשבון לא עולה על", prefix: "", after: "" }, out: { before: "כשסך הנכסים בחשבון נמוך", prefix: "מ־", after: "" } },
        },
      },
    },
    worth: {
      many: { mid: "מתוך", after: "הבנקים שנאספו משלמים ריבית על יתרה בעו״ש" },
      one: { mid: "מתוך", after: "הבנקים שנאספו משלם ריבית על יתרה בעו״ש" },
      oneWord: "בנק אחד",
      conditionalCapped: { many: ", כולם בתנאים ועל יתרה של עד", one: ", בתנאים ועל יתרה של עד", only: "בלבד" },
      conditional: { many: ", כולם בתנאים", one: ", בתנאים" },
      capped: { many: ", כולם על יתרה של עד", one: ", על יתרה של עד", only: "בלבד" },
      best: "הכי הרבה:",
      at: "אצל",
      link: "לטבלה",
    },
    chart: { aria: "גרף: מה קורה ליתרה בעו״ש ובקרן כספית לאורך השנים, בהתחשב באינפלציה", account: "בעו״ש", fund: "בקרן כספית", baseline: "הסכום שהתחלתם בו", cost: "מה שמפסידים בעו״ש" },
    figures: { account: "בעו״ש", fund: "בקרן כספית יומית", fundTerm: "קרן כספית יומית", cost: "מה שמפסידים בעו״ש" },
    about: {
      account: "מה שנשאר בעו״ש בסוף התקופה, אחרי מס, בהתחשב באינפלציה",
      fund: "מה שנשאר בקרן כספית יומית בסוף התקופה, אחרי עלויות ומס, בהתחשב באינפלציה",
      cost: "מה שהקרן מוסיפה על העו״ש באותה תקופה, בהתחשב באינפלציה",
      change: "ההפרש בין מה ששווה היתרה בסוף התקופה לבין הסכום שהתחלתם בו, בהתחשב באינפלציה",
      maxYear: "הכי הרבה שהבנק משלם בשנה על היתרה, אחרי המס שהוא מנכה, ללקוח שעומד בתנאים",
    },
    inputs: { rate: "הריבית שהבנק מפרסם", common: "הריבית הנפוצה ביותר בעו״ש", ceiling: "התקרה: היתרה שנושאת ריבית", tax: "המס שהבנק מנכה על הריבית" },
    today: "היום",
    after: "אחרי",
  },
  deposit: {
    // F-104: what the collected one-year deposits say about breaking them, counted over the banks
    // the exit column of a deposit beside its break term, on the sheet of a count that reads both (F-104)
    exitsInput: "תחנות יציאה",
    breakAbout: { deposits: "כמה פיקדונות לשנה נאספו מטבלאות הריביות של הבנקים", banks: "מכמה בנקים נאספו הפיקדונות לשנה", lockedBanks: "בכמה בנקים אי אפשר לשבור אף אחד מהפיקדונות לשנה שנאספו", lockedBanksWithExits: "בכמה מהבנקים האלה יש פיקדון לשנה עם תחנות יציאה", bankDeposits: "כמה פיקדונות לשנה נאספו מהבנק הזה", withPenalty: "כמה מהפיקדונות לשנה שנאספו מהבנק הזה אפשר לשבור עם קנס", free: "כמה מהפיקדונות לשנה שנאספו מהבנק הזה אפשר לשבור בלי קנס" },
    about: { rangeLo: "הריבית הנמוכה ביותר מבין הפיקדונות הרגילים לשנה שנאספו, אחד מכל בנק", rangeHi: "הריבית הגבוהה ביותר מבין הפיקדונות הרגילים לשנה שנאספו, אחד מכל בנק", rangeCount: "מכמה בנקים נאסף פיקדון רגיל לשנה בריבית קבועה", exampleCount: "כמה פיקדונות רגילים לשנה שאי אפשר לשבור אותם נאספו", noExitCount: "בכמה מהפיקדונות הרגילים לשנה שנאספו אי אפשר למשוך את הכסף לפני סוף התקופה",},
  },
  plan: {
    monthly: "הפקדה חודשית",
    marker: "מתי תצטרכו את הכסף?",
    unit: "חודשים מתחילת התוכנית",
    chart: { aria: "תרשים: כל הפקדה חודשית כפס מיום ההפקדה עד סוף התוכנית, שבו כל ההפקדות נפתחות יחד" },
    legend: { free: "פנויה", locked: "נעולה", notYet: "עוד לא הופקדה" },
    at: { before: "אחרי", after: "חודשים מתחילת התוכנית" },
    figures: { free: "פנוי לקחת", locked: "עדיין נעול", last: "הכסף נפתח בחודש" },
    // the example runs on Leumi's plan (P-05); other banks' plans are collected too, on terms of their own
    // `stated` is the words that state BANK-28, each bank setting its plan's terms (D116)
    onlyCollected: { before: "לפי הפרסום של לאומי. האתר אסף תוכניות חיסכון גם מבנקים אחרים, וכל בנק", stated: "קובע", after: "את התנאים של התוכניות שלו." },
    lockLine: { before: "בתוכנית של לאומי התקופה היא", middle: "והריבית", after: "בשנה. אין אפשרות שבירה." },
    // Leumi's own terms, quoted in the record's notes (`planEndPlans`, method F-22): one term from the plan's start, a deposit each month up
    // to the month before its end, each deposit's interest from its own date, all of it to the current account at the end
    endLine: { before: "בתנאים של לאומי התקופה נספרת מיום פתיחת התוכנית. מפקידים כל חודש עד החודש שלפני הסוף, הריבית על כל הפקדה נספרת מהיום שהופקדה, ובסוף כל הכסף עובר", prefix: "ל", term: "עו״ש", after: "יחד." },
    alt: { before: "בפיקדון חד־פעמי", ofBank: "של", forTerm: "לתקופה של", rate: "ריבית", middle: "כל הסכום נעול ואז פנוי בבת אחת." },
    rangeLine: "האתר קורא את הטווח בטבלה של הבנק כסכום להפקדה אחת. הטבלה לא אומרת זאת במילים.",
    about: { free: "מה שפנוי לקחת ביום שבחרתם: לפני סוף התוכנית כלום, ובסוף כל ההפקדות והריבית עליהן, אחרי מס", locked: "הכסף שהופקד ועדיין נעול ביום שבחרתם", last: "החודש שבו התוכנית נגמרת וכל הכסף בה עובר לעו״ש" },
  },
  ladder: {
    // a table of the four products instead of a filter over cards; how soon the money is back is a coloured tag with
    // an icon and a word (no made-up unit), the rate a bar with its figure; the notes are a list under it
    columns: { product: "מוצר", when: "מתי הכסף אצלכם", rate: "ריבית שנתית" },
    caption: "ארבעה מוצרים לפי כמה מהר הכסף חוזר, וריבית כל אחד",
    rows: { "current-account": "עו״ש", "money-market-fund-daily": "קרן כספית יומית", "money-market-fund-renewable": "קרן כספית מתחדשת", "bank-deposit": "פיקדון לשנה" } as Readonly<Record<string, string>>,
    when: { "any-time": "בכל רגע", "trading-day": "תוך יום מסחר", "fixed-dates": "במועדים קבועים", "at-maturity": "בסוף התקופה" } as Readonly<Record<string, string>>,
    // `hour` is the designated hour's glossary term, first met on the money-market fund's page here
    tradingDay: { before: "הוראה עד", hour: "השעה היעודה", mid: ", הכסף", stated: "באותו יום", after: "או ביום המסחר הבא" },
    interval: { before: "עד", unit: "חודשים", stated: "בין מועדים" },
    thisOne: "המוצר בעמוד",
    // a row whose rate is one bank's own figure names the bank ("פיקדון לשנה של לאומי"), D30/D31
    ofBank: "של",
    kinds: { assumption: "לפי ריבית בנק ישראל", range: { before: "טווח ב־", after: "פיקדונות רגילים שנאספו" } },
    take: { before: "הקרן היומית זמינה כמעט כמו", term: "עו״ש", after: ", ולפי הריבית שהאתר מניח היא משלמת, לפני העלויות שלה, לפחות כמו המוצרים שמחזירים את הכסף לאט יותר. אחרי העלויות היא יכולה לשלם פחות מהם." },
    legend: { rate: "ריבית שנתית", range: "טווח בין הפיקדונות הרגילים שנאספו" },
    notes: {
      beforeTax: "ריבית שנתית לפני מס ועלויות.",
      assumption: "הריבית של שתי הקרנות היא הנחה של האתר לפי ריבית בנק ישראל, לא ריבית שפורסמה.",
      // F-86: the count of the collected one-year deposits that cannot be left early, naming none (D30)
      // `byBank` is the words that state BANK-06, breaking a deposit being each bank's term (D116)
      exit: { before: "פיקדון לשנה: ב־", of: "מתוך", after: "הפיקדונות הרגילים שנאספו אי אפשר למשוך את הכסף לפני סוף התקופה. באחרים אפשר,", by: "לפי", byBank: "תנאי הבנק", end: ".", all: "פיקדון לשנה: באף אחד מהפיקדונות הרגילים שנאספו אי אפשר למשוך את הכסף לפני סוף התקופה." },
    },
  },
  makam: {
    amount: "סכום",
    sell: "מתי מוכרים?",
    marker: "מוכרים אחרי",
    unit: "חודשים מהקנייה",
    // the line is what the holding is worth each month, in the reader's shekels: from what was paid to the face value at redemption
    chart: { aria: "גרף: שווי המק״מ שלכם עולה לאורך השנה, מהסכום ששילמתם עד השווי הנקוב בפדיון", face: "בפדיון:", paid: "שילמתם" },
    atRedemption: "בפדיון",
    atSale: "אם מוכרים אחרי",
    figures: { value: "שווי ביום המכירה", gain: "רווח עד עכשיו", fees: "עמלות", net: "נשאר לכם" },
    feesWhose: { before: "לפי התעריפון של", middle: ", כי מבין", after: "הבנקים ובתי ההשקעות שנאספו, התעריפון הזה משאיר הכי הרבה בתוכנית לדוגמה. אצל האחרים העמלה שונה.", tied: "מבין הבנקים ובתי ההשקעות שנאספו, התעריפון הזה שקול לתעריפון של", tiedGap: "ההפרש קטן מסף התיקו של האתר," },
    taxSale: { before: "מס על", term: "רווח הון" },
    taxRedeem: "מס על הניכיון",
    // the fees line: how much of it is custody, and why the banks' ban on custody for makam does not reach the house
    feesCustody: { before: "מהן", after: "דמי ניהול פיקדון ניירות ערך", every: "שנגבים פעם ב־{n} חודשים" },
    custodyBan: { before: "האיסור לגבות דמי ניהול פיקדון ניירות ערך על מק״מ חל רק על בנקים, והתעריפון הזה הוא של", term: "בית השקעות", after: "." },
    // what the tax is the rate of, so a reader can redo it (15% of the gain shown was not the tax shown)
    taxBase: {
      fees: "המס הוא {rate} מ־{base}: הרווח עד עכשיו פחות {fees} של {kind} ששולמו {year} של המכירה.",
      year: "שנת המס",
      sale: "המס הוא {rate} מ־{base}: הרווח עד עכשיו.",
      // a sale's capital gain counts the commissions of the paper sold, the sale's and the purchase's (TXS-06: form 1325 puts them into cost
      // and proceeds); with the year's fees deducted too, or with commissions above the gain, which leave nothing to tax
      commissions: "המס הוא {rate} מ־{base}: הרווח עד עכשיו פחות {commissions} של {trade}.",
      commissionsFees: "המס הוא {rate} מ־{base}: הרווח עד עכשיו פחות {commissions} של {trade}, ופחות {fees} של {kind} ששולמו {year} של המכירה.",
      commissionsAbove: "אין מס {gain} על המכירה: {trade}, {commissions}, גבוהות מהרווח עד עכשיו.",
      // what the run does, not the law: custody paid by selling paper is the method's model (F-24), and whether the year's leftover fees
      // lower the tax on the discount is open (TX2 OQ11)
      redeemFees: "המס הוא {rate} מ־{base}: הניכיון. החישוב מניח ש{kind} משולמים במכירת חלק מהמק״מ. הוא מוריד אותם רק מהרווח על החלקים שנמכרו, שהוא כאן {fees}. עוד לא ברור אם היתרה מקטינה את המס על הניכיון: שאלה פתוחה.",
      // the fees the year's capital gains are reduced by (TXS-06): custody, and the account's fixed fee where the house charges one
      // custody alone, or custody and (ו) the account's fixed fee: each the glossary term it is, opened in the line
      kind: { custody: "דמי ניהול פיקדון ניירות ערך", account: "דמי חשבון קבועים", trade: "עמלות הקנייה והמכירה" },
      redeem: "המס הוא {rate} מ־{base}: הניכיון.",
      // the slices sold to pay the fees are sales: where the house withholds and the site found no word that it takes the fees off their
      // gain, the gain is taxed at each sale (F-24, G-20)
      redeemSlices: "המס הוא {rate} מ־{base}: הניכיון, ועוד {rate} מ־{slices}: הרווח על החלקים שנמכרו כדי לשלם {kind}. החברה מנכה את המס הזה כשהיא מוכרת אותם.",
      about: { slices: "הרווח על חלקי המק״מ שנמכרו כדי לשלם את הדמים, שהמס עליו נוכה כשנמכרו", base: "הסכום שהמס מחושב עליו", commissions: "עמלות הקנייה והמכירה של המק״מ שנמכר, שירדו מהרווח. רשות המסים מוסיפה את עמלת הקנייה לעלות ומנכה את עמלת המכירה מהתמורה בחישוב רווח הון מניירות ערך.", fees: "דמי ניהול פיקדון ניירות ערך של שנת המס שירדו מהרווח. התקנות מתירות לנכות אותם מרווח ממכירת ניירות ערך באותה שנה." },
      /** The taxed fees' head line by what the house charges (the `kind` above): custody alone, or custody and the account's fixed fee. */
      feesAbout: { custody: "דמי ניהול פיקדון ניירות ערך של שנת המס שירדו מהרווח", withAccount: "דמי ניהול פיקדון ניירות ערך ודמי חשבון קבועים של שנת המס שירדו מהרווח" },
    },
    // `stated` is the words that state GOV-06, how the price follows the yield (D116)
    yieldLine: { lead: "המחיר עולה", stated: "לפי תשואה", before: "של", after: "בשנה. התשואה היא הנחה של האתר, לא ריבית שפורסמה." },
    // `price` states GOV-03 (face value at redemption, no interest), `taxed` states TXI-11 (the discount taxed as interest) (D116)
    redeem: { before: "בפדיון מקבלים את", price: "השווי הנקוב", mid: ", הניכיון", taxed: "ממוסה כריבית", after: ", ועמלת הפדיון של התעריפון יורדת מהסכום שנפדה." },
    // F-86: the one-year deposit it is set against, as a range and a count over the collected banks (D30)
    altDeposit: { before: "לעומת זאת", deposit: "פיקדון", year: "לשנה, מבין אלה שנאספו, משלם", middle: "בשנה. ב־", of: "מתוך", after: "הפיקדונות האלה אין אפשרות שבירה.", all: "בשנה. באף אחד מהם אין אפשרות שבירה." },
    // `stated` is the words that state the open rule that stops the sale's tax (D116)
    blocked: { lead: "המס על מכירה", stated: "לפני הפדיון", after: "עוד לא מחושב." },
    about: { face: "השווי הנקוב שהסכום קונה במחיר הקנייה, לפני עמלת הקנייה, בתשואה שהאתר מניח. זה מה שהמק״מ שווה בפדיון", value: "מה שהמק״מ שווה ביום שבחרתם, לפני עמלות ומס, בתשואה שהאתר מניח: מה ששילמתם ועוד הרווח עד אז", gain: "הרווח עד היום שבחרתם, לפני מס ועמלות", tax: "המס על הרווח", fees: "עמלות הקנייה, המכירה והפדיון ודמי ניהול פיקדון ניירות ערך, לפי התעריפון שבדוגמה", custody: "דמי ניהול פיקדון ניירות ערך שנגבו עד היום שבחרתם, לפי התעריפון שבדוגמה", net: "מה שנשאר אחרי עמלות ומס" },
  },
  bond: {
    amount: "סכום",
    years: "זמן עד הפדיון",
    shift: "שינוי בריבית בשוק",
    shiftUnit: "נקודות אחוז",
    shiftUnitOne: "נקודת אחוז",
    figures: { price: "מחיר ל־100 אם מוכרים היום", change: "שינוי מ־100", makam: "מק״מ, אותו שינוי בריבית" },
    // held to redemption the bond pays its face value; on a CPI-linked series scaled by the index, up or down (GOV-11, GOV-12: no floor),
    // which the hold line under the bars says
    bars: { sell: "אם מוכרים היום", hold: "אם מחזיקים עד הפדיון: השווי הנקוב" },
    diffLoss: "ההפרש: במכירה היום תקבלו {gap} פחות",
    diffGain: "ההפרש: במכירה היום תקבלו {gap} יותר",
    /** Where the two amounts, as the page writes them, are the same (method §13): no bracket and no gap. */
    diffSame: "במכירה היום תקבלו אותו סכום כמו בהחזקה עד הפדיון.",
    holdLine: {
      before: "בפדיון מקבלים בחזרה",
      middle: "ובדרך משולמים קופונים של",
      after: { unlinked: "בסך הכול, כל עוד מחזיקים עד הסוף.", cpi: "בסך הכול, לפני השינוי במדד: באיגרת צמודה השווי הנקוב והקופונים עולים או יורדים עם המדד," } as Readonly<Record<string, string>>,
      // a linked series only: `stated` is the words that state GOV-12 and TXI-14, no floor at face value (D116)
      noFloor: { lead: "ויכולים", stated: "לרדת", end: "גם מתחת לסכום הזה." },
    },
    // `stated` is the words that state BND-04, the longer the duration the more the price moves (D116)
    note: { lead: "מחיר האג״ח זז בכיוון הפוך לריבית, והשינוי", stated: "גדול יותר", rest: "ככל שמשך החיים הממוצע שלה ארוך יותר", before: ". המחיר כאן לפני", term: "עמלה", after: "ומס." },
    linkage: { cpi: "צמודה למדד", unlinked: "לא צמודה" } as Readonly<Record<string, string>>,
    termsLine: { before: "בדוגמה: איגרת ממשלתית", middle: ", וקופון משולם כל" },
    couponLine: { before: "הקופון כאן הוא ההנחה של האתר,", after: "בשנה." },
    about: { price: "המחיר ל־100 אחרי שינוי הריבית: הערך הנוכחי של הקופונים והשווי הנקוב שנשארו", change: "השינוי במחיר ביחס ל־100", sale: "מה שמקבלים ממכירה היום, לפני עמלה ומס", redeem: "השווי הנקוב שחוזר בפדיון", coupons: "סכום הקופונים עד הפדיון", makam: "השינוי במחיר מק״מ בשנה באותו שינוי ריבית", diff: "ההפרש בין מכירה היום להחזקה עד הפדיון" },
  },
  /** Builder G2: the study fund, the provident fund for investing and the pensions. */
  g2: {
    plan: { before: "ההפקדה בדוגמה:", middle: "היום ועוד", after: "בכל חודש.", change: "שינוי הסכומים", hide: "הסתרת השדות", amount: "סכום היום", monthly: "הפקדה חודשית" },
    gaps: {
      bundle: "הנתונים של העמוד הזה עוד לא נטענו.",
      indexTrack: "האתר לא מצא מסלול של הקרן הזו על אותו מדד שמוחזק בחשבון ניירות ערך. לכן אין השוואה של אותו דבר מול אותו דבר.",
      lump: "החישוב לא הצליח עם הערכים שנבחרו.",
      annuityFactors: "גובה הקצבה החודשית תלוי במקדמי ההמרה של הקרן. האתר עוד לא אסף אותם, ולכן אין כאן קצבה חודשית. שאלה פתוחה PEN OQ7",
      pensionTrack: "הפרמטרים של האתר עוד לא קובעים מסלול מייצג לקרן הזו, ולכן אין חישוב של דמי הניהול ושל מה שנצבר.",
    } as Readonly<Record<string, string>>,
  },
  hishtalmut: {
    story: {
      employment: { employee: "שכירים", self: "עצמאים" },
      fields: { own: "ההפקדה שלכם, מהשכר", employer: "הפקדת המעסיק, מהשכר", ret: "תשואה בשנה", fee: "דמי ניהול בשנה" },
      // the choice the drawing is for, in two figures: what is left after the year picked, and what waiting for the lock changes
      head: {
        at: "אם מושכים אחרי",
        times: { before: "פי", after: "ממה שהפקדתם", afterBoth: "ממה שהופקד, מכם ומהמעסיק" },
        wait: "אם מחכים עד אחרי",
        more: { before: "עוד", less: "פחות", middle: " מעבר להפקדות שבינתיים, בלי מה שכסף שנמשך קודם היה מרוויח במקום אחר. מס הכנסה במשיכה שלא משלמים:", after: "." },
        taxAt: "המס אם מושכים אחרי",
        wasBefore: { before: "במשיכה אחרי", after: "המס היה" },
        taxStays: { before: "על הרווח ממה שהופקד מעל התקרה יש מס הכנסה גם אחרי", after: "." },
      },
      chartLine: "נטו בידיים, באלפי ₪",
      note: { wait: "מחכים עוד", more: "יותר בידיים, מעבר להפקדות שבינתיים, שמגיעות בכל מקרה", less: "פחות בידיים, מעבר להפקדות שבינתיים, שמגיעות בכל מקרה", saved: "מס הכנסה במשיכה שנחסך" },
      bar: {
        own: "הפקדתם",
        employer: "המעסיק הוסיף",
        refund: "החזר המס הוסיף",
        gain: "התשואה, מעבר לעליית המחירים",
        loss: "התשואה הורידה",
        fees: "דמי הניהול לקחו",
        salary: "המס על הפקדות המעסיק",
        taxWithdrawal: "המס במשיכה",
        tax: "המס לקח",
        left: "נשאר בידיים",
        account: { before: "אותו כסף", prefix: "ב", term: "חשבון ניירות ערך", after: ":" },
      },
      yearName: "אחרי כמה שנים מושכים",
      // the two figures of a gap between the year picked and the end of the lock, as its sheet names them
      inputs: { left: "נשאר בידיים בשנה שנבחרה", lockNet: "נשאר בידיים בסוף שנות הנעילה", paid: "מה שהופקד עד השנה שנבחרה", lockPaid: "מה שהופקד עד סוף שנות הנעילה", tax: "מס ההכנסה במשיכה בשנה שנבחרה", salaryTax: "מה שהשכר שילם על הפקדות המעסיק מעל התקרה, עד השנה שנבחרה", lockSalaryTax: "מה שהשכר שילם על הפקדות המעסיק מעל התקרה, עד סוף שנות הנעילה", lockTax: "מס ההכנסה במשיכה בסוף שנות הנעילה" },
      aria: "הכסף בקרן בשנה שנבחרה: ההפקדות והתשואה, מה שדמי הניהול והמס לקחו, ומה שנשאר",
      strip: { aria: "הכסף בקרן אם מושכים אחרי כל אחת מ־12 השנים. אפשר לבחור שנה", before: "לפני", taxed: ": מס", from: "מ־", exempt: ": פטור ממס", exemptUnderLimit: ": פטור עד התקרה" },
      selfGap: { before: "לעצמאים עוד אין כאן חישוב למשיכה לפני", after: ": במשיכה כזו משלמים מס כמו על הכנסה מהעסק, על הרווח ועל ההפקדות שקיבלתם עליהן ניכוי." },
      // the reader's own values against the limit: the rule itself is in the guide's text above
      standing: {
        over: { month: "בחודש", year: "בשנה", lead: "מההפקדות לא מקבלים פטור", leadOwn: "מההפקדות שלכם לא מקבלים פטור.", leadEmployer: "מההפקדות של המעסיק לא מקבלים פטור.", own: "מכם ו־", employer: "מהמעסיק.", why: "בגללם יש מס גם אחרי", noTax: { prefix: "ב", term: "תשואה", after: "הזו אין עליהם מס אחרי" }, noTaxWhy: ", כי הרווח לא עובר את עליית המחירים.", grows: "החלק הזה גדל עם השנים, כי השכר עולה והפטור עוצר בשכר של", growsAfter: "בחודש." },
        crossing: {
          today: "היום כל ההפקדות מקבלות פטור.",
          employee: "הפטור עוצר בשכר של",
          employeeRise: "בחודש, והשכר וההפקדות עולים",
          employeeThen: "בשנה, ולכן החל מהשנה ה־",
          self: "הפטור עוצר ב־",
          selfRise: "בשנה, והחישוב מעלה את ההפקדות",
          // TXH-08's amount is frozen by s.120ב through 2027 and grows with prices from 2028 (F-119, F-97)
          selfThen: "בשנה. החוק מקפיא את הסכום הזה עד 2027. הוא עולה עם המחירים רק מ־2028, ולכן החל מהשנה ה־",
          part: "חלק מההפקדות לא מקבל פטור",
          taxed: ", ויש עליו מס.",
          ifNot: "אם השכר לא עולה, זה לא קורה.",
        },
        room: { you: "אם תפקידו עוד", employer: "אם המעסיק יפקיד עוד", andEmployer: "והמעסיק עוד", month: "בחודש", year: "בשנה", exempt: "גם הם יקבלו פטור." },
      },
      // `linkage.stated` is the words that state TXH-13, the early withdrawal's tax on the linkage part (D116)
      early: { noClaim: "בלי בקשת החזר ממס הכנסה נשארים לכם", because: ": הקרן מעבירה", toTax: "למס הכנסה,", and: "ו־", onlyIf: "מהם חוזרים רק אם מבקשים. הסכומים למעלה כוללים את ההחזר.", before: "משיכה אחרי", first: ": לחשבון נכנסים", withheld: ", והקרן מעבירה", stop: "למס הכנסה.", owedBefore: "למס הכנסה. בדוח השנתי משלמים עוד", owed: ", וזה כלול בסכומים למעלה.", rate: "שיעור הניכוי במקור", linkage: { before: "מס ההכנסה כאן", stated: "כולל גם", after: "את המס על החלק של הרווח שרק משלים את עליית המחירים. לא נמצא טקסט שאומר אם אפשר לקבל אותו בחזרה בדוח השנתי, ולכן האתר מחשב אותו." } },
      // one sentence each, beside what it qualifies (guidelines/wording.md "Notes and caveats")
      hints: {
        fee: { before: "ערך התחלתי:", fee: "דמי הניהול", middle: "הממוצעים שנגבו במסלול", number: "מספר", after: "." },
      },
      // a caution kept in sight in the short form of the indices page's plan line (DotLine): whose assumption it is, what rises, the money's unit
      assume: { site: "הנחה של האתר, לא תחזית", employee: "השכר וההפקדות עולים כל שנה ב־", self: "ההפקדות עולות כל שנה ב־", like: ", כמו ה", term: "אינפלציה", today: "הסכומים בהתחשב באינפלציה" },
      held: {
        account: "החשבון שבעמודה ״אותו כסף בחשבון״: קרן",
        tariff: "בתעריפון של",
        pick: "שמשאיר הכי הרבה מבין",
        collected: "התעריפונים שיש באתר.",
      },
      about: {
        own: "מה שהפקדתם עד השנה שנבחרה, כל הפקדה בהתחשב באינפלציה",
        extra: "מה שהמעסיק הפקיד עד השנה שנבחרה, כל הפקדה בהתחשב באינפלציה",
        extraSelf: "המס שחזר אליכם בזכות הניכוי על ההפקדות עד השנה שנבחרה, והסכום בהתחשב באינפלציה",
        gain: "מה שהתשואה הוסיפה, לפני דמי ניהול ובהתחשב באינפלציה. מתחת לאפס כשהאינפלציה לוקחת יותר מהתשואה",
        fee: "מה שדמי הניהול לקחו עד השנה שנבחרה, כל תשלום בהתחשב באינפלציה",
        times: "מה שנשאר בידיים חלקי מה שהופקד, בשנה שנבחרה: מה שהפקדתם, ואצל שכירים גם מה שהמעסיק הפקיד",
        lockNet: "מה שנשאר בידיים אם מושכים בסוף שנות הנעילה, בהתחשב באינפלציה",
        lockTax: "מס ההכנסה במשיכה אם מושכים בסוף שנות הנעילה, והסכום בהתחשב באינפלציה",
        lockSalaryTax: "מס ההכנסה, דמי הביטוח הלאומי ודמי ביטוח הבריאות שהשכר שילם על הפקדות המעסיק מעל התקרה, עד סוף שנות הנעילה, והסכום בהתחשב באינפלציה",
        taxAtWithdrawal: "מס ההכנסה במשיכה בשנה שנבחרה, בלי מה שהשכר שילם על הפקדות המעסיק מעל התקרה, והסכום בהתחשב באינפלציה",
        paid: "מה שהופקד עד השנה שנבחרה, ואצל שכירים גם מה שהמעסיק הפקיד, כל הפקדה בהתחשב באינפלציה",
        lockPaid: "מה שהופקד עד סוף שנות הנעילה, ואצל שכירים גם מה שהמעסיק הפקיד, כל הפקדה בהתחשב באינפלציה",
        waitMore: "מה שנשאר מעל מה שהופקד אם מושכים בסוף שנות הנעילה, פחות מה שנשאר מעל מה שהופקד אם מושכים בשנה שנבחרה, בהתחשב באינפלציה. ההפקדות שבינתיים לא נספרות, כי הן מגיעות בכל מקרה",
        taxSaved: "מס ההכנסה במשיכה בשנה שנבחרה פחות מס ההכנסה במשיכה בסוף שנות הנעילה, והסכום בהתחשב באינפלציה. מה שהשכר משלם על הפקדות המעסיק מעל התקרה לא נכלל, כי הוא משולם בכל מקרה",
        taxBefore: "המס אם מושכים שנה לפני סוף שנות הנעילה, והסכום בהתחשב באינפלציה",
        tax: "המס במשיכה, ועל מה שהמעסיק הפקיד מעל התקרה גם מס הכנסה, דמי ביטוח לאומי ודמי ביטוח בריאות, והסכום בהתחשב באינפלציה",
        taxSalary: "מס הכנסה, דמי ביטוח לאומי ודמי ביטוח בריאות על מה שהמעסיק הפקיד מעל התקרה, שנגבו כל חודש מהשכר, והסכום בהתחשב באינפלציה",
        taxWithdrawal: "המס שנגבה במשיכה, והסכום בהתחשב באינפלציה",
        left: "מה שנשאר אחרי המס אם מושכים בשנה שנבחרה, בהתחשב באינפלציה",
        account: "מה שנשאר מאותה הפקדה בחשבון ניירות ערך על אותו מדד, אחרי עמלות ומס, בהתחשב באינפלציה",
        ownMonthly: "ההפקדה החודשית שלכם: האחוז שבשדה כפול השכר",
        employerMonthly: "ההפקדה החודשית של המעסיק: האחוז שבשדה כפול השכר",
        over: "מה שמופקד מעל התקרה של הפטור, במחירים של היום",
        overSelf: "מה שמופקד בשנה מלאה מעל התקרה של הפטור, לפי ההפקדה החודשית שהזנתם, לפני החזר המס",
        overOwn: "מה שאתם מפקידים בחודש מעל התקרה של הפטור",
        overEmployer: "מה שהמעסיק מפקיד בחודש מעל התקרה של הפטור",
        room: "כמה עוד אפשר להפקיד בחודש עם פטור, במחירים של היום",
        roomSelf: "כמה עוד אפשר להפקיד בשנה מלאה עד התקרה של הפטור, לפי ההפקדה החודשית שהזנתם, לפני החזר המס",
        crossYear: "השנה הראשונה שבה הפקדה עוברת את התקרה של הפטור",
        first: "מה שנכנס לחשבון במשיכה בשנה שנבחרה, לפני דוח שנתי או בקשת החזר: מה שנשאר אחרי המס, ועוד מה שנוכה מעבר למס, בהתחשב באינפלציה",
        owed: "מה שנשאר לשלם בדוח השנתי: המס על המשיכה פחות מה שנוכה, והסכום בהתחשב באינפלציה",
        withheld: "מה שהקרן מנכה במקור במשיכה בשנה שנבחרה: על הרווחים ועל הפקדות המעסיק עד התקרה, והסכום בהתחשב באינפלציה",
        back: "מה שחוזר אחרי בקשת החזר ממס הכנסה: מה שנוכה פחות המס על המשיכה, והסכום בהתחשב באינפלציה",
      },
    },
    broker: "חשבון ניירות ערך",
    track: "מסלול",
    trackFee: "דמי הניהול שלו:",
    perYearAvg: "בשנה, הממוצע שהרשות מפרסמת.",
    fund: "קרן",
    employmentLabel: "סוג ההעסקה",
    income: { employee: "משכורת ברוטו בחודש", "self-employed": "הכנסה חייבת בחודש" } as Readonly<Record<string, string>>,
    incomeAnnual: "ההכנסה השנתית בתרחיש לדוגמה",
    incomeAbout: "ההכנסה החודשית שהחישוב מניח",
    gaps: {
      blocked: "המס על המשיכה הזו תלוי בשאלה פתוחה, ולכן אין כאן מספר.",
    } as Readonly<Record<string, string>>,
    // the pension visual's assumptions, in the short form of the indices page's plan line (DotLine)
    assumption: { site: "הנחות של האתר, לא תחזית", ret: "תשואה", inflation: "אינפלציה", perYear: "בשנה" },
    inputNames: {
      trackFee: "דמי הניהול של המסלול",
      lockYears: "שנות הנעילה",
      cap: "תקרת המשכורת הקובעת",
      selfBenefited: "תקרת ההפקדה המוטבת לעצמאי בשנה",
      // the limits a typed share is measured against (TXH-01, TXH-08), listed beside the share the reader typed
      employerLimit: "תקרת ההפקדה של המעסיק",
      ownLimit: "תקרת ההפקדה המוטבת של העובד",
    },
  },
  pension: {
    // the `stated` parts below are the words that state a rule and open it (D116): here PEN-67, severance deposits in place of severance pay
    lead: { before: "הפקדה לפנסיה של שכיר מורכבת משלושה חלקים: מה שמנוכה לכם מהמשכורת, מה שהמעסיק מוסיף,", prefix: "ו", stated: "פיצויים", after: "שהמעסיק שומר לכם בקרן. כך זה נראה במשכורת שבחרתם:" },
    // `stated`: TXP-05 and TXP-06, the deduction, beside TXP-02 and TXP-04, the credit on what was not deducted
    selfEmployed: { before: "כאן מוצג שכיר שהמעסיק מפקיד לו. עצמאי מפקיד בעצמו, בלי מעסיק, וההטבה שלו היא", stated: "ניכוי מההכנסה לצד זיכוי", after: ". החישוב לעצמאי עוד לא מוצג כאן." },
    salary: "משכורת ברוטו בחודש",
    salaryAnnual: "ההכנסה השנתית בתרחיש לדוגמה",
    salaryAbout: "המשכורת החודשית שהחישוב מניח",
    insurance: "דמי הביטוח בקרן הפנסיה, באחוז מההפקדה",
    insuranceHint: "אתם מזינים אותם: האתר עוד לא אסף את תעריפי הביטוח.",
    insuranceAbout: "דמי הביטוח בקרן הפנסיה, באחוז מההפקדה",
    insuranceNeeded: "הזינו את דמי הביטוח כדי לראות",
    monthLead: "כל חודש מופקדים בסך הכול",
    parts: { you: "ממכם", employer: "מהמעסיק, תגמולים", severance: "מהמעסיק, פיצויים" },
    chart: { aria: "פס אחד שמחולק לשלושה חלקים: מה שהעובד מפקיד, מה שהמעסיק מפקיד לתגמולים, ומה שהמעסיק מפקיד לפיצויים" },
    // `when.stated`: the words that state TXP-34, the only two ways an employer gives the credit through payroll; whether the second exists
    // today is TXP OQ6. `otherwise.stated`: the words that state TXP-02, the credit computed in the annual return.
    returns: {
      before: "מהחלק שלכם חוזר אליכם",
      after: "בחודש כזיכוי ממס.",
      when: { before: "המעסיק מוריד אותו מהמס שהוא מנכה מהמשכורת רק", stated: "בשתי דרכים", after: ": רשות המסים הורתה לו לבקשתכם, או שמנהל רשות המסים הודיע למעסיקים שעליהם לתת אותו." },
      notice: "אם יש היום הודעה כזו על הפקדות לפנסיה, האתר לא מצא בכללים שקרא: שאלה פתוחה",
      otherwise: { before: "בלי אחת מהשתיים, הזיכוי מחושב", stated: "בדוח השנתי", after: ", לפי הטופס השנתי מהמעסיק." },
    },
    // what the balance assumes, beside the return and inflation (method F-67, "What the visual assumes")
    // the run holds the net outlay fixed in shekels; from 2028 the credit's caps grow (F-119), so the same outlay can buy a larger gross deposit
    assume: { flat: "מה שיוצא מהכיס שלכם, אחרי הזיכוי, באותו סכום בשקלים בכל השנים, בלי עליית שכר", grossRises: "מ־2028 תקרות הזיכוי עולות עם המחירים, ולכן ההפקדה עצמה יכולה לגדול מעל הסכום החודשי שלמעלה", noInsurance: "בלי דמי הביטוח, כי לא הוזנו" },
    figures: { net: "בפועל יוצא מהכיס שלכם, אחרי הזיכוי", insurance: "דמי הביטוח בקרן הפנסיה", depositFee: "דמי ניהול מההפקדה", balance: "מה שנצבר בקרן אחרי" },
    balanceGap: { "no-fees": "אין חישוב: הסיבה למטה", "no-run": "החישוב לא הצליח עם הערכים האלה" } as Readonly<Record<string, string>>,
    // `stated`: PEN-01 and PEN-03, the extension order's minimum rates
    ratesLine: { before: "ההפקדות הן", stated: "המינימום", by: "לפי צו ההרחבה:", middle: "מכם,", severance: "מהמעסיק לתגמולים, ועוד", wage: "מהמעסיק לפיצויים, על שכר של עד", after: "בחודש (השכר הממוצע במשק). בהסכם העבודה שיעורי ההפקדה יכולים להיות גבוהים יותר." },
    // `capped`: TXP-02 and TXP-04, the credit's ceiling from income
    creditLine: { before: "על ההפקדה שלכם מגיע", term: "זיכוי ממס", middle: "של", after: "מהסכום המזכה,", capped: "עד תקרה", end: "שנגזרת מההכנסה ולפי הנחה של האתר עד גובה המס שאתם משלמים באותה שנה." },
    beneficiary: { before: "אתם נחשבים", term: "עמית מוטב", middle: "ההפקדות שלכם ושל המעסיק יחד עוברות את הסף של", after: "בשנה, ולכן הזיכוי מחושב לפי הכללים לעמית מוטב." },
    // `stated`: PEN-15, what the insurance cost depends on
    insuranceNote: { before: "בקרן פנסיה חלק מההפקדה משלם ביטוח למקרה מוות או נכות. דמי הביטוח תלויים", stated: "בגיל ובכיסוי", after: "." },
    // `stated`: PEN-35, whether the fund carries insurance cover is the managing company's
    noInsurance: { before: "אם יש כיסוי ביטוחי בתגמולים ואישית לפיצויים, זה תלוי", stated: "בחברה המנהלת", after: ". החישוב כאן לא מנכה דמי ביטוח: ההפקדה, אחרי דמי הניהול, נכנסת כולה לחיסכון." },
    feesLine: { before: "דמי הניהול הם הממוצע שהרשות מפרסמת למסלול", balance: "בשנה מהחיסכון", deposit: "ועוד", ofDeposit: "מההפקדה", after: "בפנסיה הנתון הוא של הקרן כולה ולא של המסלול." },
    none: { pension: "קצבת זקנה", fund: "קרן פנסיה", after: "מתחילה לא לפני גיל" },
    todayMoney: "הסכומים בהתחשב באינפלציה",
    inputNames: { avgWage: "השכר הממוצע במשק", employee: "שיעור ההפקדה של העובד", employer: "שיעור ההפקדה של המעסיק לתגמולים", severance: "שיעור ההפקדה של המעסיק לפיצויים", credit: "שיעור הזיכוי", threshold: "סף ההפקדות לעמית מוטב", depositFee: "דמי הניהול מההפקדה" },
    about: {
      you: "ההפקדה החודשית של העובד: השיעור המזערי כפול השכר המבוטח",
      employer: "ההפקדה החודשית של המעסיק לתגמולים: השיעור המזערי כפול השכר המבוטח",
      severance: "ההפקדה החודשית של המעסיק לפיצויים: השיעור המזערי כפול השכר המבוטח",
      total: "סך ההפקדות בחודש",
      relief: "הזיכוי ממס על ההפקדה של העובד, מחולק לחודשים",
      net: "ההפקדה של העובד פחות הזיכוי ממס",
      depositFee: "דמי הניהול מההפקדה, באחוז הממוצע שדווח, מסך ההפקדות החודשי",
      insurance: "דמי הביטוח בקרן הפנסיה: האחוז שהזנתם מסך ההפקדות החודשי",
      balance: "מה שנצבר בקרן מכל ההפקדות (של העובד ושל המעסיק), אחרי דמי ניהול וביטוח ובהתחשב באינפלציה, לפני שהקרן הופכת אותו לקצבה",
    },
  },
} as const;

/** The "worth knowing" block on each wrapper guide page (synthesis §3.7). */
export const guideWorth = {
  title: "שווה לדעת",
  line: "עובדות על המוצר הזה שלא כולם מכירים, כל אחת עם המקור שלה.",
  /** before a figure that is a legal cap (its name holds "cap"), so a cap never reads as the rate charged */
  upTo: "עד",
  /** after the figure's name, before the year a yearly figure is for ("חלק הבורסה במחזור המסחר השנתי, בשנת 2025") */
  inYear: "בשנת",
  /** before the years an amount is for, where it holds several ("בשנים 2025 עד 2027": an amount s.120ב(ה) freezes) */
  inYears: "בשנים",
  /** an amount valid between two dates ("מ־01.04.2026 עד 31.03.2027"), and the end of a range of years */
  from: "מ־",
  to: "עד",
} as const;

/** The period after a yearly amount in guide prose (`YearOf`): "(הסכום של 2026)", "(הסכומים לשנים 2025 עד 2027)", "(הסכום מ־01.04.2026 עד 31.03.2027)". */
export const guideYear = {
  one: "הסכום",
  many: "הסכומים",
  of: "של",
  years: "לשנים",
  from: "מ־",
  to: "עד",
} as const;

/**
 * The note on how the product works in other countries, at the end of a guide's "שווה לדעת" (product D114, kit `AbroadNote`). The words
 * about each country's product are the guide's own, in its content file.
 */
export const abroad = {
  tag: "במדינות אחרות",
  /** The row of countries, for a screen reader. */
  chipsLabel: "מדינה",
  /** The four countries, in the one order every guide keeps (D114). */
  countries: { gb: "בריטניה", us: "ארצות הברית", fr: "צרפת", it: "איטליה" } as Readonly<Record<string, string>>,
  /** A country's chip where no product like the guide's was found, after its name. */
  notFound: "לא נמצא",
  /** Between the two calendar years of a tax year that spans them ("2026 עד 2027"). */
  yearTo: "עד",
  /** That country's heading. */
  noneTitle: (country: string) => `ב${country}: לא נמצא מוצר דומה`,
  /** The source line: the pages' publishers, then the day they were read. */
  source: (publishers: readonly string[]) => `מקור: ${andList(publishers)},`,
  checked: "נבדק ב־",
  /** The link to the first page, by its publisher's name. */
  link: (publisher: string) => `לעמוד ב${publisher}`,
  /** An amount's word after its figure, in its own currency (never converted). */
  currency: { gbp: "ליש״ט", usd: "דולר", eur: "אירו" } as Readonly<Record<string, string>>,
} as const;

/** Search additions (synthesis §3.6): the three new groups, their row lines and the empty states by query type. */
export const searchMore = {
  groups: { rule: "חוקים וכללים", companyRule: "אצל חברות מסוימות" /* D30: a company's own terms, each row naming the company */, parameter: "פרמטרים", document: "מסמכים" },
  parameterLine: "פרמטר של האתר",
  documentLine: "מסמך",
  /** A figure that matched a search, where its rule's record gives it no name: the row says the figure has none yet. */
  figureLine: "מספר מתוך הכלל",
  maybe: "אולי התכוונתם:",
  empty: {
    questionTitle: "אין תשובה על זה בניסוח הזה",
    questionBody: "האתר מחפש בכותרות ובטקסט של החוקים והכללים. נסו מילה או שתיים מהשאלה, או עברו עליהם לפי נושא.",
    questionLink: "לכל החוקים והכללים",
    questionCopy: "העתקת השאלה",
    questionUnder: "אפשר לשלוח אותה למי ששלח לכם את האתר.",
    numberTitle: "אין מספר כזה בחוקים ובכללים, במסלולים ובקרנות",
    numberNear: "קרוב לזה:",
    mainWords: "לחפש רק את המילים העיקריות",
  },
} as const;

/** The home page line under the doors, and the menu and footer entry for the documents page. */
export const knowledgeEntry = {
  homeLine: "כל מספר באתר נפתח למקור שלו.",
  homeLink: "על מה האתר נשען: החוקים, הכללים והמסמכים",
  menuDocuments: "מסמכים",
} as const;

/**
 * "השקעה במדד" (D28; spec 8dd1f013:research/specs/2026-10-25-invest-page/spec.md). Figures never appear here: a number is a Num on the page.
 * The labels are defined in lib/labels.ts (id, icon, tone, rules); their words are here.
 */
/** A span of years in a sentence (copy.md §1): "שנה", "שנתיים", "10 שנים"; never "1 שנים". */
const yearsSpan = (n: number): string => countPhrase(n, numbers.yearWords);
/** "ל" before a Hebrew name, "ל־" before a Latin one: "לפסגות", "ל־IBI". */
const toName = (name: string): string => `${/^[A-Za-z]/.test(name) ? "ל־" : "ל"}${name}`;
/** "ב" before a Hebrew name, "ב־" before a Latin one: "בפסגות", "ב־IBI". */
const inName = (name: string): string => `${/^[A-Za-z]/.test(name) ? "ב־" : "ב"}${name}`;
/** "מ" joined to a Hebrew name, "מ־" before a Latin one or a number (copy.md 10.4): "מהראל", "מ־MTF". The prefix only: the name follows. */
const fromPrefix = (name: string) => (/^[A-Za-z0-9]/.test(name.replace(/^[\u2066-\u2069\u200e\u200f]+/, "")) ? "מ־" : "מ");
/** The words after a fund's gap, in its row and in its sheet's head alike (copy 10.4): the year when it rests on one, else the yearly mean. */
const gapUnit = (n: number, year?: number): string => (n === 1 && year !== undefined && year !== 0 && !Number.isNaN(year) ? `ב־${year}` : "בשנה");
/** "בשנה אחת", "בשנתיים", "ב־10 שנים". */
const inYears = (n: number): string => countPhrase(n, { one: "בשנה אחת", two: "בשנתיים", many: "ב־{n} שנים" });

/**
 * The pair the receipt shows, named by whether the person picked it. Picked, it is the chosen pair. Before any pick it is the page's own:
 * never called the person's choice, nor the site's ("בחירת האתר" reads as a recommendation beside "האתר לא ממליץ על מדד"), and named by
 * where it is shown, the receipt, so nobody asks who chose it.
 */
const shownPair = (chosen: boolean) => {
  const name = chosen ? "הזוג שנבחר" : "הזוג שבקבלה";
  return {
    name,
    /** On its own row of a list, in place of the difference. */
    row: chosen ? "נבחר" : "בקבלה",
    /** A difference's sheet: what it is. */
    diffAbout: `ההפרש מ${name}`,
    vs: `לעומת ${name}`,
    /** "לפני שמחליטים": the tabs' spoken name. */
    tabs: `שאלות על ${name}`,
  };
};

/** What a house charged on average for a kind of fee, beside its list price (method F-122): one quiet line, for reference only. */
export const houseAverage = {
  /** "נגבה בפועל בממוצע 0.07% עד 0.12%": the figures follow. */
  lead: "נגבה בפועל בממוצע",
  /** The same, under a fee of a deal: "לקוחות פסגות שילמו בממוצע 0.06% עד 0.08%". */
  paidBy: (house: string) => `לקוחות ${house} שילמו בממוצע`,
  to: "עד",
  /** After a custody average: the calculator prints a yearly rate whatever the period of the house's own line. */
  perYear: "בשנה",
  byPortfolio: "לפי גודל התיק",
  period: (from: string, to: string) => `${from} עד ${to}`,
  link: "למחשבון העמלות של הבורסה",
  /** The sheet's head line for the figure, and what it is and is not, in the words of BRK-33's definition (individuals and small businesses, orders carried out, no derivatives). */
  about: (house: string) => `העמלה ש${house} גבה בפועל בממוצע, לפי מחשבון העמלות של הבורסה`,
  sheetLead: "הממוצע כולל רק לקוחות יחידים ועסקים קטנים, ורק פעולות שבוצעו בניירות ערך (בלי נגזרים). זה לא המחיר שתשלמו.",
  /** On /deal, the words on the line of what the price leaves out that open the house's averages, and the sheet's last line, before its link. */
  tap: "מה נגבה בפועל בממוצע",
  periodLine: (from: string, to: string) => `בתקופה ${from} עד ${to}, לפי גודל התיק.`,
  linkTitle: "מחשבון העמלות של הבורסה",
  /** On /deal, where the line names the house's whole price list: each column's short name before its figures. */
  columns: { trade_il_shares_bonds: "מניות ואג״ח בבורסה", trade_il_makam: "מק״מ", trade_foreign: "קנייה ומכירה בחו״ל", custody_il: "דמי משמרת בארץ", custody_foreign: "דמי משמרת בחו״ל" } as Readonly<Record<string, string>>,
};

export const invest = {
  /** A house that sells a fund only where the fund's manager signed a distribution agreement with it (BRK-38). */
  agreements: {
    searchTitle: (distributor: string) => `דיווחי מנהלי הקרנות באתר מאיה על הסכמי הפצה עם ${distributor}`,
  },
  /** The notes on a money-market fund's zero trade and custody lines at a bank (lib/instruments.server.ts): what the example assumes (the rule is the line's chip). */
  bankMoneyMarketZero: {
    trade: "ההדגמה מניחה שלבנק יש הסכם הפצה עם הקרן.",
    custody: "ההדגמה מניחה שהקרן נקנית דרך הבנק.",
  },
  /** The note on a deposit fee of 0 where the regulator's field is empty: it says why that empty field means 0, that the product may charge from the balance only (PF-06, also the chip). */
  depositFeeNoneByRule: (track: number) => `השדה של ממוצע דמי הניהול מהפקדות ריק בנתוני רשות שוק ההון למסלול ${track}. בסוג הקופה הזה מותר לגבות דמי ניהול רק מהיתרה, ולכן החישוב לוקח 0.`,
  shownPair,
  /** The plan's inputs as a computed figure's sheet lists them (`planInputs` in lib/invest.ts): a figure lists only those its formula uses. */
  planInputs: { amount: "סכום", monthly: "הפקדה חודשית", years: "שנים", return: "תשואה", inflation: "אינפלציה" },
  nav: "השקעה במדד",
  metaTitle: "השקעה במדד",
  sub: "בוחרים חשבון ניירות ערך וקרן, ורואים כמה יישאר לכם. לפי התעריפון של כל בנק ובית השקעות ולפי הדוח של כל קרן.",
  loading: "טוען את התעריפונים והקרנות…",
  failed: "האתר לא הצליח לטעון את התעריפונים והקרנות. נסו לרענן את העמוד.",
  /**
   * In place of the pair, its receipt and the lists, when the plan puts in nothing: no account or fund is crowned on 0 ₪. The knobs beside
   * it already show the two zeros, so the line says what the comparison needs. `action` is followed by the amount knob's own label
   * (`plan.knobs.amount`), and moves the focus to that knob's box.
   */
  empty: { title: "אין מה להשקיע", body: "כדי להשוות חשבונות וקרנות צריך סכום להשקיע, היום או בכל חודש.", action: "להזין" },
  breadcrumbHome: "ראשי",

  chips: {
    none: "בחרו מדד כדי לראות את הדרכים להחזיק אותו.",
    ownChoice: "הבחירה במדד שלכם. האתר לא ממליץ על מדד.",
    rename: "שינוי השם",
    renameField: "שם המדד",
    remove: "מחיקת המדד מהמכשיר",
    confirm: "למחוק את המדד מהמכשיר הזה?",
    confirmYes: "מחיקה",
    confirmNo: "ביטול",
    savedTag: "נשמר במכשיר",
  },
  custom: {
    heading: "מדד אחר",
    savedNote: "מדד שהוספתם, שמור במכשיר הזה",
    /** On an added index's page, beside that line: the way to its form. */
    edit: "עריכת המדד",
    missing: "המדד הזה לא שמור במכשיר הזה. בחרו מדד מהרשימה או הוסיפו אותו שוב.",
  },

  /**
   * The form of an index the person adds or edits (D44): its name, and its gross total return in each of the last four calendar years, as
   * its provider's factsheet prints them, in the currency of that table (method F-133 (c)); beside them what a fund on it still needs.
   */
  indexForm: {
    titleNew: "מדד חדש",
    /** Before the index's name, which the form draws in its own direction. */
    titleEdit: "המדד",
    /** Behind the title's "?": where the index is kept and what it reaches. */
    sub: { about: "מדד שאתם מוסיפים", text: "המדד נשמר רק במכשיר הזה. מה שתגידו עליו חל על כל הקרנות שתוסיפו עליו, ואפשר לשנות אותו אחר כך." },
    steps: { name: "שם המדד", years: "כמה המדד עלה או ירד בכל שנה?" },
    name: "שם המדד",
    /** Behind the name step's "?". */
    nameHint: { about: "שם המדד", text: "כשהשם הוא של מדד שהאתר כבר מכיר, למשל \u2068MSCI World\u2069, עוברים לדף שלו במקום להוסיף." },
    /** A name the site knows, as it is typed: the way to its page. */
    known: (name: string) => `האתר מכיר את ״\u2068${name}\u2069״.`,
    knownGo: (name: string) => `לדף של \u2068${name}\u2069`,
    /**
     * Behind the years' "?": what they are (the gross total return, A-01: every dividend reinvested before any tax withheld on it) and what
     * the site does with them (every fund on the index is set against these years, F-92 (a), F-133 (c)).
     */
    yearsWhere: { about: "כמה המדד עלה או ירד בכל שנה", text: "התשואה של המדד בכל שנה, כשהדיבידנדים מושקעים בו מחדש לפני ניכוי מס במקור (גרסת ברוטו, Gross). כל קרן שתוסיפו על המדד תושווה לשנים האלה: מה שהיא פיגרה אחריהן הוא מה שהיא עולה מעבר לדמי הניהול, כולל המס במקור על הדיבידנדים בתוכה. מזינים את המספרים כמו שהם, עם מינוס בשנה שהמדד ירד." },
    /**
     * Under the years' question, by the provider the typed name belongs to (index-provider.ts `providerOf`): where its factsheet prints the
     * yearly gross returns, which version to open, and the trap on the way. Any other name gets the general text, which promises no table:
     * some providers print none.
     */
    where: {
      msci: "בדף המדד באתר של MSCI: \u2068Document downloads\u2069 ← \u2068Fact sheets\u2069 ← השורה שכתוב בה \u2068Gross | USD\u2069 (או \u2068EUR\u2069). בעמוד הראשון, בטבלה \u2068ANNUAL PERFORMANCE (%)\u2069, העמודה הראשונה. ברשימה יש גם גרסאות \u2068Net\u2069 ו־\u2068Price\u2069, בלי סדר קבוע, אז קראו את השורה לפני שפותחים.",
      sp: "דף המדד באתר של S&P מראה קודם את גרסת המחיר, בלי הדיבידנדים. לחצו קודם על \u2068TOTAL RETURN\u2069, ורק אחר כך על \u2068Factsheet\u2069. בדף המידע: הטבלה \u2068Calendar Year Performance\u2069.",
      ftse: "בחיפוש דפי המידע של FTSE Russell (\u2068Factsheets\u2069) בחרו את המדד. בעמוד הראשון: הטבלה \u2068Year-on-Year Performance - Total Return\u2069. לכל דף מידע יש מטבע אחד, שכתוב בראש הטבלה (למשל \u2068Index % (USD)\u2069), ויש מדדים שדף המידע שלהם רק בדולר.",
      nasdaq: "פתחו את גרסת \u2068Total Return\u2069 של המדד (של \u2068Nasdaq-100\u2069 זו \u2068XNDX\u2069) ואת דף המידע שלה: הטבלה \u2068PERFORMANCE (TR Version) / CALENDAR YEAR\u2069, בדולר. דף המידע של הגרסה הרגילה (\u2068NDX\u2069) הוא של המחיר בלבד. השורה העליונה בטבלה היא השנה הנוכחית עד היום, לא שנה מלאה.",
      solactive: "בחיפוש המדדים של Solactive בחרו בגרסה \u2068TR\u2069: בדף שלה כתוב \u2068Return Type: Gross Total Return\u2069. משם \u2068Factsheet\u2069, הטבלה \u2068ANNUAL PERFORMANCE\u2069. גרסת \u2068NTR\u2069 היא נטו, ובחלק מדפי המידע אין טבלה כזו בכלל.",
      generic: "בדף המידע של המדד (\u2068Factsheet\u2069) חפשו את התשואה בכל שנה של גרסת הברוטו (\u2068Gross\u2069 או \u2068Total Return\u2069, לא \u2068Net\u2069), במטבע של המדד. יש ספקים שלא מדפיסים את התשואות לפי שנה.",
    } satisfies Readonly<Record<IndexProvider, string>>,
    /** The button that searches for the index's factsheet, around the name, which is kept on one line; the version is named the way its provider names it. */
    search: {
      before: "פתחו את דף המידע של",
      after: {
        msci: ", גרסת ברוטו ↗",
        sp: ", גרסת Total Return ↗",
        ftse: ", גרסת Total Return ↗",
        nasdaq: ", גרסת Total Return ↗",
        solactive: ", גרסת TR ↗",
        generic: ", גרסת ברוטו ↗",
      } satisfies Readonly<Record<IndexProvider, string>>,
    },
    /** The words the search asks for, after the index's name, by its provider: each provider's own name for the gross version. */
    searchWords: {
      msci: "factsheet gross",
      sp: "total return factsheet",
      ftse: "factsheet",
      nasdaq: "total return factsheet",
      solactive: "TR factsheet",
      generic: "factsheet gross",
    } satisfies Readonly<Record<IndexProvider, string>>,
    currency: "המטבע שבטבלה",
    currencyNames: { EUR: "יורו", USD: "דולר" } satisfies Readonly<Record<YearsCurrency, string>>,
    errors: {
      "name-empty": "הזינו שם.",
      "name-taken": "יש כבר מדד בשם הזה.",
      "currency-none": "בחרו את המטבע שבטבלה.",
      "years-none": "הזינו את ארבע השנים.",
    } satisfies Readonly<Record<IndexError, string>>,
    /** Beside the form (a phone's bar opens it): what a fund on the index still needs of it. */
    reach: {
      title: "מה אפשר לחשב בקרנות על המדד",
      short: "מה אפשר לחשב",
      years: "כמה המדד עלה או ירד בכל שנה",
      /** After "חסר", which the list draws in the caution ink. */
      yearsMissing: "ארבע השנים",
    },
    status: { ready: "אפשר להוסיף קרנות.", missing: "כדי לשמור את המדד, השלימו את מה שחסר." },
    statusShort: { ready: "אפשר להוסיף קרנות", missing: "חסרות ארבע השנים" },
    saveAndFund: "שמירה והוספת קרן על המדד",
    saveOnly: "שמירת המדד בלבד",
    save: "שמירה במכשיר",
    cancel: "ביטול",
    /** In an edit, over the buttons: the change reaches every fund on the index. */
    appliesTo: (n: number) => `השינוי חל על ${countPhrase(n, { one: "הקרן שעל המדד", two: "שתי הקרנות שעל המדד", many: "{n} הקרנות שעל המדד" })}.`,
  },

  /** The title row: the page's title with the index picker inside it, and one line under it about the index chosen. */
  title: {
    lead: "איפה ואיך הכי זול להשקיע במדד",
    tail: "לאורך זמן",
    /** The picker before an index is chosen. */
    choose: "בחירת מדד",
    /** The picker's spoken name. */
    picker: "המדד",
    tag: { israeli: "מדד ישראלי", foreign: "מדד זר" },
    /** The word an index's name may start with: the picker drops it after the title's "במדד", and a typed name is matched with and without it. */
    indexWord: "מדד",
  },

  /** The receipt (the page's answer, above the lists): what was paid in, what the index added, what each party took, what is left. */
  receipt: {
    title: "קבלה",
    added: "המדד הוסיף, לפני כל עלות",
    /** At the head of that line's sheet: above the inflation, the deposits' line is each deposit in its own month's shekels and every other line,
     *  this one too, is in the shekels of the horizon, so it holds what prices do. */
    addedLead: "מה שהמדד הוסיף לפני כל עלות, בלי להתחשב באינפלציה: כולל השינוי במחירים.",
    /** The line after the costs: what bringing what the lines above leave to today's money takes (F-130). */
    inflation: "אינפלציה",
    inflationLead: "ההפרש בין מה שנשאר אחרי החשבון והקרן בלי להתחשב באינפלציה לבין אותו סכום בהתחשב באינפלציה, לפי האינפלציה של התוכנית.",
    /** That line's two inputs: what the lines above it leave, in the shekels of the horizon (their sum, F-129) and in today's money (what is
     *  left and the state's part, which for a fund that pays out holds the growth the tax paid on the way would have earned: not all of it is tax). */
    beforeTax: { nominal: "אחרי החשבון והקרן, בלי להתחשב באינפלציה", today: "אחרי החשבון והקרן, בהתחשב באינפלציה", lead: "סכום השורות שמעל האינפלציה, כפי שהן כתובות בקבלה." },
    /** The gain's input: what was paid in at today's prices (F-106), which the deposits' line, in the shekels each is paid in, is not. */
    paidInToday: "הפקדתם, במחירים של היום",
    /** The tax line's sheet: what the figure holds, the surtax with it where it applies (F-43), its label staying short. */
    taxSheet: { sale: "מס רווחי הון במכירה, כולל מס נוסף אם חל, והסכום בהתחשב באינפלציה", payouts: "מס רווחי הון במכירה ומס על הדיבידנד בכל חלוקה, כולל מס נוסף אם חל, ומה שהמס ששולם בדרך היה מרוויח עד הסוף, והסכום בהתחשב באינפלציה" },
    /** A line's figure in the shekels of the horizon: its sheet's title, and the same figure in today's money among its inputs. */
    nominal: { today: "אותו סכום בהתחשב באינפלציה", about: (label: string) => `${label}, בלי להתחשב באינפלציה` },
    left: "נשאר לכם",
    /** The receipt's stub at the screen's foot: the way back up to the receipt. */
    toReceipt: "לקבלה",
    /** What is left's sheet: what was paid in at today's prices and the gain, which add up to it. */
    leftAbout: "נשאר לכם, בהתחשב באינפלציה",
    /** The ticket's two side parts: what the account and the fund take, under their names. */
    accountCharges: "החשבון גובה",
    fundCharges: "הקרן גובה",
    gain: "הרווח שלכם",
    /** The account and the fund, by who takes their part. */
    parts: { account: "החשבון", fund: "הקרן" },
    /** The fund's fees as rows under its line, each by its whole name; `charged`: the variable fee the costs rest on, after its years. */
    fundFees: { fixed: "דמי ניהול קבועים", variable: "דמי ניהול משתנים", trustee: "שכר נאמן", yearly: "דמי ניהול שנתיים" },
    /**
     * After the fees, what else the fund line charges, in % a year (lib/invest.ts `BeyondFees`): the fund's tax and gap together where its
     * years, or the gap the person entered, against the net index are its whole cost beyond its fees (F-133 (b)), with its two ends where it
     * has them; else the tax inside the fund (A-11) and the lag beyond the fees (A-07). `israeli`: an Israeli fund's fees are its management
     * fees and its trustee's, a foreign fund's its TER.
     */
    beyondFees: {
      together: { years: "מס על הדיבידנדים ופיגור, לפי התשואות של הקרן", entered: "מס על הדיבידנדים ופיגור, לפי הפרש העקיבה שהזנתם" },
      tax: "מס על הדיבידנדים בתוך הקרן",
      lag: (israeli: boolean) => `פיגור מעבר ${beyondFees(israeli)}`,
      /** Two ends, ranked at the high end: the words before the high end's figure. */
      from: (low: string) => `${low} עד `,
    },
  },

  /** A fee's rate in words as the price list prints it, under the receipt's account lines (lib/rate-words). */
  rate: {
    per: { trade: "מכל פעולה", eachTrade: "לפעולה", share: "למניה", conversion: "מכל המרה", month: "לחודש", quarter: "לרבעון", year: "לשנה" } as Readonly<Record<string, string>>,
    min: "מינימום",
    max: "מקסימום",
    cap: { before: "עד", after: "מסכום הפעולה" },
    /** a flat price for a small order or conversion, after its amount and before the sum it holds up to, as the company's card says it (r4catalogue.card.flatUpTo) */
    flat: { conversion: "להמרה של עד", eachTrade: "לפעולה של עד" } as Readonly<Record<string, string>>,
    spread: "מרווח המרה עד",
    standing: "בהוראת קבע:",
    regular: "בפעולה אחרת:",
    /** Under the trade line where the monthly buy pays the price list's minimum (A-28, F-12), the minimum's figure between the two. */
    /**
     * What the monthly buys paid on the trade line, where the run says most of them paid a bound of it (`monthlyBound`): every month's buy
     * at it, or how many of the orders the run placed; the bound's figure stands between `before` and the rest.
     */
    monthlyBound: {
      min: { before: "המינימום של", all: "חל על כל קנייה חודשית.", some: (count: number, of: number) => `חל על ${count} מתוך ${of} הקניות החודשיות שבוצעו.` },
      cap: { before: "התקרה של", all: "מהקנייה חלה על כל קנייה חודשית.", some: (count: number, of: number) => `מהקנייה חלה על ${count} מתוך ${of} הקניות החודשיות שבוצעו.` },
      fixed: { before: "מחיר קבוע של", all: "לכל קנייה חודשית.", some: (count: number, of: number) => `לקנייה, על ${count} מתוך ${of} הקניות החודשיות שבוצעו.` },
    },
  },

  /** The receipt's account and fund parts: what they say of the pair beyond its lines, under each one's name. */
  chosen: {
    /** The price list's link in the account's part: the words before the day it was collected (the kit's `When` lead). */
    collected: "התעריפון נאסף ב־",
    /** The fund's own document by what it is (`source.document`), where the fund's manager published it. */
    fundDoc: { "annual-report": "הדוח השנתי של הקרן", prospectus: "התשקיף של הקרן", "prospectus-annex": "הנספח לתשקיף של הקרן", factsheet: "דף המידע של הקרן", "key-information": "מסמך המידע המרכזי של הקרן" } satisfies Readonly<Record<Exclude<FundDocument, "web-page">, string>>,
    /** The same where it is a web page, or one that another company published (a bank's table of the funds it sells): by its publisher. */
    fundDocBy: { "web-page": (publisher: string) => `העמוד של ${publisher}`, other: (publisher: string) => `הפרסום של ${publisher}` },
    /** A document that says nothing of what it is. */
    fundDocOther: "המסמך של הקרן",
    number: "מספר הקרן",
  },

  /** The two linked lists and the heading block above them: the verdict on the chosen pair and the key to the small figure. */
  lists: {
    kicker: "איפה ואיך: החשבון והקרן",
    /** The accounts' side beside the ruler: an account is a stretch of it. */
    accounts: {
      title: "איפה: החשבון",
      /** The figure column's head: each account's figure is what is left with its cheapest fund. */
      head: "נשאר בסוף, עם הקרן הזולה שם",
      /** What a row's figure is, under it in its catch's sheet: the account, with the fund the figure is of. */
      rowName: (house: string, fund: string) => `${house}, עם ${fund}`,
      /** The words for every account, before what the line under the head says every account carries alike (`ListCatchLine`). */
      lineAll: "בכל החשבונות",
    },
    /** The funds' side: a fund is a spot inside the chosen account's stretch. */
    funds: {
      title: "איך: הקרן",
      /** A fund's figure against the pair in the receipt, said signed (+ or −) unless it leaves the same. */
      same: "אותו סכום",
      /** Before the chips of the tax inside a fund that every fund in a list carries alike (labels.ts `chipsEveryFundCarries`), in one line under the list; the index page's and a company page's. */
      allCarry: "בכל הקרנות ברשימה:",
      /** Once under the funds list, where no fund bought on an exchange has its bid-ask spread collected (A-08): true of every such fund, so said once (founder, 2026-12-05). */
      noSpread: "החישוב לא כולל לאף קרן את מרווח הקנייה והמכירה בבורסה: בפועל כל קנייה ומכירה בבורסה עולה קצת יותר.",
      /** A grey fund row's figure: why the chosen account gives it no price, in a few words that open the full reason (founder,
       *  2026-11-28). By `whyNoFundAt`'s state, and for "other" by the engine's reason code (`whyCode`). */
      why: { doubt: "לא ברור המחיר", missing: "התעריפון לא נאסף", notSold: "לא ניתן לקנות", other: "אין מחיר" },
      whyCode: {
        "fund-type": "עוד לא מחושבת",
        "need-yield": "חסרה תשואת החלוקה",
        "need-rate": "אין שער מטבע",
        "needs-fx-rate": "אין שער מטבע",
        "no-fund-rate": "אין חשבון שמחשב אותה",
        "no-hedge-record": "חסר הפער מהמדד",
        "no-hedge-entered": "חסר הפער מהמדד",
        "hedged-on-added": "מנוטרלת: לא מושווית כאן",
        "unit-price-unknown": "חסר מחיר יחידה",
        "domicile-unknown": "חסרה מדינת הרישום",
        "sold-fund-by-fund": "לא ברור אם נקנית",
        "no-agreement-found": "לא ברור אם נקנית",
        "needs-share-price": "אין מחיר יחידה",
        "other-venue": "לא ניתן לקנות",
        "rule-open": "המס לא ידוע",
        "deal-unpriced": "חסר מחיר בעסקה",
      } as Readonly<Record<string, string>>,
    },
    /** The head, first among what a house's terms say can change its price, over a standing order's price its price list prints and the
     *  figure leaves out (D41, D56), its reason and their documents. */
    otherPriceWords: "מחיר אחר לקנייה בהוראת קבע",
  },

  /** "לפני שמחליטים" under the lists: a few questions about the chosen pair, a card each with its answer, one panel open at a time. */
  before: {
    title: "לפני שמחליטים",
    /** On the open card below 1024 px, where the cards stand over one another and no pointer joins the open one to its panel. */
    openWord: "פתוח למטה",
    /**
     * Which account costs least with the pair's fund at each mix of today's amount and monthly deposit (F-131), and where another becomes
     * clearly cheaper: by the site's tie threshold or more (P-01, `theta`, said as "0.5%"); within it two accounts are "about the same". A
     * figure said roughly comes as `rough` ("108 אלף ₪", fmt.nisRough) and is said after "כ־".
     */
    map: {
      question: "מי הכי זול בתוכניות דומות?",
      kicker: "החשבון הכי זול בכל תוכנית, עם",
      /** "בערך אותו דבר": two accounts within the tie threshold of each other, in the map's legend, the card and the readings. */
      same: "בערך אותו דבר",
      /** The legend item for one pair's stripes, named with the pair (its title). */
      samePair: (a: string, b: string) => `${andList([a, b])}: בערך אותו דבר`,
      /** The plan's account: cheapest, cheaper than the receipt's, or the accounts about the same there. */
      cheapest: (w: string) => `${w} הכי זול`,
      cheaper: (w: string, house: string) => `${w} זול יותר ${fromPrefix(house)}${house}`,
      near: (names: readonly string[]) => `${andList(names)} בערך אותו דבר`,
      /** The headline: the plan's account, then a question the map answers. */
      atPlanHead: (w: string) => `בתוכנית שלכם ${w}.`,
      similar: "ומה לגבי תוכניות דומות?",
      /** The card: the accounts first somewhere on the map ("פסגות או אי.בי.אי"), or one first all over it; its line, the plan's account. */
      orList: (names: readonly string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} ועוד ${names.length - 3}` : names.length > 1 ? `${names.slice(0, -1).join(", ")} או ${String(names[names.length - 1])}` : (names[0] ?? "")),
      wholeMap: (w: string) => `${w}, בכל המפה`,
      atPlanNote: (w: string) => `בתוכנית שלכם: ${w}`,
      /** The card of a plan with nothing in it. */
      empty: "אין כסף בתוכנית",
      emptyNote: "אין כסף בחשבון, אז כל החשבונות משאירים 0 ₪",
      /** The card where no account gives the fund a price, and why. */
      unranked: "אין מפה לקרן הזו",
      unrankedWhy: "הקרן הזו בלי מחיר בכל החשבונות",
      headEmpty: "בתוכנית שלכם אין כסף, אז כל החשבונות משאירים 0 ₪. המפה מראה איזה חשבון זול יותר בכל צירוף אחר.",
      /** The line under the headline: how to read the map, short enough for one line on a computer. */
      what: "הצבע של כל נקודה הוא החשבון שמשאיר לכם הכי הרבה בסכום ובהפקדה שלה.",
      /** The legend's name for the blended colours: two accounts within the tie threshold of each other (θ of P-01). */
      sameLegend: (theta: string) => `הפרש קטן מ־${theta}`,
      xTitle: "סכום היום (₪)",
      yTitle: "הפקדה חודשית (₪)",
      plan: "התוכנית שלכם",
      others: "אחרות",
      /** The reading at a point: its head, the account that leaves the most and what it leaves, the next and how much less it leaves. */
      pointHead: (amount: string, monthly: string) => `${amount} היום, ${monthly} בחודש`,
      planHead: "התוכנית שלכם:",
      leaves: "נשארים",
      less: "פחות",
      /** Where the two are within the tie threshold: neither is set apart. */
      sameNote: "בערך אותו דבר: ההפרש קטן מ־",
      none: "אין כסף בחשבון: כל החשבונות משאירים 0 ₪.",
      /** A point where no account is ranked with the fund (no account priced there). */
      unrankedHere: "כאן אף חשבון לא מדורג עם הקרן הזו",
      onlyOne: "כאן אין עוד חשבון שמדורג עם הקרן הזו",
      /** The sheets of the map's figures. */
      leftAbout: (w: string) => `מה שנשאר בחשבון ${w}, בהתחשב באינפלציה`,
      gapAbout: (w: string) => `כמה פחות נשאר בחשבון הזה מאשר ב${w}`,
      pointAbout: "הנקודה שבחרתם במפה",
      /** The button that brings the map back to the plan's window after the reader moved or zoomed it. */
      home: "לחזור לתוכנית",
    },
    sens: {
      question: "מה הכי משנה את מה שיישאר לכם?",
      /** The card's line: "20% יותר מוסיפים 19,116 ₪ בסוף". */
      adds: "מוסיפים",
      takes: "מורידים",
      atEnd: "בסוף",
      /** At the plan itself, where nothing changes. */
      none: "בלי שינוי",
    },
    hedge: {
      question: "עם נטרול מט״ח או בלי?",
      moreUnhedged: "יותר בלי נטרול",
      moreHedged: "יותר עם נטרול",
    },
    stairs: {
      question: "מה משפר את הבחירה, ובכמה?",
      more: "עוד",
      less: "פחות",
      inSteps: (n: number) => (n === 1 ? "בצעד אחד" : `ב־${n} צעדים`),
      none: "אין צעד שמשאיר יותר",
      fromExample: "מנקודת התחלה לדוגמה:",
      from: "מנקודת ההתחלה:",
    },
  },

  /** An index with no fund the page can price (a custom one): the same two lists, the accounts by what they charge, and one request to add the fund. */
  noFund: {
    callTitle: "כמה נשאר בסוף תלוי בקרן",
    callBody: (index: string) => `האתר לא אסף קרנות על ${index}. הוסיפו את הקרן שאתם שוקלים, והעמוד יחשב כמה נשאר בכל חשבון. עד אז, הרשימה מסדרת את החשבונות לפי מה שהם גובים.`,
    /** Under the funds' side, before the link to Maya and the request that the site collect funds on the index. */
    mayaLead: "את דמי הניהול של קרן אפשר למצוא במאיה, מערכת ההודעות של הבורסה.",
  },

  /** A securities-account deal the person saved, as an account of the lists, and the popup that edits it on the plan (F-128). */
  dealAccount: {
    add: "להזין תנאים שקיבלתם",
    /** The link on a house's own page, and the last button of its terms: a new deal filled from that house's price list. */
    fromHouse: (house: string) => `להזין תנאים שקיבלתם, על בסיס ${house}`,
    /**
     * A house's terms, read-only: its latest price list on the page's plan, opened from the file icon beside its name in the account list
     * (whose name for the browser it is too) and from the receipt's line of what its price leaves out.
     */
    terms: {
      title: (house: string) => `התעריפון של ${house}`,
      /** Its price list's link: the words before the day it was collected (the kit's `When` lead). */
      collected: "נאסף ב־",
    },
    /** The pencil beside the deal's name in the lists: its name for the browser. */
    edit: "לערוך את העסקה",
    /** Where a deleted deal's row stood, before its name. */
    deleted: "נמחקה מהמכשיר: ",
    /**
     * Under the account list: an account typed by hand on the page before deals took its place, which could not become a deal and so is
     * not in the list, and why (lib/deal-account/move.ts, `MoveGapWhy`).
     */
    notMoved: "החשבון ״{name}״, שהזנתם כאן בעבר, לא נכנס לרשימה: {why}.",
    notMovedWhy: {
      group: "את המחיר לקבוצה שבו אי אפשר לשמור בעסקה",
      "trade-currency": "את המינימום שהזנתם בשקלים אי אפשר לשמור בעסקה לצד סכום שהתעריפון קובע במטבע של הקנייה",
      rate: "אין לאתר שער חליפין להמרת סכום מהתעריפון לשקלים",
      deal: "יש בו נתון גדול ממה שאפשר לשמור בעסקה",
      error: "תקלה באתר",
    } as Readonly<Record<string, string>>,
    /** In the popup, where the price lists the editor reads did not load, and its retry. */
    feesFailed: "התעריפונים לא נטענו.",
    retry: "לנסות שוב",
    /** The house a new deal starts from, its name. */
    nameOf: (house: string) => `${house}, בתנאים שלי`,
    /** A deal the plan cannot price: what it lacks, said by its fee (lib/deal-account/plan.ts, `MissingWhy`), and the tap that opens it there. */
    missing: {
      price: (fee: string) => `עוד בלי מחיר: ${fee}, ולכן לא מדורג.`,
      order: (fee: string) => `המחירים של ${fee} לא לפי הסדר, ולכן לא מדורג.`,
      case: (fee: string) => `ב${fee} אין מקרה לקרן כזאת, ולכן לא מדורג.`,
      step: (fee: string) => `ב${fee} עוד לא נבחר מספר הפעולות בחודש, ולכן לא מדורג.`,
    } as Readonly<Record<string, (fee: string) => string>>,
    complete: "להשלים",
    /** The popup's head. */
    head: {
      nameField: "שם העסקה",
      saved: "נשמרת במכשיר הזה, גם ב״העסקאות שלי״",
      unsaved: "תישמר במכשיר הזה כשתשנו בה משהו",
      openDeal: "לפתוח בעמוד העמלות",
      close: "סגירה",
      remove: "מחיקת העסקה",
    },
    /** A new deal: from a house's latest price list, or empty. */
    start: {
      title: "עסקה חדשה",
      lede: "מתחילים מהתעריפון האחרון של בית ומשנים את מה שקיבלתם, או מעסקה ריקה. העסקה נשמרת במכשיר הזה ומופיעה ברשימת החשבונות.",
      search: "חיפוש בית",
      clear: "ניקוי החיפוש",
      group: "בתי השקעות ובנקים",
      none: "אין בית בשם הזה",
      empty: "עסקה ריקה",
    },
    tiles: {
      left: (years: number) => `נשאר אחרי ${countPhrase(years, { one: "שנה אחת", two: "שנתיים", many: "שנים" })}`,
      leftNote: "בהתחשב באינפלציה, אחרי דמי ניהול, עמלות ומס",
      leftAbout: "מה שנשאר בעסקה שלכם בסוף התוכנית, בהתחשב באינפלציה",
      place: "המקום בהשוואה",
      placeValue: (rank: number, of: number) => `${rank} מתוך ${of}`,
      placeNote: "לפי מה שנשאר בסוף",
      diff: (house: string) => `מול התעריפון של ${house}`,
      diffNote: "באותה קרן, לפי התוכנית שלכם",
      diffAbout: "מה שנשאר בעסקה שלכם פחות מה שנשאר לפי התעריפון של אותו בית, באותה קרן",
      /** The house's own row on the same fund, as an input of the difference. */
      houseAbout: (house: string) => `מה שנשאר לפי התעריפון של ${house}, באותה קרן`,
      /** The place: among how many accounts, each at its cheapest fund. */
      placeAbout: (of: number) => `המקום של העסקה שלכם מבין ${of} החשבונות, לפי מה שכל אחד משאיר בסוף בקרן הזולה אצלו`,
      noSum: "עוד אין סכום",
      waits: (fee: string) => `${fee} מחכה למחיר`,
      unranked: "לא מדורג",
      unrankedNote: "עד שיהיה מחיר לכל עמלה",
      /** The phone's strip: the difference, then the plan's line opened by a tap. */
      planTap: "התוכנית",
    },
    /** The plan the deal is read on, under the tiles. */
    plan: (amount: string, monthly: string, years: number, rate: string, fund: string, where: string) =>
      `על התוכנית שבעמוד: ${amount} היום, ${monthly} בחודש, ${countPhrase(years, { one: "שנה אחת", two: "שנתיים", many: "שנים" })}, ${rate} בשנה · ${fund}, נקנית ${where}`,
    where: { tase: "בתל אביב", us: "בארצות הברית", europe: "באירופה", world: "בחו״ל", manager: "ממנהל הקרן דרך חבר בורסה" } as Readonly<Record<string, string>>,
    /** Under a fee's block: what the plan charges, or why it charges nothing (lib/deal-account/plan.ts, `OffPlan`). */
    onPlan: "בתוכנית",
    /**
     * On the case of a fee the plan reads (B), on a step of an order's own size, a month's orders or its trading that the plan reaches, and
     * on a step of the account's size with the years the plan spends in it (F).
     */
    planCase: (years: readonly { readonly from: number; readonly to: number }[] | null) =>
      years === null
        ? "בתוכנית"
        : years.length === 1 && defined(years[0], "years[0] is there").from === defined(years[0], "years[0] is there").to
          ? `בתוכנית: שנה ${defined(years[0], "years[0] is there").from}`
          : `בתוכנית: שנים ${years.map((y) => (y.from === y.to ? `${y.from}` : `⁦${y.from}–${y.to}⁩`)).join(", ")}`,
    offPlan: "לא בתוכנית",
    off: {
      "shekel-fund": "הקרן נקנית בשקלים, ולכן בתוכנית אין המרה.",
      "transfer-out": "בתוכנית לא מעבירים את הקרן לחשבון אחר.",
      "fund-record": "דמי הניהול של הקרן באים מהנתונים של הקרן, לא מהעסקה.",
      cover: "בתוכנית אין ביטוח.",
      "no-dividend": "הקרן לא מחלקת דיבידנד, ולכן בתוכנית אין אירוע חברה.",
      "not-yet": "החישוב עוד לא גובה עמלה כזאת.",
      "own-words": "עמלה במילים שלכם על פעולה: החישוב לא יודע על איזו פעולה בתוכנית לגבות אותה.",
      "no-current-account": "בעמוד הזה לא סופרים חשבון עובר ושב.",
      banned: "לפי הכללים, עמלה כזאת לא נגבית כאן.",
    } as Readonly<Record<string, string>>,
    /** What a fee took on the plan, as its figure's sheet says (F-128): the fee's name first, so no name ("עלות לכל אירוע חברה") doubles a word around it. */
    feeCostAbout: (fee: string) => `${fee}: כמה זה עולה בתוכנית, בהתחשב באינפלציה`,
    /** The pick bar: what only the person knows (a track, a condition of their own), then what the plan sets itself. */
    readFor: "קוראים את העסקה בשביל",
    /** The pick bar on a phone, one line under the strip. */
    readForShort: "בשביל",
    /** Under a deal fee's line on the ticket: a later price after the month the first ends, and the pick that chose its case (A, F). */
    ticket: { until: (month: string) => `עד ${month}`, after: ", אחר כך ", by: "לפי: " },
    /** A fund bought abroad the deal has no case for (E): in the popup under the buy-and-sell cases, and folding the page's rows. */
    abroad: {
      lacks: (what: string) => `לקרנות שנקנות בחו״ל בעמוד הזה חסר מקרה: ${what}.`,
      add: "להוסיף את המקרה",
      /** On the page, the rows of funds bought abroad folded into one line where the chosen account is the deal. */
      fold: "לקרנות שנקנות בחו״ל אין מחיר בעסקה שלכם: אין בה מחיר לקנייה בחו״ל.",
      /** The same, where what is missing is a case of another fee (the conversion, in the fund's currency). */
      foldCase: (fee: string) => `לקרנות שנקנות בחו״ל אין מחיר בעסקה שלכם: חסר בה מקרה ב${fee}.`,
      foldAdd: "להוסיף לעסקה",
      foldCount: (n: number) => `${countPhrase(n, { one: "קרן אחת", two: "שתי קרנות", many: "קרנות" })} בלי מחיר בחשבון הזה`,
    },
    planKnows: (where: string) => `את השאר התוכנית יודעת: הקרן נקנית ${where}, באינטרנט, פעם בחודש.`,
  },
  /** A fund the person types (D44). */
  customEntries: {
    addFund: "להוסיף קרן אחרת",
    /** The same, on an index with no fund yet. */
    addFirstFund: "להוסיף קרן",
    /** The pencil beside a typed fund's name, in the lists: its spoken name. */
    editFund: "לערוך את הקרן",
    fundTitle: (index: string) => `קרן על ${index}`,
    fundEdit: (name: string) => `הפרטים של ״${name}״`,
    /** Behind the title's "?": where the fund is kept, how it is worked out, and that every answer moves the result. */
    fundSub: { about: "קרן שאתם מוסיפים", text: "הקרן נשמרת רק במכשיר הזה ומחושבת כמו כל קרן מהסוג שלה. כל תשובה משנה את החישוב. מה שהחישוב צריך מופיע ליד הטופס, ואת מה שלא חובה אפשר להשאיר: האתר יגיד מה זה משנה." },
    /**
     * The panel's steps: on an index the person added, the fund's justETF page pasted first (justetf-paste.ts), then the fund, its number
     * among its fields; on a collected index, the fund's number, then for a fund registered abroad its page pasted, then the fund. The
     * number's step names both kinds of number it takes.
     */
    steps: { number: "מספר הקרן: ISIN, או מספר נייר ערך בישראל", paste: "מה כתוב בדף של הקרן ב־justETF", fund: "הקרן" },
    /** Behind the number step's "?": what the number opens and fills. */
    numberWhere: { about: "מספר הקרן", text: "ה־ISIN הוא מספר של 12 תווים שמתחיל בשתי אותיות, למשל \u2068IE00B4L5Y983\u2069. בקרן ישראלית, או בקרן חוץ שנסחרת בתל אביב, אפשר להזין גם את מספר נייר הערך, ספרות בלבד. לפי המספר האתר פותח את דף הקרן וממלא את המדינה שבה היא רשומה, ואם הקרן כבר באתר, מראה אותה.", pages: [], rows: [] },
    /** The buttons that open the fund's page, in a new tab: on justETF by its ISIN, on the Tel Aviv exchange's sites by its security number. */
    openJustEtf: "פתחו את הקרן ב־justETF ↗",
    openTase: "פתחו את הקרן באתר הבורסה בתל אביב ↗",
    /** After a question's "?", on its line: the link to this fund's page on the site the "?" names, by the site it opens (fund-id.ts `whereUrl`); short, since it shares the question's line; the link draws its own arrow. */
    whereLink: { justetf: "ל־justETF", "tase-market": "לאתר הבורסה", maya: "למאיה" } satisfies Readonly<Record<FundSite, string>>,
    /**
     * Behind the paste step's "?": select the whole page and paste it; what fills the form (justetf-paste.ts); and how justETF works out the
     * returns it prints, in its own words (justETF, "Avoiding ETF performance pitfalls", 13 July 2021,
     * https://www.justetf.com/en/news/etf/avoiding-etf-performance-pitfalls.html: from the NAV as far as possible, closing prices bridging
     * missing days, all distributions reinvested on the ex-dividend date), which makes them total returns, as the index's gross ones are
     * (method F-92 (a), assumption (iii)). No page to open under it: the step is the paste itself, with its own button and words.
     */
    pasteWhere: { about: "הדף של הקרן ב־justETF", text: "פתחו את דף הקרן ב־justETF, סמנו את כל הדף (Ctrl+A), העתיקו (Ctrl+C), וחזרו ללחוץ על ״הדבקת דף הקרן מ־justETF״ או על Ctrl+V. האתר ממלא מהטקסט את השם, ה־ISIN, דמי הניהול, הנטרול, מה הקרן עושה עם הדיבידנדים, המדינה, הבורסות, שנת ההשקה והתשואות לפי שנה, ובודק שהמדד שבדף הוא המדד שהוספתם. אפשר לתקן כל שדה. לפי justETF עצמו (Avoiding ETF performance pitfalls), התשואות שם מחושבות מהשווי של הקרן (NAV), וימים חסרים מושלמים במחיר הסגירה בבורסה, וכל החלוקות מושקעות מחדש בקרן ביום האקס. לכן הן כוללות את החלוקות, כמו התשואות ברוטו של המדד.", pages: [], rows: [] },
    /** The step's button: reads what the person copied of the fund's justETF page and fills the form from it; Ctrl+V anywhere in the panel does the same. */
    pasteButton: "הדבקת דף הקרן מ־justETF",
    /** Under the paste step, on an index the person added: the way to the number's field, for a fund the paste can't fill. */
    numberWay: { lead: "קרן ישראלית, או קרן שאין לה דף ב־justETF?", open: "להקליד מספר קרן" },
    /**
     * What the panel says after a paste (paste-findings.ts `PasteFinding`), each in the page's own words: another fund's page, of which
     * nothing was filled; a fund with the same ISIN already saved here, or on another index; the page's index against the index's name; the
     * years far from the index's (P-12); and the question a save asks where the fund may not be the right one.
     */
    findings: {
      otherFund: {
        title: "זה הדף של קרן אחרת",
        text: (name: string | null, isin: string, own: string, ownName: string | null) =>
          `הדף שהדבקתם הוא של ${name === null ? "קרן" : `״\u2068${name}\u2069״`} עם ה־ISIN \u2068${isin}\u2069, ומספר הקרן כאן הוא \u2068${own}\u2069. שום שדה לא מולא. כדי להשאיר את ${ownName === null ? `הקרן שמספרה \u2068${own}\u2069` : `״\u2068${ownName}\u2069״`}, הדביקו את הדף שלה מ־justETF.`,
      },
      /** A Tel Aviv number of a fund the person said is Israeli, and a page of a fund registered abroad. */
      israeliNumber: (name: string | null, isin: string, country: string, own: string) =>
        `הדף שהדבקתם הוא של ${name === null ? "קרן" : `״\u2068${name}\u2069״`} עם ה־ISIN \u2068${isin}\u2069, הרשומה ב${country}, והקרן שמספר נייר הערך שלה \u2068${own}\u2069 רשומה בישראל. שום שדה לא מולא.`,
      /** In those two: the way to the page's fund instead. */
      replace: "להחליף לקרן שבדף",
      addedHere: { title: "הקרן כבר שמורה על המדד", text: (name: string) => `קרן עם אותו ISIN כבר שמורה על המדד הזה, בשם ״\u2068${name}\u2069״. אי אפשר לשמור אותה פעמיים.`, open: "לפתוח אותה" },
      /** The same ISIN on this index, bought in another place or currency: two ways of buying one fund may be compared. */
      addedHereElsewhere: (name: string) => `קרן עם אותו ISIN כבר שמורה על המדד הזה, בשם ״\u2068${name}\u2069״, ונקנית במקום אחר או במטבע אחר. אפשר לשמור את שתיהן כדי להשוות ביניהן.`,
      addedElsewhere: (name: string, index: string) => `קרן עם אותו ISIN שמורה גם על ״\u2068${index}\u2069״, בשם ״\u2068${name}\u2069״.`,
      indexSame: (page: string) => `הקרן עוקבת אחרי \u2068${page}\u2069 לפי justETF.`,
      /** The page named its fund but the site did not read its index. */
      indexUnread: (own: string) => `האתר לא קרא מהדף אחרי איזה מדד הקרן עוקבת. בדקו ב־justETF שזה ״\u2068${own}\u2069״.`,
      indexDiffers: { title: "בדף כתוב מדד אחר", text: (page: string, own: string) => `לפי justETF הקרן עוקבת אחרי \u2068${page}\u2069, והמדד כאן הוא ״\u2068${own}\u2069״. בדקו שזו הקרן שרציתם להוסיף למדד הזה.` },
      yearsFar: {
        title: "שנים רחוקות מהמדד",
        year: (year: number, fund: string, index: string) => `ב־${year}: הקרן \u2068${fund}\u2069, המדד \u2068${index}\u2069.`,
        why: "פער כזה יכול להיות סימן שהקרן עוקבת אחרי מדד אחר, או שהתשואות בדף במטבע אחר. בדקו שזו הקרן הנכונה.",
      },
      confirm: { question: "זו הקרן הנכונה?", text: "אם בדקתם את מה שכתוב למעלה ואין טעות, אפשר לשמור.", yes: "כן, לשמור" },
    },
    /** Under the button: how to copy the page. */
    pasteHow: "בדף הקרן ב־justETF: Ctrl+A ואז Ctrl+C, וחזרו ללחוץ כאן. אפשר גם Ctrl+V בכל מקום בחלון.",
    /** Where the browser refused to read the clipboard: the box to paste into by hand. */
    pasteRefused: "הדפדפן לא נתן לקרוא את מה שהעתקתם. הדביקו את הדף כאן:",
    /** Under the paste box: how many fields were read and filled. */
    pasteRead: (n: number) => n === 1 ? "מולא מהדף שדה אחד. בדקו אותו למטה." : `מולאו מהדף ${n} שדות. בדקו אותם למטה.`,
    pasteNone: "אף שדה לא מולא מהדף. ודאו שהעתקתם את כל הדף של הקרן ב־justETF.",
    /**
     * Why a fund can't be added (custom-entries.ts `FundBlock`), each under the question it follows from: the young one's under the paste,
     * by the launch year its page prints.
     */
    blocked: {
      hedged: "את הקרן הזו אי אפשר להשוות כאן עדיין: היא מנוטרלת, ולכן השנים שלה זזות גם עם שער המטבע, לא רק עם העלויות.",
      young: (year: number) => `הקרן הושקה ב־${year}, ולכן אין לה ארבע שנים מלאות כמו השנים של המדד. אי אפשר להשוות אותה כאן.`,
      "other-payout": "קרן ממדינה אחרת שמחלקת דיבידנד אי אפשר להשוות כאן: האתר לא יודע כמה מס במקור המדינה שלה מנכה מכל חלוקה.",
      "currency-differs": (fund: string, index: string) => `השנים של הקרן ב${fund} והשנים של המדד ב${index}. כשהמטבעות שונים, שינוי בשער ביניהם נכנס לפער כאילו הוא עלות או רווח של הקרן, ולכן אי אפשר להשוות כאן. הזינו את השנים של הקרן ב${index}, אם הדף שלה מציג אותן כך.`,
      "years-beyond": "מהשנים האלה יוצא שהקרן רחוקה מהמדד ביותר מ־100% בשנה, וזה לא פער שיש לקרן. בדקו את המספרים שהזנתם.",
    },
    /** The currency block where the years came from a pasted page: the fix is on justETF, the returns table switched to the index's currency. */
    currencyDiffersPasted: (fund: string, index: string) => `השנים של הקרן ב${fund} והשנים של המדד ב${index}. כשהמטבעות שונים, שינוי בשער ביניהם נכנס לפער כאילו הוא עלות או רווח של הקרן, ולכן אי אפשר להשוות כאן. בדף הקרן ב־justETF, העבירו את טבלת התשואות (Performance) ל${index} והדביקו את הדף שוב.`,
    /** The line at the top of a fund's panel on an index the person added: the index, its years and their currency, or that they are missing, and the way to its form. */
    indexLine: {
      head: "המדד",
      years: (currency: string) => `ארבע שנים, ב${currency}`,
      lacks: "חסרות ארבע השנים של המדד",
      edit: "עריכת המדד",
    },
    /** The table's currency, after "ב". */
    yearsCurrency: { EUR: "יורו", USD: "דולר", ILS: "שקלים" } satisfies Readonly<Record<FundYearsCurrency, string>>,
    /** Over the fund's years: the currency they are typed in, an answer (method F-92 (a)). */
    yearsCurrencyAsk: "באיזה מטבע התשואות שהזנתם?",
    /** Over the fund's years: the year it was launched, an answer on an index the person added (custom-entries.ts `launchedYear`), and its "?". */
    launched: "שנת ההשקה (Inception date)",
    launchedWhere: { about: "שנת ההשקה", text: "השנה שבה הקרן הושקה. ב־justETF היא בשורה Inception/ Listing Date. בקרן ישראלית היא בדוח השנתי של הקרן או בדף שלה באתר הבורסה. קרן שהושקה בשנה הראשונה מארבע השנים של המדד או אחריה אין לה ארבע שנים מלאות, ולכן אי אפשר להשוות אותה כאן. שנה שלא הגיעה עוד היא לא שנת השקה.", pages: ["justetf"], rows: [] },
    fields: {
      fundName: "שם הקרן",
      number: "ISIN או מספר נייר ערך",
      fixed: "דמי ניהול קבועים",
      variable: "דמי ניהול משתנים",
      trustee: "שכר נאמן",
      yearly: "דמי ניהול שנתיים (TER)",
      /** Before the country is answered, in Tel Aviv: one fee, named as neither an Israeli fund's nor a foreign one's. */
      fee: "דמי ניהול",
      yield: "תשואת החלוקה (Current dividend yield)",
      perYear: "תשלומים בשנה (Distribution frequency)",
      unitPrice: "מחיר יחידה (NAV per Share)",
      /** A fund bought in Tel Aviv: its price as TASE quotes it (ETF-92). */
      unitPriceAgorot: "מחיר יחידה באגורות",
      /** Beside the unit price: the day it was entered, which the run grows from with the fund's return (F-109). */
      unitPriceOn: "הוזן ב־",
      /** F-92 (a): the gap to its index the person enters, the glossary's term (ETF-08), with the term its document prints beside it. */
      gap: "הפרש עקיבה בשנה (Tracking difference)",
      /**
       * The other way a document prints it: the fund's and its index's cumulative returns over one period, and the period; "Cumulative" is
       * the word a factsheet prints beside them, apart from the yearly rate ("Annualised") a multi-year figure may be printed as.
       */
      gapFund: "תשואת הקרן המצטברת (Cumulative)",
      gapIndex: "תשואת המדד המצטברת (Cumulative)",
      gapYears: "אורך התקופה בשנים",
      gapFromReturns: "הפרש העקיבה בשנה: התשואה של הקרן בשנה פחות התשואה של המדד בשנה, כשכל אחת מהתשואות המצטברות נפרשת על שנות התקופה בריבית דריבית",
      /** The third way: the fund's and its index's return each calendar year, as its own table prints them. */
      gapRowYear: "שנה",
      gapRowFundShort: "תשואת הקרן",
      gapRowIndexShort: "תשואת המדד",
      gapRowFund: (year: number) => `תשואת הקרן ב־${year}`,
      gapRowIndex: (year: number) => `תשואת המדד ב־${year}`,
      gapFromYears: "הפרש העקיבה בשנה: הממוצע של תשואת הקרן פחות תשואת המדד בכל שנה שהזנתם",
      /** On an index the person added: the fund's and the index's gross return in each of its years, and the gap worked out from them (F-92 (a), F-133 (c)). */
      yearFund: (year: number) => `תשואת הקרן ב־${year}`,
      yearIndex: (year: number) => `תשואת המדד בגרסת הברוטו ב־${year}`,
      gapFromIndexYears: "הפער של הקרן מהמדד, בשנה: הממוצע של תשואת הקרן פחות תשואת המדד בגרסת הברוטו בכל אחת מארבע השנים. התשואה של הקרן היא אחרי כל העלויות שלה, דמי הניהול והמס על הדיבידנדים בתוכה ביניהן. מינוס: הקרן פיגרה אחרי המדד",
      /** The fund's years: the column heads. */
      yearsYear: "שנה",
      yearsFund: "כמה הקרן עלתה או ירדה",
    },
    /**
     * Each question's "?": what the answer changes for the reader's money, then where to find it: justETF's line by the words it prints
     * there (read on the funds' pages IE00B3YCGJ38, IE0031442068, IE00B3ZW0K18: its section "Stock exchange", whose table's columns are
     * "Listing" and "Trade Currency"; its "Replication" line, "Physical (Full replication)", "Synthetic (Unfunded swap)" or "Synthetic
     * (Swap-based)"); one ISIN may trade in several currencies, ETF-130; a tracking fund is bought through a distributor, a TASE member,
     * which passes the order to its manager, MF-11), else the fund's own documents: the index version from the benchmark's name in the factsheet or key information document, the net one named so (ETF-10, ETF-40), as justETF's "Index" line names the index alone and its "Indextype" says only "Total return index"; an Israeli fund's exposure
     * code in its name, its currency grade 0 then A to F (ETF-12), a hedged Israeli fund named so, as "קסם MSCI AC World (4A) ETF מנוטרלת
     * דולר" is (ETF-65's sources); a foreign hedged class hedged to its own currency (ETF-109 reg. 75(3), ETF-110); a unit's price on TASE
     * in agorot (ETF-92).
     */
    where: {
      buyAt: { about: "איפה קונים", text: "הבורסה והמטבע קובעים אילו חשבונות מוכרים את הקרן, ואת עמלות הקנייה והמרת המטבע. איפה מוצאים: ב־justETF, בחלק Stock exchange בדף הקרן: הטבלה מראה כל בורסה שהקרן נסחרת בה (Listing) ואת מטבע המסחר בה (Trade Currency). קרן ישראלית נקנית בבורסה בתל אביב, או, אם היא קרן מחקה, בהוראה לחבר בורסה שמעביר אותה למנהל הקרן.", pages: ["justetf"], rows: [{ site: "justetf", words: "Trade Currency" }] },
      /** With ETF-133 on its rules: an ISIN's first two letters are, by the numbering agencies' guidelines (s.2.2.12), the country where a fund is registered; a fund that moved may keep its old letters (s.4.17); codes that name no country fill nothing (fund-number.ts `NO_COUNTRY`). */
      country: { about: "מדינת הרישום", text: "המדינה שבה הקרן רשומה קובעת את המס כשהיא מחלקת, ובקרן שמחזיקה את המניות גם את המס על הדיבידנדים בתוך הקרן. איפה מוצאים: ב־justETF, בשורה Fund domicile. אפשר גם לפי שתי האותיות הראשונות של ה־ISIN: לפי הכלל של הגופים שמקצים את הקוד, הן המדינה שבה הקרן רשומה. קרן שעברה למדינה אחרת יכולה לשמור על האותיות הקודמות, ולכן בדקו גם במסמכים של הקרן. קוד שלא מציין מדינה (\u2068XS, EU, EZ, XT, QZ\u2069 ו־\u2068XA\u2069 עד \u2068XD\u2069) לא ממלא כאן את המדינה.", pages: ["justetf"], rows: [{ site: "justetf", words: "Fund domicile" }] },
      yearly: { about: "דמי ניהול שנתיים", text: "דמי הניהול יורדים מהכסף שלכם כל שנה. איפה מוצאים: ב־justETF, בשורה Total expense ratio (בכותרת: TER), למשל 0.05% p.a. אפשר גם בדף המידע של הקרן (Factsheet) או במסמך המידע המרכזי (KID).", pages: ["justetf"], rows: [{ site: "justetf", words: "Total expense ratio" }] },
      /**
       * F-92 (a), F-133 (c): the fund's own return in each of its index's years, set against the index's gross years: what it is, what the site
       * does with it, and where justETF prints it (its "Returns" table, a row a calendar year; its currency switch at the top, which sets the
       * currency of every figure on the page).
       */
      years: { about: "כמה הקרן עלתה או ירדה בכל שנה", text: "התשואה הכוללת של הקרן בכל שנה, כולל החלוקות שלה, כאילו הושקעו בה מחדש, אחרי כל העלויות שלה. לא תשואת המחיר לבד: בקרן שמחלקת דיבידנד היא חסרה את החלוקות, והחישוב היה סופר אותן פעמיים. החישוב משווה אותה לשנים של המדד: הפיגור הממוצע אחרי המדד, פחות דמי הניהול שהקרן גובה היום, הוא מה שהיא עולה מעבר לדמי הניהול, כולל המס על הדיבידנדים בתוכה. עלות מתחת לאפס נספרת כאפס. איפה מוצאים: ב־justETF, בטבלה Returns, בשורות של השנים הקלנדריות. justETF כותב שם שהתשואות כוללות את החלוקות. העבירו קודם את המטבע בראש הדף למטבע של המדד, ובחרו למעלה באיזה מטבע הזנתם. ממקור אחר, הזינו את התשואה הכוללת, עם החלוקות. מזינים את המספרים כמו שהם, עם מינוס בשנה שהקרן ירדה.", pages: ["justetf"], rows: [{ site: "justetf", words: "Returns overview" }] },
      /**
       * The fees' rows on an Israeli fund's own page, by their printed names (fund-id.ts `israeliFundPage`: an ETF's on the market site,
       * 1148162, any other fund's on Maya, 5139282, both read 2026-12-06), and the fund's own documents, the prospectus and the annual report.
       */
      israeliFees: { about: "דמי הניהול ושכר הנאמן", text: "דמי הניהול ושכר הנאמן יורדים מהכסף שלכם כל שנה. איפה מוצאים: בקרן שקונים בבורסה בתל אביב, בדף שלה באתר הבורסה; בקרן שקונים דרך מנהל הקרן, בדף שלה במאיה, מערכת ההודעות של הבורסה. בשני הדפים הם בשורות ״דמי ניהול (%)״, ״דמי ניהול משתנים (%)״ ו״דמי נאמנות (%)״. הם גם בתשקיף ובדוח השנתי של הקרן. דמי ניהול משתנים יש רק בחלק מהקרנות המחקות.", pages: ["israeli-fund"], rows: [{ site: "tase-market", words: "דמי ניהול (%)" }, { site: "maya", words: "דמי ניהול (%)" }] },
      payout: { about: "מה הקרן עושה עם הדיבידנדים", text: "קרן שמחלקת משלמת לכם את הדיבידנדים, ומהם יורד מס על הדיבידנד בכל חלוקה. קרן שצוברת משקיעה אותם מחדש, ומס רווחי הון משלמים כשמוכרים. בקרן חוץ שצוברת זו קריאה של האתר: אין הוראה של רשות המסים שאומרת את זה במפורש. איפה מוצאים: ב־justETF, בשורה Distribution policy: Accumulating (צוברת) או Distributing (מחלקת). בקרן ישראלית, בשורה ״מדיניות תשלומים״: בדף שלה באתר הבורסה, אם קונים אותה בבורסה בתל אביב, או בדף שלה במאיה, אם קונים אותה דרך מנהל הקרן.", pages: ["justetf", "israeli-fund"], rows: [{ site: "justetf", words: "Distribution policy" }, { site: "tase-market", words: "מדיניות תשלומים" }, { site: "maya", words: "מדיניות תשלומים" }] },
      yield: { about: "תשואת החלוקה", text: "כמה הקרן מחלקת בשנה, באחוזים ממחיר היחידה: מזה יורד המס בכל חלוקה. איפה מוצאים: ב־justETF, בשורה Current dividend yield, ותדירות החלוקה בשורה Distribution frequency (למשל Quarterly: 4 פעמים בשנה).", pages: ["justetf"], rows: [] },
      perYear: { about: "תשלומים בשנה", text: "בכל תשלום יורד מהדיבידנד מס על דיבידנד, ומה שנשאר נקנה מחדש בקנייה שיכולה לעלות עמלה: מספר התשלומים קובע מתי יורד המס על הדיבידנד וכמה קניות כאלה יש. איפה מוצאים: ב־justETF, בשורה Distribution frequency, למשל Quarterly: 4 פעמים בשנה.", pages: ["justetf"], rows: [] },
      tracking: { about: "איך הקרן עוקבת אחרי המדד", text: "קרן שמחזיקה את המניות יכולה לשלם מס על הדיבידנדים שלהן, לפי המדינה שבה היא רשומה והמדינה של כל חברה. קרן שעוקבת בעסקת החלף מקבלת את תשואת המדד מהצד השני של העסקה. קרן שמשלבת כמה דרכים כחלקים שווים, למשל עסקת החלף וחוזים עתידיים, היא שילוב. איפה מוצאים: ב־justETF, בשורה Replication, למשל ״\u2068Physical (Full replication)\u2069״ או ״\u2068Synthetic (Unfunded swap)\u2069״. Physical היא מחזיקה את המניות, Synthetic היא עסקת החלף.", pages: ["justetf"], rows: [{ site: "justetf", words: "Replication" }] },
      /** Its words say justETF does not print the version, so they name no page to open. */
      indexVersion: { about: "גרסת המדד", text: "גרסת ברוטו של מדד משקיעה מחדש את הדיבידנדים בלי ניכוי. לחלק מהמדדים יש גם גרסת נטו, שמשקיעה אותם אחרי ניכוי מס במקור בשיעור שקובע מי שמחשב את המדד. לפי קריאה של האתר, קרן שעוקבת בעסקת החלף אחרי גרסת הנטו מקבלת את תשואת המדד אחרי הניכוי הזה. אם לא בטוחים, הפרש העקיבה נקרא מול גרסת הנטו, שמשאירה לכם פחות. איפה מוצאים: בדף המידע של הקרן (Factsheet) או במסמך המידע המרכזי (KID), בשם המדד שהקרן נמדדת מולו (Benchmark). אם כתוב בו Net, למשל ״\u2068S&P 500 Net Total Return\u2069״, זו גרסת הנטו. ב־justETF הגרסה לא כתובה.", pages: [], rows: [] },
      hedged: { about: "נטרול שער המטבע", text: "קרן מנוטרלת מגדרת את שער המטבע של המניות במדד, אבל לרוב מפגרת יותר אחרי המדד. קרן ישראלית מנוטרלת מקטינה את החשיפה שלה למטבע חוץ. בקרן חוץ, יחידה מנוטרלת מגדרת למטבע של היחידה עצמה, ולכן היא עדיין זזה עם שער המטבע הזה מול השקל. איפה מוצאים: ב־justETF, בשורה Currency hedged: Yes או No. בקרן ישראלית, בשם הקרן, למשל ״(4A) ... מנוטרלת דולר״. התו השני בסוגריים הוא החשיפה המרבית למטבע חוץ: 0 בלי חשיפה, A עד 10%, וכך הלאה עד F, מעל 200%.", pages: ["justetf"], rows: [{ site: "justetf", words: "Currency hedged" }] },
      /**
       * Why a fund bought on an exchange needs its unit price, that today's is enough, and where it is printed (F-109, D44): bought abroad,
       * on justETF and in a factsheet; bought in Tel Aviv, in agorot (ETF-92) on the exchange's market site, as "שער אחרון": an Israeli ETF's
       * own page prints it at its top, and a foreign fund's generic page as "שער אחרון (באגורות)" (1148162 and 1159094, read 2026-12-06).
       */
      unitPrice: { about: "מחיר יחידה", text: "בבורסה קונים יחידות שלמות, אלא אם בית ההשקעות מוכר את הקרן בסכום. הכסף שלא מספיק ליחידה מחכה, ולכן בלי מחיר יחידה הקרן תופיע בלי מחיר. מספיק המחיר של היום: החישוב מגדיל אותו עם התשואה של הקרן. איפה מוצאים: ב־\u2068justETF\u2069, המחיר הנוכחי בראש הדף של הקרן; או בדף הנתונים של הקרן (\u2068factsheet\u2069), בשורה \u2068NAV per Share\u2069, למשל ״\u2068NAV per Share USD 42.67\u2069״ אצל \u2068Xtrackers\u2069.", pages: ["justetf"], rows: [] },
      unitPriceTase: { about: "מחיר יחידה", text: "בבורסה קונים יחידות שלמות, אלא אם בית ההשקעות מוכר את הקרן בסכום. הכסף שלא מספיק ליחידה מחכה, ולכן בלי מחיר יחידה הקרן תופיע בלי מחיר. מספיק המחיר של היום: החישוב מגדיל אותו עם התשואה של הקרן. איפה מוצאים: באתר הבורסה בתל אביב, בדף הקרן, בשורה ״שער אחרון״, באגורות.", pages: ["tase-market", "israeli-fund"], rows: [{ site: "tase-market", words: "שער אחרון" }] },
    } satisfies Readonly<Record<string, Where>>,
    /** Beside each label of a typed fund in its panel: the answer that gave it (custom-entries.tsx `reasonOf`). */
    labelBecause: {
      place: "כי עניתם איפה קונים את הקרן ואיפה היא רשומה.",
      payout: "כי עניתם מה הקרן עושה עם הדיבידנדים.",
      boughtIn: "כי עניתם באיזה מטבע קונים אותה.",
      israeliOnForeign: "כי היא קרן ישראלית, על מדד במטבע חוץ.",
      us: "כי עניתם שהקרן רשומה בארה״ב.",
      usDistributing: "כי עניתם שהקרן רשומה בארה״ב ומחלקת דיבידנד.",
      /** A label no answer of the panel gives, which it never shows (custom-entries.tsx `REASON_OF`). */
      other: "לפי התשובות שלכם.",
    },
    /** Under the tracking difference: which way its sign goes. */
    gapHint: "הקרן הקדימה את המדד: פלוס. פיגרה אחריו: מינוס.",
    /**
     * The tracking difference's "?": what it means for the reader's money, then where the fund's own documents print it (ETF-09: an Israeli
     * annual report sets the fund's return against its tracking asset; a UCITS key information document's past performance, PRIIPs RTS
     * Annex VIII, library 5248bc1209153b53, as the method's foreign records read it, F-92 (a)); the net version adds its deduction only on an
     * index whose deduction the site knows (F-133 (b), (d)). It opens ETF-08 and ETF-09, general rules, as its words name no index provider.
     */
    gapWhere: {
      about: "הפרש עקיבה",
      text: "בכמה הקרן הקדימה את המדד שלה או פיגרה אחריו בשנה, אחרי כל העלויות שלה. הפיגור כבר כולל את דמי הניהול, ולכן החישוב לא סופר את שניהם יחד. מול גרסת הנטו של מדד שהאתר יודע כמה היא מנכה מהדיבידנדים, החישוב מוסיף לפיגור את הניכוי הזה. התוצאה היא כל מה שהקרן עולה מעבר לדמי הניהול, כולל המס על הדיבידנדים בתוכה, ותוצאה מתחת לאפס נספרת כאפס. איפה מוצאים: במסמכים של הקרן עצמה, בדף המידע (Factsheet) או במסמך המידע המרכזי (KID), ובקרן ישראלית בדוח השנתי, שמשווה את תשואת הקרן לנכס המעקב שלה. אם מופיע שם הפרש עקיבה (Tracking difference), מזינים אותו. אם מופיעות התשואה המצטברת של הקרן ושל המדד על אותה תקופה (Cumulative), בוחרים ״תשואות על תקופה״ ומזינים את שתיהן ואת אורך התקופה בשנים. לא מזינים שם תשואה שנתית ממוצעת על כמה שנים (Annualised): החישוב יפרוש אותה שוב על השנים, והפער ייצא קטן מדי. אם מופיעה טבלה של תשואות לפי שנה, בוחרים ״תשואות לפי שנה״ ומזינים כל שנה. ההפרש בשנה מחושב מהן.",
      pages: [], rows: [],
    } satisfies Where,
    /**
     * The same "?" on a hedged fund, which is asked its returns against the plain index only (custom-entries.ts `gapFormsFor`): its published
     * tracking difference leaves the hedging cost out, an Israeli fund's by the ISA's rules (ETF-75), and a foreign class's on the site's
     * reading, where it is measured against a hedged version of its index (method F-92 (c)).
     */
    gapWhereHedged: {
      about: "הפער מהמדד בקרן מנוטרלת",
      text: "בקרנות המנוטרלות שבנתוני האתר רוב העלות היא הפער מהמדד, מעבר לדמי הניהול. הפרש העקיבה שהקרן מפרסמת לא מראה את מה שהנטרול עולה: בקרן ישראלית הוא מחושב בלי עלויות נטרול המטבע. בקרן חוץ שנמדדת מול גרסה מנוטרלת של המדד, הנטרול כבר בתוך המדד: זו קריאה של האתר. לכן כאן לא מזינים הפרש עקיבה. מזינים את התשואה המצטברת של הקרן ושל המדד הרגיל, לא המנוטרל, על אותה תקופה (Cumulative), ולא תשואה שנתית ממוצעת (Annualised); או את התשואות לפי שנה. הפער בשנה מחושב מהן.",
      pages: [], rows: [],
    } satisfies Where,
    indexVersionNames: { net: "נטו (Net)", gross: "ברוטו (Gross)", unsure: "לא בטוח" } as Readonly<Record<string, string>>,
    /** How the fund's document prints its gap: the figure itself, the two returns over one period, or their returns by year; "Performance" names the factsheet's or key information document's section that prints them. */
    gapFormAsk: "מה מופיע במסמך של הקרן? (Performance)",
    /** Under the period's length when it is under a year, as F-92 (a) takes full years only, or longer than the form takes (custom-entries.ts `PERIOD_YEARS_MIN`, `PERIOD_YEARS_MAX`). */
    periodYearsError: "הזינו תקופה של שנה לפחות, עד 50 שנים.",
    /** Under returns that work out to a gap beyond 100% a year either way (custom-entries.ts `GAP_MAX`, `gapProblemOf`): the site's bound, which holds a save. */
    gapBeyond: "מהתשואות האלה יוצא פער של יותר מ־100% בשנה, מעבר לגבול שהאתר מקבל. תקנו אותן כדי לשמור.",
    /** Under a gap's returns typed in part (custom-entries.ts `gapProblemOf`): a period's return or its length missing, or a yearly row's year or return, which holds a save. */
    gapPartial: { returns: "חסרה תשואה או אורך התקופה. השלימו, או מחקו את מה שהזנתם, כדי לשמור.", years: "בשורה חסרה שנה או תשואה. השלימו אותה או הסירו אותה כדי לשמור." },
    gapFormNames: { difference: "הפרש עקיבה", returns: "תשואות על תקופה", years: "תשואות לפי שנה" } as Readonly<Record<string, string>>,
    /** The yearly rows: the line that adds one, the bin of one, the first choice of a row's year, and under rows that name a year twice, which holds a save. */
    gapRowsLead: "עוד שנה מהטבלה",
    gapRowAdd: "הוספת שנה",
    gapRowRemove: "הסרת השנה",
    gapRowYearNone: "בחרו שנה",
    gapRowsTwice: "כל שנה מופיעה פעם אחת. תקנו כדי לשמור.",
    /**
     * After that hint, for a country that charges the fund itself a tax its yearly fee already holds (the engine's `COUNTRY_FUND_TAX`), by
     * the tax's name: the sentence that says so, its stated words opening the tax's rule (the subscription tax's is TXF-65's, the method's
     * reading there).
     */
    feeHolds: {
      "subscription-tax": { before: "לפי קריאה של האתר,", stated: "ה־\u2068TER\u2069 של קרן מלוקסמבורג כולל את מס המנוי שהיא משלמת שם", after: ", אם היא משלמת אותו." },
    } satisfies Readonly<Record<CountryTaxName, { readonly before: string; readonly stated: string; readonly after: string }>>,
    ask: {
      buyAt: "איפה קונים אותה? (Stock exchange)",
      country: "באיזו מדינה הקרן רשומה? (Fund domicile)",
      payout: "מה הקרן עושה עם הדיבידנדים? (Distribution policy)",
      tracking: "איך הקרן עוקבת אחרי המדד? (Replication)",
      indexVersion: "מול איזו גרסה של המדד הקרן נמדדת? (Benchmark)",
      hedged: "האם הקרן מנטרלת את שער המטבע? (Currency hedged)",
      years: "כמה הקרן עלתה או ירדה בכל שנה, כולל החלוקות? (Returns)",
    },
    buyGroups: { israel: "בישראל", abroad: "בחו״ל" },
    /** Where the fund is bought (F-65): the exchange and the currency it is bought in. */
    buyAtNames: { manager: "מנהל הקרן · דרך חבר בורסה", tase: "בורסה בתל אביב · שקל", "us-usd": "ארה״ב · דולר", "europe-eur": "אירופה · אירו", "europe-usd": "אירופה · דולר" } as Readonly<Record<string, string>>,
    countryNames: { IL: "ישראל (IL)", IE: "אירלנד (IE)", LU: "לוקסמבורג (LU)", US: "ארה״ב (US)", other: "אחרת" } as Readonly<Record<string, string>>,
    /** Under the country the fund's number filled (fund-number.ts `draftWithNumber`), from an ISIN. */
    numberFilled: { country: "מולא לפי ה־ISIN." },
    /** Under the fund's number (fund-number.ts `numberNoteOf`): an ISIN of another country than the one chosen, the tap that chooses its, and a text that is no ISIN. */
    numberNote: {
      otherCountry: (letters: string, isin: string, chosen: string) => `ה־ISIN מתחיל ב־\u2068${letters}\u2069 (${isin}), ובחרתם ${chosen}.`,
      switchTo: (country: string) => `לבחור ב${country}`,
      /** The shape ETF-134 backs checking, its stated words opening that rule; the last digit's value is not checked, as ISO 6166 Annex C's steps were not read (ETF OQ67). */
      notIsin: { before: "ה־ISIN לא נראה שלם או תקין:", stated: "ב־ISIN יש 12 תווים, שתי אותיות בהתחלה וספרה בסוף", after: "." },
    },
    /** A country by its name alone, in the line under the fund's number. */
    countryPlain: { IE: "אירלנד", LU: "לוקסמבורג", US: "ארה״ב", IL: "ישראל", other: "מדינה אחרת" } as Readonly<Record<string, string>>,
    /** Under the fund's number, where it is a collected fund's: its name, its index, and the way to its row there. */
    onSite: { lead: "הקרן כבר באתר:", index: (name: string) => `, ב${name}.`, go: "לקרן בעמוד המדד" },
    /** Why a country is the only one, for where the fund is bought or the index: what the site works out, not a rule. */
    countryWhy: {
      manager: "קרן שקונים ממנהל הקרן דרך חבר בורסה מחושבת כאן כקרן מחקה ישראלית, כלומר כקרן הרשומה בישראל.",
      israeliIndex: "על מדד של חברות ישראליות מחושבות כאן רק קרנות ישראליות, כלומר קרנות הרשומות בישראל.",
    },
    payoutNames: { accumulating: "צוברת אותם (Acc)", distributing: "מחלקת דיבידנד (Dist)" } as Readonly<Record<string, string>>,
    trackingNames: { physical: "מחזיקה את המניות (Physical)", swap: "עסקת החלף (Synthetic)", futures: "חוזים עתידיים (Futures)", mixed: "שילוב (Mixed)" } as Readonly<Record<string, string>>,
    hedgedNames: { no: "לא", yes: "כן, מנוטרלת" } satisfies Readonly<Record<"no" | "yes", string>>,
    perYearNames: { "1": "פעם בשנה", "2": "פעמיים", "4": "4 פעמים", "12": "כל חודש" } as Readonly<Record<string, string>>,
    preview: "כך תיראה השורה של הקרן",
    /** The checklist beside the form: every item the calculation reads, and what each state leaves. */
    needs: {
      title: "מה החישוב צריך",
      /** Each item by its question's name, in Hebrew alone: the term its source prints stays on the question in the form. */
      items: { place: "איפה קונים, באיזו בורסה ובאיזה מטבע", fee: "דמי ניהול", unitPrice: "מחיר יחידה", payout: "מה הקרן עושה עם הדיבידנדים", yield: "תשואת החלוקה", country: "באיזו מדינה הקרן רשומה", tracking: "איך הקרן עוקבת אחרי המדד", hedge: "נטרול שער המטבע", gap: "הפרש עקיבה", years: "כמה הקרן עלתה או ירדה בכל שנה", dividendTax: "מס דיבידנד בתוך הקרן" },
      /** Under the dividend tax of a fund measured by its years against the index's gross years (F-133 (c)): it is in them. */
      dividendTaxInYears: "נמדד מהשנים שהזנתם",
      /** Under the fund's years where the index's are missing: they are given in its form first. */
      yearsNeedIndex: "חסרות קודם ארבע השנים של המדד.",
      /** Under the fund's years where they lack something (`yearsLack`): each answer missing, after the checklist's "חסר:". */
      yearsLack: { returns: "תשואה בכל אחת מארבע השנים", currency: "באיזה מטבע התשואות שהוזנו", launched: "שנת ההשקה" },
      /** The way from that item to the index's form. */
      fillIndex: "להשלים את המדד",
      /** Under the gap not entered and the spread, which the panel does not ask: what the run counts in their place, and which way that moves the cost. */
      gapNotEntered: "לא הוזן. החישוב בלי פער מהמדד: אם הקרן מפגרת אחרי המדד, העלות שלה גבוהה ממה שמוצג.",
      /** Under the unit price not entered, on a fund bought on an exchange (F-109). */
      unitPriceNotEntered: "הקרן תופיע בלי מחיר עד שיוזן מחיר היחידה.",
      /** What a price leaves out, as the status names it. */
      without: { gap: "הפער מהמדד", dividendTax: "מס הדיבידנד שבקרן", dividendTaxPart: "חלק ממס הדיבידנד שבקרן" },
      /** Under the dividend tax, by its label (labels.ts `dividendTaxLabel`): what is not counted. */
      dividendTax: {
        "tax-fund-dividend-left-out": "לאתר אין את תשואת הדיבידנד של המדד.",
        "tax-fund-dividend-part": "מס שעשוי להיות מנוכה מדיבידנדים של חברות מחוץ לארה״ב.",
        "tax-fund-dividend-swap": "בעסקת החלף, מס על הדיבידנדים יכול להיות חלק מהתנאים שלה, והחישוב לא כולל אותו: העלות של הקרן יכולה להיות גבוהה ממה שמוצג.",
        "tax-fund-dividend-way": "האתר לא יודע כמה מס יש בדרך שבה הקרן עוקבת אחרי המדד, והחישוב לא כולל אותו: העלות של הקרן יכולה להיות גבוהה ממה שמוצג.",
        "tax-fund-dividend-us-keeps": "המס שקרן אמריקנית משלמת על הכנסה שהיא לא מחלקת, ומס שעשוי להיות מנוכה מדיבידנדים של חברות מחוץ לארה״ב.",
        "tax-fund-dividend-israel": "אין כלל לשיעור המס שישראל מנכה מדיבידנד לקרן זרה.",
        "tax-fund-dividend-place": "לא ידוע באיזו מדינה החברות במדד, או שהאתר עוד לא קרא את שיעורי המס של המדינה שלהן.",
        "tax-fund-dividend-range": "החישוב לפי הקצה שמשאיר לכם פחות.",
        "tax-fund-dividend-us-fund": "מס שעשוי להיות מנוכה מדיבידנדים של חברות מחוץ לארה״ב, אם הקרן מחזיקה כאלה.",
        "tax-fund-dividend-il-fund": "מס שעשוי להיות מנוכה מדיבידנדים של חברות מחוץ לישראל, אם הקרן מחזיקה כאלה.",
      } as Partial<Readonly<Record<string, string>>>,
      /** Under the dividend tax where the site reads a swap fund's net index, by why (labels.ts `NetReadingWhy`): the person did not say its version, or said the gross one. */
      dividendTaxReading: {
        "no-document": "החישוב לפי גרסת הנטו של המדד, בקריאה של האתר.",
        "not-said": "החישוב לפי גרסת הנטו של המדד, בקריאה של האתר.",
        "said-gross": "הזנתם ברוטו, אבל החישוב לפי גרסת הנטו, בקריאה של האתר: מה שעסקת החלף משלמת נקבע בתנאים שלה.",
      } satisfies Readonly<Record<NetReadingWhy, string>>,
      /** Under the gap when the fund is hedged and none is entered: its cost is mostly its gap, from its returns against the plain index (F-92 (c)). */
      gap: "בקרן מנוטרלת רוב העלות היא הפער מהמדד. הזינו את התשואות של הקרן ושל המדד הרגיל, לא המנוטרל, כדי לחשב אותה.",
      /** Under a gap entered where the index's version is not said: read at the net version, which charges at least what the gross would (F-92 (d)). */
      gapVersion: "לא בחרתם מול איזו גרסה של המדד נמדד הפער, ולכן החישוב קורא אותו מול גרסת הנטו, שמשאירה לכם פחות. אפשר לבחור נטו או ברוטו בשאלה על גרסת המדד.",
    },
    /** The status over the buttons, and its short form in a phone's bar. */
    status: { blocked: "אי אפשר להוסיף את הקרן הזו.", required: "כדי לשמור את הקרן, השלימו את מה שחסר.", leftOut: (what: string) => `אפשר לחשב את הקרן, בלי ${what}.`, missing: "הקרן תופיע בלי מחיר עד שיושלם מה שחסר.", complete: "אפשר לחשב את הקרן." },
    /** In a phone's bar: what the index lacks where it does (by the label of the tax inside the fund), the dividend tax where it is left out, else that what was not entered is. */
    statusShort: {
      required: "חסרים פרטים לשמירה",
      dividendTax: "אפשר לחשב · בלי מס הדיבידנד שבקרן",
      notEntered: "אפשר לחשב · בלי מה שלא הוזן",
      complete: "אפשר לחשב",
      missing: "תופיע בלי מחיר",
      blocked: "אי אפשר להוסיף את הקרן",
    },
    /** A fee of a typed fund left empty, where its figure would stand. */
    notTyped: "לא הוזן",
    enteredWord: "הזנתם",
    yearlyWord: "שנתיים",
    kinds: { "il-tracking": "קרן מחקה ישראלית", "il-etf": "קרן סל ישראלית", "tase-foreign": "קרן חוץ בבורסה בתל אביב", abroad: "קרן שנקנית בחו״ל" } as Readonly<Record<string, string>>,
    listWords: (xs: readonly string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ו${String(xs[xs.length - 1])}`),
    errors: {
      "name-empty": "הזינו שם.",
      "name-taken": "השם הזה כבר תפוס.",
      "hedged-none": "בחרו מה קורה לקרן כששער המטבע זז.",
      "place-none": "בחרו איפה קונים את הקרן.",
      "country-none": "בחרו באיזו מדינה הקרן רשומה.",
      "fee-none": "הזינו את דמי הניהול.",
      "payout-none": "בחרו מה הקרן עושה עם הדיבידנדים.",
      "tracking-none": "בחרו איך הקרן עוקבת אחרי המדד.",
      "number-none": "הזינו ISIN או מספר נייר ערך.",
      "yield-none": "הזינו את תשואת החלוקה.",
      "per-year-none": "בחרו כמה תשלומים בשנה.",
      gap: "תקנו את הפער מהמדד.",
      "years-none": "הזינו את התשואה של הקרן בכל אחת מהשנים.",
      "index-years-none": "הזינו קודם את ארבע השנים של המדד.",
      "years-currency-none": "בחרו באיזה מטבע התשואות של הקרן.",
      "launched-none": "הזינו את שנת ההשקה של הקרן, ארבע ספרות, עד השנה הנוכחית.",
    } satisfies Readonly<Record<EntryError, string>>,
    /** Above the button that adds a fund: funds saved on the index that lack an answer a save asks for, which no list draws, each opening its panel. */
    incomplete: { lead: "חסרים פרטים בקרנות ששמרתם, ולכן הן לא ברשימה" },
    /** Over the funds whose index's years changed since they were saved (custom-entries.ts `waitingFunds`), each opening its panel. */
    indexChanged: { lead: "השנים של המדד השתנו מאז ששמרתם את הקרנות האלה. פתחו כל אחת ובדקו את השנים שלה" },
    save: "שמירה במכשיר",
    /** Saves, and opens a new fund on the same index with the first question's answers kept. */
    saveAnother: "שמירה והוספת קרן נוספת על המדד",
    cancel: "ביטול",
    remove: "הסרה מהמכשיר",
    removeAsk: (name: string) => `להסיר את ״${name}״ מהמכשיר הזה?`,
    removeYes: "הסרה",
    noStorage: "אי אפשר לשמור במכשיר הזה. מה שתזינו יישאר רק בזמן הביקור.",
  },

  plan: {
    heading: "התוכנית שלכם",
    knobs: {
      amount: "סכום היום",
      monthly: "הפקדה חודשית",
      /** Under the monthly deposit's tile: it rises with prices each month (A-04), which every figure the deposits reach rests on. */
      monthlyCaption: "עולה כל חודש עם האינפלציה.",
      years: "שנים",
      ret: "תשואה בשנה",
      /** The fifth tile, the yearly inflation the plan's figures are in today's money by (A-02). */
      inflation: "אינפלציה",
      /** The two numbers few plans turn on, small in the heading's line: what the tax on the gain reads besides the plan (F-42, F-43). */
      tax: {
        lead: "לחישוב המס:",
        age: "גיל היום",
        income: "הכנסה בשנה",
        about: "גיל והכנסה",
        /** The "?" by them: when each changes the tax, the figures from their rules (TXG-04's age, TXS-09's rate, TXG-09's threshold). */
        help: (age: string, rate: string, threshold: string) =>
          `הגיל וההכנסה משנים את המס על הרווח רק בשני מקרים. אם תמכרו בגיל ${age} ומעלה, המס על הרווח הוא לפי מדרגות המס שלכם ולא יותר מ־${rate}, וההכנסה קובעת מאיזו מדרגה הוא מתחיל. ואם ההכנסה יחד עם הרווח עוברת ${threshold} בשנה, נוסף מס יסף.`,
        /** What they do in the plan on the page, after the help. */
        none: "בתוכנית הזאת הם לא משנים כלום.",
        sixty: (saleAge: number, rate: string) => `בתוכנית הזאת המכירה בגיל ${saleAge}, ולכן המס נמוך מ־${rate}.`,
        surtax: "בתוכנית הזאת ההכנסה יחד עם הרווח עוברת את הסף, ולכן נוסף מס יסף.",
      },
      changes: {
        title: "מה הכי משנה את מה שיישאר לכם",
        lead: "בכל קו משתנה מספר אחד, והשאר נשארים כמו בתוכנית שלכם. גררו את הקו האנכי בגרף, או בחרו שינוי:",
        ifUp: "אם תגדילו כל מספר ב־",
        ifDown: "אם תקטינו כל מספר ב־",
        most: "הכי ישנה",
        nouns: { amount: "הסכום של היום", monthly: "ההפקדה החודשית", years: "מספר השנים", ret: "התשואה" } as Readonly<Record<string, string>>,
        atEnd: "בסוף",
        planHead: "לפי התוכנית שלכם יישארו לכם בסוף",
        more: "יותר",
        less: "פחות",
        planWord: "התוכנית שלכם",
        xTitle: "השינוי בכל מספר",
        yTitle: "נשאר בסוף (₪)",
        choices: "השינוי שמוצג",
        cols: ["המספר", "בתוכנית שלכם", "אחרי השינוי", "נשאר לכם בסוף", "ההפרש"],
        foot: "בהתחשב באינפלציה, אחרי דמי ניהול, עמלות ומס, בחשבון ובקרן שהעמוד מחשב למעלה.",
        aboutTo: "המספר אחרי השינוי",
        aboutLeft: "מה יישאר בסוף אחרי השינוי",
        aboutDiff: "ההפרש ממה שיישאר לפי התוכנית שלכם",
      },
    },
  },

  header: {
    israeliIndex: "מדד של חברות ישראליות",
    foreignIndex: "מדד של חברות מחוץ לישראל",
    foreignNote: "אפשר להחזיק אותו גם דרך קרן חוץ.",
    /** `stated` is the words that state ETF-31, which open it (D116). */
    israeliNote: { before: "קרנות ישראליות, שמחזיקות בדרך כלל את המניות.", stated: "אין קרן חוץ שמתמחה בישראל", after: "." },
  },

  options: {
    foldLabel: "קרן סל או קרן מחקה: מה ההבדל",
    foldSub: "כל אחת היא דרך אחרת להחזיק את אותו מדד: איך קונים אותה, איך היא מתומחרת ואיך היא ממוסה.",
    titles: { "il-tracking": "קרן מחקה ישראלית", "il-etf": "קרן סל ישראלית", "tase-foreign": "קרן חוץ בת״א", abroad: "בחו״ל" } as Readonly<Record<string, string>>,
    titlesIn: { "il-tracking": "קרן מחקה ישראלית", "il-etf": "קרן סל ישראלית", "tase-foreign": "קרן חוץ בבורסה בתל אביב", abroad: "דרך בחו״ל" } as Readonly<Record<string, string>>,
    funds: (n: number) => (n === 0 ? "אין קרנות שנאספו" : n === 1 ? "קרן אחת שנאספה" : `${n} קרנות שנאספו`),
    bestBroker: "חשבון ניירות הערך הזול",
    bestFund: "הקרן הטובה",
    left: "נשאר",
    noBroker: "אין חשבון ניירות ערך שאפשר לחשב לו",
    notYet: "עוד לא חושב",
    noRate: "אין שער דולר בשערי הייחוס.",
  },

  matters: {
    house: { lead: "אותה קרן, בחשבון ניירות ערך אחר:", body: "יישארו לכם עד {gap} פחות.", one: "הקרן הזו מחושבת רק בחשבון ניירות ערך אחד, ולכן אין חשבון אחר להשוות." },
    fund: { lead: "אותו חשבון ניירות ערך, קרן אחרת:", body: "עד {gap} פחות.", one: "זו הקרן היחידה שמחושבת בחשבון ניירות הערך הזה." },
    under: "לעומת הדרך הזולה ביותר, בעוד {years} שנים, בהתחשב באינפלציה.",
  },

  houses: {
    costAbout: (name: string) => `עלות ${name}`,
  },

  /** The page as two linked lists (spec 8dd1f013:research/specs/2026-10-27-invest-improvements 3.8 to 3.10): an account and a fund, each list priced on the other's choice. */
  pair: {
    paidIn: "הפקדתם",
    paidInAbout: "סך ההפקדות",
    /** The deposits' caveat, which their mark opens: A-04 "constant real" (F-05), which their sum rests on where there is a monthly deposit. */
    paidInCaveat: { text: "החישוב מניח שההפקדה החודשית עולה כל חודש עם המחירים, כך שבהתחשב באינפלציה היא אותו סכום בכל חודש.", line: "בהנחה שההפקדה החודשית עולה כל חודש עם המחירים." },
    /** What was paid in, each deposit in the shekels of its own month (F-05): the receipt's first line. */
    paidInNominalAbout: "סך ההפקדות, כל אחת בשקלים של החודש שבו היא מופקדת",
    /** I_T (F-03), among the inputs of the receipt's figures in the shekels of the horizon. */
    indexAbout: "פי כמה המחירים ישתנו עד סוף התוכנית, לפי האינפלציה של התוכנית",
    /** I_T (F-03) as an input of a receipt figure in the shekels of the horizon. */
    indexInput: "פי כמה המחירים משתנים עד סוף התוכנית",
    /** The age the person entered on the device, which decides the brackets a gain falls into from 60 (F-42), among the same inputs. */
    ageInput: "גיל",
    /** The income a run's tax tests the surtax on (F-43), among the inputs of the figures that come out of the run. */
    incomeInput: "הכנסה שנתית, מלבד הרווח",
    /** The bank's monthly current-account minimum among a row's inputs, with its price list as the source (F-102): the price list's minimum, not a management fee. */
    accountMinimum: "עמלת המינימום של חשבון עובר ושב, בחודש",
    /** An exchange rate a run is priced at (F-84), among a figure's inputs: the currency the fund is bought in, or a price-list line set in it. */
    rateInput: (code: string): string => {
      const word = invest.currencies[code];
      return word !== undefined && word !== "" ? `שער ה${word}` : `שער ⁦${code}⁩`;
    },
    /** F-91's X, the deposits grown at the plan's return alone: what the receipt and a pair's figures start from. */
    baseInput: "ההפקדות עם התשואה בלבד",
    baseAbout: "ההפקדות עם התשואה של התוכנית בלבד, בלי מה שהחשבון, הקרן והמדינה לוקחים, בהתחשב באינפלציה",
    left: (years: number) => `נשאר לכם בעוד ${yearsSpan(years)}`,
    /** The currency the figure holds still against the shekel: the fund's own, or its index's for a fund in shekels. */
    steadyIn: (ccy: string) => `בהנחה שה${ccy} לא זז מול השקל`,
    /**
     * What the fund's charges leave out where its gap is read against a net index of which only a part is counted (F-133 (b), labels.ts
     * `fundCostLeftOut`): what the net index deducts outside that part is not counted against the gap, said on them (`SiteValue.leftOut`).
     */
    netPartLeftOut: { text: "העלות של הקרן יכולה להיות גבוהה יותר: עלויות שלה, עד מה שגרסת הנטו של המדד מנכה מהדיבידנדים של החברות מחוץ לארה״ב, לא נכללות.", line: "העלות של הקרן יכולה להיות גבוהה יותר." },
    steadyIndexCurrency: "בהנחה ששער המטבע של המדד לא זז מול השקל",
    /** A fund whose figure rests on its own currency, which the person did not say (a foreign fund in Tel Aviv on an index in shekels). */
    steadyFundCurrency: "בהנחה שהמטבע של הקרן לא זז מול השקל",
    cheapest: "הזוג הזול ביותר",
    cheapestStar: "★ הזוג הזול ביותר לתוכנית שלכם",
    yours: "הבחירה שלכם",
    next: "הזוג הבא בתור",
    /** Every pair within the site's tie threshold of the top (P-01, F-80): none is crowned, and the count is said; with the
     *  funds they hold where fewer ("אחד מ־5 הזוגות, שבהם 3 קרנות שונות"). */
    tieTop: (n: number, funds = n) =>
      `${n === 2 ? "אחד משני הזוגות הזולים ביותר לתוכנית שלכם" : `אחד מ־${n} הזוגות הזולים ביותר לתוכנית שלכם`}${funds >= n ? "" : funds === 1 ? (n === 2 ? ", שניהם באותה קרן" : ", כולם באותה קרן") : funds === 2 ? ", שבהם שתי קרנות שונות" : `, שבהם ${funds} קרנות שונות`}`,
    /** On the person's pick, within the threshold of the top. */
    tiedWith: "בין הזוגות הזולים ביותר",
    /** A pair's role under a tie: neither pair is first. */
    tieRole: "אחד מהזוגות הזולים ביותר",
    /** An input of a computed figure, named by whose it is: "הבחירה שלכם: נשאר". */
    input: (who: string, what: string) => `${who}: ${what}`,
    moreIfCheapest: "יותר אם עוברים לזוג הזול",
    who: { account: "החשבון:", fund: "הקרן:", state: "המדינה:" },
    lines: { trade: "עמלות קנייה ומכירה", custody: "דמי משמרת", fixed: "דמי ניהול חשבון", fx: "המרת מטבע", other: "עמלות אחרות", account: "חשבון עובר ושב בבנק" } as Readonly<Record<string, string>>,
    lineAbout: (line: string) => `מה החשבון גובה: ${line}`,
    /** The inputs of an account line with its share of what no single fee explains (F-91, `jointLines`): the line alone, the fees, the lines alone. */
    joint: { line: "העמלה בשורה לבדה", fees: "מה שהחשבון גובה", lines: "כל עמלות החשבון, כל אחת לבדה" },
    /** Where a part of a cost bar's price comes from, said in the box that opens on pointing at it or tapping it. */
    sourceFund: "מהעלויות של הקרן עצמה",
    /** F-91's fund part: the management, variable and trustee fees, A-07, the spread and the tax inside the fund (A-11). */
    fundLine: "עלות הקרן",
    fundAbout: "העלויות של הקרן עצמה, כולל מס דיבידנד בתוך הקרן",
    /**
     * The fund's yearly costs as the site prices them, among the inputs of every figure that runs the fund (a fund 2.93 points
     * behind its index can rank ahead of one 2.91 behind: the forward costs differ, and the sheet lists them).
     */
    fundInputs: {
      fixed: "הקרן: דמי ניהול קבועים",
      variable: "הקרן: דמי ניהול משתנים",
      trustee: "הקרן: שכר נאמן",
      payout: "הקרן: תשואת חלוקה",
      /** A-11 by F-107 or F-133: the tax on what the fund receives from its index, and the rates, yield and share it multiplies. */
      insideTax: "הקרן: מס על הדיבידנדים בתוך הקרן, בשנה",
      insideTaxAbout: "המס שמנוכה מהדיבידנדים של המניות במדד בתוך הקרן, באחוזים מהקרן בשנה",
      /**
       * The same at the net index's deduction (F-133 (a)), naming the index provider whose own rule sets it (D30: an institution's rule is
       * shown only in a sentence that names it); null where the rule is general.
       */
      insideTaxNetAbout: (provider: string | null) => `המס שמנוכה מהדיבידנדים של המניות במדד בתוך הקרן, כמו שגרסת הנטו של המדד מנכה${provider !== null && provider !== "" ? ` לפי הכללים של ${provider}` : ""}, באחוזים מהקרן בשנה`,
      /** A rule's rate, by the rule card's own name for it. */
      rate: (name: string) => `שיעור: ${name}`,
      usYield: "תשואת הדיבידנד של המניות האמריקניות במדד",
      usWeight: "משקל המניות האמריקניות במדד",
      indexYield: "תשואת הדיבידנד של המדד",
      /**
       * F-133: what the net index deducts on the parts the site holds, which F-133 (b) adds to the fund's shortfall: on its US shares (`us`),
       * else on its shares.
       */
      netDeduction: "המדד: מה שגרסת הנטו מנכה מהדיבידנדים, בשנה",
      netDeductionAbout: (provider: string | null, us: boolean) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים של המניות ${us ? "האמריקניות " : ""}בו${provider !== null && provider !== "" ? ` לפי הכללים של ${provider}` : ""}, באחוזים מהמדד בשנה`,
      /** F-92 (b): a year whose report prints no fees charged is measured against the fees listed today: a foreign fund's one figure is its TER. */
      listedFixed: "דמי ניהול קבועים שהקרן גובה היום",
      listedTer: "דמי הניהול השנתיים (TER) שהקרן גובה היום",
      listedVariable: "דמי ניהול משתנים שהקרן גובה היום",
      listedTrustee: "שכר נאמן שהקרן גובה היום",
      /** `israeli`: an Israeli fund, whose fees are its management fees and its trustee's; else a foreign fund's TER (`beyondFees`). */
      beyond: (years: readonly number[], israeli: boolean) => (years.length === 1 ? `הקרן: פיגור מעבר ${beyondFees(israeli)} ב־${String(years[0])}` : `הקרן: פיגור מעבר ${beyondFees(israeli)}, בשנה`),
      beyondAbout: (years: readonly number[], israeli: boolean, fees: YearFees) =>
        years.length === 1
          ? `הפיגור של הקרן אחרי המדד ב־${String(years[0])}, מעבר ${beyondFees(israeli)} ${feesOfYears(fees, false)}. הקדמה על המדד נספרת כאפס`
          : `ממוצע הפיגור של הקרן אחרי המדד, מעבר ${beyondFees(israeli)} ${feesOfYears(fees, true)}. שנים שבהן הקרן הקדימה את המדד נכנסות לממוצע, וממוצע של הקדמה נספר כאפס`,
      /**
       * F-133 (b): the shortfall against a net index, raised by what that index deducts, the fund's whole cost beyond its fees with its tax
       * among it, naming the index provider whose own rule sets the deduction (D30); null where the rule is general. `said` false where
       * nothing states which version the gap is against, which the calculation reads at the net one (F-92 (d)): the lag is then behind the
       * index, read as the net version.
       */
      beyondNetAbout: (years: readonly number[], provider: string | null, israeli: boolean, fees: YearFees, said = true) => {
        const by = provider !== null && provider !== "" ? ` לפי הכללים של ${provider}` : "";
        const index = said ? "גרסת הנטו של המדד" : "המדד";
        const read = said ? "" : ", שהחישוב קורא מול גרסת הנטו שלו";
        return years.length === 1
          ? `הפיגור של הקרן אחרי ${index} ב־${String(years[0])}${read}, מעבר ${beyondFees(israeli)} ${feesOfYears(fees, false)}, ועוד מה שגרסת הנטו מנכה מהדיבידנדים${by}. זה כל מה שהקרן עולה מעבר ${beyondFees(israeli)}, כולל המס על הדיבידנדים בתוכה. תוצאה מתחת לאפס נספרת כאפס`
          : `ממוצע הפיגור של הקרן אחרי ${index}${read}, מעבר ${beyondFees(israeli)} ${feesOfYears(fees, true)}, ועוד מה שגרסת הנטו מנכה מהדיבידנדים${by}. זה כל מה שהקרן עולה מעבר ${beyondFees(israeli)}, כולל המס על הדיבידנדים בתוכה. תוצאה מתחת לאפס נספרת כאפס`;
      },
      /** F-92 (a): the gap the person entered for a typed fund, and A-07 worked out from it (F-92 (b), F-133 (b)). */
      enteredGap: "הפרש העקיבה שהזנתם, בשנה",
      /** A fund on an index the person added: its gap worked out from the years they entered (custom-entries.ts `measureYears`). */
      yearsGap: "הפער מהמדד לפי השנים שהזנתם, בשנה",
      beyondYearsAbout: (israeli: boolean) => `הפיגור של הקרן אחרי גרסת הברוטו של המדד לפי השנים שהזנתם, מעבר ${beyondFees(israeli)} שהקרן גובה היום. המס על הדיבידנדים בתוך הקרן כבר בפיגור הזה. הקדמה על המדד נספרת כאפס`,
      beyondEnteredAbout: (israeli: boolean) => `הפיגור של הקרן אחרי המדד לפי הפרש העקיבה שהזנתם, מעבר ${beyondFees(israeli)} שהקרן גובה היום. הקדמה על המדד נספרת כאפס`,
      beyondNetEnteredAbout: (provider: string | null, israeli: boolean, said = true) => `הפיגור של הקרן אחרי ${said ? "גרסת הנטו של המדד" : "המדד"} לפי הפרש העקיבה שהזנתם${said ? "" : ", שהחישוב קורא מול גרסת הנטו שלו"}, מעבר ${beyondFees(israeli)} שהקרן גובה היום, ועוד מה שגרסת הנטו מנכה מהדיבידנדים${provider !== null && provider !== "" ? ` לפי הכללים של ${provider}` : ""}. זה כל מה שהקרן עולה מעבר ${beyondFees(israeli)}, כולל המס על הדיבידנדים בתוכה. תוצאה מתחת לאפס נספרת כאפס`,
      chargedFixed: (year: number) => `דמי ניהול קבועים שנגבו ב־${year}`,
      chargedVariable: (year: number) => `דמי ניהול משתנים שנגבו ב־${year}`,
      chargedTrustee: (year: number) => `שכר נאמן שנגבה ב־${year}`,
    },
    /** The state's part, by the exact tax (docs/copy.md 1): the capital gains tax at the sale (TXS-01, TXF-02) */
    taxLine: "מס רווחי הון",
    /** ... and, where a bar's fund pays out, the tax on what it pays (TXS-10, TXF-10) */
    taxLinePayouts: "מס רווחי הון ומס על דיבידנד",
    taxAbout: "מס רווחי הון במכירה, כולל מס נוסף אם חל, והסכום בהתחשב באינפלציה",
    taxAboutPayouts: "מס רווחי הון במכירה ומס על הדיבידנד בכל חלוקה, כולל מס נוסף אם חל, ומה שהמס ששולם בדרך היה מרוויח עד הסוף, והסכום בהתחשב באינפלציה",
    /** The part of the account's cost no single fee line explains (F-91), named by what it adds and where it comes from. */
    remainder: "תוספת משילוב עמלות החשבון",
    remainderAbout: "החלק הזה לא שייך לעמלה אחת: גם בלי אחת מעמלות החשבון הוא עדיין היה נגבה. שאר עמלות החשבון היו גובות אותו מהכסף שאותה עמלה כבר לא הייתה לוקחת, ומהצמיחה של הכסף הזה.",
    /** F-109, F-91 (D94): where the house buys the fund in whole units, what the cash waiting for a unit did against the fund. Not a fee: its
     *  own line beside the account's fees, a minus where the fund rose while the cash waited and a plus where it fell; `why` behind its "?" by its sign */
    waiting: "כסף שחיכה ליחידה שלמה",
    waitingAbout: "ההפרש בין הכסף שחיכה ליחידה שלמה לבין מה שהיה נעשה ממנו בקרן, עד המכירה, בהתחשב באינפלציה",
    waitingWhy: { rose: "קונים כאן רק יחידות שלמות, והכסף שחיכה לא עלה עם הקרן.", fell: "קונים כאן רק יחידות שלמות, והכסף שחיכה לא ירד עם הקרן." },
    /** F-109: a fund bought in whole units whose unit price the site did not collect is priced by amount, and its row says so */
    unitPriceMissing: "מחיר יחידה של הקרן לא נאסף, אז החישוב קונה בכל סכום, גם חלק מיחידה.",
    /** Under the fund's part: the calculation takes no bid-ask spread (A-08) where the fund's is not collected, for every fund or this one. */
    spreadNotThis: "בלי מרווח בין מחיר הקנייה למחיר המכירה: הוא לא נאסף לקרן הזו.",
    /** The head of the account list's figure on an index with no fund: what the account charges over the plan for the cheapest kind of fund at it. */
    colCharges: (years: number) => `מה החשבון גובה ${inYears(years)}`,
    colLeft: "נשאר",
    colNumber: "מספר נייר",
    colFees: "דמי ניהול",
    colYield: "תשואת חלוקה",
    /** Beside a fund's name in the list, before any pick, where the page's own pair is one of the pairs the tiles call tied (P-01, F-80):
     *  each tied fund. How many are tied is the receipt's head ("אחד משני הזוגות הזולים ביותר"). */
    tiedWord: "שקולה",
    cheapestTag: "★ הזול",
    standingTag: "מחיר להוראת קבע",
    /**
     * a house that sells this kind of fund only by phone, in its own words (an availability entry's `phone_only`): a tag beside
     * the house, or among the account's labels in the receipt, which opens the source. The price and the order do not change.
     */
    phoneTag: "בטלפון בלבד",
    phoneAbout: (house: string) => `איך קונים את הקרן ${inName(house)}`,
    phoneLead: (quote: string) => `לפי החברה, את הקרן הזאת קונים אצלה רק בטלפון, דרך חדר המסחר: ״${quote}״.`,
    /** D41, D56: a standing-order price a bank's price list prints and the figure leaves out, as a house's terms say it (`asideParts`), then the record's reason. */
    asideLine: "מחיר אחר לקנייה בהוראת קבע: {rate}, מינימום {min}.",
    asideLineNoMin: "מחיר אחר לקנייה בהוראת קבע: {rate}.",
    /** In the sheet the note's words open, the minimum as its own sentence when its source is another place than the rate's. */
    asideMin: "מינימום {min}.",
    /** An account's row where it prices no fund on the index, by why, in `whyNoFundAt`'s order: its record leaves it in doubt, its price
     *  list is not collected, its documents say no kind of fund on the index is sold there, or the engine gave no price. The words
     *  themselves open why: the rule the record names, or each kind's reason with its document (D104, D105). */
    noFund: { doubt: "לא ברור אם אפשר שם", missing: "התעריפון עוד לא נאסף", notSold: "לא אפשרי שם", other: "אין מחיר" },
    /** The line over the funds the picked account gives no price, by why, naming the account; the words open why, as an account's row
     *  does (D105). Same order as `whyNoPrice`: a doubt in the record, a price list not collected, a kind the house does not sell. */
    noPriceAt: {
      doubt: (house: string) => `לא ברור אם נקנית ${inName(house)} ובאיזה מחיר`,
      missing: (house: string) => `התעריפון של ${house} עוד לא נאסף`,
      notSold: (house: string) => `לא נקנית ${inName(house)}`,
      other: (house: string) => `אין מחיר ${inName(house)}`,
    },
    /** A house whose own documents say this kind of fund cannot be bought there (said only in a link's title before). */
    notPossibleAny: "לפי המסמכים של החברה, אי אפשר לקנות שם קרן על המדד הזה.",
    notPossibleWhy: (kind: string) => `לפי המסמכים של החברה, אי אפשר לקנות שם ${kind}.`,
    /** On an account row with no price for the fund: picking it picks another fund too, said before the tap, with no figure: a
     *  row with no data shows no value ("אין נתון" beside "ונשארים 84,172 ₪"). */
    elsewhere: "בחירה בחשבון הזה מעבירה גם לקרן",
    /** On the row tapped, after the tap changed the other half too, with the way back: it puts back both the account and the fund,
     * not the fund alone. */
    movedHouse: (house: string) => `החשבון עבר ${toName(house)}`,
    moveBackTo: (house: string) => `חזרה ${toName(house)} ולקרן הקודמת`,
    movedFund: "גם הקרן הוחלפה.",
    fundsNotPriced: (n: number, house: string) => (n === 1 ? `קרן אחת לא מחושבת ב${house}:` : `${n} קרנות לא מחושבות ב${house}:`),
    switched: (what: string) => `${what} לא מחושב עם הבחירה הקודמת, אז נבחר גם החלק השני שנשאר בו הכי הרבה.`,
    listLabelAccounts: "חשבונות ניירות ערך",
    listLabelFunds: "קרנות על המדד",
    moreFunds: (n: number) => (n === 1 ? "עוד קרן אחת" : `עוד ${n} קרנות`),
  },

  typeTags: { "il-etf": "קרן סל", "il-tracking": "קרן מחקה", "tase-foreign": "קרן חוץ בת״א", abroad: "בחו״ל" } as Readonly<Record<string, string>>,

  folds: { worth: "מה כל בחירה שווה, בפירוט" },

  funds: {
    heading: (house: string) => `הקרנות על המדד, בחשבון ${/^[A-Za-z]/.test(house) ? "ב־" : "ב"}${house}`,
    pick: "הקרנות על המדד",
    house: "חשבון ניירות ערך",
    rank: "מקום",
    name: "קרן",
    fees: "דמי הניהול שלה",
    fixed: "דמי ניהול קבועים",
    variable: "דמי ניהול משתנים",
    trustee: "שכר נאמן",
    labels: "תוויות",
    value: (broker: string) => `נשאר ב${broker}`,
    yours: (broker: string) => `ב${broker}`,
    /**
     * The note under the list: only the sentences for the states the list shows, the kind of index once, and that a lead over
     * the index is not counted as a gain. `unstated`: how many funds' years are against an index whose version no official document
     * states, read at the net version (F-92 (d)), which `kind` counts as net; `kind` null: no fund on the list has a compared gap, and the
     * column is left out.
     */
    gapNote: ({ kind, unstated, noYear, notCollected, typed = 0, typedUnstated = 0, entered = 0 }: { readonly kind: "net" | "gross" | "mixed" | null; readonly unstated: number; readonly noYear: number; readonly notCollected: number; readonly typed?: number; readonly typedUnstated?: number; readonly entered?: number }) =>
      [
        kind
          ? "בכמה הקרן, אחרי כל העלויות שלה, הקדימה (+) או פיגרה (−) אחרי המדד שלה: בשנה המלאה שבדוח של הקרן, או בממוצע לשנה כשבדוח יש כמה שנים מלאות."
          : null,
        kind === "net"
          ? unstated + typedUnstated > 0
            ? "מדד נטו סופר את הדיבידנדים אחרי המס על דיבידנדים שמנוכה מהם במדינה של החברה."
            : "המדד כאן הוא מדד נטו, שסופר את הדיבידנדים אחרי המס על דיבידנדים שמנוכה מהם במדינה של החברה."
          : kind === "gross"
            ? "המדד כאן הוא מדד ברוטו, שסופר את הדיבידנדים לפני המס על דיבידנדים."
            : kind === "mixed"
              ? "חלק מהקרנות נמדדות מול מדד נטו וחלק מול מדד ברוטו."
              : null,
        unstated > 0
          ? `״גרסה לא ידועה״: ${unstated === 1 ? "המסמכים של הקרן לא אומרים מול איזו גרסה של המדד היא נמדדת" : "המסמכים של הקרנות האלה לא אומרים מול איזו גרסה של המדד הן נמדדות"}, נטו או ברוטו, והחישוב קורא את הפער מול גרסת הנטו, שמשאירה לכם פחות.`
          : null,
        // "אין שנה מלאה" stood in the list with no word about it
        noYear > 0 ? "״אין שנה מלאה״: בדוח השנתי של הקרן עוד אין שנה קלנדרית מלאה להשוות למדד." : null,
        notCollected > 0 ? `״${emptyWords.notCollected}״: האתר עוד לא קרא את התשואות של הקרן ושל המדד שלה.` : null,
        typed > 0 ? "״לא נבדק״: לקרן שהזנתם האתר לא קורא דוח שנתי, ולכן הוא לא יודע את הפער שלה מהמדד. אפשר להזין את הפרש העקיבה שלה בעריכת הקרן." : null,
        entered > typedUnstated ? "״הזנתם״: הפער שהזנתם לקרן, מול הגרסה של המדד שבחרתם, נטו או ברוטו." : null,
        typedUnstated > 0 ? "״גרסה לא ידועה״: לא בחרתם מול איזו גרסה של המדד נמדד הפרש העקיבה שהזנתם, והחישוב קורא אותו מול גרסת הנטו, שמשאירה לכם פחות. אפשר לבחור את הגרסה בעריכת הקרן." : null,
      ]
        .filter(Boolean)
        .join(" "),
    notCollected: emptyWords.notCollected,
    noSuchFee: emptyWords.none,
    /** What "אין" and "עוד לא נאסף" say: `lines` states ETF-14 and MF-20 and `foreign` ETF-71, after the prefix ו (D116); a "?" sheet joins them all. */
    feeWordsNote: { before: "״אין״ ליד דמי ניהול משתנים או שכר נאמן: אלה שורות של קרן נאמנות ישראלית,", lines: "שקובעים התקנות והסכם הקרן", mid: ", ", prefix: "ו", foreign: "החוק הישראלי לקרנות לא חל על קרן זרה", after: `. ״${emptyWords.notCollected}״: לקרן יש שורה כזאת, והאתר עוד לא אסף את המספר שלה.` },
    /** After "אין": "אין נאמן" alone could read as a fund with no custodian, which is not what the site knows. */
    noTrusteeWord: "שכר נאמן",
    /** A fee lowered for a stated period (F-121), after its rate: "0.0085% במבצע עד 31.12.2026". */
    promotionWord: (until: string) => `במבצע עד ${until}`,
    promotionName: (fee: string, until: string) => `${fee} במבצע עד ${until}`,
    cannot: "אי אפשר לחשב",
    number: "מספר נייר",
    sameAsBest: "אותו חשבון ניירות ערך",
    emptyHeading: "עוד לא נאספו קרנות על המדד הזה",
    emptyBody: "בלי קרן שנאספה, האתר לא מנחש דמי ניהול. אפשר לבחור קרן במאיה, מערכת ההודעות של הבורסה, לפי דמי הניהול שלה, או לבקש שהאתר יאסוף.",
    maya: "לחיפוש במאיה",
    mayaPage: "בדף הקרן במאיה",
    request: "לבקש שהאתר יאסוף",
    requestText: (index: string) => `אבקש שהאתר יאסוף קרנות על המדד ״${index}״.`,
    copied: "הועתק",
    noOption: "אין קרנות שנאספו שנקנות בחשבון הזה.",
    israelTitle: "קרנות ישראליות",
  },

  /** Hedged or not: the fund list's two groups and rows (F-94). */
  kinds: {
    name: { unhedged: "בלי נטרול מט״ח", hedged: "עם נטרול מט״ח" } as Readonly<Record<"unhedged" | "hedged", string>>,
    nameMany: (ccy: string) => ({ unhedged: "בלי נטרול", hedged: `עם נטרול ה${ccy}` }) as Readonly<Record<"unhedged" | "hedged", string>>,
    hedgedMany: "המטבעות האחרים שבמדד עדיין משפיעים, מול הדולר.",
    between: "בין",
    and: "ל־",
    /** Funds, not rows: a fund in Tel Aviv and abroad is a row each, and each of its rows says so. */
    groupCount: (n: number) => countPhrase(n, { one: "קרן אחת", two: "שתי קרנות", many: "קרנות" }),
    colGap: "מול המדד",
    /**
     * the row's words under the gap, and the gap sheet's head in full (not "בשנה" alone): one year names it
     * ("בשנה · שנה אחת" reads as a yearly figure resting on nothing); more years, the yearly mean and how many
     */
    gapYears: (n: number, year?: number) => (n === 1 && year !== undefined && year !== 0 && !Number.isNaN(year) ? gapUnit(1, year) : `${gapUnit(n)} · ${n === 2 ? "שנתיים" : `${n} שנים`}`),
    gapNone: "אין שנה מלאה",
    gapNotCollected: emptyWords.notCollected,
    /** a fund the person typed: the site reads no report of it, so its gap is not something still to collect (D105) */
    gapTyped: "לא נבדק",
    /** Beside a gap the person entered for a typed fund (F-92 (a)): the index's version they said it is measured against, or that they did not say, read at the net version (F-92 (d)). */
    gapEnteredWord: { net: "הזנתם · מול נטו", gross: "הזנתם · מול ברוטו", unstated: "הזנתם · גרסה לא ידועה" } as Readonly<Record<"net" | "gross" | "unstated", string>>,
    /** F-92 (d): years against an index whose version no official document states, read at the net version, after the years they rest on */
    gapYearsUnstated: (n: number, year?: number) => `${n === 1 && year !== undefined && year !== 0 && !Number.isNaN(year) ? gapUnit(1, year) : `${gapUnit(n)} · ${n === 2 ? "שנתיים" : `${n} שנים`}`} · גרסה לא ידועה`,
    /** the column's head and the gap sheet's title: the kind of index every compared gap on the list is measured against, or, on a sheet, that its version is not stated */
    gapHead: { net: "מול מדד נטו", gross: "מול מדד ברוטו", unstated: "מול המדד, גרסה לא ידועה" } as Readonly<Record<"net" | "gross" | "unstated", string>>,
    /** the input in the gap's sheet that opens the document saying what the index is */
    gapInputKind: "סוג המדד",
    gapKindWord: { net: "נטו", gross: "ברוטו", unstated: "לא כתוב במסמך" } as Readonly<Record<"net" | "gross" | "unstated", string>>,
    /** F-92 (e): the version read from the index returns the fund's own documents print, set beside a fund whose document names its net version. */
    gapKindRead: { net: "נטו, לפי התשואות שהקרן מדווחת", gross: "ברוטו, לפי התשואות שהקרן מדווחת" } as Readonly<Record<"net" | "gross", string>>,
    /** F-92 (e): the input of a version read, the fund on the same index whose own document names its net version, its returns set beside this fund's. */
    gapInputReadFrom: "סוג המדד במסמך של קרן אחרת על אותו מדד",
    gapPage: (n: number) => `עמוד ${n}`,
    currencyIn: { ILS: "בשקלים", NIS: "בשקלים", USD: "בדולרים", EUR: "באירו" } as Readonly<Record<string, string>>,
    currencyInOther: "במטבע של הקרן",
    /**
     * the first lines of the gap's sheet: what the kind of index means, or that the fund's documents do not say it and the cost reads the gap
     * at the net version (F-92 (d)), then where the years come from and in what currency. Why a fund beats a net index is a tax question the
     * page does not answer.
     */
    gapLead: (kind: "net" | "gross" | "unstated", currency: string, israeli: boolean, years = 2) =>
      // the mean's clause only where there is a mean: a one-year sheet ("ב־2025") read "the mean includes years ..."
      `${kind === "net" ? "מדד נטו סופר את הדיבידנדים של החברות אחרי המס על דיבידנדים שמנוכה מהם במדינה של החברה." : kind === "gross" ? "מדד ברוטו סופר את הדיבידנדים של החברות לפני המס על דיבידנדים." : "המסמכים של הקרן לא אומרים אם המדד שלה סופר את הדיבידנדים אחרי המס על דיבידנדים (נטו) או לפניו (ברוטו). בחישוב העלות הפער נקרא מול גרסת הנטו, שמשאירה לכם פחות."} ${israeli ? `התשואות ${currency}, מהדוחות השנתיים של הקרן.` : `התשואות ${currency}, ממסמכים של מנהל הקרן.`} תשואת הקרן היא אחרי כל העלויות שלה${years > 1 ? ", והממוצע כולל גם שנים שבהן הקרן הקדימה את המדד" : ""}. בחישוב העלות בשקלים, פיגור מעבר לדמי הניהול נוסף לעלות, והקדמה על המדד לא נספרת כרווח.`,
    /**
     * The gap's caveat where the report prints only the variable fees the fund paid its manager, not what the manager paid it (Mor's
     * footnote), by which way that can move the cost (F-92 (b), `unprintedPaybackMove`): `lower` where A-07 is floored at 0 over the same
     * years as the variable fee's mean, `either` where the two are over different years.
     */
    gapPositiveOnly: {
      lower: { text: "העלות של הקרן בפועל יכולה להיות נמוכה מזו שכאן. בדוח שלה מופיעים רק דמי הניהול המשתנים שהיא שילמה למנהל, ולא מה שהמנהל שילם לה כשפיגרה אחרי המדד.", line: "העלות של הקרן בפועל יכולה להיות נמוכה מזו שכאן." },
      either: { text: "העלות של הקרן בפועל יכולה להיות שונה מזו שכאן. בדוח שלה מופיעים רק דמי הניהול המשתנים שהיא שילמה למנהל, ולא מה שהמנהל שילם לה כשפיגרה אחרי המדד, והחישוב לוקח את דמי הניהול המשתנים משנים אחרות מאלה של הפער.", line: "העלות של הקרן בפועל יכולה להיות שונה מזו שכאן." },
    },
    gapInputFund: (year: number) => `תשואת הקרן ב־${year}`,
    /** the benchmark by the name the fund's document prints */
    gapInputBenchmark: (name: string, year: number) => `תשואת \u2066${name}\u2069 ב־${year}`,
    /** the priced variable fee's sheet title: what the site prices in place of the listed rate */
    variablePricedAbout: (years: readonly number[]) =>
      years.length === 1 ? `דמי הניהול המשתנים שנגבו ב־${String(years[0])}, שלפיהם האתר מחשב` : `ממוצע דמי הניהול המשתנים שנגבו בשנים ${Math.min(...years)} עד ${Math.max(...years)}, שלפיו האתר מחשב`,
    /** At the head of the funds whose difference from the pair runs over the dollar's range (F-94): what it runs over. */
    crossLine: (lo: string, hi: string) => `ההפרש תלוי בדולר: מירידה של ${lo} בשנה עד עלייה של ${hi}.`,
    /** The dollar's yearly change a run is at (A-03, P-02's bound), among the inputs of what a pair leaves (F-94). */
    dollarChangeInput: "השינוי של הדולר מול השקל בכל שנה",
    /** F-94: the currency a fund in another currency than its index's is bought in, held still while the dollar is at its bound. */
    heldStillInput: (ccy: string) => `השינוי של ה${ccy} מול השקל בכל שנה`,
    heldStillAbout: (ccy: string) => `ה${ccy} לא זז מול השקל`,
    /**
     * F-94: the same, for a fund bought abroad on an exchange not said, read on a line it could be on in another currency than its index's
     * (`candidate`), whose currency the words name none of, since the person named none.
     */
    heldStillNotSaid: { input: "השינוי של המטבע שבו הקרן נקנית מול השקל בכל שנה", about: "המטבע שבו הקרן נקנית לא זז מול השקל" },
    /**
     * F-94, F-65: for the same fund on the stand-in, its index's currency standing in for the one it is bought in, on the reading that holds
     * a currency still: its conversion follows the dollar, and only the currency its gain is measured against holds still (TXF OQ34: a class
     * that may be in another currency, ETF-130).
     */
  },

  /**
   * The stairs, the last section of the page (drawing A of 8dd1f013:research/specs/2026-11-01-indices-general/stairs.html, wording as
   * written there): from one account and one fund, which single change leaves more at the end, and by how much.
   */
  stairs: {
    title: "מה משפר את הבחירה, ובכמה",
    /** The chart's title says what its steps add up to (charts.md: a finding, not the topic). */
    panelTitle: {
      lead: (steps: number) => (steps === 1 ? "צעד אחד משאיר" : `${steps} צעדים משאירים`),
      more: "עוד",
      less: "פחות",
      tail: "בסוף",
      none: "אין בחירה שמשאירה יותר מנקודת ההתחלה",
      about: "מה שהצעדים מוסיפים למה שנשאר בסוף",
    },
    axisNote: "הגובה הוא מה שנשאר בסוף, אחרי דמי הניהול, העמלות והמס, בהתחשב באינפלציה. לחיצה על מדרגה לוקחת אותה, או חוזרת אליה אם כבר נלקחה.",
    reset: "לחזור להתחלה",
    chartLabel: "מדרגות",
    now: "עכשיו",
    /** Over the start before any pick: the page's example, not where the person is. */
    nowExample: "לדוגמה",
    ceiling: "הכי הרבה בכל התעריפונים",
    ceilingLine: "הכי הרבה בכל התעריפונים:",
    /** The result column's words where the steps end below the most any priced pair leaves. */
    resultEnd: "בסוף",
    /** The table's head over the result column. */
    result: (steps: number) => (steps === 0 ? "בסוף" : steps === 1 ? "אחרי הצעד" : `אחרי ${["", "", "שני", "שלושת", "ארבעת", "חמשת"][steps] ?? steps} הצעדים`),
    startPoint: "נקודת ההתחלה",
    lanes: {
      account: { word: "חשבון אחר", title: "חשבון אחר, אותה קרן", head: "החשבון" },
      kind: { word: "סוג קרן אחר", title: "סוג קרן אחר, אותו חשבון", head: "סוג הקרן" },
      fund: { word: "קרן אחרת", title: "קרן אחרת מאותו סוג, אותו חשבון", head: "הקרן" },
    },
    kinds: { "il-tracking": "קרן מחקה ישראלית", "il-etf": "קרן סל ישראלית", "tase-foreign": "קרן חוץ בבורסה בתל אביב", abroad: "קרן שנקנית בחו״ל" } as Readonly<Record<string, string>>,
    why: { u: "לא נמכרת שם", n: "אין מחיר", d: "יש ספק אם נמכרת שם" },
    /** the account lane's grey lines name the fund they are about ("יש ספק אם נמכרת שם: וואן זירו" read as the list's own pick) */
    whyFund: {
      u: (fund: string) => `\u2068${fund}\u2069 לא נמכרת שם`,
      n: (fund: string) => `אין מחיר לקרן \u2068${fund}\u2069`,
      d: (fund: string) => `יש ספק אם \u2068${fund}\u2069 נמכרת שם`,
    },
    noOtherFund: "אין קרן אחרת מהסוג הזה.",
    /** `notSplit`: a step whose cost could not be split by who takes it says so, in place of a figure (no 0 that reads as a cost of nothing). */
    // the account's fees, and apart from them what the cash waiting for a whole unit did (F-91, F-109), as the receipt writes them
    table: { step: "הצעד", fund: "הקרן", account: "החשבון", accountCost: "עמלות החשבון", waiting: "כסף שחיכה ליחידה שלמה", fundCost: "עלות הקרן", tax: "מס", left: "נשאר בסוף", notSplit: "לא חושב" },
    stepStart: "נקודת ההתחלה:",
    here: "עכשיו:",
    hereExample: "נקודת התחלה לדוגמה:",
    startExample: "עוד לא בחרתם קרן וחשבון, ולכן המדרגות מתחילות מקרן ומחשבון מאמצע הרשימות. בחרו ברשימות למעלה, והמדרגות יתחילו ממה שבחרתם.",
    startPicked: "המדרגות מתחילות מהקרן ומהחשבון שבחרתם ברשימות למעלה. בחירה אחרת שם מתחילה אותן מחדש.",
    hereLeft: "נשארים בסוף",
    rowsHint: "כל שורה משנה דבר אחד. לחיצה על שורה מוסיפה אותה למדרגות.",
    rowHead: { left: "נשאר בסוף", versus: "לעומת עכשיו", versusExample: "לעומת הדוגמה", less: "פחות", more: "יותר", money: "כסף" },
    more: "עוד",
    fewer: "פחות",
    same: "אותו סכום",
    statusTop: "אחרי המדרגות האלה אין בחירה אחרת שמשאירה יותר, בכל החשבונות שיש להם מחיר.",
    statusNone: "מכאן אין שינוי אחד שמשפר. עד הכי הרבה חסרים עוד",
    statusTogether: ", וכדי להגיע אליו צריך לשנות כמה דברים יחד.",
    jump: "לעבור אל",
    legendNext: "הצעד הכי גדול שנשאר, עוד לא נלקח",
    about: { left: "מה שנשאר בסוף", versus: "ההפרש מההחזקה שבה עומדים", cost: "ההפרש בעלות", ceilingGap: "מה שחסר עד הכי הרבה" },
  },

  /** The section at the bottom of the page (F-95, F-93). */
  dollar: {
    title: "עם נטרול מט״ח או בלי: מה קרה בפועל",
    lead: "שתי הקרנות עוקבות אחרי אותו מדד. קרן בלי נטרול מט״ח זזה גם עם המדד וגם עם שער הדולר מול השקל. קרן עם נטרול מט״ח זזה כמעט רק עם המדד, אבל בכל שנה שיש עליה דוח היא השיגה פחות ממנו.",
    to: "עד",
    cancelsLabel: "מה הנטרול מבטל: שער הדולר",
    cancelsNote: (from: number, to: number) => `כך זז הדולר מול השקל בשנה אחת, ${from} עד ${to}.`,
    /** Templates: {lo} and {hi} are figures (each opens its sheet). */
    cancelsStretch: (h: number) => (h === 1 ? "בשנה אחת: {lo} עד {hi}." : `בממוצע של ${yearsSpan(h)} רצופות: {lo} עד {hi} בשנה.`),
    stretchAbout: (h: number) => (h === 1 ? "השינוי של הדולר מול השקל בשנה אחת" : `השינוי הממוצע לשנה של הדולר מול השקל, על פני ${yearsSpan(h)} רצופות`),
    cancelsNoStretch: (h: number) => (h === 1 ? "עוד אין נתונים לשנה אחת." : `עוד אין נתונים ל${h === 2 ? "" : "־"}${yearsSpan(h)} רצופות.`),
    costsLabel: "מה הנטרול עולה: פער מהמדד",
    pointsAYear: "נקודות בשנה",
    /** A template: {fee} is the fund's listed fees together, a figure. */
    costsOne: (name: string, from: number, to: number) => `בכמה \u2068${name}\u2069 השיגה פחות מהמדד שלה, ${from === to ? `ב־${to}` : `${from} עד ${to}`}, כולל דמי ניהול של {fee}.`,
    feesAbout: "דמי הניהול ושכר הנאמן של הקרן, יחד",
    shortfallAbout: "בכמה נקודות אחוז בשנה הקרן עם הנטרול השיגה פחות מהמדד שלה",
    unhedgedGapAbout: "בכמה נקודות אחוז בשנה קרן בלי נטרול השיגה יותר מהמדד שלה (מינוס: פחות)",
    costsMany: (n: number, from: number, to: number) => `בכמה פחות מהמדד שלהן השיגו ${n === 2 ? "שתי" : n} הקרנות עם הנטרול, ${from === to ? `ב־${to}` : `${from} עד ${to}`}, כולל דמי הניהול.`,
    costsUnhedged: "קרנות בלי נטרול נשארו קרובות למדד שלהן: {lo} עד {hi} נקודות.",
    notCancelsLabel: "מה הנטרול לא מבטל: ירידה של השוק",
    inYear: (y: number) => `ב־${y}`,
    /** Templates: {index}, {dollar}, {a} and {b} are figures; {hedged} is one of the four phrases below, themselves templates of figures. */
    fell: (y: number) => `ב־${y} המדד ירד {index} בדולרים, אבל הדולר עלה {dollar}. זה ריכך את הירידה: קרנות בלי נטרול ירדו רק {a} עד {b}, {hedged}.`,
    roseOpposite: (y: number) => `ב־${y} קרה ההפך: המדד עלה {index} בדולרים, אבל הדולר ירד {dollar}. זה לקח את רוב העלייה: קרנות בלי נטרול עלו רק {a} עד {b}, {hedged}.`,
    roseAlone: (y: number) => `ב־${y} המדד עלה {index} בדולרים, אבל הדולר ירד {dollar}. זה לקח את רוב העלייה: קרנות בלי נטרול עלו רק {a} עד {b}, {hedged}.`,
    oneFell: "והקרן עם הנטרול ירדה {x}",
    oneRose: "והקרן עם הנטרול עלתה {x}",
    manyFell: "והקרנות עם הנטרול ירדו {a} עד {b}",
    manyRose: "והקרנות עם הנטרול עלו {a} עד {b}",
    noFall: "בדוחות שנאספו על המדד הזה עוד אין שנה שבה המדד ירד.",
    noFallShort: "עוד אין שנת ירידה בדוחות",
    /** The charts' titles say what the bars show (charts.md: a finding, not the topic). */
    yearsTitle: (falls: number, n: number) => (falls === 0 ? `ב־${n} השנים האחרונות הדולר לא ירד מול השקל באף שנה` : `ב־${falls} מתוך ${n} שנים הדולר ירד מול השקל`),
    yearsLabel: "השינוי של הדולר מול השקל בכל שנה",
    yearsNote: "באחוזים. העמודות הבהירות: השנים שיש עליהן דוחות של הקרנות.",
    /** How many of the years the hedged fund (or the hedged funds' middle) did better than the unhedged funds' middle, as the bars show. */
    fundsTitle: (better: number, n: number, many: boolean, year: number) => {
      const who = many ? "הקרנות עם הנטרול" : "הקרן עם הנטרול";
      const more = many ? "השיגו יותר" : "השיגה יותר";
      const less = many ? "השיגו פחות" : "השיגה פחות";
      if (n === 1) return `ב־${year} ${who} ${better ? more : less} מקרנות בלי נטרול`;
      if (better === 0) return `בכל אחת מ־${n} השנים ${who} ${less} מקרנות בלי נטרול`;
      if (better === n) return `בכל אחת מ־${n} השנים ${who} ${more} מקרנות בלי נטרול`;
      return `${who} ${more} מקרנות בלי נטרול ${better === 1 ? "בשנה אחת" : `ב־${better}`} מתוך ${n} השנים`;
    },
    fundsLabel: "התשואה של שני סוגי הקרנות בכל שנה",
    fundsNote: "באחוזים, אחרי כל ההוצאות של הקרן, לפני מס.",
    legendUnhedged: "בלי נטרול מט״ח: אמצע הטווח של כל הקרנות עם דוח לאותה שנה",
    legendHedgedOne: (name: string) => `עם נטרול מט״ח: ${name}, היחידה עם דוח על המדד הזה`,
    legendHedgedMany: (n: number) => `עם נטרול מט״ח: אמצע הטווח של ${n} הקרנות עם דוח על המדד הזה`,
    colYear: "שנה",
    colDollar: "הדולר מול השקל",
    colIndex: "המדד בדולרים",
    colUnhedged: "קרנות בלי נטרול",
    colHedged: "קרן עם נטרול",
    colGap: "עם נטרול מול בלי נטרול, בנקודות אחוז",
    together: (n: number) => `${n} השנים יחד`,
    togetherFunds: (count: number, n: number) => `${count} הקרנות שיש להן ${n} שנים`,
    inputFund: (name: string, year: number) => `${name}, ${year}`,
    /** The index's return in a year as one fund's report prints it, beside that fund's own return: a gap is the one less the other (F-95). */
    inputFundIndex: (name: string, year: number) => `המדד בדוח של ${name}, ${year}`,
    /** A year's change of the dollar against the shekel (F-93), among the inputs of the years together (F-95). */
    inputDollar: (year: number) => `הדולר מול השקל, ${year}`,
    /** Shekels per dollar at a month end (F-84), an input of a change of the dollar (F-93); `month` is said as "דצמבר 2024". */
    inputRate: (month: string) => `שקלים לדולר בסוף ${month}`,
    /** A year's return of the index in dollars, among the inputs of the years together (F-95). */
    inputIndex: (year: number) => `המדד בדולרים, ${year}`,
    planLead: "בתוכנית שלכם:",
    /** "בסוף השנה", "בסוף השנתיים", "בסוף 10 השנים": never "1 השנים". */
    planPoint: (h: number) => `הפרש של נקודת אחוז אחת בכל שנה, בין שהוא בא מהדולר ובין שהוא בא מהפער, שווה בסוף ${countPhrase(h, { one: "השנה", two: "השנתיים", many: "{n} השנים" })}`,
    planReal: ", בהתחשב באינפלציה ואחרי מס.",
    planSteady: "אם שער הדולר לא ישתנה והפער יישאר כמו בדוחות",
    pairName: (fund: string, house: string) => `${fund} ב${house}`,
    kindNoHedge: "(בלי נטרול)",
    kindHedge: "(עם נטרול)",
    leaves: "תשאיר",
    /** "יותר מהראל…", "יותר מ־MTF…": the prefix joined to a Hebrew name, with a maqaf before a Latin one (copy.md 10.4). */
    moreThan: (name: string) => `יותר ${fromPrefix(name)}`,
    pointAbout: "מה שווה נקודת אחוז בשנה",
    /** F-95: the dollar a point up or down a year, the A-03 the unhedged pair is run at beside its figure at 0. */
    pointStepAbout: (up: boolean) => (up ? "הדולר עולה בנקודת אחוז בכל שנה" : "הדולר יורד בנקודת אחוז בכל שנה"),
    moreAbout: "כמה יותר נשאר אם הדולר לא זז",
    small: (years: number, funds: number) => `זה בסיס קטן: ${years === 1 ? "שנה אחת" : `${years} שנים`}, ${funds === 1 ? "וקרן אחת" : `ו־${funds} קרנות`} עם נטרול על המדד הזה. זה מה שקרה, לא מה שיקרה.`,
    taxLead: "גם רווח שבא מהדולר ממוסה: כל עוד יש רווח ריאלי,",
    taxTail: "מכל הפרש בין הקרנות הולך למס.",
    taxAbout: "החלק מהפרש בין הקרנות שהולך למס",
    /** The four figures the tax's share is worked out from: the unhedged pair with the dollar a point down and a point up (F-95). */
    taxInputs: { leftDown: "נשאר בסוף, אם הדולר יורד נקודה בשנה", leftUp: "נשאר בסוף, אם הדולר עולה נקודה בשנה", taxDown: "המס, אם הדולר יורד נקודה בשנה", taxUp: "המס, אם הדולר עולה נקודה בשנה" },
    noSource: "כמה הקרן עם הנטרול תשיג פחות מהמדד או יותר ממנו בעתיד: לאתר אין מקור.",
    sources: "מקורות: הדוחות השנתיים של הקרנות, ושערי המטבע של",
    /** The panel's headline, then the rest of the bottom line under it. */
    bottomHead: "הנטרול לא מגן מירידה של השוק",
    /** `stated` is the words that state ETF-75, which open it (D116). */
    bottomLine: { before: "הוא מחליף את התנודה של הדולר בפער מהמדד, שחזר בכל שנה בדוחות. התנודה של הדולר יכולה לעזור או להזיק בכל שנה. לפי הנוסחה של רשות ניירות ערך,", stated: "הפער תלוי בפער הריביות בין השקל לדולר", after: ". הוא תלוי גם באופן שבו המדד והדולר זזים יחד. לכן גודלו משתנה משנה לשנה, והדוחות לא אומרים אותו מראש. אם הדולר ייחלש לאורך השנים בקצב גדול מהפער, הקרן עם הנטרול תשאיר יותר. אחרת, הקרן בלי נטרול תשאיר יותר." },
  },

  reasons: {
    fundType: "הקרן הזו עוד לא מחושבת באתר (סוג או מס שאין להם חישוב).",
    needYield: "הקרן מחלקת, וצריך את תשואת החלוקה שלה כדי לחשב.",
    needRate: (ccy: string) => `אין שער ל${ccy} בשערי הייחוס.`,
    noBroker: "אין חשבון ניירות ערך שאפשר לחשב לו את הקרן הזו.",
    noHedgeRecord: "אי אפשר לחשב: בדוח השנתי של הקרן עוד אין שנה מלאה, ובקרנות המנוטרלות שבנתוני האתר רוב העלות היא הפער מהמדד, מעבר לדמי הניהול.",
    hedgedOnAdded: "אי אפשר להשוות: הקרן מנוטרלת, ולכן השנים שלה זזות גם עם שער המטבע, והמדד שהוספתם לא מנוטרל. קרן מנוטרלת על מדד שהוספתם לא מושווית כאן.",
    noHedgeEntered: "אי אפשר לחשב: בקרנות המנוטרלות שבנתוני האתר רוב העלות היא הפער מהמדד, מעבר לדמי הניהול. אפשר להזין את הפער בעריכת הקרן.",
    /** A fund the person typed with a fee left empty (D56). */
    /** A fund the person typed, bought on an exchange, with no unit price: it is bought in whole units (F-109). */
    unitPriceUnknown: "אי אפשר לחשב עד שיוזן מחיר היחידה: בבורסה קונים רק יחידות שלמות, והכסף שלא מספיק ליחידה מחכה. אפשר להזין את המחיר בעריכת הקרן.",
    domicileUnknown: "אי אפשר לחשב: הקרן מחלקת, והמס שמנוכה בחו״ל מכל חלוקה תלוי במדינה שבה היא רשומה. האתר יודע אותו לאירלנד ולארצות הברית בלבד.",
    /** A fund the person buys in Tel Aviv, its country not said: an Israeli ETF and a foreign fund are worked out apart (F-04). */
    /** A house that sells this kind of fund only under distribution agreements (BRK-38), and a fund with no number a report can name. */
    soldFundByFund: "אין מחיר בלי קרן מסוימת: הבית מוכר קרן כזו רק אם מנהל הקרן חתם איתו על הסכם הפצה.",
    /** The same house, and a fund no report of an agreement names: open, never "not sold" (the record's own words show where it has them). */
    noAgreementFound: "לא ידוע אם אפשר לקנות את הקרן הזו שם: לא נמצא הסכם הפצה עליה.",
    /** A fund whose tax rests on an open rule (F-04, G-35), said plainly, by the open question that stops it where one does, else by the
     *  rule; nothing is ranked. */
    ruleOpen: {
      // the kind of Tel Aviv foreign fund with no fund record: no currency for the exchange-rate reading of TXF OQ10
      "TXF-04": "אי אפשר לחשב את מס רווחי הון בלי קרן מסוימת: לא ידוע אם המס על רווח בקרן חוץ שנסחרת בתל אביב מחושב לפי שער המטבע של הקרן או לפי מדד המחירים לצרכן, וכדי לחשב לפי שתי הדרכים האתר צריך לדעת את המטבע של הקרן.",
      // F-119 at a falling CPI (TXG OQ17), its readings giving the run different results (method §13)
      "TXG-09": "אי אפשר לחשב את המס במכירה אחרי 2027 כשהאינפלציה שלילית: החוק מעדכן את מדרגות המס ואת הסף של המס הנוסף לפי עליית המדד, ולא אומר מה קורה כשהמדד יורד. כאן כל אחת מהאפשרויות נותנת מס אחר, ולכן אין כאן חישוב ודירוג.",
    } as Readonly<Record<string, string>>,
    ruleOpenOther: "אי אפשר לחשב: המס על הקרן תלוי בכלל שעוד לא ידוע, ולכן הקרן לא מדורגת.",
  },


  /** The word for an option inside a sentence ("ב…"). */
  optionIn: { "il-tracking": "קרן מחקה ישראלית", "il-etf": "קרן סל ישראלית", "tase-foreign": "קרן חוץ בבורסה בתל אביב", abroad: "דרך בחו״ל" } as Readonly<Record<string, string>>,

  /** The currency of an index the person added, which the site does not know, where a label names "שער ה…". */
  indexCurrency: "מטבע של המדד",
  currencies: { USD: "דולר", EUR: "אירו", GBP: "פאונד", JPY: "ין", CHF: "פרנק שוויצרי", CAD: "דולר קנדי", AUD: "דולר אוסטרלי", CNY: "יואן", HKD: "דולר הונג קונג", NIS: "שקל", ILS: "שקל" } as Readonly<Record<string, string>>,

  labelFamilies: { held: "איפה הקרן מוחזקת", trade: "איך היא נסחרת", follow: "איך היא עוקבת אחרי המדד", currency: "מטבע", payout: "חלוקה", tax: "מס", asks: "מה היא דורשת מכם, וסיכון" },
  labelsSheet: { rules: "מקורות", doc: "מסמך הקרן", close: "סגירה", forPlan: "" },
  /** A label made from a fund's own statement (D84, lib/labels.ts `statementLabel`): its words, from the statement, by the term it states. */
  statementLabels: {
    /** F-04: the tax index the fund's annex states under its ruling, the fund's statement and not a rule. */
    "tax-index": (st: TaxIndexStatement) => ({ text: st.index === "fx" ? `רווח מול שער ה${currencyWord(st.currency)}` : "רווח מול מדד המחירים", explain: `${taxIndexStated(st)} ${taxIndexRanked}` }),
  },
  labels: {
    "held-il": { text: "קרן ישראלית", explain: "הקרן רשומה בישראל ומפוקחת כאן." },
    "held-tase-foreign": { text: "קרן חוץ בת״א", explain: "קרן מחוץ לישראל שנסחרת גם בבורסה בתל אביב, בשקלים." },
    "held-abroad": { text: "נקנית בחו״ל", explain: "הקרן נקנית בבורסה בחו״ל, דרך בנק או בית השקעות שמוכרים ניירות ערך זרים. רשות ניירות ערך לא מפקחת עליה." },
    "trade-etf": { text: "קרן סל", explain: "קרן סל נסחרת בבורסה כל יום המסחר, במחיר שמשתנה במהלך היום." },
    "trade-tracking": { text: "קרן מחקה", explain: "קרן מחקה נקנית ונפדית במחיר היחידה אחת ביום, דרך הבנק או בית ההשקעות, לא בבורסה." },
    "follow-physical": { text: "מחזיקה את המניות", explain: "הקרן קונה את המניות שבמדד עצמן." },
    "follow-swap": { text: "עסקת החלף", explain: "הקרן מקבלת את תשואת המדד מבנק בעסקת החלף, ויש בכך סיכון לבנק שמול הקרן." },
    "follow-futures": { text: "חוזים עתידיים", explain: "הקרן יוצרת את החשיפה למדד בחוזים עתידיים הנסחרים בבורסה." },
    "follow-mixed": { text: "כמה דרכים יחד", explain: "הקרן משלבת כמה דרכים לעקוב אחרי המדד, למשל עסקאות החלף וחוזים עתידיים." },
    /**
     * F-92 (e): the version of the index read from the index returns the fund's own documents print, set beside a fund on the same index
     * whose document names the net version, where its own documents name none; `provider` the index provider whose rule on its versions a
     * gross reading rests on (D30), `years` the full years compared.
     */
    "index-version-read": {
      text: "גרסת המדד: לפי התשואות",
      explain: (version: "net" | "gross", years: number, provider: string | null) =>
        `המסמכים של הקרן לא אומרים מול איזו גרסה של המדד היא נמדדת, ולכן האתר הסיק אותה מתשואות המדד שהקרן מדווחת. בכל אחת מ־${years} שנים מלאות הוא השווה אותן לתשואות של קרן אחרת על אותו מדד, שבמסמך שלה כתוב שהיא נמדדת מול גרסת הנטו. ${
          version === "net"
            ? "בכל השנים התשואות שוות, עד עיגול, ולכן החישוב קורא את הפער של הקרן מול גרסת הנטו."
            : `בכל השנים התשואה שהקרן מדווחת גבוהה יותר. לפי ${provider ?? "עורך המדד"}, גרסת הנטו משקיעה מחדש את הדיבידנדים הרגילים במזומן אחרי ניכוי מס וגרסת הברוטו לפני הניכוי, ולכן רק גרסת הברוטו גבוהה מגרסת הנטו. החישוב קורא את הפער של הקרן מול גרסת הברוטו.`
        }`,
    },
    currency: { text: (ccy: string) => `חשיפה ל${ccy}`, explain: (ccy: string) => `ערך הקרן עולה ויורד גם עם שער ה${ccy} מול השקל, כי המדד מחושב בו.` },
    hedged: { text: "מנוטרלת מט״ח", explain: (ccy: string) => `הקרן מנטרלת את החשיפה לשער ה${ccy} מול השקל, חוץ מחשיפה מזערית לצרכים תפעוליים. הנטרול יכול להוסיף לקרן או לקחת ממנה, לפי פער הריביות בין המטבעות ולפי האופן שבו המדד והמטבע זזים יחד. התוצאה נראית בפער של הקרן מהמדד שלה, והחישוב באתר כולל אותו.` },
    /**
     * A class in a foreign currency other than its index's that neutralises the index's currency into its own (F-65, `OtherCurrency`
     * "hedged"): its shekel value moves with its own currency; its tax index is the currency of the two that leaves less (TXF-63, TXF OQ34).
     * That the class is bought in its own currency is the site's assumption for every fund: ETF-109 does not say it, and one ISIN can trade
     * in several currencies (ETF-130). `moves`, by what the class moving with its assets to the extent the hedge succeeds rests on
     * (`HedgeClassRule`): an Irish fund's prospectus must say it (ETF-109, for an Irish UCITS); an Irish fund the person typed may be no UCITS,
     * so the words say what the rule says of a UCITS and that the site assumes it otherwise; for any other fund the words say the site assumes
     * it.
     */
    "hedged-into": {
      text: (ccy: string) => `מנוטרלת: חשיפה ל${ccy}`,
      moves: {
        irish: "בקרן אירית, הכללים מחייבים את התשקיף לומר שככל שהנטרול מצליח, סוג היחידות צפוי לזוז עם הנכסים של הקרן.",
        "irish-if-ucits": "אם הקרן היא קרן סל מסוג UCITS, הכללים באירלנד מחייבים את התשקיף לומר שככל שהנטרול מצליח, סוג היחידות צפוי לזוז עם הנכסים של הקרן. אם היא לא, האתר מניח שכך.",
        assumed: "האתר מניח גם שככל שהנטרול מצליח, סוג היחידות זז עם הנכסים של הקרן.",
      },
      explain: (ccy: string, moves: string) => `הקרן נקנית ב${ccy}. האתר מניח שזה גם המטבע של סוג היחידות שלה, כלומר שהיא מנטרלת את שער המטבע של המדד מול ה${ccy}. ${moves} לכן ערכה בשקלים עולה ויורד עם שער ה${ccy} מול השקל, ולא עם המטבע של המדד. הנטרול יכול להוסיף לקרן או לקחת ממנה, והתוצאה נראית בפער של הקרן מהמדד שלה. אין נוסח רשמי שאומר אם מס רווחי ההון נמדד אז מול שער ה${ccy} או מול שער המטבע של המדד, ולכן המס מחושב בשתי הדרכים, והמספר הוא לפי הדרך שמשאירה לכם פחות.`,
    },
    "hedged-many": { text: (ccy: string) => `מנוטרלת ${ccy}`, explain: (ccy: string) => `הקרן מנטרלת רק את החשיפה לשער ה${ccy} מול השקל, חוץ מחשיפה מזערית לצרכים תפעוליים. המדד מחושב ב${ccy} מתוך מניות בכמה מטבעות, ולכן המטבעות האחרים שבמדד עדיין משנים את ערכה, מול ה${ccy}. הנטרול יכול להוסיף לקרן או לקחת ממנה, לפי פער הריביות בין המטבעות ולפי האופן שבו המדד והמטבע זזים יחד. התוצאה נראית בפער של הקרן מהמדד שלה, והחישוב באתר כולל אותו.` },
    /**
     * On an index the person added, a fund they said is bought in a foreign currency: the site does not know the index's currency, which the
     * fund's value moves with, so the currency it is bought in stands in for it (F-65).
     */
    "currency-bought": { text: (ccy: string) => `חשיפה ל${ccy}: לפי מטבע הקנייה`, explain: (ccy: string) => `הקרן נקנית ב${ccy}. האתר לא יודע באיזה מטבע המדד מחושב, ולכן הוא לוקח במקומו את ה${ccy}: החישוב מזיז את ערך הקרן עם שער ה${ccy} מול השקל, וגם מס רווחי ההון נמדד מול שער ה${ccy}. זו קריאה של האתר.` },
    /**
     * A fund bought in a foreign currency other than its index's that does not neutralise the index's (F-65, `OtherCurrency` "follows-index"):
     * the currency it is bought in, then the index's. Its value moves with the index's currency; its conversion is in its own; its tax index
     * is the currency of the two that leaves less (TXF OQ34). The two assumptions and `ucits` as for "currency-own".
     */
    "currency-follows-index": { text: (ccy: string) => `נקנית ב${ccy}`, explain: (ccy: string, index: string, ucits: boolean) => `הקרן נקנית ב${ccy}, אבל ערכה בשקלים זז עם שער ה${index} מול השקל, כמו כל קרן על המדד הזה שלא מנטרלת את ה${index}. האתר מניח שני דברים: שמחיר היחידה ב${ccy} לא מתרחק הרבה מהשווי שלה, ושהשווי הזה הוא הערך שלה ב${index} לפי שער ה${ccy} מול ה${index}. לכן בשקלים נשאר רק שער ה${index}. בפועל המחיר יכול להיות שונה מעט מהערך הזה.${ucits ? ` אם הקרן היא קרן סל מסוג UCITS, הכללים באירופה מחייבים שסדרה אחת לפחות שלה תיסחר בבורסה או במערכת מסחר רב־צדדית, עם עושה שוק שפועל כדי שמחיר היחידה שם לא יתרחק הרבה מהשווי הנקי שלה. הם לא מחייבים זאת בכל מקום שבו היא נקנית.` : ""} החישוב כולל את ההמרה של השקלים ל${ccy}. אין נוסח רשמי שאומר אם מס רווחי ההון נמדד אז מול שער ה${ccy} או מול שער ה${index}, ולכן המס מחושב בשתי הדרכים, והמספר הוא לפי הדרך שמשאירה לכם פחות.` },
    /**
     * A fund in a foreign currency on an index in shekels (F-65, `OtherCurrency` "own"): its price in that currency follows the unit's
     * shekel value, so in shekels it moves with its index, and the run, which moves it with its own currency, holds only while that currency
     * stands still against the shekel: a known limitation. That the price stays near the unit's value, and that value is the unit's at the
     * current rate, are the site's assumptions for every fund; `ucits`, a fund registered where UCITS ETFs are, adds after them what ETF-129
     * does say: one class at least traded on a regulated market or a multilateral trading facility with a market maker that acts to keep its
     * price there near the NAV, not necessarily where this fund is bought (`listingLabel`).
     */
    "currency-own": {
      text: "מטבע שונה ממטבע המדד",
      explain: (ccy: string, ucits: boolean) => `הקרן נקנית ב${ccy}, והמדד מחושב בשקלים. האתר מניח שני דברים: שהמחיר שלה ב${ccy} לא מתרחק הרבה מהשווי של היחידה, ושהשווי הזה הוא השווי בשקלים לפי שער ה${ccy}. לכן בשקלים היא אמורה לזוז עם המדד, גם כששער ה${ccy} זז.${ucits ? ` אם הקרן היא קרן סל מסוג UCITS, הכללים באירופה מחייבים שסדרה אחת לפחות שלה תיסחר בבורסה או במערכת מסחר רב־צדדית, עם עושה שוק שפועל כדי שמחיר היחידה שם לא יתרחק הרבה מהשווי הנקי שלה. הם לא מחייבים זאת בכל מקום שבו היא נקנית.` : ""} החישוב מזיז את ערך הקרן עם שער ה${ccy} מול השקל, ולכן הוא מדויק רק כשה${ccy} לא זז מול השקל.`,
      /** The person did not say the currency it is bought in (a foreign fund in Tel Aviv): the words name none. */
      notSaid: { text: "מטבע הקרן לא ידוע", explain: "האתר לא יודע באיזה מטבע הקרן, והמדד מחושב בשקלים. האתר מניח שבשקלים היא זזה עם המדד, אבל החישוב מזיז את ערכה עם שער של מטבע חוץ שעומד במקום המטבע שלה, ולכן הוא מדויק רק כשהשער הזה לא זז מול השקל." },
    },
    "currency-foreign": { text: "חשיפה למט״ח", explain: "את המדד הזה הוספתם, והאתר לא יודע באיזה מטבע הוא מחושב. ערך הקרן עולה ויורד גם עם שער המטבע הזה מול השקל. בדיקת השער באתר זהה לכל מטבע, ולכן היא לא תלויה בשאלה איזה מטבע זה." },
    "currency-many": { text: (ccy: string) => `חשיפה ל${ccy} ולמטבעות נוספים`, explain: (ccy: string) => `ערך הקרן עולה ויורד עם שער ה${ccy} מול השקל, ועם המטבעות האחרים שבמדד, כי המדד מחושב ב${ccy} מתוך מניות בכמה מטבעות.` },
    "tax-currency": { text: "מס גם על שינויי המטבע", explain: "ביחידות שקליות של קרן ישראלית שאינה קרן נאמנות להשקעות חוץ, הרווח הריאלי נמדד מול מדד המחירים לצרכן, ולכן גם עליית המטבע שבתוך הרווח ממוסה." },
    "tax-currency-unknown": { text: "מס רווחי הון על המטבע: לא ידוע", explain: "האתר לא יודע אם הקרן הזו היא קרן נאמנות להשקעות חוץ. בקרן כזו הרווח הריאלי נמדד מול שער המטבע העיקרי שלה, אם תקנות מ־2003 שקובעות זאת עדיין בתוקף, וגם זה לא ידוע. בקרן אחרת הוא נמדד מול מדד המחירים לצרכן. המטבע העיקרי נקבע בתשקיף, והאתר לוקח במקומו את המטבע שהמדד מחושב בו. האתר מחשב את שתי הדרכים, וכשהן נותנות מס רווחי הון שונה, מציג את זו שמשאירה פחות כסף." },
    "tax-fund-dividend-claim-open": { text: "מס דיבידנד בקרן: 0 אם יאושר", explain: "החישוב לוקח 0: הקרן לא משלמת מס על הדיבידנדים מהחברות שבמדד אם המדינה שלהן מקבלת את בקשת הקרן לשיעור מופחת, והחישוב מניח שהיא מקבלת. אם המדינה לא מקבלת את הבקשה, הקרן משלמת את השיעור הרגיל של המדינה, והעלות שלה גבוהה ממה שמוצג כאן. המס הזה הוא עלות של הקרן ולא מזוכה בישראל: זו קריאה של האתר." },
    "tax-fund-dividend": { text: "מס דיבידנד בתוך הקרן", explain: "הקרן משלמת מס על הדיבידנדים מהחברות שבמדד, בשיעור שתלוי במדינה שבה היא רשומה ובמדינה של כל חברה. החישוב כולל אותו. המס הזה הוא עלות של הקרן ולא מזוכה בישראל: פקודת מס הכנסה מזכה רק מס זר ששילם תושב ישראל, ואת המס הזה שילמה הקרן. זו קריאה של האתר, גם בקרן שרשומה בבורסה בתל אביב וגם בקרן שנקנית בחו״ל." },
    /**
     * A collected swap fund with no years whose own document names the net index (F-133 (a)), the document linked under the card's rules.
     * Its words, and those of the net labels below, are by what of the index the case's parts are (labels.ts `LabelScope`): a part of it
     * (MSCI World, ACWI), whose net index's deduction outside that part is not counted, or the whole (the S&P 500, of US companies alone, or
     * an index the person added); and what the net version deducts (`netDeducts`): S&P's and MSCI's each on regular cash dividends
     * (ETF-126, ETF-49). Each names the index provider whose rule the deduction is (`netByProvider`). A treaty or a relief can only lower the company country's own rate
     * (TXF-53), and whether the swap passes on less is open (ETF-53, ETF OQ28), so the cost can be lower.
     */
    "tax-fund-dividend-net": {
      text: "העסקה משלמת מדד נטו",
      explain: {
        part: (provider: string | null) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן לא מחזיקה את מניות המדד: היא עוקבת אחריו בעסקת החלף, ולפי המסמכים שלה היא מודדת את עצמה מול גרסת הנטו של המדד. ${netByProvider(provider)}${netDeducts} החישוב כולל את הניכוי הזה על החלק האמריקני של המדד. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן. מצד שני, מה שגרסת הנטו מנכה מהחברות מחוץ לארה״ב לא נכלל, ולכן היא יכולה גם להיות גבוהה ממה שמוצג כאן.`,
        whole: (provider: string | null) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן לא מחזיקה את מניות המדד: היא עוקבת אחריו בעסקת החלף, ולפי המסמכים שלה היא מודדת את עצמה מול גרסת הנטו של המדד. ${netByProvider(provider)}${netDeducts} החישוב כולל את הניכוי הזה. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן.`,
      },
    },
    /** A swap fund the person typed with no gap, whose net index is their answer (F-133 (a)), as a collected fund's own document says it. */
    "tax-fund-dividend-net-entered": {
      text: "העסקה משלמת מדד נטו: לפי מה שהזנתם",
      explain: {
        part: (provider: string | null) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן לא מחזיקה את מניות המדד: היא עוקבת אחריו בעסקת החלף, ולפי מה שהזנתם היא נמדדת מול גרסת הנטו שלו. ${netByProvider(provider)}${netDeducts} החישוב כולל את הניכוי הזה על החלק האמריקני של המדד. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן. מצד שני, מה שגרסת הנטו מנכה מהחברות מחוץ לארה״ב לא נכלל, ולכן היא יכולה גם להיות גבוהה ממה שמוצג כאן.`,
        whole: (provider: string | null) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן לא מחזיקה את מניות המדד: היא עוקבת אחריו בעסקת החלף, ולפי מה שהזנתם היא נמדדת מול גרסת הנטו שלו. ${netByProvider(provider)}${netDeducts} החישוב כולל את הניכוי הזה. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן.`,
      },
    },
    /** A swap fund with no years on an index with a known net deduction, read as paying the net index (F-133 (a)): the site's reading, and why (`netReadingBecause`). */
    "tax-fund-dividend-net-reading": {
      text: "העסקה משלמת מדד נטו: לפי קריאת האתר",
      explain: {
        part: (provider: string | null, why: NetReadingWhy) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן עוקבת אחרי המדד בעסקת החלף, ומה שהעסקה משלמת נקבע בתנאים שלה. ${netReadingBecause[why]} ${netByProvider(provider)}${netDeducts} האתר לא מצא בכללים שקרא שעסקה כזו משלמת את גרסת הברוטו, ולכן זו קריאה של האתר: החישוב כולל את הניכוי של גרסת הנטו על החלק האמריקני של המדד. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן. מצד שני, מה שגרסת הנטו מנכה מהחברות מחוץ לארה״ב לא נכלל, ולכן היא יכולה גם להיות גבוהה ממה שמוצג כאן.`,
        whole: (provider: string | null, why: NetReadingWhy) => `מה שגרסת הנטו של המדד מנכה מהדיבידנדים לא מגיע לקרן, והחישוב סופר אותו כעלות שלה. הקרן עוקבת אחרי המדד בעסקת החלף, ומה שהעסקה משלמת נקבע בתנאים שלה. ${netReadingBecause[why]} ${netByProvider(provider)}${netDeducts} האתר לא מצא בכללים שקרא שעסקה כזו משלמת את גרסת הברוטו, ולכן זו קריאה של האתר: החישוב כולל את הניכוי של גרסת הנטו. אמנה או הקלה בחוק של מדינת החברה יכולות רק להוריד את המס הזה, ולכן אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן.`,
      },
    },
    /** A fund whose inside tax has two ends: the list shows the cautious end, its "?" and receipt both, and why there are two (method F-107). */
    "tax-fund-dividend-range": { text: "מס דיבידנד בקרן: כטווח", explain: "המס על הדיבידנדים בתוך הקרן תלוי במה שהאתר לא יודע על הקרן או על המדד. החישוב נעשה בשני הקצוות, והסכום שמופיע הוא של הקצה שמשאיר לכם פחות. סימן השאלה ליד הסכום ושורת המס בקבלה מראים את שני הקצוות, ולמה יש שניים. מס על חלקים של המדד שאין לאתר את תשואת הדיבידנד שלהם לא נכלל." },
    "tax-fund-dividend-left-out": { text: "מס דיבידנד: אין תשואת מדד", explain: "קרן שמחזיקה את מניות המדד משלמת מס על הדיבידנדים מהחברות שבו, והמס הזה הוא עלות של הקרן. בקרן הזו האתר לא כולל אותו בחישוב: כדי לחשב אותו צריך את תשואת הדיבידנד של המדד, ולאתר אין נתון כזה למדד הזה. לכן העלות של הקרן גבוהה ממה שמוצג כאן." },
    /** A fund that holds the shares of an index whose US share is below one (MSCI World, MSCI ACWI), with no years: the US part is counted (F-107), the rest is not. */
    "tax-fund-dividend-part": { text: "מס דיבידנד בקרן: נכלל חלקית", explain: "קרן שמחזיקה את מניות המדד משלמת מס על דיבידנדים מחברות אמריקניות, והחישוב כולל אותו. גם מהדיבידנדים של החברות ממדינות אחרות שבמדד עשוי להיות מנוכה מס, בשיעור שתלוי במדינה של כל חברה. המס הזה הוא עלות של הקרן, ולא מזוכה בישראל: זו קריאה של האתר. האתר לא כולל אותו בחישוב, כי הוא לא יודע מה החלק של כל מדינה במדד, ולא לכל מדינה יש שיעור סגור. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** A fund that follows its index through a swap, on an index with no part to count: what the swap pays is set by its terms (TXS-41). */
    "tax-fund-dividend-swap": { text: "ניכוי מהדיבידנדים: לא נכלל", explain: "הקרן לא מחזיקה את מניות המדד: היא עוקבת אחריו בעסקת החלף. מה שהקרן מקבלת נקבע בתנאי העסקה, ויכול להיות התשואה של גרסת הנטו של המדד, שמשקיעה מחדש את הדיבידנדים אחרי ניכוי. האתר לא כולל ניכוי כזה בחישוב: במדד הזה הוא לא יודע כמה גרסת הנטו מנכה, או שלקרן אין שנים בדוחות שהיו מראות אותו. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /**
     * A fund on futures or a mix, on an index with no part to count, or one whose way of following is not recorded on such an index: it may
     * bear what a swap deducts (TXS-41), what a futures price holds, which no rule read says, or its country's tax on the shares (TXF-53).
     */
    "tax-fund-dividend-way": { text: "מס דיבידנד בקרן: לא ידוע", explain: "החישוב לא כולל מס על הדיבידנדים בתוך הקרן, כי במדד הזה האתר לא יודע כמה מס יש עליהם. הקרן עוקבת אחרי המדד בחוזים עתידיים או בשילוב של דרכים, או שהאתר לא יודע איך היא עוקבת אחריו. מהדיבידנדים של מניות שהיא מחזיקה עשוי להיות מנוכה מס. בעסקת החלף, מה שהקרן מקבלת נקבע בתנאי העסקה. על חוזים עתידיים, האתר לא מצא בכללים שקרא כמה מס על דיבידנדים יש במחיר שלהם. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** A US fund that keeps its income, on any index: the US tax on what it keeps (TXF-50), and what other countries may withhold from it (TXF-56). */
    "tax-fund-dividend-us-keeps": { text: "מס בקרן אמריקנית: לא נכלל", explain: "קרן אמריקנית שלא מחלקת את ההכנסה שלה משלמת עליה מס בתוך הקרן: לפי החוק האמריקני, היא משלמת מס על הכנסה שהיא שומרת, ובנוסף מס על מה שחסר לה כדי להגיע לסכום החלוקה שהחוק קובע. המס הזה הוא עלות של הקרן. האתר לא כולל אותו בחישוב, כי הוא לא יודע כמה מההכנסה הקרן שומרת. גם מס שעשוי להיות מנוכה מדיבידנדים של חברות מחוץ לארה״ב, אם הקרן מחזיקה כאלה, לא נכלל. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** On an index the person added that lacks its yield, its place or both (F-107 needs them): the person can give them in its form. One
     *  chip for the three, whose card names what is missing (labels.ts `IndexLacks`). */
    "tax-fund-dividend-need-index": { text: "מס דיבידנד בקרן: חסרים פרטי המדד", explain: { yield: "הקרן משלמת מס על הדיבידנדים מהחברות שבמדד, והמס הזה הוא עלות של הקרן. כדי לחשב אותו צריך את תשואת הדיבידנד של המדד. אפשר להזין אותה בעריכת המדד. עד אז המס לא נכלל, והעלות של הקרן גבוהה ממה שמוצג כאן.", place: "הקרן משלמת מס על הדיבידנדים מהחברות שבמדד, בשיעור שתלוי במדינה של כל חברה. כדי לחשב אותו צריך לדעת איפה החברות במדד. אפשר לבחור את זה בעריכת המדד. עד אז המס לא נכלל, והעלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן.", both: "הקרן משלמת מס על הדיבידנדים מהחברות שבמדד, בשיעור שתלוי במדינה של כל חברה. כדי לחשב אותו צריך לדעת איפה החברות במדד, ואת תשואת הדיבידנד שלו. אפשר להזין אותם בעריכת המדד. עד אז המס לא נכלל, והעלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." } },
    /**
     * On an index the person added of Israeli companies, for a foreign fund: the tax Israel may withhold inside the fund, not the reader's own;
     * Israel's rate on a dividend to a foreign fund is not in the rule base (method G-44), whose rates of each company country (TXF-53) hold
     * no Israel row.
     */
    "tax-fund-dividend-israel": { text: "מס ישראלי בקרן: לא נכלל", explain: "מהדיבידנדים שהקרן מקבלת מהחברות במדד עשוי להיות מנוכה מס בישראל, בתוך הקרן. האתר לא מצא בכללים שקרא את השיעור שישראל מנכה מדיבידנד לקרן זרה, ולכן לא כולל אותו בחישוב. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** On an index the person added whose place is another, or not sure: no countries to bound the tax over, so no rate. */
    "tax-fund-dividend-place": { text: "מס דיבידנד בקרן: אין שיעור", explain: "מהדיבידנדים של המניות שהקרן מחזיקה עשוי להיות מנוכה מס, בשיעור שתלוי במדינה של כל חברה. האתר לא כולל אותו בחישוב, כי לא ידוע באיזו מדינה החברות במדד, או שהן במדינה שהאתר עוד לא קרא את שיעורי המס שלה. אם הן באזור או במדינה שבעריכת המדד, אפשר לבחור אותם שם. בינתיים העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** A US fund that pays out its income, on an index the site does not know is only of US companies: it may hold shares of companies elsewhere. */
    "tax-fund-dividend-us-fund": { text: "מס דיבידנד מחוץ לארה״ב: לא נכלל", explain: "אם הקרן מחזיקה מניות של חברות מחוץ לארה״ב, מהדיבידנדים שלהן עשוי להיות מנוכה מס, בשיעור שתלוי במדינה של כל חברה. המס הזה הוא עלות של הקרן, ולא מזוכה בישראל: זו קריאה של האתר. האתר לא כולל אותו בחישוב, כי הוא לא יודע מה החלק של כל מדינה במדד, ולא לכל מדינה יש שיעור סגור. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    /** An Israeli fund that may hold shares of companies outside Israel: on a foreign index, and on an Israeli one, which may hold foreign shares too (ETF-44). */
    "tax-fund-dividend-il-fund": { text: "מס דיבידנד מחוץ לישראל: לא נכלל", explain: "אם הקרן מחזיקה מניות של חברות מחוץ לישראל, מהדיבידנדים שלהן עשוי להיות מנוכה מס, בשיעור שתלוי במדינה של כל חברה. המס הזה הוא עלות של הקרן, ולא מזוכה בישראל: זו קריאה של האתר. האתר לא כולל אותו בחישוב: הוא לא יודע אם הקרן מחזיקה מניות כאלה ומה החלק שלהן במדד. לכן העלות של הקרן יכולה להיות גבוהה ממה שמוצג כאן." },
    "tax-distribution": { text: "מס על כל חלוקה", explain: "קרן שמחלקת משלמת לכם דיבידנד, וממנו משלמים מס בכל חלוקה, לפני המכירה." },
    "pays-accumulating": { text: "צוברת", explain: "הקרן לא מחלקת תשלומים: הכנסות כמו דיבידנד וריבית מושקעות בה מחדש." },
    "pays-distributing": { text: "מחלקת דיבידנד", explain: "הקרן מחלקת תשלומים לבעלי היחידות, פעם בשנה או יותר, לפי שיקול דעת המנהל." },
    "tax-on-sale-ruling": { text: "אין מס בצבירה", explain: "הקרן מדווחת בנספח לתשקיף הישראלי שלה שקיבלה החלטת מיסוי מרשות המסים: יחיד משלם מס רק כשהוא מוכר יחידות או כשהקרן מחלקת רווחים, ולא על מה שהקרן צוברת. ההחלטה עצמה לא פורסמה, ולכן המקור הוא מסמך הקרן. האתר מחשב את הקרן לפי ההחלטה הזאת." },
    "ask-self-report": { text: "דיווח עצמי למס", explain: "ברוקר זר לא מנכה מס בישראל במכירה, ולכן מדווחים על הרווח ומשלמים מקדמה פעמיים בשנה, ומגישים דוח שנתי. בבנק או אצל חבר בורסה בישראל המס מנוכה במכירה, וגם קרן זרה לא מחייבת דיווח." },
    "ask-tax-service": { text: "ניכוי מס בשירות נוסף", explain: "החברה מצהירה שהיא מנכה מס ישראלי בחשבונות שנפתחו דרכה. אישור של רשות המסים לניכוי הזה לא נמצא. כשלא נוכה מס, מדווחים על הרווח בעצמכם, משלמים מקדמה פעמיים בשנה ומגישים דוח שנתי." },
    "ask-estate": { text: "מס עיזבון אמריקאי", explain: "מנהל העיזבון של מי שלא אמריקאי ומחזיק נכסים אמריקניים מעל סף הנקוב בדולרים חייב להגיש דוח מס עיזבון אמריקני. קרן שמאוגדת בארצות הברית כתאגיד היא נכס אמריקני, ולפי קריאה של האתר גם קרן שמאוגדת שם כנאמנות." },
    "risk-unsupervised": { text: "לא בפיקוח רשות ני״ע", explain: "בית ההשקעות פועל בישראל בהיתר, ורשות ניירות ערך לא מפקחת עליו. חשבונות הלקוחות נפתחים אצל גוף זר." },
    "ask-w8": {
      text: "צריך טופס W-8BEN",
      explain:
        "בלי הטופס ארצות הברית יכולה לנכות מהדיבידנד יותר, ויישאר לכם פחות. החישוב מניח שמסרתם לבנק או לבית ההשקעות טופס W-8BEN. בלעדיו ארצות הברית יכולה לנכות 30%. בישראל המס שנוכה בחו״ל מזוכה עד המס הישראלי על כל ההכנסות מחו״ל מאותו סוג, ואת מה שמעבר לזה אפשר לקזז בחמש השנים הבאות, כנגד המס על הכנסות כאלה. הטופס בתוקף עד סוף השנה הקלנדרית השלישית אחרי השנה שבה חתמתם עליו.",
    },
  },
} as const;

/** What a house's documents hold that its price leaves out (D106): a line under the house's price, the sheet its words open, and the mark
 *  beside an account in the indices page's list. */
export const leftOut = {
  lead: "לא נכלל במחיר:",
  /** The line's tappable words: what can change what some customers pay, or, where the record marks nothing so, how many things it leaves out. */
  canChange: (n: number) => (n === 1 ? "דבר אחד שיכול לשנות אותו" : `${n} דברים שיכולים לשנות אותו`),
  some: (n: number) => (n === 1 ? "דבר אחד מהמסמכים" : `${n} דברים מהמסמכים`),
  title: (house: string) => `מה לא נכלל במחיר ${inName(house)}`,
  sheetLead: "המחיר בעמוד מחושב לפי התעריפון. אלה דברים שבמסמכים ולא נכנסו לחישוב, והם יכולים לשנות את מה שחלק מהלקוחות משלמים.",
  sheetLeadOther: "המחיר בעמוד מחושב לפי התעריפון. אלה דברים שבמסמכים ולא נכנסו לחישוב.",
  /** The second heading: what the record leaves out with no reason for the reader yet, or that changes no reader's price. */
  other: "עוד דברים שבמסמכים ולא בחישוב",
  /** The same, as the second fold in a house's terms, with how many. */
  otherCount: (n: number) => (n === 1 ? "עוד דבר אחד שבמסמכים ולא בחישוב" : `עוד ${n} דברים שבמסמכים ולא בחישוב`),
  /** The document's name with the page the thing is on. */
  page: (title: string, n: number) => `${title}, עמוד ${n}`,
};

/**
 * The words of a fee's cases and parts (kit ConditionBand, PartChip, SlimFee, Toolbox, AskValues, the value menus, ReadForBand), the same
 * on every page that uses them. What a page says of its own fees and cases (a question, a count, the name of a case) comes in from the page.
 */
export const dealCases = {
  /** The head of a fee's band, before the things its price changes by. */
  changesBy: "המחיר משתנה לפי",
  /** The tag of the open case and of an open fee; the outline says it too. */
  chosen: "נבחר",
  /** The tag beside the person's own track. */
  mine: "שלכם",
  /** The switch in a fee's corner, its state in a word: the fee counted in the deal's figures, or left out of them until switched back on. */
  counted: { on: "בחישוב", off: "לא בחישוב" },
  copyCase: "להעתיק את המקרה",
  removeCase: "להסיר את המקרה",
  /** The bin of a part in an open case, spoken where the page gives no name of its own. */
  removePart: "להסיר את החלק",
  toolbox: {
    /** Before the open case's condition in words: "להוסיף למקרה: בחו״ל, בארה״ב · מסלול 1". */
    target: "להוסיף למקרה:",
    hint: "מקישים על חלק כדי להוסיף אותו.",
    /** The hint where a part can also be dragged (a computer's fine pointer): while it is dragged, each place that takes it is marked. */
    hintDrag: "מקישים על חלק כדי להוסיף אותו, או גוררים אותו אל אחד המקומות שמסומנים בזמן הגרירה.",
    /** In place of the hint where the fee takes no part at all (a fee its product only ever has free): nothing to tap. */
    none: "לעמלה הזו אין חלקים להוסיף.",
    /** Said, not shown, of a part the case already has: its ✓ shows it. */
    used: "כבר במקרה",
    /** The button on the line that says a card is held: it lets the card go, nothing added. */
    letGo: "ביטול",
    /** The phone's row of groups, spoken. */
    groups: "סוגי החלקים",
    /** The phone sheet's handle, spoken: it folds the sheet to its row of groups, and opens it again. */
    fold: "לקפל את החלקים",
    unfold: "לפתוח את החלקים",
    /** The phone sheet's ✕, spoken: it closes the open fee, and the sheet with it. */
    close: "סגירת העמלה",
  },
  ask: { add: "להוסיף", cancel: "ביטול" },
  /** The bin a lifted thing is dropped in, shown only while something is lifted. */
  lift: { bin: "גוררים לכאן כדי למחוק", binOver: "משחררים כדי למחוק: {what}" },
  /**
   * The palette's way to copy one fee from a house's price list: its button, the houses, the house's fees, and where the deal has that kind
   * of fee already, the question and its two answers.
   */
  copyFee: {
    open: "מתעריפון אחר",
    houses: "מאיזה תעריפון",
    fees: "איזו עמלה",
    have: "כבר יש בעסקה {fee}. להחליף אותה או להוסיף את החדשה לידה?",
    /** A fee the law caps: only replacing it, and why. */
    haveAlone: "כבר יש בעסקה {fee}. אפשר רק להחליף אותה:",
    capped: "החוק קובע תקרה לעמלה הזו, והאתר לא יודע איך שתי עמלות כאלה נמדדות מול תקרה אחת.",
    replace: "להחליף",
    beside: "להוסיף לידה",
    cancel: "ביטול",
    /** Between a fee's name and the house of another price list it was copied from, wherever the page names it: "עמלת קנייה ומכירה · בנק לאומי". */
    houseSep: " · ",
  },
  menus: {
    /** The last row of a list of values: a value of the person's own. */
    other: "משהו אחר, בשם משלכם",
    trackName: "שם המסלול, כמו שהוא כתוב אצלכם",
    myTrack: "זה המסלול שלי",
    /** A range's side, spoken: up to its top, or over the top of the case before it. */
    side: "עד או מעל",
    upTo: "עד",
    over: "מעל",
    /** Before the case before it: "המקרה שלפניו: עד 100 $". */
    before: "המקרה שלפניו:",
  },
  read: {
    /** The reading's first row, before the picks. */
    lead: "קוראים את העסקה בשביל",
  },
};

/** The kit's own words (components/kit): names that assistive technology reads, and the gallery at /kit (a page for builders, not in the menu or the search). */
export const kit = {
  legend: "מקרא",
  /** The region map's buttons (kit RegionMap): zoom in and out (their faces are + and −), and full screen, where every gesture is the map's;
   *  and the hint a finger's swipe over it on the page shows, since one finger scrolls the page there. */
  regionMap: {
    zoomIn: "התקרבות",
    zoomOut: "התרחקות",
    full: "מסך מלא",
    twoFingers: "שתי אצבעות להזזת המפה",
  },
  /** A figure or a month typed in place (kit FigureField, MonthField). */
  figure: {
    /** In the note a press on a sourced figure's box opens: the link that opens the figure's source. */
    toSource: "למקור",
    /** What an empty month's box says, beside its calendar mark: a press opens the months to choose from, and typing works too. */
    monthPlaceholder: "בחרו חודש",
    monthError: "כתבו חודש ושנה, כמו 03.2027.",
    /** A month typed outside the months the page around the box takes (kit MonthField's `earliest` and `latest`): it is refused and the box shows its month again. */
    monthRange: {
      between: (a: string, b: string) => `החודש צריך להיות בין \u2066${a}\u2069 ל־\u2066${b}\u2069.`,
      from: (a: string) => `החודש צריך להיות \u2066${a}\u2069 או אחריו.`,
      until: (b: string) => `החודש צריך להיות \u2066${b}\u2069 או לפניו.`,
    },
    /** The month picker's year control, for a screen reader and a pointer's hover (the arrows say it to the eye). */
    yearBack: "לשנה הקודמת",
    yearOn: "לשנה הבאה",
  },
  /** Said with a step's check (kit Step), so a done step is not told by its colour alone. */
  stepDone: "הושלם",
  /** A checklist's item, by its state (kit NeedList), so a state is never its mark alone. */
  needStates: { done: "יש", range: "נכלל כטווח", missing: "חסר", fill: "חסר", "left-out": "לא נכלל", "stand-in": "לא ידוע" },
  /**
   * A price list's date line (kit TariffDate): what the document prints, never only that something is missing (copy.md 3,
   * "Say what the source gives"). `checked` follows a line whose document prints no usable date, where the page shows no other day: the day the site collected the
   * record, in the same word as the company card's "נאסף ב־" ("נבדק" and "נאסף" for one date read as two promises).
   */
  tariffDate: {
    published: "תעריפון מ־",
    /** `{part} מ־{date}`: a price list that dates each part, the part the site reads */
    part: "{part} מ־",
    /** the part's printed date is no real date: the print as it stands, then the editor's mark that the oddity is the source's */
    misprinted: { before: "{part} מ־", after: " (כך במקור)" },
    version: "תעריפון גרסת ",
    none: "בלי תאריך מודפס",
    checked: "נאסף ב־",
    /** under a heading that already names the price list ("תעריפון {provider}"), the word is not said again */
    titled: { published: "מתאריך ", version: "גרסת " },
    /** the number sheet's line for the printed date: the whole document's, or a part's */
    aboutWhole: "תאריך הפרסום של התעריפון",
    aboutPart: "התאריך המודפס ב{part} של התעריפון",
  },
  /** The chevron of a list's group heading, which folds the group's rows. */
  groupFold: "הצגה או הסתרה של השורות בקבוצה",
  /** The head, for a screen reader, of a list's column of fold buttons (each opens more about its row). */
  rowDetail: "פרטים",
  chart: {
    hint: "לחיצה על הגרף נועלת שנה, וגרירה עליו מקרבת לטווח שנים.",
    hintShort: "לחיצה על הגרף נועלת שנה.",
    showing: "מוצג:",
    yearWord: "שנה",
    to: "עד",
    allYears: "כל השנים",
    shareOf: (pct: number) => `\u2066${pct}%\u2069 מהפס`,
    /** The last line of a cost bar's box, after every part's amount. */
    total: "סך הכול",
  },
  gallery: {
    title: "ספריית הרכיבים",
    lede: "כל רכיב משותף של האתר, בכל מצבים שלו. לבניית דפים: רכיב חדש נכנס לכאן קודם.",
    banner: "המספרים בעמוד הזה הם דוגמאות לעיצוב בלבד. אף אחד מהם איננו נתון של האתר.",
    sampleSource: "דוגמה לעיצוב בלבד",
    sampleAbout: "מספר לדוגמה",
    use: "מתי משתמשים",
    states: {
      empty: "ריק",
      filled: "מלא (ערך התחלתי)",
      entered: "הוזן",
      changed: "אחרי שינוי",
      sourced: "ממקור",
      computed: "מחושב",
      stale: "לא עודכן",
      error: "שגיאה",
      disabled: "לא זמין",
      open: "פתוח",
      closed: "סגור",
      nested: "פנימי בתוך פתוח",
      long: "ארוך",
      interactive: "אפשר לנסות",
      draggable: "אפשר לגרור",
      withIcon: "עם אייקון",
      wide: "על כל הרוחב",
      sameShown: "אותו סכום כפי שהוא כתוב",
    },
    uses: {
      FilterChip: "מסנן שדולק או כבוי בלי קשר למסננים האחרים, עם מספר השורות שיוצגו כשהוא דולק. למספר יש מקום קבוע, ומסנן שלא יציג כלום מתעמעם ונשאר במקומו. בחירה של ערך אחד מכמה, שמבטלים זה את זה, היא ChoiceChips עם counts.",
      AskField: "השדה הגדול שהעמוד נפתח בו: נכנס בו משפט שלם, ו־× מרוקן אותו.",
      SearchField: "תיבה לחיפוש או לסינון במילים, עם סמל החיפוש: מסנן של רשימה, או שדה שפותח את החיפוש של האתר. התווית מעליה, או רק לקורא מסך כשהמילים שסביבה כבר אומרות מה מחפשים. בפנים היא כמו AskField.",
      AbroadNote: "איך מוצר כמו זה של העמוד עובד במדינות אחרות: שבב לכל מדינה, תמיד באותו סדר, והפתק נפתח על הדומה ביותר. בכל מדינה כותרת, משפט או שניים, שורת מקור עם קישור, ושלוש עובדות עם אותן כותרות בכל המדינות: אריחים ליד הטקסט במחשב, שורות מתחתיו בטלפון. מדינה שלא נמצא בה מוצר דומה נשארת כשבב מקווקו ואפור, ובחירה בו אומרת שלא נמצא ומתי נבדק. הגובה של הגרסה הארוכה נשמר, כך שבחירה לא מזיזה את מה שמתחת.",
      DidYouKnow: "״הידעת?״: עובדות קצרות מהחוקים והכללים, כל אחת עם המקור שלה והדרך לפירוט המלא. כל הכרטיסים באותו גובה.",
      RuleTitleRow: "שורה ברשימה של חוקים וכללים, כשהשורה היא החוק עצמו: הכותרת היא הקישור, והיא פותחת את הכרטיס. בלי מזהה: הוא נשאר בכרטיס. כל השורה כפתור אחד, 44 פיקסלים לפחות. RuleTitleList היא רשימה של שורות כאלה, מתחת לטקסט שהמילים שלו לא יכולות לפתוח את החוקים (ההסבר שסימן שאלה פותח, כרטיס של מונח במילון): שורה לכל חוק, בלי שבב ובלי מספר. גר ב־provenance.tsx, לא ב־kit.",
      Ruled: "המילים במשפט שאומרות את מה שחוק או כלל קובע הן הקישור אליו, כמו שמספר הוא הקישור למקור שלו: קו אפור דק ורציף, הקו של מספר ממקור. לחיצה פותחת את הכרטיס, וכמה חוקים פותחים רשימה של השמות. מסמנים את הצירוף הקצר ביותר שאומר את החוק, פעם אחת בכל בלוק. מספר שבא מהחוק לא צריך מילים מסומנות, כי הוא כבר פותח אותו. מונח במילון מקבל קו אפור מנוקד, ושניהם נצבעים בטורקיז רק מתחת לעכבר, במעבר במקלדת וכשהכרטיס פתוח. גר ב־provenance.tsx, לא ב־kit.",
      MixedName: "שם של קרן או חברה בתוך שורה בעברית. שם שיש בו עברית נפרש מימין לשמאל גם כשהוא מתחיל באותיות לטיניות; שם בלי עברית שומר על הכיוון שלו. שם בשורה משלו שעלולה להיחתך (NameLine) נחתך בסוף השם לפי סדר הקריאה, כך שתחילתו, שם המותג, תמיד נראית.",
      AlsoChanged: "בחירה ששינתה גם משהו אחר: המשפט נאמר בשורה שנלחצה, ולידו הדרך חזרה למה שהיה לפני הלחיצה. הקישור בגודל מגע מלא ולא מגדיל את השורה.",
      StrengthLabel: "כמה חזק המקור של נתון או של כלל: מקור משני או לפי החברה בתווית זהירות, שאלה פתוחה עם מנעול. נתון שנשען על קריאה של האתר בטקסט רשמי מקבל ReadingTag, לעולם לא \"מקור משני\". תווית אחת לשלב או לשורה, רק כשיש ספק. גר ב־provenance.tsx, לא ב־kit.",
      IdRef: "שבב לכל מזהה שיש לאתר: חוק, נוסחה, פרמטר או שאלה פתוחה. השבב אומר מילים, לא את המזהה: חוק בשמו, כשהשבב מצביע על החוק עצמו (החוקים של מספר בכרטיס שלו, החוק שהחישוב נעצר בו), נוסחה ופרמטר בשמם. המזהה נשאר בכרטיס שהשבב פותח. גר ב־provenance.tsx, לא ב־kit.",
      Button: "Button לפעולה, LinkButton למעבר לעמוד, OutLinkButton לדף באתר אחר בלשונית חדשה. כפתור primary אחד בכל מסך.",
      Tag: "תווית קצרה עם גוון: מצב, סוג, דגל. הגוון לא עובד לבד: מוסיפים מילה או אייקון.",
      Callout: "הערה בקופסה מתחת לתוצאה: caution (לא עודכן, מקור חלש), blocked (שאלה פתוחה), info, ו־upcoming (כללים שעומדים להשתנות: הצבעים של info עם לוח שנה, והתאריך בתגית ליד הכותרת; מספר בתוכה בלי סימן \"נכנס לתוקף\"). לכולן אותה צורה: מסגרת דקה וקצה של 4 פיקסלים בצד שבו הטקסט מתחיל, בצבע של הסוג; הרקע המלא מבדיל אזהרה מהערה.",
      EmptyState: "במקום התוצאה של בלוק, כשהמספרים של הקורא לא משאירים מה להראות: אייקון, כותרת של שורה אחת, הסבר של שורה אחת ופעולה אחת שמובילה למה שימלא את הבלוק. ההסבר אומר מה הבלוק צריך, ולא חוזר על מה שהשדות לידו מראים.",
      Card: "המשטח המורם היחיד. את הריפוד בוחרים ב־pad, את הפנים ב־className.",
      PageHead: "ראש העמוד: הכותרת, שורת הפתיחה מתחתיה, ומה שעומד מעליהן או לידן: לשוניות, הדרך חזרה, שדה. בכל עמוד אותו ריווח מלמעלה ואותם גדלים לכותרת ולשורת הפתיחה.",
      Section: "כותרת עם פתיחה ופעולה בקצה השורה, ואחריה הגוף. level: page, card או form, ו־kick לשם קטן בצבע ההדגשה מעל עמודה של כלי, שלחלקים שלה כותרות משלהם.",
      Disclosure: "כל מה שהקורא יכול לפתוח: טבלה, הערה ארוכה, קבוצה ברשימה. התווית והחץ עוקבים אחרי מצב הקופסה עצמה, גם בתוך קופסה פתוחה אחרת.",
      FoldGroup: "כותרת קבוצה עם הספירה שלה. list (ברירת המחדל): קבוצה בתוך רשימת כיסוי, כותרת ברמה 3 או 4. section: נושא של כרטיסים בעמוד (קבוצות החוקים והכללים, מה כתוב במסמכים של חברה), כותרת גדולה ושורה של 48 פיקסלים; open ו־onOpenChange כשהעמוד פותח קבוצה לפי הכתובת.",
      PhoneFold: "הבחירות של עמוד לפני רשימה, מקופלות בטלפון: שורה אחת אומרת מה נבחר ופותחת אותן, כדי שהרשימה תתחיל במסך הראשון. במחשב הן פתוחות תמיד, בלי השורה.",
      SegmentedControl: "שתיים עד ארבע תשובות קצרות, אחת תמיד נבחרת: לבחירה שמשנה איך אותו תוכן מוצג (סכומים בהתחשב באינפלציה או בלי, קיבוץ, סדר, גרף או טבלה), או לשאלה שהחישוב צריך (שכיר או עצמאי). התשובות קצרות מספיק כדי לעמוד זו ליד זו גם בטלפון. הבחירה נעשית לפי מה שהבחירה עושה, לא לפי מספר האפשרויות.",
      ConfirmAsk: "שאלה לפני שמשהו נמחק לתמיד. במחשב היא כרטיס במקום שבו שואלים: השאלה, שורה על מה שיקרה ושני כפתורים, והמוחק בצבע הסכנה. בטלפון היא גיליון מתחתית המסך, והכפתורים ברוחב המסך.",
      MenuPicker: "בחירה של פריט אחד מרשימה, בתוך שורת טקסט: כפתור שמראה את הנבחר וחץ, ומתחתיו הרשימה. הנבחר מסומן בווי ובכתב מודגש. פריט שהוספתם מקבל עיפרון ופח, והשורה האחרונה מוסיפה. החצים עוברים בין השורות, ו־Escape או הקשה מחוץ לרשימה סוגרים אותה.",
      ShareBar: "שלם מפורק לכמה חלקים, בפס אחד של אחוזים: החלקים זה ליד זה, 2 פיקסלים ביניהם, וכל אחד באורך החלק שלו. מעל הפס מקרא אחד, בסדר של הפס: לכל חלק הצבע, השם והאחוז שלו, תמיד באותו מקום. הסכומים עצמם כתובים ליד הפס. בלי מקרא (`bare`), כשהשורות לידו כבר נותנות שם לכל חלק: פס של 24 פיקסלים, והסכום של החלק הגדול כתוב בתוכו.",
      Receipt: "קבלה: דף עם קצה תחתון קרוע, שורות של שם וסכום עם קו נקודות ביניהם, והחלקים של שורה מוזחים מתחתיה מאחורי קו בצבע שלה: עמלות של חשבון עם הסכום שלהן, עמלות של קרן עם השיעור שלהן. קו כפול לפני הסכום הסופי, וקו מקווקו לפני מה שנובע ממנו. כרטיס (ReceiptTicket): אותן שורות לרוחב עמודה רחבה, בשלושה חלקים: החשבון בצד אחד, הסכום שנשאר באמצע, הקרן בצד השני, ושורה מתחתיהם; חריצים עגולים במקום שבו קווי האמצע פוגשים את הקצוות. בטלפון, כשהקבלה למעלה מחוץ למסך, תלוש שלה עם קצה עליון קרוע נצמד לתחתית המסך: כמה נשאר, והקשה עליו מחזירה לקבלה.",
      ChipList: "רשימה שאפשר לבחור בה, להוסיף לה, לשנות שם ולמחוק: מטרות. הפריט הנבחר מקבל עיפרון ופח; גרירה רק כשיש onMove; הפריט האחרון (add) מוסיף.",
      KnobStrip: "מספרי התוכנית שנשארים על המסך, לעמוד שנועד לשחק בו. כמחוונים: שני טורים במחשב, אחד בטלפון, ומספר שלא עובר בדיקה מקבל את ההודעה שלו בקצה שורת השם, במקום כפתור האיפוס. כאריחים: כל מספר באריח, ולחיצה על אריח פותחת מעליו חלון עם התיבה, האיפוס (↺) והמחוון, בלי להזיז שום דבר בעמוד.",
      RegionMap: "מפה של שטחים על שני סכומים: איזו אפשרות מובילה בכל נקודה, ובכמה. לכל אפשרות שטח בצבע בהיר משלה עם השם שלה בתוכו. איפה ששתי אפשרויות קרובות, הצבעים שלהן מתערבבים, כך שבין שני שטחים עובר פס רך ולא קו, ובתוכו כתוב שהן בערך אותו דבר. הנקודה שלכם מסומנת, עם קווים מקווקווים ממנה לאורך כל ציר. ערך אחד בתחתית (בלי טווח מעליו) הוא קו עבה בצבעים של מה שמתקיים בו. העכבר קורא כל נקודה וקופסה הולכת איתו; לחיצה או הקשה משאירה נקודה והקריאה שמתחת למפה היא שלה; הקשה עליה או Escape משחררים אותה; החצים מזיזים אותה. לחיצה על שם או על פריט במקרא מבליטה את השטח שלו. גרירה מזיזה את המפה, ו־Ctrl או ⌘ עם הגלגלת מקרבים ומרחיקים, כמו הכפתורים + ו־−; כפתור אחד מחזיר לתצוגה הראשונה. בטלפון אצבע אחת גוללת את העמוד, ושתי אצבעות מזיזות את המפה ומקרבות אותה; במסך מלא כל תנועה היא של המפה.",
      ChangeChart: "כל מספר בתוכנית משתנה באותו אחוז, קו לכל מספר על גרף אחד, משמאל (פחות) לימין (יותר). סמן שגוררים או בוחרים קורא את כל הקווים, והטבלה אומרת לכל מספר: לפני, אחרי, מה נשאר וההפרש.",
      PileBar: "הסיפור של הכסף לפי שנת המשיכה: עמודה לכל שנה עם מה שנשאר בידיים מעליה, השנה שנבחרה והשנה שמשווים אליה בצבע מלא, וחץ עם מה שמשתנה אם מחכים. מתחת, השנה שנבחרה כפס אחד משמאל: מה שהופקד והתשואה, ובקצה מה שדמי הניהול והמס לקחו, וסוגר מתחת למה שנשאר.",
      StairsChart: "מדרגות: מה שנשאר בסוף על הציר האנכי, סדר הצעדים משמאל לימין. הראשונה אפורה עם סימן שבר כי הציר לא מתחיל באפס; כל מדרגה צפה בגוון של מה ששונה, ואדומה כשהיא מפסידה. שנלקחה: מלאה; מוצעת: בהירה ומוקפת. מתחתיה טבלה באותן עמודות (מחשב) או רשימת צעדים (טלפון).",
      LeftOutLine: "מה שבמסמכים של בית ולא במחיר שלו: שורה מתחת למחיר, שהמילים שלה פותחות כל דבר שיכול לשנות את מה שחלק מהלקוחות משלמים, עם הסיבה והמסמך בעמוד שלו, ואחריהם השאר בשמם; או, כשלעמוד יש תצוגה של התעריפון של הבית, את התצוגה הזאת. LeftOutFold: אותם דברים בתוך התצוגה של התעריפון, בשורה אחת מקופלת, בצבע של אזהרה כשיש דבר שיכול לשנות את המחיר. פתוחה: כל דבר כזה עם הסיבה והמסמך, שניים זה לצד זה כשיש מקום, ואחריהם השאר בשמם, בקיפול נוסף.",
      DiffRow: "שורה של שינוי אחד: מה משתנה, מה נשאר בסוף, וסרגל מקו האמצע: ימינה וירוק לעוד כסף, שמאלה ואדום לפחות. יחידה אחת לכל השורות; סרגל ארוך נחתך בסימן והמספר אומר את הגודל המלא. לחיצה על השורה לוקחת אותה.",
      PickCard: "כרטיס שכולו כפתור: לחיצה בכל מקום עליו בוחרת בו, בלי קישור ״בחרו״ בתוכו. מספרים וקישורים שבתוכו נשארים לחיצים בפני עצמם. הכרטיס שכבר נבחר אינו PickCard.",
      ChoiceChips: "ערך אחד מכמה שמצמצם רשימה, עם counts: מספר השורות שכל ערך יציג, במקום קבוע, וגלולה שלא תציג כלום מתעמעמת במקומה. עם look: גלולה מקווקוות ואפורה, שהתווית שלה אומרת את זה גם במילים. missing לבחירה שלא נמצא בה כלום, שאפשר עדיין לבחור; unsure לתשובה ״לא בטוח״; closed לתשובה שלא יכולה להתקיים כאן, מחוקה ולא נבחרת, והסיבה כתובה ליד השורה. בלי counts: תשובה מוכנה לשאלה שהחישוב צריך, כשהתשובות רבות או ארוכות מדי לעמוד זו ליד זו בטלפון, ו״אחר״ לערך משלכם. עם wrap יורד שורה, בלעדיו גולל הצידה בטלפון, ועם line נשאר שורה אחת בכל רוחב. הגלולה הנבחרת ברוחב של האחרות, כך שבחירה לא מזיזה כלום. ״אחר״ הוא תמיד הגלולה המקווקוות עם הפלוס (other), שפותחת שדה מתחת לשורה.",
      ChoicePair: "בחירה בשתי רמות (סוג מוצר ואז מוצר; מוצר ואז במה הכסף מושקע): הרמה הראשונה שורת גלולות עם מספרים, והשנייה מגש בשורה אחת ובגובה קבוע שגולל הצידה, כך שבחירה בכל רמה לא מזיזה כלום מתחת. כל עוד הרמה הראשונה לא פותחת כלום, במגש יש רמז.",
      ChoiceTray: "מגש בשורה אחת ובגובה קבוע מתחת לשורת בחירה: כל עוד לא נבחר בה כלום יש בו רמז עמום, ואחר כך תווית ושורת בחירה משלו שגוללת הצידה. מה שמתחתיו לא זז.",
      LongestCase: "גוש שתוכנו משתנה לפי בחירה: תמיד בגובה המקרה הארוך ביותר, בכל רוחב מסך, כדי ששום דבר מתחתיו לא יזוז.",
      HoldTallest: "כמו LongestCase, כשהמקרים רבים מכדי להישאר בעמוד: הם נפרשים פעם אחת בלי שייראו, נמדדים ויורדים, והגוש נשאר בגובה הארוך שבהם עד שמשתנים המדד או רוחב המסך.",
      InputSlot: "מספר שהקוראים קובעים, בתוך משפט: מספר רגיל ברווח ברוחב קבוע, כדי שהמשפט לא יקפוץ כשהמספר משתנה. הוא לא נפתח: השדה שליד המשפט משנה אותו.",
      Sentence: "טקסט שיש בו מספרים או קישורים. רצוף בלבד: אין לו מאפיין פריסה, ולכן מספר לא יכול ליפול לשורה משלו. הקטעים כילדים, או מחרוזת עם מקומות {name}.",
      Stat: "מספר עם שמו מעליו והערה מתחתיו; שניים עד ארבעה זה לצד זה. tone מוסיף את הצבע של העמודה או הקו שהוא נקרא על שמם.",
      KeyValue: "KeyValue: שם בתחילת השורה וערכו בסופה, בתוך dl. KeyValueList: עובדות ככרטיסים (רשימה בטלפון, רשת 2 על 2 מ־lg); עם rows, כרטיס אחד של שורות בכל רוחב, לעובדות שהערך שלהן משפט.",
      DotLine: "שורה חלשה אחת של חלקים קצרים בין נקודות: על מה חישוב רץ. של מי המספרים (אזהרה נשארת בעין), המספרים, ופעולה בסוף.",
      SourceLine: "SourceLine: מאיפה בא ערך ההתחלה, מתחת לבקרים. GapNote: חלק שהאתר עוד לא חישב, עם הסיבה.",
      PrintedText: "PrintedText: הטקסט של מסמך, עם המספרים שלו משמאל לימין. DoubtNote: ספק לגבי נתון, ליד הנתון.",
      NumberField: "תיבה למספר אחד שמקלידים: יחידה, רמז, שגיאה. ערך שהוקלד נראה כמו ערך ההתחלה; אחרי שינוי, בקצה שורת השם מופיע ״חזרה ל־״ עם ערך ההתחלה, בלי להזיז דבר. נשמר אחרי הפסקה של 150 מילישניות או ביציאה מהתיבה.",
      RangeField: "מספר ומחוון שלו יחד, לכמות עם טווח טבעי. המחוון נע משמאל לימין כמו ציר הזמן בגרף, והערך כתוב רק בתיבה, בלי ערכים בקצוות. בסכומי כסף הצעדים גדלים לאורך המחוון, ולכן סכום קטן לא נדחק לקצה, וסכום שהוקלד בין הצעדים עומד במקום שלו. האיפוס בקצה שורת השם, ליד התיבה, בלי מספר. יחידה שכבר כתובה בשם השדה לא חוזרת בתיבה.",
      TextField: "שורת טקסט אחת שהאדם מקליד, כמו שם: תווית מעל, ושורת עזר או שגיאה מתחת. inline: התווית לצד התיבה, לשם שמקלידים במקום בתוך שורה של עובדות אחרות. למספר, NumberField.",
      CheckField: "סימון של כן או לא, ליד סימונים אחרים שלא שוללים זה את זה; כל השורה היא אזור ההקשה.",
      FieldGroup: "שדות ששייכים יחד תחת כותרת אחת, עם קו בין קבוצה לקבוצה.",
      SelectField: "בחירה של פריט אחד מרשימה של שמות, ב־select רגיל: תווית מעל, אפשרות \"לא נבחר\" ראשונה אם צריך, ושורת עזר מתחת. חשבון, ספק. עם wide הרשימה ממלאת את הרוחב, כמו שדה טקסט שלצידה.",
      PercentField: "שדה מספר לאחוז: שיעור שנתי אלא אם unit אומר אחרת, ומשפט הטווח הרגיל (0 עד 100, או הטווח שניתן).",
      Marker: "סמן שנגררים אותו על ציר של תרשים: לחיצה בכל מקום בשטח מזיזה אותו, וגם מקשי החצים. Marker הוא המחוון הבלתי נראה; MarkerMark הוא מה שהתרשים מצייר. LaneLabel הוא שם של פס על הנתיב: כשהסמן עומד עליו הוא זז לקצה השני של הפס או לצד הסמן.",
      StepTag: "תגית אפורה על סולם מסודר (1 עד 4), עם אייקון ומילה תמיד: כמה מהר הכסף חוזר, מ״בכל רגע״ עד ״בסוף השנה״. רק האייקון צבעוני, מטורקיז לאדום, כך שהתגית לא נקראת כדגל.",
      TableCols: "רוחב קבוע לכל עמודה בטבלה, במחשב ובטלפון, כדי שמספר שמשתנה לא יזיז עמודה. רוחב ב־rem לעמודה שהתוכן הארוך ביותר שלה ידוע, auto לעמודות שחולקות את השאר. עמודה שהטלפון משמיט מקבלת רוחב 0 בטלפון, והתאים שלה את PHONE_GONE, כך שהיא יוצאת מהטבלה כולה. כל טבלה באתר בנויה עליו.",
      CompareTable: "טבלה של כמה אפשרויות עם גרף קטן בתאים: עמודות עם כותרת אומרות מה משווים, ועמודה בתא (ValueBar) מאפשרת להשוות לפני שקוראים. בטלפון השם בשורה משלו והתאים מתחתיו. ValueBar: מספר ועמודה מתחתיו, באותו סולם בכל השורות; טווח הוא חלק מלא וחלק מפוספס.",
      ProseList: "נקודות בתוך טקסט של מדריך, בגודל הגוף, אחרי משפט שמוביל אליהן.",
      PointList: "נקודות בהסבר של מדריך שלכל אחת יש שם: כותרת קצרה ומשפטים מתחתיה, כל אחת בכרטיס, אחת מתחת לשנייה. בלי סדר, או צעדים לפי הסדר, כל אחד עם המספר שלו, או זוגות: הרבה נקודות קצרות, שתיים זו לצד זו כשיש מקום.",
      DotStrip: "הערכים של הרבה פריטים על סולם אחד: נקודה לכל פריט, נקודות קרובות זו מעל זו, הנמוך והגבוה בשמם, וכלל מעל הסולם: קווים מקווקווים בגבולות שהוא קובע, או רק המילים שלו. הקשה או עכבר בכל מקום בשטח בוחרים את הנקודה הקרובה, והמקשים מגיעים לכל נקודה.",
      FactList: "העובדות המעטות שהכי חשוב לדעת במדריך למתחילים: המשפט הראשון של כל אחת מודגש, ואחריו משפט או שניים רגילים. זו לצד זו כשיש מקום, אחת מתחת לשנייה בטלפון.",
      NoteList: "ההערות שמתחת לתרשים, נקודה לכל הערה: מה המספר לא כולל, מאיפה ריבית מגיעה. אף פעם לא משפט אחד ארוך.",
      GainBars: "שני סכומים כעמודות מאותה נקודת התחלה, וההפרש כסוגר עם מספר משלו (אף פעם לא עמודה שלישית).",
      ChartLegend: "שלושת החלקים סביב כל תרשים: מה כל סימן אומר, הערכים בשנה שמצביעים עליה, ואותם מספרים כטבלה.",
      NameList: "פתיח ואחריו השמות שהוא עוסק בהם, כל אחד קישור לעמוד שלו או כפתור שפותח אותו: ״תלוי בחברה״ כשכל חברה קובעת לעצמה, ״לכל מה שמצאנו אצל״ מתחת לתנאי של חברה, הקרנות ששמרתם וחסרים בהן פרטים. רצוף: יכול לסגור משפט או לעמוד בשורה משלו.",
      RowArrow: "החץ בסוף שורה שפותחת עמוד אחר באתר, בצבע של קישור. חץ שפותח חלון באותו עמוד שייך לכפתור שלו, לא לזה.",
      ProductTableGroups: "רשימה ארוכה של מוצרים שמתחלקת לקבוצות (חברה, סוג השקעה): כותרת מעל כל קבוצה עם שורה של מספרים, כותרות עמודה שממיינות את הטבלה (SortHead, ו־aria-sort בעמודה), כותרת קבוצה שלחיצה עליה מקפלת את שורות הקבוצה (foldable), וכותרת שנשארת מתחת לכותרת האתר בזמן הגלילה (stickyHead) כל עוד הטבלה נכנסת ברוחבה. במחשב ובטלפון נבנית רק הפריסה שהמסך מציג.",
      ProductPhoneFold: "מוצר ברשימה ארוכה בטלפון (מסלולים תחת חברה): שורה אחת עם השם ומספר אחד עם המילה שלו. הקשה על השורה פותחת במקום את כל השאר, והשורה גדלה בהדרגה, כך שמה שמתחתיה זז בעדינות ומה שמעליה לא זז. המספר שבשורה שומר על ההקשה שלו ופותח את המקור.",
      SortHead: "כותרת עמודה שממיינת את הטבלה בלחיצה: מודגשת עם ▲ או ▼ כשהיא פעילה, ⇅ חלש כשלא. לחיצה ראשונה נותנת את הסדר הטבעי של העמודה והשנייה הופכת אותו. החץ במקום קבוע ורוחב המודגש נשמר, ולכן לחיצה לא מזיזה דבר.",
      MarkHold: "סימן קטן לפני מילים או אחריהן (אזהרה, מנעול, חץ של קישור, סימן שאלה) נצמד למילה שלידו, כדי שלא יעמוד לבד בשורה.",
      HouseAverageTerm: "מילים שפותחות את מה שבית ההשקעות או הבנק גבה בפועל בממוצע: כל סוג עמלה בשם קצר עם הנמוך והגבוה לפי גודל התיק, התקופה וקישור למחשבון העמלות של הבורסה. בעמוד העמלות, בשורה של מה שלא נכלל במחיר. לידיעה בלבד.",
      HouseAverageLine: "שורה שקטה מתחת למחיר מהמחירון: מה שבית ההשקעות או הבנק גבה בפועל בממוצע על סוג העמלה, מהנמוך לגבוה לפי גודל התיק, התקופה וקישור למחשבון העמלות של הבורסה. לידיעה בלבד: שום חישוב לא קורא אותה.",
      SourcedTag: "תגית קצרה על חברה שמקור עומד מאחוריה, כמו ״בטלפון בלבד״ ליד בית השקעות שמוכר סוג קרן רק בטלפון. הקשה פותחת את המקור, כמו בכל מספר. התגית לא משנה אף מספר, ושטח המגע שלה בגובה 44 פיקסלים בלי להגדיל את השורה.",
      Formula: "נוסחה בכתב מתמטי, עם מקרא שאומר מה כל סימן בה: בכרטיס של נוסחה שמסמך שיטת החישוב כותב כך, במקום קישור למסמך. בכרטיס של מספר מחושב: השורה של המספר עם הערכים שלו, או השורות של הפרש או של סכום.",
      CatchMark: "סימן אחרי מספר שהאתר חישב, רק כשיש בו משהו שצריך לדעת, לפי הסוג: כוכבית אפורה להנחה שהחישוב נשען עליה, גל בצבע זהירות למשהו לא ודאי (קריאה של האתר, או משהו שלא ידוע), ושעון אפור לתאריך. למספר שיש בו כמה סוגים יש סימן אחד: הגל, ובלעדיו הכוכבית, ובלעדיה השעון. הגיליון אומר כל סוג תחת תווית משלו, עם הסימן והמילים. מספר מחושב בלי סימן הוא טקסט רגיל, ולא נפתח. הסימן צמוד לספרה האחרונה ולא יורד לשורה לבד. מה שנכון לכל המספרים בעמודה או ברשימה נאמר פעם אחת, בסימן אחד בכותרת שלה. מספר שהמקור שלו מחייב שורה לידו נראה כמו מספר ממקור, ונפתח לגיליון עם המקור והשורה.",
      HelpMark: "סימן שאלה ליד כותרת או תווית, שפותח בהקשה את כרטיס המונח ממילון המונחים, עם המקור, או הסבר קצר משלו: רק במקום שהוא מוסיף משהו שהכותרת לא אומרת.",
      TabCards: "שאלות בכרטיסים בשורה, ולוח אחד פתוח מתחתיהן: בכל כרטיס השאלה, התשובה בכמה מילים ושורה מתחתיה, והכרטיס כולו הוא הלשונית. התשובה מילים פשוטות, והמספר שבה נפתח מתוך הלוח. הכרטיס הפתוח במסגרת בצבע הפעולה, עם חץ קטן אל הלוח, ובמסך צר עם מילה שאומרת שהוא פתוח. החצים במקלדת עוברים בין הכרטיסים. כל לוח נפתח בשורה קטנה בצבע הפעולה ובמסקנה שלו (PanelHead).",
      TabStrip: "לשוניות בתוך עמוד שמחליפות חלק אחד שלו לתצוגה משלה, עם תוכן מסוג אחר, בלי לעזוב אותו (בחיפוש בעמוד החוקים והכללים: מה כתוב בחוק, ומה כתבו החברות): כל לשונית היא כפתור עם מספר השורות שבה, והחצים במקלדת עוברים ביניהן. בחירה שרק מצמצמת רשימה אחת היא ChoiceChips עם counts.",
      InlineSelect: "בחירה שיושבת בשורה של פקדים אחרים (הסינון בסוף שורת הלשוניות בחיפוש): התווית והבחירה בתוך רשימה נפתחת אחת, בלי מסגרת של שדה. labelHidden: התווית רק לקורא מסך, כשהמילים שסביבה כבר אומרות מה בוחרים.",
      ListRow: "שורה קומפקטית ברשימה שכל פריט בה נפתח במלואו לידה או במסך משלו: כותרת, שורה עמומה שנשמטת בטלפון, תגיות, מקור ומזהה בסוף. כל השורה היא כפתור, והנבחרת מסומנת ברקע ובפס בתחילתה. שורות תחת שם משלהן, שלא בוחרים בו (בית השקעות מעל התוכניות שלו), מוזחות מתחתיו, ושורה עמומה שלהן נשארת גם בטלפון.",
      ChooseRow: "שורה שבוחרת משהו בעמוד (מסנן) ונגמרת בחץ שמוביל למקום אחר. כל השורה היא כפתור שנלחץ ושוב משחרר, והמספרים בשורה העמומה והחץ שומרים על הלחיצה שלהם. הנבחרת ברקע ובפס בתחילתה, ושורה מעומעמת נשארת במקומה.",
      SideNav: "רשימה בצד של עמוד שמראה חלק אחד בכל פעם (עמוד חברה: סקירה, ואז כל מוצר). כל פריט הוא קישור עם הכתובת שלו, כך שקישור וכפתור חזרה עובדים. הנבחר ברקע ובפס בתחילתו, כמו ListRow, והחלקים שלו נפתחים מתחתיו כקישורים בתוך העמוד. מ־1024 פיקסלים הרשימה ליד התוכן בכל רוחב ונשארת במקום כשגוללים; טבלה רחבה מהמקום שלידה נגללת הצידה בתוך הכרטיס שלה. מתחת ל־1024 פיקסלים הרשימה היא שורה אחת שאומרת מה מוצג ופותחת אותה.",
      GoLink: "קישור בתוך האתר שממשיך הלאה, בסוף חלק: המילים בצבע הקישור וחץ אחריהן, צמוד למילה האחרונה.",
      LinkCards: "עמודים באתר שמעמיקים מעבר לעמוד, כל אחד כרטיס שכולו הקישור: שם העמוד ושורה על מה שיש בו.",
      TextLink: "קישור לעמוד באתר, במראה אחד בכל האתר: בצבע הקישור, עם קו תחתון כשהעכבר עליו. inline בתוך טקסט רץ, בגודל הטקסט ובלי שטח מגע משלו. line בשורה משלו או בין פקדים, עם שטח מגע של 44 פיקסלים.",
      GoRow: "שורה שפותחת עמוד אחר, בעמודה צרה (הדרכים פנימה בעמוד הראשי): שם, שורה עמומה שאומרת על מה העמוד עונה, וחץ. כל השורה היא קישור, ומספר בשורה שומר על הלחיצה שלו.",
      OpenRow: "שורה שפותחת חלק אחר של העמוד או עמוד אחר (הסקירה של בנק): שם, כמה, עובדה אחת מתחת לתווית קטנה, תאריך וחץ, בעמודות. כל השורה היא קישור, והמספרים בה שומרים על הלחיצה שלהם.",
      SharedFacts: "מה שנכון לכל השורות בטבלה, פעם אחת מעליה במקום בכל שורה. עובדה שנכונה רק לחלק מהשורות נשארת בשורות שלה.",
      FigureLines: "מספרים קטנים זה מתחת לזה, כל אחד בשורה אחת עם תווית בתחילתה (הריביות של פיקדון לפי סכום, בשורה בטלפון). שורה שבחירה במקום אחר מניחה בצד מתעמעמת במקומה.",
      ProductTableBand: "כותרת מעל כמה עמודות סמוכות (״ריבית בשנה, לפי סכום ההפקדה״), כותרת אחת מעל שתי עמודות שכל אחת מהן אומרת מתחתיה רק את שלה (״תשואת עבר״ מעל ״3 שנים״ ו״5 שנים״), עמודה מעומעמת במקומה כשבחירה בעמוד מניחה אותה בצד, ופרטים של שורה שנפתחים מתחתיה בכפתור בסוף השורה, עם סימן למה שיש בהם (הערה של הבנק, ספק). טבלה רחבה מהכרטיס שלה נגללת הצידה בתוכו, והעמודה הראשונה נשארת במקומה.",
      PageTabs: "לשוניות בראש עמוד שהוא אחת מכמה תצוגות של אותו נושא (לפי חברה, לפי מוצר): כל לשונית היא עמוד משלה, ולכן קישור; הנוכחית מסומנת בקו תחתון וב־aria-current.",
      DepositWords: "המספרים של פיקדון במילים, אותו דבר בכל עמוד שמראה פיקדון: העוגן והמרווח של ריבית משתנה (\"פריים פחות 1.5\", AnchorSpread) והסכומים שהבנק מקבל (AmountRange). כל מספר עובר דרך רכיב המקור.",
      TrackCells: "מה שהתאים של מסלול מכילים, לכל רשימת מסלולים: שני ממוצעי דמי הניהול של הרשות (TrackFeeLines, FeeNum; תא ריק מסביר את עצמו כשלוחצים עליו), החשיפה למניות ולמט״ח, פס לכל אחת (ExposureCell) והתוויות שליד השם (TrackLabels). כל מספר עובר דרך רכיב המקור.",
      ProductTable: "רשימה של מוצרים מאותו סוג (מסלולים, קרנות): טבלה אחת במחשב ושורה לכל מוצר בטלפון, אף פעם לא ערימה של כרטיסים. הכותרת נושאת את המילים והתא את הערך; fit לעמודה ברוחב התוכן שלה (מספר, קישור, דמי ניהול), והשם מקבל את השאר. banner: שורת זהירות מעל שורות ששייכות יחד. ProductPhoneRow: שורה של מוצר בטלפון. ProductIdLink: המזהה הוא הקישור החוצה (מספר הקרן למאיה), עם אייקון קישור חיצוני. ProductFigures: מספרים, כל אחד עם המילה שלו, אחד מתחת לשני בתא ובשורה אחת בטלפון.",
      CostStack: "עלות אחת מפורקת לחלקיה, בפס אחד: כל חלק בגוון שלו, אורך הפס הוא הסכום על קנה מידה משותף. פסים להשוואה מציירים זה מעל זה. סכום שעובר את קנה המידה נחתך בקצה עם סימן שבירה. כשמספר משתנה, הרוחב של כל חלק והסכום שכתוב בו מחליקים לערך החדש, וחלק שיורד לאפס מצטמק עד שהוא נעלם בלי לעזוב את מקומו. הצבעה על חלק, או הקשה עליו בטלפון, מראה את שמו, הסכום, החלק מהפס ומאיפה בא המחיר שלו.",
      PeriodBars: "בחירה של תקופה אחת, מצוירת כתרשים עמודות: כל עמודה כולה כפתור אחד, ובה המספר, העמודה, שם התקופה ומי משלם. כל העמודות על סולם אחד מאפס, בלי קווי רשת ובלי ציר, כי כל עמודה נושאת את המספר שלה. הנבחרת במסגרת וברקע, השם שלה במילוי. עמודה בלי מספר כותבת ״אין״ ואפשר לבחור גם אותה. בטלפון השמות מתקצרים ושם הבנק יורד.",
      MeterBar: "פס דק של חלק מ־0 עד 100% ליד המספר שלו בשורת טבלה: החשיפה של מסלול למניות ולמט״ח, בצבע של כל אחת. כל הפסים ברשימה באותו אורך, כך שהעין עוברת לאורך העמודה. ריק ב־0, מלא מעל 100%. המספר נושא את המשמעות, והפס רק לעין.",
      FigureField: "מספר שמקלידים במקום שבו הוא עומד, כמו אחוז של עמלה בשורה שלה. התיבה במצב של המספר: מה שהאדם הקליד בדיו ובמסגרת כחולות, בלי רקע כחול, מה שמולא מתעריפון או ממסלול עם קו אפור, ולחיצה עליו פותחת מתחתיו הערה מאיפה הוא, עם קישור למקור. שדה רשות שלא מולא עם מסגרת מקווקוות.",
      MonthField: "חודש ושנה באותה תיבה של FigureField, עם סימן של לוח שנה. לחיצה על התיבה פותחת לידה את השנה ואת שנים־עשר החודשים שלה (MonthPicker), ובחירה בחודש שומרת אותו. אפשר גם להקליד, כמו 03.2027: נשמר כשיוצאים מהשדה או לוחצים Enter, ושדה רשות שמרוקנים נמחק. חודש שהעמוד לא מקבל מופיע מחוק ואי אפשר לבחור בו, וחודש כזה שמקלידים נדחה, והסיבה כתובה מתחת לתיבה.",
      TypedPlain: "עוטף סיכום שעומד ליד התיבות שהמספרים הוקלדו בהן: מספר שהאדם הקליד נקרא בו כמילים רגילות, בלי הכחול ובלי לחיצה, כי התיבה לידו כבר מראה של מי הוא. מספר מחושב שומר על הקו המנוקד, ומספר ממקור על הקו האפור.",
      Step: "שלב בעמוד שבונים בו משהו לפי סדר: מספר בעיגול, או סימן וי כשהשלב הושלם, הכותרת, מה נבחר, והדרך לשנות בסוף השורה. קו דק בין השלבים.",
      NeedList: "מה החישוב צריך, בזמן שממלאים טופס: כל פריט עם סימן של המצב שלו בצבע שלו, ומתחת לפריט שלא הושלם מילה שאומרת את המצב ומה הוא משאיר: חסר, ולכן אין תוצאה; חסר שאפשר להשלים, עם הדרך למקום שבו משלימים אותו, והתוצאה בלעדיו עד אז; או לא נכלל, והתוצאה בלעדיו. מתחת לפריט שהושלם יכולות להופיע כמה מילים על מה שהוא נשען עליו.",
      NeedBar: "התחתית של טופס בקופסה צרה, שנשארת למטה בזמן הגלילה: איפה החישוב עומד בכמה מילים, כפתור שפותח מעליה את מה שהחישוב צריך, והפעולה היחידה של הטופס.",
      StepStrip: "השלבים אחרי שנעשו, בשורה אחת מעל מה שנבנה בהם, כשכמעט לא חוזרים לשנות אותם: השם של כל שלב ומה נבחר, נקודה, והדרך לשנות. מתחת לשורה מה ששלב פותח כדי לשנות אותו או מה שנאמר על הבחירה, צמוד אליה. כשאין מקום, השורה נשברת.",
      ShareChart: "מה משהו עולה באחוזים מסכום, והסכום על ציר לוגריתמי. העקומה היא קו אחד (מה עולה פעולה אחת) או שכבות זו על זו מאפס והסכום שלהן כקו מעליהן (מה עולה שנה של החזקה), עם שם של כל קבוצת שכבות בתוך אחת השכבות שלה, איפה שיש לשם מקום שלם. מעל הגרף אזורים עם השם שלהם, ובסכומים שבהם העלות משנה התנהגות נקודות עם המילים שלהן צמודות אליהן, בלי קו מחבר. כשהעקומה יוצאת מראש הציר, הערך שלה בתחילת הציר כתוב מעל ציר הערכים. נקודה שגוררים קוראת סכום אחד; בלעדיה המצביע קורא את הסכום שמתחתיו, הקשה בטלפון, וגרירה בעכבר בוחרת טווח להתקרב אליו.",
      AmountLanes: "הרצועות מתחת לגרף לפי גודל, על אותו ציר: רצועה לכל עמלה, והחלקים שלה לאורך הסכומים עם המילים שלהם בתוכם, כשהן נכנסות. חלק צר מדי למילים שלו כותב אותן מתחת לרצועה, באמצע החלק או צמוד לקצה הרצועה, עם קו קטן בצבע של העמלה. עמלה שהמחיר שלה זהה בכל סכום היא קו שקט אחד עד השם והמחיר שלה. הסכום שבקריאה עובר דרך הרצועות כקו, והחלק שמחזיק אותו מודגש; הקשה על חלק מעבירה את הקריאה אליו.",
      RangeFields: "הטווח של גרף בשתי תיבות: ״מ־ … עד … ₪״. כל תיבה מקבלת את הסכום כשיוצאים ממנה או ב־Enter, אף פעם לא תוך כדי הקלדה. כשהטווח של הקורא, הסכומים בכחול ולידם כפתור חזרה לטווח שבפתיחה.",
      PeriodTrack: "התקופות של עסקה כתחנות על קו אחד, תחנה בתחילת כל עמודה: התחנה של התקופה שבה נמצאים היום מלאה, והקו של התקופה הזאת מודגש. עמודה של תקופה שמשהו משתנה בה רחבה יותר מעמודה שיש בה רק מילים. לא כפתור.",
      ShareStack: "גרף לפי גודל והרצועות שמתחתיו על אותו ציר, והסכום שבקריאה כקו אחד רציף מראש הגרף ועד הרצועה האחרונה.",
      AddLine: "שורה שקטה מתחת לרשימה שהאדם בונה: מסגרת מקווקוות, פלוס ושבב קטן לכל דבר שאפשר להוסיף. הרגילים קודם בדיו מלאה, הנדירים אחריהם בדיו מעומעמת. המקום היחיד בעמוד שמדבר על מה שחסר.",
      Stretch: "שתי רשימות משני צדי סרגל של כסף: חשבון הוא קטע בסרגל, מהקרן היקרה בו עד הזולה, וקרן היא נקודה בקטע של החשבון שנבחר. השורה של החשבון שנבחר נפתחת אל הקטע שלו, פס על הסרגל, והפס נפתח אל רשימת הקרנות, עם קו ישר מהנקודה של כל קרן לשורה שלה. הזוג שנבחר הוא נקודה אחת בקטע, וקו ישר עולה ממנה אל מה שמעליה. הכול נמדד מהמקום של השורות, מחדש בכל שינוי. StretchBar: עותק קטן של הסרגל ליד שורה, באותו סולם לכל השורות, עם הקטע של השורה, ונקודה כשהשורה היא קרן. שורות הרשימות בסגנון line: שורה אחת, בלי עיגול בחירה, 32 פיקסלים זו מזו עם עכבר ולפחות 44 במגע ומתחת ל־1280 פיקסלים.",
      PickList: "רשימה שבוחרים בה שורה אחת: כל שורה היא כפתור בחירה, והשורה הנבחרת צבועה עם פס בתחילתה, או, בשורות של שורה אחת ליד סרגל, צבועה וממוסגרת בצבע של מה שבוחרים בה. שורה שאי אפשר לחשב נשארת ברשימה, מעומעמת; לא מסננים אותה החוצה. כותרת קבוצה יכולה לעמוד מעל שורה, ואותה לא בוחרים.",
      PairBars: "שתי עמודות לכל שנה מאפס, השנים משמאל לימין והמספר בקצה כל עמודה. לכל סדרה גוון משלה, ומקרא לצד הגרף.",
      StepBars: "כמה עמודות מאפס, משמאל לימין לפי הסדר של הסיפור, המספר מעל כל עמודה והשם מתחתיה. עמודה שהסיפור מציב בצד, מה שהיה קורה לעומת מה שקרה, בגוון ניטרלי, והשם שלה אומר את זה.",
      FixedTable: "טבלה שרוחב העמודות שלה קבוע, ולכן שום דבר לא זז כשמספר משתנה. אפשר להסתיר בטלפון עמודה שאינה הכרחית.",
      StatTile: "מספר גדול במסגרת משלו, עם שם מעליו ומשפט מתחתיו. שורה של שלושה מציגה את עיקרי הגוש.",
      Glide: "איך גרף זז כשהמספרים שלו משתנים: הקו, הציר והתוויות נעים מהמקום שבו הם עומדים עכשיו, בלי קפיצות ובלי חזרה אחורה, גם כשהמחוון ממשיך לזוז.",
      YearZoom: "איך גרף עם ציר שנים מגיב לעכבר ולאצבע: הצבעה על שנה מציגה את הערכים שלה, ולחיצה או הקשה נועלת אותה. במחשב, גרירה מקרבת לטווח של שנים. בטלפון אין קירוב, כדי לא להפריע לגלילה.",
      YearBars: "ערך לכל שנה כעמודה מאפס, השנים משמאל לימין והמספר בקצה כל עמודה. גוון ניטרלי אחד: זו סדרה אחת.",
      LabelChip: "מה המוצר הוא או עושה, במילה או שתיים ואייקון: איך הקרן עוקבת אחרי המדד, אם היא מחלקת, המטבע. הקשה פותחת דף אחד לעמוד (LabelSheetHost) עם ההסבר והחוקים. סוג הוא תווית, לא עמודה. LabelRow: שורה של תוויות. LabelReasons: כל תווית עם שורה קצרה שאומרת למה היא שם.",
      GroupPrices: "מחירים לקבוצות לצד דירוג, אף פעם לא בתוכו: שורה לכל מחיר בשלוש עמודות: מי, מה זול יותר, עד מתי. קבוצות עם אותו מחיר הן שורה אחת. בעמוד של בית ההשקעות, עם המקום שבו כל אחת כתובה.",
      DocLink: "קישור החוצה למסמך שבו כתובים מילה או מספר: עמוד בתעריפון, תקנון של מבצע, הדף שבו נראה פרסום. נפתח בלשונית חדשה ומסתיים בחץ החוצה.",
      DateSpanText: "התאריך ליד מספרים מכמה רשומות: הישן והחדש ביניהם, ותאריך אחד כשכולן מאותו יום. כך רשימה שנקראה בכמה ימים לא נראית כאילו נקראה כולה ביום האחרון.",
      When: "תאריך בתוך טקסט: יום משמאל לימין, וחודש שמסמך מדפיס לבד במילים, בלי יום שהאתר המציא. המילים שלפניו נשארות איתו בשורה, ו״מ־״ או ״ב־״ לפני שם של חודש נכתבים צמודים: ״מנובמבר 2025״.",
      TariffDate: "שורת התאריך של תעריפון: מה שהמסמך עצמו מדפיס, בצבע רגיל. תאריך אחד לכל המסמך, תאריך של החלק שהאתר קורא, גרסה, תאריך שהודפס בטעות כמו שהוא, או שאין תאריך מודפס ומתי האתר בדק. מתחת לכותרת שכבר אומרת ״תעריפון״ המילה לא חוזרת.",
      ConditionBand: "הראש של עמלה שהמחיר שלה משתנה לפי דבר אחד עד שלושה (מה קונים, הערוץ, המסלול, גודל הפעולה): ״המחיר משתנה לפי״ והדברים, כל דבר כפתור עם חץ שפותח את התפריט שלו, גם כשהעמלה סגורה. בתפריט אפשר להפסיק להבחין לפיו, ואין פח לידו. הוא בראש פס צהוב, והמקרים בתוך הפס: טבלה במחשב, וכשהמקרים נקראים כשורות (בטלפון, או יותר מחמישה מקרים) שורה לכל מקרה, התנאי במילים מעל החלקים, ״בכל …״ חלש יותר, ״שלכם״ ליד המסלול של האדם. טבלה של שני דברים נקראת בקבוצה לכל ערך של הדבר הראשון. מקרים שאינם של האדם מקופלים לשורה אחת. מקרה אחד פתוח: מסגרת, ״נבחר״, הערכים שלו כמקומות לבחירה והחלקים עם התיבות שלהם.",
      CaseTable: "המקרים של עמלה לפי הצורה שלה. דבר אחד: כל מקרה הוא אריח בעמודה, הכותרת שלו מעל קו והמחיר כולו מתחתיו, חלק בכל שורה. המקרה הפתוח מוקף כולו. טווח הוא סולם עולה. המספרים בכותרות כתובים רגיל, כמו בתאים, והגבול של כל מדרגה נכתב במקומו רק כשהעמלה פתוחה. שני דברים: טבלה, הראשון בצד והשני למעלה, בפינה מעל שמות השורות שמות שני הדברים, מופרדים בקו אלכסוני (של העמודות מעליו, של השורות מתחתיו), כל מקרה אריח, וקו עדין בין שמות השורות בלבד; מקרה שחל בכל ערך של השני תופס את כל השורה. דבר שלישי הוא מתג מעל הטבלה. בטבלה של שני דברים, חלק שזהה בכמה מקרים סמוכים הוא אריח אחד שנמתח עליהם, מתחת לאריחים של השורה. חלק שזהה בכל המקרים של העמלה, ואינו המחיר עצמו, יוצא מהטבלה ועומד פעם אחת מעל הפס, תא לכל חלק, ואחריו הכפתור ״חלק לכל המקרים״, שפותח את ארגז הכלים על כל המקרים יחד. פלוס מתחת לשורה בטבלה של שני דברים פותח אותו על המקרים של השורה, וכל מקרה שהוא מוסיף להם מוקף. כשהמקרים מוצגים כשורות, מחיר שזהה בכולם נאמר פעם אחת מעליהם. ההוספה היא פלוס ליד הכותרות: אחרי האריחים פלוס בלי מסגרת, בגובה הכותרות; בטבלה של שני דברים אותו פלוס בסוף שורת הכותרות של העמודות ומתחת לכותרות של השורות; ובין שתי כותרות כשהעכבר עומד על הקו ביניהן, ואז מה שנוסף נכנס בדיוק שם. מקום ריק בטבלה נשאר מקום להוספה.",
      ChangeDivider: "מחיר שמשתנה עם הזמן: המחירים של העמלה זה מתחת לזה לפי הזמן, ובין שניים קו צהוב לכל הרוחב עם ״מ־״ והחודש שהמחיר הבא מתחיל בו, שאפשר לשנות במקום, ופח שמוריד את השינוי. שינוי שנוסף מארגז הכלים מופיע כקו בתחתית המחירים, עם תיבת חודש ריקה, והחודש שבוחרים קובע איזה מחיר מתחלק בו. חודש שהמחיר כבר משתנה בו נדחה בתיבה. כשמחזיקים את ״התאריך״ והמכירה מתומחרת בנפרד, הקו מופיע קודם, חיוור ובמסגרת מקווקוות, בסוף המחירים בקנייה ובסוף המחירים במכירה, והקשה על אחד מהם מוסיפה אותו שם. WhenRule: אותו קו צהוב והמילים באמצעו, גם במנוחה, בתא של טבלה ובשורה של עמלה: ״מינואר 2027״, המחיר הקודם מעליו והבא מתחתיו.",
      FeePalette: "העמלות שאפשר עוד להוסיף לעסקה, כשאף עמלה לא פתוחה: כרטיס לכל עמלה, הנקודה שלה, השם ושורה אחת על מה היא נגבית. הקשה מוסיפה אותה ופותחת אותה, ובמחשב אפשר גם לגרור אותה אל העסקה.",
      PartChip: "חלק של מחיר, לפי מה שהוא עושה למחיר: כמה גובים, מה יורד מהמחיר, מינימום ומקסימום, או כלל של הגבייה. במנוחה דק, וכולם באותו מראה ניטרלי: הסמל והמילה הראשונה אומרים מה החלק, כמו בתא של טבלה; המספר והיחידה שלו יחד, היחידה מימין למספר; המספרים במצב שלהם, כמו בכל מקום. PartEdit: אותו חלק בעריכה, ברוחב התוכן שלו, בצבע של הסוג שלו: פס בתחילתו, רקע עדין והמילה הראשונה בצבע, עם התיבות והבחירות שלו ומיד אחריהן פח להסרה. בטלפון, כשהתוכן לא נכנס בשורה, על כל הרוחב. סדר החלקים קבוע. כשכרטיס מארגז הכלים מוחזק או נגרר, החלק שהוא יוסיף מופיע קודם בדיוק במקום שבו יעמוד ובגודל שיהיה לו: אותו חלק, עם תיבה ריקה, אבל חיוור, בלי רקע, בלי צבע הסוג ובלי פח, ומסגרת דקה ומקווקוות סביבו. מתחת לעכבר, בפוקוס של המקלדת וכשכרטיס נגרר מעליו, המסגרת נעשית רציפה בצבע הפעולה והתוכן מתחזק מעט. כל החלק הוא כפתור אחד, והקשה עליו מוסיפה אותו לשם.",
      SlimFee: "עמלה שיש לה מחיר אחד: שורה אחת, הסמל שלה על משבצת בצבע שלה, השם והחלקים, ופס בצבע שלה לאורך הקצה העליון. הקשה פותחת אותה במקומה, כמו מקרה. FeeBlock: עמלה שהמחיר שלה משתנה: השם בשורה משלו, מתחתיו החלקים שזהים בכל המקרים, ומתחתם הפס של המקרים. בפינה של כל עמלה בעסקה יש מתג, ״בחישוב״ או ״לא בחישוב״; עמלה שלא בחישוב מעומעמת.",
      RemoveButton: "הפקד שמוריד משהו: פח, הסמל לבדו בעיגול, המילים שלו נאמרות ומופיעות כשמצביעים עליו. בטלפון 44 פיקסלים מכל צד. ✕ רק סוגר (חלונית, גיליון, תפריט); מה שמוריד חלק, מקרה, דבר שהמחיר משתנה לפיו או עמלה הוא תמיד הפח.",
      KnobButton: "כפתור ריבועי קטן שעומד בקצה של מה שהוא פועל עליו ולא תופס מקום: פלוס בסוף הכותרות או בין שתי כותרות, פלוס מתחת לשורה, איקס בסוף שורה של חלק, ושכפול ומחיקה ליד השם של עמלה. המילים שלו נשמעות ומופיעות כשמרחפים עליו, ואפשר ללחוץ עליו גם מעט מחוץ לריבוע.",
      Lift: "ידית (⋮⋮) מרימה ראש של עמודה או שורה, תא או חלק: בעכבר כשזזים, בטלפון בלחיצה ארוכה. ראש, תא, חלק או כרטיס של עמלה אפשר להרים בעכבר גם מכל מקום ריק בו או מהמילים שבו, לא ממספר או מכפתור. מה שהורם נע עם המצביע ומקומו נשאר ריק בקו מקווקו. כל מקום שמקבל אותו מסומן, וסל אדום מופיע רק בזמן ההרמה. הקשה על הידית פותחת תפריט שעושה את אותו הדבר מהמקלדת. את הקצה של תא אפשר לתפוס בכל מקום לאורכו (↔) ולמתוח את התא על מקום ריק או על מקרים שלידו, או להחזיר אותו, גם בחצים. מקרה שהתא נמתח עליו מקבל את מה שבתא במקום מה שהיה בו, וביטול אחד מחזיר את מה שהיה. הקשה על מספר בתא או בכרטיס סגור הופכת אותו לשדה במקומו.",
      DropZone: "גרירה של שבב אל מקום שמקבל אותו, במחשב בלבד: שבב שהקשה עליו כבר עושה משהו נגרר גם אל מקום בעמוד, והשחרור שם עושה מה שההקשה עושה, באותו מקום. בזמן הגרירה כל מקום שמקבל את השבב מוקף בצבע הפעולה, או מראה סימן משלו (מחיר של המקרה הפתוח מראה את החלק שיתווסף אליו, חיוור, במקום שבו יעמוד), ומקום שלא יקבל אותו לא מראה כלום. בטלפון נשארת ההקשה.",
      Toolbox: "החלקים שאפשר להוסיף למקרה הפתוח, בקבוצות לפי מה שהם עושים למחיר. הצבע של קבוצה רק בריבוע הקטן שלפני השם שלה; כל כרטיס פשוט, ״+״ והמילים שלו, ומספר שהוא מבקש נאמר במילים (״הנחה % מהמחיר״), שני כרטיסים בשורה. כרטיס מוסיף, ולא מחליף: כל דרך גבייה היא כרטיס רגיל, שאפשר להוסיף רק למחיר שלא גובה כלום (״חינם״). הכרטיס היחיד שמחליף הוא ״חינם״: אפשר לשים אותו רק על מחיר שגובה משהו, והוא הופך את המחיר לחינם, בלי הגבייה ובלי שאר החלקים שלו. הקשה על כרטיס שיש לו מקום אחד מוסיפה אותו לשם. לכרטיס שיש לו כמה מקומות ההקשה מחזיקה אותו: הוא מסומן ברקע ובמסגרת בצבע הפעולה, ובמקום השורה שמתחת לכותרת כתוב מה מוסיפים, עם ״ביטול״. בכל מקום שהוא יכול להגיע אליו מופיע החלק שיתווסף, חיוור, בדיוק במקום שבו יעמוד, והקשה עליו מוסיפה אותו לשם. במחשב אפשר גם לגרור כרטיס אל המקום שלו. חלק שכבר נמצא בכל מקום שמתאים לו מסומן ב־✓, במסגרת וברקע עדין בצבע הקבוצה, ולא נעלם. ״התאריך״, בסוף ״המחיר משתנה לפי״, הוא לא כרטיס בעמודה אלא הקו שהוא מוסיף, לכל רוחב הקבוצה. כרטיס שאי אפשר להוסיף חלש יותר, ומתחת לקבוצה כתוב למה. כשארגז הכלים פתוח על כמה מקרים יחד, אפשר להוסיף רק מה שיהיה אחרי זה זהה בכולם. בטלפון: לשונית קצרה בתחתית המסך, קבוצה אחת בכל פעם, והקבוצות כלשוניות שגוללות לצדדים. כשכרטיס מוחזק, הלשונית מתקפלת לידית ולשורה שאומרת מה מוסיפים, כדי שהמקומות שמעליה יישארו גלויים.",
      AskValues: "השאלה שעולה פעם אחת כשמוסיפים דבר שהמחיר משתנה לפיו: אילו ערכים יש בתעריפון, כבחירות שמסמנים, ״אחר״ בשם משלכם, משפט שאומר כמה מקרים יהיו, ו״להוסיף״ או ״ביטול״.",
      OnOffSwitch: "מתג שאומר במילה אם הדבר דלוק או כבוי, לא רק בצבע: העמלה בפינה של הכרטיס שלה, ״בחישוב״ או ״לא בחישוב״. הכפתור באותו רוחב בשני המצבים, כך שלחיצה לא מזיזה דבר לידו.",
      ValueMenus: "מה שנפתח כשמקישים על מקום של ערך במקרה הפתוח. TickMenu: רשימה לסימון, אפשר כמה, ושורה אחרונה לערך בשם משלכם. TrackMenu: שם המסלול כמו שהוא כתוב, ומתג ״זה המסלול שלי״. RangeMenu: ״עד״ או ״מעל״, המספר והיחידה, ושורה שאומרת מה המקרה שלפניו. ValueMenuSheet: הכרטיס שמחזיק אותם, ליד המקום במחשב ומלמטה בטלפון. ThingMenu: מה שנפתח כשמקישים על דבר בראש הפס בזמן שהעמלה פתוחה: הערכים שלו במקרים, ״להפסיק להבחין לפי …״, ושורה שאומרת מה יקרה למקרים.",
      ReadForBand: "השורה הראשונה של קריאת העסקה, בכחול של הפס: בשביל איזה מקרה קוראים, בחירה אחת לכל דבר שהעמלות משתנות לפיו, ושורה מתחת. עסקה בלי פס לא מראה אותה.",
      Sheet: "גיליון: מה שנפתח מעל העמוד, מלמטה בטלפון, ובמחשב באמצע המסך או ליד מה שפתח אותו. רואים גיליון אחד בכל פעם: מונח או כלל שמקישים עליו בתוך גיליון נפתחים במקומו, עם חץ שמחזיר אליו. חלון גדול שעובדים בו, כמו עורך העסקה, נשאר מאחורי גיליון שנפתח ממנו, כהה ובלי שאפשר ללחוץ עליו, וסגירת הגיליון מחזירה אליו כמו שהיה.",
      ClaimCheck: "טענה מהפרסום של חברה מול המסמך שמחייב אותה: העמלה והמסקנה במילים, ואז שני הצדדים במילים שלהם, כל אחד עם קישור למקום שבו הוא כתוב. ClaimList: כמה טענות זו אחר זו.",
    },
    sample: {
      labelReason: "כי עניתם איך הקרן עוקבת אחרי המדד.",
      /** The dot strip's example: made-up names and shares, not real data. */
      dotStrip: {
        names: ["חברה א", "חברה ב", "חברה ג", "חברה ד", "חברה ה", "חברה ו"],
        axis: "דוגמה: חשיפה למניות, כאחוז מהכסף",
        band: "השם מחייב 75% עד 120% במניות",
        help: "החשיפה כוללת חשיפה דרך נגזרים, ולכן יכולה לעבור 100%.",
        note: "הכלל לא קובע כמה במניות, רק כמה לפחות במניות ובאיגרות חוב יחד",
        longNote: "הרשימה לא קובעת כמה במניות, רק 75% לפחות באיגרות חוב, בהלוואות ובפיקדונות",
        after: "במניות",
        none: "געו בנקודה כדי לראות של מי היא.",
      },
      /** The step bars' example: made-up names and amounts in the order of one story, not real data. */
      stepBars: { names: ["דוגמה: בהתחלה", "אחרי שלב א", "אחרי שלב ב, אילו קרה"] },
      /** CatchMark's states: a made-up caveat, a made-up line a source's terms require, and the head of a column of figures. */
      caveat: { text: "החישוב לפי הריבית של היום, והיא יכולה להשתנות.", line: "החישוב לפי הריבית של היום, והיא יכולה להשתנות." },
      obligation: "מקור לדוגמה. האתר חישב מהנתונים שלו.",
      column: "דמי ניהול",
      /** The region map: three made-up options, its axes and its point. */
      regions: { a: "אפשרות א", b: "אפשרות ב", c: "אפשרות ג", x: "סכום היום (₪)", y: "הפקדה חודשית (₪)", mark: "הנקודה שלכם", edge: (name: string) => `בלי הפקדה חודשית: ${name}`, edgeSame: "בלי הפקדה חודשית: בערך אותו דבר", same: "בערך אותו דבר", samePair: (a: string, b: string) => `${andList([a, b])}: בערך אותו דבר`, point: (x: string, y: string) => `${x} היום, ${y} בחודש`, between: (lo: string, hi: string) => `בין ${lo} ל־${hi}`, home: "לחזור להתחלה" },
      /** The cases and parts (ConditionBand, PartChip, SlimFee, Toolbox, AskValues, the value menus, ReadForBand): a deal's words, made up. */
      cases: {
        trade: "עמלת קנייה ומכירה",
        fx: "המרת מטבע",
        custody: "דמי ניהול פיקדון ניירות ערך",
        fixed: "דמי חשבון קבועים",
        things: { what: "מה קונים", track: "המסלול", channel: "הערוץ", size: "גודל ההמרה", held: "מה מחזיקים", portfolio: "גודל התיק" },
        heldValues: { ta: "ניירות ערך בתל אביב, קרנות נאמנות", abroad: "ניירות ערך בחו״ל" },
        perCharge: "לכל חיוב",
        what: { ta: "ניירות ערך בתל אביב", mutual: "קרנות נאמנות מסורתיות", money: "קרנות כספיות", makam: "מק״מ", us: "ניירות ערך בחו״ל, בארה״ב", europe: "ניירות ערך בחו״ל, באירופה", world: "ניירות ערך בחו״ל, בשאר העולם", notUs: "ניירות ערך בחו״ל, מחוץ לארה״ב" },
        tracks: ["מסלול 1", "מסלול 2", "מסלול 3"],
        anyTrack: "בכל מסלול",
        anyChannel: "בכל ערוץ",
        /** The lift demo: a conversion's three steps, its rate's spoken name and what follows it, and the undo line's action. */
        liftSteps: { small: "עד 10 $", mid: "10 עד 100 $", big: "מעל 100 $" },
        liftRate: "שיעור ההמרה",
        liftPer: "לכל המרה",
        /** The button that opens the lift demo in a sheet. */
        liftInSheet: "לפתוח את העמלה בחלון",
        anySize: "בכל גודל",
        undo: "ביטול",
        channels: { branch: "בסניף", phone: "בטלפון", web: "באינטרנט ובאפליקציה", other: "ערוץ אחר" },
        /** A case row's spoken name: what a tap on it does. */
        open: (words: string) => `לפתוח את המקרה: ${words}`,
        openFee: (name: string) => `לפתוח את ${name}`,
        upTo: "עד",
        over: "מעל",
        toAction: "לפעולה",
        toConversion: "להמרה",
        inActionCurrency: "במטבע הפעולה",
        discount: "הנחה",
        ofPrice: "מהמחיר, גם על המינימום",
        andAlso: "ועוד",
        thirdParty: "עמלות של צד שלישי",
        noSum: "בלי סכום בתעריפון",
        unexecuted: "גם על הוראה שלא בוצעה",
        partial: "כל ביצוע חלקי בנפרד",
        saleApart: "מכירה במחיר אחר",
        offset: "מתקזזת מול עמלה אחרת",
        refund: "החזר",
        thirdPartyPart: "ועוד עמלה של צד שלישי",
        capWords: "מהפעולה",
        groups: { charge: "כמה גובים", off: "מה יורד מהמחיר", bound: "מינימום ומקסימום", when: "המחיר משתנה לפי", rule: "כללי הגבייה" },
        whenParts: { what: "מה קונים", track: "המסלול", channel: "הערוץ", action: "גודל הפעולה", portfolio: "גודל התיק", volume: "היקף המסחר בחודש", count: "מספר הפעולות בחודש", own: "תנאי משלכם" },
        fourth: "לעמלה יש כבר שלושה דברים שהמחיר משתנה לפיהם, וזה המספר הגדול ביותר.",
        target: "בחו״ל, בארה״ב · מסלול 1",
        ask: "לפי הערוץ: אילו ערוצים יש בתעריפון שלכם?",
        askNote: "כל מקרה יועתק לכל ערוץ שסימנתם, עם המחיר שלו. 2 מקרים יהיו 4.",
        tickTitle: "מה קונים במקרה הזה. אפשר לסמן כמה.",
        rangeTitle: "גודל ההמרה במקרה הזה",
        trackPicks: "המסלול",
        whatPicks: "מה קונים",
        readNote: "כל עמלה נקראת במקרה שבחרתם כאן. עמלה שמשתנה לפי גודל הפעולה נקראת בכל הגדלים, בגרף שלמטה.",
        menuOpen: "הערך של המקרה",
        /** ThingMenu: a thing of the band's head opened, its values in the cases, the action that drops it and what that does. */
        thingTitle: "המקרים מבחינים בין:",
        thingStop: "להפסיק להבחין לפי המסלול",
        thingAfter: "4 מקרים יהיו 2: מקרים שנבדלים רק בזה יאוחדו, במחיר של הראשון מהם.",
        thingOpen: "הדבר שהמחיר משתנה לפיו",
      },
      /** AbroadNote: three made-up countries, two with a product and one without. */
      abroad: {
        places: { a: "מדינה א׳", b: "מדינה ב׳", c: "מדינה ג׳" } as Readonly<Record<string, string>>,
        title: "במדינה א׳: תוכנית לדוגמה",
        titleB: "במדינה ב׳: חשבון לדוגמה",
        body: "משפט או שניים על המוצר, ועל ההבדל מהמוצר של העמוד.",
        none: "האתר לא מצא שם מוצר דומה. זה לא אומר שאין כזה.",
        heads: ["עובדה ראשונה", "עובדה שנייה", "עובדה שלישית"],
        said: "אין",
        publisher: "אתר לדוגמה",
      },
      /** FigureField: where a sourced figure is from, in the note a press on its box opens. */
      from: "מהתעריפון של בית השקעות לדוגמה.",
      /** LeftOutLine: a made-up house's left-out things, one that can change a price and two that are only listed. */
      leftOut: { house: "בית לדוגמה", what: "מסלול מחירים לדוגמה", what2: "עוד מחיר לדוגמה", why: "מחיר אחר למי שעושה הרבה פעולות. האתר מחשב לפי המחיר הרגיל.", doc: "תעריפון לדוגמה, עמוד 3", others: ["שירות לדוגמה", "עוד שירות לדוגמה"] },
      /** TabCards: three made-up questions, their answers and the panel's words. */
      tabCards: { label: "שאלות לדוגמה", questions: ["שאלה ראשונה לדוגמה?", "שאלה שנייה לדוגמה?", "שאלה שלישית לדוגמה?"], answers: ["תשובה לדוגמה", "עוד תשובה", "תשובה שלישית"], note: "שורה מתחת לתשובה, לדוגמה", open: "פתוח למטה", kicker: "שם הניתוח, לדוגמה", head: "המסקנה של הניתוח, לדוגמה", body: "כאן הניתוח של השאלה שנפתחה." },
      /** PhoneFold: what is chosen, the line's two words, the chips it folds. */
      /** ShareChart, AmountLanes and RangeFields: made-up fees of a cost against an amount, and the words around them. */
      amount: {
        a: "עמלה לדוגמה",
        b: "עמלה נוספת לדוגמה",
        x: "הסכום, לדוגמה (₪)",
        tip: (a: string) => `סכום של ${a}`,
        zones: { min: "מינימום", rate: "אחוז" },
        groups: { share: "אחוזים", fixed: "סכומים קבועים" },
        laneGroups: { share: "אחוזים, לדוגמה", fixed: "סכומים קבועים, לדוגמה" },
        crossSub: "נקודה לדוגמה",
        note: ["משפט לדוגמה,", "בשתי שורות"],
        point: "הסכום בגרף, לדוגמה",
        lanes: "מה קובע את המחיר, לדוגמה",
        parts: { min: "מינימום 20 ₪", rate: "0.2%", max: "מקסימום 500 ₪", held: "0.25% בשנה", short: "0.25%", per: ", בשנה" },
        price: "10 ₪ בחודש",
        /** A lane's "?" after its name. */
        help: { about: "העמלה הנוספת, לדוגמה", text: "הסבר קצר לדוגמה על מה שהמילים ברצועה מניחות." },
        range: { lead: "הסכומים בגרף:", from: "מ־", to: "עד", unit: "₪", reset: "חזרה לטווח שבפתיחה", hint: "אפשר גם לגרור על הגרף", fromName: "הסכום הקטן, לדוגמה", toName: "הסכום הגדול, לדוגמה" },
        over: (share: string, at: string) => `↑ ${share} ב־${at}`,
      },
      /** MenuPicker with words of its own on the button: the list's name and a count. */
      menuFace: "הרשימה שלכם · 3",
      phoneFold: { summary: "בחירה לדוגמה · עוד בחירה לדוגמה", more: "שינוי", less: "סגירה", chips: ["אפשרות א", "אפשרות ב", "אפשרות ג"] },
      /** keepTitleWhole: a document's title naming a fund, made up, with a Latin run and a quoted name ending in a number. */
      chipSentence: "לא נמצא מקור שאומר אם הפסד כזה מתקזז. שאלה פתוחה",
      /** Ruled: sentences whose words state the sample rule (a capital gains tax withheld at source), with the words that open it. */
      ruled: {
        before: "במכירת ניירות ערך הבנק או חבר הבורסה",
        words: "מנכים מס רווחי הון במקור",
        prefixBefore: "הבנק גובה את המס",
        prefixWords: "ניכוי במקור",
        several: "שיעור המס",
        severalAfter: "תלוי בסוג הנכס ובמי שמחזיק בו",
        severalName: "שיעור מס רווחי הון",
        beside: "על רווח של",
        besideMid: "גובים",
        /** A glossary row's name, so the sample term is one the site has. */
        besideTerm: "מס רווחי הון",
        besideAfter: "והבנק",
        besideWords: "מנכה אותו במקור",
        /** A glossary term and a sourced figure inside the words that state the rule: the words around them, before and between. */
        nestedWords: "מנכים",
        nestedMid: "במקור, גם מרווח של",
        termExplanation: "מס רווחי הון הוא המס על הרווח ממכירה של נכס, כמו נייר ערך. דוגמה לעיצוב בלבד.",
      },
      docTitle: 'קרן לדוגמה, דוח שנתי "קרן לדוגמה MSCI AC World (4A) ETF ת"א 35" (1234567), 31.12.2025',
      /** FormulaBlock's working states: the tracks a made-up company's assets in a product add up. */
      working: { tracks: ["מסלול כללי לדוגמה", "מסלול מניות לדוגמה", "מסלול אג״ח לדוגמה", "מסלול עוקב מדד לדוגמה", "מסלול שקלי לדוגמה", "מסלול לבני 50 עד 60 לדוגמה"] },
      receipt: { title: "קבלה לדוגמה", stubNames: "חשבון לדוגמה + קרן לדוגמה", paid: "הפקדתם", added: "צמיחה לדוגמה", tax: "מס רווחי הון לדוגמה", account: "החשבון: חשבון לדוגמה", accountLine: "עמלה לדוגמה", rate: "0.1% מכל פעולה (דוגמה)", fund: "הקרן: קרן לדוגמה", fundFee: "דמי ניהול לדוגמה", factTag: "תווית לדוגמה", factLink: "מסמך לדוגמה", factLine: "מנהל הקרן: חברה לדוגמה", inflation: "אינפלציה לדוגמה", left: "נשאר לכם", catch: "בהתחשב באינפלציה, אם הדולר לא זז מול השקל.", bar: "מה ירד בדרך, לדוגמה", underOne: "פחות מ־⁦1%⁩" },
      stretch: { accounts: "חשבונות לדוגמה", funds: "קרנות לדוגמה", upTo: "עד", less: "פחות", chosen: "נבחר", years: "10 שנים לדוגמה", none: "עוד אין קרן" },
      tile: { account: "החשבון", fund: "הקרן", name: "בית השקעות לדוגמה" },
      cost: { trade: "קנייה ומכירה", custody: "דמי משמרת", fixed: "דמי ניהול חשבון", fund: "דמי ניהול הקרן", tax: "מס רווחי הון", remainder: "תוספת משילוב עמלות החשבון", remainderAbout: "החלק הזה לא שייך לעמלה אחת: גם בלי אחת מעמלות החשבון הוא עדיין היה נגבה. שאר עמלות החשבון היו גובות אותו מהכסף שאותה עמלה כבר לא הייתה לוקחת, ומהצמיחה של הכסף הזה.", fromComputed: "חישוב של האתר", fromList: "מהתעריפון של בית השקעות לדוגמה", fromGroup: "מהמסמך של קבוצה לדוגמה", fromYours: "מה שהזנתם", states: { list: "התעריפון", group: "קבוצה", yours: "שלכם" } as Readonly<Record<string, string>>, stateLabel: "מחירים לדוגמה" },
      periods: ["יום", "שבוע", "חודש", "3 חודשים", "6 חודשים", "שנה", "שנתיים", "3 שנים"],
      periodsShort: ["יום", "שבוע", "חודש", "3 ח׳", "6 ח׳", "שנה", "שנתיים", "3 שנים"],
      periodsTiny: ["יום", "שבוע", "חודש", "3 ח׳", "6 ח׳", "שנה", "2 ש׳", "3 ש׳"],
      periodNone: "אין",
      periodLabel: "תקופת הפיקדון, לדוגמה",
      periodChosen: "נבחרה",
      periodNote: "בנק לדוגמה",
      periodGap: "רק משתנה",
      groups: {
        doc: "מסמך לדוגמה",
        quote: "המילים במסמך, לדוגמה",
        holdings: "ניירות ערך לדוגמה",
        holdingsFunds: "קרנות לדוגמה",
        cheaperA: "דמי ניהול 0.1% במקום 0.2% (דוגמה)",
        cheaperB: "4 ₪ לפעולה (דוגמה)",
        price: "מחיר לדוגמה",
        a: { name: "קבוצה ראשונה", who: "צעירים בגילאי 18 עד 25 (דוגמה)", whoShort: "צעירים בגילאי 18 עד 25 (דוגמה)", ends: "לא כתוב", endsShort: "לא כתוב" },
        b: { name: "קבוצה שנייה", who: "סטודנטים לדוגמה", whoShort: "סטודנטים לדוגמה", ends: "שנה מההצטרפות (דוגמה)", endsShort: "שנה (דוגמה)" },
        c: { name: "קבוצה שלישית", who: "לקוחות לדוגמה", whoShort: "לקוחות לדוגמה", ends: "לא כתוב", endsShort: "לא כתוב" },
      },
      claim: { claim: "ללא דמי משמרת (דוגמה)", binding: "דמי משמרת 0.1% לרבעון (דוגמה)", ad: "דף פרסום לדוגמה", doc: "תעריפון לדוגמה", terms: "תקנון מבצע לדוגמה" },
      tariffPart: "חלק ניירות הערך",
      whenLead: "תעריפון מ־",
      steps: ["בכל רגע", "תוך יום מסחר", "במועדים קבועים", "בסוף השנה"],
      products: { name: "שם", number: "מספר", link: "קישור", figure: "שיעור", note: "שורה שנייה קצרה", a: "מוצר ראשון", b: "מוצר שני", c: "מוצר שלישי", banner: "שורת זהירות מעל שתי שורות ששייכות יחד", go: "לעמוד" },
      compare: { product: "אפשרות", when: "מתי", rate: "ריבית שנתית", a: "אפשרות ראשונה", b: "אפשרות שנייה", c: "אפשרות שלישית", mine: "בעמוד", range: "טווח לדוגמה" },
      notes: ["הערה ראשונה: מה המספר לא כולל.", "הערה שנייה: מאיפה הריבית מגיעה."],
      /** FactList and LinkCards: made-up facts and pages. */
      facts: [
        { lead: "עובדה ראשונה.", body: "משפט רגיל שמסביר אותה." },
        { lead: "עובדה שנייה, קצת ארוכה יותר.", body: "משפט ראשון שמסביר אותה. ועוד משפט קצר." },
        { lead: "עובדה שלישית.", body: "משפט רגיל שמסביר אותה." },
      ],
      pageCards: [
        { title: "עמוד ראשון", line: "שורה על מה שיש בעמוד" },
        { title: "עמוד שני", line: "שורה ארוכה יותר על מה שיש בעמוד, שנשברת לשתי שורות" },
        { title: "עמוד שלישי", line: "שורה על מה שיש בעמוד" },
      ],
      dotLine: { site: "הנחות לדוגמה, לא תחזית", ret: "תשואה 5% בשנה, לדוגמה", today: "הסכומים בהתחשב באינפלציה" },
      list: { heading: "הרשימה שלכם", note: "הערה קטנה ליד הכותרת, שיורדת שורה כשאין מקום", items: ["ראשון", "שני", "שלישי"], longItem: "פריט עם שם ארוך מאוד כדי לראות איך השורה יורדת", add: "פריט נוסף", confirm: "למחוק את הפריט?", confirmBody: "הוא ייצא מהרשימה ולא יחזור.", yes: "מחיקה", no: "ביטול", rename: "שינוי השם", remove: "מחיקת הפריט", renameField: "שם הפריט", foot: "שורה מתחת לרשימה." },
      text: { label: "שם לדוגמה", isin: "ISIN לדוגמה", check: "סימון לדוגמה", group: "קבוצת שדות" },
      select: { label: "חשבון לדוגמה", none: "לא נבחר", options: [{ id: "a", name: "ראשון" }, { id: "b", name: "שני" }, { id: "c", name: "שלישי" }], help: "שורת עזר קצרה מתחת לשדה." },
      title: "כותרת לדוגמה",
      /** Section `under`: a line that belongs to the heading. */
      sectionUnder: "שורה ששייכת לכותרת, צמודה אליה",
      other: "אחר",
      otherField: "הערך שלכם",
      pickCard: "בחרו באפשרות הזאת",
      pickCardLink: "קישור בתוך הכרטיס",
      legendAfter: "הנחה לדוגמה",
      helpText: { head: "ריבית בשנה", text: "כך כל בנק פרסם את הריבית שלו. היא לא מגיעה לכל לקוח: כל בנק קובע תנאים." },
      /** The window demo: its button, its title, and a line repeated so it has something to scroll. */
      window: { open: "לפתוח חלון עבודה", title: "חלון עבודה לדוגמה", line: "שורה לדוגמה, כדי שיהיה בחלון מה לגלול." },
      lead: "שורת פתיחה קצרה שמסבירה מה יש בקבוצה.",
      body: "גוף הקבוצה: טקסט, רשימה או טבלה.",
      foldLabel: "הצגת הפרטים",
      foldHide: "הסתרת הפרטים",
      outer: "קופסה חיצונית",
      inner: "קופסה פנימית, סגורה",
      hello: "שלום",
      sentenceBefore: "אחרי",
      sentenceMid: "שנים הסכום יהיה",
      sentenceAfter: "ויישאר ככה, ראו",
      sentenceLink: "הסבר",
      outLink: "פתחו את הקרן ב־justETF ↗",
      paste: "מה כתוב בדף",
      pasted: "Xtrackers MSCI Europe UCITS ETF 1C | ISIN LU0274209237 | Total expense ratio 0.12% p.a. | Currency hedged No",
      pasteRead: "מולאו מהדף 3 שדות. בדקו אותם למטה.",
      option: ["א", "ב", "ג"],
      chip: ["אפשרות ראשונה", "אפשרות שנייה", "אפשרות שלישית", "אפשרות רביעית"],
      /** NeedList's item counted as a range. */
      needRange: "פריט שנכלל בשני קצוות",
      /** NeedList's item the person can fill elsewhere, and the way there. */
      needFill: "פריט שאפשר להשלים",
      needFillGo: "להשלים",
      /** NeedList's done item with a note on what it follows. */
      needDoneNote: "פריט שהושלם, עם מה שהוא נשען עליו",
      needDoneNoteText: "לפי המדד",
      field: "סכום לדוגמה",
      longTag: "של קרן לדוגמה בעלת שם ארוך מאוד, ועוד קרן לדוגמה עם שם ארוך",
      knobStep: "עוד צעד:",
      knobMost: "הכי משפיע",
      range: "שנים",
      percent: "אחוז לדוגמה",
      /** RangeField's money slider: its label, the state whose steps grow along the track, and an amount typed between its steps, its thumb at that amount's own place. */
      money: "סכום לדוגמה",
      moneySteps: "צעדים שגדלים עם הסכום",
      offStep: "סכום שהוקלד בין הצעדים",
      hint: "רמז קצר מתחת לשדה.",
      error: "הזינו מספר תקין.",
      stairsNow: "עכשיו",
      stairsStep: "שלב",
      seriesA: "מסלול א",
      seriesB: "מסלול ב",
      seriesC: "קו מנוקד: על תשואה שהוזנה",
      baselineDots: "קו נקודות: העו״ש, קו הבסיס בגרף ההשוואה",
      fee: "דמי ניהול",
      yearWord: "שנה",
      today: "היום",
      markerName: "סמן על ציר השנים",
      laneA: "פס ראשון: נעול",
      laneB: "פס שני: פתוח",
      barA: "אפשרות א",
      barB: "אפשרות ב",
      diff: "ההפרש",
      diffLine: "ההפרש: באפשרות א יש {gap} יותר",
      diffSame: "בשתי האפשרויות אותו סכום.",
      spanWords: { one: "נקרא מאתרי הבנקים ב־", from: "נקרא מאתרי הבנקים מ־", to: "עד " },
      reason: "אין עדיין נתון על הדמים המלאים של החשבון.",
      sourceLead: "מקור ההתחלה:",
      sourceItems: ["מה שהזנתם", "המטרה השמורה"],
      printed: "ללקוחות פרטיים ששכר של לפחות 3,000 ₪ נכנס לחשבון שלהם, עד 31.03.2026, בריבית של 2%.",
      doubt: "הבנק מפרסם 4 שיעורי ריבית, אחד לכל תקופה של 3 חודשים, ולא שיעור אחד לשנה.",
      depositTable: "טבלת הריביות של הבנק (דוגמה)",
      group: "לא דורגו",
      topic: "קרן השתלמות",
      rowA: "אפשרות ראשונה",
      rowB: "אפשרות שנייה",
      statLabels: ["אחרי הדמים", "בלי דמים", "העלות"],
      note: "הערה קצרה מתחת למספר",
      kv: ["דמי ניהול מצבירה", "דמי ניהול מהפקדה", "תקופת התחייבות"],
      cards: [
        { id: "a", label: "תקרת הפקדה", line: "השורה שמתחת לערך.", lead: "שורת רקע קטנה." },
        { id: "b", label: "פטור ממס", line: "עוד שורה." },
      ],
      companyLead: "תלוי בחברה",
      companies: ["חברה ראשונה", "חברה שנייה", "חברה שלישית"],
      /** `NameList` whose names are buttons: the saved funds that lack an answer, each opening its panel. */
      fundsLead: "חסרים פרטים בקרנות ששמרתם, ולכן הן לא ברשימה",
      funds: ["קרן ראשונה", "קרן שנייה"],
    },
  },
} as const;

/** What the guide visuals' range facts are, as their number sheets say it (moved from guide-signature-g2.server.ts). */
export const signatureFacts = {
  /** Beside an exchange rate worked out from the European Central Bank's reference rates (F-84), with their date ("23.10.2026"). */
  fxLabel: (date: string) => `מחושב משערי הייחוס של הבנק המרכזי האירופי, ${date}`,
  /** What the house named in a guide's own-account figure is: the one the site's parameters assume (P-05). */
  ownHouse: "בית ההשקעות שהפרמטרים של האתר מניחים לחשבון ניירות ערך",
  /** The regulator's monthly file a count of its tracks rests on (F-64); its value is the month, said as "ספטמבר 2026". */
  cmaFile: "הקובץ החודשי של רשות שוק ההון",
  /** A guide's count of the regulator's tracks of the product, without self-directed tracks (F-64). */
  trackCount: "כמה מסלולים, בלי מסלולים בניהול אישי, דיווחה הרשות בתקופה האחרונה עם דמי ניהול",
  trackCountAll: "כמה מסלולים, בלי מסלולים בניהול אישי, יש בקובץ של הרשות לתקופה האחרונה, עם דמי ניהול או בלי",
  /** A guide's count of the regulator's tracks that follow the index (F-67's rule 3). */
  indexTrackCount: "כמה מסלולים על המדד הזה דיווחה הרשות בתקופה האחרונה, עם דמי ניהול",
  /** An ECB reference rate among a cross rate's inputs (F-84): units of the currency, by its code, per one euro. */
  perEur: (code: string) => `${code} לאירו`,
  brokerWorst: "בית ההשקעות שהחשבון בו משאיר הכי מעט בתוכנית לדוגמה של האתר",
  brokerBest: "בית ההשקעות שהחשבון בו משאיר הכי הרבה בתוכנית לדוגמה של האתר",
  brokerCount: "כמה בנקים ובתי השקעות שהתעריפון שלהם נאסף ושהאתר מחשב בשבילם את החשבון",
} as const;
