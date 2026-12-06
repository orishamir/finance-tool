// F-109 (D94) on the indices page: a fund bought in whole units where its record holds a unit price, by amount where the house's record
// says it sells the listing so, and the receipt's line for the cash that waits for a unit. The data's own unit prices and by-amount
// entries are set here, so the test holds whatever the records carry.
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { help, invest } from "../../copy";
import { buildInvest, indexById, knownIndices, pairCosts, type WayPrice } from "../../lib/invest";
import { withCustomEntries, type BuyAt, type CountryAnswer } from "../../lib/custom-entries";
import { asAnswered, fundFromDraft, draftOf } from "../../lib/typed-fund-fixtures";
import { PairReceipt } from "./receipt";
import { reasonText } from "./parts";
import { bundle, plan, html, lists, shown } from "./render-fixtures";
import { defined } from "@finance-tool/schema";

type Funds = typeof bundle.funds;
type Snaps = typeof bundle.snapshots;
const price = (value: number, unit: "usd" | "nis" = "usd") => ({ value, unit, source: { url: "https://www.ishares.com/uk/individual/en/products/253743/", title: "NAV", publisher: "BlackRock", strength: "institution" }, checked: "2026-11-10", effective_from: "2026-11-09", effective_to: null, tax_year: null, update_rule: "provider-set", rule_ids: [], state: "sourced" }) as never;
const source = { url: "https://www.inter-il.com/recurring-transfer/", title: "השקעה קבועה", checked: "2026-11-10", quote: "גם אם מדובר בחלק ממניה או תעודת סל, לפי הסכום" };
/** The bundle with these funds' unit prices (or none) and these houses' by-amount entries (or none). */
function withUnits(prices: Record<string, number | null>, byAmount: Record<string, readonly unknown[] | null>, inShekels: readonly string[] = []) {
  const funds = bundle.funds.map((f) => {
    if (!(f.id in prices)) return f;
    const { share_price: _, ...rest } = f;
    return prices[f.id] === null ? rest : { ...rest, share_price: price(defined(prices[f.id], "f.id is inside prices"), inShekels.includes(f.id) ? "nis" : "usd") };
  }) as Funds;
  const snapshots = bundle.snapshots.map((s) => {
    if (!(s.id in byAmount)) return s;
    const { by_amount: _, ...rest } = s;
    return byAmount[s.id] === null ? rest : { ...rest, by_amount: byAmount[s.id] };
  }) as Snaps;
  return { ...bundle, funds, snapshots };
}
const sp = defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments");
const fundsOf = (b: typeof bundle) => buildInvest({ bundle: b, index: sp, plan }).options.flatMap((o) => o.funds);
const at = (b: typeof bundle, fund: string, house: string) => defined(fundsOf(b).find((f) => f.rec.id === fund), "the find over fundsOf(b) matches an item").byHouse[house] as WayPrice;
const allIds = (b: typeof bundle) => b.funds.filter((f) => f.share_price).map((f) => f.id);
const noPrices = (b: typeof bundle) => Object.fromEntries(allIds(b).map((id) => [id, null]));
const noEntries = Object.fromEntries(bundle.snapshots.filter((s) => s.by_amount).map((s) => [s.id, null]));

