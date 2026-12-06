// The receipt, with its account and fund parts, rendered on the collected data (part of render.test.ts, which says why it is split).
import { asPercent, defined } from "@finance-tool/schema";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { feeDeal, help, invest, numbers } from "../../copy";
import { fmt } from "../../lib/format";
import { isCustomFund, withCustomEntries } from "../../lib/custom-entries";
import { addedIndex, asAnswered, withCent, fundFromDraft, draftOf, yearsLagging } from "../../lib/typed-fund-fixtures";
import { companyLinks } from "../../lib/institutions.server";
import { PairLists } from "./lists";
import { termsLeftOut } from "./deal-account";
import { asideLines, buildInvest, indexById, kindOf, pairCostsKept, pairRow, refOfCustom, type InvestView, allFunds } from "../../lib/invest";
import { receiptAmounts, receiptChain } from "../../lib/receipt";
import { ANCHOR, PairReceipt, PairStub, addedOf, fundDocName, inflationOf, leftOf, nominalOf, receiptFigures, receiptSays, taxOf } from "./receipt";
import { catchesOf, withoutParts, type CatchPlace } from "../provenance";
import { asideParts, labelsOf, pairVerdict, steadyOf } from "./pair";
import { pickOfHeadline } from "../../lib/pair-pick";
import { stretchesOf } from "../../lib/stretch";
import { bundle, plan, shown, html, inHost, nisIn, fundRow, t } from "./render-fixtures";
import { computed, entered, sumOf, type SiteValue } from "../../lib/value";
import type { IndicesBundle } from "../../lib/providers";
import type { GroupEntry, GroupPrice } from "@finance-tool/schema";
import { planOf } from "../../lib/receipt-fixtures";

const w = invest;
function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}
/** The figures the receipt writes, in its order, by their labels: the whole shekels a reader adds up. */
function lines(out: string): Record<string, number> {
  const got: Record<string, number> = {};
  const text = shown(out).replace(/[⁦-⁩‎‏]/g, "").replace(/ /g, " ");
  for (const label of [w.pair.paidIn, w.receipt.added, w.receipt.inflation, w.pair.taxLine, w.receipt.left]) {
    const at = text.indexOf(label);
    if (at >= 0) got[label] = nisIn(text.slice(at + label.length, at + label.length + 40));
  }
  return got;
}

