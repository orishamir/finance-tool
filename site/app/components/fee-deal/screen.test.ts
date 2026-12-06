// The fee page's columns and its reading as drawn, on the site's data read on 11.2026: a fee against its cap is one block, read from its
// row of the reading's law card, so the glance and the law card say the same and the open case and the toolbox say nothing of it; the
// fees' column with its slim fees, bands and the case open in place; the toolbox; and the reading's cards.
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { dealCases, feeDeal, help, numbers, provenance as provenanceWords, site } from "../../copy";
import { fmt, formatValue } from "../../lib/format";
import { feesData } from "../../lib/fees.server";
import { builder } from "../../lib/fee-deal/rows";
import { panel } from "../../lib/fee-deal/panel";
import { casesToolbox, toolbox } from "../../lib/fee-deal/toolbox";
import { leftOut } from "../../lib/fee-deal/left-out";
import { hasCases, typed, type FeeDeal, type Price } from "../../lib/fee-deal/model";
import type { ByKind } from "../../lib/fee-deal/offers/conditions";
import { readDealFor } from "../../lib/fee-deal/deal-read";
import { readingOf } from "../../lib/fee-deal/reading";
import { ProvenanceProvider } from "../provenance";
import { FeesColumn, feeGroup, paletteItems } from "./builder";
import { LeftOutList } from "./left-out";
import { feeName } from "./words";
import { ToolboxColumn } from "./toolbox";
import type { OpenHere } from "./fee-block";
import type { PlaceHands } from "./open-case";
import { applyTool, landingOf } from "./toolbox";
import { tapStep } from "../../lib/fee-deal/places";
import { cardOf } from "../../lib/fee-deal/toolbox";
import { changeFormKept, formStep, undo, undoWords } from "../../lib/fee-deal/undo";
import { HeldBox, HeldChange, ReadingCards } from "./reading";
import { ReadOnly, fill } from "../kit";
import { useDealEditor } from "./editor";
import { dealFromTemplate } from "../../lib/fee-deal/templates";
import { newDeal } from "../../lib/fee-deal/model";
import { ACCOUNT_KIND } from "../../lib/fee-deal/kinds";
import type { HeldView } from "../../lib/fee-deal/charts";
import { sumDisplay, upToDisplay } from "./words";
import { defined } from "@finance-tool/schema";

const data = feesData();
const TODAY = "2026-11-12";

const account = (): FeeDeal => ({
  id: "deal-a",
  name: "",
  kind: "brokerage-account",
  readFor: [{ by: "what", is: "us" }],
  fees: [
    { id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15) } }] },
    { id: "fee-custody", kind: "custody", stages: [{ price: { form: "free" }, until: "2028-03" }, { price: { form: "held", rate: typed(0.4), per: 12, every: 12 } }] },
    { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "free" }, until: "2027-03" }, { price: { form: "sum", amount: typed(10), every: 1 } }] },
    { id: "fee-fx", kind: "fx", stages: [{ price: { form: "action", rate: typed(0.2) } }] },
    { id: "fee-fund", kind: "fund_management", stages: [{ price: { form: "held", rate: typed(0.07), per: 12, every: 12 } }] },
  ],
});

const provident = (): FeeDeal => ({
  id: "deal-p",
  name: "",
  kind: "kupat-gemel-lehashkaa",
  fees: [
    { id: "fee-balance", kind: "balance", stages: [{ price: { form: "held", rate: typed(0.6), per: 12, every: 1 }, until: "2028-03" }, { price: { form: "held", rate: typed(1.05), per: 12, every: 1 } }] },
    { id: "fee-deposit", kind: "deposit", stages: [{ price: { form: "action", rate: typed(1) } }] },
  ],
});

/** A provident fund whose fee on the savings was 2% a year, above the cap, until 01.2026, and is 0.6% since. */
const passedAbove = (): FeeDeal => ({
  id: "deal-q",
  name: "",
  kind: "kupat-gemel-lehashkaa",
  fees: [{ id: "fee-balance", kind: "balance", stages: [{ price: { form: "held", rate: typed(2), per: 12, every: 12 }, until: "2026-01" }, { price: { form: "held", rate: typed(0.6), per: 12, every: 12 } }] }],
});

const markup = (el: ReactElement) => {
  const provenance = { rules: {}, terms: {}, dimensions: {}, today: TODAY };
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data: provenance, children: el })));
};
const text = (el: ReactElement) => markup(el).replace(/<[^>]+>/g, "").replace(/[⁦-⁩‎‏]/g, "");

const saves = (deal: FeeDeal) => deal.kind !== "brokerage-account";

const toolboxOf = (deal: FeeDeal, feeId: string) => {
  const r = readDealFor(deal, data.kinds, TODAY);
  const fee = defined(deal.fees.find((f) => f.id === feeId), "the find over deal.fees matches an item");
  return createElement(ToolboxColumn, {
    view: defined(toolbox(r, feeId), "toolbox gives a value for these arguments"),
    fee,
    sheet: false,
    product: deal.kind,
    fill: null,
    line: null,
    folded: false,
    onFold: () => {},
    held: null,
    onCard: () => {},
    onLetGo: () => {},
    onFee: () => {},
    onStopBy: () => {},
    onClose: () => {},
  });
};
const drawToolbox = (deal: FeeDeal, feeId: string) => text(toolboxOf(deal, feeId));

/** The fees' column, `chosen` open in place (its first case, where it has cases, or `several` of its cases at once). */
const builderOf = (deal: FeeDeal, chosen: string | null, ask: ByKind | null = null, several: OpenHere["several"] = null, places: PlaceHands | null = null) => {
  const r = readDealFor(deal, data.kinds, TODAY);
  const fee = deal.fees.find((f) => f.id === chosen);
  const caseId = fee && hasCases(fee) && !several ? defined(fee.cases[0], "fee.cases has a first item").id : null;
  return createElement(FeesColumn, {
    deal,
    view: builder(r, null, chosen ? { fee: chosen, case: caseId } : null),
    groupOf: (f) => feeGroup(r, f, saves(deal)),
    open: { fee: chosen, case: caseId, view: chosen && !several ? defined(panel(r, chosen), "panel gives a value for these arguments").open : null, menu: null, thing: null, several },
    line: null,
    caseLine: null,
    focus: null,
    onFocused: () => {},
    onDeal: () => {},
    onAdd: () => {},
    actions: { onOpen: () => {}, onSlot: () => {}, onThing: () => {}, onRemoveCase: () => {}, onRemoveFee: () => {}, drop: { accepts: () => false, onDrop: () => {}, acceptsCases: () => false, onDropCases: () => {} }, onRemoveChange: () => {}, onRemoveCharge: () => {}, places: places ?? { held: null, onPlace: () => {}, takes: () => false, onDrop: () => {}, lands: () => null }, pendingHands: { onDone: () => {}, fresh: () => false, onShown: () => {} }, onAskDone: () => {}, lift: { takes: () => false, why: () => null, onDrop: () => {}, binTakes: () => false, onBin: () => {}, binTakesItem: () => false, onBinItem: () => {}, onStretch: () => {}, preview: () => {}, onResult: () => undefined, phone: false }, cases: { onOpen: () => {}, onAsk: () => {} } },
    ask: ask ? { kind: ask } : null,
    adding: "line",
  });
};
const drawBuilder = (deal: FeeDeal, chosen: string | null) => markup(builderOf(deal, chosen));

const drawLeftOut = (deal: FeeDeal) => text(createElement(LeftOutList, { left: leftOut(readDealFor(deal, data.kinds, TODAY)) }));

const drawReading = (deal: FeeDeal) => text(createElement(ReadingCards, { reading: readingOf(readDealFor(deal, data.kinds, TODAY), data.fx), saved: saves(deal), fx: data.fx }));

const count = (hay: string, needle: string) => hay.split(needle).length - 1;

describe("a maximum on each security held", () => {
  it("is said on the holding lane, in the fee card's order, with the one-security assumption behind a \"?\" after the lane's name (F-14)", () => {
    const deal: FeeDeal = { ...account(), fees: [{ id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 3, every: 3, perSecurity: typed(3700), max: typed(11500) } }] }] };
    const el = createElement(ReadingCards, { reading: readingOf(readDealFor(deal, data.kinds, TODAY), data.fx), saved: false, fx: data.fx });
    expect(text(el)).toContain(`${feeDeal.cases.parts.perSecurity.each} ${String(feeDeal.price.per[3])}`);
    expect(markup(el)).toContain(`aria-label="${help.markLabel.replace("{about}", feeDeal.panel.parts.perSecurity)}"`);
    expect(text(el)).not.toContain(feeDeal.read.held.perSecurity);
  });
});

