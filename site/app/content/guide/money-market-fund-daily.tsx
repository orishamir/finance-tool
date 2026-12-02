// The money-market fund's beginner guide (D122), one guide for the daily and the renewable fund (D123): what it is, how much it earns, why
// its risk is low, when the money comes back, the renewable fund in a section of its own (where the renewable fund's guide address leads,
// guideFoldSections), and how to buy; then two facts, the pages that go deeper and the guides beside it. The words that carry a rule open
// it (Ruled, D116), each rule once in a paragraph; every figure is a Num from its rule record, and a figure the records do not hold fails
// the build (the beginner guide's `figure`). No worked number examples: the chart is the example.
import type { BeginnerGuideContent } from "./types";
import { beginnerGuide } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { guideFoldSections, guidePath } from "../../lib/site-paths";

export const content: BeginnerGuideContent = {
  kind: "beginner",
  titles: beginnerGuide.pages["money-market-fund-daily"],
  explain: () => (
    <>
      <p>
        קרן כספית היא <Term id="קרן נאמנות">קרן נאמנות</Term> שמשקיעה רק בנכסים <Ruled id="MF-29">קצרי טווח</Ruled>: <Term id={'מק"מ'}>מק״מ</Term>, <Term id="איגרת חוב">איגרות חוב</Term> קצרות <Term prefix="ו" id="פיקדון">פיקדונות</Term>. קונים בה <Term id="יחידה">יחידות</Term>, והחלק שלכם בקרן הוא <Ruled id="MF-01">לפי מספר</Ruled> היחידות שלכם.
      </p>
      <GuidePart title="כמה מרוויחים">
        <p>מרוויחים כשמוכרים את היחידות במחיר גבוה ממה ששילמתם.</p>
        <p>
          המחיר עולה כי הנכסים בקרן משלמים <Term id="ריבית">ריבית</Term>. <Ruled id={["MF-09", "MF-16"]}>כל יום</Ruled> מסחר הריבית נכנסת <Term prefix="ל" id="מחיר קנייה">מחיר היחידה</Term>, אחרי שיורדים ממנה <Term id="דמי ניהול">דמי הניהול</Term>.
        </p>
        <p>
          {/* MF-34 is opened once in the paragraph: by the words that say the return follows the Bank of Israel rate */}
          הריבית הזו <Ruled id="MF-34">הולכת אחרי</Ruled> <Term id="ריבית בנק ישראל">ריבית בנק ישראל</Term>: <Term prefix="כש" id="בנק ישראל">בנק ישראל</Term> מעלה את הריבית, הקרן מרוויחה יותר, וכשהוא מוריד אותה, פחות. אין <Term id="תשואה">תשואה</Term> מובטחת, ואפשר לדעת רק כמה הקרן הרוויחה בעבר.
        </p>
      </GuidePart>
      <GuidePart title="למה הסיכון נמוך">
        <p>
          {/* MF-41 is opened once in the paragraph, by "נמוך יחסית": its card also lists the interest-rate risk behind "לרדת" */}
          הנכסים נפרעים תוך זמן <Ruled id="MF-30">קצר</Ruled>, ולכן שינוי בריבית כמעט לא מזיז את המחיר. <Term id="רשות ניירות ערך">רשות ניירות ערך</Term> מתארת את הקרנות האלה כבעלות סיכון <Ruled id="MF-41">נמוך יחסית</Ruled>, אבל לא כחסרות סיכון. המחיר יכול גם <Ruled id="MF-07">לרדת</Ruled>, למשל כשהריבית עולה או כשמי שחייב לקרן כסף לא משלם, והפסד כזה <Ruled id="REG-10">לא מוגן</Ruled>.
        </p>
      </GuidePart>
      <GuidePart title="מתי הכסף חוזר">
        <p>
          ברוב הקרנות הכספיות מוכרים <Ruled id="MF-34">בכל יום</Ruled> מסחר, ולכן קוראים להן יומיות. הכסף מגיע <Ruled id={["MF-74", "MF-10"]}>באותו יום</Ruled>, או ביום המסחר הבא אם נתתם את ההוראה מאוחר.
        </p>
      </GuidePart>
      <GuidePart id={guideFoldSections["money-market-fund-renewable"]} title="קרן כספית מתחדשת">
        <p>
          {/* MF-35 is opened once in the paragraph, by the fixed dates; MF-08 holds the legal name */}
          בקרן כספית מתחדשת מוכרים רק <Ruled id={["MF-35", "MF-08"]}>במועדים קבועים</Ruled>, למשל פעם בחודש, ולכן בחוק היא נקראת קרן מועדים קבועים. מי שלא מוכר במועד, הכסף שלו מושקע מחדש עד המועד הבא.
        </p>
        <p>
          בגלל שאי אפשר למכור בין המועדים, הקרן יכולה לפרסם מראש כמה היא צפויה להרוויח עד המועד הבא: היא מחזיקה <Ruled id={["MF-36", "MF-79"]}>בעיקר</Ruled> פיקדונות ומק״מ שנגמרים עד אז, ולכן היא יודעת כמה יחזור מהם. אבל זו <Term id="תשואה צפויה">תשואה צפויה</Term>, <Ruled id={["MF-37", "MF-35"]}>לא מובטחת</Ruled>, כי חלק מהנכסים יכול להיגמר אחרי המועד.
        </p>
        <p>
          רשות ניירות ערך בנתה את הקרן הזו <Ruled id="MF-80">כחלופה</Ruled> לפיקדון בבנק: גם בפיקדון הכסף נעול עד תאריך, ויודעים מראש כמה ירוויחו. ההבדל הוא שבפיקדון הריבית כתובה בהסכם, ולפעמים אפשר <Ruled id="BANK-06">לשבור</Ruled> אותו בהסכמת הבנק. בקרן התשואה היא הערכה, ואי אפשר למכור לפני המועד.
        </p>
      </GuidePart>
      <GuidePart title="איך קונים">
        <p>
          קונים <TextLink to={guidePath("brokerage-account")}>בחשבון ניירות ערך</TextLink>, בבנק או אצל <Term id="ברוקר">ברוקר</Term>, ובדרך כלל <Ruled id="MF-15">אין מינימום</Ruled>.
        </p>
      </GuidePart>
    </>
  ),
  facts: ({ figure }) => {
    const withheld = figure("TXS-05", "withholding_rate_real_gain");
    const noAgreement = figure("MF-71", "distribution_fee_max_without_agreement");
    return [
      {
        id: "tax",
        lead: (
          <>
            מנכים <Num value={withheld} /> מהרווח מעל <Term prefix="ה" id="אינפלציה">אינפלציה</Term>, רק כשמוכרים
          </>
        ),
        body: (
          <>
            ברוב הקרנות הכספיות <Ruled id={["TXS-24", "TXS-08"]}>הקרן עצמה</Ruled> לא משלמת מס. כשמוכרים, הבנק או הברוקר{" "}
            <Ruled id={["TXS-05", "TXS-09"]}>
              מנכה <Num value={withheld} />
            </Ruled>{" "}
            <Term prefix="מ" id="הרווח הריאלי">
              הרווח הריאלי
            </Term>
            , הרווח שמעל עליית המחירים, לפני שהכסף מגיע אליכם.
          </>
        ),
      },
      {
        id: "bank-fees",
        lead: (
          <>
            בבנק אין <Term id="עמלת קנייה ומכירה">עמלת קנייה ומכירה</Term>
          </>
        ),
        body: (
          <>
            {/* MF-71 is opened once in the paragraph, by "אוסר"; the fee without an agreement is its figure, which opens it from its sheet. MF-24
                is carried by "מקבל", since the fund manager is a term, and a rule's words never wrap a term */}
            החוק <Ruled id="MF-71">אוסר</Ruled> על בנק לגבות על קרן כספית עמלת קנייה, מכירה או <Term id="פדיון">פדיון</Term>, ולא <Term id="דמי ניהול פיקדון ניירות ערך">דמי ניהול פיקדון ניירות ערך</Term>. את שכרו הוא <Ruled id="MF-24">מקבל</Ruled> <Term prefix="מ" id="מנהל קרן">מנהל הקרן</Term>, לפי הסכם ביניהם. רק בנק שאין לו הסכם כזה יכול לגבות מכם <Term id="עמלה">עמלה</Term>, עד <Num value={noAgreement} /> בשנה.
          </>
        ),
      },
    ];
  },
  deeper: [
    { to: "rules", title: "כל החוקים של קרן כספית", line: "נכסים, מחיר, פדיון ומס, עם המקור של כל כלל" },
    { to: "fees", title: "העמלות בעסקה שלכם", line: "כמה עולה להחזיק קרן כספית אצל כל בנק וברוקר" },
  ],
  relatedIds: ["makam", "bank-deposit", "brokerage-account"],
  // the explanation's and the facts' terms, then those the chart opens (the current account it is set against, the designated hour), then
  // the rows of the daily and the renewable fund a search opens on this page
  termIds: ["קרן נאמנות", 'מק"מ', "איגרת חוב", "פיקדון", "יחידה", "ריבית", "מחיר קנייה", "דמי ניהול", "ריבית בנק ישראל", "בנק ישראל", "תשואה", "רשות ניירות ערך", "תשואה צפויה", "ברוקר", "אינפלציה", "הרווח הריאלי", "עמלת קנייה ומכירה", "פדיון", "דמי ניהול פיקדון ניירות ערך", "מנהל קרן", "עמלה", "חשבון עובר ושב", "השעה היעודה", "קרן כספית", "קרנות כספיות יומיות", "קרן כספית מתחדשת", 'קרן כספית מט"ח', "עמלת הפצה", "בעלי היחידות", "מפיץ", "נאמן", "מס נוסף", "נומינלי", "ניכוי בפדיון", "ניכוי מס במקור", "רווח הון ריאלי"],
};