describe("the receipt", () => {
  const view = buildInvest({ bundle, index: defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments"), plan });
  const pick = defined(pickOfHeadline(view), "pickOfHeadline gives a value for these arguments");
  it("its lines add up as a reader adds them, top to bottom to one total: the horizon's shekels, the tax among them, down to what is left there, then the inflation", () => {
    const out = html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false }));
    const pc = defined(pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house }), "pairCostsKept gives a value for these arguments");
    const ch = receiptChain(pc);
    const r = ch.nominal;
    const l = lines(out);
    expect(l[w.pair.paidIn]).toBe(r.paidIn);
    expect(l[w.receipt.added]).toBe(r.added);
    expect(l[w.receipt.inflation]).toBe(-ch.inflation);
    expect(l[w.pair.taxLine]).toBe(-r.tax);
    expect(l[w.receipt.left]).toBe(receiptAmounts(pc).left);
    expect(r.paidIn + r.added - r.account - r.waiting - r.fund - r.tax - ch.inflation).toBe(ch.left);
    // the order: the account, the fund and the tax before the inflation, the total last
    const text = shown(out);
    const order = [w.pair.paidIn, w.receipt.added, w.pair.who.account, w.pair.who.fund, w.pair.taxLine, w.receipt.inflation, w.receipt.left].map((x) => text.indexOf(x));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // nothing under the total: it is the receipt's last figure
    const after = text.slice(text.lastIndexOf(w.receipt.left) + w.receipt.left.length).replace(/[\u2066-\u2069]/g, "");
    expect([...after.matchAll(/[\d,]+ ₪/g)]).toHaveLength(1);
    expect(out).not.toContain('data-chart="share-bar"');
    // on paper the account's own lines are behind a tap on its name; the ticket shows them with their rate as the price list prints it
    expect(text).not.toContain(w.rate.per.trade);
    expect(shown(html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false, layout: "ticket" })))).toContain(w.rate.per.trade);
  });
  it("the trade line says the minimum where the run placed every monthly order at it: Interactive Brokers and Leumi on the S&P 500 at 400 ₪ a month", () => {
    for (const at of [{ house: "interactive-brokers", fund: "ie00b3ycgj38" }, { house: "leumi", fund: "5139282" }]) {
      const text = shown(html(createElement(PairReceipt, { view, bundle, plan, pick: at, chosen: true, layout: "ticket" })));
      expect(text, at.house).toContain(w.rate.monthlyBound.min.before);
      expect(text, at.house).toContain(w.rate.monthlyBound.min.all);
      expect(text, at.house).not.toContain(w.rate.monthlyBound.cap.before);
    }
  });
  it("a cap the price list does not say wins over its minimum is said as the site's reading of it (F-12): Excellence on a US fund on MSCI ACWI", () => {
    const index = indexById(bundle, "index-msci-acwi");
    if (!index) throw new Error("the MSCI ACWI index is in the collected data");
    const acwi = buildInvest({ bundle, index, plan });
    const text = shown(html(createElement(PairReceipt, { view: acwi, bundle, plan, pick: { house: "excellence", fund: "us-acwi" }, chosen: true, layout: "ticket" })));
    expect(text).toContain(w.rate.monthlyBound.cap.before);
    expect(text).toContain(feeDeal.cases.parts.notes.capRead);
  });
  it("the cap's note follows the record of the line priced (cap_over_min): Interactive Israel's says it, a bank's under BRK-67 does not", () => {
    // at 100 ₪ a month the cap sets every order's commission at both: Interactive Israel's 2% on a US fund, Leumi's on a Tel Aviv fund
    const small = { ...plan, monthly: 100, values: { ...plan.values, monthly: entered(100, "nis_per_month", t) } };
    const acwiIndex = indexById(bundle, "index-msci-acwi");
    const spIndex = indexById(bundle, "index-sp500");
    if (!acwiIndex || !spIndex) throw new Error("the MSCI ACWI and S&P 500 indices are in the collected data");
    const acwi = buildInvest({ bundle, index: acwiIndex, plan: small });
    const ii = shown(html(createElement(PairReceipt, { view: acwi, bundle, plan: small, pick: { house: "interactive-israel", fund: "us-acwi" }, chosen: true, layout: "ticket" })));
    expect(ii).toContain(w.rate.monthlyBound.cap.before);
    expect(ii).toContain(feeDeal.cases.parts.notes.capRead);
    const sp = buildInvest({ bundle, index: spIndex, plan: small });
    const leumi = shown(html(createElement(PairReceipt, { view: sp, bundle, plan: small, pick: { house: "leumi", fund: "5139282" }, chosen: true, layout: "ticket" })));
    expect(leumi).toContain(w.rate.monthlyBound.cap.before);
    expect(leumi).not.toContain(feeDeal.cases.parts.notes.capRead);
  });
  it("carries no verdict of its own: the headline above the lists says it, for the page's pair and for a pick that is not the cheapest", () => {
    const own = shown(html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false })));
    for (const said of [w.pair.cheapestStar, w.pair.yours]) expect(own).not.toContain(said);
    const leumi = { house: "leumi", fund: pick.fund };
    const v = pairVerdict(view, bundle, plan, leumi, true);
    expect(v.onBest || v.tied).toBe(false);
    const out = html(createElement(PairReceipt, { view, bundle, plan, pick: leumi, chosen: true }));
    expect(shown(out)).not.toContain(w.pair.moreIfCheapest);
    expect(out).not.toContain("border-primary");
  });
  it("on the ticket the fund's fees are rows under its line, each by its whole name, as the account's are", () => {
    const raw = html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false, layout: "ticket" }));
    const out = shown(raw);
    const names = w.receipt.fundFees;
    const at = [names.fixed, names.variable, names.trustee].map((n) => out.indexOf(n));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(raw).toContain("border-chart-by-fund");
  });
  it("on the ticket, after the fund's fees, what else its line charges, each row's rate as the run charges it, % a year: its tax and gap together where its years against the net index are its whole cost (F-133 (b)), else the tax inside it (A-11) and its lag (A-07)", () => {
    /** The ticket's text and the run of a fund at the first house that prices it. */
    const ticketOf = (b: IndicesBundle, index: NonNullable<ReturnType<typeof indexById>>, fund: string) => {
      const v = buildInvest({ bundle: b, index, plan });
      const f = allFunds(v).find((x) => x.rec.id === fund);
      const house = f && Object.keys(f.byHouse).find((h) => "valueN" in (f.byHouse[h] ?? {}));
      if (!house) throw new Error(`${fund} is priced on ${index.id}`);
      const run = pairRow({ bundle: b, index, plan, fundId: fund, providerId: house, fxChange: asPercent(0) })?.run;
      if (!run) throw new Error(`${fund}'s run`);
      return { text: shown(html(createElement(PairReceipt, { view: v, bundle: b, plan, pick: { house, fund }, chosen: true, layout: "ticket" }))).replace(/[\u2066-\u2069]/g, ""), run };
    };
    /** What a row says after its label, up to the next row. */
    const after = (text: string, label: string) => {
      const at = text.indexOf(label);
      if (at < 0) throw new Error(`no row ${label}`);
      return text.slice(at + label.length, at + label.length + 30);
    };
    /** A rate of the run, a fraction a year, as the receipt writes it: % to the thousandth. */
    const asShown = (x: number) => fmt.pctNonZero(Math.round(x * 100 * 1000) / 1000);
    const b = w.receipt.beyondFees;
    const sp = must(indexById(bundle, "index-sp500"), "the S&P 500");
    // an Irish fund with years against S&P's net index: its fee, then one row of its tax and gap together, the run's A-07 with A-11 0
    const years = ticketOf(bundle, sp, "ie00b5bmr087");
    const rec = must(bundle.funds.find((f) => f.id === "ie00b5bmr087"), "the Irish fund");
    const fee = rec.fees.fixed_management?.value;
    if (typeof fee !== "number") throw new Error("the Irish fund's fixed fee is collected");
    expect(after(years.text, w.receipt.fundFees.fixed).startsWith(fmt.pctNonZero(fee))).toBe(true);
    expect(years.text.indexOf(b.together.years)).toBeGreaterThan(years.text.indexOf(w.receipt.fundFees.fixed));
    expect(years.run.detail.insideTax ?? 0).toBe(0);
    expect(after(years.text, b.together.years).startsWith(asShown(years.run.detail.trackingGap ?? 0))).toBe(true);
    expect(years.text).not.toContain(b.tax);
    // the S&P 500's mixed fund with no years runs at the cautious end of the tax inside it (F-107): its row, after its trustee's fee, and no
    // row together
    const mixed = ticketOf(bundle, sp, "1218916");
    expect(mixed.text.indexOf(b.tax)).toBeGreaterThan(mixed.text.indexOf(w.receipt.fundFees.trustee));
    expect(after(mixed.text, b.tax).startsWith(asShown(mixed.run.detail.insideTax ?? 0))).toBe(true);
    expect(mixed.text).not.toContain(b.together.years);
    // an index the person added, with its four years: a fund measured by its own years against them has its tax inside its lag (F-133 (c)),
    // one row, the run's whole A-07, and no row of the tax apart
    const t0 = bundle.today;
    const added = addedIndex("custom-eu", "custom-eu", t0);
    const addedYears = must(added.years, "the added index's years");
    const typed = fundFromDraft({ ...withCent({ ...draftOf(null, { buyAt: "europe-eur", country: "IE" }, false, addedYears), buyAt: "europe-eur" as const }), name: "על המדד", fixed: 0.12, payout: "accumulating" as const, hedged: false, years: yearsLagging(addedYears, 0.3) }, "custom-fund-on-added", added.id, t0, null, addedYears);
    const data = withCustomEntries(bundle, [typed], [added]);
    const lag = ticketOf(data, refOfCustom(added), typed.id);
    expect(lag.run.detail.insideTax ?? 0).toBe(0);
    expect(lag.run.detail.trackingGap ?? 0).toBeGreaterThan(0);
    expect(lag.text).not.toContain(b.tax);
    expect(after(lag.text, b.lag(false)).startsWith(asShown(lag.run.detail.trackingGap ?? 0))).toBe(true);
  });
  it("under the total a line says the dollar is assumed to hold still only where the figure rests on the dollar, and the total has no mark", () => {
    const steady = `${w.pair.steadyIn(invest.currencies.USD ?? "")}.`;
    const leftMark = `aria-label="${help.noteLabel.replace("{about}", w.receipt.left)}"`;
    const sp = html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false }));
    expect(shown(sp)).toContain(steady);
    expect(sp).not.toContain(leftMark);
    expect(steadyOf(view, bundle, pick.fund)).toBe(w.pair.steadyIn(invest.currencies.USD ?? ""));
    const ta = buildInvest({ bundle, index: defined(indexById(bundle, "index-ta125"), "indexById gives a value for these arguments"), plan });
    const p = defined(pickOfHeadline(ta), "pickOfHeadline gives a value for these arguments");
    const out = html(createElement(PairReceipt, { view: ta, bundle, plan, pick: p, chosen: false }));
    expect(shown(out)).not.toContain(steady);
  });
  it("the run's index at the horizon and its deposits as paid are F-03's and F-05's, which take the chain to the horizon's shekels", () => {
    const pc = pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house });
    if (!pc) throw new Error("the page's own pair is priced");
    // 2% a year over 20 years: I_T = 1.02^20 (F-02, F-03), and each monthly deposit rises with the index of its month (F-05, A-04)
    const months = 12 * plan.years;
    expect(pc.index.value as number).toBeCloseTo(1.02 ** plan.years, 9);
    let paid = plan.amountNow;
    for (let m = 1; m <= months; m++) paid += plan.monthly * 1.02 ** (m / 12);
    expect(pc.paidInNominal.value as number).toBeCloseTo(paid, 4);
    // a line in the horizon's shekels is its figure in today's money times I_T, and its sheet lists both
    const tax = nominalOf(pc, pc.tax, "x", t);
    expect(tax.value as number).toBeCloseTo((pc.tax.value as number) * 1.02 ** plan.years, 6);
    expect(Object.keys(tax.computed_from?.inputs ?? {})).toEqual([w.receipt.nominal.today, w.pair.indexInput]);
  });
  it("the total's sheet adds the deposits in today's money (F-106) and the gain, and the tax line is the tax in today's money times I_T, whose sheet says it holds the surtax", () => {
    const pc = pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house });
    if (!pc) throw new Error("the page's own pair is priced");
    const left = leftOf(pc, t);
    const inputs = left.computed_from?.inputs as Record<string, SiteValue>;
    expect(Object.keys(inputs)).toEqual([w.receipt.paidInToday, w.receipt.gain]);
    expect(inputs[w.receipt.paidInToday]?.computed_from?.formula).toBe("F-106");
    // 6,000 now and 400 a month for 20 years, in today's money: the deposits as entered (F-106)
    expect(inputs[w.receipt.paidInToday]?.value).toBe(6_000 + 400 * 12 * 20);
    expect(left.value).toBe(Math.round(pc.left.value as number));
    expect(taxOf(pc).about).toContain("מס נוסף");
    expect(taxOf(pc).value).toBe(pc.tax.value);
    // the tax in today's money says so, on a fund that pays out too
    for (const distributes of [false, true]) {
      const about = taxOf({ ...pc, distributes }).about;
      expect(about, `distributes: ${distributes}`).toContain("בהתחשב באינפלציה");
      expect(about).toBe(distributes ? w.receipt.taxSheet.payouts : w.receipt.taxSheet.sale);
    }
    // the tax line shows it in the horizon's shekels, as every cost (F-129): its sheet lists the tax in today's money and I_T
    const line = receiptFigures(pc, w.pair.taxLine, t).tax;
    expect(line.computed_from?.formula).toBe("F-129");
    expect(line.about).toBe(w.receipt.nominal.about(w.pair.taxLine));
    expect(line.value as number).toBeCloseTo((pc.tax.value as number) * 1.02 ** plan.years, 6);
    const lineInputs = line.computed_from?.inputs as Record<string, SiteValue>;
    expect(Object.keys(lineInputs)).toEqual([w.receipt.nominal.today, w.pair.indexInput]);
    expect(lineInputs[w.receipt.nominal.today]?.about).toBe(taxOf(pc).about);
  });
  it("the inflation's sheet is the line's own, what is left in both moneys as written, on every plan; the future-shekel one is the sum of the lines above it (F-129)", () => {
    for (const years of [1, 3, 7, 10, 20, 33]) for (const monthly of [0, 250, 1_234]) {
      const p = planOf(t, { years, monthly, returnPct: 7 });
      const pc = pairCostsKept({ bundle, index: view.index, plan: p, fundId: pick.fund, providerId: pick.house });
      if (!pc) continue;
      const ch = receiptChain(pc);
      const infl = inflationOf(pc, ch, w.pair.taxLine, t);
      const inputs = infl.computed_from?.inputs as Record<string, SiteValue>;
      expect(infl.value, `${years} years, ${monthly} a month`).toBe(ch.inflation);
      const nominal = inputs[w.receipt.leftNominal.about];
      expect(nominal?.value).toBe(ch.nominal.left);
      expect(nominal?.computed_from?.formula).toBe("F-129");
      expect(nominal?.lead).toBe(w.receipt.leftNominal.lead);
      // its sheet lists the lines above it as written: the deposits and the index's addition less the costs and the tax
      const above = nominal?.computed_from?.inputs as Record<string, SiteValue>;
      expect(Object.keys(above)).toContain(w.pair.taxLine);
      const [paid = 0, added = 0, ...costs] = Object.values(above).map((x) => x.value as number);
      expect(paid + added - costs.reduce((a, x) => a + x, 0)).toBe(ch.nominal.left);
      expect(inputs[w.receipt.leftAbout]?.value).toBe(ch.left);
      expect(leftOf(pc, t).value).toBe(ch.left);
    }
  });
  it("its words about prices hold when they fall: a negative inflation gives back on its line, and no sheet says prices rise", () => {
    for (const words of [w.receipt.inflationLead, w.pair.indexAbout, w.pair.indexInput, w.receipt.addedLead]) expect(words).not.toMatch(/פחות|יעלו|עולים|עליית/);
    const p = { ...plan, inflation: -0.01, values: { ...plan.values, inflation: entered(-1, "pct_per_year", t) } };
    const v = buildInvest({ bundle, index: view.index, plan: p });
    const pc = pairCostsKept({ bundle, index: v.index, plan: p, fundId: pick.fund, providerId: pick.house });
    if (!pc) throw new Error("the page's own pair is priced");
    const r = receiptChain(pc);
    expect(r.inflation).toBeLessThan(0);
    const text = shown(html(createElement(PairReceipt, { view: v, bundle, plan: p, pick, chosen: false }))).replace(/[\u2066-\u2069]/g, "");
    expect(text).toContain(`${w.receipt.inflation}+${Math.abs(r.inflation).toLocaleString("en-US")}`);
  });
  it("what the index added keeps its label as its title and says in its sheet it is in the horizon's shekels (F-91)", () => {
    const pc = pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house });
    if (!pc) throw new Error("the page's own pair is priced");
    const added = addedOf(pc, t);
    expect(added.about).toBe(w.receipt.added);
    expect(added.lead).toBe(w.receipt.addedLead);
    expect(added.value).toBe(Math.round(pc.base * (pc.index.value as number)) - Math.round(pc.paidInNominal.value as number));
  });
  it("its inflation line is what is left in the horizon's shekels less the same in today's money, with no rate under it, and follows an entered one", () => {
    const at = (pct: number) => {
      const p = { ...plan, inflation: pct / 100, values: { ...plan.values, inflation: entered(pct, "pct_per_year", t) } };
      const v = buildInvest({ bundle, index: view.index, plan: p });
      const pc = pairCostsKept({ bundle, index: v.index, plan: p, fundId: pick.fund, providerId: pick.house });
      if (!pc) throw new Error("the page's own pair is priced");
      const text = shown(html(createElement(PairReceipt, { view: v, bundle, plan: p, pick, chosen: false }))).replace(/[\u2066-\u2069]/g, "");
      const ch = receiptChain(pc);
      return { text, pc, ch, inflation: inflationOf(pc, ch, w.pair.taxLine, t) };
    };
    const two = at(2), three = at(3.5);
    // the slider shows the rate; the receipt does not repeat it
    expect(two.text).not.toContain("2% בשנה");
    expect(three.text).not.toContain("3.5% בשנה");
    expect(two.inflation.computed_from?.formula).toBe("F-130");
    expect(two.inflation.value).toBe(two.ch.nominal.left - two.ch.left);
    // what is left in today's money times (I_T − 1), within the two roundings of what is left
    expect(Math.abs((two.inflation.value as number) - (two.pc.left.value as number) * ((two.pc.index.value as number) - 1))).toBeLessThan(1);
    // a higher inflation takes more on the way to today's money
    expect(three.inflation.value as number).toBeGreaterThan(two.inflation.value as number);
  });
});