describe("a fee against its cap", () => {
  it("says a cap that holds only on closing the account by its tag, with the caveat's words behind a \"?\" (F-113)", () => {
    const deal: FeeDeal = { ...account(), fees: [{ id: "fee-out", kind: "transfer_out", stages: [{ price: { form: "perAction", amount: typed(5) } }] }] };
    const el = createElement(ReadingCards, { reading: readingOf(readDealFor(deal, data.kinds, TODAY), data.fx), saved: false, fx: data.fx });
    expect(text(el)).toContain(feeDeal.standing.caveatTag.closing_account);
    expect(markup(el)).toContain(`aria-label="${help.markLabel.replace("{about}", feeDeal.standing.caveatAbout)}"`);
    expect(text(el)).not.toContain(feeDeal.standing.caveat.closing_account);
  });
  it("is tagged in the reading's law card by the price of today, not by a price that has passed", () => {
    const shown = drawReading(passedAbove());
    expect(shown).toContain(feeDeal.standing.tag.below);
    expect(shown).not.toContain(feeDeal.standing.tag.above);
  });
  it("carries the same tag of now in the builder and the law card, below the cap, never a later price's; the panel says nothing of the law", () => {
    const deal = provident();
    const builderText = drawBuilder(deal, null).replace(/<[^>]+>/g, "");
    const shown = drawReading(deal);
    expect(shown).toContain(feeDeal.standing.tag.below);
    expect(shown).not.toContain("בתקרה ממרץ 2028");
    expect(builderText).not.toContain("בתקרה מ");
    const open = text(builderOf(deal, "fee-balance"));
    const tools = drawToolbox(deal, "fee-balance");
    for (const x of [open, tools]) expect(x).not.toContain("בתקרה");
  });
});

describe("the fees the reading leaves out", () => {
  it("names a fee whose price is not given yet, apart from the fees it reads", () => {
    const deal = provident();
    const blank: FeeDeal = { ...deal, fees: [defined(deal.fees[0], "deal.fees has a first item"), { id: "fee-deposit", kind: "deposit", stages: [{ price: { form: "action", rate: { v: 0, blank: true } } }] }] };
    expect(drawLeftOut(blank)).toContain(`${feeName("deposit")}${feeDeal.price.sep}${feeDeal.builder.facts.noPrice}`);
    expect(drawLeftOut(deal)).not.toContain(feeDeal.builder.facts.noPrice);
  });
  it("says it as a note in the panel the fee stands on, not in a card of its own above the panels", () => {
    const deal = provident();
    const blank: FeeDeal = { ...deal, fees: [{ id: "fee-balance", kind: "balance", stages: [{ price: { form: "held", rate: { v: 0, blank: true }, per: 12, every: 1 } }] }, defined(deal.fees[1], "1 is inside deal.fees")] };
    const r = readDealFor(blank, data.kinds, TODAY);
    const html = markup(createElement(ReadingCards, { reading: readingOf(r, data.fx), saved: saves(blank), fx: data.fx, left: leftOut(r), foreign: r.engine.foreign }));
    const line = html.indexOf('data-left-out="fee-balance"');
    expect(line).toBeGreaterThan(-1);
    // inside the first panel's card, after its headline
    expect(html.indexOf("<h3")).toBeLessThan(line);
    expect(text(createElement(ReadingCards, { reading: readingOf(r, data.fx), saved: saves(blank), fx: data.fx, left: leftOut(r), foreign: r.engine.foreign }))).toContain(`${feeName("balance")}${feeDeal.price.sep}${feeDeal.builder.facts.noPrice}`);
  });
});

describe("the panels' headlines", () => {
  it("say where a minimum gives way to the rates on an action, and up to where the fixed sums cost more than every share", () => {
    const d = account();
    d.fees = [
      { id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15) } }] },
      { id: "fee-fx", kind: "fx", stages: [{ price: { form: "action", rate: typed(0.2) } }] },
      { id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.4), per: 12, every: 12 } }] },
      { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "sum", amount: typed(10), every: 1 } }] },
    ];
    const shown = drawReading(d);
    const r = feeDeal.read;
    // the minimum of 15 ₪ meets 0.25% at 6,000 ₪: a purchase at the axis's start costs more, and from 6,000 ₪ 0.25% and 0.2%
    expect(shown).toContain(`${String(r.action.noun.trade)}${r.action.of}`);
    expect(shown).toContain(`${r.action.below.of.f}${r.action.below.only}6,000 ₪${r.action.below.falls}0.45%`);
    expect(shown).toContain(`${r.action.above.lead}0.45%${r.action.above.are}`);
    // 120 ₪ a year against 0.4% meet at 30,000 ₪
    expect(shown).toContain(`${r.held.cross.lead}30,000 ₪${r.held.cross.after}`);
  });
  it("say of one fee what a small action costs, where the rate starts, and where the maximum stops the price", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.3), min: typed(39), max: typed(6900) } }] }];
    const shown = drawReading(d);
    const r = feeDeal.read.action;
    // 39 ₪ meets 0.3% at 13,000 ₪, and 0.3% meets 6,900 ₪ at 2,300,000 ₪
    expect(shown).toContain(`${r.below.of.f}${r.below.only}13,000 ₪${r.below.falls}0.3%`);
    expect(shown).toContain(`${r.maxAt.lead}2,300,000 ₪${r.maxAt.stops}6,900 ₪${r.maxAt.falls}${r.maxAt.end}`);
    expect(shown).toContain(r.lanes);
    expect(shown).not.toContain(r.lanesEach);
  });
});

