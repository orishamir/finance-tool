// A row's difference said in words and drawn as a bar: "the same amount" only where the figure, rounded by fmt to whole shekels, is 0 ₪.
// fmt rounds a half away from zero on both sides, so −0.5 ₪ is "−1 ₪", money less, as +0.5 ₪ is money more (and as fund-row says it).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fmt } from "../../lib/format";
import { DiffBar, DiffFigure } from "./diff-row";

const words = { more: "עוד", fewer: "פחות", same: "אותו סכום" };
const said = (d: number) => renderToStaticMarkup(createElement(DiffFigure, { d, words, figure: fmt.nisWhole(Math.abs(d)) }));
/** Whether the row draws a bar, beside the middle line. */
const drawsBar = (d: number) => (renderToStaticMarkup(createElement(DiffBar, { d, unit: 100 })).match(/<i /g) ?? []).length > 1;

describe("a difference of half a shekel", () => {
  it("−0.5 ₪ is money less and +0.5 ₪ money more, each with a bar; under half a shekel either way is the same amount, with none", () => {
    expect(said(-0.5)).toContain(words.fewer);
    expect(said(0.5)).toContain(words.more);
    expect(drawsBar(-0.5)).toBe(true);
    expect(drawsBar(0.5)).toBe(true);
    for (const d of [-0.49, 0, 0.49]) {
      expect(said(d), String(d)).toContain(words.same);
      expect(drawsBar(d), String(d)).toBe(false);
    }
  });
});
