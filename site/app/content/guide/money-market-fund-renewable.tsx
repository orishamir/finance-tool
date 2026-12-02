// Guide prose for קרן כספית מתחדשת (the fixed-date, renewable money-market fund). Same shape as
// kupat-gemel-lehashkaa.tsx: every figure is a Num over a rule figure; the words that state a rule open it (Ruled, D116), and a
// figure from a rule opens it from its sheet (il-finance MF, TXS, TXI, BANK, BRK, REG). NEW copy for the founder to review.
import type { GuideContent } from "./types";
import { IdRef, Num, ProofsChip, Ruled, Term } from "../../components/provenance";
import { Sentence } from "../../components/kit";
import { GuideFold, GuidePart } from "../../components/guide/sections";
import { fmt } from "../../lib/format";

export const content: GuideContent = {
  what: ({ figure }) => {
    const maxBeyond = figure("MF-36", "max_share_maturing_after_next_fixed_date");
    const maxInterval = figure("MF-08", "max_interval_months");
    const noticeAfter = figure("MF-38", "advance_notice_min_interval_years");
    const foreign = figure("MF-74", "foreign_securities_line");
    return (
      <>
        <p className="max-w-measure">
          <Term id="קרן כספית">קרן כספית</Term> מתחדשת היא מקום לכסף שלא תצטרכו עד תאריך ידוע. בוחרים תקופה, למשל שבוע, חודש או רבעון, ואפשר להוציא את הכסף <Ruled id="MF-35">רק בסוף</Ruled> שלה.
        </p>
        <p className="max-w-measure">
          מי שלא מוציא את הכסף בסוף התקופה, הכסף <Ruled id="MF-35">מושקע מחדש</Ruled> אוטומטית לתקופה הבאה. לפעמים <Ruled id="MF-36">מתפרסם מראש</Ruled> כמה הקרן צפויה להרוויח, אבל זו הערכה <Ruled id="MF-37">ולא הבטחה</Ruled>.
        </p>
        <GuidePart title="כמה היא צפויה להרוויח">
          <Sentence measure>
            בניגוד <Term prefix="ל" id="קרנות כספיות יומיות">קרן כספית יומית</Term>, <Term id="מנהל קרן">מנהל הקרן</Term> <Ruled id="MF-36">יכול לפרסם</Ruled> <Term id="תשואה צפויה">תשואה צפויה</Term>, בתנאי שלכל היותר {maxBeyond ? <Num value={maxBeyond} /> : null} מהנכסים נפרעים אחרי המועד הקבוע הבא. היא מוצגת במונחים שנתיים, אחרי <Term id="דמי ניהול">דמי הניהול</Term> ושכר <Term prefix="ה" id="נאמן">נאמן</Term> ולפני מס.
          </Sentence>
          <p className="max-w-measure">
            בטבלת <Term id="מוצרי שוק הכסף">מוצרי שוק הכסף</Term> הבנק <Ruled id={["BANK-15", "MF-37"]}>מציג</Ruled> קרן כזו רק אם מנהל הקרן דיווח על תשואה צפויה.
          </p>
        </GuidePart>
        <GuidePart title="איך קונים ופודים">
          <p className="max-w-measure">
            קונים <Term id="יחידה">יחידות</Term> דרך <Term id="חשבון ניירות ערך">חשבון ניירות ערך</Term> בבנק או <Term prefix="ב" id="בית השקעות">בית השקעות</Term> שהוא <Term id="חבר בורסה">חבר בורסה</Term>, לפי שם הסדרה או המספר שלה <Term prefix="ב" id="בורסה">בורסה</Term>. קרנות לאותה תקופה עם מועדים שונים מוצעות כסדרות של קרן אחת, והתאריך מופיע בשם הסדרה. יחידות של סדרה חדשה מוצעות רק כמה ימים אחרי תאריך הסדרה.
          </p>
          <p className="max-w-measure">
            ההוראה צריכה <Ruled id="MF-73">להגיע עד</Ruled> <Term id="השעה היעודה">השעה היעודה</Term> של המועד הקבוע. גם <Term prefix="ה" id="פדיון">פדיון</Term> נעשה רק <Ruled id="MF-35">במועד הקבוע</Ruled>, ומנהל הקרן מפרסם מחיר רק למועד הזה.
          </p>
          <Sentence measure>
            מתי הכסף מפדיון מגיע לחשבון תלוי בקרן. בקרן שמדיניות ההשקעות שלה מגבילה <Term id="נייר ערך">ניירות ערך</Term> זרים ל־{foreign ? <Num value={foreign} /> : null} מהנכסים, הוא מגיע באותו יום, אם ההוראה ניתנה לפני השעה היעודה. בקרן שיכולה להחזיק יותר, הוא מגיע ביום <Ruled id="MF-74">המסחר הבא</Ruled>.
          </Sentence>
          <GuideFold label="כמה ארוכה יכולה להיות תקופה, ומה החוק קורא לבנק">
            <Sentence measure>
              המרווח בין מועדים קבועים הוא <Ruled id="MF-08">עד</Ruled> {maxInterval ? <Num value={maxInterval} /> : null} חודשים, אלא אם <Term id="רשות ניירות ערך">רשות ניירות ערך</Term> התירה יותר. רק בקרנות שבהן המרווח בין מועדים קבועים ארוך {noticeAfter ? <>מ<Num value={noticeAfter} display={fmt.years(Number(noticeAfter.value))} /></> : "מהתקופה שבתקנות"} הפדיון יכול לדרוש הודעה מוקדמת. כשהמרווח בין מועדים {noticeAfter ? <><Num value={noticeAfter} display={fmt.years(Number(noticeAfter.value))} /> או יותר</> : "ארוך"}, מנהל הקרן שולח לפני המועד <Ruled id="MF-38">תזכורת</Ruled>.
            </Sentence>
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
          דמי הניהול ושכר הנאמן <Ruled id="MF-37">כבר מופחתים</Ruled> מהתשואה הצפויה שמוצגת. רשות ניירות ערך מפרסמת <Ruled id="MF-18">ממוצע שנתי</Ruled> לקטגוריה.
        </p>
        <Sentence measure>
          בבנק, מנהל הקרן <Ruled id="MF-24">משלם לבנק</Ruled> <Term id="עמלת הפצה">עמלת הפצה</Term> של עד {distCap ? <Num value={distCap} /> : null} בשנה. לפי קריאה של האתר, בלי הסכם הפצה הבנק יכול לגבות מכם <Ruled id="MF-71">עד גובה</Ruled> עמלת ההפצה.
        </Sentence>
        <p className="max-w-measure">תוספת בקנייה או <Term id="ניכוי בפדיון">ניכוי בפדיון</Term> אפשריים <Ruled id={["MF-21", "MF-22"]}>רק אם</Ruled> הסכם הקרן קובע אותם.</p>
      </>
    );
  },
  who: () => (
    <>
      <p className="max-w-measure">
        מנהלי <Term id="קרן נאמנות">קרנות נאמנות</Term> <Ruled id="MF-01">שקיבלו אישור</Ruled> מרשות ניירות ערך. היא מפקחת עליהם, על הנאמנים ועל הקרנות <Ruled id="REG-07">לפי חוק השקעות משותפות בנאמנות</Ruled>. <Ruled id={["MF-04", "MF-35"]}>כל הסדרות</Ruled> של קרן מתחדשת מוצעות לפי <Term id="תשקיף">תשקיף</Term> אחד שהיא התירה.
      </p>
      <p className="max-w-measure">
        האתר לא מצא במקור רשמי אילו מנהלים מציעים קרנות מתחדשות. שאלה פתוחה <IdRef id="MF OQ11" end="." />
      </p>
    </>
  ),
  termIds: [
    "קרן כספית",
    "קרנות כספיות יומיות",
    "מנהל קרן",
    "תשואה צפויה",
    "דמי ניהול",
    "נאמן",
    "פדיון",
    "חידוש אוטומטי",
    "הפסד הון",
    "רשות המסים",
    "יחידה",
    "חשבון ניירות ערך",
    "חבר בורסה",
    "מפיץ",
    "השעה היעודה",
    "מוצרי שוק הכסף",
    "עמלת הפצה",
    "דמי ניהול פיקדון ניירות ערך",
    "תשקיף",
    "קרן נאמנות פטורה",
    "קרן נאמנות חייבת",
    "רווח הון ריאלי", "מס רווחי הון",
    "ניכוי מס במקור",
    "קיזוז הפסדים",
    "פיקדון",
    "שבירת פיקדון",
    "ריבית בנק ישראל",
    'קרן כספית מט"ח',
    "בעלי היחידות",
    "מעמד מס",
    "נומינלי",
    "דיבידנד",
    "רווח הון",
    "מס נוסף",
    "מדד המחירים לצרכן",
    "קרן נאמנות",
    'מק"מ',
    "לא צמוד",
    "ריבית",
    "ניכוי בפדיון",
    "נייר ערך",
    "בורסה",
    "מרווח",
    "רשות ניירות ערך",
    "מדד",
    "מכירה",
    "מטבע חוץ",
  ],
  afterTax: ({ figure }) => {
    const rate = figure("TXS-12", "rate");
    const total = figure("TXS-24", "money_market_funds_count");
    const taxable = figure("TXS-24", "money_market_funds_taxable");
    return (
      <>
        <Sentence measure>
          <Ruled id="TXS-24">רוב</Ruled> הקרנות הכספיות הן <Term id="קרן נאמנות פטורה">קרנות נאמנות פטורות</Term>: הקרן עצמה <Ruled id="TXS-08">לא משלמת</Ruled> מס. אתם משלמים מס רווחי הון <Ruled id="TXS-12">רק בפדיון</Ruled>, של עד {rate ? <Num value={rate} /> : null} <Term prefix="מ" id="רווח הון ריאלי">הרווח הריאלי</Term>, כלומר מהרווח <Ruled id="TXS-09">שמעבר</Ruled> לעליית <Term id="מדד המחירים לצרכן">מדד המחירים לצרכן</Term>. התשואה הצפויה שמוצגת היא <Ruled id="MF-37">לפני המס</Ruled> הזה. <Term id="חידוש אוטומטי">חידוש אוטומטי</Term> במועד הקבוע, בלי הוראת פדיון, הוא <Ruled id="TXS-43">לא פדיון</Ruled> ולא מכירה, ואין בו מס רווחי הון: הוא משולם כשפודים בפועל. <Term id="רשות המסים">רשות המסים</Term> לא כתבה על החידוש במפורש.
        </Sentence>
        <p className="max-w-measure">
          הבנק או בית ההשקעות מנכים את המס <Term id="ניכוי מס במקור">במקור</Term>. אם הוא נוכה במלואו, <Ruled id="TXS-05">אין צורך</Ruled> בדיווח נפרד על <Term prefix="ה" id="מכירה">מכירה</Term>. <Term id="מס נוסף">מס נוסף</Term> על <Ruled id="TXG-09">הכנסות גבוהות</Ruled>, אם הוא חל, מוסדר בדוח השנתי.
        </p>
        <p className="max-w-measure">
          הפסד בפדיון אפשר <Term id="קיזוז הפסדים">לקזז</Term> <Term prefix="מ" id="רווח הון">רווחי הון</Term> ומריבית <Term prefix="ו" id="דיבידנד">דיבידנד</Term> על ניירות ערך <Ruled id="TXS-17">באותה שנה</Ruled>. <Ruled id="TXS-18">בשנים הבאות</Ruled> אפשר לקזז אותו מרווחי הון בלבד, אם הוגש דוח לשנת ההפסד.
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
          התשואה הצפויה <Ruled id="MF-37">לא מובטחת</Ruled>: מנהל הקרן <Ruled id="MF-36">מעדכן אותה</Ruled> עד המועד הקבוע, ואחריו מדווח כמה התקבל בפועל. הקרן יכולה להחזיק את <Ruled id={["MF-79", "MF-31"]}>כל נכסיה</Ruled> בפיקדונות בבנקים שנפרעים לפני המועד. אז הסיכון הוא של הבנקים שבהם הכסף מופקד.
        </p>
        <p className="max-w-measure">
          בין מועדים <Ruled id="MF-35">אין נזילות</Ruled> כלל. במקרים חריגים אפשר <Ruled id="MF-13">להפסיק פדיונות</Ruled> לכמה ימי מסחר, ובאישור שר האוצר גם יותר. <Term id={'קרן כספית מט"ח'}>קרן כספית מט״ח</Term> <Ruled id={["MF-41", "MF-32"]}>חשופה גם</Ruled> <Term prefix="ל" id="שער חליפין">שער המטבע</Term>.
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
          כסף שלא תצטרכו עד תאריך ידוע. בוחרים תקופה ורואים מראש את התשואה הצפויה. לפי רשות ניירות ערך, שינוי ב<Term id="ריבית בנק ישראל">ריבית בנק ישראל</Term> בתוך התקופה <Ruled id="MF-35">לא משפיע</Ruled> על <Term prefix="ה" id="תשואה">תשואה</Term> של הקרן. אבל היא <Ruled id="MF-37">לא מובטחת</Ruled>, ומתקופה לתקופה היא יכולה להשתנות.
        </p>
        <p className="max-w-measure">
          לכסף שצריך להישאר זמין מתאימה קרן כספית יומית, שנפדית בכל <Ruled id="MF-34">יום מסחר</Ruled> ושהתשואה שלה זזה עם <Term prefix="ה" id="ריבית">ריבית</Term>.
        </p>
        <p className="max-w-measure">
          מול <Term id="פיקדון">פיקדון</Term> לאותה תקופה, שניהם נעולים. אבל בפיקדון <Ruled id="BANK-25">ההסכם קובע</Ruled> את הריבית או את <Term prefix="ה" id="מרווח">מרווח</Term>. ההסכם קובע גם אם הבנק רשאי לשנות אותם, ובאילו תנאים. הבנק <Ruled id="BANK-06">יכול להסכים</Ruled> <Term prefix="ל" id="שבירת פיקדון">שבירה</Term> במחיר. בקרן אין פדיון לפני המועד, והתשואה היא הערכה.
        </p>
        <Sentence measure>
          במס, על ריבית מפיקדון שקלי <Term id="לא צמוד">לא צמוד</Term> משלמים מס הכנסה של {depositRate ? <Num value={depositRate} /> : null} מכל הריבית. בקרן כספית פטורה משלמים <Term id="מס רווחי הון">מס רווחי הון</Term> של עד {fundRate ? <Num value={fundRate} /> : null} רק מהרווח שמעבר <Term prefix="ל" id="אינפלציה">אינפלציה</Term>. באותה תשואה לפני מס, כשהאינפלציה גבוהה, בקרן משלמים פחות מס. כשהיא נמוכה, משלמים פחות מס בפיקדון. מי מנצח תלוי באינפלציה, בריבית ובתקופה. הפסד בקרן אפשר <Ruled id="TXS-17">לקזז</Ruled>. בפיקדון, שבירה יכולה לפגוע <Ruled id="TXI-07">גם בקרן</Ruled>. החלק מהסכום שהופקד שאבד בשבירה <Ruled id="TXI-26">לא מקטין</Ruled> את מס ההכנסה שהבנק מנכה. האתר לא מצא בכללים שקרא אם החלק הזה הוא <Term id="הפסד הון">הפסד הון</Term> <IdRef id="TXI OQ14" end="." /> הפסד מניירות ערך <Ruled id="TXI-17">לא מתקזז</Ruled> מריבית על פיקדון. <ProofsChip ids={["M-10"]} />
        </Sentence>
        <p className="max-w-measure">
          בנק שאפשר לקנות דרכו קרנות כספיות או <Term id={'מק"מ'}>מק״מ</Term> <Ruled id="BANK-15">חייב להציג</Ruled> אותם ליד הפיקדונות, מסוננים לפי תקופה. התשואה הצפויה שמוצגת שם היא אחרי דמי הניהול ולפני מס רווחי הון ועמלות בנק.
        </p>
        <p className="max-w-measure">
          בעמוד הזה אין חישוב לאורך זמן, כי בהפקדה חודשית לא נקבע איזו סדרה קונה כל הפקדה.
        </p>
      </>
    );
  },
};