describe("the receipt's account and fund parts", () => {
  const view = buildInvest({ bundle, index: defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments"), plan });
  const pick = defined(pickOfHeadline(view), "pickOfHeadline gives a value for these arguments");
  it("say when the account's price list was collected, and the fund's number, kind, labels and gap", () => {
    const out = shown(html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false, layout: "ticket" })));
    expect(out).not.toContain(w.shownPair(true).name);
    expect(out).toContain(w.chosen.collected);
    const fund = allFunds(view).find((f) => f.rec.id === pick.fund);
    if (!fund) throw new Error("the page's own pair has its fund");
    const follow = labelsOf(view, fund, bundle).filter((l) => l.family === "follow");
    expect(follow.length).toBeGreaterThan(0);
    for (const l of follow) expect(out).toContain(l.text);
    expect(out).toContain(w.typeTags[fund.option] ?? "a kind's tag");
    expect(out).toContain(w.kinds.gapHead.net);
    expect(out).toContain(w.chosen.number);
  });
});

describe("in whole units, the fees charged and the waiting cash apart (F-91, F-109)", () => {
  // the S&P 500 page's plan at a fall and at a rise; Interactive Brokers with the Irish fund buys whole units while its record is silent
  const pick = { house: "interactive-brokers", fund: "ie00b5bmr087" };
  for (const returnPct of [-5, 7]) {
    it(`at ${returnPct}%: the receipt writes the account's fees with a minus, and the waiting cash on its own line`, () => {
      const p = planOf(t, { years: 10, monthly: 500, returnPct });
      const view = buildInvest({ bundle, index: defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments"), plan: p });
      const pc = pairCostsKept({ bundle, index: view.index, plan: p, fundId: pick.fund, providerId: pick.house });
      // in whole units while the house's record says nothing of selling that listing by amount (F-109); a record that does moves the case
      expect(pc?.units, "the pair is no longer bought in whole units: pick another").toBeTruthy();
      // the receipt writes its costs in the shekels of the horizon; the card, in today's money
      if (!pc) return;
      const ch = receiptChain(pc);
      const r = ch.nominal;
      const bare = (x: string) => x.replace(/[⁦-⁩‎‏]/g, "").replace(/ /g, " ");
      for (const layout of ["paper", "ticket"] as const) {
        const out = bare(shown(html(createElement(PairReceipt, { view, bundle, plan: p, pick, chosen: true, layout }))));
        // the account's fees are taken: a minus, never the plus the waiting cash's gain made of them
        expect(r.account).toBeGreaterThan(0);
        expect(out).toContain(`−${r.account.toLocaleString("en-US")} ₪`);
        // the waiting cash: its own words and its own sign, a plus where the fund fell, a minus where it rose
        const at = out.indexOf(w.pair.waiting);
        expect(at).toBeGreaterThan(0);
        const sign = returnPct < 0 ? "+" : "−";
        expect(out.slice(at, at + 60)).toContain(`${sign}${Math.abs(r.waiting).toLocaleString("en-US")} ₪`);
        // why it waited: behind a "?" on its own line among the lines that add up to the total,
        // never a line of words under it
        if (layout === "ticket") {
          const raw = html(createElement(PairReceipt, { view, bundle, plan: p, pick, chosen: true, layout }));
          expect(raw).toContain(help.markLabel.replace("{about}", w.pair.waiting));
          expect(out).not.toContain(w.pair.waitingWhy.fell);
          expect(out).not.toContain(w.pair.waitingWhy.rose);
          // written once: not again beside the account's fees, which it is not among
          expect(out.split(w.pair.waiting).length - 1).toBe(1);
        }
        // the waiting cash is among the lines that add up to the total
        expect(r.paidIn + r.added - r.account - r.waiting - r.fund - r.tax - ch.inflation).toBe(ch.left);
        expect(lines(out)[w.receipt.left]).toBe(ch.left);
      }
    });
  }
});

/** What a test needs to be there, or the reason it is missing. */
function need<T>(x: T | null | undefined, what: string): T {
  if (x === null || x === undefined) throw new Error(`missing: ${what}`);
  return x;
}

describe("the receipt's fund part marks a fund the person typed (D44, D7)", () => {
  // on the TA-125, an index in shekels, a typed Israeli fund takes the CPI (F-04): it is ranked on the default plan
  const index = need(indexById(bundle, "index-ta125"), "the TA-125");
  const headline = need(pickOfHeadline(buildInvest({ bundle, index, plan })), "the page's own pair");
  const house = headline.house;
  const name = "קרן משלי";
  const typed = fundFromDraft(asAnswered({ ...draftOf(null, { buyAt: "manager", country: "IL" }), buyAt: "manager" as const, payout: "accumulating" as const, tracking: "physical" as const, hedged: false, name, fixed: 0.1, variable: 0, trustee: 0 }), "custom-fund-mine", "index-ta125", t);
  const b = withCustomEntries(bundle, [typed], []);
  const view = buildInvest({ bundle: b, index, plan });
  /** The ticket's fund part: what follows its label, the ticket's last part. */
  const fundPart = (fund: string) => {
    const out = html(createElement(PairReceipt, { view, bundle: b, plan, pick: { house, fund }, chosen: true, layout: "ticket" }));
    return out.slice(out.lastIndexOf(`>${w.receipt.parts.fund}</span>`));
  };
  it("its name in the entered ink, where a collected fund's part has none; neither part carries an entered tag", () => {
    expect(allFunds(view).find((f) => f.rec.id === typed.id)?.byHouse[house]).toHaveProperty("valueN");
    const mine = fundPart(typed.id);
    expect(mine).toMatch(new RegExp(`<bdi[^>]*class="text-entered"[^>]*>${name}</bdi>`));
    expect(shown(mine)).not.toContain(numbers.legend.entered);
    const collected = fundPart(headline.fund);
    expect(collected).not.toContain("text-entered");
    expect(shown(collected)).not.toContain(numbers.legend.entered);
  });
});

describe("a house with customer-group prices is priced at its general price (D43)", () => {
  const index = need(indexById(bundle, "index-sp500"), "the S&P 500");
  const view = buildInvest({ bundle, index, plan });
  const pick = need(pickOfHeadline(view), "the page's own pair");
  const costsOf = (b: IndicesBundle) => need(pairCostsKept({ bundle: b, index, plan, fundId: pick.fund, providerId: pick.house }), "the pair's costs");
  // a fixed group planted on the headline house: every securities fee free, its words naming fund units, a value the run could read
  const source = { url: "https://example.org/group-annex.pdf", title: "planted annex", quote: "פטור" };
  const free = (fee: GroupPrice["fee"]): GroupPrice => ({ fee, price_he: "פטור", value: { exempt: true }, holdings_he: "יחידות קרנות", names_fund: true, source });
  const planted: GroupEntry = {
    kind: "young", name_he: "planted group", who_he: "planted who", who_source: source, ends_printed: false, ends_he: "planted end",
    prices: (["trade_israel", "trade_abroad", "custody_israel", "custody_abroad"] as const).map(free),
    who_short_he: "planted short", cheaper_he: "planted cheaper",
  };
  const withGroup: IndicesBundle = {
    ...bundle,
    snapshots: bundle.snapshots.map((s) => (s.id === pick.house ? { ...s, groups: { state: "prices", note: "planted", read: [{ url: source.url, title: source.title }], entries: [planted] } } : s)),
  };
  const valueAt = (v: InvestView) => { const at = allFunds(v).find((f) => f.rec.id === pick.fund)?.byHouse[pick.house]; return at && "valueN" in at ? at.valueN : null; };
  it("the house charges something at its general price, so a free group's price would change its figure", () => {
    expect(receiptAmounts(costsOf(bundle)).account).toBeGreaterThan(0);
  });
  it("the planted group changes neither the house's figure nor the receipt's, and the receipt and the lists name no group", () => {
    const grouped = buildInvest({ bundle: withGroup, index, plan });
    expect(valueAt(view)).not.toBeNull();
    expect(valueAt(grouped)).toBe(valueAt(view));
    const pc = costsOf(withGroup);
    expect(receiptAmounts(pc).left).toBe(receiptAmounts(costsOf(bundle)).left);
    const receipt = html(createElement(PairReceipt, { view: grouped, bundle: withGroup, plan, pick, chosen: true, layout: "ticket" }));
    expect(lines(receipt)[w.receipt.left]).toBe(receiptAmounts(pc).left);
    const out = shown(receipt) + shown(html(createElement(PairLists, { view: grouped, bundle: withGroup, plan, livePlan: plan, today: t, pick, chosen: true, onPick: () => undefined, moved: null })));
    for (const word of [planted.name_he, planted.who_short_he, planted.cheaper_he]) expect(out).not.toContain(need(word, "a planted word"));
  });
  // every house whose record prints group prices and that prices a fund on the index, at its cheapest fund
  const withGroups = view.providers.flatMap((p) => {
    const snap = bundle.snapshots.find((s) => s.id === p.id);
    const best = view.houses.find((h) => h.provider.id === p.id)?.best;
    return snap?.groups?.state === "prices" && best ? [{ house: p.id, fund: best.fund.rec.id, entries: snap.groups.entries, tariff: snap.tariff.url }] : [];
  });
  it("the data has such a house", () => expect(withGroups.length).toBeGreaterThan(0));
  for (const g of withGroups) {
    it(`${g.house}: its price list in the account part, and no group named in the receipt or the lists`, () => {
      const at = { house: g.house, fund: g.fund };
      const receipt = html(createElement(PairReceipt, { view, bundle, plan, pick: at, chosen: true, layout: "ticket" }));
      expect(receipt).toContain(g.tariff.replace(/&/g, "&amp;"));
      const out = shown(receipt) + shown(html(createElement(PairLists, { view, bundle, plan, livePlan: plan, today: t, pick: at, chosen: true, onPick: () => undefined, moved: null })));
      for (const e of g.entries) {
        expect(out).not.toContain(e.name_he);
        if (e.who_short_he) expect(out).not.toContain(e.who_short_he);
      }
    });
  }
});

describe("a standing order's price the figure leaves out, under the lists (D41, D56)", () => {
  const index = defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments");
  const view = buildInvest({ bundle, index, plan });
  // every house and fund whose price leaves out a standing order's price its list prints
  const ways = view.houses.flatMap((h) => {
    const snap = bundle.snapshots.find((s) => s.id === h.provider.id);
    return h.entries.flatMap((e) => (e.price && asideLines(snap, e.price.aside).length > 0 ? [{ house: h.provider.id, short: h.provider.short, fund: e.fund.rec.id, lines: asideLines(snap, e.price.aside) }] : []));
  });
  it("the data has such a price", () => expect(ways.length).toBeGreaterThan(0));
  const first = ways[0];
  if (!first) return;
  it("no line under the lists names it; the account's terms, which the button beside its name opens, lead with it", () => {
    const out = html(inHost(createElement(PairLists, { view, bundle, plan, livePlan: plan, today: t, pick: { house: first.house, fund: first.fund }, chosen: true, onPick: () => undefined, moved: null })));
    expect(shown(out)).not.toContain(w.lists.otherPriceWords);
    const fund = allFunds(view).find((f) => f.rec.id === first.fund);
    expect(termsLeftOut(bundle.snapshots.find((s) => s.id === first.house), fund?.byHouse[first.house])?.changes[0]?.head).toBe(w.lists.otherPriceWords);
    expect(out).toContain(`aria-label="${w.dealAccount.terms.title(first.short)}"`);
  });
  it("its sheet holds the printed price with the price list it is printed in, and the record's reason with its document", () => {
    const parts = asideParts(first.lines);
    for (const l of first.lines) {
      const rate = parts.find((p) => p.doc?.href.startsWith(l.rate.source.url) && p.text.includes(String(l.rate.value)));
      expect(rate, l.id).toBeTruthy();
      const why = parts.find((p) => p.text === l.not_ranked.reason_he);
      expect(why?.doc?.href.startsWith(l.not_ranked.source.url), l.id).toBe(true);
    }
  });
  it("its minimum opens the place it is printed, and a price two lines print alike is said once", () => {
    const l = need(first.lines[0], "a left-out line");
    // fixed figures over the record's line: a rate on one page, its minimum on another
    const rateAt = { ...l.rate.source, url: "https://example.org/list.pdf", page: 3 };
    const line = { ...l, rate: { ...l.rate, value: 0.2, unit: "pct_of_trade" as const, source: rateAt }, min: { ...l.rate, value: 7, unit: "nis_per_trade" as const, source: { ...rateAt, page: 9 } } };
    const parts = asideParts([line, { ...line, id: `${line.id}-again` }]);
    const min = parts.filter((p) => p.text.includes(fmt.nis(7)));
    expect(min).toHaveLength(1);
    expect(min[0]?.doc?.href).toBe("https://example.org/list.pdf#page=9");
    const rate = parts.filter((p) => p.text.includes(fmt.pct(0.2)));
    expect(rate).toHaveLength(1);
    expect(rate[0]?.doc?.href).toBe("https://example.org/list.pdf#page=3");
    // with both on one page, one sentence says both and opens that page
    const one = asideParts([{ ...line, min: { ...line.min, source: rateAt } }]).filter((p) => p.text.includes(fmt.pct(0.2)));
    expect(one).toHaveLength(1);
    expect(one[0]?.text).toContain(fmt.nis(7));
    expect(one[0]?.doc?.href).toBe("https://example.org/list.pdf#page=3");
  });
  it("a house whose only other price is a group's says nothing of it under the lists", () => {
    const groupOnly = view.houses.find((h) => {
      const snap = bundle.snapshots.find((s) => s.id === h.provider.id);
      return snap?.groups?.state === "prices" && h.best && asideLines(snap, h.best.price?.aside ?? []).length === 0;
    });
    expect(groupOnly).toBeTruthy();
    if (!groupOnly?.best) return;
    const out = html(createElement(PairLists, { view, bundle, plan, livePlan: plan, today: t, pick: { house: groupOnly.provider.id, fund: groupOnly.best.fund.rec.id }, chosen: true, onPick: () => undefined, moved: null }));
    expect(shown(out)).not.toContain(w.lists.otherPriceWords);
  });
});

describe("the lists beside the receipt", () => {
  const view = buildInvest({ bundle, index: defined(indexById(bundle, "index-sp500"), "indexById gives a value for these arguments"), plan });
  const pick = defined(pickOfHeadline(view), "pickOfHeadline gives a value for these arguments");
  const props = { view, bundle, plan, livePlan: plan, today: t, pick, chosen: false, onPick: () => undefined, moved: null };
  it("a row is one line: the name and one figure, no fee bar and no fees column, and the column's head names the figure", () => {
    const out = html(createElement(PairLists, props));
    expect(out).not.toContain('data-chart="cost-stack"');
    const from = out.indexOf('aria-checked="true"');
    expect(from).toBeGreaterThan(0);
    expect(shown(out)).toContain(w.lists.accounts.head);
    // no star and no open-question line on any row
    expect(shown(out)).not.toContain("*");
  });
  it("the accounts are sorted by what is left with their cheapest fund, each with its stretch on one scale", () => {
    const out = html(createElement(PairLists, props));
    const funds = allFunds(view);
    const mine = kindOf(defined(funds.find((f) => f.rec.id === pick.fund), "the find over funds matches an item").rec);
    const houses = view.providers.map((p) => p.id);
    // the chosen fund's kind only, ranked pairs only (D104)
    const stretches = stretchesOf(funds.filter((f) => kindOf(f.rec) === mine), houses);
    const order = stretches.map((s) => ({ s, at: out.indexOf(`data-pick-key="${s.house}"`) })).filter((x) => x.at > 0).sort((a, b) => a.at - b.at);
    expect(order.length).toBeGreaterThan(2);
    for (let i = 1; i < order.length; i++) expect(defined(order[i - 1], "i - 1 is inside order").s.best).toBeGreaterThanOrEqual(defined(order[i], "i is inside order").s.best);
    // an account not chosen says its best in whole shekels, with no word before it: the column's head says it is with the cheapest fund there
    const second = defined(order.find((x) => x.s.house !== pick.house), "the find over order matches an item");
    const row = fundRow(out, second.s.house).replace(/[\u2066-\u2069\u200e\u200f]/g, "").replace(/\u00a0/g, " ");
    const best = defined(funds.find((f) => f.rec.id === second.s.bestFund), "the find over funds matches an item").byHouse[second.s.house] as { value: unknown; valueN: number };
    expect(row).not.toContain("עד");
    expect(row).toContain(`${Math.round(best.valueN).toLocaleString("en-US")} ₪`);
    expect((out.match(/data-stretch-bar=""/g) ?? []).length).toBeGreaterThanOrEqual(order.length);
  });
  it("on a wide screen the ruler stands between the two lists, with no small bars on the funds and a spot for each ranked fund", () => {
    const out = html(createElement(PairLists, { ...props, ruler: true }));
    const at = (name: string) => out.indexOf(`data-anchor="${name}"`);
    expect(at(ANCHOR.accounts)).toBeGreaterThan(0);
    expect(at(ANCHOR.accounts)).toBeLessThan(at(ANCHOR.funds));
    const priced = allFunds(view).filter((f) => { const a = f.byHouse[pick.house]; return !!a && "valueN" in a; }).length;
    expect((out.match(/data-spot-dot=""/g) ?? []).length).toBe(priced);
    // the ruler has no title over it (2026-11-24)
    expect(shown(out)).not.toContain("כמה נשאר לכם בסוף");
  });
  it("on an index with both kinds, the stretch counts the chosen fund's kind only: a hedged fund sets no account's stretch (D28)", () => {
    const funds = allFunds(view);
    const mine = kindOf(defined(funds.find((f) => f.rec.id === pick.fund), "the find over funds matches an item").rec);
    const ranked = (f: (typeof funds)[number]) => { const a = f.byHouse[pick.house]; return a && "valueN" in a ? a.valueN : null; };
    const kindValues = funds.filter((f) => kindOf(f.rec) === mine).map(ranked).filter((v): v is number => v !== null);
    const otherValues = funds.filter((f) => kindOf(f.rec) !== mine).map(ranked).filter((v): v is number => v !== null);
    expect(otherValues.length).toBeGreaterThan(0);
    // the other kind would lengthen the stretch: the data holds the case the rule is for
    expect(Math.min(...otherValues)).toBeLessThan(Math.min(...kindValues));
    // below 1280 px each fund row carries the chosen account's stretch with the fund's spot: the kind's last fund sits at the band's foot
    const out = html(createElement(PairLists, props));
    const worst = funds.find((f) => kindOf(f.rec) === mine && ranked(f) === Math.min(...kindValues));
    const raw = out.slice(out.indexOf(`data-pick-key="${String(worst?.rec.id)}"`));
    const [, top, height] = /top:min\(([\d.]+)%[^;]*;height:([\d.]+)%/.exec(raw) ?? [];
    const [, spot] = /top:([\d.]+)%;height:calc/.exec(raw) ?? [];
    expect(Number(spot)).toBeCloseTo(Number(top) + Number(height), 2);
  });
  it("on a wide screen the receipt is a ticket: the account with its own lines, the middle with what is left large, the fund with its own lines", () => {
    const pc = defined(pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house }), "pairCostsKept gives a value for these arguments");
    const out = html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false, layout: "ticket" }));
    expect(out).toContain("text-total");
    expect(shown(out)).toContain(w.receipt.accountCharges);
    expect(shown(out)).toContain(w.receipt.fundCharges);
    expect(shown(out)).toContain(receiptAmounts(pc).left.toLocaleString("en-US"));
    expect(lines(out)).toEqual(lines(html(createElement(PairReceipt, { view, bundle, plan, pick, chosen: false }))));
  });
  it("the stub shows what the receipt shows is left, on the same plan and pick, and stays inert until the receipt is out of sight", () => {
    const pc = defined(pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house }), "pairCostsKept gives a value for these arguments");
    const target = { current: null };
    const out = html(createElement(PairStub, { view, bundle, plan, pick, fundName: "x", target, area: target }));
    expect(shown(out)).toContain(receiptAmounts(pc).left.toLocaleString("en-US"));
    expect(shown(out)).toContain(w.receipt.left);
    expect(shown(out)).toContain(w.receipt.toReceipt);
    expect(out).toContain('data-receipt-stub="hidden"');
    expect(out).toMatch(/inert=""/);
  });
});

