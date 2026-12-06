import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { bandLayer, bandWeight, ease, edgeStretches, equalLines, laterShare, RegionMap, seenAreas, stripedPairs, type RegionGrid } from "./region-map";

/** A grid whose two areas' lead is a plane, d = (i + 0.5 j − 6.3) / `per` in grid units: area 0 leads where d > 0, area 1 where d < 0,
 *  each ahead by |d|, so the two are equal on the line i + 0.5 j = 6.3; with `per` at 10 the two are within θ everywhere. */
function planeGrid(per = 10): RegionGrid {
  const cols = 11;
  const rows = 11;
  const first: number[] = [];
  const second: number[] = [];
  const ahead: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const d = (i + 0.5 * j - 6.3) / per;
      first.push(d > 0 ? 0 : 1);
      second.push(d > 0 ? 1 : 0);
      ahead.push(Math.abs(d));
    }
  return { cols, rows, first, second, ahead };
}

describe("the line where two areas are equal", () => {
  it("runs through the points where the leads either side cancel, between the nodes, not along the cells", () => {
    // clear on each side within 4 columns of the line
    const segs = equalLines(planeGrid(4));
    expect(segs.length).toBeGreaterThan(5);
    for (const [x0, y0, x1, y1] of segs) {
      expect(x0 + 0.5 * y0).toBeCloseTo(6.3, 9);
      expect(x1 + 0.5 * y1).toBeCloseTo(6.3, 9);
    }
    // slanted, as the line is: no piece runs along a row or a column
    expect(segs.every(([x0, y0, x1, y1]) => x0 !== x1 && y0 !== y1)).toBe(true);
  });

  it("draws no line between two areas about the same across the whole grid", () => {
    expect(equalLines(planeGrid(10))).toEqual([]);
  });

  it("leaves out an island of a few nodes where the leader flips on rounding, so the line runs as it would without it", () => {
    const g = planeGrid(4);
    // area 1 leads a single node deep in area 0's side, and area 0 a pair of nodes in area 1's
    const flipped = { ...g, first: g.first.map((f, k) => (k === 9 * 11 + 9 || k === 1 || k === 2 ? 1 - f : f)) };
    expect(equalLines(flipped)).toEqual(equalLines(g));
  });

  it("draws nothing where one area leads everywhere", () => {
    const g = planeGrid();
    expect(equalLines({ ...g, first: g.first.map(() => 0) })).toEqual([]);
  });
});

describe("the band's mix (F-131, ט5)", () => {
  const look = { period: 5, texture: 0.45 };

  it("gives Q, the later area, half of (1 − s) where P leads and the rest where Q leads: half on the equal line, nothing swapping there", () => {
    expect([laterShare(0, 1, 1), laterShare(1, 0, 1)]).toEqual([0, 1]);
    expect([laterShare(0, 1, 0), laterShare(1, 0, 0)]).toEqual([0.5, 0.5]);
    expect(laterShare(0, 1, 0.2)).toBeCloseTo(0.4, 12);
    expect(laterShare(1, 0, 0.2)).toBeCloseTo(0.6, 12);
  });

  it("eases the smooth part narrowly: 0.5 + sign(q − 0.5) |2 (q − 0.5)|^0.35 / 2", () => {
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
    // 0.5 + 0.5^0.35 / 2 = 0.892; 0.5 − 0.2^0.35 / 2 = 0.215
    expect(ease(0.75)).toBeCloseTo(0.892, 3);
    expect(ease(0.4)).toBeCloseTo(0.215, 3);
  });

  it("weighs Q at 0.55 of the eased share and 0.45 where the 45° pattern, fract((x + y) / 5), is under the share", () => {
    expect([bandWeight(0, 1, 1, look), bandWeight(1, 1, 1, look)]).toEqual([0, 1]);
    // q = 0.5: the pattern at (1, 1) is 0.4, under it; at (2, 1) 0.6, over it
    expect(bandWeight(0.5, 1, 1, look)).toBeCloseTo(0.725, 12);
    expect(bandWeight(0.5, 2, 1, look)).toBeCloseTo(0.275, 12);
    // the pattern repeats along x + y every 5 px
    expect(bandWeight(0.3, 7, 4, look)).toBe(bandWeight(0.3, 2, 4, look));
    // counted by cover, a stripe thinner than a pixel fades with its share: a twentieth of the period under a pixel 1 px each way
    expect(bandWeight(0.05, 0, 0.125, look, 1)).toBeCloseTo(0.55 * ease(0.05) + (0.45 * 0.25) / 2, 12);
    expect(bandWeight(0.01, 0, 0.025, look, 1)).toBeLessThan(bandWeight(0.05, 0, 0.125, look, 1));
  });
});

