// Where a list says what its rows carry (`listCatches`): each row keeps its own catches, with its own amount and wording, however many rows
// carry them; only a part every row with a figure carries alike leaves the rows, for one line under the head, or for nowhere where the view
// around already says it.
import { describe, expect, it } from "vitest";
import { catchesOf, listCatches, type Catch } from "../provenance";
import { bundle, plan, t } from "./render-fixtures";
import { allFunds, buildInvest, indexById, leftWithCost } from "../../lib/invest";
import { priced } from "../../lib/stretch";
import { flags as flagWords, provenance as provenanceCopy } from "../../copy";

const flag = (code: string): Catch => ({ kind: "flags", codes: [code] });
const g20 = (amount: number, unread: boolean): Catch => ({ kind: "flags", codes: ["G-20"], amounts: { "G-20": amount }, ...(unread ? { forms: { "G-20": "unread" as const } } : {}) });

describe("listCatches", () => {
  it("keeps on each row a catch more than half the rows carry, where some row carries none", () => {
    expect(listCatches([[flag("A")], [flag("A")], [flag("A")], []], [])).toEqual({ hidden: [], line: [] });
  });
  it("keeps on each row a flag every row carries at its own amount, or in its own wording", () => {
    expect(listCatches([[g20(890, true)], [g20(551, true)], [g20(922, true)]], [])).toEqual({ hidden: [], line: [] });
    expect(listCatches([[g20(551, true)], [g20(551, false)]], [])).toEqual({ hidden: [], line: [] });
  });
  it("lifts a part every row with a figure carries alike into the line, the part alone, and leaves the rest on the rows", () => {
    const rows = [[{ kind: "flags", codes: ["G-20", "B"], amounts: { "G-20": 551, B: 3 } } as Catch], [g20(551, false), flag("C")], [g20(551, false)], null];
    expect(listCatches(rows, [])).toEqual({ hidden: [g20(551, false)], line: [g20(551, false)] });
  });
  it("counts the chosen row, which the view around speaks for, among the rows: a part it carries in another wording stays on the rows", () => {
    expect(listCatches([[g20(890, true)], [g20(551, true)], [g20(551, true)]], [g20(890, true)])).toEqual({ hidden: [], line: [] });
  });
  it("says nowhere a part every row carries alike that the view around says, and hides it from the rows", () => {
    expect(listCatches([[flag("A")], [flag("A")], [flag("A")]], [flag("A")])).toEqual({ hidden: [flag("A")], line: [] });
  });
  it("lifts nothing from a list with one row that has a figure", () => {
    expect(listCatches([[flag("A")], null], [])).toEqual({ hidden: [], line: [] });
  });
});

describe("every catch an account row of the index page carries has its own words for a sheet", () => {
  it("each flag, reading and other catch on what every priced pair of every index leaves", () => {
    const place = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v: Parameters<typeof catchesOf>[0]) => v, dateOf: () => null };
    const missing = new Set<string>();
    for (const exposure of bundle.exposures) {
      const index = indexById(bundle, exposure.id);
      if (!index) continue;
      const view = buildInvest({ bundle, index, plan });
      for (const f of allFunds(view))
        for (const at of Object.values(f.byHouse)) {
          if (!priced(at)) continue;
          for (const c of catchesOf(leftWithCost(at), place)) {
            if (c.kind === "flags") for (const code of c.codes) if (!flagWords[code]) missing.add(`flag ${code}`);
            if (c.kind === "dated-flag" && !flagWords[c.code]) missing.add(`flag ${c.code}`);
            if (c.kind === "reading") for (const id of c.rules) if (!provenanceCopy.computed.readingEffect[id]) missing.add(`reading ${id}`);
          }
        }
    }
    expect([...missing].sort()).toEqual([]);
  });
});

describe("G-23 in its tax wording on a list (method G-23)", () => {
  const tax: Catch = { kind: "flags", codes: ["G-23"], forms: { "G-23": "tax" } };
  it("is said once under the list in its own wording where every row carries it alike, and leaves the rows", () => {
    // every option on the index page is taxed alike, so where the income leaves credit points unused every row carries it
    expect(listCatches([[tax], [tax], [tax]], [])).toEqual({ hidden: [tax], line: [tax] });
    const words = flagWords["G-23"];
    expect(words && words.kind !== "date" ? words.formLines?.tax : undefined).toBeTruthy();
  });
  it("is not the relief's G-23: a row with the relief's sets it apart, so each stays on its rows", () => {
    expect(listCatches([[tax], [tax], [flag("G-23")]], [])).toEqual({ hidden: [], line: [] });
  });
});
