// Where an account list says its rows' catches (design.md, Number states: "One mark per figure" and "A mark stands in place of its words";
// "Say a catch only where it earns it"): the figure column's head is its words alone, each row's one mark says that row's own catches with
// its own amount and wording, and only a catch every row carries alike leaves the rows, for one line of words under the head with no mark.
// The list is drawn over fixed rows through `AccountsList`, with a CatchMark that records what each mark opens: the modules are loaded
// afresh with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch, CatchPlace, Item } from "../provenance";
import { computed, type SiteValue } from "../../lib/value";

const HEAD = "נשאר בסוף, עם הקרן הזולה שם";
const today = "2026-12-01";
/** What tells G-20's two wordings apart: whether the site read the company's documents. */
const UNREAD = "והאתר לא בדק אם החברה מורידה אותם";
const READ = "שהאתר לא מצא במסמכים של החברה";
const caveat = { id: "X-01", text: "החישוב מניח שהקרן לא משנה את דמי הניהול.", line: "החישוב מניח שדמי הניהול לא משתנים." };
const sourced = (value: number): SiteValue => ({ value, unit: "nis", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced" });
/** What an account leaves: G-20 at its own amount where `g20` is given, in its unread wording where `unread`, and the assumption where `assumed`. */
function left(value: number, g20: { readonly amount: number; readonly unread: boolean } | null, assumed: boolean): SiteValue {
  const v = computed(value, "nis", "F-08", { a: sourced(value) }, { today, ...(g20 ? { flags: ["G-20"] } : {}) });
  return {
    ...v,
    ...(g20 ? { flagAmounts: { "G-20": g20.amount }, ...(g20.unread ? { flagForms: { "G-20": "unread" as const } } : {}) } : {}),
    ...(assumed ? { caveat } : {}),
  };
}

type Row = { readonly name: string; readonly value: SiteValue };
/** Three accounts with the first's documents unread, the second's read: the first two carry G-20 at their own amounts, the third none. */
const MIXED: readonly Row[] = [
  { name: "וואן זירו", value: left(100_000, { amount: 890, unread: true }, false) },
  { name: "הפועלים", value: left(99_000, { amount: 551, unread: false }, false) },
  { name: "יהב", value: left(98_000, null, false) },
];
/** The same three, each with the same assumption as well: a catch every row carries alike. */
const ALIKE: readonly Row[] = MIXED.map((r) => ({ ...r, value: { ...r.value, caveat } }));

interface Drawn {
  readonly html: string;
  /** What each mark opens, in the order drawn: the rows' marks. */
  readonly items: readonly Item[];
}
let draw: (rows: readonly Row[]) => Drawn;
let sheetOf: (item: Item) => string;
const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

beforeAll(async () => {
  let opened: Item[] = [];
  vi.resetModules();
  vi.doMock("../kit/help-mark", async (importOriginal) => {
    const real = await importOriginal<typeof import("../kit/help-mark")>();
    const CatchMark: typeof real.CatchMark = (props) => {
      opened.push(props.item);
      return real.CatchMark(props);
    };
    return { ...real, CatchMark };
  });
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { MemoryRouter } = await import("react-router");
  const { ProvenanceProvider, catchesOf, Num } = await import("../provenance");
  const { SheetContent } = await import("../provenance-sheets");
  const { AccountsList } = await import("./lists");
  const data = { rules: {}, terms: {}, dimensions: {}, today };
  const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, el))).split("<dialog")[0] ?? "";
  const place: CatchPlace = { today, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  draw = (rows) => {
    opened = [];
    const list = {
      look: "read" as const,
      label: "חשבונות",
      columns: "minmax(0,1fr) auto",
      rows: rows.map((r) => ({ key: r.name, cells: createElement("span", null, createElement("span", null, r.name), createElement(Num, { value: r.value, name: r.name })) })),
    };
    const out = html(createElement(AccountsList, { figure: HEAD, catches: rows.map((r) => catchesOf(r.value, place)), list }));
    return { html: out, items: [...opened] };
  };
  sheetOf = (item) => text(html(createElement(SheetContent, { item, data: data, headId: "h", descId: "d" })));
  vi.doUnmock("../kit/help-mark");
  vi.resetModules();
});

/** The list's head as drawn: from its start to the first row's tag. */
const headOf = (html: string) => html.slice(0, html.lastIndexOf("<", html.indexOf("data-pick-key")));
/** The catches a row's mark opens, by the row's name. */
const rowItem = (d: Drawn, name: string) => d.items.find((i) => i.kind === "catch" && i.name === name);
const catchesIn = (i: Item | undefined): readonly Catch[] => (i && (i.kind === "catch" || i.kind === "list-catch") ? i.catches : []);

describe("the accounts list's head is its words alone", () => {
  it("has no mark, and no words under it, where no catch is on every row", () => {
    const d = draw(MIXED);
    const head = headOf(d.html);
    expect(text(head)).toBe(HEAD);
    expect(head).not.toContain("data-catch-mark");
    expect(d.items.filter((i) => i.kind === "list-catch")).toEqual([]);
  });
});

describe("each row carries its own catches in its one mark", () => {
  it("a row with G-20 carries it in its own mark, with its own amount and wording", () => {
    const d = draw(MIXED);
    const one = rowItem(d, "וואן זירו");
    const two = rowItem(d, "הפועלים");
    expect(catchesIn(one)).toEqual([{ kind: "flags", codes: ["G-20"], amounts: { "G-20": 890 }, forms: { "G-20": "unread" } }]);
    expect(catchesIn(two)).toEqual([{ kind: "flags", codes: ["G-20"], amounts: { "G-20": 551 } }]);
    // the row with no catch has no mark
    expect(rowItem(d, "יהב")).toBeUndefined();
    // each mark's sheet says its row's own amount and wording, and not the other row's
    if (!one || !two) throw new Error("both rows that carry G-20 have a mark");
    const first = sheetOf(one);
    const second = sheetOf(two);
    expect(first).toContain("890");
    expect(first).toContain(UNREAD);
    expect(first).not.toContain("551");
    expect(first).not.toContain(READ);
    expect(second).toContain("551");
    expect(second).toContain(READ);
    expect(second).not.toContain("890");
    expect(second).not.toContain(UNREAD);
    // one mark per figure: two marks, both on the rows
    expect(d.html.match(/data-catch-mark=/g)).toHaveLength(2);
  });
});

describe("a catch every row carries alike is one line of words under the head", () => {
  it("says it once under the head, with no mark beside the words, and the rows leave it out", () => {
    const d = draw(ALIKE);
    const head = headOf(d.html);
    expect(text(head)).toBe(`${HEAD} בכל החשבונות: ${caveat.line}`);
    expect(head).not.toContain("data-catch-mark");
    for (const i of d.items) expect(catchesIn(i).some((c) => c.kind === "caveat"), JSON.stringify(i)).toBe(false);
    // the rows keep what sets them apart: G-20 on the two rows that carry it, and no mark on the third
    expect(catchesIn(rowItem(d, "וואן זירו")).map((c) => c.kind)).toEqual(["flags"]);
    expect(catchesIn(rowItem(d, "הפועלים")).map((c) => c.kind)).toEqual(["flags"]);
    expect(rowItem(d, "יהב")).toBeUndefined();
  });
});
