// The track guide (an idea guide, D122 and D123): what an investment track is, what the names on the regulator's list allow, switching
// between tracks and the track a fund puts the money in when none is chosen; then its facts and the pages that go deeper. Every sentence
// that states a rule carries it (Ruled, D116), each rule once in a paragraph or a list item; every figure is a Num from its rule record (a
// figure the records do not hold fails the build).
import type { IdeaGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { IdRef, Num, Ruled, Term, VariesByCompany } from "../../components/provenance";
import { PointList } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";
import { dealPagePath, rulesPath, trackBrowserPath } from "../../lib/site-paths";

const N = ({ v, display }: { v: SiteValue; display?: string }) => <Num value={v} {...(display ? { display } : {})} />;

/** How many indices, in the words the sentence uses. A count the words do not hold would print a number no Num carries, so it fails the build. */
const countWords: Record<number, string> = { 3: "שלושה" };
const countWord = (v: SiteValue): string => {
  const words = countWords[Number(v.value)];
  if (!words) throw new Error(`investment-track: CAT-49 min_indices is ${String(v.value)}, which the sentence has no words for`);
  return words;
};

export const content: IdeaGuideContent = {
  explain: ({ figure }) => (
    <>
      <p>
        <Term id="מסלול השקעה">מסלול השקעה</Term> הוא הדרך שבה <Term id="קרן פנסיה">קרן הפנסיה</Term>, <Term id="קופת גמל">קופת הגמל</Term>, <Term id="קרן השתלמות">קרן ההשתלמות</Term> או <Term id="פוליסת חיסכון">פוליסת החיסכון</Term> <Ruled id={["KH-40", "INS-01"]}>משקיעה</Ruled> את הכסף שלכם. המסלול קובע במה <Ruled id={["CAT-15", "CAT-24"]}>מותר להשקיע</Ruled> את הכסף שלכם: למשל <Ruled id="CAT-47">בעיקר במניות</Ruled>, <Ruled id="CAT-48">בעיקר</Ruled> <Term prefix="ב" id="איגרת חוב">איגרות חוב</Term>, או <Ruled id="CAT-45">לפי מדד</Ruled>.
      </p>
      <p>
        מה שמשתנה בין המסלולים הוא <Term prefix="ה" id="תשואה">תשואה</Term> ורמת הסיכון, כלומר כמה הכסף יכול לעלות ולרדת, ולפעמים <Ruled id={["PF-07", "PF-10", "PF-11"]}>גם העלויות</Ruled>.
      </p>
      <p>
        כל קרן יכולה להציע <Ruled id="CAT-18">כמה מסלולים</Ruled>. אתם בוחרים מסלול אחד <Ruled id="PF-23">או כמה</Ruled>, ואם <Ruled id="PF-24">לא בחרתם</Ruled>, הכסף נכנס <Term prefix="ל" id="מסלול ברירת מחדל">מסלול ברירת מחדל</Term>.
      </p>
      <GuidePart title="השם קובע גבולות, לא תמהיל">
        <p>
          לכל שם ברשימה של <Term id="רשות שוק ההון ביטוח וחיסכון">רשות שוק ההון</Term> יש כללים שקובעים <Ruled id="CAT-15">במה מותר</Ruled> למסלול להשקיע. אלה השמות הנפוצים:
        </p>
        <PointList
          variant="pairs"
          items={[
            {
              id: "general",
              title: "כללי",
              body: (
                <>
                  חשוף לכמה סוגים של נכסים, לפי ההחלטה של <Ruled id="CAT-23">ועדת ההשקעות</Ruled> של הקרן. הרשימה לא קובעת לו תמהיל.
                </>
              ),
            },
            {
              id: "stocks",
              title: "מניות",
              body: (
                <>
                  <Ruled id="CAT-47">חשוף למניות</Ruled> בישראל ובחו״ל בשיעור של <N v={figure("CAT-47", "exposure_min")} /> מהכסף לפחות.
                </>
              ),
            },
            {
              id: "sp500",
              title: <Term id="עוקב מדד S&P 500">עוקב מדד S&amp;P 500</Term>,
              body: (
                <>
                  עוקב <Ruled id="CAT-45">רק אחרי</Ruled> המדד הזה. מסלולים אחרים <Ruled id="CAT-49">שעוקבים</Ruled> אחרי מדדים, כמו ״<Term id="עוקב מדדי מניות">עוקב מדדי מניות</Term>״, עוקבים אחרי <N v={figure("CAT-49", "min_indices")} display={countWord(figure("CAT-49", "min_indices"))} /> מדדים לפחות.
                </>
              ),
            },
            {
              id: "credit-stocks",
              title: (
                <>
                  <Term id={'אשראי ואג"ח'}>אשראי ואג״ח</Term> עם מניות
                </>
              ),
              body: (
                <>
                  חשוף בשיעור של <N v={figure("CAT-57", "exposure_min")} /> מהכסף לפחות <Ruled id="CAT-57">לאיגרות חוב</Ruled>, להלוואות <Term prefix="ול" id="פיקדון">פיקדונות</Term>, ועד <N v={figure("CAT-57", "stock_max")} /> מהכסף במניות. <Ruled id={["CAT-22", "INS-01"]}>רק</Ruled> בקרן השתלמות, <Term prefix="ב" id="קופת גמל להשקעה">קופת גמל להשקעה</Term> ובפוליסת חיסכון.
                </>
              ),
            },
            {
              id: "combined",
              title: <Term id="משולב סחיר">משולב סחיר</Term>,
              body: (
                <>
                  חשוף בשיעור של <N v={figure("CAT-48", "exposure_min")} /> מהכסף לפחות למניות ולאיגרות חוב, בישראל ובחו״ל, בלי שהרשימה קובעת כמה מכל אחד, ורק דרך <Ruled id="CAT-48">נכסים סחירים</Ruled>. השאר במזומן ובפיקדונות קצרים.
                </>
              ),
            },
            {
              id: "credit",
              title: "אשראי ואג״ח",
              body: (
                <>
                  חשוף בשיעור של <N v={figure("CAT-57", "exposure_min")} /> מהכסף לפחות <Ruled id="CAT-57">לאיגרות חוב</Ruled>, להלוואות ולפיקדונות, בישראל ובחו״ל.
                </>
              ),
            },
            {
              id: "money",
              title: <Term id="כספי (שקלי)">כספי (שקלי)</Term>,
              body: (
                <>
                  חשוף בשיעור של <N v={figure("CAT-56", "exposure_min")} /> מהכסף לפחות לפיקדונות, להלוואות ולאיגרות חוב בשקלים, <Ruled id="CAT-56">שלא צמודים</Ruled> ולא חשופים <Term prefix="ל" id="מטבע חוץ">מטבע חוץ</Term>.
                </>
              ),
            },
            {
              id: "ages",
              title: "לבני 50 ומטה, לבני 50 עד 60, לבני 60 ומעלה",
              body: (
                <>
                  ועדת ההשקעות משקיעה כל אחד מהם בהתחשב, בין השאר, <Ruled id="CAT-58">בגיל</Ruled> של <Term prefix="ה" id="עמית">עמיתים</Term> בו. יש אותם <Ruled id={["CAT-22", "INS-13"]}>רק</Ruled> בקרן פנסיה, <Term prefix="ב" id="תגמולים ואישית לפיצויים">קופות גמל לתגמולים</Term> ולקצבה <Term prefix="וב" id="ביטוח מנהלים">ביטוח מנהלים</Term>, ושם הם מסלולי ברירת המחדל.
                </>
              ),
            },
          ]}
        />
      </GuidePart>
      <GuidePart title="מעבר בין מסלולים">
        <p>
          אפשר לעבור למסלול אחר באותה קרן <Ruled id="PF-23">בכל זמן</Ruled>, עם כל הכסף או עם חלק ממנו, ואפשר <Ruled id={["KH-18", "KGL-13", "PEN-17"]}>לחלק</Ruled> את הכסף בין כמה מסלולים. הכסף עובר בדרך כלל בתוך <N v={figure("PF-23", "switch_business_days")} /> ימי עסקים. על המעבר <Ruled id={["TXP-32", "TXH-17", "TXH-18", "TXK-04", "TXK-22"]}>לא משלמים</Ruled> מס, כי המס נקבע רק כשמושכים את הכסף. לפי קריאה של האתר, גם על מעבר מסלול <Ruled id="PF-01">אין</Ruled> <Term id="עמלה">עמלה</Term>: היא לא ברשימה הסגורה של מה שהחוק מתיר לחברה לגבות, והאתר לא מצא תקנה שמתירה אותה. אבל אם קיבלתם הנחה <Term prefix="ב" id="דמי ניהול">דמי הניהול</Term>, מעבר מסלול מתיר לחברה <Ruled id={["PF-14", "PF-16"]}>לבטל אותה</Ruled>, אחרי שהודיעה לכם.
        </p>
        <p>
          יש שני חריגים: בקרן פנסיה, כספי פיצויים שמעסיק הפקיד עוברים למסלול שאינו ברירת המחדל רק באחד <Ruled id="PEN-17">משלושה מקרים</Ruled>: המעסיק אישר, הכסף מגיע לכם לפי הדין, או שחל על הכסף הסדר שמזכה אתכם בו בלי תנאי והזכאות הזו כבר התגבשה. <Term prefix="ב" id="קופת גמל לקצבה">קופת גמל לקצבה</Term>, לפי קריאה של האתר, כספי פיצויים שהופקדו לשנות המס שלפני <bdi>2008</bdi> עוברים בין מסלולים רק <Ruled id="PEN-74">באישור המעסיק</Ruled> או בידי המעסיק, אלא אם אין למעסיק זכות לקבל אותם. האתר לא מצא אם זה חל גם על כספי פיצויים שהופקדו בה מאז: שאלה פתוחה <IdRef id="PEN OQ36" end="." /> <Term prefix="וב" id="חיסכון לכל ילד">חיסכון לכל ילד</Term> בוחרים מסלול <Ruled id="CS-08">אחד בלבד</Ruled>.
        </p>
        <p>
          כל מה שבחלק הזה נכון לקרנות הפנסיה, לקופות הגמל ולקרנות ההשתלמות.{" "}
          <VariesByCompany
            ids={["INS-08", "INS-30"]}
            lead={
              <>
                בפוליסת חיסכון, <Term prefix="ה" id="העברת כספים בין מסלולי השקעה">מעבר בין מסלולים</Term> נקבע בתנאים של כל פוליסה
              </>
            }
            end="."
          />
        </p>
      </GuidePart>
      <GuidePart title="אם לא בוחרים">
        <p>
          בקרן השתלמות, ברירת המחדל היא <Ruled id="KH-19">המסלול הכללי</Ruled> או מסלול ״<Term id="עוקב מדדים גמיש">עוקב מדדים גמיש</Term>״, לפי מה שהקרן קבעה. בקופת גמל להשקעה, כל קרן <Ruled id={["KGL-11", "PF-24"]}>קובעת לעצמה</Ruled> את מסלול ברירת המחדל.
        </p>
        <p>
          בקרן פנסיה, בקופת גמל לתגמולים או לקצבה ובביטוח מנהלים, מי שמצטרף ולא בוחר נכנס למסלול <Ruled id={["CAT-58", "PEN-17", "INS-13"]}>לפי הגיל</Ruled> שלו: ״לבני 50 ומטה״, ״לבני 50 עד 60״ או ״לבני 60 ומעלה״. כשמגיעים לגיל של המסלול הבא, <N v={figure("CAT-58", "age_band_1")} /> או <N v={figure("CAT-58", "age_band_2")} />, הכסף עובר אליו. הכללים מתירים לקרן לבנות במקום זה מסלולים לפי שנת הלידה.
        </p>
      </GuidePart>
    </>
  ),
  facts: ({ figure }) => [
    {
      id: "gross",
      lead: (
        <>
          <Term prefix="ב" id="גמל נט">גמל נט</Term> <Term prefix="וב" id="פנסיה נט">פנסיה נט</Term>, התשואה היא לפני דמי ניהול
        </>
      ),
      body: (
        <>
          התשואות של המסלולים שם הן לפני דמי ניהול, <Ruled id="CAT-04">לפני מס</Ruled> ולפני שמורידים את <Term prefix="ה" id="אינפלציה">אינפלציה</Term>. דמי הניהול שאתם משלמים בפועל לא מופיעים בנתונים.
        </>
      ),
    },
    {
      id: "no-guarantee",
      lead: <>המדינה לא ערבה לשווי הכסף</>,
      body: (
        <>
          הפסדים בשוק <Ruled id="PF-29">לא מוגנים</Ruled>, <Ruled id="CAT-16">ואסור</Ruled> לתת למסלול שם שמרמז על הבטחה, כמו ״בטוח״ או ״סולידי״. החריג: <Term prefix="ב" id="קרן חדשה מקיפה">קרן פנסיה מקיפה</Term> <Ruled id={["PEN-18", "PEN-69"]}>המדינה מבטיחה</Ruled> <Term id="השלמת תשואה">השלמת תשואה</Term> על חלק מהנכסים של הקרן: <N v={figure("PEN-18", "guaranteed_share_existing_entitled")} /> מהנכסים שעומדים מול ההתחייבויות למי שכבר היה זכאי <Term prefix="ל" id="קצבה">קצבה</Term> מקרן כזו לפני <bdi>2004</bdi>, ו־<N v={figure("PEN-18", "guaranteed_share")} /> משאר הנכסים. היעד הוא <N v={figure("PEN-18", "target_return")} /> בשנה מעל עליית המדד, ותשואה מעל היעד על החלק הזה עוברת לקרן של המדינה.
        </>
      ),
    },
    {
      id: "currency",
      lead: (
        <>
          מסלול שמשקיע בחו״ל יכול לזוז גם עם <Term id="שער חליפין">שער המטבע</Term>
        </>
      ),
      body: (
        <>
          מסלולי מניות, אשראי ואג״ח, משולב סחיר ומסלולי המדדים עשויים להיות חשופים <Ruled id={["CAT-45", "CAT-47", "CAT-48", "CAT-49", "CAT-57"]}>למטבע חוץ</Ruled>, והרשימה של רשות שוק ההון לא מחייבת לנטרל את החשיפה הזו.
        </>
      ),
    },
    {
      id: "pension-fee",
      lead: <>בפנסיה נט, דמי הניהול הם של הקרן</>,
      body: (
        <>
          פנסיה נט מציגה לכל המסלולים של אותה קרן את אותם דמי ניהול, של <Ruled id="CAT-39">הקרן כולה</Ruled>, ולכן אי אפשר להשוות ביניהם לפי דמי ניהול. בקרן פנסיה מקיפה, בנוסח <Term prefix="ה" id="תקנון">תקנון</Term> שרשות שוק ההון קבעה לקרנות האלה, דמי הניהול מהחיסכון הם <Ruled id="PEN-73">שיעור אחד</Ruled> לכל החיסכון של העמית, ואין בו שיעור לפי מסלול. לכן, לפי קריאה של האתר, השיעור לא תלוי במסלול. <Term prefix="ב" id="קרן חדשה כללית">קרן פנסיה כללית</Term> האתר לא מצא כלל כזה: שאלה פתוחה <IdRef id="PEN OQ35" end="." />
        </>
      ),
    },
  ],
  // the tracks and the fees open where the chart opens (lib/track-spread.ts): "משולב סחיר" in a kupat gemel lehashkaa
  deeper: [
    { id: "tracks", to: trackBrowserPath("kupat-gemel-lehashkaa", { search: `?kind=${encodeURIComponent("משולב סחיר")}` }), title: "מסלולי ״משולב סחיר״ בקופות גמל להשקעה", line: "המסלולים שבתרשים, עם דמי הניהול והתשואה של כל אחד. אפשר לבחור שם אחר ומוצר אחר" },
    // the rule the names come from (CAT-22), open; the rules on what each name allows sit on other shelves, so no shelf is chosen
    { id: "rules", to: rulesPath({ hash: "CAT-22" }), title: "מאיפה באים השמות של המסלולים", line: "הרשימה של רשות שוק ההון שקובעת את השמות, עם המקור שלה" },
    { id: "fees", to: dealPagePath({ wrapper: "kupat-gemel-lehashkaa" }), title: "דמי הניהול בקופת גמל להשקעה שלכם", line: "כמה דמי הניהול במסלול שתבחרו עולים לכם לאורך השנים" },
  ],
  relatedEntries: ["pension", "keren-hishtalmut", "kupat-gemel-lehashkaa", "index"],
  termIds: ["מסלול השקעה", "קרן פנסיה", "קופת גמל", "קרן השתלמות", "פוליסת חיסכון", "תשואה", "מסלול ברירת מחדל", "איגרת חוב", "רשות שוק ההון ביטוח וחיסכון", "עוקב מדד S&P 500", "עוקב מדדי מניות", 'אשראי ואג"ח', "פיקדון", "קופת גמל להשקעה", "משולב סחיר", "כספי (שקלי)", "מטבע חוץ", "עמית", "תגמולים ואישית לפיצויים", "ביטוח מנהלים", "דמי ניהול", "עמלה", "קופת גמל לקצבה", "חיסכון לכל ילד", "עוקב מדדים גמיש", "העברת כספים בין מסלולי השקעה", "גמל נט", "פנסיה נט", "אינפלציה", "קרן חדשה מקיפה", "השלמת תשואה", "שער חליפין", "קצבה", "תקנון", "קרן חדשה כללית"],
  termProduct: "pension-comprehensive",
};
