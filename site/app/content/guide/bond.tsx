// The bond guide (an idea guide, D122 and D123): what a bond is and the three things its terms fix, trading it, why its price moves with
// the Bank of Israel rate and moves more the longer it runs, what holding to redemption gives against selling, who borrows (the state, or a
// company with its credit risk and ratings: corporate bonds are this paragraph, D69), linked or not, and how to buy; then its facts and the
// pages that go deeper. The words that carry a rule open it (Ruled, D116); every figure is a Num from its rule record; the hold fact's
// "same amount" opens the proof it rests on (docs/method.md M-04). No worked number examples: the chart is the example.
import type { IdeaGuideContent } from "./types";
import { guideIndex } from "../../copy";
import { Num, Proved, Ruled, Term } from "../../components/provenance";
import { PointList, TextLink } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { entryPage } from "../../lib/guide-list";
import { guideListPath, guidePath, rulesPath } from "../../lib/site-paths";

export const content: IdeaGuideContent = {
  explain: () => (
    <>
      <p>
        איגרת חוב היא הלוואה שאתם נותנים, למדינה או לחברה. התנאים שלה קובעים מראש כמה <Term id="ריבית">ריבית</Term> תקבלו בדרך, כמה כסף יחזור אליכם בסוף, ומתי.
      </p>
      <p>בתנאים של כל איגרת יש שלושה דברים:</p>
      <PointList
        items={[
          {
            id: "face",
            title: <Term id="שווי נקוב">שווי נקוב</Term>,
            body: <>הסכום שהלווה מתחייב להחזיר לכם בסוף.</>,
          },
          {
            id: "coupon",
            title: <Term id="קופון">קופון</Term>,
            body: (
              <>
                הריבית שהלווה משלם לכם על ההלוואה, שוב ושוב, במועדים קבועים, כל עוד האיגרת אצלכם. יש גם איגרות בלי קופון, כמו <Term id={'מק"מ'}>מק״מ</Term>. בהן הרווח הוא ההפרש בין המחיר ששילמתם לשווי הנקוב שחוזר <Term prefix="ב" id="פדיון">פדיון</Term>.
              </>
            ),
          },
          {
            id: "redemption",
            title: <Term id="פדיון">פדיון</Term>,
            body: (
              <>
                היום שבו האיגרת נגמרת ו<Ruled id={["GOV-11", "GOV-13", "CORP-01"]}>הלווה מחזיר</Ruled> את השווי הנקוב. מי שמחזיק את האיגרת עד אז מקבל את מה שהתנאים קבעו.
              </>
            ),
          },
        ]}
      />
      <p>
        {/* a block opens a rule once: GOV-17 says a non-tradable bond can't be traded, BND-02 that a sale gets that day's price, and CORP-18
            that bonds trade on the exchange */}
        איגרת <Ruled id="CORP-18">סחירה</Ruled> נסחרת <Term prefix="ב" id="בורסה">בורסה</Term>: אפשר לקנות ולמכור אותה במחיר של <Ruled id="BND-02">אותו יום</Ruled>. באיגרת לא סחירה <Ruled id="GOV-17">אי אפשר</Ruled>. המחיר בבורסה משתנה מכמה סיבות, למשל שינוי <Ruled id="BND-01">בריבית במשק</Ruled>, <Ruled id="BND-06">
          ב<Term id="אינפלציה">אינפלציה</Term>
        </Ruled> או <Ruled id="BND-07">בדירוג</Ruled> של הלווה.
      </p>
      <GuidePart title="למה המחיר זז עם ריבית בנק ישראל">
        <p>
          <Term id="ריבית בנק ישראל">ריבית בנק ישראל</Term> היא <Ruled id="BND-16">הבסיס</Ruled> לריבית שהבנקים מקבלים כשהם מפקידים אצלו כסף, והיא משתנה. הקופון של איגרת, לעומת זאת, קבוע. כשריבית בנק ישראל עולה, מי שקונה את האיגרת שלכם יכול לקבל ריבית גבוהה יותר במקום אחר, ולכן המחיר של האיגרת בדרך כלל <Ruled id="BND-01">יורד</Ruled>, עד שגם היא נותנת לו בערך את הריבית החדשה. כשהריבית יורדת, זה הפוך: האיגרת שלכם משלמת יותר ממה שאפשר לקבל עכשיו, והמחיר שלה עולה.
        </p>
      </GuidePart>
      <GuidePart title="להחזיק עד הפדיון, או למכור קודם">
        <p>
          מי שמחזיק את האיגרת עד הפדיון מקבל מה ש<Ruled id="BND-02">התנאים קבעו</Ruled>. מי שמוכר קודם מקבל את המחיר בבורסה באותו יום, שיכול להיות גבוה ממה ששילם או נמוך ממנו. כלומר, השווי הנקוב חוזר במלואו רק בפדיון.
        </p>
      </GuidePart>
      <GuidePart title="איגרת ארוכה זזה יותר">
        <p>
          כמה שווי האיגרת משתנה תלוי בזמן שנשאר עד הפדיון. באיגרת שנגמרת בקרוב, ההפרש בריבית נוגע רק לזמן קצר, ולכן שווי האיגרת משתנה מעט. באיגרת שנגמרת בעוד שנים רבות, ההפרש מצטבר על כל השנים, ולכן שווי האיגרת משתנה הרבה. את הזמן הזה מודדים <Term prefix="ב" id={'מח"מ'}>מח״מ</Term>, וככל שהוא ארוך יותר, שווי האיגרת <Ruled id="BND-04">משתנה יותר</Ruled>. בתרשים אפשר להזיז את הזמן עד הפדיון ולראות.
        </p>
      </GuidePart>
      <GuidePart title="למי אתם מלווים: למדינה או לחברה">
        <p>
          באיגרת של המדינה, את השווי הנקוב והקופונים <Ruled id="GOV-02">משלמת המדינה</Ruled>, מההכנסות ומהנכסים שלה, ולא הבנק או <Term prefix="ה" id="ברוקר">ברוקר</Term> שדרכו קניתם.
        </p>
        <p>
          גם חברות לוות כך, <Term prefix="ב" id={'אג"ח קונצרניות'}>איגרות חוב של חברות</Term>. הסיכון שהלווה לא יחזיר את החוב נקרא <Term id="סיכון אשראי">סיכון אשראי</Term>, והוא קיים <Ruled id="BND-07">בעיקר</Ruled> באיגרות של חברות. כדי להעריך אותו יש <Term id="חברת דירוג">חברות דירוג</Term>, שנותנות חוות דעת על היכולת של חברה להחזיר חוב. חברת הדירוג מידרוג, למשל, משווה חברה רק לחברות אחרות <Ruled id="CORP-14">בישראל</Ruled>, ולכן הדירוג שלה לא אותו דבר כמו דירוג בסולם עולמי.
        </p>
      </GuidePart>
      <GuidePart title="צמודה למדד או לא">
        <p>
          באיגרת <Term id="צמוד למדד המחירים לצרכן">צמודה למדד</Term>, השווי הנקוב והקופונים עולים <Ruled id="GOV-12">או יורדים</Ruled> עם <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>, ולכן הכסף שחוזר שומר בערך על מה שהוא יכול לקנות. באיגרת <Term id="לא צמוד">לא צמודה</Term> הסכום קבוע בשקלים, אבל אם המחירים עולים, הוא <Ruled id="BND-09">יקנה פחות</Ruled>. ויש גם <Term id={'אג"ח בריבית משתנה'}>איגרות בריבית משתנה</Term>, שהקופון שלהן <Ruled id="GOV-14">מתעדכן</Ruled> כל כמה חודשים לפי <Term prefix="ה" id="תשואה">תשואה</Term> של מק״מ.
        </p>
      </GuidePart>
      <GuidePart title="איך קונים">
        <p>
          איגרות חוב שנסחרות בבורסה <Ruled id={["GOV-21", "CORP-23"]}>קונים ומחזיקים</Ruled> <TextLink to={guidePath("brokerage-account")}>בחשבון ניירות ערך</TextLink>, בבנק או אצל ברוקר. אפשר גם להחזיק הרבה איגרות יחד, דרך קרן שמשקיעה <Ruled id="BND-13">באיגרות חוב</Ruled>, למשל <Ruled id="MF-29">
            <Term id="קרן כספית">קרן כספית</Term>
          </Ruled>.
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
          <p>
            באיגרת לא צמודה משלמים{" "}
            <Ruled id={["TXI-03", "TX2-06"]}>
              <Num value={figure("TXI-03", "rate")} />
            </Ruled>{" "}
            על הקופון, ו<Term id="מס רווחי הון">מס רווחי הון</Term> של{" "}
            <Ruled id={["TXI-12", "TX2-07"]}>
              עד <Num value={figure("TXI-12", "rate")} />
            </Ruled>{" "}
            על רווח ממכירה או מפדיון, בלי לנכות את האינפלציה.
          </p>
          <p>
            באיגרת צמודה במלואה למדד, השווי הנקוב עולה עם האינפלציה, ומעל זה מקבלים ריבית. על העלייה עם האינפלציה <Ruled id="TXI-05">לא משלמים מס</Ruled>, אם היא לא הכנסה מעסק. על הריבית ועל הרווח שמעליה משלמים{" "}
            <Ruled id="TXI-14">
              עד <Num value={figure("TXI-14", "rate")} />
            </Ruled>
            .
          </p>
          <p>
            המס על הקופון <Ruled id="TXI-09">מנוכה</Ruled> לפני שהכסף מגיע אליכם.
          </p>
        </>
      ),
    },
    {
      id: "hold",
      lead: <>אחרי עליית ריבית, להחזיק או למכור מגיע לאותו סכום</>,
      body: (
        <>
          אם הריבית עלתה אחרי שקניתם, אפשר להחזיק את האיגרת עד הפדיון, או למכור אותה מיד במחיר של אותו יום ולהשקיע את הכסף בריבית החדשה עד אותו מועד. בחשבון פשוט, של איגרת שמשלמת רק בסוף, שתי הדרכים מגיעות בסוף <Proved id="M-04">לאותו סכום</Proved>.
        </>
      ),
    },
    {
      id: "fund",
      lead: <>לקרן שעוקבת אחרי מדד של איגרות חוב אין פדיון</>,
      body: (
        <>
          יש גם קרנות שעוקבות אחרי <Term id="מדד">מדד</Term> של איגרות חוב. קרן כזו מוכרת איגרות שמתקרבות לפדיון <Ruled id="BND-15">וקונה חדשות</Ruled>, כמו המדד שהיא עוקבת אחריו. לכן אין תאריך שבו היא מחזירה שווי נקוב, ומה שנאמר כאן על החזקה עד הפדיון נאמר על איגרת, לא על קרן כזו.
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
  // אג"ח בריבית קבועה and נאמן למחזיקים name this guide as theirs (data/terms guide_ids): a search for either opens its card here, alone
  termIds: ["ריבית", "שווי נקוב", "קופון", "פדיון", 'מק"מ', "בורסה", 'מח"מ', "נקודת אחוז", "ברוקר", 'אג"ח קונצרניות', "סיכון אשראי", "חברת דירוג", "צמוד למדד המחירים לצרכן", "מדד המחירים לצרכן", "לא צמוד", 'אג"ח בריבית משתנה', "ריבית בנק ישראל", "תשואה", "קרן כספית", "אינפלציה", "הצמדה", "מדד", "עמלה", "מס רווחי הון", 'אג"ח בריבית קבועה', "נאמן למחזיקים"],
  termProduct: "government-bond",
};