describe("the band's layer over a grid", () => {
  // 21 columns, two rows: area 0 leads left of column 10 and area 1 from it, by |i − 10| / 6, clearly from 6 columns away
  const cols = 21;
  const lead = (i: number) => Math.min(1, Math.abs(i - 10) / 6);
  const grid: RegionGrid = {
    cols,
    rows: 2,
    first: [...Array(cols * 2).keys()].map((k) => ((k % cols) < 10 ? 0 : 1)),
    second: [...Array(cols * 2).keys()].map((k) => (lead(k % cols) < 1 ? ((k % cols) < 10 ? 1 : 0) : -1)),
    ahead: [...Array(cols * 2).keys()].map((k) => lead(k % cols)),
  };
  const [w, h] = [201, 21];
  // P black and Q white, so a pixel's red is Q's weight
  const px = bandLayer(grid, w, h, { period: 5, texture: 0.45, scale: 1 }, (k) => (k === 0 ? [0, 0, 0] : [255, 255, 255]));
  const at = (x: number, y: number) => ({ q: (px[(y * w + x) * 4] ?? 0) / 255, alpha: px[(y * w + x) * 4 + 3] ?? 0 });
  const gx = (x: number) => (20 * x) / (w - 1);

  it("is clear where one area leads clearly, so the grid's solid colour shows", () => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (gx(x) <= 4 || gx(x) >= 16) expect(at(x, y).alpha, `${x}, ${y}`).toBe(0);
  });

  it("runs on across the equal line: a pixel and the next one of the same pattern, 5 px on, either side of it differ only by the smooth part", () => {
    // the line is at column 10, pixel 100; pixels 98 and 103 lie on the pattern's same phase (x + y moves by 5). Only the smooth part
    // changes between them, steeply near the line; stripes that swapped there would differ by the texture's whole 0.45 as well
    for (let y = 0; y < h; y++) expect(Math.abs(at(98, y).q - at(103, y).q), `${y}`).toBeLessThan(0.25);
  });

  it("is half and half on the equal line, between its pattern's two weights there", () => {
    const qs = [...Array(h).keys()].map((y) => at(100, y).q);
    // each pixel between 0.275 and 0.725, the pattern's two weights (a pixel on a stripe's edge between them)
    for (const q of qs) expect(q > 0.27 && q < 0.73, `${q}`).toBe(true);
    const mean = qs.reduce((n, q) => n + q, 0) / qs.length;
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.1);
  });

  it("moves towards each one's own colour as its lead grows", () => {
    const meanAt = (x: number) => [...Array(h).keys()].reduce((n, y) => n + at(x, y).q, 0) / h;
    expect(meanAt(60)).toBeLessThan(meanAt(90));
    expect(meanAt(140)).toBeGreaterThan(meanAt(110));
    expect(meanAt(45)).toBeLessThan(0.15);
    expect(meanAt(155)).toBeGreaterThan(0.85);
  });
});

