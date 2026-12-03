// Where a list says what its rows carry (`listCatches`) and where a catch of its head holds in an account list (`accountsWhere`): the half
// cap is each catch's own, the head never names the chosen row nor says one row's amount or wording for others, and a kind of house is
// named before the houses are.
import { describe, expect, it } from "vitest";
import { invest } from "../../copy";
import { catchesOf, listCatches, type Catch } from "../provenance";
import { accountsWhere } from "./lists";
import { bundle, plan, t } from "./render-fixtures";
import { allFunds, buildInvest, indexById, leftWithCost } from "../../lib/invest";
import { priced } from "../../lib/stretch";
import { flags as flagWords, provenance as provenanceCopy } from "../../copy";

const flag = (code: string): Catch => ({ kind: "flags", codes: [code] });
const words = invest.lists.accounts;

describe("listCatches", () => {
  it("keeps a catch on fewer than half the rows on each row, however many rows such catches mark together", () => {
    // A on 2 rows of 5, B on 2 others: 4 of 5 rows marked, each catch on fewer than half
    const rows = [
      { name: "a", catches: [flag("A")] },
      { name: "b", catches: [flag("A")] },
      { name: "c", catches: [flag("B")] },
      { name: "d", catches: [flag("B")] },
      { name: "e", catches: [] },
    ];
    expect(listCatches(rows, [])).toEqual({ hidden: [], lines: [] });
  });
  it("makes a catch on more than half the rows a line, which names neither the chosen row nor a row with no figure", () => {
    const rows = [
      { name: "chosen", catches: [flag("A")], mark: false },
      { name: "a", catches: [flag("A")] },
      { name: "b", catches: [flag("A")] },
      { name: "c", catches: [] },
      { name: "none", catches: null },
    ];
    const { hidden, lines } = listCatches(rows, []);
    expect(hidden).toEqual([flag("A")]);
    expect(lines).toEqual([{ catches: [flag("A")], holds: [{ name: "a" }, { name: "b" }], except: [{ name: "c" }], outside: null }]);
  });
  it("counts the half among the rows with a figure: a row that prices nothing neither carries a catch nor sets one apart", () => {
    // A on 2 rows of 3 with a figure, and 2 rows with none: a line, though 2 is not more than half of 5
    const rows = [{ name: "a", catches: [flag("A")] }, { name: "b", catches: [flag("A")] }, { name: "c", catches: [] }, { name: "x", catches: null }, { name: "y", catches: null }];
    expect(listCatches(rows, []).lines).toHaveLength(1);
  });
  it("marks the chosen row as outside a line whose catch it does not carry, and as nothing where it carries it", () => {
    const rows = (chosen: Catch[]) => [{ name: "chosen", group: "foreign_broker", catches: chosen, mark: false }, { name: "a", catches: [flag("A")] }, { name: "b", catches: [flag("A")] }];
    expect(listCatches(rows([]), []).lines[0]?.outside).toEqual({ name: "chosen", group: "foreign_broker" });
    expect(listCatches(rows([flag("A")]), [flag("B")]).lines[0]?.outside).toBeNull();
  });
  it("says nothing of a catch the view around says where every row with a figure carries it, and hides it from the rows", () => {
    const rows = [{ name: "a", catches: [flag("A")] }, { name: "b", catches: [flag("A")] }, { name: "c", catches: [flag("A")] }];
    expect(listCatches(rows, [flag("A")])).toEqual({ hidden: [flag("A")], lines: [] });
  });
  it("still says where it holds a catch the view around says of the chosen row alone, which other rows carry and some do not", () => {
    const rows = [{ name: "chosen", catches: [flag("A")], mark: false }, { name: "a", catches: [flag("A")] }, { name: "b", catches: [flag("A")] }, { name: "c", catches: [] }];
    expect(listCatches(rows, [flag("A")]).lines).toEqual([{ catches: [flag("A")], holds: [{ name: "a" }, { name: "b" }], except: [{ name: "c" }], outside: null }]);
  });
});

describe("listCatches says of the rows it names only what is true of each", () => {
  const g20 = (amount: number, unread: boolean): Catch => ({ kind: "flags", codes: ["G-20"], amounts: { "G-20": amount }, ...(unread ? { forms: { "G-20": "unread" as const } } : {}) });
  it("rows that carry a flag at different amounts: the head says it with no amount", () => {
    const rows = [{ name: "a", catches: [g20(890, true)] }, { name: "b", catches: [g20(551, true)] }, { name: "c", catches: [] }];
    expect(listCatches(rows, []).lines).toEqual([{ catches: [{ kind: "flags", codes: ["G-20"], forms: { "G-20": "unread" } }], holds: [{ name: "a" }, { name: "b" }], except: [{ name: "c" }], outside: null }]);
  });
  it("rows that carry it at one amount: the head keeps it", () => {
    const rows = [{ name: "a", catches: [g20(551, false)] }, { name: "b", catches: [g20(551, false)] }];
    expect(listCatches(rows, []).lines[0]?.catches).toEqual([g20(551, false)]);
  });
  it("rows that word it differently: one line per wording, each holding for the rows that word it so, with no amount where the rows' differ", () => {
    const rows = [{ name: "a", catches: [g20(890, true)] }, { name: "b", catches: [g20(551, false)] }, { name: "c", catches: [g20(922, false)] }];
    expect(listCatches(rows, []).lines).toEqual([
      { catches: [{ kind: "flags", codes: ["G-20"], forms: { "G-20": "unread" } }], holds: [{ name: "a" }], except: [{ name: "b" }, { name: "c" }], outside: null },
      { catches: [{ kind: "flags", codes: ["G-20"] }], holds: [{ name: "b" }, { name: "c" }], except: [{ name: "a" }], outside: null },
    ]);
  });
  it("the chosen row's amount and wording, which the view around says, neither split the rows it names nor take away their amount", () => {
    const rows = [{ name: "chosen", catches: [g20(890, true)], mark: false }, { name: "a", catches: [g20(551, false)] }, { name: "b", catches: [g20(551, false)] }];
    expect(listCatches(rows, []).lines).toEqual([{ catches: [g20(551, false)], holds: [{ name: "a" }, { name: "b" }], except: [], outside: null }]);
  });
});

