// Guide prose for a bond fund with a limited period (the market's "קרן בולט"). A page of its own and not a product id, so it
// stays out of the comparison until the founder decides otherwise. Every figure, year and date is a Num over a rule figure (a fund's id is not a
// figure); the words that state a rule open it (Ruled, D116), and a figure from a rule opens it from its sheet (il-finance MF-59 to MF-66, MF-75 to MF-78,
// TXS-33 to TXS-37). A company's term appears under that company's name.
import type { ReactElement } from "react";
import { Fragment, type ReactNode } from "react";
import { Num, ProofsChip, Ruled, Term } from "../../components/provenance";
import { ownBy } from "../../lib/value";
import { Callout, FixedTable, Sentence, SortNote } from "../../components/kit";
import type { ContentProps } from "./types";
import { GuideFold, GuidePart } from "../../components/guide/sections";

const NoBreak = ({ v }: { readonly v: ReactNode }): ReactElement => <bdi className="whitespace-nowrap">{v}</bdi>;

// a company's figure about its own funds, under its own name, is plain sourced (D31)
const ownFigure = (figure: ContentProps["figure"], company: string) => (id: string, name: string) => {
  const v = figure(id, name);
  return v ? <Num value={ownBy(v, company)} /> : null;
};

export function What(): ReactElement {
  return (
    <>
      <p className="max-w-measure">
        קרן <Term id="איגרת חוב">אג״ח</Term> שתקופת קיומה מוגבלת היא קרן שנגמרת בתאריך <Ruled id="MF-59">שנקבע מראש</Ruled>. בקרנות שנמצאו, היא מחזיקה איגרות חוב שנגמרות בערך <Ruled id={["MF-62", "MF-61"]}>באותה שנה</Ruled>.
      </p>
      <p className="max-w-measure">
        בסוף <Ruled id="MF-60">הכסף חוזר</Ruled> למי שעדיין מחזיק בה. מי שיודע מתי יצטרך את הכסף יכול לבחור קרן שנגמרת בערך <Ruled id="BND-14">באותו זמן</Ruled>, כמו שבוחרים איגרת חוב לפי המועד שבו היא נגמרת. אבל הסכום שיחזור <Ruled id="REG-10">לא מובטח</Ruled>.
      </p>
      <GuidePart title="איך היא נגמרת">
        <Sentence measure><Ruled id="MF-59">בסוף התקופה</Ruled> <Term id="מנהל קרן">מנהל הקרן</Term> <Ruled id="MF-60">פודה</Ruled> את <Term prefix="ה" id="יחידה">יחידות</Term>. בקרנות שנמצאו, הקרן עוקבת <Ruled id="MF-62">אחרי מדד</Ruled> של איגרות כאלה. לפי <Term prefix="ה" id="בורסה">בורסה</Term>, למדדים האלה יש <Ruled id="MF-61">מועד סיום</Ruled>: הם מפסיקים להתקיים כשהאיגרת האחרונה נפדית.</Sentence>
        <Sentence measure>בקרן 5137492 של ילין לפידות, ככל שהאיגרות נפרעות הכסף עובר <Term prefix="ל" id={'מק"מ'}>מק״מ</Term>, ואחרי סוף השנה <Ruled id="MF-75">למזומן</Ruled>. ילין לפידות כותבת שאין בכך התחייבות להשיג את מטרת הקרן.</Sentence>
      </GuidePart>
      <GuidePart title="המחיר לקראת הסוף">
        <Sentence measure>ככל שהסוף מתקרב, נשאר פחות זמן עד שהאיגרות בקרן נפרעות, ולכן שינוי <Term prefix="ב" id="ריבית">ריבית</Term> מזיז את <Term id="מחיר קנייה">מחיר היחידה</Term> <Ruled id="BND-04">פחות ופחות</Ruled>. בקרן אג״ח בלי מועד סיום אין רגע כזה: כמה מחיר היחידה זז <Ruled id={["BND-13", "BND-15"]}>תלוי באיגרות</Ruled> שהיא מחזיקה באותו זמן. <ProofsChip ids={["M-03"]} /></Sentence>
      </GuidePart>
      <GuidePart title="שנה בשם לא אומרת שהקרן נגמרת">
        <p className="max-w-measure">
          יש קרנות עם שנה בשם, ובסוף אותה שנה הן עוברות לשנה <Ruled id="MF-65">מאוחרת יותר</Ruled> וממשיכות להתקיים. אצל הראל, תכלית ו־MTF כתוב בשם הקרן ״מתגלגל״. קרן שמתפרקת מזהים לפי מה שכתוב <Ruled id="MF-59">עליה עצמה</Ruled> תחת ״<Term id="תקופת קיום הקרן">תקופת קיום הקרן</Term>״.
        </p>
        <GuideFold label="איך קוראים לקרן כזו">
          <Sentence measure>האתר <Ruled id="MF-59">לא מצא</Ruled> שם לסוג הקרן הזה בחוק, בתקנות ובמסמכים של <Term id="רשות ניירות ערך">רשות ניירות ערך</Term>. האתר משתמש במילים של החוק. המילה ״בולט״ היא מילה של הבורסה <Ruled id="MF-61" prefix="ל">סוג מדד</Ruled>, והיא מופיעה גם <Ruled id="MF-62">בשמות</Ruled> של קרנות. ילין לפידות <Ruled id="MF-63">כותבת במקומה</Ruled> ״אג״ח <Term prefix="ל" id="פדיון">פדיון</Term>״.</Sentence>
          <Sentence measure>איגרת חוב אחת שמחזירה את כל קרן החוב שלה בתשלום אחד בסוף היא דבר אחר. גם לה האתר <Ruled id="CORP-26">לא מצא</Ruled> שם רשמי.</Sentence>
        </GuideFold>
      </GuidePart>
    </>
  );
}

