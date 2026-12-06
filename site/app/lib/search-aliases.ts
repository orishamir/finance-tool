// The alias table of the search (8dd1f013:research/knowledge/2026-10-24-search.md §3.4, 52 rows): what a person types on the
// left, the names the site and the rule base use on the right. Equivalences of names only, not finance facts. Applied to
// the query by `aliasQueries` in lib/search.ts: a matching phrase is replaced by each canonical name, and the original
// query also stays. Rows with `confirm: true` are everyday Israeli wording the sources do not spell out; the Hebrew
// editor (W-He) confirms them. `source` says where the pair is grounded.
export interface AliasRow {
  /** What a person types (any one of these). */
  readonly from: readonly string[];
  /** The canonical names it stands for (each is tried). */
  readonly to: readonly string[];
  /** Everyday wording, not spelled in the sources: awaiting the Hebrew editor. */
  readonly confirm?: boolean;
  readonly source: string;
}

export const aliasRows: readonly AliasRow[] = [
  { from: ["פק״מ", 'פק"מ', "פקמ"], to: ["פיקדון קצר מועד", "פיקדון לזמן קצוב"], source: "glossary (bank deposits); wrapper bank-deposit names.app" },
  { from: ["פקדון", "פיקדונות"], to: ["פיקדון"], source: 'glossary "פיקדון => פקדון"; wrapper names' },
  { from: ["מק״ם", "מקמ", "מלווה קצר מועד"], to: ["מק״מ", "מילווה קצר מועד"], source: "glossary; wrapper makam" },
  { from: ["עו״ש", "עוש"], to: ["חשבון עובר ושב", "יתרת זכות בחשבון"], source: "glossary; wrapper current-account" },
  { from: ["אג״ח", "אגח"], to: ["איגרות חוב"], source: "glossary; copy.md 10.3" },
  { from: ["ני״ע", "ניע"], to: ["ניירות ערך"], source: "brokerage Terms; wrapper brokerage-account names.statement" },
  { from: ["תיק ניירות ערך", "חשבון מסחר", "פיקדון ניירות ערך"], to: ["חשבון ניירות ערך"], source: 'glossary row "חשבון ניירות ערך"' },
  { from: ["קופ״ג", "קופג"], to: ["קופת גמל"], source: 'glossary "קופת גמל לקצבה => קופ״ג לקצבה"' },
  { from: ["גמל להשקעה", "גמל השקעה", "חיסכון פלוס"], to: ["קופת גמל להשקעה"], source: "kupat-gemel-lehashkaa Terms; wrapper names" },
  { from: ["השתלמות", "קרנות השתלמות"], to: ["קרן השתלמות"], source: "keren-hishtalmut Terms; glossary" },
  { from: ["IRA", "ניהול אישי", "גמל בניהול אישי"], to: ["קופת גמל בניהול אישי"], source: 'glossary row "קופת גמל בניהול אישי"; wrappers ira-*' },
  { from: ["פנסיה", "קרן פנסיה", "פנסיה מקיפה"], to: ["קרן חדשה מקיפה"], source: 'glossary row "קרן חדשה מקיפה"; wrapper pension-comprehensive' },
  { from: ["קרן פנסיה כללית", "קרנות כלליות"], to: ["קרן חדשה כללית"], source: "glossary" },
  { from: ["חיסכון לילד", "חיסכון לכל ילד בבנק", "מיטב קידס"], to: ["חיסכון לכל ילד"], source: "glossary; wrappers child-savings-*" },
  { from: ["כספית", "קרן כספית שקלית", "כספית שקלית"], to: ["קרן כספית"], source: 'MF Terms ("כספית שקלית" category); wrapper names' },
  { from: ["קרן מועדים קבועים", "כספית מתחדשת"], to: ["קרן כספית מתחדשת"], source: "glossary; wrapper money-market-fund-renewable" },
  { from: ["ETF", "תעודת סל", "קרנות סל"], to: ["קרן סל"], source: 'glossary "קרן סל => ETF"; term "תעודת סל"' },
  { from: ["מחקה", "קרנות מחקות"], to: ["קרן מחקה"], source: 'glossary "קרן מחקה => מחקה"' },
  { from: ["קרן צוברת", "צבירה", "accumulating"], to: ["קרן שאינה מחלקת"], source: "glossary" },
  { from: ["מחלקת", "distributing"], to: ["קרן מחלקת"], source: "glossary" },
  { from: ["קרן זרה", "קרנות חוץ נסחרות", "קרנות מגוירות"], to: ["קרן חוץ"], source: 'glossary row "קרן חוץ"' },
  { from: ["סנופי", "אס אנד פי", "S&P", "SP500"], to: ["S&P 500"], confirm: true, source: "exposure index-sp500 names; the spoken forms are colloquial" },
  { from: ["תא 125", "ת״א-125", "TA-125"], to: ["מדד ת״א-125"], source: "exposure index-ta125 names" },
  { from: ["שחר", "גילון", "גליל", "ממש״ק", "ממצ״מ"], to: ["אג״ח ממשלתית"], source: "glossary rows; exposure names" },
  { from: ["מס רווחי הון", "רווחי הון", "ריווח הון", "מס רווח הון"], to: ["רווח הון"], source: 'glossary "רווח הון => ריווח הון · רווחי הון"; term "מס רווחי הון"' },
  { from: ["רווח ריאלי"], to: ["רווח הון ריאלי"], source: "glossary" },
  { from: ["מס יסף"], to: ["מס נוסף"], source: "glossary; TXG-09 title" },
  { from: ["ביטוח לאומי"], to: ["דמי ביטוח לאומי"], source: "glossary (tax-general)" },
  { from: ["מס בריאות"], to: ["דמי ביטוח בריאות"], source: "glossary" },
  { from: ["מדרגות מס הכנסה", "מדרגות"], to: ["מדרגות מס"], source: "glossary" },
  { from: ["נקודות זיכוי"], to: ["נקודת זיכוי"], source: "glossary" },
  { from: ["ניכוי במקור"], to: ["ניכוי מס במקור"], source: "glossary" },
  { from: ["טופס 0867", "אישור שנתי", "867"], to: ["טופס 867"], source: "glossary" },
  { from: ["דיווח מקוצר"], to: ["מסלול הדיווח המקוצר"], source: "glossary" },
  { from: ["דמי משמרת", "דמי משמורת", "דמי שמירה", "דמי ניהול פקדון ני״ע"], to: ["דמי ניהול פיקדון ניירות ערך"], source: "glossary rows (two)" },
  { from: ["עמלות מסחר", "עמלות קניה ומכירה", "עמלת קניה"], to: ["עמלת קנייה ומכירה"], source: "glossary" },
  { from: ["דמי ניהול מצבירה", "מהצבירה", "מהיתרה הצבורה"], to: ["דמי ניהול מחיסכון"], source: "glossary; copy.md 10.3" },
  { from: ["דמי ניהול מתוך התשלומים", "מההפקדה"], to: ["דמי ניהול מהפקדה"], source: "glossary; copy.md 10.3" },
  { from: ["תעריפון מלא", "מחירון"], to: ["תעריפון"], source: 'glossary "התעריפון המלא"; copy.md 10.3 (מחירון is the person\'s word, not the site\'s)' },
  { from: ["תקרה", "תקרת ההפקדה", "תקרת הפקדה שנתית", "תקרת הפקדה מוטבת"], to: ["תקרת הפקדה"], source: 'glossary row "תקרת הפקדה"' },
  { from: ["ניוד", "העברת כספים", "להעביר קופה"], to: ["העברת כספים בין קופות גמל"], source: "glossary; switching Terms" },
  {
    from: ["מעבר בין מסלולים", "שינוי מסלול", "החלפת מסלול", "להחליף מסלול", "לעבור מסלול", "שינוי מסלולי השקעה"],
    to: ["העברת כספים בין מסלולי השקעה", "מעבר מסלול"],
    confirm: true,
    source: 'glossary "העברת כספים בין מסלולי השקעה"; the verb forms are colloquial',
  },
  { from: ["הוראת קבע", "הו״ק", "הוק"], to: ["פיקדון בהוראת קבע", "תוכנית חיסכון"], source: "glossary; wrapper savings-plan names.app" },
  { from: ["תכנית חיסכון"], to: ["תוכנית חיסכון"], source: "glossary" },
  { from: ["פיקדון ללקוחות כל הבנקים", "פיקדון ללא חשבון עו״ש", "מערכת סגורה"], to: ["חשבון במערכת סגורה"], source: "glossary" },
  { from: ["פריים", "ריבית פריים"], to: ["ריבית הפריים"], source: "glossary" },
  { from: ["ריבית ב״י", "ריבית בנק ישראל"], to: ["ריבית בנק ישראל"], source: "glossary" },
  { from: ["מדד", "צמוד", "צמוד מדד", "הצמדה למדד"], to: ["צמוד למדד המחירים לצרכן", "מדד המחירים לצרכן"], source: "glossary rows" },
  { from: ["נזילות", "קרן נזילה", "נזיל"], to: ["קרן נזילה"], source: 'glossary; bank-product-names Terms ("נזיל")' },
  { from: ["תחנות יציאה", "נקודות יציאה"], to: ["תחנת יציאה"], source: "glossary" },
  { from: ["מח״מ"], to: ["משך חיים ממוצע"], source: "MF Terms" },
  // the plain English names of what the site covers, typed in Latin letters: translations only, each to the Hebrew name the site uses
  { from: ["pension", "pensions", "pension fund", "pension funds"], to: ["קרן חדשה מקיפה", "קרן פנסיה"], source: "translation; wrapper pension-comprehensive names" },
  { from: ["deposit", "deposits", "bank deposit", "bank deposits", "fixed deposit", "time deposit"], to: ["פיקדון"], source: "translation; wrapper bank-deposit names" },
  { from: ["money market fund", "money market funds", "money market"], to: ["קרן כספית"], source: "translation; security money-market-fund-daily names" },
  { from: ["mutual fund", "mutual funds"], to: ["קרן נאמנות"], source: "translation; the mutual-funds guide's names" },
  { from: ["etfs", "exchange traded fund", "exchange traded funds"], to: ["קרן סל"], source: 'translation; glossary "קרן סל => ETF"' },
  { from: ["provident fund", "provident funds"], to: ["קופת גמל"], source: "translation; glossary" },
  { from: ["investment provident fund"], to: ["קופת גמל להשקעה"], source: "translation; wrapper kupat-gemel-lehashkaa names" },
  { from: ["study fund", "study funds", "training fund", "keren hishtalmut"], to: ["קרן השתלמות"], source: "translation and transliteration; wrapper keren-hishtalmut names" },
  { from: ["savings plan", "savings plans"], to: ["תוכנית חיסכון"], source: "translation; wrapper savings-plan names" },
  { from: ["current account", "checking account"], to: ["חשבון עובר ושב"], source: "translation; wrapper current-account names" },
  { from: ["brokerage account", "securities account"], to: ["חשבון ניירות ערך"], source: "translation; wrapper brokerage-account names" },
  { from: ["government bond", "government bonds"], to: ["אג״ח ממשלתית"], source: "translation; security government-bond names" },
  { from: ["bond", "bonds"], to: ["איגרות חוב"], source: "translation; glossary" },
  { from: ["treasury bill", "treasury bills", "t-bill", "t-bills", "makam"], to: ["מק״מ"], source: "translation and transliteration; exposure makam names.en" },
  { from: ["capital gains tax"], to: ["מס רווחי הון"], source: 'translation; term "מס רווחי הון"' },
  { from: ["capital gains", "capital gain"], to: ["רווח הון"], source: "translation; glossary" },
  { from: ["management fee", "management fees"], to: ["דמי ניהול"], source: "translation; glossary" },
  { from: ["child savings"], to: ["חיסכון לכל ילד"], source: "translation; wrappers child-savings-*" },
  { from: ["tax", "taxes"], to: ["מס"], source: "translation" },
  { from: ["interest", "interest rate"], to: ["ריבית"], source: "translation" },
];