describe("G-23 in its tax wording on a list (method G-23)", () => {
  const tax: Catch = { kind: "flags", codes: ["G-23"], forms: { "G-23": "tax" } };
  it("is said once under the list where every row carries it, in its own line: the tax may be lower, and more may be left", () => {
    // every option on the index page is taxed alike, so where the income leaves credit points unused every row carries it
    const rows = [{ name: "a", catches: [tax] }, { name: "b", catches: [tax] }, { name: "c", catches: [tax] }];
    const { hidden, lines } = listCatches(rows, []);
    expect(hidden).toEqual([tax]);
    expect(lines).toHaveLength(1);
    // the tax wording, not the relief's: its sheet says it in its own line (`formLines.tax`)
    expect(lines[0]?.catches).toEqual([tax]);
    const words = flagWords["G-23"];
    expect(words && words.kind !== "date" ? words.formLines?.tax : undefined).toBeTruthy();
  });
  it("is not the relief's G-23: a row with each says two things", () => {
    const relief = flag("G-23");
    const rows = [{ name: "a", catches: [tax] }, { name: "b", catches: [tax] }, { name: "c", catches: [relief] }];
    const { lines } = listCatches(rows, []);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.except).toEqual([{ name: "c" }]);
    expect(lines[0]?.catches).toEqual([tax]);
  });
});

describe("accountsWhere", () => {
  const bank = (name: string) => ({ name, group: "bank" });
  const broker = (name: string) => ({ name, group: "broker" });
  const foreign = (name: string) => ({ name, group: "foreign_broker" });
  const line = (holds: { name: string; group?: string }[], except: { name: string; group?: string }[], outside: { name: string; group?: string } | null = null) => accountsWhere({ catches: [], holds, except, outside });
  it("every account", () => {
    expect(line([bank("א"), broker("ב")], [])).toBe(`${words.lineAll}.`);
  });
  it("every account of one kind and no other names the kind", () => {
    expect(line([bank("א"), bank("ב"), bank("ג"), bank("ד")], [broker("ה"), foreign("Z")])).toBe(`${words.lineIn.bank}.`);
  });
  it("every account of two kinds and no other names both", () => {
    const at = line([bank("א"), bank("ב"), broker("ג"), broker("ד")], [foreign("Z"), foreign("Y")]);
    expect(at).toContain(words.lineIn.bank);
    expect(at).toContain(words.lineIn.broker);
  });
  it("kinds with a few accounts the line does not hold for: the kinds, but those accounts by name", () => {
    const at = line([bank("א"), bank("ב"), broker("ג"), broker("ד")], [bank("ה"), foreign("Z")]);
    expect(at).toContain(words.lineIn.bank);
    expect(at).toContain(words.lineInExcept);
    expect(at).toContain("ה");
    expect(at).not.toContain("Z");
  });
  it("where the kinds it holds for are every kind, every account but up to three, by name", () => {
    const at = line([bank("א"), bank("ב"), broker("ג"), foreign("Y")], [bank("ה"), foreign("Z")]);
    expect(at.startsWith(words.lineExcept)).toBe(true);
    expect(at).toContain("ה");
    expect(at).toContain("Z");
  });
  it("never covers a chosen account that does not carry the catch: the other accounts, in each form", () => {
    const ib = foreign("IB");
    // every other account
    expect(line([bank("א"), broker("ב")], [], ib)).toBe(`${words.lineOthers}.`);
    // a kind the chosen one is of is not named for it: the other accounts but the few, or by name
    const kindOfChosen = line([foreign("Y"), foreign("Z")], [bank("א"), bank("ב"), bank("ג"), bank("ד")], ib);
    expect(kindOfChosen).not.toBe(`${words.lineIn.foreign_broker}.`);
    expect(kindOfChosen).not.toContain("IB");
    // a kind the chosen one is not of stays named
    expect(line([bank("א"), bank("ב")], [broker("ג")], ib)).toBe(`${words.lineIn.bank}.`);
    // every other account but a few, where the kinds it holds for are every kind
    const except = line([bank("א"), bank("ב"), foreign("Y"), broker("ד")], [foreign("Z"), bank("ה")], ib);
    expect(except.startsWith(words.lineOthersExcept)).toBe(true);
    expect(except).not.toContain("IB");
  });
  it("too many to name either way: the accounts it holds for, by name", () => {
    const holds = ["אלון", "ברוש", "גפן", "דקל", "הדס"].map(bank);
    const except = ["ורד", "זית", "חצב", "טופח"].map(bank);
    const at = line(holds, except);
    for (const h of holds) expect(at).toContain(h.name);
    for (const e of except) expect(at).not.toContain(e.name);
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
