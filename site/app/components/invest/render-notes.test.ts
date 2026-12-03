// Where the index page says each note (design.md, "Say a catch only where it earns it"): in the part it concerns, once, as a line where it
// holds for the whole view, and one mark per figure. Rendered on the collected data with a CatchMark that records what each mark opens:
// the modules are loaded afresh with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch } from "../provenance";
import type { WorkbenchInputs } from "../../lib/providers";

type Mark = { about: string; list: boolean; parts: string[]; /** A flag about the account's cost said in its words for what is left. */ left: boolean };

/** The parts of a catch as the test tells them apart: each flag, each rule read and each statement alone, any other catch by its kind and words. */
function partsOf(c: Catch): string[] {
  if (c.kind === "flags") return c.codes.map((code) => `flag ${code}`);
  if (c.kind === "dated-flag") return [`dated ${c.code} ${c.from}`];
  if (c.kind === "reading") return c.rules.map((r) => `reading ${r}`);
  if (c.kind === "statements") return c.statements.map((st) => `statement ${st.term}`);
  if (c.kind === "caveat") return [`caveat ${c.text}`];
  if (c.kind === "left-out") return [`left-out ${c.text}`];
  return [c.kind];
}

/** A "?" or "!" as drawn: what it explains and the text it opens. */
type Help = { about: string; text: string; note: boolean };
type Drawn = { marks: Mark[]; helps: Help[]; html: string };
const drawn: Record<string, Drawn> = {};
let words: typeof import("../../copy");
let range: { lo: number; hi: number } | null = null;
let feeWordsNone = "";

/** The states the page is read in: an Irish fund bought abroad at Interactive Brokers, a TA-125 fund at Leumi, and an Irish S&P 500 fund in Tel Aviv at Psagot, beside hedged funds Psagot prices. */
const STATES = {
  world: ["index-msci-world", "interactive-brokers", "ie00b4l5y983"],
  leumi: ["index-ta125", "leumi", "1148808"],
  psagot: ["index-sp500", "psagot", "1183441"],
  // a price list whose minimum rests on an open question (BRK-OQ25), and a fund registered in the United States (TXF-27)
  ibIsrael: ["index-msci-world", "interactive-israel", "ie00b4l5y983"],
  voo: ["index-sp500", "interactive-brokers", "us-voo"],
} as const;
/** What the run of each state's pair raises on what it leaves (its `left`, F-65), by part, less what the plan's card says. */
const raised: Record<string, string[]> = {};

