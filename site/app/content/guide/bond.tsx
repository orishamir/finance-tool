// The bond guide (an idea guide, D122 and D123): what a bond is and what its terms fix, why its price moves with rates and moves more the
// longer it runs, what holding to redemption gives against selling, the yield to redemption, who borrows (the state, or a company with its
// credit risk, ratings and trustee: corporate bonds are this paragraph, D69), and linked or not; then its facts and the pages that go deeper.
// Every sentence that states a rule carries it (Ruled, D116); every figure is a Num from its rule record. The bond of 1,000 ₪ at 4% for five
// years is arithmetic of its own terms, said to be an example.
import type { IdeaGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { guideIndex } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { PointList, TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { entryPage } from "../../lib/guide-list";
import { guideListPath, guidePath, rulesPath } from "../../lib/site-paths";

const N = ({ v, prefix }: { v: SiteValue; prefix?: string }) => <Num value={v} {...(prefix ? { prefix } : {})} />;

export const content: IdeaGuideContent = {
  explain: () => (
    <>
      <p>
        <Term id="איגרת חוב">איגרת חוב</Term> היא הלוואה שאתם נותנים, למדינה או לחברה. <Ruled id="SHR-15">התנאים של האיגרת קובעים מראש</Ruled> כמה כסף יחזור אליכם, כמה <Term id="ריבית">ריבית</Term> תקבלו בדרך, ומתי:
      </p>
      <PointList
        items={[
          {
            id: "face",
            title: <Term id="שווי נקוב">שווי נקוב</Term>,
            body: <>הסכום שהלווה מחזיר בסוף.</>,
          },
          {
            id: "coupon",
            title: <Term id="קופון">קופון</Term>,
            body: (
              <>
                הריבית, <Ruled id={["GOV-11", "GOV-13", "GOV-14"]}>שמשולמת בדרך במועדים קבועים</Ruled>.
              </>
            ),
          },
          {
            id: "redemption",
            title: <Term id="פדיון">פדיון</Term>,
            body: (
              <>
                התאריך שבו <Ruled id={["GOV-11", "GOV-13", "CORP-01"]}>הלווה מחזיר את השווי הנקוב</Ruled>, והאיגרת נגמרת.
              </>
            ),
          },
        ]}
      />
      <p>
        בחשבון לדוגמה: איגרת עם שווי נקוב של <bdi>1,000 ₪</bdi> וקופון של <bdi>4%</bdi> בשנה, לחמש שנים, משלמת <bdi>40 ₪</bdi> בכל שנה, ו־<bdi>1,000 ₪</bdi> בסוף. בסך הכול <bdi>1,200 ₪</bdi>.
      </p>
      <p>
        את האיגרת אפשר למכור לפני הפדיון: <Ruled id={["GOV-17", "CORP-18"]}>היא נסחרת</Ruled> <Term prefix="ב" id="בורסה">בורסה</Term>, ולכן יש לה מחיר בכל יום מסחר. <Ruled id="GOV-30">המחיר נכתב לכל 100 ₪ של שווי נקוב</Ruled>: מחיר של <bdi>97</bdi> פירושו שמשלמים <bdi>97 ₪</bdi> על איגרת שתחזיר <bdi>100 ₪</bdi>.
      </p>
      <GuidePart title="למה המחיר זז עם הריבית">
        <p>
          <Ruled id="BND-01">כשהריבית במשק עולה, המחיר של איגרת חוב בדרך כלל יורד</Ruled>, וכשהריבית יורדת, המחיר עולה. נניח שקניתם איגרת שמשלמת <bdi>3%</bdi> בשנה, ואחר כך הריבית עלתה, ואיגרות חדשות משלמות <bdi>5%</bdi>. אף אחד לא ישלם מחיר מלא על האיגרת שלכם כשאפשר לקנות איגרת חדשה שמשלמת יותר. לכן המחיר שלה יורד, עד שמי שקונה אותה מרוויח בערך כמו באיגרת החדשה. גם <Term prefix="ב" id={'אג"ח בריבית קבועה'}>איגרת בריבית קבועה</Term>: מה שקבוע הוא הקופון, לא המחיר.
        </p>
      </GuidePart>
      <GuidePart title="להחזיק עד הפדיון, או למכור קודם">
        <p>
          <Ruled id="BND-02">מי שמחזיק את האיגרת עד הפדיון מקבל מה שהתנאים קבעו. מי שמוכר קודם מקבל את המחיר בבורסה באותו יום</Ruled>, שיכול להיות גבוה ממה ששילם או נמוך ממנו. כלומר, השווי הנקוב חוזר במלואו רק בפדיון.
        </p>
      </GuidePart>
      <GuidePart title="איגרת ארוכה זזה יותר">
        <p>
          כמה המחיר זז תלוי בזמן שנשאר עד הפדיון. איגרת שנגמרת בעוד שנה זזה מעט, כי ההפרש בריבית נוגע רק לשנה אחת. איגרת שנגמרת בעוד עשרים שנה זזה הרבה, כי ההפרש מצטבר על כל השנים. את הזמן הזה מודדים <Term prefix="ב" id={'מח"מ'}>מח״מ</Term>: <Ruled id="BND-05">הזמן הממוצע עד שמקבלים את התשלומים, כשתשלום גדול שוקל יותר</Ruled>. קופונים מקצרים אותו, כי חלק מהכסף חוזר מוקדם.
        </p>
        <p>
          <Ruled id="BND-04">ככל שהמח״מ ארוך יותר, המחיר זז יותר כשהריבית עולה או יורדת</Ruled>. בערך, בשינוי קטן: המחיר זז באחוזים כמו המח״מ בשנים, כפול השינוי בריבית <Term prefix="ב" id="נקודת אחוז">נקודות אחוז</Term>. בתרשים למטה אפשר להזיז את הריבית ואת הזמן עד הפדיון ולראות.
        </p>
      </GuidePart>
      <GuidePart title="תשואה לפדיון">
        <p>
          <Term prefix="ה" id="תשואה לפדיון">תשואה לפדיון</Term> מסכמת במספר אחד <Ruled id="BND-03">כמה תרוויחו בשנה, בממוצע, אם תקנו במחיר של היום ותחזיקו עד הפדיון</Ruled>. ככל שהמחיר נמוך יותר, היא גבוהה יותר. באיגרת עם קופונים היא מדויקת רק אם כל קופון מושקע מחדש באותה <Term id="תשואה">תשואה</Term>.
        </p>
        <p>
          קנייה במחיר מעל <bdi>100</bdi> או מתחתיו לא משנה את התשלומים: מקבלים אותם קופונים ואותו שווי נקוב בסוף. <Ruled id="BND-03">היא משנה כמה תרוויחו על מה ששילמתם</Ruled>. מי ששילם יותר מ־<bdi>100</bdi> מרוויח בשנה פחות מהקופון, כי בפדיון חוזר רק השווי הנקוב. מי ששילם פחות מרוויח יותר.
        </p>
      </GuidePart>
      <GuidePart title="למי אתם מלווים: למדינה או לחברה">
        <p>
          באיגרת של המדינה, <Ruled id="GOV-02">את הקרן והקופונים משלמת המדינה, מההכנסות ומהנכסים שלה</Ruled>, ולא הבנק או <Term prefix="ה" id="ברוקר">ברוקר</Term> שדרכו קניתם.
        </p>
        <p>
          גם חברות לוות כך, <Term prefix="ב" id={'אג"ח קונצרניות'}>איגרות חוב של חברות</Term>. באיגרת של חברה <Ruled id="BND-07">יש סיכון שהחברה לא תחזיר את החוב</Ruled>, שנקרא <Term id="סיכון אשראי">סיכון אשראי</Term>. כדי להעריך אותו יש <Term id="חברת דירוג">חברות דירוג</Term>, <Ruled id="CORP-13">שצריכות להירשם</Ruled> <Term prefix="ב" id="רשות ניירות ערך">רשות ניירות ערך</Term>, והן נותנות חוות דעת על היכולת של חברה להחזיר חוב. <Ruled id="CORP-14">הדירוג של מידרוג משווה חברה רק לחברות אחרות בישראל</Ruled>, ולכן הוא לא אותו דבר כמו דירוג בסולם עולמי.
        </p>
        <p>
          <Ruled id="CORP-04">חברה שמוכרת איגרות חוב לציבור חייבת למנות</Ruled> <Term id="נאמן למחזיקים">נאמן למחזיקים</Term>, <Ruled id="CORP-06">שבודק אם היא עומדת בהתחייבויות שלה, ופועל לטובת כל המחזיקים</Ruled>. אבל <Ruled id="CORP-24">הוא לא משלם במקום החברה, וגם המדינה לא</Ruled>. <Ruled id="SHR-15">איגרת חוב היא חוב של החברה</Ruled>, ואם החברה לא יכולה לשלם את החובות שלה, <Ruled id={["REG-33", "SHR-05"]}>מה שיש לה הולך קודם למי שהיא חייבת לו, ובעלי המניות מקבלים רק מה שנשאר</Ruled>.
        </p>
      </GuidePart>
      <GuidePart title="צמודה למדד או לא">
        <p>
          באיגרת <Term id="צמוד למדד המחירים לצרכן">צמודה למדד</Term>, <Ruled id="GOV-11">הקרן והקופונים עולים או יורדים עם</Ruled> <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>, ולכן הכסף שחוזר שומר בערך על מה שהוא יכול לקנות. באיגרת <Term id="לא צמוד">לא צמודה</Term> הסכום קבוע בשקלים, אבל <Ruled id="BND-09">אם המחירים עולים, הוא יקנה פחות</Ruled>. ויש גם <Term id={'אג"ח בריבית משתנה'}>איגרות בריבית משתנה</Term>, <Ruled id="GOV-14">שהקופון שלהן מתעדכן כל כמה חודשים לפי התשואה של</Ruled> <Term id={'מק"מ'}>מק״מ</Term>, הלוואה קצרה למדינה.
        </p>
      </GuidePart>
      <GuidePart title="איך קונים">
        <p>
          איגרות חוב שנסחרות בבורסה <Ruled id={["GOV-21", "CORP-23"]}>קונים ומחזיקים</Ruled> <TextLink to={guidePath("brokerage-account")}>בחשבון ניירות ערך</TextLink>, בבנק או אצל ברוקר. אפשר גם להחזיק הרבה איגרות יחד, <Ruled id="BND-13">דרך קרן שמשקיעה באיגרות חוב</Ruled>.
        </p>
      </GuidePart>
    </>
  ),
  facts: ({ figure }) => [
    {
      id: "tax",
      lead: (
        <>
          המס תלוי <Term prefix="ב" id="הצמדה">הצמדה</Term>, לא במי שלווה
        </>
      ),
      body: (
        <>
          על הקופון של איגרת לא צמודה, של המדינה או של חברה, משלמים{" "}
          <Ruled id={["TXI-03", "TX2-06"]}>
            מס של <N v={figure("TXI-03", "rate")} /> מכל הקופון
          </Ruled>
          , ועל רווח ממכירה או מפדיון <Ruled id={["TXI-12", "TX2-07"]}>מס של עד <N v={figure("TXI-12", "rate")} /> מכל הרווח, בלי ניכוי של</Ruled> <Term prefix="ה" id="אינפלציה">אינפלציה</Term>. באיגרת צמודה במלואה למדד, <Ruled id="TXI-05">ההצמדה פטורה ממס, אם היא לא הכנסה מעסק</Ruled>, ועל הריבית ועל הרווח שמעליה <Ruled id="TXI-14">משלמים עד <N v={figure("TXI-14", "rate")} /></Ruled>. את המס על הקופון <Ruled id="TXI-09">מנכים לפני שהכסף מגיע אליכם</Ruled>.
        </>
      ),
    },
    {
      id: "hold",
      lead: <>החזקה עד הפדיון לא מבטלת הפסד מעליית ריבית</>,
      body: (
        <>
          אם הריבית עלתה אחרי שקניתם, ההחזקה עד הפדיון עדיין מחזירה את השווי הנקוב, אבל תרוויחו פחות ממי שקנה אחרי העלייה. בחשבון פשוט, של איגרת שמשלמת רק בסוף: מי שמכר מיד אחרי העלייה והשקיע את הכסף בריבית החדשה עד אותו מועד, מגיע בסוף לאותו סכום. <Ruled id="BND-02">ההפסד קרה כשהריבית עלתה, וההחזקה רק פורסת אותו</Ruled> על השנים שנשארו.
        </>
      ),
    },
    {
      id: "fund",
      lead: <>לקרן שעוקבת אחרי מדד של איגרות חוב אין פדיון</>,
      body: (
        <>
          <Ruled id="BND-15">קרן כזו מוכרת איגרות שמתקרבות לפדיון וקונה חדשות</Ruled>, כמו המדד שהיא עוקבת אחריו. לכן אין תאריך שבו היא מחזירה שווי נקוב, ומה שנאמר כאן על החזקה עד הפדיון נאמר על איגרת, לא על קרן כזו.
        </>
      ),
    },
  ],
  deeper: [
    { id: "makam", to: guidePath("makam"), title: guideIndex.entries.makam.name, line: "הלוואה קצרה למדינה, ומה קורה אם מוכרים לפני הפדיון" },
    // the guide list's bond-fund entry, wherever its guide is
    { id: "bond-fund", to: entryPage("bond-fund") ?? guideListPath({ hash: "market" }), title: guideIndex.entries["bond-fund"].name, line: "איך מחזיקים הרבה איגרות חוב דרך קרן אחת" },
    // the index guide says what a bond index is (Tel-Gov, Tel-Bond); the index page holds equity indices only
    { id: "indices", to: guidePath("market-index"), title: "מדדים של איגרות חוב", line: "מה זה מדד, גם מדד של איגרות חוב, ואיך הוא נבנה" },
    // the rule that the price moves against rates (BND-01), open among the rules on how bonds behave
    { id: "rules", to: rulesPath({ hash: "BND-01" }), title: "החוקים על איגרות חוב", line: "איך המחיר זז, מה מגן על המחזיקים ומה המס, עם המקור של כל כלל" },
  ],
  relatedEntries: ["share", "brokerage-account", "money-market-fund", "investment-track"],
  termIds: ["איגרת חוב", "ריבית", "שווי נקוב", "קופון", "פדיון", "בורסה", 'מח"מ', "נקודת אחוז", "תשואה לפדיון", "ברוקר", 'אג"ח קונצרניות', "סיכון אשראי", "חברת דירוג", "נאמן למחזיקים", "רשות ניירות ערך", "צמוד למדד המחירים לצרכן", "מדד המחירים לצרכן", "לא צמוד", 'אג"ח בריבית משתנה', 'אג"ח בריבית קבועה', 'מק"מ', "תשואה", "אינפלציה", "הצמדה", "עמלה"],
  termProduct: "government-bond",
};
