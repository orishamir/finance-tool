// The dot strip's layout (`stripLayout`) at the widths the chart has: its box is 312 px on a 390 px phone and 242 px on a 320 px one (the
// track guide's card, measured in the built page).
// Lanes for dots that would touch, the higher name moving up a row where the two would meet, a scale mark left out only where its words
// would meet a neighbour's, the lines a rule's words take, and which dots the names go to when values tie.
import { describe, expect, it } from "vitest";
import { stripLayout, type StripDot, type StripRule } from "./dot-strip";

const TICKS = [0, 25, 50, 75, 100, 125];
const tick = (v: number) => `${v}%`;
const note = (text: string): StripRule => ({ kind: "note", text, words: text });
const dots = (values: readonly number[], names: readonly string[] = []): readonly StripDot[] => values.map((v, i) => ({ id: String(i), value: v, name: names[i] ?? `חברה ${i}`, shown: `${v}%` }));
const layout = (values: readonly number[], width: number, extra: { readonly names?: readonly string[]; readonly rule?: StripRule } = {}) =>
  stripLayout({ dots: dots(values, extra.names), max: 125, ticks: TICKS, tick, rule: extra.rule ?? note("כלל"), width });

describe("the dot strip's layout", () => {
  it("stacks a dot that would come within reach of the last one of a lane in the next lane, and keeps far dots on the first", () => {
    const L = layout([99.5, 100.1, 38.1], 312);
    const lane = (id: string) => L.dots.find((d) => d.dot.id === id)?.lane;
    expect(lane("2")).toBe(0);
    expect(lane("0")).toBe(0);
    expect(lane("1")).toBe(1);
    expect(L.lanes).toBe(2);
  });

  it("moves the higher name up a row where the two names would meet, and keeps both on one row where they are far apart", () => {
    const names = ["אלטשולר שחם", "מגדל"];
    expect(layout([96.2, 100.3], 312, { names }).ends.map((e) => e.row)).toEqual([0, 1]);
    expect(layout([38.1, 99.5], 312, { names }).ends.map((e) => e.row)).toEqual([0, 0]);
    expect(layout([96.2, 100.3], 312, { names }).rows).toBe(2);
  });

  it("names the first of the lowest and the first of the highest in the order given when values tie", () => {
    const L = layout([90, 20, 90, 20], 312);
    expect(L.ends.map((e) => [e.side, e.dot.id])).toEqual([
      ["low", "1"],
      ["high", "0"],
    ]);
  });

  it("keeps every name inside the box, measured at its weight", () => {
    for (const width of [242, 312]) {
      for (const e of layout([0.3, 100.8], width, { names: ["אלטשולר שחם", "אלטשולר שחם"] }).ends) {
        expect(e.left, `${width} ${e.side}`).toBeGreaterThanOrEqual(0);
        expect(e.left + e.width, `${width} ${e.side}`).toBeLessThanOrEqual(width);
      }
    }
  });

  it("keeps all six marks on a 390 px phone, and leaves out at 320 only 100%, whose words would meet those of 125%", () => {
    // drawn at 13 px at 320, "100%" ends at 212 px and "125%" starts at 205
    expect(layout([50], 312).ticks.map((t) => t.t)).toEqual(TICKS);
    expect(layout([50], 242).ticks.map((t) => t.t)).toEqual([0, 25, 50, 75, 125]);
  });

  it("gives a rule's words as many lines as they take broken between words, as Chrome breaks the credit name's words", () => {
    // Chrome, in the site's fonts at 13 px: 4 lines at 160 px, 3 at 180, 2 at 242 (the box at 320), 1 at 600
    const credit = note("הרשימה לא קובעת כמה במניות, רק 75% לפחות באיגרות חוב, בהלוואות ובפיקדונות");
    expect([160, 180, 242, 600].map((width) => layout([50], width, { rule: credit }).ruleLines)).toEqual([4, 3, 2, 1]);
    // the names' row starts under the words' last line
    const three = layout([50], 180, { rule: credit });
    const one = layout([50], 600, { rule: credit });
    expect(three.dotsTop - one.dotsTop).toBe(three.wordsHeight - one.wordsHeight);
    expect(three.wordsHeight).toBeGreaterThan(one.wordsHeight);
  });

  it("draws a band's dashed lines at its limits inside the scale, and none at the scale's ends", () => {
    const band = (from: number, to: number): StripRule => ({ kind: "band", from, to, text: "כלל", words: "כלל" });
    expect(layout([50], 312, { rule: band(75, 120) }).lines).toEqual([75, 120]);
    expect(layout([50], 312, { rule: band(0, 25) }).lines).toEqual([25]);
  });
});