describe("the receipt's large figures in one form (a phone mixed \"101.33 מיליארד ₪\" with \"−589,012,081 ₪\")", () => {
  it("where one figure is a billion or more, every figure of a hundred million or more has its short form too", () => {
    const big: typeof plan = { ...plan, amountNow: 5e8, values: { ...plan.values, amount: entered(5e8, "nis", t) } };
    const view = buildInvest({ bundle, index: need(indexById(bundle, "index-sp500"), "the S&P 500"), plan: big });
    const pick = need(pickOfHeadline(view), "the page's pair");
    const out = html(createElement(PairReceipt, { view, bundle, plan: big, pick, chosen: false }));
    // every figure: a sourced or entered one is a button, a calculated one plain text (`num-plain`); each ends with its digits' isolate
    const figures = [...out.matchAll(/<(?:button|span)[^>]*class="num(?:-plain)?[ "][^>]*>([\s\S]*?)<\/bdi><\/(?:button|span)>/g)].map((m) => shown(m[1] ?? "").replace(/[⁦-⁩‎‏]/g, ""));
    const large = figures.filter((b) => [...b.matchAll(/(\d{1,3}(?:,\d{3})+) ₪/g)].some((m) => Number((m[1] ?? "").replace(/,/g, "")) >= 1e8));
    expect(large.length).toBeGreaterThan(1);
    for (const b of large) expect(b, b).toContain(numbers.billion);
  });
});

