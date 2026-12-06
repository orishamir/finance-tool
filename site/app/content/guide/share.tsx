// The share guide (an idea guide, D122 and D123): what a share is and what holding one gives, why a company sells shares rather than only
// borrowing, how a holder gains and what a holder can lose; then its facts and the pages that go deeper. Every sentence that states a rule
// carries it (Ruled, D116); every figure is a Num from its rule record (a figure the records do not hold fails the build). The example of
// 100 shares out of 10,000 is arithmetic of shares, plain.
import type { ReactElement } from "react";
import type { IdeaGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { guideIndex } from "../../copy";
import { fmt } from "../../lib/format";
import { Num, Ruled, Term } from "../../components/provenance";
import { HeldMark, HelpMark, PointList } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { guidePath, INDICES_PATH, rulesPath } from "../../lib/site-paths";

const N = ({ v, prefix, display }: { readonly v: SiteValue; readonly prefix?: string; readonly display?: (n: number) => string }): ReactElement => <Num value={v} {...(prefix !== undefined && prefix !== "" ? { prefix } : {})} {...(display ? { display } : {})} />;

export const content: IdeaGuideContent = {
  explain: ({ figure }) => (
    <>
      <p>
        מניה היא חלק קטן <Ruled id="SHR-01">מהבעלות</Ruled> על חברה. מי שמחזיק מניות של חברה הוא אחד הבעלים שלה, לפי החלק שלו: מי שמחזיק <bdi>100</bdi> מתוך <bdi>10,000</bdi> המניות של חברה מחזיק <bdi>1%</bdi> ממנה. בפועל, בעלי המניות מקבלים, כל אחד לפי החלק שלו:
      </p>
      <PointList
        items={[
          {
            id: "dividend",
            title: <Term id="דיבידנד">דיבידנד</Term>,
            body: (
              <>
                דיבידנד הוא כסף שהחברה מחלקת לבעלי המניות, מתוך הרווחים שלה. כשהחברה מחליטה לחלק דיבידנד, מקבלים ממנו <Ruled id="SHR-09">לפי החלק</Ruled> שלכם בחברה.
              </>
            ),
          },
          {
            id: "vote",
            title: "הצבעה",
            body: (
              <>
                יש לכם <Ruled id="SHR-08">זכות להצביע</Ruled> על <Ruled id="SHR-11">החלטות גדולות</Ruled> בחברה, כמו בחירת <Term prefix="ה" id="דירקטור">דירקטורים</Term> או מיזוג, לפי החלק שלכם. עם חלק קטן, הקול שלכם בדרך כלל לא מכריע.
              </>
            ),
          },
        ]}
      />
      <p>
        את המחיר של המניה קובעים <Ruled id="SHR-03">הקונים והמוכרים</Ruled> <Term prefix="ב" id="בורסה">בורסה</Term>, לפי היצע וביקוש. כמה הקונים מוכנים לשלם תלוי במה שהם מצפים לקבל מהחברה בעתיד, ובכמה הם דורשים להרוויח כדי להחזיק מניה ולא השקעה בטוחה יותר. <Ruled id="MKT-06">המחקר מוצא</Ruled> שבשוק כולו, המחירים זזים בעיקר כי משתנה מה שהמשקיעים דורשים להרוויח, ולא כי משתנה מה שהם מצפים שהחברות ירוויחו. לכן מחיר של מניה יכול לעלות או לרדת, גם הרבה, בלי שמשהו השתנה בחברה עצמה.
      </p>
      <GuidePart title="למה חברה מוכרת מניות">
        <p>
          חברה שצריכה כסף, למשל כדי לבנות מפעל, לפתח מוצר או לקנות חברה אחרת, יכולה ללוות אותו, למשל <Term prefix="ב" id="איגרת חוב">איגרת חוב</Term>, או למכור מניות חדשות. ההבדל:
        </p>
        <PointList
          items={[
            {
              id: "debt",
              title: "חוב מחזירים",
              body: (
                <>
                  למי שהלווה לחברה באיגרת חוב היא <Ruled id="CORP-01">חייבת להחזיר</Ruled> את הכסף במועד שנקבע, והתנאים של האיגרת קובעים גם את <Term prefix="ה" id="ריבית">ריבית</Term>.
                </>
              ),
            },
            {
              id: "equity",
              title: "מניה לא מחזירים",
              body: (
                <>
                  את מה שבעלי המניות שילמו, החברה <Ruled id="SHR-15">לא חייבת</Ruled> להחזיר להם, לפי קריאה של האתר את חוק החברות. ודיבידנד היא מחלקת רק <Ruled id="SHR-14">מתוך רווחים</Ruled>, ורק אם היא מחליטה.
                </>
              ),
            },
          ]}
        />
        <p>
          החברה מקבלת כסף כשהיא מוכרת <Ruled id="SHR-16">מניות חדשות</Ruled>, וזה יכול לקרות כמה פעמים לאורך השנים. כשקונים מניה בבורסה, בדרך כלל קונים אותה ממי שהחזיק בה, והכסף עובר אליו ולא לחברה: ב־<bdi>2025</bdi> חברות <Ruled id="SHR-17">גייסו</Ruled> בשוק המניות בישראל <N v={figure("SHR-17", "raised_2025")} prefix="כ־" display={fmt.nisMillionsInBillions} />, ובבורסה נסחרו מניות בממוצע <N v={figure("SHR-17", "avg_daily_turnover_2025")} prefix="ב־" display={fmt.nisMillionsInBillions} /> בכל יום מסחר. ועדיין המחיר חשוב לחברה: כשהמחיר גבוה, בפעם הבאה שתמכור מניות חדשות היא תקבל יותר כסף על כל מניה.
        </p>
      </GuidePart>
      <GuidePart title="איך מרוויחים ממניה">
        <p>בשתי דרכים:</p>
        <PointList
          items={[
            {
              id: "price",
              title: "המחיר עולה",
              body: <>אם המחיר עלה מאז שקניתם, אפשר למכור ביותר ממה ששילמתם. המחיר נקבע במסחר, לפי ההצעות של מי שרוצה לקנות ושל מי שרוצה למכור, ולכן הוא יכול גם לרדת.</>,
            },
            {
              id: "dividend",
              title: "דיבידנד",
              body: (
                <>
                  מקבלים דיבידנד <Ruled id="SHR-14">רק אם</Ruled> החברה החליטה לחלק אותו. כשהחברה מחלקת דיבידנד, כסף יוצא ממנה. <Term prefix="ב" id="יום האקס">יום האקס</Term>, הבורסה <Ruled id="SHR-07">מורידה</Ruled> את סכום הדיבידנד למניה מהמחיר שממנו מתחיל המסחר, ובדרך כלל זה הסכום <Ruled id="TXS-46">לפני מס</Ruled>, לפי קריאה של האתר את חוקי המס. משם המחיר נקבע שוב לפי הקונים והמוכרים. את הדיבידנד אתם מקבלים בכסף, אחרי שמנכים ממנו מס. כך שבתחילת אותו יום, מה שיש לכם בסך הכול ירד בערך בסכום המס שנוכה: המחיר ירד בדיבידנד המלא, ואתם קיבלתם את הדיבידנד פחות המס, בלי שמכרתם כלום.
                </>
              ),
            },
          ]}
        />
      </GuidePart>
      <GuidePart title="מה אפשר להפסיד">
        <p>
          מחיר של מניה יכול לרדת, עד אפס. אם החברה לא יכולה לשלם את החובות שלה, מה שיש לה <Ruled id="REG-33">הולך קודם</Ruled> למי שהיא חייבת לו, ובעלי המניות מקבלים רק מה שנשאר, אם נשאר. בחברה שבשמה ״בע״מ״, האחריות של בעלי המניות לחובות שלה <Ruled id="SHR-05">מוגבלת</Ruled>, כמו שכתוב בתקנון שלה.
        </p>
      </GuidePart>
    </>
  ),
  facts: ({ figure }) => [
    {
      id: "managers",
      lead: (
        <>
          גם <Term id="מנהל קרן">מנהלי קרנות</Term> כמעט לא מצליחים
        </>
      ),
      body: (
        <>
          <Ruled id="MKT-07">מחקר</Ruled> על <N v={figure("MKT-07", "funds")} /> קרנות מניות מנוהלות בארצות הברית, בין <bdi>1975</bdi> ל־<bdi>2006</bdi>, בדק כמה כל קרן הרוויחה לאורך התקופה שלה במחקר, אחרי עלויות, לעומת מה שהיו מניבים השוק כולו וסוגי המניות שהחזיקה. לפי הערכת המחקר, רק <N v={figure("MKT-07", "skilled")} prefix="ל־" /> מהקרנות היה כישרון שהביא רווח גבוה יותר, שיעור שאי אפשר להבחין בינו לבין אפס. <N v={figure("MKT-07", "zero_alpha")} prefix="ל־" /> הכישרון רק כיסה את העלויות, וכל הפרש היה מזל. <N v={figure("MKT-07", "unskilled")} prefix="ול־" /> התוצאה הייתה נמוכה יותר.
          <span className="mt-2 block">
            גם שנה אחרי שנה קשה להצליח. לפי <Ruled id="MKT-08">הספירה השנתית</Ruled> של S&amp;P, ב־<bdi>2025</bdi> <N v={figure("MKT-08", "trailed_index")} /> מקרנות המניות המנוהלות של החברות הגדולות בארצות הברית הרוויחו פחות מהמדד <Term id="S&P 500">S&amp;P 500</Term>. ומבין הקרנות האלה שהיו ב־<bdi>2021</bdi> בחצי הטוב, כלומר הרוויחו יותר מחצי מהקרנות האחרות, רק <N v={figure("MKT-08", "stayed_top_half")} /> נשארו בחצי הטוב בכל אחת מארבע השנים שאחרי. אילו רק המזל היה קובע, היו נשארות <N v={figure("MKT-08", "chance")} />.
          </span>
        </>
      ),
    },
    {
      id: "tax",
      lead: <>מס על הרווח ועל הדיבידנד</>,
      body: (
        <>
          על רווח ממכירת מניה שנסחרת בבורסה בישראל משלמים <Term id="מס רווחי הון">מס רווחי הון</Term> של עד{" "}
          <Ruled id="TXS-01">
            <N v={figure("TXS-01", "rate")} />
          </Ruled>{" "}
          <Term prefix="מה" id="רווח הון ריאלי">רווח הריאלי</Term>, ועל דיבידנד מחברה ישראלית בדרך כלל{" "}
          <Ruled id="TXS-16">
            <N v={figure("TXS-16", "rate")} />
          </Ruled>
          , שמנוכה לפני שהכסף מגיע אליכם. <Term id="בעל מניות מהותי">בעל מניות מהותי</Term> משלם יותר, ומי שההכנסה שלו בשנה גבוהה <N v={figure("TXG-09", "threshold")} prefix="מ־" /> משלם גם <Ruled id="TXG-09"><Term id="מס נוסף">מס יסף</Term></Ruled>.
        </>
      ),
    },
    {
      id: "lifetime",
      lead: <>יותר ממחצית המניות לא הרוויחו בסוף</>,
      body: (
        <>
          <Ruled id="MKT-09">מחקר</Ruled> על <N v={figure("MKT-09", "global_stocks")} /> מניות בעולם, בין <bdi>1990</bdi> ל־<bdi>2022</bdi>, מדד לכל מניה את <Term prefix="ה" id="תשואה">תשואה</Term> המצטברת שלה, בדולרים וכולל דיבידנדים, מהחודש הראשון שלה בנתוני המחקר ועד החודש האחרון שבו נסחרה, או עד סוף <bdi>2022</bdi>. <N v={figure("MKT-09", "global_not_above_zero")} prefix="ב־" /> מהמניות התשואה הזו <HeldMark words="לא הייתה גבוהה מאפס" mark={<HelpMark tone="caution" about="מה עוד כדאי לדעת" text={lifetimeCatch} />} />. למניה האמצעית התשואה הייתה <N v={figure("MKT-09", "global_median")} />. בישראל, כך היה <N v={figure("MKT-09", "israel_not_above_zero")} prefix="ב־" /> מהמניות. ולפי ספירה של האתר בנתונים של אותו חוקר, בארצות הברית בין <bdi>1926</bdi> ל־<bdi>2025</bdi>, <N v={figure("MKT-09", "us_down_90_or_more")} prefix="ל־" /> מהמניות נשארה בסוף עשירית או פחות מהסכום שהושקע בהן.
        </>
      ),
    },
    {
      id: "trading",
      lead: <>מי שבוחר מניות לבד או סוחר בהן כל יום, בדרך כלל מרוויח פחות</>,
      body: (
        <>
          <Ruled id="MKT-10">מחקר</Ruled> על <N v={figure("MKT-10", "accounts")} /> חשבונות אצל <Term id="ברוקר">ברוקר</Term> אחד בארצות הברית, בין <bdi>1987</bdi> ל־<bdi>1993</bdi>, מצא שבשנה שאחרי, המניות שאנשים קנו הרוויחו בממוצע <N v={figure("MKT-10", "gap_one_year")} /> פחות מהמניות שמכרו, עוד לפני עמלות. בבורסה של טייוואן נבדקו <Ruled id="MKT-11">כל העסקאות</Ruled> של כל הסוחרים בין <bdi>1992</bdi> ל־<bdi>2006</bdi>: פחות <N v={figure("MKT-11", "share_beat_market")} prefix="מ־" /> מהסוחרים היומיים הצליחו להרוויח יותר מהשוק באופן קבוע, אחרי עמלות ומס. בהודו, הרשות לניירות ערך <Ruled id="MKT-12">ספרה</Ruled> אצל <bdi>10</bdi> הברוקרים הגדולים <N v={figure("MKT-12", "loss_share")} prefix="ש־" /> מהאנשים שסחרו במניות <Term prefix="וב" id="קרן סל">קרנות סל</Term> בתוך היום הפסידו כסף בשנת <bdi>2022/23</bdi>, אחרי עלויות. <Ruled id="MKT-13">ובחוזים עתידיים</Ruled> ובאופציות, שהם לא מניות, הרשות ספרה <N v={figure("MKT-13", "loss_share")} prefix="ש־" /> מתוך <N v={figure("MKT-13", "traders")} display={fmt.countInMillions} /> סוחרים פרטיים הפסידו כסף מאפריל <bdi>2024</bdi> עד מרץ <bdi>2026</bdi>.
        </>
      ),
    },
  ],
  deeper: [
    { id: "brokerage-account", to: guidePath("brokerage-account"), title: guideIndex.entries["brokerage-account"].name, line: "איפה מחזיקים מניות, ומה זה עולה" },
    { id: "funds", to: guidePath("mutual-funds"), title: guideIndex.entries.funds.name, line: "איך מחזיקים הרבה מניות דרך קרן אחת" },
    { id: "invest", to: INDICES_PATH, title: "השקעה במדד", line: "כמה יישאר לכם במדד שתבחרו, בכל דרך להחזיק אותו" },
    // the rule that says what a share is (SHR-01), open among the rules on shares
    { id: "rules", to: rulesPath({ hash: "SHR-01" }), title: "החוקים על מניות", line: "מה זו מניה לפי החוק ומה מקבלים איתה, עם המקור" },
  ],
  relatedEntries: ["index", "bond", "brokerage-account", "investment-track"],
  termIds: ["דיבידנד", "בורסה", "דירקטור", "איגרת חוב", "ריבית", "יום האקס", "מנהל קרן", "S&P 500", "מס רווחי הון", "רווח הון ריאלי", "בעל מניות מהותי", "מס נוסף", "תשואה", "ברוקר", "קרן סל"],
  termProduct: "brokerage-account",
};

/** What the lifetime study (MKT-09) does not say, behind the caution "?" after its first finding; read when the card renders. */
const lifetimeCatch = "מניה שהחברה שלה התמזגה או נקנתה נספרת עד החודש האחרון שבו נסחרה, כמו מניה של חברה שנכשלה. גם מניה ישראלית נמדדה בדולרים, לא בשקלים.";