describe("the holding chart's words", () => {
  it("head a chart with no sum per period by its one mark: where the custody's minimum of 900 ₪ a year ends, at 600,000 ₪", () => {
    const d = account();
    d.fees = [{ id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 12, every: 12, min: typed(900) } }] }];
    const shown = drawReading(d);
    expect(shown).toContain("עד 600,000 ₪ המינימום קובע");
    expect(shown).not.toContain(feeDeal.read.held.cross.after);
  });
  it("say each price that changes in a later period as one sentence: a fee that stops, one that rises, one that starts and one that falls", () => {
    const d = account();
    const sum = (n: number) => ({ form: "sum" as const, amount: typed(n), every: 1 as const });
    const held = (pct: number) => ({ form: "held" as const, rate: typed(pct), per: 12 as const, every: 12 as const });
    d.fees = [
      { id: "fee-fixed", kind: "fixed_period", stages: [{ price: sum(80), until: "2027-08" }, { price: sum(0) }] },
      { id: "fee-custody", kind: "custody", stages: [{ price: held(0.15), until: "2027-08" }, { price: held(0.2) }] },
      { id: "fee-fund", kind: "fund_management", stages: [{ price: { form: "free" }, until: "2027-08" }, { price: held(0.1) }] },
      { id: "fee-current", kind: "current_account", stages: [{ price: sum(12), until: "2027-08" }, { price: sum(9) }] },
    ];
    const later = (readingOf(readDealFor(d, data.kinds, TODAY), data.fx).panels.held[1] as { chart: HeldView }).chart;
    // a later period's panel opens only on a tap, so each row is drawn alone, with the space that follows it before the next, and without
    // the frame's own words (the sheet's "יש עוד למטה")
    const said = later.changes.map((row) => text(createElement(HeldChange, { row, saved: false })).replace(site.moreBelow, ""));
    expect(said).toEqual(["דמי חשבון קבועים מפסיקים להיגבות. ", "דמי ניהול פיקדון ניירות ערך עולים ל־0.2% בשנה ממה שמוחזק. ", "דמי הניהול של הקרן מתחילים להיגבות: 0.1% בשנה ממה שמוחזק. ", "חשבון עובר ושב בבנק יורד ל־9 ₪ בחודש. "]);
  });
  it("say the shares' bands from where every share is at its rate: from 600,000 ₪, where the custody's minimum ends above the crossover", () => {
    // custody of 0.15% a year with at least 900 ₪, a fund's 0.1% and 1,000 ₪ a year meet at 100,000 ₪, inside the minimum's stretch
    const d = account();
    d.fees = [
      { id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 12, every: 12, min: typed(900) } }] },
      { id: "fee-fund", kind: "fund_management", stages: [{ price: { form: "held", rate: typed(0.1), per: 12, every: 12 } }] },
      { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "sum", amount: typed(1000), every: 12 } }] },
    ];
    const shown = drawReading(d);
    expect(shown).toContain("עד 100,000 ₪, הסכומים הקבועים עולים בשנה יותר מכל האחוזים");
    expect(shown).toContain("מעל 600,000 ₪ האחוזים קובעים: 0.25% בשנה.");
  });
  it("name the one fee whose price changes at the one mark, and meet no shares where none is charged: custody of 10 ₪ a month to 100,000 ₪", () => {
    const d = account();
    const toTop = (id: string, kind: "custody" | "own", amount: number): FeeDeal["fees"][number] => ({
      id,
      kind,
      ...(kind === "own" ? { name: "עמלת בדיקה" } : {}),
      by: [{ kind: "portfolioSize", unit: "ILS", tops: [typed(100_000)] }],
      cases: [
        { id: `${id}-1`, when: [0], stages: [{ price: { form: "sum", amount: typed(amount), every: 1 } }] },
        { id: `${id}-2`, when: [1], stages: [{ price: { form: "free" } }] },
      ],
    });
    d.fees = [toTop("fee-custody", "custody", 10)];
    const shown = drawReading(d);
    expect(shown).toContain("ב־100,000 ₪ המחיר של דמי ניהול פיקדון ניירות ערך משתנה");
    expect(shown).not.toContain(feeDeal.read.held.cross.after);
    expect(shown).not.toContain(feeDeal.read.held.bands.decides);
    // two fees whose prices change at the same mark: neither is named
    d.fees = [toTop("fee-custody", "custody", 10), toTop("fee-own", "own", 5)];
    expect(drawReading(d)).toContain("ב־100,000 ₪ המחיר משתנה");
  });
  it("say at a step's top what the custody does over it: it stops, beside a fund's share or a fixed sum, or its share holds on the whole amount", () => {
    const d = account();
    const custody = (below: Price, above: Price): FeeDeal["fees"][number] => ({
      id: "fee-custody",
      kind: "custody",
      by: [{ kind: "portfolioSize", unit: "ILS", tops: [typed(100_000)] }],
      cases: [
        { id: "c1", when: [0], stages: [{ price: below }] },
        { id: "c2", when: [1], stages: [{ price: above }] },
      ],
    });
    const stops = fill(feeDeal.read.held.drop.stops, { name: "דמי ניהול פיקדון ניירות ערך" });
    // 10 ₪ a month up to 100,000 ₪, free above, beside a fund's 0.1% a year: 120 + 99 ₪ under the top, 101 ₪ over it
    d.fees = [custody({ form: "sum", amount: typed(10), every: 1 }, { form: "free" }), { id: "fee-fund", kind: "fund_management", stages: [{ price: { form: "held", rate: typed(0.1), per: 12, every: 12 } }] }];
    let shown = drawReading(d);
    expect(shown).toContain(stops);
    expect(shown).toContain("101,000 ₪ עולים 101 ₪ בשנה, ו־99,000 ₪ עולים 219 ₪");
    expect(shown).not.toContain(feeDeal.read.held.drop.share);
    // 0.2% a year up to 100,000 ₪, free above, beside 100 ₪ a year
    d.fees = [custody({ form: "held", rate: typed(0.2), per: 12, every: 12 }, { form: "free" }), { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "sum", amount: typed(100), every: 12 } }] }];
    shown = drawReading(d);
    expect(shown).toContain(stops);
    expect(shown).toContain("101,000 ₪ עולים 100 ₪ בשנה, ו־99,000 ₪ עולים 298 ₪");
    expect(shown).not.toContain(feeDeal.read.held.drop.share);
    // 240 ₪ a year up to 100,000 ₪, then 0.1%, beside 1,200 ₪ a year: the share holds on the whole amount, and meets the sums at 1,200,000 ₪
    d.fees = [custody({ form: "sum", amount: typed(240), every: 12 }, { form: "held", rate: typed(0.1), per: 12, every: 12 }), { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "sum", amount: typed(1200), every: 12 } }] }];
    shown = drawReading(d);
    expect(shown).toContain(feeDeal.read.held.drop.share);
    expect(shown).toContain("101,000 ₪ עולים 1,301 ₪ בשנה, ו־99,000 ₪ עולים 1,440 ₪");
    expect(shown).toContain("עד 1,200,000 ₪, הסכומים הקבועים עולים בשנה יותר מכל האחוזים");
    expect(shown).toContain(feeDeal.read.held.crossMark.same);
    expect(shown).not.toContain(stops);
  });
  it("say over a crossover at a step's top that the shares cost more from there: 120 ₪ a year up to 100,000 ₪, then 0.15%", () => {
    const d = account();
    d.fees = [
      {
        id: "fee-custody",
        kind: "custody",
        by: [{ kind: "portfolioSize", unit: "ILS", tops: [typed(100_000)] }],
        cases: [
          { id: "c1", when: [0], stages: [{ price: { form: "sum", amount: typed(120), every: 12 } }] },
          { id: "c2", when: [1], stages: [{ price: { form: "held", rate: typed(0.15), per: 12, every: 12 } }] },
        ],
      },
    ];
    const shown = drawReading(d);
    expect(shown).toContain("עד 100,000 ₪, הסכומים הקבועים עולים בשנה יותר מכל האחוזים");
    expect(shown).toContain(feeDeal.read.held.crossMark.past);
    expect(shown).not.toContain(feeDeal.read.held.crossMark.same);
  });
  it("head a chart whose one mark is where a maximum starts: custody of 0.15% a year with at most 1,500 ₪, from 1,000,000 ₪", () => {
    const d = account();
    d.fees = [{ id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 12, every: 12, max: typed(1500) } }] }];
    expect(drawReading(d)).toContain("מעל 1,000,000 ₪ המקסימום קובע");
  });
});

describe("the holding chart's box at an amount", () => {
  const box = (d: FeeDeal, at: number) => {
    const v = readingOf(readDealFor(d, data.kinds, TODAY), data.fx).panels.held[0];
    if (!v || !("chart" in v)) throw new Error("no holding chart");
    return text(createElement(HeldBox, { read: v.chart.readAt(at), strong: null, saved: false }));
  };
  it("says where a minimum decides a fee's year: custody of 0.15% a year with at least 900 ₪, at 100,000 ₪", () => {
    const d = account();
    d.fees = [{ id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 12, every: 12, min: typed(900) } }] }];
    expect(box(d, 100_000)).toContain("דמי ניהול פיקדון ניירות ערך · מינימום900 ₪");
    expect(box(d, 1_000_000)).toContain("דמי ניהול פיקדון ניירות ערך1,500 ₪");
  });
  it("files the custody under its sum alone at the top of that step: 240 ₪ a year up to 100,000 ₪, then 0.1%, and 1,200 ₪ a year, at 100,000 ₪", () => {
    const d = account();
    d.fees = [
      {
        id: "fee-custody",
        kind: "custody",
        by: [{ kind: "portfolioSize", unit: "ILS", tops: [typed(100_000)] }],
        cases: [
          { id: "c1", when: [0], stages: [{ price: { form: "sum", amount: typed(240), every: 12 } }] },
          { id: "c2", when: [1], stages: [{ price: { form: "held", rate: typed(0.1), per: 12, every: 12 } }] },
        ],
      },
      { id: "fee-fixed", kind: "fixed_period", stages: [{ price: { form: "sum", amount: typed(1200), every: 12 } }] },
    ];
    const said = box(d, 100_000);
    expect(said).toContain("1,440 ₪");
    expect(said).toContain("דמי ניהול פיקדון ניירות ערך240 ₪");
    expect(said).not.toContain(feeDeal.read.held.groups.share);
  });
  it("says where a maximum on each security decides it: 0.15% a quarter with at most 3,700 ₪ a security, at 5,000,000 ₪", () => {
    // 3,700 ₪ a quarter from 3,700 / 0.0015 = 2,466,667 ₪: 14,800 ₪ a year
    const d = account();
    d.fees = [{ id: "fee-custody", kind: "custody", stages: [{ price: { form: "held", rate: typed(0.15), per: 3, every: 3, perSecurity: typed(3700), max: typed(11500) } }] }];
    expect(box(d, 5_000_000)).toContain("דמי ניהול פיקדון ניירות ערך · מקסימום14,800 ₪");
  });
});

describe("what changes and when", () => {
  it("draws each price that changes from its old price to its new one", () => {
    const shown = drawReading(account());
    expect(shown).toContain(`${feeName("fixed_period")}${feeDeal.price.sep}${feeDeal.price.free}${feeDeal.read.timeline.arrow}`);
  });
  it("names a fee the person named by its name", () => {
    const d = account();
    d.fees = [...d.fees.slice(0, 1), { id: "fee-own", kind: "own", name: "עמלת בדיקה", stages: [{ price: { form: "free" }, until: "2027-03" }, { price: { form: "sum", amount: typed(10), every: 1 } }] }];
    expect(drawReading(d)).toContain(`עמלת בדיקה${feeDeal.price.sep}${feeDeal.price.free}${feeDeal.read.timeline.arrow}`);
  });
});

