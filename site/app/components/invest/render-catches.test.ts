// The index page says each catch once (design.md, "Say a catch only where it earns it"): the receipt says each part of a catch by one
// mark, the account list says in a line under its head what most rows carry and on a row only what sets it apart, at most half its rows
// marked, and a plain difference or sum of figures in sight draws none. Rendered on the collected data with a CatchMark that records what each mark opens: the modules are loaded afresh
// with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch } from "../provenance";

type Mark = { about: string; kind: string; parts: string[] };

/** The parts of a catch as the test tells them apart: each flag, each rule read and each statement alone, any other catch whole. */
function partsOf(c: Catch): string[] {
  if (c.kind === "flags") return c.codes.map((code) => `flag ${code}`);
  if (c.kind === "reading") return c.rules.map((r) => `reading ${r}`);
  if (c.kind === "statements") return c.statements.map((st) => `statement ${st.term} ${st.source.url}`);
  if (c.kind === "weak") return [`weak ${c.inputs.map(([k]) => k).join(" ")}`];
  return [`${c.kind} ${JSON.stringify(c)}`];
}

const INDICES = ["index-sp500", "index-msci-acwi"];
const VIEWS = ["receipt", "ticket", "lists"] as const;

describe("the index page says each catch once in a view", () => {
  const drawn: Record<string, Mark[]> = {};
  beforeAll(async () => {
    const marks: Mark[] = [];
    vi.resetModules();
    vi.doMock("../kit/help-mark", async (importOriginal) => {
      const real = await importOriginal<typeof import("../kit/help-mark")>();
      const { useUnseen } = await import("../kit/longest-case");
      const CatchMark: typeof real.CatchMark = (props) => {
        const item = props.item;
        if (!useUnseen()) marks.push({ about: props.about, kind: item.kind, parts: (item.kind === "catch" || item.kind === "list-catch" ? item.catches : []).flatMap(partsOf) });
        return real.CatchMark(props);
      };
      return { ...real, CatchMark };
    });
    const f = await import("./render-fixtures");
    const { PairReceipt } = await import("./receipt");
    const { PairLists } = await import("./lists");
    const { NoFundLists } = await import("./no-fund");
    const { pickOfHeadline } = await import("../../lib/pair-pick");
    const { buildInvest, indexById, knownIndices, refOfCustom } = await import("../../lib/invest");
    const draw = (el: ReactElement) => {
      marks.length = 0;
      f.html(f.inHost(el));
      return [...marks];
    };
    for (const id of INDICES) {
      const index = indexById(f.bundle, id);
      if (!index) throw new Error(`${id}: no such index in the collected data`);
      const view = buildInvest({ bundle: f.bundle, index, plan: f.plan });
      const pick = pickOfHeadline(view);
      if (!pick) throw new Error(`${id}: the page has no pair of its own`);
      const at = { view, bundle: f.bundle, plan: f.plan, pick, chosen: false };
      drawn[`${id} receipt`] = draw(createElement(PairReceipt, at));
      drawn[`${id} ticket`] = draw(createElement(PairReceipt, { ...at, layout: "ticket" }));
      drawn[`${id} lists`] = draw(createElement(PairLists, { ...at, livePlan: f.plan, today: f.t, onPick: () => undefined, moved: null }));
    }
    // an index with no fund: a typed one, and each collected index that has none
    const noFund = [refOfCustom({ id: "custom-nikkei", name: "ניקיי 225", added: f.t }), ...knownIndices(f.bundle).filter((i) => !buildInvest({ bundle: f.bundle, index: i, plan: f.plan }).options.some((o) => o.exists && o.funds.length > 0))];
    for (const index of noFund) {
      const view = buildInvest({ bundle: f.bundle, index, plan: f.plan });
      for (const beside of [false, true]) drawn[`no fund ${index.id} ${beside ? "beside" : "stacked"}`] = draw(createElement(NoFundLists, { view, bundle: f.bundle, years: f.plan.years, monthly: f.plan.monthly, mayaHref: null, beside }));
    }
    // the deal's popup on an accumulating foreign fund in Tel Aviv: its fee blocks, its rank and what it leaves, with no tax line in sight
    {
      const { DealPopup } = await import("./deal-account");
      const { feesData } = await import("../../lib/fees.server");
      const { houseDeal } = await import("../../lib/deal-account/house-deal");
      const { hasKinds } = await import("../../lib/invest");
      const index = indexById(f.bundle, "index-sp500");
      const data = feesData();
      const first = houseDeal("house:psagot", data, f.t);
      if (!index || !first) throw new Error("the S&P 500 index and Psagot's deal are in the collected data");
      const view = buildInvest({ bundle: f.bundle, index, plan: f.plan });
      const world = { bundle: f.bundle, index, plan: f.plan, view, pick: { house: "psagot", fund: "1183441" }, kinds: hasKinds(view) && !!f.bundle.dollarRange };
      drawn.deal = draw(createElement(DealPopup, { data, today: f.t, saved: [], writable: true, first, world, headId: "deal", onDeleted: () => undefined }));
      // the deal's popup on MSCI ACWI: at Interactive Israel on an Irish fund, whose inside tax rests on an open question of the fund's
      // (TXF-OQ7) and whose price list's line on it on one of the house's (BRK-OQ25); at One Zero on a US fund, whose custodian charges
      // a sum per dividend (G-32)
      const acwi = indexById(f.bundle, "index-msci-acwi");
      if (!acwi) throw new Error("the MSCI ACWI index is in the collected data");
      const acwiView = buildInvest({ bundle: f.bundle, index: acwi, plan: f.plan });
      for (const [house, fund] of [["interactive-israel", "ie00b6r52259"], ["one-zero", "us-acwi"]] as const) {
        const deal = houseDeal(`house:${house}`, data, f.t);
        if (!deal) throw new Error(`${house}'s deal is in the collected data`);
        const at = { bundle: f.bundle, index: acwi, plan: f.plan, view: acwiView, pick: { house, fund }, kinds: hasKinds(acwiView) && !!f.bundle.dollarRange };
        drawn[`deal ${house}`] = draw(createElement(DealPopup, { data, today: f.t, saved: [], writable: true, first: deal, world: at, headId: "deal", onDeleted: () => undefined }));
      }
    }
    if (process.env.CATCH_DUMP) (await import("node:fs")).writeFileSync(process.env.CATCH_DUMP, JSON.stringify(drawn, null, 1));
    vi.doUnmock("../kit/help-mark");
    vi.resetModules();
  }, 120_000);

  // a list says a catch that sets some rows apart on each row it touches (design.md, "Say a catch only where it earns it"), so there a part
  // is said once for each row, by its mark or by a line under the head
  const placed = (m: Mark, part: string) => (m.kind === "list-catch" ? `the head's lines: ${part}` : `${m.about}: ${part}`);
  for (const id of INDICES)
    for (const v of VIEWS)
      it(`${id}, the ${v}: no part of a catch is said by two caution marks${v === "lists" ? " on one row" : ""}`, () => {
        const said = (drawn[`${id} ${v}`] ?? []).flatMap((m) => m.parts.map((p) => (v === "lists" ? placed(m, p) : p)));
        expect(said.filter((part, i) => said.indexOf(part) !== i)).toEqual([]);
      });
  it("the deal's popup says no part of a catch twice, and no figure there carries what rests on the fund it holds fixed (TXF-11)", () => {
    const said = (drawn.deal ?? []).flatMap((m) => m.parts);
    expect(said.filter((part, i) => said.indexOf(part) !== i)).toEqual([]);
    expect(said.filter((p) => p.includes("TXF-11"))).toEqual([]);
  });
  it("the deal's popup on MSCI ACWI says no part of a catch twice, keeps what comes from the account and leaves what comes from the fund", () => {
    for (const k of ["deal interactive-israel", "deal one-zero"]) {
      const said = (drawn[k] ?? []).flatMap((m) => m.parts);
      expect(said.filter((part, i) => said.indexOf(part) !== i), k).toEqual([]);
    }
    const israel = (drawn["deal interactive-israel"] ?? []).flatMap((m) => m.parts);
    // the inside tax's open question is the Irish fund's, the same at every account: said nowhere in the popup
    expect(israel.filter((p) => p.includes("TXF-OQ7"))).toEqual([]);
    // the price list's open question on the house's line is the account's own
    expect(israel).toContain("flag BRK-OQ25");
    const zero = drawn["deal one-zero"] ?? [];
    // the custodian's charge per dividend, with G-20 beside it, reaches P-01 of what is left (method §13): said once, on what is left
    expect(zero.filter((m) => m.parts.includes("flag G-32")).length).toBe(1);
    expect(zero.flatMap((m) => m.parts).filter((p) => p === "flag TXF-27")).toEqual([]);
  });
  it("an index with no fund: its lists say no part of a catch twice", () => {
    const views = Object.keys(drawn).filter((k) => k.startsWith("no fund "));
    expect(views.length).toBeGreaterThan(0);
    for (const k of views) {
      const said = (drawn[k] ?? []).flatMap((m) => m.parts);
      expect(said.filter((part, i) => said.indexOf(part) !== i), k).toEqual([]);
    }
  });
  it("the accounts' list says on a row only what its lines under the head do not say", () => {
    for (const id of INDICES) {
      const marks = drawn[`${id} lists`] ?? [];
      const lines = new Set(marks.filter((m) => m.kind === "list-catch").flatMap((m) => m.parts));
      expect(marks.filter((m) => m.kind === "catch").flatMap((m) => m.parts.filter((p) => lines.has(p))), id).toEqual([]);
    }
  });
});