beforeAll(async () => {
  const marks: Mark[] = [];
  const helps: Help[] = [];
  vi.resetModules();
  vi.doMock("../kit/help-mark", async (importOriginal) => {
    const real = await importOriginal<typeof import("../kit/help-mark")>();
    const { useUnseen } = await import("../kit/longest-case");
    const CatchMark: typeof real.CatchMark = (props) => {
      const item = props.item;
      const catches = item.kind === "catch" || item.kind === "list-catch" ? item.catches : [];
      if (!useUnseen()) marks.push({ about: props.about, list: item.kind === "list-catch", parts: catches.flatMap(partsOf), left: catches.some((c) => (c.kind === "flags" || c.kind === "dated-flag") && !!c.left) });
      return real.CatchMark(props);
    };
    const HelpMark: typeof real.HelpMark = (props) => {
      if (!useUnseen()) helps.push({ about: props.about, text: props.text ?? "", note: !!props.note });
      return real.HelpMark(props);
    };
    return { ...real, CatchMark, HelpMark };
  });
  words = await import("../../copy");
  const f = await import("./render-fixtures");
  range = f.bundle.dollarRange ?? null;
  feeWordsNone = (await import("../kit")).FEE_WORDS_HELP.none;
  const { entered } = await import("../../lib/value");
  const { CatchesSaid } = await import("../provenance");
  const { PLAN_SAYS, PlanKnobs } = await import("./knobs");
  const { PairReceipt } = await import("./receipt");
  const { PairLists } = await import("./lists");
  const { buildInvest, indexById, pairCostsKept } = await import("../../lib/invest");
  const { catchesOf, withoutParts } = await import("../provenance");
  const { planFormData } = await import("../../lib/entered-plan.server");
  const { flagSlotRecords } = await import("../../lib/data.server");
  const { renderToString } = await import("react-dom/server");
  const { MemoryRouter } = await import("react-router");
  const { ProvenanceProvider } = await import("../provenance");
  const { LabelSheetHost } = await import("../kit");
  // the page's data holds the records its flags read, the date a dated flag changes on among them (`flagSlotRecords`)
  const data = { ...f.data, rules: flagSlotRecords() };
  const html = (el: ReactElement) => renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(LabelSheetHost, null, el))));
  // the page's plan: every bank's row counts its current account (D64), and an income is entered
  const plan: WorkbenchInputs = { ...f.plan, amountNow: 10000, monthly: 500, income: 144000, currentAccounts: true, values: { ...f.plan.values, amount: entered(10000, "nis", f.t), monthly: entered(500, "nis_per_month", f.t), income: entered(144000, "nis", f.t) } };
  const draw = (el: ReactElement): Drawn => {
    marks.length = 0;
    helps.length = 0;
    const out = html(f.inHost(createElement(CatchesSaid, { catches: PLAN_SAYS }, el)));
    return { marks: [...marks], helps: [...helps], html: out };
  };
  const form = planFormData().form;
  drawn.plan = draw(createElement(PlanKnobs, { bundle: f.bundle, ranges: form.knobs, bounds: form.bounds, heading: null, taxUse: null }));
  for (const [name, [idx, house, fund]] of Object.entries(STATES)) {
    const index = indexById(f.bundle, idx);
    if (!index) throw new Error(`${idx}: no such index in the collected data`);
    const view = buildInvest({ bundle: f.bundle, index, plan });
    const at = { view, bundle: f.bundle, plan, pick: { house, fund }, chosen: true };
    const pc = pairCostsKept({ bundle: f.bundle, index, plan, fundId: fund, providerId: house });
    if (!pc) throw new Error(`${name}: ${house} does not price ${fund}`);
    const place = { today: f.t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v: Parameters<typeof catchesOf>[0]) => v, dateOf: () => null };
    raised[name] = withoutParts(catchesOf(pc.left, place), PLAN_SAYS).flatMap(partsOf);
    drawn[`${name} paper`] = draw(createElement(PairReceipt, at));
    drawn[`${name} ticket`] = draw(createElement(PairReceipt, { ...at, layout: "ticket" }));
    drawn[`${name} lists`] = draw(createElement(PairLists, { ...at, livePlan: plan, today: f.t, onPick: () => undefined, moved: null }));
  }
  vi.doUnmock("../kit/help-mark");
  vi.resetModules();
}, 120_000);