describe("the legend's items for the band", () => {
  const SAME = "about the same";
  const HELP = "what the band means";
  const legendOf = (field: RegionGrid, edge: RegionGrid = { cols: 2, rows: 1, first: [0, 0], second: [-1, -1], ahead: [1, 1] }, guides: readonly { readonly axis: "x" | "y"; readonly at: number; readonly label?: { readonly text: string } }[] = []) =>
    renderToString(
      createElement(RegionMap, {
        home: { x: [0, 100], y: [0, 100] },
        areas: [{ id: "p", name: "P", tone: "region-1" }, { id: "q", name: "Q", tone: "region-2" }, { id: "r", name: "Rr", tone: "region-3" }],
        field: { ...field, window: { x: [0, 100], y: [0, 100] }, from: 1 },
        edge,
        edgeLabel: (id: string | null) => ({ text: id === null ? "the edge about the same" : `the edge: ${id}` }),
        bandLabel: { text: SAME, pair: (a: string, b: string) => `${a} & ${b}: ${SAME}`, help: createElement("i", null, HELP) },
        mark: { at: [10, 10], label: { text: "mark" } },
        guides,
        xTitle: "x",
        yTitle: "y",
        xTick: String,
        yTick: String,
        reading: () => ({ head: "", rows: [] }),
      }),
    );

  it("the bottom edge's words name its longest clear stretch, or say the areas are about the same where none is clear over enough", () => {
    const g = planeGrid();
    expect(legendOf(g)).toContain("the edge: p");
    const sliver: RegionGrid = { cols: 97, rows: 1, first: Array.from({ length: 97 }, () => 0), second: Array.from({ length: 97 }, (_, i) => (i < 2 ? -1 : 1)), ahead: Array.from({ length: 97 }, (_, i) => (i < 2 ? 1 : 0.5)) };
    const out = legendOf(g, sliver);
    expect(out).toContain("the edge about the same");
    expect(out).not.toContain("the edge: p");
  });

  it("draws no guide shorter than the mark's dot, nor its words: the figure stays in the headline", () => {
    // the mark at 10 on axes of 100: a guide to 11 is a few px long, one to 60 is drawn
    const out = legendOf(planeGrid(), undefined, [{ axis: "y", at: 11, label: { text: "short guide" } }, { axis: "x", at: 60, label: { text: "long guide" } }]);
    expect(out).not.toContain("short guide");
    expect(out).toContain("long guide");
    expect(out.match(/data-mark="guide"/g)).toHaveLength(1);
  });

  it("writes no words for a guide where no place near its dot is clear, its line and dot drawn all the same", () => {
    // words wider than the plot fit nowhere inside it
    const long = "the words of a guide far wider than the plot ".repeat(12);
    const out = legendOf(planeGrid(), undefined, [{ axis: "x", at: 60, label: { text: long } }]);
    expect(out).not.toContain(long.slice(0, 40));
    expect(out.match(/data-mark="guide"/g)).toHaveLength(1);
  });

  it("names each pair whose band shows, the earlier area first, with the pair in its title", () => {
    const g = planeGrid();
    // every node of this plane is within θ
    expect(stripedPairs(g)).toEqual([[0, 1]]);
    expect(legendOf(g)).toContain(SAME);
    expect(legendOf(g)).toContain(`P &amp; Q: ${SAME}`);
  });

  it("leaves out a pair whose band covers under a hundredth of the plot", () => {
    const g = planeGrid();
    // the lead under 1 only at one node of the 121
    const one: RegionGrid = { ...g, ahead: g.ahead.map((_a, k) => (k === 60 ? 0.5 : 1)) };
    expect(stripedPairs(one)).toEqual([]);
    const two: RegionGrid = { ...g, ahead: g.ahead.map((_a, k) => (k === 60 || k === 61 ? 0.5 : 1)) };
    expect(stripedPairs(two).length).toBe(1);
  });

  it("is absent where no two areas are within θ anywhere, and so is its \"?\"", () => {
    const g = planeGrid();
    const clear: RegionGrid = { ...g, second: g.second.map(() => -1), ahead: g.ahead.map(() => 1) };
    expect(stripedPairs(clear)).toEqual([]);
    expect(legendOf(clear)).not.toContain(SAME);
    expect(legendOf(clear)).not.toContain(HELP);
    expect(legendOf(g)).toContain(HELP);
  });

  it("names only the areas the map shows: none that leads under a hundredth of the plot and of the edge, or is only a close second", () => {
    const g = planeGrid(4);
    const clear: RegionGrid = { ...g, ahead: g.ahead.map(() => 1) };
    // R leads one node of the 121, and is a close second at one other: neither shows
    const sliver: RegionGrid = { ...clear, first: clear.first.map((f, k) => (k === 0 ? 2 : f)), second: clear.second.map((s, k) => (k === 60 ? 2 : s)), ahead: clear.ahead.map((a, k) => (k === 60 ? 0.5 : a)) };
    expect([...seenAreas(sliver, null, stripedPairs(sliver))].sort((a, b) => a - b)).toEqual([0, 1]);
    expect(legendOf(sliver)).not.toContain(">Rr<");
    expect(legendOf(sliver)).toContain(">P<");
    // R leading two nodes of the 121 shows, as does R leading a hundredth of the edge
    const patch: RegionGrid = { ...clear, first: clear.first.map((f, k) => (k === 0 || k === 1 ? 2 : f)) };
    expect(seenAreas(patch, null, []).has(2)).toBe(true);
    const edge: RegionGrid = { cols: 100, rows: 1, first: Array.from({ length: 100 }, (_, i) => (i === 0 ? 2 : 0)), second: Array.from({ length: 100 }, () => -1), ahead: Array.from({ length: 100 }, () => 1) };
    expect(seenAreas(clear, edge, []).has(2)).toBe(true);
  });
});

describe("the bottom edge's named stretches", () => {
  /** An edge of 97 nodes: area 0 clear on `clear` of them from the start, the rest the band between 0 and 1 at `rest`. */
  const edgeOf = (clear: number, rest: number): RegionGrid => ({
    cols: 97,
    rows: 1,
    first: Array.from({ length: 97 }, () => 0),
    second: Array.from({ length: 97 }, (_, i) => (i < clear ? -1 : 1)),
    ahead: Array.from({ length: 97 }, (_, i) => (i < clear ? 1 : rest)),
  });

  it("names no account clear on only a small share of the edge: 2 of 97 nodes", () => {
    expect(edgeStretches(edgeOf(2, 0.5))).toEqual([]);
  });

  it("names an account clear on a tenth of the edge or more, and only where it is θ ahead, not 0.95 of it", () => {
    expect(edgeStretches(edgeOf(40, 0.5))).toEqual([{ area: 0, from: 0, to: 39 }]);
    expect(edgeStretches(edgeOf(2, 0.95))).toEqual([]);
  });
});