describe("the case open in place", () => {
  it("draws each box once, its spoken name the fee's and the figure's, and chooses the price's currency in one place", () => {
    const html = markup(builderOf(account(), "fee-trade"));
    const name = feeName("trade");
    for (const field of [feeDeal.panel.howMuch, feeDeal.panel.min]) expect(count(html, `aria-label="${feeDeal.builder.fieldName(name, field)}"`)).toBe(1);
    expect(count(html, `>${feeDeal.builder.fieldName(name, feeDeal.panel.currency)}</label>`)).toBe(1);
    expect(text(builderOf(account(), "fee-trade"))).toContain(dealCases.chosen);
  });
  it("opens a price that changes with time as its prices in order, a divider with the change's month and its bin between them, and no slot that adds a change after them", () => {
    const d = provident();
    d.fees = [{ id: "fee-deposit", kind: "deposit", stages: [{ price: { form: "action", rate: typed(1) }, until: "2027-06" }, { price: { form: "action", rate: { v: 0, blank: true } } }] }];
    const html = markup(builderOf(d, "fee-deposit"));
    expect(count(html, "data-change-divider")).toBe(1);
    expect(html).toContain(`aria-label="${feeDeal.builder.fieldName(feeName("deposit"), feeDeal.panel.change.month)}"`);
    expect(html).toContain(`aria-label="${feeDeal.builder.fieldName(`${feeName("deposit")}, 06.2027`, feeDeal.panel.change.remove)}"`);
    expect(html).not.toContain("data-add-change");
    expect(html).toMatch(/aria-label="[^"]*, 06\.2027[^"]*, כמה"[^>]*value=""|value=""[^>]*aria-label="[^"]*, כמה"/);
  });
  it("opens a sale priced apart under its own head with its bin, never as a part of the purchase, and says its price at rest", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25) } }], sale: [{ price: { form: "action", rate: typed(0.3) } }] }];
    expect(text(builderOf(d, null))).toContain(`${feeDeal.cases.buySaid.trim()}0.25%`);
    expect(text(builderOf(d, null))).toContain(`${feeDeal.cases.saleSaid}0.3% לכל פעולה`);
    const open = text(builderOf(d, "fee-trade"));
    expect(open).toContain(feeDeal.panel.salePrices);
    expect(open).toContain(feeDeal.panel.buyPrices);
    expect(open).not.toContain(defined(feeDeal.cases.parts.notes.sale, "feeDeal.cases.parts.notes.sale is set here"));
    expect(markup(builderOf(d, "fee-trade"))).toContain(`aria-label="${feeDeal.panel.saleRemove}"`);
  });
});

/** The place hands of the page with card `card` held on fee `feeId`, each of its places drawing its landing copy (`landingOf`), a charge put on as the page puts it. */
const holding = (deal: FeeDeal, feeId: string, card: string): PlaceHands => {
  const r = readDealFor(deal, data.kinds, TODAY);
  const fee = defined(deal.fees.find((f) => f.id === feeId), "the find over deal.fees matches an item");
  const places = cardOf(toolbox(r, feeId)!, card)!.places;
  const formAfter = (part: Parameters<Parameters<typeof landingOf>[6]>[0], at: { readonly side: "buy" | "sell"; readonly k: number }) => changeFormKept(deal, feeId, part, feeId, undefined, at.k, undefined, at.side)?.deal.fees.find((f) => f.id === feeId) ?? null;
  return { held: { card, words: card, places }, onPlace: () => {}, takes: () => false, onDrop: () => {}, lands: (item, place) => landingOf(r, fee, null, item, place, null, formAfter) };
};
/** Each part of the open fee in order, by its kind, a landing copy's marked "+". */
const partsDrawn = (html: string) => [...html.matchAll(/<div (data-landing="" )?[^>]*?data-kind="(\w+)"/g)].map((m) => `${m[1] ? "+" : ""}${String(m[2])}`);

