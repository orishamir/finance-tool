// Guide prose for חיסכון לכל ילד at a bank (architecture 3.5: prose lives in content files; every figure is
// a Num). Written from the rule base (CS, TXK, TXI, REG); the words that state a rule open it (Ruled, D116),
// and a figure from a rule opens it from its sheet. NEW copy for the founder to review (docs/copy.md holds
// only labels).
import type { GuideContent } from "./types";
import { YearOf } from "./year";
import { IdRef, Num, Ruled, Term } from "../../components/provenance";
import { Callout, Sentence } from "../../components/kit";
import { GuidePart } from "../../components/guide/sections";

export const content: GuideContent = {
  what: ({ figure }) => {
    const monthly = figure("CS-03", "monthly_deposit");
    const until = figure("CS-14", "withdrawal_age");
    const depositsUntil = figure("CS-02", "deposits_until_age");
    const parentUntil = figure("CS-14", "parent_signature_until_age");
    const grantLast = figure("CS-13", "grant_age_21");
    const ageLast = figure("CS-13", "age_last_grant");
    const months = figure("CS-06", "choice_months");
    const station = figure("CS-10", "exit_station_years");
    return (
      <>
        <p className="max-w-measure">
          <Term id="חיסכון לכל ילד">חיסכון לכל ילד</Term> הוא כסף ש<Term id="הביטוח הלאומי">הביטוח הלאומי</Term> מפקיד <Ruled id="CS-02">כל חודש</Ruled> עבור כל ילד שמקבלים עליו קצבת ילדים. ההורה יכול <Ruled id="CS-04">להכפיל</Ruled> את הסכום מתוך קצבת הילדים.
        </p>
        <Sentence measure>
          ההורה גם <Ruled id="CS-06">בוחר</Ruled> איפה הכסף נשמר, והעמוד הזה הוא על בחירה בבנק. שם הכסף נשמר <Term prefix="ב" id="תוכנית חיסכון">תוכנית חיסכון</Term>: <Term prefix="ה" id="ריבית">ריבית</Term> <Ruled id="CS-10">ידועה מראש</Ruled>, ובסוף התקופה הילד מקבל לפחות את מה שהופקד. הכסף <Ruled id="CS-14">פנוי</Ruled> כשהילד מגיע לגיל {until ? <Num value={until} /> : null}, ולפני כן מושכים ממנו רק <Ruled id="CS-15">לטיפול רפואי</Ruled>, כשמצב רפואי מסכן את הילד.
        </Sentence>
        <GuidePart title="כמה כסף נכנס">
          <Sentence measure>
            הביטוח הלאומי <Ruled id="CS-02">מפקיד</Ruled> {monthly ? <Num value={monthly} /> : null} בחודש<YearOf v={monthly} /> עד גיל {depositsUntil ? <Num value={depositsUntil} /> : null} (<Term id="סכום החיסכון הבסיסי">סכום החיסכון הבסיסי</Term>). ההורה שמקבל את קצבת הילדים יכול <Ruled id="CS-04">להכפיל</Ruled> את הסכום מתוכה (<Term id="סכום החיסכון הנוסף">סכום החיסכון הנוסף</Term>). בגילים קבועים מתווספים <Term id="מענק">מענקים</Term>, כולל {grantLast ? <Num value={grantLast} /> : null}<YearOf v={grantLast} /> בגיל {ageLast ? <Num value={ageLast} /> : null} למי <Ruled id="CS-13">שלא משך</Ruled> כלום קודם.
          </Sentence>
        </GuidePart>
        <GuidePart title="שלושה מסלולים בבנק">
          <Sentence measure>
            בבנק הכסף נכנס לתוכנית חיסכון באחד <Ruled id="CS-10">משלושה מסלולים</Ruled>: <Term id="ריבית קבועה לא צמודה">ריבית קבועה לא צמודה</Term>, <Term id="ריבית משתנה (פריים)">ריבית משתנה (פריים)</Term> או <Term id="ריבית קבועה צמודה">ריבית קבועה צמודה</Term> <Term prefix="ל" id="מדד">מדד</Term>. כל אחד מהם בא בלי <Term id="תחנת יציאה">תחנות יציאה</Term> עד <Term id="גיל הפדיון">גיל הפדיון</Term>, או עם תחנת יציאה כל {station ? <Num value={station} /> : null} שנים.
          </Sentence>
          <p className="max-w-measure">
            הריבית <Ruled id="CS-10">ידועה מראש</Ruled> לפי המסלול שנבחר. איך כל בנק קובע אותה כתוב בהסכם שלו.
          </p>
        </GuidePart>
        <GuidePart title="מתי הכסף פנוי">
          <Sentence measure>
            לפני גיל {until ? <Num value={until} /> : null} מושכים רק למימון <Ruled id="CS-15">צרכים רפואיים</Ruled> של הילד. זה אפשרי רק כשמצב רפואי מסכן את חייו, גופו או נפשו, ורופא מטעם הביטוח הלאומי אישר. עד גיל {parentUntil ? <Num value={parentUntil} /> : null} ההורה חותם על <Term prefix="ה" id="משיכה">משיכה</Term>, ואחר כך הילד <Ruled id="CS-14">מושך לבד</Ruled>. כסף שלא נמשך נשאר בבנק, <Ruled id="CS-16" prefix="ו">אי אפשר</Ruled> להוסיף אליו כסף חדש. העלות של שבירת תקופה נקבעת בהסכם של כל בנק.
          </Sentence>
        </GuidePart>
        <GuidePart title="בוחרים בנק בזמן">
          <Sentence measure>
            את הבנק צריך לבחור בפועל בתוך {months ? <Num value={months} /> : null} חודשים מהלידה. <Ruled id="CS-07">בלי בחירה</Ruled> הכסף הולך <Term prefix="ל" id="קופת גמל">קופת גמל</Term>.
          </Sentence>
        </GuidePart>
      </>
    );
  },
  who: ({ figure }) => {
    const banks = figure("CS-22", "bank_count");
    return (
      <>
        <Sentence measure>
          {banks ? <Num value={banks} /> : null} בנקים <Ruled id="CS-22" prefix="ש">זכו במכרז</Ruled> של משרד האוצר, <Ruled id="REG-01" prefix="ב">פיקוח</Ruled> <Term id="בנק ישראל">בנק ישראל</Term>. את הבחירה הראשונה עושים דרך <Ruled id="CS-06">הביטוח הלאומי</Ruled>, ואת המשיכה <Ruled id="CS-14">דרך הבנק</Ruled>.
        </Sentence>
      </>
    );
  },
  termIds: ["חיסכון לכל ילד", "סכום החיסכון הבסיסי", "סכום החיסכון הנוסף", "מענק", "ריבית קבועה לא צמודה", "ריבית משתנה (פריים)", "ריבית קבועה צמודה", "תחנת יציאה", "משיכה", "גיל הפדיון", "מס רווחי הון", "הגוף החוסך", "ביטוח פיקדונות", "פיקדון", "ריבית", "תוכנית חיסכון", "קופת גמל", "מדד"],
  afterTax: ({ figure }) => {
    const niiRate = figure("TXK-20", "nii_circular_rate");
    return (
      <>
        <Callout tone="caution" className="max-w-measure">
          <span className="font-medium">שיעור המס במשיכה <Ruled id="TXK-20">לא מופיע</Ruled> בשום טקסט של <Term id="רשות המסים">רשות המסים</Term>.</span> הביטוח הלאומי כותב בחוזר שלו שבמשיכה משלמים <Term id="מס רווחי הון">מס רווחי הון</Term>{niiRate ? <> בשיעור <Num value={niiRate} /> מהרווחים</> : null}, בלי להבחין בין המסלולים. לפי <Ruled id="TXI-02">הכללים הרגילים</Ruled> של פקודת מס הכנסה לריבית <Term prefix="מ" id="פיקדון">פיקדון</Term>, במסלולים <Ruled id="TXI-03" prefix="ש">לא צמודים</Ruled> למדד השיעור נמוך יותר. האתר מחשב לפי הכללים האלה. אבל זו <Ruled id="TXK-29">קריאה</Ruled> של האתר, לא נוסח רשמי, שהם חלים על חיסכון לכל ילד. שאלה פתוחה <IdRef id="TXK OQ1" end="." />
        </Callout>
      </>
    );
  },
  risks: () => (
    <>
      <p className="max-w-measure">הכסף <Ruled id="CS-05">שייך לילד</Ruled> ומוחזק בנאמנות של ההורה, ואי אפשר להעביר, לשעבד או לעקל אותו. הבנק מבטיח שבסוף התקופה הילד יקבל <Ruled id="CS-10">לפחות</Ruled> את הסכומים שהופקדו.</p>
      <p className="max-w-measure">זה פיקדון בבנק, <Ruled id="REG-04" prefix="ו">אין בישראל</Ruled> <Term id="ביטוח פיקדונות">ביטוח פיקדונות</Term>. אם בנק קורס, הנגיד יכול, באישור הממשלה, להכריז על <Ruled id="REG-06">ערבות לפיקדונות</Ruled>, אבל לא חייב.</p>
      <p className="max-w-measure">ומה שנקבע בפתיחה נשאר: <Ruled id="CS-12">אי אפשר</Ruled> לעבור לבנק אחר, ומסלול משנים רק בתחנת יציאה.</p>
    </>
  ),
  use: () => (
    <>
      <p className="max-w-measure">
        למי שמעדיף ריבית <Ruled id="CS-10">ידועה מראש</Ruled> והבטחה שבסוף התקופה הילד יקבל לפחות את מה שהופקד, ומוכן לוותר על הגמישות של קופת גמל. את הבנק צריך לבחור בזמן, כי ברירת המחדל היא <Ruled id="CS-07">קופת גמל</Ruled>.
      </p>
      <p className="max-w-measure">
        מי שכבר בבנק ורוצה להחליף את <Term prefix="ה" id="הגוף החוסך">גוף החוסך</Term> יכול להפנות את <Ruled id="CS-12">ההפקדות הבאות</Ruled> לקופת גמל, פעם אחת. מה שנצבר נשאר בבנק.
      </p>
    </>
  ),
};