export function Compare(): ReactElement {
  return (
    <>
      <FixedTable
        rowHead="מה בודקים"
        columns={[
          { id: "bond", head: "איגרת חוב של חברה" },
          { id: "limited", head: "קרן שתקופתה מוגבלת" },
          { id: "open", head: "קרן אג״ח רגילה" },
        ]}
        rows={[
          { key: "end", head: "מתי זה נגמר", cells: [<Fragment key="bond">במועד <Term prefix="שה" id="מנפיק">מנפיק</Term> קבע</Fragment>, <Fragment key="limited"><Ruled id="MF-60">בסוף התקופה</Ruled> של הקרן</Fragment>, <Fragment key="open">לפי קריאה של האתר, <Ruled id="MF-59">אין מועד</Ruled> סיום בחוק, רק פירוק מסיבה אחרת</Fragment>] },
          { key: "back", head: "מה חוזר", cells: [<Fragment key="bond">מה שהמנפיק <Ruled id="CORP-01">התחייב לשלם</Ruled>, אם ישלם</Fragment>, <Fragment key="limited">המפרק <Ruled id="MF-60">פודה</Ruled> את היחידות, אבל אצל ילין לפידות <Ruled id="MF-75">״אין בכך התחייבות״</Ruled></Fragment>, <Fragment key="open"><Term prefix="ב" id="קרן פתוחה">קרן פתוחה</Term>, לפי <Ruled id="MF-05">שווי הנכסים</Ruled> ביום הפדיון; <Term prefix="ב" id="קרן סל">קרן סל</Term>, <Ruled id="ETF-06">המחיר בבורסה</Ruled></Fragment>] },
          { key: "issuers", head: "כמה מנפיקים", cells: ["אחד", <Fragment key="limited">כמה, ולפי דיווח אחד יכולים <Ruled id="MF-77">להישאר פחות</Ruled> קרוב לסוף</Fragment>, "תלוי בקרן"] },
          { key: "cost", head: "עלות שוטפת", cells: [
              <Fragment key="bond">
                בלי <Term id="דמי ניהול">דמי ניהול</Term>, אבל <Ruled id="CORP-23">יש עמלות</Ruled> <Term prefix="ו" id="דמי ניהול פיקדון ניירות ערך">דמי משמרת</Term>
              </Fragment>,
              <Fragment key="limited">
                דמי ניהול <Term prefix="ו" id="שכר נאמן">שכר נאמן</Term>
              </Fragment>,
              <Fragment key="open">
                <Ruled id={["MF-16", "MF-20"]}>דמי ניהול ושכר נאמן</Ruled>
              </Fragment>,
            ],
          },
          { key: "sell", head: "מכירה לפני הסוף", cells: ["במחיר בבורסה", <Fragment key="limited">בקרן פתוחה, במחיר של <Ruled id="MF-10">יום התמחור</Ruled>; בקרן סל, <Ruled id="ETF-06">במחיר בבורסה</Ruled></Fragment>, <Fragment key="open">בקרן פתוחה, במחיר של <Ruled id="MF-10">יום התמחור</Ruled>; בקרן סל, <Ruled id="ETF-06">במחיר בבורסה</Ruled></Fragment>] },
          {
            key: "rates",
            head: (
              <>
                כשהריבית במשק עולה <ProofsChip ids={["M-01", "M-03"]} />
              </>
            ),
            cells: [
              <Fragment key="bond">
                <Ruled id="BND-01">המחיר יורד</Ruled>, ובפדיון <Ruled id="BND-02">חוזר לסכום</Ruled> שהמנפיק התחייב לו
              </Fragment>,
              <Fragment key="limited">
                מחיר היחידה <Ruled id="BND-13">יורד</Ruled>, ופחות ככל שהסוף קרוב
              </Fragment>,
              <Fragment key="open">
                מחיר היחידה <Ruled id="BND-13">יורד</Ruled>
              </Fragment>,
            ],
          },
          {
            key: "tax",
            head: (
              <>
                מס <Term prefix="ב" id="קרן נאמנות פטורה">קרן פטורה</Term> ובאיגרת
              </>
            ),
            cells: [
              <Fragment key="bond">
                על הריבית <Ruled id="TX2-06">כשהיא משולמת</Ruled>, ועל <Term id="רווח הון">רווח הון</Term> <Ruled id="TXS-03" prefix="ב">מכירה</Ruled> או בפדיון
              </Fragment>,
              <Fragment key="limited">
                {/* two words in a column 64 px wide on a 320 px phone: the term breaks between them there rather than run out of its cell */}
                על <Term id="הרווח הריאלי" className="whitespace-normal">הרווח הריאלי</Term> <Ruled id={["TXS-09", "TXS-33"]} prefix="ב">פדיון</Ruled>
              </Fragment>,
              <Fragment key="open">
                על הרווח הריאלי <Term prefix="ב" id="מכירה">מכירה</Term> או בפדיון
              </Fragment>,
            ],
          },
        ]}
      />
      <Sentence measure>
        <span className="font-medium">קרן אג״ח רגילה אחרי עליית ריבית.</span> מחיר היחידה יורד מיד, בערך לפי <Term prefix="ה" id={'מח"מ'}>מח״מ</Term> של האיגרות בקרן. קרן ששומרת על אותו מח״מ קונה כל הזמן איגרות חדשות. האיגרות החדשות משלמות עכשיו יותר, ולכן הקרן מרוויחה יותר בכל שנה. בחשבון, אחרי בערך מספר שנים כמו המח״מ, הירידה וההכנסה הגבוהה מתקזזות. מי שמחזיק פחות זמן מזה נשאר מאחור, ומי שמחזיק יותר יוצא לפני. החשבון מניח שהריבית זזה פעם אחת ונשארת, ושאין דמי ניהול ואין מנפיק שלא משלם. <ProofsChip ids={["M-05"]} />
      </Sentence>
      <Sentence measure>
        קרן שבממוצע יותר ממחצית החשיפה שלה לאיגרות חוב, חוץ מקרן של קרנות, <Ruled id="BND-13">חייבת לפרסם</Ruled> בדוח השנתי את המח״מ של האיגרות שבה. לפי המח״מ אפשר להעריך כמה מחיר היחידה יזוז כשהריבית זזה.
      </Sentence>
    </>
  );
}