describe("a held card's landing copies", () => {
  /** A fee on the savings that is free until 04.2027 and free from 05.2027. */
  const twiceFree = (): FeeDeal => ({ id: "deal-k", name: "", kind: "keren-hishtalmut", fees: [{ id: "fee-balance", kind: "balance", stages: [{ price: { form: "free" }, until: "2027-05" }, { price: { form: "free" } }] }] });
  /** A trade fee with two prices over time, each a percent of the action with a minimum. */
  const twoTrades = (): FeeDeal => ({ ...account(), fees: [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15) }, until: "2027-01" }, { price: { form: "action", rate: typed(0.1), min: typed(10) } }] }] });

  it("draws a charge where it will stand on each free price, in place of its \"חינם\", each copy one button named by what it adds where", () => {
    const d = twiceFree();
    const at = markup(builderOf(d, "fee-balance"));
    const held = markup(builderOf(d, "fee-balance", null, null, holding(d, "fee-balance", "held")));
    expect(partsDrawn(at)).toEqual(["charge", "charge"]);
    expect(partsDrawn(held)).toEqual(["+charge", "+charge"]);
    expect(count(held, "data-add-here")).toBe(2);
    expect(count(held, `>${feeDeal.price.free}<`)).toBe(count(at, `>${feeDeal.price.free}<`) - 2);
    expect(held).toContain(`aria-label="${feeDeal.cases.addHere.replace("{card}", "held").replace("{place}", "")}`);
  });
  it("draws a part that goes on at once in its fixed place among the price's parts, and one that asks after them, where it asks", () => {
    const d = twoTrades();
    expect(partsDrawn(markup(builderOf(d, "fee-trade")))).toEqual(["charge", "bound", "charge", "bound"]);
    expect(partsDrawn(markup(builderOf(d, "fee-trade", null, null, holding(d, "fee-trade", "discount"))))).toEqual(["charge", "+off", "bound", "charge", "+off", "bound"]);
    expect(partsDrawn(markup(builderOf(d, "fee-trade", null, null, holding(d, "fee-trade", "max"))))).toEqual(["charge", "bound", "+bound", "charge", "bound", "+bound"]);
  });
  it("draws the month a price changes from as its divider at the foot of each side's prices, where the sale is priced apart", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25) } }], sale: [{ price: { form: "action", rate: typed(0.3) } }] }];
    const held = markup(builderOf(d, "fee-trade", null, null, holding(d, "fee-trade", "until")));
    expect(count(held, "data-landing")).toBe(2);
    expect(count(held, "data-change-divider")).toBe(0);
    expect(held.indexOf("data-landing")).toBeGreaterThan(held.indexOf(feeDeal.panel.buyPrices));
    expect(held.indexOf("data-landing")).toBeLessThan(held.indexOf(feeDeal.panel.salePrices));
    expect(held.lastIndexOf("data-landing")).toBeGreaterThan(held.indexOf(feeDeal.panel.salePrices));
  });
  it("keeps every box of a copy out of reach, with no id a part once there takes", () => {
    const d = twoTrades();
    const held = markup(builderOf(d, "fee-trade", null, null, holding(d, "fee-trade", "discount")));
    for (const copy of held.split("data-landing=").slice(1)) expect(copy).toMatch(/^""[^>]*><button[^>]*data-add-here=""[^>]*><\/button>(<span[^>]*data-grip-box[^>]*><\/span>)?<div inert=""/);
    const ids = [...held.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("the question that adds a thing to change by", () => {
  it("stands in the fee's block in the fees' column, in place, before its cases or its price, and never in the toolbox", () => {
    const d = account();
    // a fee with one price: the question above its parts, in its own open line
    const slim = markup(builderOf(d, "fee-trade", "what"));
    const q = defined(feeDeal.cases.ask.what, "feeDeal.cases.ask.what is set here");
    expect(slim).toContain(q);
    const block = slim.slice(slim.indexOf('data-fee="fee-trade"'));
    expect(block.indexOf(q)).toBeGreaterThan(-1);
    expect(block.indexOf(q)).toBeLessThan(block.indexOf('data-figure=""'));
    expect(slim).toContain("data-ask-thing");
    // another fee's block holds none, and the toolbox never draws it
    expect(slim.slice(slim.indexOf('data-fee="fee-fx"')).includes(q)).toBe(false);
    expect(drawToolbox(d, "fee-trade")).not.toContain(q);
    expect(markup(toolboxOf(d, "fee-trade"))).toContain('data-part="by:what"');
    // a fee with cases: the question before its band
    d.fees = [{ id: "fee-trade", kind: "trade", by: [{ kind: "what", values: [] }], cases: [{ id: "c1", when: [["tase"]], stages: [{ price: { form: "action", rate: typed(0.4) } }] }, { id: "c2", when: ["any"], stages: [{ price: { form: "action", rate: typed(0.1) } }] }] }];
    const banded = markup(builderOf(d, "fee-trade", "channel"));
    expect(banded.indexOf(defined(feeDeal.cases.ask.channel, "feeDeal.cases.ask.channel is set here"))).toBeLessThan(banded.indexOf(dealCases.changesBy));
  });
});

describe("the toolbox", () => {
  it("names the fee and offers the parts in their five groups, a small action's flat price not among them; taking the fee away is not its", () => {
    const shown = drawToolbox(account(), "fee-trade");
    for (const g of ["charge", "off", "bound", "by", "rule"]) expect(shown).toContain(defined(feeDeal.cases.groups[g], "g is inside feeDeal.cases.groups"));
    // a small action's own price is the first size of the action, not a card of its own
    expect(markup(toolboxOf(account(), "fee-trade"))).not.toContain('data-part="flat"');
    expect(shown).toContain(feeDeal.cases.byRows.what);
    expect(shown).toContain(feeDeal.cases.byRows.size);
    expect(shown).toContain(defined(feeDeal.cases.actionSize.default, "feeDeal.cases.actionSize.default is set here"));
    expect(shown).toContain(defined(feeDeal.cases.things.own, "feeDeal.cases.things.own is set here"));
    expect(shown).toContain(dealCases.toolbox.hint);
    expect(shown).not.toContain(feeDeal.panel.remove);
  });
  it("takes a thing the fee changes by away on a second tap, named by what it does", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", by: [{ kind: "track", values: [] }], cases: [{ id: "c1", when: [["מסלול 1"]], stages: [{ price: { form: "action", rate: typed(0.4) } }] }] }];
    const html = markup(toolboxOf(d, "fee-trade"));
    const stop = feeDeal.cases.thingMenu.stop.replace("{thing}", defined(feeDeal.cases.things.track, "feeDeal.cases.things.track is set here"));
    expect(html).toMatch(new RegExp(`<button[^>]*data-part="by:track"[^>]*aria-label="${stop}"`));
    expect(html).not.toMatch(/<button[^>]*data-part="by:track"[^>]*disabled/);
  });
  it("words a conversion's parts and its size by the conversion, never by a purchase", () => {
    const shown = drawToolbox(account(), "fee-fx");
    // a sum on each conversion is one of its forms, which a small conversion's flat price is filled as (fold-flat.ts)
    expect(markup(toolboxOf(account(), "fee-fx"))).toContain('data-part="perAction"');
    expect(shown).toContain(defined(feeDeal.price.perAction.fx, "feeDeal.price.perAction.fx is set here"));
    expect(shown).toContain("גודל ההמרה");
    expect(shown).not.toContain("גודל הפעולה");
    expect(shown).not.toContain("לפעולה");
  });
  it("names a fee of the person's own once, in the heading typed in place, with its spoken name", () => {
    const d = account();
    d.fees = [{ id: "fee-own", kind: "own", name: "עמלת בדיקה", stages: [{ price: { form: "sum", amount: typed(10), every: 1 } }] }];
    const html = markup(toolboxOf(d, "fee-own"));
    expect(count(html, `value="עמלת בדיקה"`)).toBe(1);
    expect(count(html, `class="sr-only">${feeDeal.panel.ownName}</label>`)).toBe(1);
  });
});

describe("the fees' column", () => {
  it("draws a fee whose price changes by nothing as one line, its whole line the button that opens it, named by its fee", () => {
    const html = drawBuilder(account(), null);
    for (const f of account().fees) expect(count(html, `aria-label="${feeDeal.builder.open(feeName(f.kind))}"`)).toBe(1);
    expect(html).not.toContain(feeDeal.cases.changesBy);
  });
  it("groups the fees under the summary's headings, a group only where the deal has a fee in it", () => {
    const shown = drawBuilder(account(), null).replace(/<[^>]+>/g, "");
    // what is held is in dollars: the conversion stands with the trade fee
    for (const key of ["action:trade", "held", "account"]) expect(count(shown, defined(feeDeal.on[key], "key is inside feeDeal.on"))).toBe(1);
    for (const key of ["action:conversion", "action:transfer_out", "action:none"]) expect(shown).not.toContain(defined(feeDeal.on[key], "key is inside feeDeal.on"));
    expect(shown.indexOf(defined(feeDeal.on.held, "feeDeal.on.held is set here"))).toBeLessThan(shown.indexOf(defined(feeDeal.on.account, "feeDeal.on.account is set here")));
  });
  it("draws a fee whose price changes by two things, read as rows where it has no room, the person's own track open and every other case shown", () => {
    const d = account();
    d.fees = [
      {
        id: "fee-trade",
        kind: "trade",
        by: [{ kind: "what", values: [] }, { kind: "track", values: [] }],
        cases: [
          { id: "c1", when: [["tase"], "any"], stages: [{ price: { form: "action", rate: typed(0.4), min: typed(10) } }] },
          { id: "c2", when: [["us"], ["מסלול 1"]], mine: true, stages: [{ price: { form: "perUnit", amount: typed(0.03), currency: "USD", min: typed(8) } }] },
          { id: "c3", when: [["us"], ["מסלול 2"]], stages: [{ price: { form: "perUnit", amount: typed(0.02), currency: "USD" } }] },
        ],
      },
    ];
    const shown = text(builderOf(d, "fee-trade"));
    for (const w of [feeDeal.cases.changesBy, defined(feeDeal.cases.things.what, "feeDeal.cases.things.what is set here"), defined(feeDeal.cases.things.track, "feeDeal.cases.things.track is set here"), defined(feeDeal.cases.values.what.tase, "feeDeal.cases.values.what.tase is set here"), defined(feeDeal.cases.any.track, "feeDeal.cases.any.track is set here")])
      expect(shown).toContain(w);
    // one value of what is bought split by the track: a grid read as rows, a value of each thing added under its rows, the fee's head
    // holding no add of its own; the open case ends with no slot of its own (a change of its price with time is the toolbox's line)
    expect(count(drawBuilder(d, "fee-trade"), "data-add-slot=")).toBe(2);
    // the open case's actions and the open fee's bin are icons, named by what they do; no bin stands beside a thing
    const html = drawBuilder(d, "fee-trade");
    for (const w of [dealCases.copyCase, dealCases.removeCase, feeDeal.panel.remove]) expect(count(html, `aria-label="${w}"`), w).toBe(1);
    for (const t of [defined(feeDeal.cases.things.what, "feeDeal.cases.things.what is set here"), defined(feeDeal.cases.things.track, "feeDeal.cases.things.track is set here")]) expect(count(html, `aria-label="${feeDeal.cases.thingMenu.stop.replace("{thing}", t)}"`), t).toBe(0);
    for (const w of [dealCases.copyCase, dealCases.removeCase, feeDeal.panel.remove]) expect(shown).not.toContain(w);
    // the person's track is the open case here, its rows' words said once in its slots; the other track is a case like any other, never
    // folded away for not being theirs
    expect(count(shown, "מסלול 1")).toBe(1);
    expect(count(shown, "מסלול 2")).toBe(1);
    // open or closed, each thing of its band's head is a chip that opens its menu, where it is taken away; the open fee adds its case's slots
    const pills = (html: string) => count(html, 'aria-haspopup="dialog" aria-expanded="false"');
    const open = drawBuilder(d, "fee-trade");
    const closed = drawBuilder(d, null);
    expect(pills(open) - pills(closed)).toBe(2);
    expect(count(closed, "data-thing=")).toBe(2);
    for (const t of [defined(feeDeal.cases.things.what, "feeDeal.cases.things.what is set here"), defined(feeDeal.cases.things.track, "feeDeal.cases.things.track is set here")]) expect(count(closed, `aria-label="${feeDeal.cases.thingMenu.stop.replace("{thing}", t)}"`), t).toBe(0);
  });
  it("says each case's standing against the cap beside it, as a slim line's", () => {
    const d = provident();
    d.readFor = [{ by: "channel", is: "branch" }];
    d.fees = [
      {
        id: "fee-deposit",
        kind: "deposit",
        by: [{ kind: "channel", values: [] }],
        cases: [
          { id: "d1", when: [["branch"]], stages: [{ price: { form: "action", rate: typed(1) } }] },
          { id: "d2", when: [["direct"]], stages: [{ price: { form: "action", rate: typed(9) } }] },
        ],
      },
    ];
    const shown = text(builderOf(d, null));
    expect(count(shown, feeDeal.standing.shareShort.trim())).toBe(1);
    expect(shown).toContain(feeDeal.standing.tag.above);
  });
});

describe("the parts every case holds alike", () => {
  /** Custody by what is held and the portfolio's size, every case with the same maximum on each security and a rate of its own. */
  const custody = (): FeeDeal => {
    const d = account();
    d.fees = [
      {
        id: "fee-custody",
        kind: "custody",
        by: [{ kind: "held", values: [] }, { kind: "portfolioSize", unit: "ILS", tops: [typed(100_000), typed(500_000)] }],
        cases: (["tase", "us"] as const).flatMap((what, j) => [0, 1, 2].map((step) => ({ id: `${what}${step}`, when: [[what], step], stages: [{ price: { form: "held" as const, rate: typed(0.1 + j / 100 + step / 1000), per: 12 as const, every: 12 as const, perSecurity: typed(4000) } }] }))),
      },
    ];
    return d;
  };
  it("stand apart over the cases' band, said once, the band and its groups not saying them, with the add for every case after them", () => {
    const html = drawBuilder(custody(), null);
    expect(count(html, "data-every-case=")).toBe(1);
    expect(count(html, 'data-every-cell="maxPerSecurity"')).toBe(1);
    // said once: the figure stands in the row of parts for every case, not in each group's line or each case's row
    expect(count(html.replace(/<[^>]+>/g, ""), "4,000")).toBe(1);
    expect(html.indexOf("data-every-case=")).toBeLessThan(html.indexOf(feeDeal.cases.changesBy));
    expect(count(html, `aria-label="${feeDeal.cases.lifted.menu.addAllCases}"`)).toBe(1);
    expect(html).toContain(`aria-label="${feeDeal.cases.everyCase.parts}"`);
    // no any-words under the part said once: standing outside the band says it holds for every case
    expect(html.replace(/<[^>]+>/g, "")).not.toContain(feeDeal.cases.onceLead.replace("{any}", feeDeal.cases.any.portfolioSize ?? ""));
  });
  it("open the toolbox on every case from the add after them: its line names them all, no case drawn open, a part's amount asked once among them", () => {
    const d = custody();
    const fee = defined(d.fees[0], "d.fees has a first item");
    if (!hasCases(fee)) throw new Error("custody has cases");
    const target = { fee: fee.id, cases: fee.cases.map((c) => c.id), along: 1 };
    const box = text(createElement(ToolboxColumn, { view: defined(casesToolbox(readDealFor(d, data.kinds, TODAY), target), "casesToolbox gives a value for these arguments"), fee, sheet: false, product: d.kind, fill: null, line: null, folded: false, onFold: () => {}, held: null, onCard: () => {}, onLetGo: () => {}, onFee: () => {}, onStopBy: () => {}, onClose: () => {} }));
    expect(box).toContain(feeDeal.cases.addToAll);
    expect(box).not.toContain(dealCases.toolbox.target);
    // a charge is off, its group saying why
    expect(box).toContain(feeDeal.cases.casesOff.perCase);
    const html = markup(builderOf(d, fee.id, null, { target, ask: { part: "max", cases: target.cases, along: 1 } }));
    // no case open in place, and no case outlined: the toolbox's line names them all
    expect(html).not.toContain("data-open-case");
    expect(count(html, "outline-primary")).toBe(0);
    // the maximum's box once, in the row of the parts said once
    expect(count(html, `id="part-${fee.id}-max-across"`)).toBe(1);
    const row = html.slice(html.indexOf("data-every-case="), html.indexOf(feeDeal.cases.changesBy));
    expect(row).toContain(`id="part-${fee.id}-max-across"`);
  });
  it("go back into the cases once one of them holds the part otherwise", () => {
    const d = custody();
    const fee = defined(d.fees[0], "d.fees has a first item");
    if (!hasCases(fee)) throw new Error("custody has cases");
    defined(fee.cases[4], "4 is inside fee.cases").stages = [{ price: { form: "held", rate: typed(0.3), per: 12, every: 12, perSecurity: typed(7400) } }];
    const html = drawBuilder(d, null);
    expect(count(html, "data-every-cell=")).toBe(0);
    expect(count(html.replace(/<[^>]+>/g, ""), "4,000")).toBeGreaterThan(1);
  });
});

describe("what the reading states without computing", () => {
  it("says a third party's fee with no figure under the action's chart, after the fee's name", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15), third: {} } }] }];
    expect(drawReading(d)).toContain(`${feeName("trade")}${feeDeal.price.sep}${feeDeal.cases.stated.third}`);
  });
});

