// The investment provident fund's beginner guide (D122): its explanation, its facts, the pages that go deeper and the note on other
// countries. Every sentence that states a rule carries it (Ruled, D116); every figure is a Num from its rule record, so it follows the data,
// and a figure the records do not hold fails the build (the beginner guide's `figure`).
import type { ReactElement } from "react";
import type { BeginnerGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { beginnerGuide } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { PointList, TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { feeYear } from "../../lib/value";
import { AbroadAmount, AbroadFigure, AbroadPeriod, AbroadSaid, AbroadYears } from "./abroad-parts";

const N = ({ v, prefix }: { readonly v: SiteValue; readonly prefix?: string }): ReactElement => <Num value={v} {...(prefix !== undefined && prefix !== "" ? { prefix } : {})} />;

/** The tax year a yearly figure is for, which its sentence names: a figure with none fails the build rather than print a sentence with a gap. */
const yearOf = (v: SiteValue, what: string): number => {
  if (typeof v.tax_year !== "number") throw new Error(`kupat-gemel-lehashkaa: ${what} has no tax year, which its sentence names`);
  return v.tax_year;
};

export const content: BeginnerGuideContent = {
  kind: "beginner",
  titles: beginnerGuide.pages["kupat-gemel-lehashkaa"],
  explain: ({ figure, exposure }) => {
    const ceiling = figure("KGL-03", "ceiling");
    const age = figure("PEN-26", "early_retirement_age");
    return (
      <>
        <p>
          קופת גמל להשקעה היא חיסכון שאתם <Ruled id={["KGL-01", "KGL-06"]}>פותחים בעצמכם</Ruled>, <Term prefix="ב" id="חברה מנהלת">חברה מנהלת</Term> של <Term id="קופת גמל">קופות גמל</Term>. הכסף מושקע בשוק ההון, <Term prefix="ב" id="מסלול השקעה">מסלול השקעה</Term> <Ruled id={["KGL-12", "KGL-13"]}>שאתם בוחרים</Ruled>, ואפשר למשוך אותו <Ruled id="KGL-08">בכל זמן</Ruled>.
        </p>
        <GuidePart title="כמה מפקידים, ומתי מושכים">
          <PointList
            items={[
              {
                id: "in",
                title: "מפקידים כשרוצים",
                body: (
                  <>
                    סכום אחד, הוראת קבע, או <Ruled id="KGL-07">גם וגם</Ruled>. ב־<bdi>{yearOf(ceiling, "KGL-03's ceiling")}</bdi> עד <N v={ceiling} /> בשנה, <Ruled id="KGL-02">לכל אדם</Ruled>, בכל הקופות שלו יחד. התקרה <Ruled id="KGL-03">מתעדכנת</Ruled> בכל 1 בינואר לפי <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>.
                  </>
                ),
              },
              {
                id: "out",
                title: "מושכים בכל זמן",
                body: (
                  <>
                    את כל הכסף או רק <Ruled id="KGL-08">חלק ממנו</Ruled>. לפי קריאה של האתר, <Ruled id="PF-01">אין</Ruled> <Term id="עמלה">עמלה</Term> על <Term prefix="ה" id="משיכה">משיכה</Term>: היא לא ברשימה הסגורה של מה שהחוק מתיר לחברה לגבות, והאתר לא מצא תקנה שמתירה אותה. הכסף מגיע תוך <N v={figure("KH-16", "payout_business_days")} /> ימי עסקים מהיום שבו <Ruled id="KH-16">הבקשה המלאה</Ruled> מגיעה לחברה.
                  </>
                ),
              },
            ]}
          />
        </GuidePart>
        <GuidePart title="במה הכסף מושקע">
          <p>
            קופת גמל להשקעה היא לא השקעה בפני עצמה. היא קובעת את הכללים: כמה מפקידים, מתי מושכים ואיך ממוסים. במה הכסף מושקע, את זה קובע המסלול שאתם בוחרים, ובתוכו החברה משקיעה לפי <Ruled id="KGL-12">מדיניות המסלול</Ruled>. כל חברה מציעה מסלולים משלה, למשל מסלול שעוקב אחרי <Term id="מדד מניות">מדד מניות</Term> כמו <Term id="S&P 500">S&amp;P 500</Term>, מסלול של <Term id="איגרות חוב ממשלתיות">איגרות חוב ממשלתיות</Term>, או <TextLink to={exposure("general-track")}>מסלול כללי</TextLink>, שבו החברה <Ruled id="CAT-23">מחליטה</Ruled> על התמהיל. מי שלא בוחר, <Ruled id="KGL-11">מושקע</Ruled> <Term prefix="ב" id="מסלול ברירת מחדל">מסלול ברירת המחדל</Term> של הקופה.
          </p>
          <p>
            המסלולים נבדלים בסיכון. מחקר שבדק מדינות רבות לאורך עשרות שנים מצא שמניות עולות ויורדות משנה לשנה <Ruled id="MKT-02">הרבה יותר</Ruled> מאיגרות חוב ממשלתיות. אין מסלול אחד שנכון לכולם. הבחירה תלויה בכם: מתי תצטרכו את הכסף, וכמה ירידה בדרך תוכלו לראות בלי למשוך. מי שיצטרך את הכסף בקרוב עלול לפגוש ירידה בדיוק כשהוא מושך. מחקר על מניות במדינות רבות מצא שככל שמחזיקים זמן רב יותר, הסיכוי לסיים מתחת לנקודת ההתחלה, אחרי עליית המחירים, <Ruled id="MKT-03">קטן יותר</Ruled>, אבל לא נעלם. הבחירה גם לא סופית: אפשר לעבור ממסלול למסלול, <Ruled id={["KGL-13", "TXK-04"]}>בלי מס הכנסה</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="מס הכנסה">
          <p>מס ההכנסה תלוי ברגע:</p>
          <PointList
            variant="steps"
            items={[
              {
                id: "deposit",
                title: "כשמפקידים",
                body: (
                  <>
                    אין הטבת מס: ההפקדה <Ruled id="TXK-01">לא מקטינה</Ruled> את מס ההכנסה.
                  </>
                ),
              },
              {
                id: "during",
                title: "כל עוד הכסף בקופה",
                body: (
                  <>
                    <Ruled id="TXK-03">אין מס הכנסה</Ruled> על הרווחים. וזה מה שמיוחד בקופה: אפשר לשנות את ההשקעה בדרך בלי לשלם מס הכנסה. מי שעובר ממסלול מניות למסלול <Term id="איגרת חוב">איגרות חוב</Term>, או מעביר את הכסף לקופת גמל להשקעה בחברה אחרת, <Ruled id="TXK-04">לא משלם</Ruled> מס הכנסה על הרווח שצבר עד אז, והרווח נשאר מושקע.
                  </>
                ),
              },
              {
                id: "exit",
                title: "כשמושכים",
                body: (
                  <>
                    מס הכנסה רק <Ruled id="TXK-05">על הרווח</Ruled>: עד <N v={figure("TXK-07", "rate")} /> <Term prefix="מ" id="הרווח הריאלי">הרווח הריאלי</Term>, כלומר מהרווח <Ruled id="TXK-07">שמעבר</Ruled> לעליית המחירים. גם משיכה של חלק ממוסה: כל סכום שמושכים מורכב מהפקדות ומרווח, <Ruled id="TXK-13">באותו יחס</Ruled> שיש בקופה כולה. <Ruled id="TXK-26">החברה מנכה</Ruled> <N v={figure("TXK-26", "withholding_on_gains")} /> מהרווח כמקדמה, ומי שמס ההכנסה שלו נמוך יותר מקבל את ההפרש <Term prefix="ב" id="דוח שנתי">דוח שנתי</Term> או בבקשה <Term prefix="ל" id="החזר מס">החזר מס</Term>.
                  </>
                ),
              },
              {
                id: "pension",
                title: (
                  <>
                    מגיל <N v={age} />, אם עוברים <Term prefix="ל" id="קצבה">קצבה</Term>
                  </>
                ),
                body: (
                  <>
                    מי שמושך את הכסף מהקופה משלם מס הכנסה <Ruled id="TXK-12">גם אחרי</Ruled> <N v={age} />. אבל אפשר להעביר את הכסף <Term prefix="ל" id="קופת גמל לקצבה">קופת גמל לקצבה</Term>, אם היא <Ruled id="PEN-63">מסכימה</Ruled> לקבל אותו, ולקבל ממנה <Ruled id="KGL-09">קצבה</Ruled>, סכום שמשולם כל חודש. הקצבה <Ruled id={["TXK-08", "TXK-09"]}>פטורה ממס</Ruled> הכנסה, גם על החלק שבא מהרווחים. ההעברה היא לקבלת קצבה בלבד: לפי טיוטה של <Term id="רשות שוק ההון ביטוח וחיסכון">רשות שוק ההון</Term>, אחריה <Ruled id="PEN-71">אי אפשר</Ruled> לחזור בכם, לא למשוך את הכסף בסכום אחד ולא להשאיר אותו ליורשים כפי שהוא.
                  </>
                ),
              },
            ]}
          />
        </GuidePart>
      </>
    );
  },
  // under the chart's example where the amounts entered pass the ceiling: the run counts only what KGL-03's ceiling takes each year (F-05)
  ceilingNote: ({ figure }) => (
    <>
      הקופה מקבלת עד <N v={figure("KGL-03", "ceiling")} /> בשנה, ומה שהזנתם מעבר לזה לא נספר כאן.
    </>
  ),
  facts: ({ figure, reportedFee }) => {
    const year = reportedFee ? feeYear(reportedFee.low) : null;
    return [
      {
        id: "fee",
        lead: (
          <>
            החברה גובה <Term id="דמי ניהול">דמי ניהול</Term>.
          </>
        ),
        body: (
          <>
            עד <N v={figure("PF-02", "balance_cap")} /> בשנה <Ruled id={["PF-02", "PF-03"]}>מהכסף שנצבר</Ruled>, ועד <N v={figure("PF-02", "deposit_cap")} /> מכל הפקדה.
            {reportedFee && (
              <>
                {" "}
                {year !== null && year !== "" ? <>ב־<bdi>{year}</bdi>, הממוצע</> : "הממוצע"} בכל מסלול היה בין <Num value={reportedFee.low} /> <Num value={reportedFee.high} prefix="ל־" /> בשנה מהכסף שנצבר.
              </>
            )}{" "}
            מי שקיבל הנחה עלול <Ruled id="PF-14">לאבד אותה</Ruled> כשהוא מושך, עובר מסלול או מעביר כסף.
          </>
        ),
      },
      {
        id: "loss",
        lead: <>ההפסד בהשקעות הוא שלכם.</>,
        body: (
          <>
            המדינה <Ruled id="PF-29">לא ערבה</Ruled> לכסף. הוא מוחזק בנפרד מרכוש החברה, ואם היא קורסת, הניהול עובר <Ruled id="REG-19">לחברה אחרת</Ruled>.
          </>
        ),
      },
      {
        id: "move",
        lead: <>אפשר לעבור לחברה אחרת.</>,
        body: (
          <>
            את כל הכסף או חלק ממנו, לקופת גמל להשקעה <Ruled id="KGL-10">בחברה אחרת</Ruled>. לפי קריאה של האתר, <Ruled id="PF-19">אין עמלה</Ruled> על ההעברה: התקנות לא קובעות עמלה כזו, והיא לא ברשימה הסגורה של מה שהחוק מתיר לחברה לגבות.
          </>
        ),
      },
    ];
  },
  deeper: [
    { to: "tracks", title: "המסלולים של קופת גמל להשקעה", line: "כל המסלולים בכל החברות, ומה כל אחד גבה" },
    { to: "companies", title: "החברות", line: "מי מציע קופת גמל להשקעה, ובאילו תנאים" },
    { to: "fees", title: "העמלות בעסקה שלכם", line: "כמה דמי הניהול עולים לכם לאורך השנים" },
    { to: "rules", title: "כל החוקים של קופת גמל להשקעה", line: "משיכה, מעבר בין קופות, קצבה, עם המקור של כל כלל" },
  ],
  // the record's transfer route, the self-directed provident fund, which leaves the guide list (D123) and is reached from here, and the study fund
  relatedIds: ["keren-hishtalmut", "provident-for-annuity", "ira-provident"],
  // the general track's own page, which leaves the guide list and stays linked from the guides it belongs to (D123)
  exposureIds: ["general-track"],
  termIds: ["חברה מנהלת", "קופת גמל", "מסלול השקעה", "מדד המחירים לצרכן", "איגרת חוב", "עמלה", "משיכה", "מדד מניות", "S&P 500", "איגרות חוב ממשלתיות", "מסלול ברירת מחדל", "הרווח הריאלי", "דוח שנתי", "החזר מס", "קצבה", "קופת גמל לקצבה", "רשות שוק ההון ביטוח וחיסכון", "דמי ניהול", "תשואה", "אינפלציה", "דמי ניהול מהפקדה", "חשבון ניירות ערך", "שכר נאמן", "העברת כספים בין מסלולי השקעה"],
  didYouKnow: {
    // how the same kind of saving works in four other countries (D114); every fact is read on that country's own pages, data/abroad/
    abroad: {
      heads: ["כמה אפשר להפקיד", "מס על הרווח", "מתי אפשר למשוך"],
      countries: {
        gb: {
          title: (p) => <>בבריטניה: חשבון <bdi dir="ltr">{p}</bdi></>,
          body: (f, { figure }) => {
            const age = figure("PEN-26", "early_retirement_age");
            return (
              <>
                חשבון חיסכון והשקעה עם הטבת מס, <AbroadSaid v={f("who")}>לתושבי בריטניה</AbroadSaid> מגיל <AbroadFigure v={f("min_age")} />. ההבדל מקופת גמל להשקעה: משיכה בכל גיל, גם של הכול בבת אחת, פטורה ממס על הרווח. בקופת גמל להשקעה משלמים מס הכנסה על הרווח במשיכה חד־פעמית <Ruled id="TXK-05">בכל גיל</Ruled>, ומגיל {age ? <Num value={age} /> : null} הוא פטור רק כשהכסף <Ruled id={["TXK-12", "TXK-09"]}>עובר לקצבה</Ruled>.
              </>
            );
          },
          tiles: (f) => [<>עד <AbroadAmount v={f("deposit_limit")} /> בשנת המס <AbroadPeriod v={f("deposit_limit")} /></>, <AbroadSaid v={f("tax_on_gain")}>אין</AbroadSaid>, <AbroadSaid v={f("withdraw")}>בכל עת</AbroadSaid>],
        },
        us: {
          title: (p) => <>בארצות הברית: חשבון <bdi dir="ltr">{p}</bdi></>,
          body: (f, { figure }) => {
            const age = figure("PEN-26", "early_retirement_age");
            return (
              <>
                חשבון חיסכון לפרישה. מפקידים בו <AbroadSaid v={f("who")}>עד גובה ההכנסה מעבודה באותה שנה</AbroadSaid>, ולפי ההכנסה ואופן הגשת הדוח לפעמים פחות. כמו בקופת גמל להשקעה, ההפקדה <Ruled id="TXK-01">לא מורידה</Ruled> את מס ההכנסה. ההבדל: מגיל <AbroadFigure v={f("withdraw")} />, אחרי <AbroadFigure v={f("account_years")} /> שנים לפחות מתחילת השנה של ההפקדה הראשונה, גם משיכה של הכול בבת אחת פטורה ממס הכנסה, כולל הרווח. בקופת גמל להשקעה, מגיל {age ? <Num value={age} /> : null} הרווח פטור ממס הכנסה רק כשהכסף <Ruled id={["TXK-12", "TXK-09"]}>עובר לקצבה</Ruled>.
              </>
            );
          },
          tiles: (f) => [<>עד <AbroadAmount v={f("deposit_limit")} /> בשנת <AbroadPeriod v={f("deposit_limit")} /></>, <AbroadSaid v={f("tax_on_gain")}>אין, בתנאים</AbroadSaid>, <>בלי מס הכנסה מגיל <AbroadFigure v={f("withdraw")} /></>],
        },
        fr: {
          title: (p) => <>בצרפת: תוכנית <bdi dir="ltr">{p}</bdi></>,
          body: (f) => <>תוכנית השקעה במניות של חברות אירופיות, <AbroadSaid v={f("who")}>לבגירים שהם תושבי צרפת לצורכי מס</AbroadSaid>. משיכה לפני <AbroadFigure v={f("closes_before")} /> שנים סוגרת בדרך כלל את התוכנית. אחרי <AbroadFigure v={f("exempt_after_years")} /> שנים הרווח פטור ממס הכנסה, אבל משלמים עליו מסים סוציאליים.</>,
          tiles: (f) => [<>עד <AbroadAmount v={f("deposit_limit")} /> בסך הכול</>, <>אחרי <AbroadYears v={f("exempt_after_years")} />: <AbroadSaid v={f("tax_on_gain")}>רק מסים סוציאליים</AbroadSaid></>, <><AbroadSaid v={f("withdraw")}>בכל עת</AbroadSaid>, אבל לפני <AbroadYears v={f("closes_before")} /> התוכנית בדרך כלל נסגרת</>],
        },
        it: {
          title: (p) => <>באיטליה: תוכנית <bdi dir="ltr">{p}</bdi></>,
          body: (f) => <>תוכנית חיסכון <AbroadSaid v={f("who")}>לתושבי איטליה</AbroadSaid>, שנועדה להפנות חסכונות לחברות שפועלות באיטליה. מי שמחזיק את ההשקעות <AbroadFigure v={f("holding_years")} /> שנים לפחות לא משלם מס על הרווח, <AbroadSaid v={f("investment_rules")}>כל עוד התוכנית עומדת בכללי ההשקעה שבחוק</AbroadSaid>.</>,
          tiles: (f) => [<>עד <AbroadAmount v={f("deposit_limit")} /> בשנה, <AbroadAmount v={f("deposit_total")} bare /> בסך הכול</>, <><AbroadSaid v={f("tax_on_gain")}>אין</AbroadSaid>, אחרי <AbroadYears v={f("holding_years")} /></>, <>לפני <AbroadYears v={f("holding_years")} />: <AbroadSaid v={f("withdraw")}>המס הרגיל, עם ריבית</AbroadSaid></>],
        },
      },
    },
  },
};