export function Who({ figure }: ContentProps): ReactElement {
  const kesem = ownFigure(figure, "קסם");
  const yalin = ownFigure(figure, "ילין לפידות");
  const meitav = ownFigure(figure, "מיטב");
  const migdal = ownFigure(figure, "מגדל");
  // wraps at the "עד" on a phone, so the column never pushes the table past the screen
  const range = (of: (id: string, name: string) => ReactNode, id: string, low: string, high: string): ReactElement => (
    <>
      <NoBreak v={of(id, low)} /> עד <NoBreak v={of(id, high)} />
    </>
  );
  return (
    <>
      <Sentence measure>הנתונים של כל חברה לפי <Term prefix="ה" id="תשקיף">תשקיף</Term> שלה, נכון לתאריך שכתוב בו. כולן במסלול מס של קרן פטורה.</Sentence>
      <FixedTable
        rowHead="מנהל הקרן"
        columns={[
          { id: "funds", head: "קרנות" },
          { id: "years", head: "שנות סיום" },
          // the fees are the prospectus's; a fee can rise after an annual report, and the line under the table gives a case
          { id: "fee", head: <SortNote label="דמי ניהול בשנה" note="לפי התשקיף" /> },
          { id: "trustee", head: <SortNote label="שכר נאמן בשנה" note="לפי התשקיף" />, hideOnPhone: true },
        ]}
        rows={[
          { key: "kesem", head: "קסם", cells: [kesem("MF-62", "funds"), range(kesem, "MF-62", "end_first", "end_last"), range(kesem, "MF-62", "fee_low", "fee_high"), range(kesem, "MF-62", "trustee_low", "trustee_high")] },
          { key: "yalin", head: "ילין לפידות", cells: [yalin("MF-63", "funds"), range(yalin, "MF-63", "end_first", "end_last"), yalin("MF-63", "fee"), yalin("MF-63", "trustee")] },
          { key: "meitav", head: "מיטב (תכלית)", cells: [meitav("MF-64", "funds_meitav"), range(meitav, "MF-64", "end_first_meitav", "end_last_meitav"), range(meitav, "MF-64", "fee_low", "fee_high"), meitav("MF-64", "trustee")] },
          { key: "migdal", head: "מגדל (MTF)", cells: [migdal("MF-78", "funds_migdal"), migdal("MF-78", "end_migdal"), migdal("MF-78", "fee_migdal"), migdal("MF-78", "trustee_migdal")] },
        ]}
      />
      <Sentence measure>
        דמי ניהול <Ruled id="MF-76">יכולים לעלות</Ruled>: בקרן 5137492 של ילין לפידות הם היו {yalin("MF-76", "fee_report")} בדוח השנתי ל־{yalin("MF-76", "fee_report_date")}, ובתשקיף המאוחר יותר כתוב {yalin("MF-63", "fee")}. לכן כדאי לבדוק את דמי הניהול בדוח או בתשקיף האחרונים של הקרן.
      </Sentence>
      <Sentence measure>לפי ילין לפידות, הבנק או בית ההשקעות שדרכו קונים <Ruled id={["MF-63", "MF-27"]}>יכולים לגבות</Ruled> <Term id="עמלה">עמלה</Term> על קנייה ומכירה של יחידות, מעבר לדמי הניהול. לא נמצא אם נגבית עמלה גם על התשלום בפירוק.</Sentence>
      <Sentence measure>הטבלה בנויה מהתשקיפים של <bdi>9</bdi> מנהלי קרנות. קרן שנוספה אחרי התשקיף יכולה להיות חסרה בה.</Sentence>
      <Sentence measure>בחוץ לארץ יש <Ruled id={["ETF-80", "ETF-81"]}>קרנות דומות</Ruled>, כמו iShares iBonds ו־Invesco BulletShares. בבורסה בתל אביב האתר <Ruled id="ETF-79">לא מצא</Ruled> <Term id="קרן זרה">קרן זרה</Term> כזו, ולא נבדק אם חשבון ישראלי מציע אותן.</Sentence>
    </>
  );
}