describe("a catch two or more of the account's lines carry is taken off them only where the account's charges carry it (receiptSays)", () => {
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const caveat = { id: "F-21", text: "החישוב לפי הריבית של היום.", line: "החישוב לפי הריבית של היום." };
  const src = { value: 1, unit: "nis", state: "sourced", checked: t, effective_from: null, effective_to: null, update_rule: "market", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" } } as unknown as SiteValue;
  const line = (n: number, more: { readonly caveat?: typeof caveat; readonly flags?: readonly string[] }) => computed(n, "nis", "F-91", { a: src }, { today: t, about: `line ${n}`, ...more });
  const ta125 = indexById(bundle, "index-ta125");
  const pc = ta125 && pairCostsKept({ bundle, index: ta125, plan, fundId: "1148808", providerId: "leumi" });
  if (!pc) throw new Error("Leumi no longer prices the TA-125 fund 1148808: pick another pair");
  const base = receiptFigures(pc, invest.pair.who.account, t);
  const [first] = base.accountLines;
  if (!first) throw new Error("Leumi's receipt has no account line");
  const with2 = (a: SiteValue, b: SiteValue) => {
    const charges = nominalOf(pc, sumOf({ a, b }, "F-91", { today: t, about: "fees" }), invest.receipt.parts.account, t);
    return { ...base, account: charges, accountLines: [a, b].map((value) => ({ ...first, value })) };
  };
  it("a caveat the two lines share, which no sum carries, stays on each line", () => {
    const shown = with2(line(10, { caveat }), line(20, { caveat }));
    const said = receiptSays(shown, place);
    expect(said.linesShared).toEqual([]);
    for (const x of shown.accountLines) expect(withoutParts(catchesOf(x.value, place), said.linesShared).map((c) => c.kind)).toContain("caveat");
  });
  it("a flag the two lines share, which the charges carry, is said on the charges and left off the lines", () => {
    const shown = with2(line(10, { flags: ["G-14"] }), line(20, { flags: ["G-14"] }));
    const said = receiptSays(shown, place);
    expect(said.linesShared).toEqual([{ kind: "flags", codes: ["G-14"] }]);
    expect(said.account.some((c) => c.kind === "flags" && c.codes.includes("G-14"))).toBe(true);
  });
});

describe("the fund's document is named by what it is and who published it", () => {
  const w = invest.chosen;
  const companies = companyLinks();
  const feeSource = (id: string) => {
    const rec = bundle.funds.find((f) => f.id === id);
    const src = rec && !isCustomFund(rec) ? rec.fees.fixed_management?.source : undefined;
    if (!src) throw new Error(`${id}: a collected fund with its fee's source`);
    return src;
  };
  it("its manager's report, prospectus or the like by its kind, its manager known by the registry's own documents, never by its name", () => {
    // BlackRock's factsheet on ishares.com, its manager written "BlackRock (fund: iShares V plc)"
    expect(fundDocName(feeSource("ie00b6r52259"), companies, undefined)).toBe(w.fundDoc.factsheet);
    // Altshuler Shaham's annual report filed on Maya, its publisher written with an en dash
    expect(fundDocName(feeSource("1223866"), companies, undefined)).toBe(w.fundDoc["annual-report"]);
    // every collected fund's fee is read from its manager's own document
    const misnamed = bundle.funds.filter((f) => !isCustomFund(f) && !!f.fees.fixed_management?.source).filter((f) => fundDocName(feeSource(f.id), companies, undefined).startsWith(w.fundDocBy.other("").trim()));
    expect(misnamed.map((f) => f.id)).toEqual([]);
  });
  it("a web page by its publisher, and another company's document by that company, in Hebrew where the site knows the name", () => {
    expect(fundDocName({ url: "https://www.as-invest.co.il/x", title: "x", publisher: "אלטשולר שחם", document: "web-page" }, companies, undefined)).toBe(w.fundDocBy["web-page"]("אלטשולר שחם"));
    expect(fundDocName({ url: "https://www.leumi.co.il/x", title: "x", publisher: "Bank Leumi le-Israel B.M.", document: "factsheet" }, companies, { "leumi.co.il": "בנק לאומי" })).toBe(w.fundDocBy.other("בנק לאומי"));
  });
});
