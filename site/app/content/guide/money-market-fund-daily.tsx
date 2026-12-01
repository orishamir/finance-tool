// Guide prose for קרן כספית (the daily money-market fund). Same shape as kupat-gemel-lehashkaa.tsx: every figure
// is a Num over a rule figure; the words that state a rule open it (Ruled, D116), and a figure from a rule opens it from its
// sheet (il-finance MF, TXS, TXI, BANK, BRK, REG). NEW copy for the founder to review (docs/copy.md holds only labels).
import type { GuideContent } from "./types";
import { IdRef, Num, ProofsChip, Ruled, Term } from "../../components/provenance";
import { Sentence } from "../../components/kit";
import { GuideFold, GuidePart } from "../../components/guide/sections";

export const content: GuideContent = {
  what: ({ figure }) => {
    const life = figure("MF-30", "max_average_life_days");
    const bondTerm = figure("MF-29", "max_bond_term_months");
    const foreign = figure("MF-74", "foreign_securities_line");
    return (
      <>
        <p className="max-w-measure">
          <Term id="קרנות כספיות יומיות">קרן כספית יומית</Term> היא מקום לכסף שאולי תצטרכו בקרוב. אפשר להוציא ממנה כסף בכל <Ruled id="MF-34">יום מסחר</Ruled>, ובינתיים הוא מרוויח.
        </p>
        <p className="max-w-measure">
          הקרן מלווה את הכסף רק <Ruled id="MF-29">לזמן קצר</Ruled>, למדינה, לבנקים ולחברות בדירוג גבוה. הרווח <Ruled id="MF-34">עולה ויורד</Ruled> עם <Term id="ריבית בנק ישראל">ריבית בנק ישראל</Term>, והוא לא מובטח.
        </p>
        <GuidePart title="כמה היא מרוויחה">
          <p className="max-w-measure">
            לפי <Term id="רשות ניירות ערך">רשות ניירות ערך</Term>, <Term prefix="ה" id="תשואה">תשואה</Term> <Ruled id="MF-34">נעה בעקבות</Ruled> ריבית בנק ישראל, פחות העלויות של הקרן. אין בה תשואה מובטחת ואין <Term id="תשואה צפויה">תשואה צפויה</Term>: שינוי בריבית בנק ישראל יכול לשנות אותה.
          </p>
        </GuidePart>
        <GuidePart title="במה היא משקיעה">
          <Sentence measure>
            רק בנכסים <Ruled id="MF-29">מרשימה סגורה</Ruled>: <Term id={'מק"מ'}>מק״מ</Term>, <Term id="איגרת חוב">איגרות חוב</Term> שנפרעות בתוך {bondTerm ? <Num value={bondTerm} /> : null} חודשים, בדירוג גבוה אם לא המדינה הנפיקה אותן, <Term id="פיקדון">פיקדונות</Term> בבנקים ומזומן. משך החיים הממוצע של הנכסים הוא <Ruled id="MF-30">עד</Ruled> {life ? <Num value={life} /> : null} ימים.
          </Sentence>
          <p className="max-w-measure">
            היא <Term id="קרן נאמנות">קרן נאמנות</Term>: <Term id="מנהל קרן">מנהל הקרן</Term> משקיע את הכסף, ואת הנכסים <Ruled id="MF-01">מחזיק</Ruled> <Term id="נאמן">נאמן</Term>, גוף נפרד ממנו.
          </p>
        </GuidePart>
        <GuidePart title="איך קונים ומוכרים">
          <p className="max-w-measure">
            קונים ופודים <Term id="יחידה">יחידות</Term> דרך <Term id="חשבון ניירות ערך">חשבון ניירות ערך</Term> בבנק או <Term prefix="ב" id="בית השקעות">בית השקעות</Term> שהוא <Term id="חבר בורסה">חבר בורסה</Term>, ובדרך כלל <Ruled id="MF-15">בלי סכום</Ruled> מינימלי. מחפשים לפי שם הקרן או המספר שלה <Term prefix="ב" id="בורסה">בורסה</Term>.
          </p>
          <p className="max-w-measure">
            מנהל הקרן מחשב את המחיר של יחידה <Ruled id="MF-09">פעם ביום</Ruled>, לפי שווי הנכסים. הוראה שמגיעה לפני <Term id="השעה היעודה">השעה היעודה</Term> של הקרן מקבלת את המחיר של <Ruled id="MF-10">אותו יום</Ruled>, והוראה מאוחרת יותר את המחיר של יום החישוב הבא.
          </p>
          <Sentence measure>
            הכסף <Term prefix="מה" id="פדיון">פדיון</Term> מגיע לחשבון באותו יום, בקרן שמגבילה <Term id="נייר ערך">ניירות ערך</Term> זרים ל־{foreign ? <Num value={foreign} /> : null} מהנכסים. בקרן שיכולה להחזיק יותר, הוא מגיע ביום <Ruled id="MF-74">המסחר הבא</Ruled>.
          </Sentence>
          <GuideFold label="ימי המסחר, ומה החוק קורא לבנק">
            <p className="max-w-measure">
              הבורסה עברה למסחר מיום שני עד <Ruled id="BRK-29">יום שישי</Ruled>. בקרן שמגבילה ניירות ערך זרים אפשר לתת הוראה גם <Ruled id={["MF-68", "MF-69"]}>ביום שישי</Ruled>. ההוראה מבוצעת ביום ראשון לפי מחיר הסגירה של יום שישי, והכסף מגיע בדרך כלל ביום שני. בקרן שיכולה להחזיק יותר, הוראות מתקבלות רק מיום שני עד יום חמישי.
            </p>
            <p className="max-w-measure">
              החוק קורא לבנק או לבית ההשקעות שדרכו קונים <Term id="מפיץ">מפיץ</Term>.
            </p>
          </GuideFold>
        </GuidePart>
      </>
    );
  },
  cost: ({ figure }) => {
    const distCap = figure("MF-24", "distribution_fee_cap_money_market");
    return (
      <>
        <p className="max-w-measure">
          העלות העיקרית היא <Term id="דמי ניהול">דמי הניהול</Term> ושכר הנאמן: <Ruled id={["MF-16", "MF-20"]}>אחוז שנתי</Ruled> מהנכסים שיורד מהמחיר כל יום, ולכן לא רואים אותו כחיוב נפרד. רשות ניירות ערך מפרסמת <Ruled id="MF-18">ממוצע שנתי</Ruled> לקטגוריה.
        </p>
        <Sentence measure>
          בבנק, מנהל הקרן <Ruled id="MF-24">משלם לבנק</Ruled> <Term id="עמלת הפצה">עמלת הפצה</Term> של עד {distCap ? <Num value={distCap} /> : null} בשנה. לפי קריאה של האתר, בלי הסכם הפצה הבנק יכול לגבות מכם <Ruled id="MF-71">עד גובה</Ruled> עמלת ההפצה.
        </Sentence>
        <p className="max-w-measure">תוספת בקנייה או <Term id="ניכוי בפדיון">ניכוי בפדיון</Term> אפשריים <Ruled id={["MF-21", "MF-22"]}>רק אם</Ruled> הסכם הקרן קובע אותם, ורוב הקרנות לא גובות תוספת.</p>
      </>
    );
  },
  who: () => (
    <>
      <p className="max-w-measure">
        מנהלי קרנות נאמנות <Ruled id="MF-01">שקיבלו אישור</Ruled> מרשות ניירות ערך. היא מפקחת עליהם, על הנאמנים ועל הקרנות <Ruled id="REG-07">לפי חוק השקעות משותפות בנאמנות</Ruled>. יחידות מוצעות לציבור <Ruled id="MF-04">רק לפי</Ruled> <Term id="תשקיף">תשקיף</Term> שהיא התירה.
      </p>
      <p className="max-w-measure">
        את הקרנות עצמן קונים דרך הבנקים ובתי ההשקעות. בנק שאפשר לקנות דרכו קרנות כספיות או מק״מ <Ruled id="BANK-15">חייב להציג</Ruled> אותן ליד הפיקדונות והמק״מ, תחת הכותרת <Term id="מוצרי שוק הכסף">מוצרי שוק הכסף</Term>, בלי להעדיף אף מוצר.
      </p>
    </>
  ),
  // the renewable kind leaves the guide list (D123) and is reached from here
  relatedIds: ["money-market-fund-renewable"],
  termIds: [
    "קרן נאמנות",
    'מק"מ',
    "קרנות כספיות יומיות",
    "ריבית בנק ישראל",
    "נאמן",
    "מנהל קרן",
    "יחידה",
    "חשבון ניירות ערך",
    "חבר בורסה",
    "מפיץ",
    "השעה היעודה",
    "פדיון",
    "דמי ניהול",
    "עמלת הפצה",
    "דמי ניהול פיקדון ניירות ערך",
    "תשקיף",
    "מוצרי שוק הכסף",
    "קרן נאמנות פטורה",
    "קרן נאמנות חייבת",
    "רווח הון ריאלי", "מס רווחי הון",
    "ניכוי מס במקור",
    "קיזוז הפסדים",
    'קרן כספית מט"ח',
    "פיקדון",
    "תחנת יציאה",
    "שבירת פיקדון",
    "הפסד הון",
    "קרן כספית מתחדשת",
    "בעלי היחידות",
    "מעמד מס",
    "נומינלי",
    "דוח שנתי",
    "דיבידנד",
    "רווח הון",
    "מס נוסף",
    "מדד המחירים לצרכן",
    "לא צמוד",
    "ריבית",
    "ניכוי בפדיון",
    "רשות ניירות ערך",
    "נייר ערך",
    "בורסה",
    "תשואה צפויה",
    "איגרת חוב",
    "מדד",
    "מכירה",
    "חשבון עובר ושב",
    "מטבע חוץ",
  ],
  afterTax: ({ figure }) => {
    const rate = figure("TXS-12", "rate");
    const total = figure("TXS-24", "money_market_funds_count");
    const taxable = figure("TXS-24", "money_market_funds_taxable");
    return (
      <>
        <Sentence measure>
          <Ruled id="TXS-24">רוב</Ruled> הקרנות הכספיות הן <Term id="קרן נאמנות פטורה">קרנות נאמנות פטורות</Term>: הקרן עצמה <Ruled id="TXS-08">לא משלמת</Ruled> מס. אתם משלמים מס רווחי הון <Ruled id="TXS-12">רק בפדיון</Ruled>, של עד {rate ? <Num value={rate} /> : null} <Term prefix="מ" id="רווח הון ריאלי">הרווח הריאלי</Term>, כלומר מהרווח <Ruled id="TXS-09">שמעבר</Ruled> לעליית <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>.
        </Sentence>
        <p className="max-w-measure">
          הבנק או בית ההשקעות מנכים את המס <Term id="ניכוי מס במקור">במקור</Term>. אם הוא נוכה במלואו, <Ruled id="TXS-05">אין צורך</Ruled> בדיווח נפרד על <Term prefix="ה" id="מכירה">מכירה</Term>. <Term id="מס נוסף">מס נוסף</Term> על <Ruled id="TXG-09">הכנסות גבוהות</Ruled>, אם הוא חל, מוסדר בדוח השנתי.
        </p>
        <p className="max-w-measure">
          הפסד בפדיון אפשר <Term id="קיזוז הפסדים">לקזז</Term> <Term prefix="מ" id="רווח הון">רווחי הון</Term> ומריבית <Term prefix="ו" id="דיבידנד">דיבידנד</Term> על ניירות ערך <Ruled id="TXS-17">באותה שנה</Ruled>. <Ruled id="TXS-18">בשנים הבאות</Ruled> אפשר לקזז אותו מרווחי הון בלבד, אם הוגש דוח לשנת ההפסד. קיזוז בין בנקים שונים <Ruled id="TXS-19">דורש</Ruled> <Term id="דוח שנתי">דוח שנתי</Term>.
        </p>
        <Sentence measure>
          אם <Term prefix="ה" id="מדד">מדד</Term> יורד בתקופת ההחזקה, לא מפחיתים כלום מהרווח: המס חל על כל הרווח <Term prefix="ה" id="נומינלי">נומינלי</Term> ולא יותר ממנו. אם יש הפסד, החלק שלו ששווה לירידת המדד <Ruled id="TXS-02">לא מתקזז</Ruled>.
        </Sentence>
        <Sentence measure>
          {taxable ? <Num value={taxable} /> : null} קרנות כספיות מתוך {total ? <Num value={total} /> : null} הן <Term id="קרן נאמנות חייבת">קרנות נאמנות חייבות</Term>: הקרן משלמת את המס <Ruled id="TXS-11">בעצמה</Ruled>, אתם לא משלמים בפדיון, והפסד בהן לא מתקזז. מעמד המס של כל קרן מופיע <Ruled id="TXS-07">ברשימת הקרנות</Ruled> של הבורסה ובתשקיף שלה, בשדה <Term id="מעמד מס">מעמד המס</Term>.
        </Sentence>
      </>
    );
  },
  risks: ({ figure }) => {
    const days = figure("REG-11", "trustee_replacement_days");
    return (
      <>
        <p className="max-w-measure">
          נכסי הקרן שייכים לנאמן לטובת <Term id="בעלי היחידות">בעלי היחידות</Term>, <Ruled id="MF-02">בנפרד</Ruled> משאר הרכוש שלו, ואי אפשר לעקל אותם. הנאמן <Ruled id="MF-03">מפקח</Ruled> על מנהל הקרן.
        </p>
        <Sentence measure>
          אם מנהל הקרן קורס, ניהול הקרן עובר <Ruled id="REG-11">למנהל אחר</Ruled>. אם הנאמן קורס, מנהל הקרן צריך למנות נאמן מאושר אחר{days ? <> בתוך <Num value={days} /> ימים</> : null}. אם זה לא קורה, הרשות יכולה להורות להעביר את הקרן למנהל אחר. לא כתוב במפורש מה קורה לכסף בחדלות הפירעון של מנהל הקרן עצמו. שאלה פתוחה <IdRef id="REG OQ22" end="." /> אין ערבות של המדינה לשווי הקרן, וגם לפיקדונות בבנק <Ruled id="BANK-23">אין ביטוח</Ruled>.
        </Sentence>
        <p className="max-w-measure">
          השווי יכול גם לרדת. רשות ניירות ערך מונה <Term id="סיכון אשראי">סיכון אשראי</Term>, כולל <Ruled id="MF-41">של הבנק</Ruled> שבו מופקד הכסף, <Term id="סיכון ריבית">סיכון ריבית</Term>, <Term id="סיכון נזילות">סיכון נזילות</Term> <Term prefix="ו" id="סיכון אינפלציה">סיכון אינפלציה</Term>. במקרים חריגים אפשר <Ruled id="MF-13">להפסיק פדיונות</Ruled> לכמה ימי מסחר, ובאישור שר האוצר גם יותר. <Term id={'קרן כספית מט"ח'}>קרן כספית מט״ח</Term> חשופה גם <Term prefix="ל" id="שער חליפין">שער המטבע</Term>: שינוי בשער משנה את השווי בשקלים.
        </p>
      </>
    );
  },
  use: ({ figure }) => {
    const depositRate = figure("TXI-03", "rate");
    const fundRate = figure("TXS-12", "rate");
    return (
      <>
        <p className="max-w-measure">
          כסף שצריך להישאר זמין: קרן חירום, כסף שמחכה להחלטה, או סכום שיש לו שימוש בחודשים הקרובים. פודים בכל <Ruled id="MF-34">יום מסחר</Ruled>, בלי נעילה, ואפשר להוסיף או למשוך חלק.
        </p>
        <p className="max-w-measure">
          מול פיקדון בבנק ההבדל הראשון הוא נזילות. פיקדון נעול עד הפירעון או עד <Term id="תחנת יציאה">תחנת היציאה</Term> הבאה. <Term id="שבירת פיקדון">שבירה</Term> אפשרית אם <Ruled id="BANK-06">ההסכם מתיר</Ruled> או הבנק מסכים, <Ruled id="TXI-07" prefix="ו">עלולה לפגוע</Ruled> <Term prefix="ב" id="ריבית">ריבית</Term> ואף בקרן. קרן כספית יומית נפדית בכל יום מסחר.
        </p>
        <Sentence measure>
          ההבדל השני הוא מס. על ריבית מפיקדון שקלי <Term id="לא צמוד">לא צמוד</Term> משלמים מס הכנסה של {depositRate ? <Num value={depositRate} /> : null} מכל הריבית. בקרן כספית פטורה משלמים <Term id="מס רווחי הון">מס רווחי הון</Term> של עד {fundRate ? <Num value={fundRate} /> : null} רק מהרווח שמעבר <Term prefix="ל" id="אינפלציה">אינפלציה</Term>. באותה תשואה לפני מס, כשהאינפלציה גבוהה, בקרן משלמים פחות מס. כשהיא נמוכה, משלמים פחות מס בפיקדון. מי מנצח תלוי באינפלציה, בריבית ובתקופה, ולכן האתר מחשב את זה במקום לקבוע מראש. הפסד בקרן אפשר <Ruled id="TXS-17">לקזז</Ruled>. בפיקדון, החלק מהסכום שהופקד שאבד בשבירה <Ruled id="TXI-26">לא מקטין</Ruled> את מס ההכנסה שהבנק מנכה. האתר לא מצא בכללים שקרא אם החלק הזה הוא <Term id="הפסד הון">הפסד הון</Term> <IdRef id="TXI OQ14" end="." /> הפסד מניירות ערך <Ruled id="TXI-17">לא מתקזז</Ruled> מריבית על פיקדון. <ProofsChip ids={["M-10"]} />
        </Sentence>
        <p className="max-w-measure">
          פיקדון יכול להיות עדיף כשברור שלא תצטרכו את הכסף עד הפירעון, וכשהריבית שלו גבוהה מהתשואה של הקרן אחרי דמי הניהול, בהתחשב בהבדל במס. בנק שאפשר לקנות דרכו קרנות כספיות או מק״מ <Ruled id="BANK-15">חייב להציג</Ruled> אותם ליד הפיקדונות, מסוננים לפי תקופה, ושם אפשר להשוות. לכסף שאפשר לנעול לתקופה ידועה יש גם <Term id="קרן כספית מתחדשת">קרן כספית מתחדשת</Term>, שיכולה לפרסם תשואה <Ruled id="MF-35">צפויה מראש</Ruled>.
        </p>
      </>
    );
  },
};
