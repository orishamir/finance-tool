// Guide prose for מק״מ (architecture 3.5: prose lives in content files; every figure is a Num). Written
// from the rule base (GOV, TXI, TXS, BANK, BRK, REG); the words that state a rule open it (Ruled, D116), and a
// figure from a rule opens it from its sheet. NEW copy for the founder to review (docs/copy.md holds only labels).
import { Link } from "react-router";
import type { GuideContent } from "./types";
import { YearOf } from "./year";
import { fmt } from "../../lib/format";
import { IdRef, Num, ProofsChip, Ruled, Term } from "../../components/provenance";
import { Callout, Sentence, TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { guidePath } from "../../lib/site-paths";

export const content: GuideContent = {
  what: ({ figure }) => {
    const series = figure("GOV-23", "series_outstanding");
    return (
      <>
        <p className="max-w-measure">
          מק״מ הוא הלוואה קצרה שאתם נותנים למדינה, <Ruled id="GOV-23">לכשנה</Ruled> או פחות. קונים אותו <Ruled id={["GOV-03", "GOV-26"]}>בפחות</Ruled> ממה שהמדינה מחזירה בסוף, וההפרש הוא הרווח שלכם.
        </p>
        <p className="max-w-measure">
          מי שמחזיק אותו עד הסוף <Ruled id="GOV-03">יודע מראש</Ruled> כמה שקלים יקבל, אבל לא כמה הם <Ruled id="BND-09">יהיו שווים</Ruled>. אפשר גם למכור אותו קודם, בכל <Ruled id="GOV-17">יום מסחר</Ruled>, במחיר של <Ruled id="BND-02">אותו יום</Ruled>.
        </p>
        <GuidePart title="מה מקבלים בסוף">
          <p className="max-w-measure">
            המק״מ לא משלם <Term id="ריבית">ריבית</Term> ולא <Term id="צמוד למדד המחירים לצרכן">צמוד למדד</Term>: קונים אותו במחיר נמוך <Term prefix="מה" id="שווי נקוב">שווי הנקוב</Term>. במועד <Term prefix="ה" id="פדיון">פדיון</Term> המדינה משלמת את השווי הנקוב <Ruled id={["GOV-03", "GOV-02"]}>במלואו</Ruled>. במס ההפרש נחשב <Term id="דמי ניכיון">דמי ניכיון</Term>, <Ruled id="TXI-01">כלומר ריבית</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="סדרה חדשה בכל חודש">
          <Sentence measure>
            בכל חודש מונפקת <Ruled id="GOV-23">סדרה חדשה</Ruled> לכשנה, ולכן בכל רגע יש {series ? <Num value={series} /> : null} סדרות בשוק, עם מועדי פדיון שונים.
          </Sentence>
        </GuidePart>
        <GuidePart title="כמה מרוויחים בשנה">
          <p className="max-w-measure">
            מי שמחזיק עד הסוף יודע כבר <Ruled id="GOV-26">ביום הקנייה</Ruled> מה <Term prefix="ה" id="תשואה לפדיון">תשואה לפדיון</Term> שלו. אין קופונים שצריך להשקיע מחדש בדרך. לכן התשואה לפדיון היא <Ruled id="GOV-06">בדיוק הרווח</Ruled> לשנה עד הפדיון, לפני עמלות ומס הכנסה. <ProofsChip ids={["M-02"]} />
          </p>
        </GuidePart>
      </>
    );
  },
  who: ({ figure }) => {
    const minOrder = figure("GOV-24", "min_order_makam_face_value");
    const lastDays = figure("GOV-31", "last_trading_days");
    return (
      <>
        <p className="max-w-measure">
          קונים מק״מ דרך חשבון ניירות ערך <Ruled id={["GOV-22", "BRK-32"]}>בבנק</Ruled> או <Term prefix="ב" id="בית השקעות">בית השקעות</Term> שהוא <Term id="חבר בורסה">חבר בורסה</Term>. אפשר לקנות <Term prefix="ב" id="בורסה">בורסה</Term>, בכל יום מסחר, או בהזמנה למכרז ההנפקה החודשי. בנק שאפשר לקנות דרכו מק״מ <Ruled id="BANK-15">חייב להציג</Ruled> אותו ליד הפיקדונות והקרנות הכספיות, תחת הכותרת <Term id="מוצרי שוק הכסף">מוצרי שוק הכסף</Term>, בלי להעדיף אף מוצר.
        </p>
        <Sentence measure>
          בבורסה, במסחר הרציף, פקודה היא של {minOrder ? <Num value={minOrder} display={fmt.nisWhole(Number(minOrder.value))} /> : null} שווי נקוב לפחות. בשלבים אחרים של יום המסחר, כמו לפני הפתיחה ולפני הנעילה, הכללים מאפשרים פקודה של יחידת מסחר אחת. אבל גודל היחידה של המק״מ לא כתוב במדריך המסחר. שאלה פתוחה <IdRef id="GOV OQ7" end="." /> הבנק או בית ההשקעות יכולים לקבוע בתעריפון <Ruled id="GOV-24">מינימום משלהם</Ruled>. יום המסחר האחרון בסדרה הוא {lastDays ? <Num value={lastDays} /> : null} ימי מסחר לפני הפדיון.
        </Sentence>
        <p className="max-w-measure">
          <Term prefix="ה" id="מנפיק">מנפיק</Term> של המק״מ לציבור הוא <Term id="בנק ישראל">בנק ישראל</Term>, שקונה אותו <Ruled id="GOV-01">מהממשלה</Ruled> ומנהל אותו. במכרז עצמו מציעים ישירות <Ruled id="GOV-05">רק חברי</Ruled> <Term id="מסלקת הבורסה">מסלקת הבורסה</Term>. בנק ישראל <Ruled id="GOV-22">לא מציין</Ruled> להזמנה של אדם פרטי במכרז סכום מינימלי או עמלה. שאלה פתוחה <IdRef id="GOV OQ2" end="." />
        </p>
      </>
    );
  },
  // the run buys makam with every monthly deposit, whatever its size; the exchange's minimum order may not allow that (GOV-24, GOV OQ7)
  chartNote: ({ figure }) => {
    const minOrder = figure("GOV-24", "min_order_makam_face_value");
    return minOrder ? (
      <>
        הגרף קונה מק״מ בכל הפקדה, גם בסכום קטן. בבורסה, במסחר הרציף, פקודה היא של <Num value={minOrder} display={fmt.nisWhole(Number(minOrder.value))} /> שווי נקוב לפחות, ולכן ייתכן שהפקדה קטנה מזה לא תקנה מק״מ בפועל.
      </>
    ) : null;
  },
  termIds: ["שווי נקוב", "פדיון", "דמי ניכיון", "ריבית", "תשואה לפדיון", "מוצרי שוק הכסף", "רווח הון ריאלי", "ניכוי מס במקור", "תשואה ברוטו", "דמי ניהול פיקדון ניירות ערך", "אג\"ח סחיר", "אג\"ח ממשלתית קצרה", "לא צמוד", "איגרת חוב", "דוח שנתי", "רווח הון", "מסלקת הבורסה", "בורסה", "חבר בורסה", "קופת גמל בניהול אישי", "דמי חשבון קבועים", "הרווח הריאלי", "קרנות כספיות יומיות", "מנהל קרן", "קרן כספית", "קנס שבירה", "פיקדון", "צמוד למדד המחירים לצרכן", "עמלת קנייה ומכירה", "מס רווחי הון", "אינפלציה"],
  afterTax: ({ figure }) => {
    const rate = figure("TXI-11", "rate");
    const saleRate = figure("TXI-12", "rate");
    const sixty = figure("TXG-04", "age");
    const ceiling = figure("TXG-17", "securities_proceeds_ceiling");
    const interestCeiling = figure("TXG-17", "interest_ceiling");
    return (
      <>
        <Sentence measure>
          מי שמחזיק עד הפדיון משלם מס הכנסה של {rate ? <Num value={rate} /> : null} על ההפרש, כי ההפרש <Ruled id="TXI-11">הוא ריבית</Ruled> והמס עליה קבוע.
        </Sentence>
        <Sentence measure>
          מי שמוכר לפני הפדיון משלם {saleRate ? <Num value={saleRate} /> : null} מכל הרווח, בלי ניכוי של האינפלציה: הרווח כולו נחשב <Term id="רווח הון ריאלי">רווח הון ריאלי</Term>. בחוק השיעור הזה <Ruled id="TXI-12">הוא תקרה</Ruled>, וזה גם השיעור שהבנק מנכה מהרווח. האתר לא יודע איך מחיר המכירה מתחלק בין ניכיון לרווח הון. שאלה פתוחה <IdRef id="TXI OQ3" end="." />
        </Sentence>
        <Sentence measure>
          בפדיון מס ההכנסה <Ruled id="TXI-11">מנוכה במקור</Ruled>, ובמכירה הבנק או חבר הבורסה <Ruled id="TXS-05">מנכים</Ruled> <Term id="ניכוי מס במקור">מס במקור</Term>. תושב שכל ההכנסה שלו מהסוגים שבתקנות, כל סוג מתחת לתקרה שלו, והמס עליה נוכה במלואו במקור, <Ruled id="TXG-17">לא חייב</Ruled> <Term prefix="ב" id="דוח שנתי">דוח שנתי</Term>. התקרות שנוגעות למק״מ: {interestCeiling ? <>עד <Num value={interestCeiling} display={fmt.nisWhole(Number(interestCeiling.value))} /> ריבית בשנה</> : null}{ceiling ? <> ועד <Num value={ceiling} display={fmt.nisWhole(Number(ceiling.value))} /> תמורת מכירות בשנה</> : null}<YearOf v={interestCeiling ?? ceiling} plural />. התקנות <Ruled id="TXG-18">מוציאות מהפטור</Ruled>, בין היתר, את מי שלו, לבן או לבת הזוג או לילד מתחת לגיל <bdi>18</bdi> יש נכסים בחו״ל או חשבונות בבנק בחו״ל מעל הסף שבתקנות.
        </Sentence>
        <Callout tone="blocked" className="max-w-measure">
          <span className="font-medium">מגיל {sixty ? <Num value={sixty} /> : null}.</span> ההקלה במס לפי מדרגות נמוכות חלה על שיעורים <Ruled id="TXG-04">שהם תקרה</Ruled>. השיעור על רווח ממכירה לפני הפדיון הוא תקרה. בהכנסה נמוכה המס עליו יכול להיות נמוך יותר, אבל האתר עוד לא מחשב את זה. השיעור על ריבית לא צמודה מנוסח <Ruled id="TXI-19">כשיעור קבוע</Ruled>. לא נמצאה הכרעה של <Term id="רשות המסים">רשות המסים</Term>, ולכן האתר לא מפחית אותו. שאלה פתוחה <IdRef id="TXI OQ9" end="." />
        </Callout>
      </>
    );
  },
  risks: () => (
    <>
      <p className="max-w-measure">
        את השווי הנקוב <Ruled id="GOV-02">משלמת המדינה</Ruled> מהכנסותיה הכלליות, לא הבנק ולא <Term prefix="ה" id="ברוקר">ברוקר</Term>. בנק ישראל מתאר את המק״מ כהשקעה שנחשבת <Ruled id="GOV-26">חסרת סיכון</Ruled>, עם תשואה ידועה מראש. למי שמחזיק עד הפדיון הסכום בשקלים <Ruled id="GOV-03">ידוע מראש</Ruled>, אבל לא מה הוא <Ruled id="BND-09">יקנה</Ruled>.
      </p>
      <p className="max-w-measure">
        מי שמוכר קודם מקבל את <Ruled id="BND-02">מחיר השוק</Ruled> של אותו יום. המחיר הזה <Ruled id="BND-01">זז הפוך</Ruled> לריבית: כשהריבית במשק עולה, המחיר יורד, כי מק״מ חדש נותן תשואה גבוהה יותר. אבל כל סדרה מונפקת <Ruled id="GOV-23">לכשנה</Ruled>, ולכן שינוי בריבית מזיז את המחיר רק מעט: בערך השינוי בריבית <Ruled id={["BND-04", "GOV-06"]}>כפול החלק</Ruled> מהשנה שנשאר. באיגרת חוב ארוכה אותו שינוי מזיז את המחיר הרבה יותר, כמו שמוסבר <TextLink to={guidePath("bond")}>בעמוד על איגרות חוב</TextLink>. <ProofsChip ids={["M-01", "M-03"]} />
      </p>
      <p className="max-w-measure">
        המק״מ <Ruled id="GOV-03">לא צמוד</Ruled> למדד: אם המחירים עולים יותר מהתשואה, הכסף שווה פחות בסוף.
      </p>
      <p className="max-w-measure">
        {/* D6: how the account keeps the paper is the account's, said once on its page, not copied here */}
        הנייר מוחזק בחשבון ניירות ערך. איך החשבון שומר על נכסי הלקוחות, ומה קורה אם הבנק או בית ההשקעות קורסים, מוסבר בעמוד של <Link to="/guide/brokerage-account" className="text-link hover:underline">חשבון ניירות ערך</Link>.
      </p>
    </>
  ),
  use: ({ figure }) => {
    const makamMonths = figure("MF-29", "max_makam_term_months");
    const rate = figure("TXI-11", "rate");
    const fundRate = figure("TXS-12", "rate");
    return (
    <>
      <p className="max-w-measure">
        כסף שצריך לשבת כמה חודשים עד שנה, כשרוצים <Term id="תשואה">תשואה</Term> <Ruled id="GOV-26">ידועה מראש</Ruled> ואפשרות למכור בכל <Ruled id="GOV-17">יום מסחר</Ruled>.
      </p>
      <p className="max-w-measure">
        <span className="font-medium">לחדש כל שנה.</span> אפשר לקנות מק״מ חדש <Ruled id="GOV-23">בכל פדיון</Ruled>, ולהחזיק כך כסף לאורך שנים. אז המחיר כמעט לא זז בדרך, אבל הריבית לא ננעלת: בכל חידוש מקבלים את התשואה של <Ruled id="BND-08">אותו יום</Ruled>, גבוהה יותר אם הריבית עלתה ונמוכה יותר אם ירדה. מי שרוצה לדעת מראש מה ירוויח לכמה שנים צריך <Term id="איגרת חוב">איגרת חוב</Term> ארוכה יותר, שהמחיר שלה <Ruled id="BND-12">זז יותר</Ruled> בדרך. <ProofsChip ids={["M-08"]} />
      </p>
      <p className="max-w-measure">
        מול <Term id="פיקדון">פיקדון</Term> <Term id="לא צמוד">לא צמוד</Term> בבנק: כשמחזיקים עד הסוף, בשניהם המס הוא <Ruled id={["TXI-03", "TXI-11"]}>שיעור קבוע</Ruled> מהריבית הנומינלית. מק״מ שנמכר לפני הפדיון ממוסה על <Term prefix="ה" id="רווח הון">רווח הון</Term>, בשיעור <Ruled id="TXI-12">שהוא תקרה</Ruled>. בפיקדון צמוד למדד במלואו המס הוא רק על הריבית <Ruled id="TXI-05">שמעל עליית</Ruled> המדד. במק״מ <Ruled id="GOV-17">אין נעילה</Ruled> ואין <Term id="קנס שבירה">קנס שבירה</Term>. בנק <Ruled id="BRK-17">לא יכול</Ruled> לגבות עליו <Term id="דמי ניהול פיקדון ניירות ערך">דמי ניהול פיקדון ניירות ערך</Term>, וזה כלל של בנקים בלבד. מצד שני <Ruled id="BANK-18">מותר לגבות</Ruled> עליו עמלות קנייה, מכירה ופדיון. <Term prefix="ה" id="תשואה ברוטו">תשואה ברוטו</Term> שמוצגת בבנק היא לפני <Term prefix="ה" id="עמלה">עמלות</Term> והמס.
      </p>
      <p className="max-w-measure">
        מול <Term id="קרן כספית">קרן כספית</Term>: כשיש לבנק הסכם הפצה עם <Term id="מנהל קרן">מנהל הקרן</Term>, התקנות <Ruled id="MF-71">אוסרות</Ruled> על הבנק לגבות מכם עמלת קנייה על הקרן. <Term id="קרנות כספיות יומיות">קרן כספית יומית</Term> פטורה נזילה בכל יום מסחר, והמס בה נגבה <Ruled id="TXS-12">רק בפדיון</Ruled> ורק על <Term id="הרווח הריאלי">הרווח הריאלי</Term>. מי מנצח תלוי <Term prefix="ב" id="אינפלציה">אינפלציה</Term> ובעלויות. מי שמחזיק מק״מ עד הפדיון משלם מס הכנסה של {rate ? <Num value={rate} /> : null} מכל ההפרש. בקרן כספית פטורה משלמים <Term id="מס רווחי הון">מס רווחי הון</Term> של עד {fundRate ? <Num value={fundRate} /> : null} רק מהרווח שמעבר לאינפלציה. באותה תשואה לפני מס, כשהאינפלציה נמוכה, המס במק״מ נמוך יותר. כשהיא גבוהה, המס בקרן נמוך יותר. <ProofsChip ids={["M-10"]} /> מעבר למס, בקרן יורדים דמי הניהול שלה, ובמק״מ העמלות של החשבון. בסכומים קטנים או בתקופות קצרות מאוד, עמלת המינימום במק״מ יכולה להכריע.
      </p>
      <p className="max-w-measure">
        <Term prefix="ל" id={'אג"ח ממשלתית קצרה'}>אג״ח ממשלתית קצרה</Term> של משרד האוצר יש <Ruled id="GOV-15">מבנה דומה</Ruled>, אבל היא <Term id={'אג"ח סחיר'}>נייר סחיר</Term> נפרד, בלי הפטור מדמי ניהול הפיקדון.
      </p>
      <p className="max-w-measure">
        <Term id="עמלת קנייה ומכירה">עמלות הקנייה והמכירה</Term>, <Term prefix="ו" id="דמי חשבון קבועים">דמי חשבון קבועים</Term> אם החברה גובה אותם, נקבעים בידי <Ruled id={["BRK-16", "BRK-24"]}>כל חברה</Ruled>. ראו במדריך: <Link to="/guide/brokerage-account" className="text-link hover:underline">חשבון ניירות ערך</Link>.
      </p>
      {/* D6: makam's exposure page folded into this one; what it said about holding makam without buying it */}
      <Sentence measure>
        אפשר להחזיק מק״מ גם בעקיפין: <Link to="/guide/money-market-fund-daily" className="text-link hover:underline">קרן כספית</Link> יכולה להחזיק מק״מ שנותרו לו עד {makamMonths ? <Num value={makamMonths} /> : null} חודשים לפדיון, לצד איגרות חוב <Ruled id="MF-29">קצרות</Ruled>, פיקדונות ומזומן. בחשבון <Term prefix="ב" id="קופת גמל בניהול אישי">ניהול אישי</Term> קונים אותו <Ruled id="IRA-11">ישירות</Ruled>, כמו בחשבון ניירות ערך.
      </Sentence>
    </>
    );
  },
};
