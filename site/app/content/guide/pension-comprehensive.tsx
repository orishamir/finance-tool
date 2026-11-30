// The pension fund's beginner guide (D122), one guide for the comprehensive and the general fund (D123): its explanation, its facts and the
// pages that go deeper. Every sentence that states a rule carries it (Ruled, D116); every figure is a Num from its rule record, so it follows
// the data, and a figure the records do not hold fails the build (the beginner guide's `figure`). The chart is the comprehensive fund's
// signature card.
import type { BeginnerGuideContent } from "./types";
import type { SiteValue } from "../../lib/value";
import { beginnerGuide } from "../../copy";
import { Num, Ruled, Term } from "../../components/provenance";
import { PointList } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";

const N = ({ v, prefix }: { v: SiteValue; prefix?: string }) => <Num value={v} {...(prefix ? { prefix } : {})} />;

/** The tax year a figure is for, which its sentence names: a figure with none fails the build rather than print a sentence with a gap. */
const yearOf = (v: SiteValue, what: string): number => {
  if (typeof v.tax_year !== "number") throw new Error(`pension-comprehensive: ${what} has no tax year, which its sentence names`);
  return v.tax_year;
};

export const content: BeginnerGuideContent = {
  kind: "beginner",
  titles: beginnerGuide.pages["pension-comprehensive"],
  explain: ({ figure }) => {
    const ceiling = figure("PEN-08", "monthly_deposit_ceiling");
    const exemptAmount = figure("TXP-14", "exempt_amount");
    const exemptLast = figure("TXP-14", "exempt_share@2028");
    return (
      <>
        <p>
          קרן פנסיה היא חיסכון <Term prefix="ל" id="גיל הפרישה">גיל הפרישה</Term>, <Ruled id={["PEN-68", "PEN-27"]}>שהופך בפרישה</Ruled> <Term prefix="ל" id="קצבה">קצבה</Term>: סכום שמקבלים כל חודש, כמו משכורת. עד אז, כל חודש <Ruled id="PEN-03">אתם והמעסיק מפקידים בה חלק מהשכר</Ruled>, והקרן <Ruled id="PEN-17">משקיעה את הכסף</Ruled>. בנוסף, <Ruled id="PEN-12">היא מבטחת אתכם במקרה של נכות</Ruled>, <Ruled id="PEN-13" prefix="ו">את המשפחה במקרה של מוות</Ruled>.
        </p>
        <GuidePart title="מה הקרן עושה בשבילכם">
          <PointList
            items={[
              {
                id: "save",
                title: "חוסכת לפרישה",
                body: (
                  <>
                    מגיל <N v={figure("PEN-26", "early_retirement_age")} />, <Ruled id="PEN-26">או מאוחר יותר אם תבחרו, החיסכון הופך לקצבה חודשית</Ruled>. את הסכום החודשי לא בוחרים: <Ruled id="PEN-27">הוא נקבע לפי כמה חסכתם, הגיל שלכם והגיל של בן או בת הזוג, ולפי בחירות שלכם, כמו מתי להתחיל וכמה מהקצבה תמשיך לבן או לבת הזוג אחריכם</Ruled>.
                  </>
                ),
              },
              {
                id: "you",
                title: "מבטחת אתכם",
                body: (
                  <>
                    אם בזמן שאתם מבוטחים תאבדו לפחות <N v={figure("PEN-12", "min_disability_pct")} /> מכושר העבודה ליותר <N v={figure("PEN-12", "min_disability_days")} prefix="מ־" /> יום, <Ruled id="PEN-12">הקרן משלמת לכם קצבה חודשית</Ruled>: <Term id="קצבת נכות">קצבת נכות</Term>. לא מספיק שקשה לכם לעבוד בעבודה שלכם: היכולת צריכה להיפגע גם בכל עבודה אחרת שמתאימה לכם. את האחוז קובעים הרופאים של הקרן. וכל עוד אתם מקבלים את הקצבה, הקרן גם מוסיפה לחיסכון שלכם הפקדות כל חודש, כך שהחיסכון לפרישה לא נעצר.
                  </>
                ),
              },
              {
                id: "family",
                title: "מבטחת את המשפחה",
                body: (
                  <>
                    אם תמותו בזמן שאתם מבוטחים, <Ruled id="PEN-13">המשפחה מקבלת קצבה חודשית</Ruled>: <Term id="קצבת שאירים">קצבת שאירים</Term>. היא מגיעה לבן או לבת הזוג, לילדים עד גיל <N v={figure("PEN-13", "orphan_age_limit")} />, לילד עם מוגבלות ולהורה שתלוי בכם. מי שאין לו אף אחד מאלה יכול לוותר על הביטוח הזה לזמן מוגבל.
                  </>
                ),
              },
            ]}
          />
          <p>
            הביטוח הזה לא בחינם: <Ruled id="PEN-15">חלק מההפקדות הולך לתשלום עליו, ולא לחיסכון</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="מאיפה בא הכסף">
          <p>
            לשכירים <Ruled id="PEN-01">יש פנסיה חובה</Ruled>: <Ruled id="PEN-03">כל חודש יורד מהמשכורת לפחות</Ruled> <N v={figure("PEN-03", "employee_pct")} /> לקרן, המעסיק מוסיף <N v={figure("PEN-03", "employer_pct")} />, ועוד <N v={figure("PEN-03", "severance_pct")} /> לפיצויים. גם <Ruled id="PEN-07">עצמאים חייבים להפקיד, לפי ההכנסה</Ruled>. את הקרן <Ruled id="PEN-06">בוחרים אתם, לא המעסיק</Ruled>. מי שלא בוחר <Ruled id="PEN-23">מצורף לקרן ברירת מחדל</Ruled>: אחת הקרנות ש<Term id="רשות שוק ההון ביטוח וחיסכון">רשות שוק ההון</Term> בחרה, או קרן שהמעסיק בחר במכרז.
          </p>
        </GuidePart>
        <GuidePart title="במה הכסף מושקע">
          <p>
            הכסף מושקע לפי <Term id="מסלול השקעה">מסלול השקעה</Term>, <Ruled id={["CAT-15", "CAT-47"]}>וכל מסלול מחזיק תמהיל אחר</Ruled>: למשל בעיקר מניות, או בעיקר <Term id="איגרות חוב ממשלתיות">איגרות חוב ממשלתיות</Term>. <Ruled id="PEN-17">מי שלא בוחר מושקע במסלול לפי הגיל שלו</Ruled>, ואפשר לבחור מסלול אחר <Ruled id={["PF-23", "TXP-32"]}>ולעבור ביניהם, בלי לשלם מס הכנסה</Ruled>. על <N v={figure("PEN-18", "guaranteed_share")} /> מנכסי הקרן <Ruled id="PEN-18">המדינה מבטיחה</Ruled> <Term id="תשואה">תשואה</Term>: אם לאורך <N v={figure("PEN-18", "check_period_months")} /> חודשים הם הרוויחו פחות <Term prefix="מה" id="אינפלציה">אינפלציה</Term> ועוד <N v={figure("PEN-18", "target_return")} /> בשנה, היא משלימה את ההפרש. על שאר הכסף, <Ruled id={["PEN-69", "PF-29"]}>הרווח וההפסד הם של החוסכים</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="ולמה יש גם קרן כללית">
          <p>
            הקרן שתיארנו עד עכשיו <Ruled id="PEN-68">נקראת קרן פנסיה מקיפה</Ruled>, <Ruled id="PEN-08">ויש לה תקרה</Ruled>: ב־<bdi>{yearOf(ceiling, "PEN-08's ceiling")}</bdi> עד <N v={ceiling} /> הפקדות בחודש. מה שמעל התקרה <Ruled id="PEN-10">עובר לבד לקרן הכללית של אותה חברה</Ruled>. גם שם <Ruled id="PEN-70">הכסף הופך לקצבה</Ruled>, אבל <Ruled id="PEN-69">המדינה לא מבטיחה בה תשואה</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="מתי אפשר לגעת בכסף">
          <p>
            הכסף נועד לקצבה, ולכן <Ruled id="PEN-30">אפשר למשוך אותו בבת אחת רק במקרים שהחוק מתיר</Ruled>. למשל, <Ruled id="PEN-31">כשעוזבים עבודה אפשר למשוך את כספי הפיצויים</Ruled>, <Ruled id="TXP-21">אבל אפשר גם להשאיר אותם בקרן</Ruled>. מי שמושך אותם יקבל בפרישה קצבה קטנה יותר, <Ruled id="PEN-27">כי הקצבה מחושבת רק מהכסף שנשאר בקרן</Ruled>.
          </p>
        </GuidePart>
        <GuidePart title="מס הכנסה">
          <PointList
            variant="steps"
            items={[
              {
                id: "deposit",
                title: "כשמפקידים",
                body: (
                  <>
                    לשכירים: <Ruled id={["TXP-01", "TXP-02", "TXP-04"]}>מס ההכנסה שלכם יורד</Ruled> בסכום ששווה <N v={figure("TXP-01", "credit_pct")} prefix="ל־" /> ממה שהפקדתם, עד תקרה. ועל הכסף שהמעסיק מפקיד בשבילכם <Ruled id={["TXP-10", "TXP-11"]}>לא משלמים מס הכנסה כשהוא נכנס לקרן, אלא רק כשמקבלים אותו</Ruled>. גם זה עד תקרה.
                  </>
                ),
              },
              {
                id: "during",
                title: "כל עוד הכסף בקרן",
                body: (
                  <>
                    <Ruled id={["TXP-13", "TXP-24"]}>אין מס הכנסה על הרווחים</Ruled>. וגם אפשר לשנות את ההשקעה בדרך: לעבור מסלול, או להעביר את הכסף לקרן פנסיה בחברה אחרת, <Ruled id="TXP-32">בלי לשלם מס הכנסה</Ruled>.
                  </>
                ),
              },
              {
                id: "annuity",
                title: "כשמקבלים קצבה",
                body: (
                  <>
                    <Ruled id={["TXP-14", "PEN-26"]}>מגיל הפרישה, על חלק מהקצבה לא משלמים מס הכנסה</Ruled>. ב־<bdi>{yearOf(exemptAmount, "TXP-14's exempt amount")}</bdi> זה עד <N v={exemptAmount} /> בחודש: <N v={figure("TXP-14", "exempt_share")} /> מתקרה של <N v={figure("TXP-14", "annuity_ceiling")} />. החוק מעלה את האחוז בהדרגה, עד <N v={exemptLast} /> ב־<bdi>{yearOf(exemptLast, "TXP-14's last exempt share")}</bdi>.
                  </>
                ),
              },
              {
                id: "lump",
                title: "כשמושכים בבת אחת",
                body: (
                  <>
                    על פיצויים שמושכים <Ruled id="TXP-19">לא משלמים מס הכנסה עד תקרה</Ruled>, אבל אז <Ruled id="TXP-15">הפטור על הקצבה בפרישה קטן</Ruled>. על <Term id="משיכה">משיכה</Term> שלא לפי הכללים <Ruled id="TXP-18">משלמים מס הכנסה של</Ruled> <N v={figure("TXP-18", "minimum_rate")} /> לפחות, חוץ מכמה מקרים חריגים.
                  </>
                ),
              },
            ]}
          />
        </GuidePart>
      </>
    );
  },
  facts: ({ figure }) => [
    {
      id: "fee",
      lead: (
        <>
          החברה גובה <Term id="דמי ניהול">דמי ניהול</Term>
        </>
      ),
      body: (
        <>
          החברה שמנהלת את הקרן לוקחת דמי ניהול בשתי דרכים: אחוז מכל הפקדה, ואחוז בשנה מהכסף שנצבר. בקרן מקיפה <Ruled id="PF-04">החוק קובע להם מקסימום</Ruled>: עד <N v={figure("PF-04", "deposit_cap")} /> מכל הפקדה ועד <N v={figure("PF-04", "balance_cap")} /> בשנה מהחיסכון. <Term prefix="ב" id="קרן נבחרת">קרן הנבחרת</Term> שמתאימה לכם משלמים <N v={figure("PEN-23", "selected_deposit_fee")} /> מכל הפקדה <N v={figure("PEN-23", "selected_balance_fee")} prefix="ו־" /> בשנה, <Ruled id="PEN-23">והמחיר מובטח לפחות</Ruled> <N v={figure("PEN-23", "guarantee_years")} /> שנים. גם קרן אחרת יכולה לתת הנחה מהמקסימום. <Ruled id="PF-13">היא מובטחת לפחות</Ruled> <N v={figure("PF-13", "min_discount_years")} /> שנים, <Ruled id="PF-14">אבל יכולה להיגמר קודם, למשל אם מפסיקים להפקיד או מעבירים חלק מהכסף</Ruled>.
        </>
      ),
    },
    {
      id: "insurance",
      lead: <>כשמפסיקים להפקיד, הביטוח נשמר לזמן מוגבל</>,
      body: (
        <>
          למשל בין עבודות: <Ruled id="PEN-16">הביטוח נשאר בתוקף</Ruled> <N v={figure("PEN-16", "insurance_extension_months")} /> חודשים אחרי שההפקדות נפסקות. לפני שהחודשים האלה נגמרים אפשר לבקש להאריך אותו לתקופה מוגבלת.
        </>
      ),
    },
    {
      id: "move",
      lead: <>אפשר לעבור לקרן של חברה אחרת</>,
      body: (
        <>
          מעבירים את כל הכסף או חלק ממנו, <Ruled id="TXP-32">בלי מס הכנסה</Ruled>. <Ruled id="PF-19">לפי קריאה של האתר, אין</Ruled> <Term id="עמלה">עמלה</Term> על ההעברה: התקנות לא קובעות עמלה כזו, והיא לא ברשימה הסגורה של מה שהחוק מתיר לחברה לגבות. גם הביטוח לא מתחיל מאפס: <Ruled id="SW-12">החודשים שבהם כבר הייתם מבוטחים נספרים בקרן החדשה</Ruled>, חוץ מכמה חריגים.
        </>
      ),
    },
  ],
  deeper: [
    { to: "tracks", title: "המסלולים של קרנות הפנסיה", line: "כל המסלולים בכל החברות, ומה כל אחד גבה" },
    { to: "companies", title: "החברות", line: "מי מנהל קרן פנסיה, ובאילו תנאים" },
    { to: "fees", title: "העמלות בעסקה שלכם", line: "כמה דמי הניהול עולים לכם לאורך השנים" },
    { to: "rules", title: "כל החוקים של קרן פנסיה", line: "ביטוח, קצבה, משיכה ומעבר בין קרנות, עם המקור של כל כלל" },
  ],
  relatedIds: ["provident-for-annuity", "keren-hishtalmut", "kupat-gemel-lehashkaa"],
  // the explanation's terms, those the chart beside it opens, and the pension terms whose row opens this page from the search
  termIds: ["גיל הפרישה", "קצבה", "קצבת נכות", "קצבת שאירים", "רשות שוק ההון ביטוח וחיסכון", "מסלול השקעה", "איגרות חוב ממשלתיות", "תשואה", "אינפלציה", "משיכה", "דמי ניהול", "קרן נבחרת", "עמלה", "מרכיב הפיצויים", "תקרת הפקדה", "זיכוי ממס", "עמית מוטב", "קצבת זקנה", "קרן פנסיה", "עמית פעיל", "דמי ביטוח", "השכר הממוצע במשק", "מסלול ביטוח"],
};