export function End({ figure }: ContentProps): ReactElement {
  const max = figure("MF-60", "notice_days_max");
  const min = figure("MF-60", "notice_days_min");
  const yalin = ownFigure(figure, "ילין לפידות");
  const tachlit = ownFigure(figure, "מיטב");
  const kesem = ownFigure(figure, "קסם");
  return (
    <>
      <Sentence measure>
        לפי החוק, מי שמפרק את הקרן מודיע על הפירוק בין {max && <Num value={max} />} ל־{min && <Num value={min} />} ימים לפני המועד. קרן פתוחה <Ruled id="MF-60">מפסיקה להציע</Ruled> יחידות מיום התמחור הראשון אחרי ההודעה לרשות ניירות ערך. הוא מוכר את הנכסים ופודה את היחידות במועד הפירוק.
      </Sentence>
      <Sentence measure>
        המועד האחרון לתשלום כתוב במסמך של הקרן: בקרן 5137492 של ילין לפידות עד {yalin("MF-75", "last_payment")}, בקרן 5140249 של תכלית עד {tachlit("MF-64", "payment_5140249")}, ובקרן 5140231 של תכלית עד {tachlit("MF-64", "payment_5140231")}. בשתי קרנות תכלית האלה המנהל יכול להודיע על <Ruled id="MF-64">מועד אחר</Ruled>, והוא מתחייב לא להעלות את שכרו עד הפירוק.
      </Sentence>
      <Callout tone="caution" className="max-w-measure" title="האתר לא מצא פירוק כזה שכבר קרה">
        הקרנות הראשונות מסתיימות ב־{kesem("MF-62", "end_first")}. נכון ל־{kesem("MF-66", "notice_checked")}, האתר <Ruled id="MF-66">לא מצא</Ruled> הודעת פירוק בדיווחים של קרן 5138565 של קסם ושל קרן 5137492 של ילין לפידות. בחוק כתוב שהמפרק <Ruled id="MF-60">פודה</Ruled> את היחידות במועד הפירוק. החוק לא אומר אם אפשר עוד לפדות יחידות אחרי ההודעה. האתר לא מצא בכללים שקרא איך הכסף מגיע <Term prefix="ל" id="חשבון ניירות ערך">חשבון ניירות ערך</Term>.
      </Callout>
    </>
  );
}

