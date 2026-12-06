// The study fund's beginner guide (D122): its explanation, its facts, the pages that go deeper and the note on other countries. Every
// sentence that states a rule carries it (Ruled, D116); every figure is a Num from its rule record, so it follows the data, and a figure
// the records do not hold fails the build (the beginner guide's `figure`).
import type { ReactElement } from "react";
import type { BeginnerGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { beginnerGuide } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { fmt } from "../../lib/format";
import { feeYear } from "../../lib/value";
import { AbroadAmount, AbroadCount, AbroadFigure, AbroadPeriod, AbroadSaid, AbroadYears } from "./abroad-parts";

const N = ({ v, prefix }: { readonly v: SiteValue; readonly prefix?: string }): ReactElement => <Num value={v} {...(prefix !== undefined && prefix !== "" ? { prefix } : {})} />;
const Whole = ({ v }: { readonly v: SiteValue }): ReactElement => <Num value={v} display={fmt.nisWhole} />;

/**
 * How many shekels the employer adds for each of the reader's, from the two deposit rates the sentence shows, in words. A ratio the words
 * do not hold would print a number no Num carries, so it fails the build instead: the sentence is then rewritten for the new rates.
 */
const timesWords: Readonly<Record<number, string>> = { 2: "שניים", 3: "שלושה", 4: "ארבעה" };
const times = (employer: SiteValue, own: SiteValue): string => {
  const n = Number(employer.value) / Number(own.value);
  const words = timesWords[n];
  if (!(words !== undefined && words !== "")) throw new Error(`keren-hishtalmut: KH-04's employer and employee rates (${String(employer.value)}, ${String(own.value)}) give ${n} shekels for each of the reader's, which the sentence has no words for`);
  return words;
};

export const content: BeginnerGuideContent = {
  kind: "beginner",
  titles: beginnerGuide.pages["keren-hishtalmut"],
  explain: ({ figure }) => {
    const lock = figure("TXH-09", "lock_years");
    const employer = figure("KH-04", "employer_pct");
    const own = figure("KH-04", "employee_pct");
    const perShekel = times(employer, own);
    return (
      <>
        <p>
          קרן השתלמות היא חיסכון שהכסף נכנס אליו לבד, כל חודש: חלק יורד מהשכר שלכם, וחלק <Ruled id="KH-04">המעסיק מוסיף</Ruled> מכיסו. הכסף מושקע בשוק ההון, ברמת הסיכון <Ruled id="KH-18">שאתם בוחרים</Ruled>.
        </p>
        <p>
          הכסף נשאר בקרן ונצבר. אחרי <N v={lock} /> שנים <Term prefix="מ" id="מועד התשלום הראשון">ההפקדה הראשונה</Term> הוא פנוי, לכל מטרה שתרצו. עד אז הוא ״נעול״: מי <Term prefix="ש" id="משיכה">מושך</Term> לפני כן <Ruled id="KH-10">משלם מס</Ruled> הכנסה, חוץ מכמה מקרים, למשל <Term prefix="מ" id="גיל הפרישה">גיל הפרישה</Term> או להשתלמות, שבהם מספיקות <N v={figure("TXH-10", "lock_years")} /> שנים. ו״פנוי״ <Ruled id="KH-39">לא אומר</Ruled> שחייבים למשוך. מי שמשאיר את הכסף בקרן <Ruled id={["TXH-09", "TXH-18"]}>ממשיך ליהנות</Ruled> מהפטור, גם על הרווחים של השנים הבאות.
        </p>
        <p>
          מה טוב בה? שני דברים. הראשון הוא הכסף של המעסיק: <Term prefix="כש" id="הפקדות המעסיק">המעסיק מפקיד</Term> <N v={employer} /> מהשכר ואתם <N v={own} />, על כל שקל שלכם הוא מוסיף {perShekel}. השני הוא המס: על רווח מהשקעות משלמים בדרך כלל <Term id="מס רווחי הון">מס רווחי הון</Term> של עד <N v={figure("TXF-02", "rate")} />, ובקרן השתלמות, אחרי <N v={lock} /> שנים, הרווח מההפקדות שעד התקרה <Ruled id={["TXH-09", "TXH-11"]}>פטור ממס</Ruled>.
        </p>
        <p>
          קרן השתלמות היא לא השקעה בפני עצמה. היא קובעת את הכללים: את המס ואת <N v={lock} /> השנים. במה הכסף מושקע בפועל, את זה <Ruled id="KH-18">בוחרים אתם</Ruled>. קרן יכולה <Ruled id="CAT-18">להציע כמה</Ruled> <Term id="מסלול השקעה">מסלולי השקעה</Term>. למשל מסלול <Ruled id="KH-20">שעוקב אחרי</Ruled> <Term id="מדד מניות">מדד מניות</Term> כמו <Term id="S&P 500">S&amp;P 500</Term>, מסלול של <Term id="איגרות חוב ממשלתיות">איגרות חוב ממשלתיות</Term>, או <Term id="מסלול כללי">מסלול כללי</Term> <Ruled id="CAT-23">שמשלב</Ruled> כמה סוגים של השקעות.
        </p>
        <p>
          המסלולים נבדלים בסיכון. מחקר שבדק מדינות רבות לאורך עשרות שנים מצא שמניות עולות ויורדות משנה לשנה <Ruled id="MKT-02">הרבה יותר</Ruled> מאיגרות חוב ממשלתיות. גם בקרנות ההשתלמות, בנתונים שמפרסמת <Term id="רשות שוק ההון ביטוח וחיסכון">רשות שוק ההון</Term>, מסלולי המניות זזו <Ruled id="KH-38">הרבה יותר</Ruled> ממסלולי איגרות חוב ממשלתיות. לכן שני אנשים שהפקידו אותו סכום יכולים לסיים עם סכומים שונים.
        </p>
        <p>
          אין מסלול אחד שנכון לכולם. הבחירה תלויה בכם: מתי תצטרכו את הכסף, וכמה ירידה בדרך תוכלו לראות בלי למשוך. מי שיצטרך את הכסף בקרוב עלול לפגוש ירידה בדיוק כשהוא מושך. מחקר על מניות במדינות רבות מצא שככל שמחזיקים זמן רב יותר, הסיכוי לסיים מתחת לנקודת ההתחלה, אחרי עליית המחירים, <Ruled id="MKT-03">קטן יותר</Ruled>, אבל לא נעלם. הבחירה גם לא סופית: אפשר לעבור ממסלול למסלול, והמעבר <Ruled id={["KH-18", "TXH-17"]}>לא ממוסה</Ruled>, ובכל מסלול חלים <Ruled id="KH-40">אותם כללי</Ruled> מס ואותן <N v={lock} /> שנים. מי שלא בוחר, <Ruled id={["KH-19", "PF-24"]}>מושקע</Ruled> <Term prefix="ב" id="מסלול ברירת מחדל">מסלול ברירת המחדל</Term> של הקרן.
        </p>
      </>
    );
  },
  facts: ({ figure, reportedFee }) => {
    const year = reportedFee ? feeYear(reportedFee.low) : null;
    return [
      {
        id: "limit",
        lead: <>הפטור ממס <Ruled id="TXH-08">מוגבל בסכום</Ruled>.</>,
        body: (
          <>
            <Term prefix="ל" id="עמית-שכיר">שכירים</Term> הוא חל על <Term id="הפקדה מוטבת">הפקדות</Term> של עד <N v={figure("TXH-01", "employer_exempt_pct")} /> מהמעסיק <N v={figure("TXH-08", "own_benefited_pct")} prefix="ו־" /> מכם, <Term prefix="מ" id="משכורת קובעת">שכר</Term> של עד <Whole v={figure("TXH-02", "determining_salary_cap")} /> בחודש. <Term prefix="ל" id="עמית-עצמאי">עצמאים</Term>, על הפקדות של עד <Whole v={figure("TXH-08", "self_employed_benefited")} /> בשנה.
          </>
        ),
      },
      {
        id: "fee",
        lead: (
          <>
            החברה גובה <Term id="דמי ניהול">דמי ניהול</Term>.
          </>
        ),
        body: (
          <>
            עד <N v={figure("KH-22", "balance_cap")} /> בשנה <Ruled id="KH-22">מהכסף שנצבר</Ruled>.
            {reportedFee && (
              <>
                {" "}
                בפועל שילמו{year !== null && year !== "" ? <> ב־<bdi>{year}</bdi></> : null} בממוצע <Num value={reportedFee.low} /> עד <Num value={reportedFee.high} />.
              </>
            )}
          </>
        ),
      },
      {
        id: "loss",
        // PF-29 holds the assets apart from the company's (its rule) and records that the state does not guarantee their value and that
        // market losses are not protected (its conditions); a rule is marked once in a block, so it opens from the two sentences after the lead
        lead: <>ההפסד בהשקעות הוא שלכם.</>,
        body: <>המדינה <Ruled id="PF-29">לא ערבה</Ruled> לכסף. הוא מוחזק בנפרד מרכוש החברה.</>,
      },
      {
        id: "move",
        lead: <>אפשר לעבור <Ruled id="KH-17">לחברה אחרת</Ruled>.</>,
        body: (
          <>
            <Ruled id="TXH-19">השנים נשמרות</Ruled>. לפי קריאה של האתר, <Ruled id="PF-19">אין</Ruled> <Term id="עמלה">עמלה</Term> על ההעברה: התקנות לא קובעות עמלה כזו, והיא לא ברשימה הסגורה של מה שהחוק מתיר לחברה לגבות.
          </>
        ),
      },
    ];
  },
  deeper: [
    { to: "tracks", title: "המסלולים של קרן השתלמות", line: "כל המסלולים בכל החברות, ומה כל אחד גבה" },
    { to: "companies", title: "החברות", line: "מי מציע קרן השתלמות, ובאילו תנאים" },
    { to: "fees", title: "העמלות בעסקה שלכם", line: "כמה דמי הניהול עולים לכם לאורך השנים" },
    { to: "rules", title: "כל החוקים של קרן השתלמות", line: "משיכה מוקדמת, מעבר בין קרנות, עצמאים, עם המקור של כל כלל" },
  ],
  relatedIds: ["kupat-gemel-lehashkaa", "ira-hishtalmut"],
  termIds: ["הפקדות המעסיק", "עמית-שכיר", "עמית-עצמאי", "הפקדה מוטבת", "משכורת קובעת", "מועד התשלום הראשון", "משיכה", "גיל הפרישה", "מס רווחי הון", "מסלול השקעה", "מדד מניות", "S&P 500", "איגרות חוב ממשלתיות", "מסלול כללי", "רשות שוק ההון ביטוח וחיסכון", "מסלול ברירת מחדל", "דמי ניהול", "עמלה", "תשואה", "אינפלציה", "חשבון ניירות ערך"],
  didYouKnow: {
    // how the same kind of saving works in four other countries (D114); every fact is read on that country's own pages, data/abroad/
    abroad: {
      heads: ["תוספת המעסיק", "מס הכנסה", "כמה זמן להשאיר בתוכנית"],
      none: (country) => `האתר לא מצא ב${country} חיסכון כזה: העובד והמעסיק מפקידים אליו, הוא נפתח אחרי כמה שנים, והוא לא נועד לפרישה. זה לא אומר שאין כזה.`,
      countries: {
        gb: {
          title: (p) => <>בבריטניה: תוכנית מניות לעובדים (<bdi dir="ltr">{p}</bdi>)</>,
          body: (f) => <>המעסיק נותן <AbroadSaid v={f("who")}>לעובדים</AbroadSaid> מניות של החברה, או מוסיף מניות על מה שהעובד קונה מהמשכורת. מי שמשאיר אותן בתוכנית <AbroadFigure v={f("keep_years")} /> שנים לא משלם עליהן מס הכנסה וביטוח לאומי.</>,
          tiles: (f) => [<>עד <AbroadCount v={f("employer_match")} words={{ one: "מניה אחת", two: "שתי מניות", many: "מניות" }} /> על כל מניה שקונים</>, <><AbroadSaid v={f("income_tax")}>אין</AbroadSaid>, אחרי <AbroadYears v={f("keep_years")} /></>, <AbroadYears v={f("keep_years")} />],
        },
        fr: {
          title: (p) => <>בצרפת: תוכנית <bdi dir="ltr">{p}</bdi></>,
          body: (f) => <>חיסכון <AbroadSaid v={f("who")}>דרך מקום העבודה</AbroadSaid>. הכסף נעול לפחות <AbroadYears v={f("keep_years")} />, ויש מקרים שבהם אפשר למשוך מוקדם, למשל כשקונים דירה למגורים. המעסיק יכול להוסיף על מה שהעובד מפקיד.</>,
          tiles: (f) => [<>עד פי <AbroadFigure v={f("employer_multiple")} />, ועד <AbroadAmount v={f("employer_match")} /> בשנת <AbroadPeriod v={f("employer_match")} /></>, <AbroadSaid v={f("income_tax")}>אין על תוספת המעסיק</AbroadSaid>, <>לפחות <AbroadYears v={f("keep_years")} /></>],
        },
      },
    },
  },
};