const said = (k: string) => (drawn[k]?.marks ?? []).flatMap((m) => m.parts);
/** The text a view shows, its tags left out. */
const shownText = (k: string) => (drawn[k]?.html ?? "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
/** `x`, or a failure that says what was missing. */
function must<T>(x: T | null | undefined, what: string): T {
  if (x === null || x === undefined) throw new Error(`missing: ${what}`);
  return x;
}
const VIEWS = Object.keys(STATES).flatMap((s) => ["paper", "ticket", "lists"].map((v) => `${s} ${v}`));

describe("the plan's card says what every figure rests on, and no figure says it again", () => {
  it("the monthly deposit's tile says under its number that it rises with prices", () => {
    expect(drawn.plan?.html).toContain(words.invest.plan.knobs.monthlyCaption);
  });
  it("the tax row's \"?\" says the credit points the tax leaves out", () => {
    const tax = (drawn.plan?.helps ?? []).find((h) => h.about === words.invest.plan.knobs.tax.about);
    expect(tax?.text).toContain(words.invest.plan.knobs.tax.creditPoints);
  });
  it("no figure of the receipt or the lists carries the credit points or the deposits' rise with prices", () => {
    for (const k of VIEWS) {
      expect(said(k), k).not.toContain("flag G-23");
      expect(said(k).filter((p) => p.startsWith("caveat ")), k).toEqual([]);
    }
  });
});

/** The marks whose sheet says `part`, each by what its figure is (the mark's spoken name). */
const where = (k: string, part: string) => (drawn[k]?.marks ?? []).filter((m) => m.parts.includes(part)).map((m) => m.about);

describe("a catch is said once, on the line it concerns, one mark per figure", () => {
  for (const k of VIEWS.filter((v) => !v.endsWith("lists")))
    it(`${k}: no part of a catch is said by two marks`, () => {
      const all = said(k);
      expect(all.filter((p, i) => all.indexOf(p) !== i)).toEqual([]);
    });
  for (const layout of ["paper", "ticket"])
    it(`${layout}: the treaty the tax inside an Irish fund rests on is said on the fund's charges' line only, not after the receipt's title`, () => {
      const fundLine = words.invest.receipt.nominal.about(words.invest.receipt.parts.fund);
      expect(where(`world ${layout}`, "flag TXF-OQ7")).toEqual([fundLine]);
      expect((drawn[`world ${layout}`]?.marks ?? []).filter((m) => m.list)).toEqual([]);
    });
  it("the ticket: Leumi's cap on its current account is one clock, dated, on the current account's own line", () => {
    const parts = said("leumi ticket").filter((p) => p.includes("BANK-35"));
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatch(/^dated BANK-35 \d{4}-\d{2}/);
    expect(where("leumi ticket", must(parts[0], "the cap's part"))).toEqual([words.invest.receipt.nominal.about(must(words.invest.pair.lines.account, "the current account's line name"))]);
  });
  it("on paper, where the account's part is a line, the cap's clock is on that line", () => {
    const parts = said("leumi paper").filter((p) => p.includes("BANK-35"));
    expect(parts).toHaveLength(1);
    expect(where("leumi paper", must(parts[0], "the cap's part"))).toEqual([words.invest.receipt.nominal.about(words.invest.receipt.parts.account)]);
  });
});

describe("every catch the run of the chosen pair raises is said once on its receipt, in sight or one tap away", () => {
  for (const name of Object.keys(STATES))
    for (const layout of ["paper", "ticket"])
      it(`${name}, ${layout}`, () => {
        // a dated flag is said by its date where the page holds it; the run's own flag is the same catch
        const onReceipt = said(`${name} ${layout}`).map((p) => p.replace(/^dated (\S+) .*$/, "flag $1"));
        const parts = raised[name] ?? [];
        expect(parts.length, "the pair raises no catch: pick a pair that does").toBeGreaterThan(0);
        expect(parts.filter((p) => !onReceipt.includes(p))).toEqual([]);
      });
  it("the pairs cover the minimum's open question and the estate tax of a fund registered in the United States", () => {
    expect(raised.ibIsrael).toContain("flag BRK-OQ25");
    expect(raised.voo).toContain("flag TXF-27");
  });
});

/** The rows of a list as drawn, by its anchor: each row's parts, read from the marks its HTML holds, by what each mark is about. */
function listRows(k: string, anchor: string): string[][] {
  const html = drawn[k]?.html ?? "";
  const from = html.indexOf(`data-anchor="${anchor}"`);
  if (from < 0) return [];
  const rest = html.slice(from + 1);
  const end = rest.indexOf("data-anchor=");
  const list = end < 0 ? rest : rest.slice(0, end);
  const unescape = (t: string) => t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const [before = "", after = ""] = words.help.catchLabel.split("{about}");
  const rowMarks = (drawn[k]?.marks ?? []).filter((m) => !m.list);
  return list
    .split("data-pick-key=")
    .slice(1)
    .map((row) =>
      [...(row.split("data-case-of=")[0] ?? row).matchAll(/aria-label="([^"]*)"[^>]*data-catch-mark=/g)].flatMap((m) => {
        const label = unescape(m[1] ?? "");
        const about = label.startsWith(before) && label.endsWith(after) ? label.slice(before.length, label.length - after.length) : label;
        return rowMarks.find((r) => r.about === about)?.parts ?? [];
      }),
    );
}
/** The lines under a list's head as drawn: each line's text, its tags left out. */
const lineTexts = (k: string) => [...(drawn[k]?.html ?? "").matchAll(/data-list-line="">([\s\S]*?)<\/span><\/span>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"'));

describe("the account list marks a row only where the mark sets it apart, and says what more than half its rows carry in a line under its head", () => {
  it("the head carries no mark: what more than half the rows carry is a line of words under it, its mark at the line's end", () => {
    const html = drawn["world lists"]?.html ?? "";
    const head = html.slice(0, html.indexOf("data-pick-key"));
    expect(head).toContain(words.invest.lists.accounts.head);
    const lines = [...head.matchAll(/data-list-line="">([\s\S]*?)<\/span><\/span>/g)].map((m) => m[1] ?? "");
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l.indexOf("data-catch-list"), l).toBeGreaterThan(l.indexOf(": "));
  });
  it("a reading more than half the rows rest on (TXF-04) is a line that says what it does to the money and where it holds, on no row", () => {
    expect(where("world lists", "reading TXF-04").filter((a) => a !== words.invest.lists.accounts.head)).toEqual([]);
    expect((drawn["world lists"]?.marks ?? []).filter((m) => m.list && m.parts.includes("reading TXF-04"))).toHaveLength(1);
    const effect = must(words.provenance.computed.readingEffect["TXF-04"], "TXF-04's effect");
    const [line, ...more] = lineTexts("world lists").filter((l) => l.includes(effect));
    expect(more).toEqual([]);
    // where it holds: the kinds of house it holds for but the few it does not, by name; the chosen one, Interactive Brokers, carries TXF-11
    // and not TXF-04, so no words cover it, and it is never named
    expect(line?.startsWith(words.invest.lists.accounts.lineAll)).toBe(false);
    expect(line).toContain(`${words.invest.lists.accounts.lineInExcept} מ`);
    expect(line).not.toContain(words.invest.lists.accounts.lineIn.foreign_broker);
    expect(line).not.toContain("Interactive Brokers");
    // the line says the catch, not its kind
    expect(line).not.toContain(words.provenance.computed.listLine.reading);
  });
  it("no line names the chosen account", () => {
    for (const [name, [, house]] of Object.entries(STATES)) {
      const short = house === "interactive-brokers" ? "Interactive Brokers" : house === "leumi" ? "לאומי" : house === "psagot" ? "פסגות" : "אינטראקטיב ישראל";
      for (const l of lineTexts(`${name} lists`)) expect(l, name).not.toContain(short);
    }
  });
  it("what the receipt says of the chosen pair is no mark on the chosen row: where other rows carry it, it is on them, or a line where more than half do", () => {
    // the treaty (TXF-OQ7) on Interactive Israel's row, the one other row that carries it
    expect((drawn["world lists"]?.marks ?? []).filter((m) => m.list && m.parts.includes("flag TXF-OQ7"))).toEqual([]);
    expect(where("world lists", "flag TXF-OQ7").some((a) => a.startsWith("אינטראקטיב ישראל, "))).toBe(true);
    // TXF-11's reading, which most rows carry, a line naming where it holds
    expect((drawn["world lists"]?.marks ?? []).filter((m) => m.list && m.parts.includes("reading TXF-11"))).toHaveLength(1);
    expect((drawn["world lists"]?.marks ?? []).filter((m) => !m.list && m.parts.includes("reading TXF-11"))).toEqual([]);
    // no row is named by the chosen pair's account
    expect((drawn["world lists"]?.marks ?? []).filter((m) => m.about.startsWith("Interactive Brokers, "))).toEqual([]);
  });
  it("July 2027's cap on a bank's current account, which Leumi's receipt says of Leumi and most rows carry, is a line for the banks in words for what is left, on no row", () => {
    const rows = (drawn["leumi lists"]?.marks ?? []).filter((m) => !m.list && m.parts.some((p) => p.startsWith("dated BANK-35 ")));
    expect(rows).toEqual([]);
    const lines = (drawn["leumi lists"]?.marks ?? []).filter((m) => m.list && m.parts.some((p) => p.startsWith("dated BANK-35 ")));
    expect(lines).toHaveLength(1);
    expect(lines.every((m) => m.left)).toBe(true);
    const [line] = lineTexts("leumi lists");
    expect(line?.startsWith(words.invest.lists.accounts.lineIn.bank ?? "")).toBe(true);
    expect(line).not.toContain("לאומי");
  });
  it("beside Interactive Brokers the cap, on fewer than half the rows, is a clock on each bank's row and no line, however many rows other catches mark", () => {
    const rows = (drawn["world lists"]?.marks ?? []).filter((m) => !m.list && m.parts.some((p) => p.startsWith("dated BANK-35 ")));
    expect(rows.length).toBeGreaterThan(1);
    expect((drawn["world lists"]?.marks ?? []).filter((m) => m.list && m.parts.some((p) => p.startsWith("dated BANK-35 ")))).toEqual([]);
  });
  it("Interactive Israel's row says its minimum fee's currency, its sheet named by the row: the account with its fund", () => {
    const [row] = where("world lists", "flag BRK-OQ25");
    expect(row).toMatch(new RegExp(`^אינטראקטיב ישראל, ${words.invest.lists.accounts.rowName("", "").slice(2)}`));
  });
  for (const name of Object.keys(STATES))
    it(`${name}: no one catch marks more than half of a list's rows, and none is both a line and a row's mark`, () => {
      const lined = new Set((drawn[`${name} lists`]?.marks ?? []).filter((m) => m.list).flatMap((m) => m.parts));
      for (const anchor of ["accounts", "funds"]) {
        const rows = listRows(`${name} lists`, anchor);
        expect(rows.length, anchor).toBeGreaterThan(0);
        const counts = new Map<string, number>();
        for (const parts of rows) for (const p of new Set(parts)) counts.set(p, (counts.get(p) ?? 0) + 1);
        for (const [part, n] of counts) {
          expect(n * 2, `${anchor}: ${part} on ${n} of ${rows.length} rows`).toBeLessThanOrEqual(rows.length);
          expect(lined.has(part), `${anchor}: ${part} is a line and a row's mark`).toBe(false);
        }
      }
    });
});

describe("what the total rests on is a line under it, and what a price leaves out is on the charges it leaves it out of", () => {
  for (const layout of ["paper", "ticket"]) {
    it(`${layout}: the total says under it that the dollar holds still, with no mark beside it`, () => {
      const steady = `${words.invest.pair.steadyIn(words.invest.currencies.USD ?? "")}.`;
      expect(drawn[`world ${layout}`]?.html).toContain(steady);
      expect((drawn[`world ${layout}`]?.helps ?? []).filter((h) => h.note)).toEqual([]);
    });
    it(`${layout}: a fund bought abroad: what the account's price leaves out is on the account's charges`, () => {
      const on = words.invest.receipt.nominal.about(words.invest.receipt.parts.account);
      expect(where(`world ${layout}`, `left-out ${words.invest.pair.abroadLeftOut.text}`)).toEqual([on]);
    });
    it(`${layout}: what MSCI World's net index deducts outside the US, which the fund's cost leaves out, is on the fund's charges beside the treaty, one mark`, () => {
      const fundLine = words.invest.receipt.nominal.about(words.invest.receipt.parts.fund);
      const marks = (drawn[`world ${layout}`]?.marks ?? []).filter((m) => m.about === fundLine);
      expect(marks).toHaveLength(1);
      expect(marks[0]?.parts).toContain("flag TXF-OQ7");
      expect(marks[0]?.parts.some((p) => p.startsWith("left-out "))).toBe(true);
      // the sheet opens with the treaty, then what the cost leaves out of the net index
      const parts = marks[0]?.parts ?? [];
      expect(parts.indexOf("flag TXF-OQ7")).toBeLessThan(parts.findIndex((p) => p.startsWith("left-out ")));
    });
  }
  it("the fund's part shows no chip of how its inside tax is counted, and Leumi's none", () => {
    for (const k of ["world ticket", "leumi ticket"]) expect(drawn[k]?.html, k).not.toContain(words.invest.labels["tax-fund-dividend-gap"].text);
    expect(drawn["world ticket"]?.html).not.toContain(words.invest.labels["tax-fund-dividend-years"].text);
  });
});

describe("the trade line says what the monthly buys paid only where the run's own orders say it", () => {
  it("a line of the minimum or the cap stands only on a pair whose run placed most monthly orders at it", () => {
    for (const k of ["world ticket", "leumi ticket"]) {
      const text = shownText(k);
      const said = [words.invest.rate.monthlyBound.min.before, words.invest.rate.monthlyBound.cap.before].filter((w) => text.includes(w));
      expect(said.length, k).toBeLessThanOrEqual(1);
    }
  });
});

describe("what holds for the chosen fund in the whole calculation is a line at the foot of its part", () => {
  it("no fund's spread is collected: the fund's part says the calculation takes none, on the ticket, and under the fund list's title on a phone", () => {
    for (const k of ["world ticket", "leumi ticket", "world lists", "leumi lists"]) expect(drawn[k]?.html, k).toContain(words.invest.pair.spreadNone);
    expect(drawn["world paper"]?.html).not.toContain(words.invest.pair.spreadNone);
  });
});

describe("a \"?\" explains only what its words can't, and a fact true for a group is a line at its head", () => {
  it("the hedged funds' group says at its head what their difference runs over, and no row carries a \"?\" for it", () => {
    const r = must(range, "the collected data's dollar range");
    const line = words.invest.kinds.crossLine(`${Math.abs(r.lo)}%`, `${r.hi}%`);
    expect(drawn["psagot lists"]?.html).toContain(line);
    expect((drawn["psagot lists"]?.helps ?? []).filter((h) => h.about === words.invest.shownPair(true).diffAbout)).toEqual([]);
  });
  it("beside a foreign fund's \"אין\", where no fee says \"עוד לא נאסף\", the \"?\" says only what \"אין\" means", () => {
    const fee = (drawn["world ticket"]?.helps ?? []).find((h) => h.about === words.invest.pair.colFees);
    expect(fee?.text).toBe(feeWordsNone);
  });
  it("the gap's \"?\" does not open with the words beside it", () => {
    for (const k of ["world ticket", "leumi ticket"]) {
      const gap = (drawn[k]?.helps ?? []).find((h) => h.about === words.invest.kinds.colGap);
      expect(gap?.text.startsWith("מול המדד"), k).toBe(false);
    }
  });
});
