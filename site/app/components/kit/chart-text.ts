// How wide a chart's words and figures are, so a chart places them by their size instead of a guess (charts.md: "measure it; never cut a label off").
// The advances are the chart font's own (Inter with tabular figures, then Heebo for Hebrew), measured in the
// browser with getComputedTextLength at weights 400 and 600, the wider of the two kept. Computed, not read from the page, so the server's
// render and the first one in the browser agree and nothing jumps when the font arrives.

/** The site's smallest text, and so every chart's (text-xs). */
export const CHART_TEXT_PX = 13;

/** Advance widths in em. Every figure, plus and minus sign is one width (tabular figures). */
const EM: Readonly<Record<string, number>> = { ".": 0.269, ",": 0.269, "%": 1.004, "₪": 0.901, K: 0.703, M: 0.922, " ": 0.277 };
const FIGURE = 0.648;
const HEBREW = 0.556;
/** A character outside the table: wider than any letter measured, so a label never comes out longer than its room. */
const OTHER = 0.7;

const em = (ch: string): number => EM[ch] ?? (/[0-9+\-−]/.test(ch) ? FIGURE : /[֐-׿]/.test(ch) ? HEBREW : /[⁦-⁩‎‏]/.test(ch) ? 0 : OTHER);

/**
 * Each Hebrew letter's own advance in em, in Heebo at weight 400 and at 600, measured in the browser at 260 px (where no pixel rounds them),
 * with the gershayim and the maqaf. The flat `HEBREW` is narrower than most letters at either weight: a chart that must keep Hebrew
 * words inside its plot names their weight and measures them letter by letter.
 */
const HEBREW_AT = {
  regular: { א: 0.6423, ב: 0.5269, ג: 0.3885, ד: 0.5192, ה: 0.5885, ו: 0.2962, ז: 0.3538, ח: 0.6077, ט: 0.6154, י: 0.3, ך: 0.4962, כ: 0.5385, ל: 0.5154, ם: 0.6346, מ: 0.6346, ן: 0.2885, נ: 0.3615, ס: 0.6385, ע: 0.5769, ף: 0.5923, פ: 0.6269, ץ: 0.5346, צ: 0.5462, ק: 0.6231, ר: 0.4923, ש: 0.7923, ת: 0.6231, "״": 0.3269, "־": 0.2538 },
  semibold: { א: 0.6615, ב: 0.5385, ג: 0.4192, ד: 0.55, ה: 0.6077, ו: 0.3115, ז: 0.3731, ח: 0.6231, ט: 0.6308, י: 0.3269, ך: 0.5115, כ: 0.5462, ל: 0.5308, ם: 0.65, מ: 0.6538, ן: 0.3077, נ: 0.3846, ס: 0.6423, ע: 0.6077, ף: 0.6154, פ: 0.65, ץ: 0.5615, צ: 0.5731, ק: 0.6423, ר: 0.4962, ש: 0.8385, ת: 0.6385, "״": 0.4038, "־": 0.2731 },
} as const satisfies Readonly<Record<string, Readonly<Record<string, number>>>>;

/**
 * The width in px of `text` written at `px` px in the chart font. With `weight`, each Hebrew letter at its own advance at that weight
 * (`HEBREW_AT`); without it, every Hebrew letter at the flat `HEBREW`.
 */
export function chartTextWidth(text: string, px = CHART_TEXT_PX, weight?: keyof typeof HEBREW_AT): number {
  const letters: Readonly<Record<string, number>> | undefined = weight ? HEBREW_AT[weight] : undefined;
  let w = 0;
  for (const ch of text) w += letters?.[ch] ?? em(ch);
  return w * px;
}