// The card check of a typed fund in euros on the dollar's S&P 500 (TXF OQ34, method F-65, §13): every figure of its pair at one account,
// on a steady dollar and at P-02's rise with the euro still, drawn with its mark and its sheet. Only the exit tax reads the tax index, so
// the cautious reading's doubt opens on the figures after it (what is left, the tax, what is left as the account list and the dollar's
// range price it) and on none before it (the account's lines, its whole part, the fund's part); on a steady dollar the two readings give
// one tax, and no figure's sheet says the question.
describe("a typed fund in euros on the S&P 500: the reading of its tax index opens only on the figures after the exit tax", () => {
  type Drawn = { about: string; after: boolean; mark: string; sheet: string };
  const drawnAt: Record<number, Drawn[]> = {};
  let doubtWords = "";
  let keptWords = "";
  beforeAll(async () => {
    const f = await import("./render-fixtures");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { MemoryRouter } = await import("react-router");
    const { CatchSheet } = await import("../provenance-sheets");
    const { Num, ProvenanceProvider, catchesOf } = await import("../provenance");
    const { allFunds, buildInvest, indexById, pairCosts, pairValueFigure } = await import("../../lib/invest");
    const { fundDraftOf, fundFromDraft, withCustomEntries } = await import("../../lib/custom-entries");
    const copy = await import("../../copy");
    // each by its second sentence, its own: the first says what it does to the money, as other doubts' and cards' do
    const own = (w: string | undefined) => (w ? w.slice(w.indexOf(". ") + 2, w.indexOf(". ") + 62) : "the words");
    doubtWords = own(copy.numbers.readingDoubt["TXF-03"]?.documents?.text);
    keptWords = own(copy.flags["TXF-OQ34"]?.text);
    const id = "custom-fund-card-eur";
    const eur = fundFromDraft({ ...fundDraftOf(null, { buyAt: "europe-eur", country: "IE" }), buyAt: "europe-eur", name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", hedged: false }, id, "index-sp500", f.t, "USD");
    const b = withCustomEntries(f.bundle, [eur]);
    const index = indexById(b, "index-sp500");
    if (!index) throw new Error("the S&P 500 index is in the collected data");
    const house = "interactive-brokers";
    const place = { today: f.t, figure: true, staleSaid: false, aheadSaid: false, onPage: (v: Parameters<typeof catchesOf>[0]) => v };
    const draw = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data: f.data } as never, el)));
    for (const fxChange of [0, 3]) {
      const pc = pairCosts({ bundle: b, index, plan: f.plan, fundId: id, providerId: house, assumptions: { fxChange } });
      const way = allFunds(buildInvest({ bundle: b, index, plan: f.plan, assumptions: { fxChange } })).find((x) => x.rec.id === id)?.byHouse[house];
      const range = pairValueFigure({ bundle: b, index, plan: f.plan, fundId: id, providerId: house, fxChange, about: id });
      if (!pc || !way || !("valueN" in way) || !range) throw new Error(`${house} prices the euro fund at a dollar change of ${fxChange}%`);
      const figures: [string, boolean, Parameters<typeof catchesOf>[0]][] = [
        ...pc.account.map((l) => [`the account's line ${l.line}`, false, l.cost] as [string, boolean, typeof l.cost]),
        ["the account's remainder", false, pc.remainder],
        ["the fund's part", false, pc.fund],
        ["the account's whole part, as the list prices it", false, way.cost],
        ["what is left", true, pc.left],
        ["the tax", true, pc.tax],
        ["what is left, as the list prices it", true, way.value],
        ["what is left, as the dollar's range prices it", true, range],
      ];
      drawnAt[fxChange] = figures.map(([about, after, v]) => ({
        about,
        after,
        mark: draw(createElement(Num, { value: v })).split("<dialog")[0] ?? "",
        sheet: draw(createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: f.data as never, headId: "h", descId: "d" })),
      }));
    }
  }, 120_000);

  it("on a steady dollar no figure's sheet says the open question or its doubt: both readings give one tax", () => {
    for (const d of drawnAt[0] ?? []) {
      expect(d.sheet, d.about).not.toContain(keptWords);
      expect(d.sheet, d.about).not.toContain(doubtWords);
    }
  });
  it("at the dollar's rise with the euro still, every figure after the exit tax carries a mark whose sheet says the doubt, and no figure before it does", () => {
    const drawn = drawnAt[3] ?? [];
    expect(drawn.filter((d) => d.after).length).toBeGreaterThan(0);
    expect(drawn.filter((d) => !d.after).length).toBeGreaterThan(0);
    for (const d of drawn) {
      if (d.after) {
        expect(d.mark, d.about).toContain("data-catch-mark");
        expect(d.sheet, d.about).toContain(doubtWords);
      } else expect(d.sheet, d.about).not.toContain(doubtWords);
    }
  });
});