export function Tax({ figure }: ContentProps): ReactElement {
  const rate = figure("TXS-09", "rate");
  return (
    <>
      <Sentence measure>לפי מסקנת האתר, בקרן פטורה הפירוק הוא <Ruled id="TXS-33">פדיון</Ruled> של היחידות, ולכן הוא ממוסה כמו כל פדיון: עד {rate && <Num value={rate} />} מהרווח הריאלי, עם <Term id="ניכוי מס במקור">ניכוי במקור</Term> <Ruled id="TXS-34">בשעת התשלום</Ruled>. <Ruled id="TXS-35">הפסד בפירוק</Ruled> הוא <Term id="הפסד הון">הפסד הון</Term> רגיל.</Sentence>
      <Callout tone="caution" className="max-w-measure" title={<>מסקנה, ולא נוסח של <Term id="רשות המסים">רשות המסים</Term></>}>
        שום טקסט של רשות המסים לא מזכיר תשלום בפירוק קרן. המסקנה של האתר באה מחוק הקרנות ומפקודת מס הכנסה. האתר לא יודע באיזו <Term id="שנת המס">שנת מס</Term> נרשמת התוצאה כשהקרן מסתיימת בשנה אחת ומשלמת <Ruled id="TXS-35">בשנה הבאה</Ruled>. בקרן דולרית האתר <Ruled id="TXS-36">לא יודע</Ruled> באיזה יום נקבע השער.
      </Callout>
    </>
  );
}