describe("the reading on screen", () => {
  it("reads the account: what an action costs, what holding costs, what changes and when, and that no fee has a cap", () => {
    const shown = drawReading(account());
    const r = feeDeal.read;
    expect(shown).toContain(r.action.kicker);
    expect(shown).toContain(r.held.kicker);
    expect(shown).toContain(r.timeline.kicker);
    expect(shown).toContain("שתי עמלות מתחילות אחרי תקופת פטור");
    expect(shown).toContain(r.periods.here);
    expect(shown).toContain("לעמלות שבעסקה לא נמצאה תקרה בחוק");
    // past the minimum, a trade costs the group's rate: the trade fee's 0.25% and the conversion's 0.2%
    expect(shown).toContain(`${r.action.below.falls}0.45%`);
  });
  it("offers the holding chart a tab per run of periods whose prices differ", () => {
    const html = markup(createElement(ReadingCards, { reading: readingOf(readDealFor(account(), data.kinds, TODAY), data.fx), saved: false, fx: data.fx }));
    expect(html).toContain(`aria-label="${feeDeal.read.held.periodsName}"`);
  });
  it("reads the provident fund: two periods with the rise to the cap, and the law rows", () => {
    const shown = drawReading(provident());
    expect(shown).toContain("עד התקרה");
    expect(shown).toContain("עמלה אחת מגיעה למקסימום שמותר לגבות");
  });
});

// ---------------------------------------------------------------- the reading's words, case by case

const w = feeDeal.read;

const deal = (fees: FeeDeal["fees"], extra: Partial<FeeDeal> = {}): FeeDeal => ({ id: "deal-x", name: "", kind: "brokerage-account", fees, ...extra });
const drawn = (d: FeeDeal, unitPrice: number | null = null) => text(createElement(ReadingCards, { reading: readingOf(readDealFor(d, data.kinds, TODAY), data.fx, unitPrice), saved: false, fx: data.fx }));
const held = (rate: number, extra = {}) => ({ price: { form: "held", rate: typed(rate), per: 12, every: 12, ...extra } }) as const;
const sum = (amount: number, extra = {}) => ({ price: { form: "sum", amount: typed(amount), every: 1, ...extra } }) as const;
const action = (rate: number, extra = {}) => ({ price: { form: "action", rate: typed(rate), ...extra } }) as const;

describe("an offset fee (§10.6, F-127)", () => {
  it("is said beside its fee under the holding chart in today's period, where it is charged, and the chart is not said to show a year without an action", () => {
    const shown = drawn(
      deal([
        { id: "fee-t", kind: "trade", stages: [action(0.1, { min: typed(5) })] },
        { id: "fee-f", kind: "fixed_period", stages: [sum(15, { offset: { kind: "trade" } })] },
        { id: "fee-c", kind: "custody", stages: [held(0.2)] },
      ] as FeeDeal["fees"]),
    );
    const holding = shown.slice(shown.indexOf(w.held.kicker));
    expect(holding).toContain(feeDeal.cases.stated.offset.tail);
    expect(shown).not.toContain("ולכן הגרף מראה שנה בלי");
  });
});

describe("a sale beside a purchase on one tab (F-112)", () => {
  const us = { readFor: [{ by: "what", is: "us" }] } as Partial<FeeDeal>;
  const trade = { id: "fee-t", kind: "trade", stages: [action(0.25, { min: typed(39), currency: "USD" })] } as FeeDeal["fees"][number];
  it("is said to cost the same where the conversion has no step: the sale converts what it sells as the purchase converts its cash", () => {
    expect(drawn(deal([trade, { id: "fee-x", kind: "fx", stages: [action(0.2)] }], us))).toContain(w.action.sameSale);
  });
  it("is not said to cost the same where the purchase's conversion is read in steps of what it buys", () => {
    const fx = {
      id: "fee-x",
      kind: "fx",
      by: [{ kind: "actionSize", unit: "USD", tops: [typed(10), typed(100)] }],
      cases: [
        { id: "x1", when: [0], stages: [{ price: { form: "free" } }] },
        { id: "x2", when: [1], stages: [action(0.085, { min: typed(3), currency: "USD" })] },
        { id: "x3", when: [2], stages: [action(0.17, { min: typed(6), currency: "USD" })] },
      ],
    } as FeeDeal["fees"][number];
    expect(drawn(deal([trade, fx], us))).not.toContain(w.action.sameSale);
  });
});

describe("a stretch the axis does not reach (F-112)", () => {
  it("is said in words under the chart, by the part that decides it", () => {
    const shown = drawn(
      deal([
        {
          id: "fee-t",
          kind: "trade",
          by: [{ kind: "actionSize", unit: "ILS", tops: [typed(50_000)] }],
          cases: [
            { id: "c0", when: [0], stages: [action(0.1, { flat: { amount: typed(4), upTo: typed(100) } })] },
            { id: "c1", when: [1], stages: [action(0.05)] },
          ],
        },
      ] as FeeDeal["fees"]),
    );
    expect(shown).toContain(`${w.action.under.upTo}100 ₪${w.action.under.sep}${String(w.action.part.flat)}${w.action.why.sep}4 ₪${w.action.why.decides}${w.action.under.end}`);
  });
});