/**
 * The parts of a guide a question can ask about, by the words that name each. A question that names a product and one of these
 * leads with that part of the product's guide (`topicSection` in lib/guide-nav.ts says which section of which guide it is). Equivalences
 * of words only, not finance facts.
 */
export const sectionTopicWords: readonly { readonly topic: GuideTopic; readonly words: readonly string[] }[] = [
  { topic: "tax", words: ["מס", "ממס", "במס", "למס", "המס", "מסים", "מיסוי", "ממוסה", "ממוסים", "ממוסות", "פטור", "פטורה", "פטורים", "ניכוי במקור", "רווח הון", "רווחי הון"] },
  { topic: "cost", words: ["עמלה", "עמלות", "עמלת", "דמי ניהול", "דמי משמרת", "כמה עולה", "כמה עולים", "כמה זה עולה", "עלות", "עלויות", "תעריף", "תעריפון", "יקר", "יקרה", "זול", "זולה"] },
  { topic: "inout", words: ["למשוך", "משיכה", "משיכת", "מושכים", "מושך", "להוציא", "מוציאים", "לפדות", "פדיון", "נזילות", "נזיל", "נזילה", "להפקיד", "הפקדה", "הפקדות", "מפקידים", "להעביר", "העברה", "העברת", "ניוד", "לנייד", "מעבר", "לעבור"] },
  { topic: "who", words: ["מציע", "מציעה", "מציעים", "מציעות", "איפה", "לפתוח", "פותחים", "פתיחת", "מפקח", "מפקחת", "פיקוח", "להצטרף", "מצטרפים"] },
  { topic: "risk", words: ["סיכון", "סיכונים", "מסוכן", "מסוכנת", "בטוח", "בטוחה", "מובטח", "מובטחת", "מבוטח", "מבוטחת", "מוגן", "מוגנת", "ביטוח פיקדונות", "להפסיד", "קורס", "קריסה", "פושט רגל", "פשיטת רגל"] },
];