export function Risks({ figure }: ContentProps): ReactElement {
  const kesem = ownFigure(figure, "קסם");
  const yalin = ownFigure(figure, "ילין לפידות");
  return (
    <>
      <Sentence measure>הסכום לא מובטח. ההודעה של הבורסה על מדדי בולט מתארת מדדים, <Ruled id="MF-61">לא קרן</Ruled>. ילין לפידות כותבת <Ruled id="MF-75" prefix="ש">אין בכך התחייבות</Ruled>. לכן סכום הכסף שיחזור, וגם <Term prefix="ה" id="תשואה לפדיון">תשואה לפדיון</Term>, לא ידועים מראש.</Sentence>
      <Sentence measure>מכירה לפני הסוף נעשית במחיר של <Ruled id="MF-10">אותו יום</Ruled>, שיכול להיות נמוך ממה ששולם.</Sentence>
      <Sentence measure>חדלות פירעון של מנפיק פוגעת בחלק מהקרן, והפגיעה מגיעה למחזיק דרך <Ruled id="TXS-37">מחיר היחידה</Ruled>.</Sentence>
      <Sentence measure>
        קרוב לסוף יכולות להישאר <Ruled id="MF-77">פחות החזקות</Ruled>. זו מסקנה מדיווח אחד: במדד של קרן 5138565 של קסם, שמסתיימת ב־{kesem("MF-62", "end_first")}, היו ב־{kesem("MF-77", "index_date")} רק {kesem("MF-77", "holdings")} <Term id="נייר ערך">ניירות ערך</Term>, וחמשת הגדולים שקלו {kesem("MF-77", "top_five")}.
      </Sentence>
      <Sentence measure>
        בקרן יכולות להיות איגרות שמועד הפדיון הסופי שלהן אחרי <Ruled id="MF-66">השנה שבשם</Ruled>, אם למנפיק יש זכות לפדות אותן מוקדם במועד מוגדר. אם הוא לא משתמש בזכות, האיגרת יוצאת מהמדד. כך הבהירו קסם ב־{kesem("MF-66", "kesem_note")} וילין לפידות ב־{yalin("MF-66", "yalin_note")}.
      </Sentence>
    </>
  );
}

/** Glossary terms the prose opens with <Term>, so their cards ship with the page. */
export const termIds = [
  'מח"מ',
  "נייר ערך",
  "מנפיק",
  "עמלה",
  "רשות המסים",
  "תקופת קיום הקרן",
  "מכירה",
  "מחיר קנייה",
  "תשואה לפדיון",
  "שנת המס",
  "הפסד הון",
  "רווח הון",
  "ניכוי מס במקור",
  "הרווח הריאלי",
  "חשבון ניירות ערך",
  "קרן פתוחה",
  "קרן סל",
  "קרן זרה",
  "קרן נאמנות פטורה",
  "תשקיף",
  "פדיון",
  "בורסה",
  "רשות ניירות ערך",
  'מק"מ',
  "איגרת חוב",
  "יחידה",
  "מנהל קרן",
  "קרן נאמנות",
  "דמי ניהול",
  "דמי ניהול פיקדון ניירות ערך",
  "שכר נאמן",
  "ריבית",
];