describe("whole units on the indices page (F-109, D94)", () => {
  const bare = withUnits(noPrices(bundle), noEntries);
  // an Israeli ETF on the index at a unit of 2,500 ₪ (a foreign fund's Tel Aviv line has no price while its tax is open, F-04)
  const etfId = defined(fundsOf(bare).find((f) => f.option === "il-etf" && f.best), "the find over fundsOf(bare) matches an item").rec.id;
  const priced = withUnits({ ...noPrices(bundle), [etfId]: 2500, ie00b5bmr087: 814.9 }, noEntries, [etfId]);
  it("a fund with no unit price is priced by amount at every house, as before", () => {
    // on every index, so the count does not rest on which of one index's funds are ranked
    const w = knownIndices(bare).flatMap((i) => buildInvest({ bundle: bare, index: i, plan }).options.flatMap((o) => o.funds)).flatMap((f) => Object.values(f.byHouse)).filter((x): x is WayPrice => "valueN" in x);
    expect(w.length).toBeGreaterThan(100);
    expect(w.every((x) => x.units === null)).toBe(true);
  });
  it("an ETF in Tel Aviv buys whole units at a bank: 400 ₪ a month waits most months for a unit of more than 2,000 ₪", () => {
    const w = at(priced, etfId, "leumi");
    expect(w.units).not.toBeNull();
    expect(defined(w.units, "the test checked w.units is not null above").skipped * 2).toBeGreaterThan(defined(w.units, "the test checked w.units is not null above").monthly);
    // the figure moves: the waiting cash earns nothing, and an order placed every few months pays the bank's minimum commission once
    // where 400 ₪ orders paid it every month, so here more is left than by amount
    expect(w.valueN).toBeGreaterThan(at(bare, etfId, "leumi").valueN);
  });
  it("a house whose record says it sells the listing by amount buys as before; a list it does not publish changes nothing", () => {
    const byAll = withUnits({ ...noPrices(bundle), ie00b5bmr087: 814.9 }, { ...noEntries, "interactive-brokers": [{ venue: "europe", orders: "all", list_only: false, source }], excellence: [{ venue: "europe", orders: "all", list_only: true, source }] });
    expect(at(byAll, "ie00b5bmr087", "interactive-brokers").units).toBeNull();
    expect(at(byAll, "ie00b5bmr087", "interactive-brokers").valueN).toBeCloseTo(at(bare, "ie00b5bmr087", "interactive-brokers").valueN, 6);
    const ex = at(byAll, "ie00b5bmr087", "excellence");
    if ("valueN" in ex) expect(ex.units).not.toBeNull();
  });
  it("a recurring plan buys the monthly purchases by amount and the amount now in whole units", () => {
    const plan = withUnits({ ...noPrices(bundle), ie00b5bmr087: 814.9 }, { ...noEntries, "interactive-israel": [{ venue: "europe", orders: "recurring_plan", list_only: false, source }] });
    const w = at(plan, "ie00b5bmr087", "interactive-israel");
    expect(w.units?.monthly).toBe(240);
    expect(w.units?.skipped).toBe(0);
  });
  it("the receipt says why the cash waited, behind a \"?\" on its line in the total, and a fund with no unit price is marked on its row", () => {
    // with, built for the test, a second ETF on the index with no unit price (the priced one's twin under its own number), so a ranked
    // ETF with none is there whatever the records carry
    const base = priced.funds.find((f) => f.id === etfId);
    if (!base) throw new Error(`the ETF ${etfId} is in the bundle`);
    const { share_price: _, ...unpriced } = base;
    const twin = { ...unpriced, id: "9999902", names: { ...base.names, he: ["קרן סל תאומה לבדיקה"] }, identifiers: { ...base.identifiers, tase_number: "9999902" } };
    const withTwin = { ...priced, funds: [...priced.funds, twin] as Funds };
    const view = buildInvest({ bundle: withTwin, index: sp, plan });
    const accounts = html(createElement(PairReceipt, { view, bundle: withTwin, plan, pick: { house: "leumi", fund: etfId }, chosen: true, layout: "ticket" }));
    expect(accounts).toContain(help.markLabel.replace("{about}", invest.pair.waiting));
    const etf = view.options.find((o) => o.id === "il-etf")!.funds.find((f) => !f.reason && f.rec.id !== etfId)!;
    expect(etf.noUnitPrice).toBe(true);
    const funds = shown(lists(view, withTwin, plan, { house: "leumi", fund: etf.rec.id }, { today: priced.today }));
    expect(funds).toContain(invest.pair.unitPriceMissing);
    // the waiting cash is its own figure at a house that buys in whole units, apart from the account's fees and its remainder (F-109, F-91)
    const pc = defined(pairCosts({ bundle: priced, index: sp, plan, fundId: etfId, providerId: "leumi" }), "pairCosts gives a value for these arguments");
    expect(pc.units).not.toBeNull();
    expect(pc.waiting?.about).toBe(invest.pair.waitingAbout);
    expect(pc.remainder.about).toContain(invest.pair.remainder);
    expect(pc.accountFees + pc.waitingN).toBeCloseTo(pc.accountCost, 9);
    const byAmount = defined(pairCosts({ bundle: bare, index: sp, plan, fundId: etfId, providerId: "leumi" }), "pairCosts gives a value for these arguments");
    expect(byAmount.units).toBeNull();
    expect(byAmount.waiting).toBeNull();
    expect(byAmount.accountFees).toBe(byAmount.accountCost);
  });
  it("a fund the person typed and buys on an exchange has no price until its unit price is entered; a tracking fund is bought by amount without one", () => {
    // the panel's answers for a US fund bought in dollars, an Israeli ETF and an Israeli tracking fund
    const typed = (kind: string, buyAt: BuyAt, country: CountryAnswer) =>
      fundFromDraft(asAnswered({ ...draftOf(null, { buyAt, country }), buyAt, payout: "accumulating" as const, tracking: "physical" as const, hedged: false, name: kind, fixed: 0.1, variable: 0, trustee: 0 }), `custom-fund-${kind}`, "index-sp500", bundle.today);
    const b = withCustomEntries(bundle, [typed("abroad", "us-usd", "US"), typed("il-etf", "tase", "IL"), typed("il-tracking", "manager", "IL")], []);
    const view = buildInvest({ bundle: b, index: defined(indexById(b, "index-sp500"), "indexById gives a value for these arguments"), plan });
    const all = view.options.flatMap((o) => o.funds);
    const of = (kind: string) => defined(all.find((f) => f.rec.id === `custom-fund-${kind}`), "the find over all matches an item");
    for (const kind of ["abroad", "il-etf"]) {
      expect(of(kind).reason, kind).toEqual({ code: "unit-price-unknown" });
      expect(Object.values(of(kind).byHouse).some((x) => "valueN" in x), kind).toBe(false);
    }
    expect(of("il-tracking").reason).toBeUndefined();
    expect(of("il-tracking").noUnitPrice).toBe(false);
    // its row's word and its sheet's sentence say why it has no price
    expect(invest.lists.funds.whyCode["unit-price-unknown"]).toBeDefined();
    const reason = of("il-etf").reason;
    if (!reason) throw new Error("the typed ETF has a reason");
    expect(reasonText(reason, "etf_units")).toBe(invest.reasons.unitPriceUnknown);
  });
  it("a typed fund with its unit price runs in whole units as the collected record with that price does (F-109)", () => {
    // the Israeli ETF of the index at 2,500 ₪ a unit, and the same fund typed with its facts and its price in agorot
    const rec = priced.funds.find((f) => f.id === etfId);
    if (!rec) throw new Error(`${etfId} is in the priced data`);
    const fixed = (rec.fees.fixed_management?.value as number) ?? 0;
    const variable = (rec.fees.variable_management?.value as number) ?? 0;
    const trustee = (rec.fees.trustee?.value as number) ?? 0;
    const draft = { ...draftOf(null, { buyAt: "tase", country: "IL" }), buyAt: "tase" as const, payout: rec.distribution_policy, hedged: false, name: "typed", fixed, variable, trustee, tracking: rec.replication?.method ?? null, unitPrice: { value: 250_000, unit: "agorot" as const } };
    const f = fundFromDraft(asAnswered(draft), "custom-fund-units", "index-sp500", bundle.today);
    expect(f.unitPrice?.value).toBe(250_000);
    const b = withCustomEntries(priced, [f], []);
    const typedAt = at(b, "custom-fund-units", "leumi");
    const collectedAt = at(priced, etfId, "leumi");
    expect(typedAt.units).not.toBeNull();
    expect(typedAt.units).toEqual(collectedAt.units);
  });
});