/** The parts of a guide the search can lead to: tax, cost, getting money in and out, who offers it, risks. */
export type GuideTopic = "tax" | "cost" | "inout" | "who" | "risk";

/**
 * Word families for claims typed in plain words: Hebrew verbs and their nouns share no stem the light stemmer
 * can see (לשנות, שינוי), and a person says "פושט רגל" where the law says "חדלות פירעון". Any member, a word or a phrase, finds every
 * other. Equivalences of words only, not finance facts. A failing claim in `search-claims.ts` is fixed here or in `claimHits`.
 */
export const wordFamilies: readonly string[][] = [
  ["קורס", "קורסת", "קריסה", "קרס", "קרסה", "פושט רגל", "פושטת רגל", "פשיטת רגל", "חדלות פירעון", "נסגר", "נסגרת", "נסגרה", "התמוטט", "מתמוטט", "אינו יכול לעמוד בהתחייבויותיו", "מנהל מורשה", "כונס נכסים", "מפרק"],
  ["מובטח", "מובטחת", "מבוטח", "מבוטחת", "ביטוח פיקדונות", "ערבות", "ערב", "מוגן", "מוגנת", "הגנה"],
  ["פיקדון", "פקדון", "פיקדונות", "פקדונות"],
  ["ברוקר", "ברוקרים", "חבר בורסה", "חבר הבורסה", "חברי הבורסה", "חברי בורסה", "חבר שאינו בנק", "בית השקעות", "בית ההשקעות", "בתי השקעות", "בתי ההשקעות"],
  ["בורסה", "הבורסה", "בבורסה"],
  ["פתוחה", "פתוח", "סוחרים", "מסחר", "נסחר", "נסחרת"],
  ["לשנות", "שינוי", "שינויים", "שינה", "שינתה", "משנה", "להעלות", "העלאה", "העלאת", "העלה", "העלתה", "מעלה", "מעלים"],
  ["להודיע", "הודעה", "הודעות", "הודעת", "הודיע", "הודיעו", "מודיע", "מודיעה", "לשלוח", "שלח", "שלחה", "נשלחת"],
  ["עמלה", "עמלות", "עמלת", "תעריף", "תעריפון", "עלות", "עולה", "עולים", "בחינם", "חינם", "ללא עלות", "בלי עלות", "ללא תשלום"],
  ["לגבות", "גובה", "גובים", "גובות", "גבייה", "לחייב", "מחייב"],
  ["למשוך", "משיכה", "משיכת", "מושך", "מושכים", "נזיל", "נזילה", "נזילות", "להוציא", "לפדות", "פדיון", "פדיונות", "מועד יציאה"],
  ["לעצור", "עוצר", "עצירה", "להפסיק", "הפסקה", "להשעות", "השעיה"],
  ["פטור", "פטורה", "פטורים", "פטורות", "בלי מס", "ללא מס", "אין מס"],
  ["מס", "ממס", "במס", "למס", "המס", "מסים", "מיסוי", "ממוסה", "ממוסים", "ממוסות"],
  ["לסרב", "מסרב", "מסרבת", "סירוב", "לדחות"],
  ["לעקל", "עיקול", "עיקולים", "מעקל"],
  ["להעביר", "העברה", "העברת", "מעבר", "לעבור", "עובר", "עברה", "ניוד", "לנייד", "להחליף", "החלפה", "החלפת", "מחליף"],
  ["מכירה", "למכור", "מוכר", "מוכרים", "נמכר", "מכירת", "החלפה", "החלפת", "מעבר"],
  ["שבירה", "לשבור", "שבירת", "שובר", "קנס", "קנסות"],
  ["ילד", "ילדים", "לילד", "ילדה", "קטין"],
  ["חיסכון לכל ילד", "חיסכון לילד"],
  ["להפקיד", "הפקדה", "הפקדת", "הפקדות", "מפקיד", "מפקידה", "מפקידים"],
  ["להכפיל", "הכפלה", "מכפיל", "מוכפלת", "כפול", "התוספת ההורית"],
  ["ביטוח לאומי", "הביטוח הלאומי", "דמי ביטוח"],
  ["המדינה", "הביטוח הלאומי"],
  ["רווח", "רווחים", "רווחי", "רווח הון", "רווחי הון", "רווח ריאלי", "להרוויח", "הרווחתי", "הרוויח", "מרוויח", "מרוויחים"],
  ["קיזוז", "לקזז", "מקזז", "מקזזים", "מתקזז", "מתקזזים", "מקוזז"],
  ["הפסד", "הפסדים", "הפסדי", "להפסיד", "הפסדתי", "הפסיד", "הפסידה", "מפסיד", "מפסידים"],
  ["לשנה הבאה", "לשנים הבאות", "השנים הבאות"],
  ["אמריקאי", "אמריקאית", "אמריקני", "אמריקנית", "אמריקניים", "אמריקאיים", "ארצות הברית", "ארהב", "ארה״ב"],
  ["זר", "זרה", "זרים", "חו״ל", "בחו״ל", "חול", "מחו״ל", "מחוצה לה", "מחוץ לישראל"],
  ["נגמר", "נגמרה", "נגמרת", "נגמרו", "סיום", "מסתיים", "מסתיימת", "תום", "לסיים"],
  ["הטבה", "הטבות", "ההטבה", "הנחה"],
  ["חלק", "חלקית", "חלקי"],
  ["ירושה", "עיזבון", "מוות", "נפטר"],
  ["מניה", "מניות"],
  ["דיבידנד", "דיבידנדים"],
  ["מינימום", "מזערי", "מזערית", "מינימלי", "סכום מינימלי"],
  ["תקרה", "תקרת", "תקרות", "מקסימום", "גבול"],
  ["הנחה", "הנחות", "הנחת"],
  ["דמי ניהול"],
  ["בכל עת", "בכל רגע", "בכל זמן"],
  ["עובר ושב", "בעובר ושב", "חשבון עובר ושב", "עו״ש", "עוש", "יתרת זכות"],
  ["חייב", "חייבים", "חייבת", "מחויב", "מחויבת", "חובה"],
  ["דמי משמרת", "דמי ניהול פיקדון ניירות ערך", "דמי ניהול פיקדון"],
  ["קרן השתלמות", "קרנות השתלמות", "השתלמות"],
  ["קופת גמל להשקעה", "קופות גמל להשקעה", "גמל להשקעה"],
  ["קופת גמל", "קופות גמל", "גמל", "הקופה", "קופה"],
  ["קרן כספית", "קרנות כספיות", "כספית"],
  ["קרן נאמנות", "קרנות נאמנות", "קרן פתוחה"],
  ["קרן סל", "קרנות סל", "תעודת סל", "ETF"],
  ["קרן", "קרנות"],
  ["ניירות ערך", "נייר ערך", "ני״ע"],
  ["ניהול אישי", "קופה בניהול אישי", "קופת גמל בניהול אישי"],
  ["קרן פנסיה", "קרנות פנסיה", "פנסיה", "חברת פנסיה"],
  ["עצמאי", "עצמאים", "עצמאית"],
  ["מעסיק", "מעביד", "מעסיקים"],
  ["דוח", "דו״ח", "דוחות", "דיווח", "לדווח", "מדווח"],
  ["מס הכנסה", "פקיד השומה", "רשות המסים"],
  ["פקיד", "סניף", "בסניף"],
  ["אינטרנט", "באינטרנט", "ערוץ ישיר", "אפליקציה", "אונליין"],
  ["גיל", "בגיל"],
  ["יום שישי", "ביום שישי", "יום ו׳", "ימי ב׳ עד ה׳"],
  ["קצבה", "קצבאות", "קצבה מוכרת"],
  ["בנק", "בנקים", "הבנק", "לבנק", "בבנק", "בנקאי"],
  ["מסלול", "מסלולים"],
  ["איחוד", "מאוחדים", "לאחד", "לא פעיל", "לא פעילים", "לא מפקיד"],
  ["שווי", "השווי הנקי", "שווי נקי", "שווי היחידה"],
  ["ותק", "הוותק", "מחדש", "ספירה חדשה", "מועד התשלום הראשון"],
  ["לרדת", "יורד", "יורדת", "יורדים", "ירידה", "ירד", "ירדה", "ירידת"],
  ["לקנות", "קונה", "קונים", "קנייה", "קניה", "לרכוש", "רכישה", "להשקיע", "השקעה", "משקיעים"],
  ["פיטורים", "פיטרו", "פיטר", "פוטר", "פוטרתי", "לפטר", "סיום עבודה", "סיום העסקה", "עזיבת עבודה", "לעזוב עבודה", "התפטרות", "התפטרתי"],
  ["עד הסוף", "עד הפדיון", "עד הפירעון", "פירעון", "לפירעון"],
];

