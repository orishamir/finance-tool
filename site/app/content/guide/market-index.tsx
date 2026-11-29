// The index guide (an idea guide, D122 and D123): what an index is, how it is built, the indices that are not of shares, the ways to
// measure one and how to invest in one; then its facts and the pages that go deeper. Every sentence that states a rule carries it (Ruled,
// D116), each rule once in a paragraph or a list item; every figure is a Num, from its rule record (a figure the records do not hold fails
// the build) or, for the worked examples, from method F-134, whose examples they are.
import type { IdeaGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { indexContribution, pointsAsChange } from "@finance-tool/engine";
import { guideIndex } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { PointList } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { emptyFilters, filtersToSearch } from "../../lib/rules-filter";
import { guideListPath, guidePath, INDICES_PATH, rulesPath } from "../../lib/site-paths";

const N = ({ v, prefix, display }: { v: SiteValue; prefix?: string; display?: string }) => <Num value={v} {...(prefix ? { prefix } : {})} {...(display ? { display } : {})} />;

/**
 * How many times a year, in the words the sentence uses ("ארבע פעמים", "פעמיים"). A count the words do not hold would print a number no
 * Num carries, so it fails the build instead: the sentence is then rewritten for the new count.
 */
const timesWords: Record<number, string> = { 2: "פעמיים", 4: "ארבע" };
const times = (v: SiteValue, what: string): string => {
  const words = timesWords[Number(v.value)];
  if (!words) throw new Error(`market-index: ${what} is ${String(v.value)} a year, which the sentence has no words for`);
  return words;
};

/** A number that is a sentence's own result of a worked example: it must be the one the example's own numbers give, or the build fails. */
const sure = (n: number | null, what: string): number => {
  if (n === null) throw new Error(`market-index: ${what} has no value`);
  return n;
};

export const content: IdeaGuideContent = {
  explain: ({ figure, example }) => {
    const weight = 5;
    const change = 2;
    const parameterUpdates = figure("ETF-35", "parameter_updates_per_year");
    const compositionUpdates = figure("ETF-35", "composition_updates_per_year");
    return (
      <>
        <p>
          מדד הוא רשימה של <Term id="נייר ערך">ניירות ערך</Term> <Ruled id="ETF-83">שיש להם משהו משותף, יחד עם כלל שקובע כמה כל אחד מהם שוקל</Ruled>. למשל, <Term id="S&P 500">S&amp;P 500</Term> הוא רשימה של <N v={figure("ETF-37", "constituent_companies")} /> חברות אמריקאיות גדולות, <Ruled id="ETF-39">וחברה ששווה יותר שוקלת בו יותר</Ruled>. <Term id={'ת"א-35'}>ת״א־35</Term> הוא רשימה של <N v={figure("ETF-44", "constituents")} /> המניות ששוות הכי הרבה <Term prefix="ב" id="בורסה">בורסה</Term> בתל אביב. מהרשימה מחשבים מספר, ערך המדד, וכך רואים במבט אחד אם הקבוצה כולה עלתה או ירדה.
        </p>
        <p>
          <Ruled id="ETF-44">יש מדדים של מדינה אחת, כמו ת״א־35</Ruled>, ושל מדינות רבות, כמו <Term id="MSCI World">MSCI World</Term>. <Ruled id="ETF-48">יש מדדים רחבים, של מאות ואלפי ניירות ערך</Ruled>, <Ruled id={["ETF-84", "ETF-86"]}>ויש צרים</Ruled>, כמו רק <Term id="איגרת חוב">איגרות חוב</Term> בדירוג גבוה. המדריך הזה עוסק בעיקר <Term prefix="ב" id="מדד מניות">מדדי מניות</Term>.
        </p>
        <p>
          <Ruled id="ETF-83">ערך המדד עצמו לא אומר הרבה: מה שחשוב הוא בכמה אחוזים הוא עלה או ירד מאז נקודה מסוימת</Ruled>.
        </p>
        <GuidePart title="איך בונים מדד">
          <p>
            מי שמחשב את המדד, למשל הבורסה בתל אביב או חברת מדדים בחו״ל, <Ruled id={["ETF-35", "ETF-38"]}>קובע לו כללים</Ruled>: מה נכנס אליו, כמה כל דבר שוקל, ומתי הרשימה משתנה.
          </p>
          <PointList
            items={[
              {
                id: "in",
                title: "מה נכנס",
                body: (
                  <>
                    לכל מדד יש תנאים. <Ruled id="ETF-44">ת״א־35 לוקח את המניות ששוות הכי הרבה רק מבין אלה שעומדות בתנאים שלו</Ruled>, <Ruled id="ETF-38">ואת החברות ב־S&amp;P 500 בוחרת ועדה, לפי תנאים כמו גודל ורווח</Ruled>.
                  </>
                ),
              },
              {
                id: "weight",
                title: "כמה כל אחד שוקל",
                body: (
                  <>
                    <Ruled id={["ETF-36", "ETF-39"]}>במדדי המניות המוכרים, כמו ת״א־35 ו־S&amp;P 500, חברה ששווה יותר שוקלת בדרך כלל יותר: המשקל נקבע בעיקר לפי השווי של המניות שלה שנמצאות בידי הציבור</Ruled>. לכן עלייה או ירידה של חברה גדולה מזיזה את המדד יותר מזו של חברה קטנה: אם חברה ששוקלת <N v={example(weight, "pct", "F-134")} /> מהמדד עולה <N v={example(change, "pct", "F-134")} prefix="ב־" />, ערך המדד עולה בגללה בערך <N v={example(indexContribution(weight, change), "pct", "F-134")} prefix="ב־" />. בחלק מהמדדים יש תקרה: בת״א־35 משקל של מניה אחת מוגבל <N v={figure("ETF-44", "weight_cap")} prefix="ל־" />. הבורסה מעדכנת את המשקלות <N v={parameterUpdates} display={times(parameterUpdates, "ETF-35's parameter updates")} /> פעמים בשנה, ובין העדכונים מניה שעלתה יכולה לשקול יותר.
                  </>
                ),
              },
              {
                id: "change",
                title: "מתי הרשימה משתנה",
                body: (
                  <>
                    בכל מדד אחרת. בת״א־35, <Term id={'ת"א-90'}>ת״א־90</Term> <Term prefix="ו" id={'ת"א-125'}>ת״א־125</Term>, בעיקר <N v={compositionUpdates} display={times(compositionUpdates, "ETF-35's composition updates")} /> בשנה. <Ruled id="ETF-39">ב־S&amp;P 500, בכל פעם שהוועדה מחליטה</Ruled>. <Ruled id="ETF-88"><Term prefix="ב" id="מדדי תל בונד">מדדי תל בונד</Term>, כל חודש</Ruled>. <Ruled id="ETF-44">מניה יכולה לצאת גם כשהיא עדיין עומדת בתנאים, אם מניות אחרות עקפו אותה בשווי</Ruled>.
                  </>
                ),
              },
            ]}
          />
        </GuidePart>
        <GuidePart title="לא רק מניות">
          <p>
            יש מדדים של איגרות חוב, כמו <Term id="תל גוב">תל גוב־כללי</Term>: <Ruled id="ETF-87">רשימה של כל איגרות החוב של המדינה שנסחרות בבורסה בתל אביב</Ruled>. <Ruled id="ETF-83">ויש מדדים של סחורות</Ruled>.
          </p>
          <p>
            גם <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>, זה של ״<Term id="צמוד למדד המחירים לצרכן">צמוד למדד</Term>״, בנוי על אותו רעיון, רק עם מוצרים ושירותים במקום ניירות ערך: <Ruled id="ETF-127">הוא מודד בכמה אחוזים השתנה המחיר של סל מוצרים ושירותים שמייצג את מה שמשקי הבית קונים, ולפיו נקבע הערך של חסכונות והלוואות שצמודים למדד</Ruled>. בסל של <N v={figure("ETF-127", "basket_year")} />, למשל, היו תחומים כמו מזון, דיור, בריאות, ותחבורה ותקשורת, ולכל תחום משקל לפי החלק שלו בהוצאה של משפחה ממוצעת: מה שמוציאים עליו יותר, שוקל יותר.
          </p>
        </GuidePart>
        <GuidePart title="דרכים שונות למדוד את אותו מדד">
          <p>
            את אותה רשימה אפשר למדוד בשתי דרכים: רק לפי השינוי במחירים, או גם עם הכסף שמשולם בדרך, <Term id="דיבידנד">דיבידנדים</Term> במניות <Term prefix="ו" id="ריבית">ריבית</Term> באיגרות חוב, כאילו השקיעו אותו שוב. <Ruled id={["ETF-44", "ETF-45", "ETF-42"]}>ת״א־35, ת״א־90 ות״א־125 נמדדים עם הכסף הזה</Ruled>, <Ruled id="ETF-40">אבל המספר שמופיע מראש באתר של S&amp;P 500 נמדד בלעדיו, ול־S&amp;P 500 יש גם גרסה שמנכה מס מהדיבידנדים</Ruled>. <Ruled id={["ETF-09", "ETF-10"]}>לכן משווים קרן לגרסה של המדד שהיא עוקבת אחריה, ולא למספר שבאתר</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="איך משקיעים במדד">
          <p>
            את המדד עצמו אי אפשר לקנות. משקיעים בו דרך <Term id="קרן מחקה">קרן מחקה</Term>, למשל <Term id="קרן סל">קרן סל</Term>, <Ruled id={["ETF-01", "ETF-08"]}>שמנסה להשיג תוצאה קרובה ככל האפשר לשינוי בערך המדד</Ruled>, <Ruled id="CAT-45">או דרך מסלול שעוקב אחרי מדד</Ruled> <Term prefix="ב" id="קופת גמל">קופת גמל</Term>, <Term prefix="ב" id="קרן השתלמות">קרן השתלמות</Term> או <Term prefix="ב" id="קרן פנסיה">קרן פנסיה</Term>.
          </p>
          <p>
            התוצאה של הקרן לא זהה לגמרי לשינוי במדד שהיא עוקבת אחריו, <Ruled id="ETF-13">בין השאר כי היא גובה</Ruled> <Term id="דמי ניהול">דמי ניהול</Term>. ההפרש נקרא <Term id="הפרש עקיבה">הפרש עקיבה</Term>, <Ruled id={["ETF-08", "ETF-14"]}>והוא יכול להיות גם לטובת הקרן</Ruled>.
          </p>
        </GuidePart>
      </>
    );
  },
  facts: ({ figure, example }) => {
    const points = 10;
    const low = 100;
    const high = 1000;
    const horizon = figure("MKT-03", "horizon_long_years");
    return [
      {
        id: "points",
        lead: <>מה שחשוב הוא האחוזים, לא הנקודות</>,
        body: (
          <>
            אותו מספר נקודות הוא שינוי קטן יותר באחוזים כשערך המדד גבוה יותר: <N v={example(points, "index_points", "F-134")} /> נקודות הן <N v={example(sure(pointsAsChange(points, low), "10 points of 100"), "pct", "F-134")} /> כשערך המדד הוא <N v={example(low, "index_points", "F-134")} />, <N v={example(sure(pointsAsChange(points, high), "10 points of 1,000"), "pct", "F-134")} prefix="ו־" /> כשהוא <N v={example(high, "index_points", "F-134")} />. לכן משווים מדדים לפי השינוי באחוזים, ולא לפי הנקודות.
          </>
        ),
      },
      {
        id: "risk",
        lead: <>מדד מניות עולה ויורד</>,
        body: (
          <>
            מחקר שהריץ הדמיה על התשואות של מניות <N v={figure("MKT-03", "countries")} prefix="ב־" /> מדינות מפותחות, כל מדינה מהשנה שבה נחשבה מפותחת ועד <N v={figure("MKT-03", "sample_end")} />, <Ruled id="MKT-03">מצא שהסיכוי לסיים בהפסד אחרי <Term id="אינפלציה">אינפלציה</Term> יורד ככל שמחזיקים יותר זמן</Ruled>: <N v={figure("MKT-03", "loss_share_1y")} /> אחרי שנה, <N v={figure("MKT-03", "loss_share_30y")} prefix="ו־" /> אחרי <N v={horizon} /> שנה, לפני דמי ניהול ומס. החוקרים מדגישים שגם הסיכוי אחרי <N v={horizon} /> שנה עדיין משמעותי. זו הדמיה על נתוני העבר, לא תחזית.
          </>
        ),
      },
      {
        id: "currency",
        lead: <>מדד בחו״ל נמדד במטבע שלו</>,
        body: (
          <>
            <Ruled id="ETF-37">S&amp;P 500 מחושב בדולרים</Ruled>. <Ruled id="ETF-10">קרן בשקלים שעוקבת אחריו עולה ויורדת גם עם שער הדולר, אלא אם היא מנטרלת את המטבע</Ruled>, <Ruled id="ETF-75">וגם הנטרול עצמו משנה את התוצאה</Ruled>.
          </>
        ),
      },
    ];
  },
  deeper: [
    // the well-known indices are the guide list's group of them, each a chip to its own page
    { id: "indices", to: guideListPath({ hash: "indices" }), title: "המדדים המוכרים", line: "S&P 500, ת״א־35, MSCI World ועוד: מה כל אחד כולל, ואיך מחזיקים אותו" },
    { id: "invest", to: INDICES_PATH, title: "השקעה במדד", line: "כמה יישאר לכם במדד שתבחרו, בכל דרך להחזיק אותו" },
    { id: "funds", to: guidePath("mutual-funds"), title: guideIndex.entries.funds.name, line: "איך קרן מחקה עובדת, ומה היא עולה" },
    // the rules page has no filter by rule-base file: the question "how it is built" holds the index and fund rules' group
    { id: "rules", to: rulesPath({ search: filtersToSearch({ ...emptyFilters, shelf: "structure" }) }), title: "כל החוקים על מדדים וקרנות מחקות", line: "איך נבנה כל מדד, ומה הקרן חייבת לפרסם, עם המקור של כל כלל" },
  ],
  relatedEntries: ["share", "bond", "investment-track"],
  termIds: ["מדד", "נייר ערך", "S&P 500", 'ת"א-35', 'ת"א-90', 'ת"א-125', "MSCI World", "מדד מניות", "תל גוב", "מדדי תל בונד", "ריבית", "אינפלציה", "בורסה", "איגרת חוב", "מדד המחירים לצרכן", "צמוד למדד המחירים לצרכן", "דיבידנד", "קרן מחקה", "קרן סל", "קופת גמל", "קרן השתלמות", "קרן פנסיה", "דמי ניהול", "הפרש עקיבה"],
  termProduct: "brokerage-account",
};