describe("a maximum in the headline, beside other fees", () => {
  it("on an action, names the fee whose maximum it is and what it stops at, not that the maximum decides the cost", () => {
    const shown = drawn(deal([{ id: "fee-t", kind: "trade", stages: [action(0.1, { max: typed(50) })] }, { id: "fee-x", kind: "fx", stages: [action(0.2)] }] as FeeDeal["fees"], { readFor: [{ by: "what", is: "us" }] }));
    expect(shown).toContain(`${w.action.max.before}50,000 ₪${w.action.max.of}${feeName("trade")}${w.action.max.stops}50 ₪`);
    expect(shown).not.toContain(w.action.max.after);
  });
  it("on holding, names the fee whose maximum or minimum it is, and keeps the short words where the chart has one fee", () => {
    const custody = { id: "fee-c", kind: "custody", stages: [held(0.1, { max: typed(1000) })] } as FeeDeal["fees"][number];
    const two = drawn(deal([custody, { id: "fee-m", kind: "fund_management", stages: [held(0.1)] }] as FeeDeal["fees"]));
    expect(two).not.toContain(w.held.mark.maxStart.after);
    expect(two).toContain(w.held.mark.maxStart.named.split("{name}").at(-1) ?? w.held.mark.maxStart.named);
    expect(drawn(deal([custody]))).toContain(w.held.mark.maxStart.after);
  });
});

describe("one number on an action (charts.md)", () => {
  const dollars = deal([{ id: "fee-t", kind: "trade", stages: [{ price: { form: "perAction", amount: typed(11), currency: "USD" } }] }] as FeeDeal["fees"]);
  it("names a purchase and a sale where the tab is both, and the exchange rate a sum in dollars is worked out at", () => {
    const shown = drawn(dollars);
    expect(shown).toContain(`${String(w.action.oneNoun["trade:all"])}, בכל גודל`);
    expect(shown).toContain(w.chart.rate.one(feeDeal.panel.currencies.USD ?? "USD"));
  });
  it("rests on the rate it converts at", () => {
    const [view] = readingOf(readDealFor(dollars, data.kinds, TODAY), data.fx).panels.actions[0]?.views ?? [];
    expect(view && "one" in view && view.one.one?.value.computed_from?.inputs).toHaveProperty("deal:rate:USD");
  });
});

describe("a sum per unit on its lane (F-112)", () => {
  it("says it is for each unit", () => {
    const d = deal([{ id: "fee-t", kind: "trade", stages: [{ price: { form: "perUnit", amount: typed(0.005), min: typed(1), currency: "USD" } }] }] as FeeDeal["fees"], { readFor: [{ by: "what", is: "us" }] });
    expect(drawn(d, 100)).toContain(`0.005 $ ${feeDeal.price.perUnit}`);
  });
});

describe("a price per unit", () => {
  /** Interactive Brokers, IBKR Pro Fixed, US: 0.005 $ a unit, at least 1 $, at most 1% of the action; its conversion free. */
  const ib = (): FeeDeal => ({
    ...account(),
    fees: [
      { id: "fee-fx", kind: "fx", stages: [{ price: { form: "action", rate: typed(0) } }] },
      { id: "fee-trade", kind: "trade", stages: [{ price: { form: "perUnit", amount: typed(0.005), min: typed(1), cap: typed(1), currency: "USD" } }] },
    ],
  });
  it("asks the unit's price beside the chart, which waits for it", () => {
    const shown = drawReading(ib());
    expect(shown).toContain(feeDeal.read.chart.unitPrice);
    expect(shown).toContain(feeDeal.read.chart.unitWhy.replace("{name}", feeName("trade")));
  });
  it("puts the trade fee's card before the conversion's in their group, whatever order the deal holds them in", () => {
    const shown = drawBuilder(ib(), null);
    expect(shown.indexOf(feeName("trade"))).toBeLessThan(shown.indexOf(feeName("fx")));
  });
});

describe("a sum on the page", () => {
  const v = (value: number, unit: string, state: "computed" | "entered" | "sourced") => ({ value, unit, state, as_of: TODAY }) as unknown as Parameters<typeof sumDisplay>[0];
  const shown = (x: ReturnType<typeof v>) => sumDisplay(x)?.(x.value as number);
  it("the site works out shows in whole units of its currency, under ten with its cents; one typed shows as typed", () => {
    expect(shown(v(3529.41, "usd", "computed"))).toBe("3,529 $");
    expect(shown(v(1250.5, "eur", "computed"))).toBe("1,251 €");
    expect(shown(v(3.2, "usd", "computed"))).toBe("3.20 $");
    expect(shown(v(7, "usd", "entered"))).toBe("7 $");
    expect(shown(v(7.5, "usd", "entered"))).toBe("7.50 $");
    expect(shown(v(2400.4, "nis", "computed"))).toBe("2,400 ₪");
  });
  it("a flat price's sum shows whole, and a whole sum a price list prints shows without cents, as the list writes it", () => {
    const upTo = (x: ReturnType<typeof v>) => upToDisplay(x)(x.value as number) ?? formatValue(x.value, x.unit, x.state);
    expect(upTo(v(50, "usd", "entered"))).toBe("50 $");
    expect(upTo(v(8, "usd", "sourced"))).toBe("8 $");
    expect(upTo(v(35, "usd", "sourced"))).toBe("35 $");
    expect(upTo(v(9.9, "nis", "sourced"))).toBe("9.90 ₪");
  });
});

describe("a sum per action under a percent maximum", () => {
  it("marks where the maximum gives way to the sum, and draws one number where nothing varies", () => {
    const d = account();
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "perAction", amount: typed(11), cap: typed(2), currency: "USD" } }] }];
    expect(drawReading(d)).toContain("550 $");
    d.fees = [{ id: "fee-trade", kind: "trade", stages: [{ price: { form: "perAction", amount: typed(11), currency: "USD" } }] }];
    expect(drawReading(d)).not.toContain("550 $");
  });
});

describe("a fee read across sizes", () => {
  it("draws its steps as the parts of one lane, with a mark where the price changes", () => {
    const d = account();
    d.fees = [
      { id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15) } }] },
      {
        id: "fee-fx",
        kind: "fx",
        by: [{ kind: "actionSize", unit: "ILS", tops: [typed(100_000)] }],
        cases: [
          { id: "c1", when: [0], stages: [{ price: { form: "action", rate: typed(0.1) } }] },
          { id: "c2", when: [1], stages: [{ price: { form: "action", rate: typed(0.2) } }] },
        ],
      },
    ];
    const shown = drawReading(d);
    expect(count(shown, feeName("fx"))).toBeGreaterThan(0);
    expect(shown).toContain("0.1%");
    expect(shown).toContain("0.2%");
    expect(shown).toContain("100,000 ₪");
  });
});

describe("the workbench's closed fees and the fees to add", () => {
  it("a closed fee with a later price reads its sequence in its card: the first price, the line with the month the next starts, the next", () => {
    const html = markup(builderOf(account(), null));
    const card = html.slice(html.indexOf(feeName("fixed_period")));
    const shown = card.replace(/<[^>]+>/g, " ").replace(/[\u2066-\u2069\u200e\u200f]/g, "").replace(/\s+/g, " ");
    // the account fee: free, and from March 2027 10 ₪ a month
    const from = `${feeDeal.cases.parts.from.replace("־", "")}${fmt.date("2027-03")}`;
    expect(count(card, "data-when-rule")).toBeGreaterThan(0);
    expect(shown).not.toContain(`ו${from}`);
    expect(shown.indexOf(feeDeal.price.free)).toBeLessThan(shown.indexOf(from));
    expect(shown.indexOf(from)).toBeLessThan(shown.indexOf("10"));
    // the line says it all: no note of the change under or after the card
    expect(shown).not.toContain("מתחיל ב");
  });
  it("a rate a price list prints or the person typed shows with all its decimals", () => {
    const d = account();
    d.fees = [{ id: "fee-fx", kind: "fx", stages: [{ price: { form: "action", rate: typed(0.0875) } }] }];
    expect(text(builderOf(d, null))).toContain("0.0875%");
  });
  it("the palette offers each fee the deal can still take, with the heading of what it is charged on", () => {
    const d = account();
    const r = readDealFor(d, data.kinds, TODAY);
    const items = paletteItems(builder(r), r, defined(data.kinds.find((k) => k.id === d.kind), "the find over data.kinds matches an item"), false);
    expect(items.map((x) => x.id)).not.toContain("trade");
    for (const it of items) expect(Object.values(feeDeal.on)).toContain(it.line);
    expect(items.find((x) => x.id === "transfer_out")?.line).toBe(feeDeal.on["action:transfer_out"]);
  });
});

