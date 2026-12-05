// YearBars and PairBars while their bars glide to new years' values: only the bars move, and each bar's words write its sourced value at
// once, never a value on the way that never happened ("+18.6" on the way from 13.4 to 23.6). The glide is stood in for by rows 5 short of
// their values, as the bars are drawn partway; or, where the years change, by the old years and the new ones together, as the bars of a
// year that goes shrink away while the new year's grow. A year tapped then keeps its tip over its own bars.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fmt } from "../../lib/format";

let kit: { readonly YearBars: typeof import("./year-bars").YearBars; readonly PairBars: typeof import("./pair-bars").PairBars };
/** The rows on the way: each value 5 short of its goal, and a year that is leaving still among them (`leaving`). */
let leaving: { readonly year: number; readonly a: number; readonly b: number } | null = null;
/** The year a tap set apart (`useChartPick`). */
let tapped: number | null = null;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock("./chart-glide", async (importOriginal) => {
    const real = await importOriginal<typeof import("./chart-glide")>();
    const partway: typeof real.useGlidingRows = (rows, keys) => [...(leaving ? [leaving as unknown as (typeof rows)[number]] : []), ...rows].map((r) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, Number(r[k]) - 5])) }));
    return { ...real, useGlidingRows: partway };
  });
  vi.doMock("./chart-interact", async (importOriginal) => {
    const real = await importOriginal<typeof import("./chart-interact")>();
    // the tip drawn with the place it is given, which the browser sets after drawing
    const ChartTip: typeof real.ChartTip = ({ x, children }) => createElement("div", { "data-tip-x": x }, children);
    const useChartPick: typeof real.useChartPick = () => ({ ...real.useChartPick(), active: tapped as never });
    return { ...real, ChartTip, useChartPick };
  });
  kit = { YearBars: (await import("./year-bars")).YearBars, PairBars: (await import("./pair-bars")).PairBars };
});

afterAll(() => {
  vi.doUnmock("./chart-glide");
  vi.doUnmock("./chart-interact");
  vi.resetModules();
});

const format = (v: number) => fmt.signedNumber(v, { upTo: 1 }, { isolate: false });
/** The words of a chart's SVG and of its tip, tags left out. */
const words = (html: string) => html.replace(/<[^>]+>/g, " ");

describe("bars on the way to new values", () => {
  it("YearBars writes each year's value, not the bar's height on the way", () => {
    const html = words(renderToStaticMarkup(createElement(kit.YearBars, { label: "", tickStep: 10, format, items: [{ year: 2022, value: 13.4 }, { year: 2023, value: 23.6 }, { year: 2024, value: -12.5 }] })));
    for (const v of [13.4, 23.6, -12.5]) expect(html).toContain(format(v));
    for (const v of [8.4, 18.6, -17.5]) expect(html).not.toContain(format(v));
  });

  it("PairBars writes each bar's value, not its height on the way", () => {
    const html = words(renderToStaticMarkup(createElement(kit.PairBars, { label: "", format, fillA: "", fillB: "", nameA: "", nameB: "", items: [{ year: 2023, a: 30.1, b: 23.6 }, { year: 2024, a: 24.8, b: -21.9 }] })));
    for (const v of [30.1, 23.6, 24.8, -21.9]) expect(html).toContain(format(v));
    for (const v of [25.1, 18.6, 19.8, -26.9]) expect(html).not.toContain(format(v));
  });
});

describe("a year tapped while the years change", () => {
  it("PairBars keeps the tip over the tapped year's bars and writes that year's values", () => {
    leaving = { year: 2023, a: 30.1, b: 23.6 };
    tapped = 2025;
    try {
      const html = renderToStaticMarkup(createElement(kit.PairBars, { label: "", format, fillA: "", fillB: "", nameA: "", nameB: "", items: [{ year: 2024, a: 24.8, b: -21.9 }, { year: 2025, a: 2.4, b: 15.3 }] }));
      const yearX = /<text x="([\d.]+)"[^>]*>2025<\/text>/.exec(html)?.[1];
      const tipX = /data-tip-x="([\d.]+)"/.exec(html)?.[1];
      expect(tipX).toBeDefined();
      expect(tipX).toBe(yearX);
      const tip = words(html.slice(html.indexOf("data-tip-x")));
      expect(tip).toContain(format(2.4));
      expect(tip).toContain(format(15.3));
    } finally {
      leaving = null;
      tapped = null;
    }
  });
});
