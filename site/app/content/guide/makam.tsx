// The makam's beginner guide (D122): what it is and the two things its terms fix, who pays, how much it earns and who sets the yield, why
// its price hardly moves with the rate, that it is not linked, and how to buy it; then two facts, the pages that go deeper and the guides
// beside it. The words that carry a rule open it (Ruled, D116); every figure is a Num from its rule record, and a figure the records do
// not hold fails the build (the beginner guide's `figure`). No worked number examples: the chart is the example, with the reader's amount.
import type { BeginnerGuideContent } from "./types";
import { beginnerGuide } from "../../copy";
import { Num, ProofsChip, Ruled, Term } from "../../components/provenance";
import { PointList, TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { guidePath } from "../../lib/site-paths";

export const content: BeginnerGuideContent = {
  kind: "beginner",
  titles: beginnerGuide.pages.makam,
  explain: () => (
    <>
      <p>
        מק״מ הוא הלוואה קצרה שאתם נותנים למדינה, לתקופה של <Ruled id="GOV-26">עד שנה</Ruled>. הוא לא משלם <Term id="ריבית">ריבית</Term> בדרך: קונים אותו <Ruled id="GOV-03">בפחות</Ruled> מהסכום שהמדינה מחזירה בסוף, וההפרש הוא הרווח שלכם.
      </p>
      <p>בתנאים של כל מק״מ יש שני דברים:</p>
      <PointList
        items={[
          { id: "face", title: <Term id="שווי נקוב">שווי נקוב</Term>, body: <>הסכום שהמדינה מחזירה לכם בסוף.</> },
          {
            id: "redemption",
            title: <Term id="פדיון">פדיון</Term>,
            body: (
              <>
                היום שבו המק״מ נגמר והמדינה מחזירה את השווי הנקוב. הוא נקבע <Ruled id="GOV-03">מראש</Ruled>, כשהסדרה מונפקת.
              </>
            ),
          },
        ]}
      />
      <GuidePart title="מי משלם">
        <p>
          את השווי הנקוב <Ruled id="GOV-02">משלמת המדינה</Ruled>, מההכנסות ומהנכסים שלה, ולא הבנק או <Term prefix="ה" id="ברוקר">ברוקר</Term> שדרכו קניתם. את המק״מ מוכר לציבור <Term id="בנק ישראל">בנק ישראל</Term>, שקונה אותו <Ruled id="GOV-01">מהממשלה</Ruled>, והוא מתאר אותו כהשקעה שנחשבת <Ruled id="GOV-26">חסרת סיכון</Ruled>.
        </p>
      </GuidePart>
      <GuidePart title="כמה מרוויחים">
        <p>
          מי שמחזיק עד הפדיון מרוויח את ההפרש בין מה ששילם לשווי הנקוב. מי שמוכר קודם מקבל את המחיר <Term prefix="ב" id="בורסה">בורסה</Term> <Ruled id="BND-02">באותו יום</Ruled>, ומרוויח את ההפרש בינו לבין מה ששילם.
        </p>
        <p>
          את <Term prefix="ה" id="תשואה">תשואה</Term> קובעים הקונים: במכרז החודשי בנק ישראל מוכר קודם למי שמבקש את <Ruled id="GOV-04">התשואה הנמוכה</Ruled> ביותר, ואחר כך היא נקבעת במסחר בבורסה. לפי בנק ישראל, היא <Ruled id="BND-16">נגזרת</Ruled> מהציפיות לריבית שלו.
        </p>
        <p>
          {/* M-02 proves what GOV-06's price convention gives a holder: the yield to redemption is the yearly gain to the agora */}
          מי שמחזיק עד הפדיון יודע מראש כמה ירוויח בשנה: זו <Term prefix="ה" id="תשואה לפדיון">תשואה לפדיון</Term>, והיא <Ruled id="GOV-06">בדיוק</Ruled> הרווח שלו, לפני <Term id="עמלה">עמלות</Term> ומס. <ProofsChip ids={["M-02"]} />
        </p>
      </GuidePart>
      <GuidePart title="למה המחיר כמעט לא זז עם הריבית">
        <p>
          <Term prefix="כש" id="ריבית בנק ישראל">ריבית בנק ישראל</Term> עולה, מי שקונה מכם את המק״מ יכול לקבל יותר במק״מ חדש, ולכן המחיר <Ruled id="BND-01">יורד</Ruled>. אבל ההפרש נוגע רק לזמן שנשאר עד הפדיון, שנה לכל היותר, ולכן המחיר זז <Ruled id="BND-04">מעט</Ruled>. <TextLink to={guidePath("bond")}>באיגרת חוב</TextLink> ארוכה אותו שינוי מזיז את המחיר הרבה יותר.
        </p>
      </GuidePart>
      <GuidePart title="לא צמוד למדד">
        <p>
          המק״מ <Term id="לא צמוד">לא צמוד</Term> למדד: הסכום שחוזר <Ruled id="GOV-03">קבוע</Ruled> בשקלים, ואם המחירים עולים, הוא <Ruled id="BND-09">יקנה פחות</Ruled>.
        </p>
      </GuidePart>
      <GuidePart title="איך קונים">
        <p>
          קונים מק״מ <TextLink to={guidePath("brokerage-account")}>בחשבון ניירות ערך</TextLink>, <Ruled id={["GOV-22", "BRK-32"]}>בבנק</Ruled> או אצל ברוקר: בבורסה, או במכרז שבו בנק ישראל מנפיק <Ruled id="GOV-23">סדרה חדשה</Ruled> כל חודש. אפשר גם להחזיק מק״מ דרך <Term id="קרן כספית">קרן כספית</Term>.
        </p>
      </GuidePart>
    </>
  ),
  facts: ({ figure }) => {
    const rate = figure("TXI-11", "rate");
    return [
      {
        id: "tax",
        lead: (
          <>
            מנכים מראש <Num value={rate} /> מהרווח
          </>
        ),
        body: (
          <>
            {/* what is certain in both cases is the withholding: a fixed 15% on the discount at redemption (TXI-11), and 15% withheld from a
                sale's gain (TXS-05), whose tax is a ceiling (TXI-12), not said here (the founder, 2026-12-02) */}
            בין אם מחזיקים עד הפדיון ובין אם מוכרים קודם,{" "}
            <Ruled id={["TXI-11", "TXS-05"]}>
              מנכים <Num value={rate} />
            </Ruled>{" "}
            מהרווח לפני שהכסף מגיע אליכם.
          </>
        ),
      },
      {
        id: "custody",
        lead: <>בבנק אין דמי ניהול פיקדון על מק״מ</>,
        body: (
          <>
            בנק <Ruled id="BRK-17">לא יכול</Ruled> לגבות על מק״מ <Term id="דמי ניהול פיקדון ניירות ערך">דמי ניהול פיקדון ניירות ערך</Term>, והכלל הזה חל רק על בנקים. מצד שני <Ruled id="BANK-18">מותר</Ruled> לבנק לגבות עמלות קנייה, מכירה ופדיון.
          </>
        ),
      },
    ];
  },
  deeper: [
    { to: "fees", title: "העמלות בעסקה שלכם", line: "כמה עולה לקנות, להחזיק ולמכור מק״מ אצל כל בנק וברוקר" },
    { to: "rules", title: "כל החוקים של מק״מ", line: "הנפקה, מסחר ומס, עם המקור של כל כלל" },
  ],
  relatedIds: ["bond", "money-market-fund-daily", "bank-deposit", "brokerage-account"],
  // the explanation's and the facts' terms, then those the chart opens (its tax lines and the custody line, and the deposit it is set
  // against), then the rows of makam a search opens on this page
  termIds: ["שווי נקוב", "פדיון", "ברוקר", "בנק ישראל", "בורסה", "תשואה לפדיון", "לא צמוד", "קרן כספית", "דמי ניהול פיקדון ניירות ערך", "ריבית", "תשואה", "עמלה", "ריבית בנק ישראל", "שנת המס", "בית השקעות", "רווח הון", "פיקדון", "דמי חשבון קבועים", "עמלת קנייה ומכירה", 'אג"ח ממשלתית קצרה', 'אג"ח סחיר', "דמי ניכיון", "ניכוי מס במקור", "רווח הון ריאלי", "תשואה ברוטו"],
};
