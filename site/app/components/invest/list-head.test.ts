// What an account list's head says of the catches more than half its rows carry (design.md, Number states and "Say a catch only where it
// earns it"): one mark at the end of the figure column's name and no catch's sentence in sight, a sheet that leads each catch with where it
// holds, and only what is true of every row a catch holds for. Drawn over fixed rows, through the list's own steps (`listCatches`, `Head`),
// with a CatchMark that records what each mark opens: the modules are loaded afresh with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch, Item } from "../provenance";

const HEAD = "נשאר בסוף, עם הקרן הזולה שם";
/** What tells G-20's two wordings apart: whether the site read the company's documents. */
const UNREAD = "והאתר לא בדק אם החברה מורידה אותם";
const READ = "שהאתר לא מצא במסמכים של החברה";
const caveat: Catch = { kind: "caveat", id: "X-01", text: "החישוב מניח שהקרן לא משנה את דמי הניהול.", line: "החישוב מניח שדמי הניהול לא משתנים." };
const g20 = (amount: number, unread: boolean): Catch => ({ kind: "flags", codes: ["G-20"], amounts: { "G-20": amount }, ...(unread ? { forms: { "G-20": "unread" as const } } : {}) });
/** Three accounts: two carry G-20 at different amounts, the first's documents unread and the second's read; all three carry an assumption. */
const ROWS = [
  { name: "וואן זירו", catches: [g20(890, true), caveat] },
  { name: "הפועלים", catches: [g20(551, false), caveat] },
  { name: "יהב", catches: [caveat] },
];

let head = "";
let items: Item[] = [];
let sheet = "";
let paragraphs: string[] = [];
let words: typeof import("../../copy");
const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

beforeAll(async () => {
  const opened: Item[] = [];
  vi.resetModules();
  vi.doMock("../kit/help-mark", async (importOriginal) => {
    const real = await importOriginal<typeof import("../kit/help-mark")>();
    const CatchMark: typeof real.CatchMark = (props) => {
      opened.push(props.item);
      return real.CatchMark(props);
    };
    return { ...real, CatchMark };
  });
  words = await import("../../copy");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { MemoryRouter } = await import("react-router");
  const { ProvenanceProvider, listCatches } = await import("../provenance");
  const { SheetContent } = await import("../provenance-sheets");
  const { Head } = await import("./lists");
  const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-12-01" };
  const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, el))).split("<dialog")[0] ?? "";
  head = html(createElement(Head, { figure: HEAD, lines: listCatches(ROWS, []).lines }));
  items = [...opened];
  const [item] = items;
  if (item) {
    sheet = html(createElement(SheetContent, { item, data: data as never, headId: "h", descId: "d" }));
    paragraphs = [...sheet.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map((m) => text(m[1] ?? ""));
  }
  vi.doUnmock("../kit/help-mark");
  vi.resetModules();
});

/** The paragraph of the sheet that says `words`, and the one before it. */
function saying(words: string): { at: number; before: string } {
  const at = paragraphs.findIndex((p) => p.includes(words));
  return { at, before: paragraphs[at - 1] ?? "" };
}

describe("the head says the catches most rows carry by one mark, with no sentence beside it", () => {
  it("carries one mark, at the end of the column's name, of the kind of the most serious catch, and no catch's words in sight", () => {
    expect(head.match(/data-catch-mark=/g)).toHaveLength(1);
    expect(head).toContain('data-catch-mark="uncertain"');
    expect(head.indexOf(HEAD)).toBeLessThan(head.indexOf("data-catch-mark="));
    expect(text(head)).toBe(HEAD);
  });
});

describe("the mark's sheet speaks for the rows each catch covers", () => {
  it("leads each catch with where it holds, and has no line under its title for all of them", () => {
    const of = (w: string) => saying(w);
    const assumption = of(caveat.text);
    expect(assumption.at).toBeGreaterThan(0);
    expect(assumption.before).toBe(`${words.invest.lists.accounts.lineAll}.`);
    for (const form of [UNREAD, READ]) {
      const said = of(form);
      expect(said.at, form).toBeGreaterThan(0);
      expect(said.before.startsWith(words.invest.lists.accounts.lineExcept), form).toBe(true);
    }
    expect(text(sheet)).not.toContain(words.provenance.computed.listCatch.list);
  });
  it("with two rows that carry G-20 at different amounts and forms, says neither row's amount, and each form only of the row it is true of", () => {
    const all = text(sheet);
    expect(all).not.toContain("890");
    expect(all).not.toContain("551");
    expect(words.flags["G-20"]?.forms?.unread).toContain(UNREAD);
    expect(words.flags["G-20"]?.text).toContain(READ);
    expect(all.split(UNREAD)).toHaveLength(2);
    expect(all.split(READ)).toHaveLength(2);
    // the unread form is led by words that leave out the account whose documents were read, and the read form by words that leave out the
    // account whose documents were not
    const u = saying(UNREAD).before;
    const r = saying(READ).before;
    expect(u).toContain("הפועלים");
    expect(u).not.toContain("וואן זירו");
    expect(r).toContain("וואן זירו");
    expect(r).not.toContain("הפועלים");
  });
});