describe("a fee whose price is not given in the case the reading reads", () => {
  const blank = { v: 0, blank: true } as const;
  const priced = (): FeeDeal => ({
    id: "deal-u",
    name: "",
    kind: "brokerage-account",
    readFor: [{ by: "what", is: "tase" }, { by: "channel", is: "direct" }],
    fees: [
      {
        id: "fee-trade",
        kind: "trade",
        by: [{ kind: "what", values: ["tase", "makam"] }, { kind: "channel", values: ["direct", "branch"] }],
        cases: [
          { id: "c1", when: [["tase"], ["direct"]], stages: [{ price: { form: "perUnit", amount: blank, min: typed(39), max: typed(6900) } }] },
          { id: "c2", when: [["tase"], ["branch"]], stages: [{ price: { form: "action", rate: typed(0.64), min: typed(40) } }] },
          { id: "c3", when: [["makam"], "any"], stages: [{ price: { form: "action", rate: typed(0.1), min: typed(15) } }] },
        ],
      },
      { id: "fee-fx", kind: "fx", stages: [{ price: { form: "action", rate: typed(0.2) } }] },
    ],
  });
  const u = feeDeal.unpriced;
  it("draws the blank sum as an empty box with its sign before its words, and says under the cell what is missing", () => {
    const out = drawBuilder(priced(), null);
    expect(out).toMatch(/data-figure-blank=""[^>]*>₪<\/span>/);
    expect(out).toContain(u.line(defined(u.missing.unit, "u.missing.unit is set here")));
    expect(out).toContain("outline-dashed");
    expect(count(out, "data-figure-blank")).toBe(1);
  });
  it("says on its card that it is not worked out, in which case, with the way to it", () => {
    const words = text(builderOf(priced(), null));
    expect(words).toContain(`${String(u.label.f)}: ${u.noPrice("בניירות ערך בתל אביב, באינטרנט ובאפליקציה")} ${u.toCase}`);
    expect(words).not.toContain(feeDeal.builder.facts.noPrice);
  });
  it("names no case on the card of a fee with one price, its link to the price", () => {
    const slim: FeeDeal = { ...priced(), fees: [{ id: "fee-s", kind: "trade", stages: [{ price: { form: "perUnit", amount: blank } }] }] };
    expect(text(builderOf(slim, null))).toContain(`${String(u.label.f)}: ${u.noPrice(null)} ${u.toPrice}`);
  });
  it("keeps the action's tab in the reading, saying what is missing and where, with the button to enter it", () => {
    const r = readDealFor(priced(), data.kinds, TODAY);
    const words = text(createElement(ReadingCards, { reading: readingOf(r, data.fx), saved: false, fx: data.fx, left: leftOut(r), foreign: r.engine.foreign }));
    expect(words).toContain(u.tab(defined(feeDeal.read.action.tabs["trade:all"], "trade:all is inside feeDeal.read.action.tabs"), false));
    expect(words).toContain(u.feeLine("בעמלת קנייה ומכירה", defined(u.missing.unit, "u.missing.unit is set here"), "בניירות ערך בתל אביב, באינטרנט ובאפליקציה"));
    expect(words).toContain(defined(u.enter.unit, "u.enter.unit is set here"));
    expect(words).not.toContain(feeDeal.builder.facts.noPrice);
  });
});

describe("the card \"חינם\"", () => {
  /** A trade fee with two prices over time, each a percent of the action with a minimum, and a balance fee free throughout. */
  const deal = (): FeeDeal => ({
    ...account(),
    fees: [
      { id: "fee-trade", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.25), min: typed(15) }, until: "2027-01" }, { price: { form: "action", rate: typed(0.1), min: typed(10) } }] },
      { id: "fee-free", kind: "trade", stages: [{ price: { form: "free" }, until: "2027-01" }, { price: { form: "free" } }] },
    ],
  });
  /** A value that must be there, or the test fails saying so. */
  const got = <T,>(x: T | null | undefined): T => {
    if (x === null || x === undefined) throw new Error("a value the test needs is missing");
    return x;
  };
  const card = (feeId: string) => cardOf(got(toolbox(readDealFor(deal(), data.kinds, TODAY), feeId)), "free");

  it("stands in \"כמה גובים\", its places every price that charges something", () => {
    const box = got(toolbox(readDealFor(deal(), data.kinds, TODAY), "fee-trade"));
    const charge = got(box.groups.find((g) => g.parts.some((p) => p.id === "free")));
    expect(charge.head).toBe(feeDeal.cases.groups.charge);
    expect(card("fee-trade")).not.toHaveProperty("off");
    expect(card("fee-trade")).toMatchObject({ k: "part", places: [{ on: "price", side: "buy", k: 0 }, { on: "price", side: "buy", k: 1 }] });
  });

  it("is off where every price is free already, saying why", () => {
    expect(card("fee-free")).toMatchObject({ k: "part", used: false, off: feeDeal.cases.allFree, places: [] });
  });

  it("draws \"חינם\" on each price that charges, in place of its charge and its parts", () => {
    const d = deal();
    expect(partsDrawn(markup(builderOf(d, "fee-trade", null, null, holding(d, "fee-trade", "free"))))).toEqual(["+charge", "+charge"]);
  });

  it("makes the price it goes on free, its charge and its parts gone, kept for the undo, whose line says so: a tap holding it, then a tap or a drop at its place", () => {
    const d = deal();
    const fee = got(d.fees[0]);
    // the page's way: the card's tap holds it over its places, and a tap or a drop at one does there what the card does (`applyTool`),
    // its charge through the page's `changeForm` (`formStep`, with no undo kept)
    const step = tapStep(null, { fee: "fee-trade", case: null, card: "free" }, got(card("fee-trade")).places);
    expect(step).toMatchObject({ held: { card: "free" }, add: null });
    const at = { on: "price" as const, side: "buy" as const, k: 1 };
    const made: ReturnType<typeof formStep>[] = [];
    applyTool("free", fee, null, at, {
      onAsk: () => undefined,
      onPending: () => undefined,
      onCharge: (part, place) => void (place.on === "price" && made.push(formStep(d, null, "fee-trade", part, "fee-trade", null, { side: place.side, k: place.k }))),
      onPart: () => undefined,
    });
    const m = got(made[0]);
    const r = got("r" in m ? m.r : null);
    expect(got(r.deal.fees[0]).stages).toEqual([got(fee.stages)[0], { price: { form: "free" } }]);
    const f = feeDeal.cases.formChanged;
    expect(undoWords(got(r.undo), (x) => x.kind, data)).toBe(f.lost.replace("{parts}", got(f.parts.min)).replace("{verb}", f.one));
    expect(got(undo(r.deal, got(r.undo), "fee-trade")).deal).toEqual(d);
  });
});

describe("the fees read-only (the kit's ReadOnly: the indices page's terms view)", () => {
  // every house's latest price list, as a new deal fills from it: their tables, grids and slim fees
  const houses = data.houses.map((h) => dealFromTemplate(newDeal(ACCOUNT_KIND), `house:${h.id}`, data, TODAY)).filter((d): d is FeeDeal => !!d && d.fees.length > 0);
  it("the data has houses whose fees change by something, laid out as cases", () => {
    expect(houses.some((d) => d.fees.some(hasCases))).toBe(true);
  });
  it("shows each fee by its name, and every button left opens what a figure or a price rests on (its source, an open question): nothing opens a case, adds, moves or takes away", () => {
    for (const deal of houses) {
      const el = createElement(FeesColumn, { ...builderOf(deal, null).props, adding: null });
      const out = markup(createElement(ReadOnly, null, el));
      for (const f of deal.fees) expect(out, deal.id).toContain(feeName(f.kind, f.name));
      const labels = [...out.matchAll(/<button[^>]*>/g)].map((m) => /aria-label="([^"]*)"/.exec(m[0])?.[1] ?? m[0]);
      const other = labels.filter((l) => !l.endsWith(`, ${numbers.details}`) && l !== provenanceWords.idRef.question && l !== site.close);
      expect(other, deal.template?.name).toEqual([]);
      // the same fees, editable, offer their cases and their bins
      expect(markup(el)).toContain(feeDeal.panel.remove);
    }
  });
  it("the editor read-only opens no fee and offers no toolbox, palette, picker or menu, as the deal opens", () => {
    function Editor({ deal }: { readonly deal: FeeDeal }) {
      const ed = useDealEditor({ data, today: TODAY, saved: [], writable: false, first: deal, withReading: false, untitled: true, remember: false });
      return createElement("div", null, ed.columns(null), ed.picker, ed.menus, ed.footSheet);
    }
    for (const deal of houses.slice(0, 5)) {
      const out = markup(createElement(ReadOnly, null, createElement(Editor, { deal })));
      const labels = [...out.matchAll(/<button[^>]*>/g)].map((m) => /aria-label="([^"]*)"/.exec(m[0])?.[1] ?? m[0]);
      expect(labels.filter((l) => !l.endsWith(`, ${numbers.details}`) && l !== provenanceWords.idRef.question && l !== site.close), deal.template?.name).toEqual([]);
      expect(text(createElement(ReadOnly, null, createElement(Editor, { deal }))), deal.template?.name).not.toContain(dealCases.chosen);
    }
  });
});