/**
 * The topics read in the companies' documents (`topics` in data/sources/documents.json), and the words of a claim that point at each
 * : the claim names a topic when, in every row of `all`, one of the words appears. The word has to sit in the
 * claim as written, or with a one-letter prefix.
 */
export const documentTopicWords: readonly { readonly topic: string; readonly all: readonly string[][] }[] = [
  { topic: "שינוי תעריף והודעה עליו", all: [["לשנות", "שינוי", "משנה", "שינה", "להעלות", "העלאה", "העלה", "מעלה", "להודיע", "הודעה", "הודיע"], ["עמלה", "עמלות", "תעריף", "תעריפון", "מחיר", "תנאים", "דמי"]] },
  { topic: "תנאי משיכה", all: [["למשוך", "משיכה", "מושכים", "לפדות", "פדיון"]] },
  { topic: "דמי ניהול", all: [["דמי"], ["ניהול"]] },
  { topic: "הנחה בדמי ניהול", all: [["הנחה", "הנחות"], ["ניהול"]] },
  { topic: "המרת מטבע", all: [["המרה", "המרת", "להמיר", "ממיר", "מט״ח", 'מט"ח', "מטח", "מטבע"]] },
  { topic: "סגירת חשבון", all: [["לסגור", "סגירת", "סגירה", "סוגר", "סוגרים"], ["חשבון", "חשבונות", "תיק", "עו״ש", "עוש"]] },
  { topic: "דמי משמרת", all: [["משמרת", "משמורת"]] },
  { topic: "דמי ניהול פיקדון", all: [["דמי"], ["פיקדון", "פקדון"], ["ניהול", "ניירות"]] },
  { topic: "עמלת קנייה ומכירה", all: [["עמלה", "עמלת", "עמלות"], ["קנייה", "קניה", "מכירה", "מסחר", "לקנות", "למכור"]] },
  { topic: "דיבידנד וניכוי מס", all: [["דיבידנד", "דיבידנדים"]] },
  { topic: "העברת ניירות ערך לגוף אחר", all: [["להעביר", "העברת", "העברה", "מעבירים", "לנייד", "ניוד"], ["ניירות", "ני״ע", "ניע", "מניות", "תיק"]] },
  { topic: "העברת תיק", all: [["להעביר", "העברת", "העברה", "לנייד", "ניוד"], ["תיק"]] },
  { topic: "הוספה וניכוי בפדיון", all: [["הוספה", "ניכוי"], ["פדיון", "קרן", "קרנות", "יחידה", "יחידות"]] },
  { topic: "מס זר", all: [["מס"], ["זר", "חו״ל", 'חו"ל', "חול"]] },
  { topic: "חשבון קטין", all: [["קטין", "קטינים", "ילד", "ילדים"], ["חשבון"]] },
  { topic: "חשבון משותף", all: [["משותף", "שותף", "שותפים"], ["חשבון"]] },
  { topic: "פטירת בעל חשבון", all: [["פטירה", "פטירת", "נפטר", "מת", "מוות"]] },
  { topic: "פטירת שותף בחשבון", all: [["פטירה", "פטירת", "נפטר", "מת", "מוות"], ["שותף", "משותף"]] },
];
