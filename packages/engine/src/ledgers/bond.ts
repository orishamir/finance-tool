// Government bonds held directly in a securities account (a security, not a wrapper: D6): F-25 with F-12 commissions, F-14
// custody, the account's F-17 monthly fee and the F-40 exit.
import { custodyFee, fixedFee, saleCommission, type Commission, type Custody } from "../formulas/fees.ts";
import { bondCoupon } from "../formulas/holding-tax.ts";
import { closesTaxYear, contributions, cpiAt, cpiPath, taxYearOf, type Goal } from "../formulas/time.ts";
import { BlockedError, ruleBook } from "../resolver.ts";
import { acrossReadings } from "../open-readings.ts";
import { RUN_RESULT_FIELDS, stampRun, type RunContext, type RunResult } from "../result.ts";
import { boundsRaised, exitTax, flagLeftOut, gainCounted, gainTaxOf, lookedAt, maxRateTax, SalesDuringRun, takeCounted, taxedBeside, OrderCash, Tally, unlessBlocked, yearlySurtax, type GainTax, type Profile } from "./common.ts";
import { firstFifo, indexedCost, lotsAsCounted, removeFifo, saleGain, totalUnits, type Lot } from "./lots.ts";

export interface BondInput {
  readonly goal: Goal;
  readonly market: { readonly inflation: number };
  readonly bond: {
    /** A-23 annual coupon on face value; for a CPI-linked series, the real coupon. */
    readonly coupon: number;
    readonly linkage: "unlinked" | "cpi";
    /** Months between coupons, from the series data (GOV-11 yearly for CPI-linked; GOV-13 for fixed-rate). */
    readonly couponEveryMonths: number;
  };
  /** The account's lines for bonds: F-12 commissions, F-14 custody, and its F-17 monthly fee in NIS (an account fee, on whatever it holds). */
  readonly tariff: { readonly buy?: Commission; readonly sell?: Commission; readonly custody?: Custody; readonly monthlyFee?: number };
  readonly profile: Profile;
  /** F-09, G-20: who computes the tax on the sale, so what its gain counts beside the price; absent, a withholder that confirms none (`gainTaxOf`). */
  readonly gainTax?: GainTax;
}

/**
 * F-25 Government bond. The coupon is taxed when paid: 15% of an unlinked coupon (TXI-15); 25% of the whole
 * indexed coupon of a CPI-linked series, even when the index fell (TXI-14, TXI-25). Net coupons are
 * reinvested in the same bond as a new lot; the coupon on the exit day is paid out. At the horizon the
 * bond is sold at par (indexed for a linked series): A-27 is 0. A purchase its cash cannot pay opens no lot: the cash waits in the account,
 * earning nothing, for the next purchase, pays the account's monthly fee the units cannot (F-17), and at the horizon is part of what is
 * left (F-12, F-25). A sale whose gain counts its commissions (G-20) can leave a capital loss, measured in nominal terms after the fall's
 * cap (TXS-02), set against the same bond's coupons of the exit year through the return (TXI-17 (a)); the year's fees come off the gain
 * only up to it. The units removed to pay a fee or a year's surtax are sold, each a sale for tax (F-08 step 5): at par, or at the index for a
 * linked series, such a sale gains nothing, and where the gain counts the purchase commission it leaves a loss, which that year's coupons of
 * the bond take through the return as the exit's does, and which is otherwise left unused (G-07).
 */
export function runBond(input: BondInput, ctx: RunContext): RunResult {
  return stampRun(acrossReadings(ctx, (c) => runBondUnder(input, c), RUN_RESULT_FIELDS));
}

/** `runBond` under the readings `ctx` holds (method §13). */
function runBondUnder(input: BondInput, ctx: RunContext): RunResult {
  const years = { inflation: input.market.inflation };
  const book = ruleBook(ctx, years);
  const { goal, bond, tariff, profile } = input;
  const T = goal.months;
  const first = goal.firstMonth ?? 1;
  const I = cpiPath(input.market.inflation, T);
  const C = contributions(goal, I);
  const linked = bond.linkage === "cpi";
  // G-41: a coupon below zero is interest below zero, whose tax the rule base holds no rule for (TXI OQ20): the run stops on the coupon's rule
  // rather than tax it at a negative amount
  if (bond.coupon < 0) throw new BlockedError(linked ? "TXI-14" : "TXI-15", undefined, "G-41");
  // as on a deposit: the coupon's rate, and on an unlinked bond TXI-03's 15%, are looked at and taken where a coupon was taxed; the rules
  // that decide what a linked coupon's tax is on are uses at any tax, but TXI-25 (a fall in the index does not lower it) only where the CPI
  // fell and a coupon was taxed. The exit year's fees off the gain (TXS-06) are taken where there were any.
  const during = book.on("taxDuring");
  const atExit = book.on("taxAtExit");
  const couponRule = linked ? "TXI-14" : "TXI-15";
  const couponRate = during.peek.rate(couponRule, "rate");
  if (linked) {
    during.cite("TXI-05");
    during.peek.cite("TXI-25");
  } else during.peek.cite("TXI-03");
  atExit.peek.cite("TXS-06");
  let couponTaxed = false;
  const tally = new Tally();
  // Buying between coupon dates pays accrued interest, which the method does not model (G-10).
  if (goal.monthly > 0) tally.flag("G-10");

  // Units are 100-NIS face amounts at the issue index; price per unit is 100 × I_m for a linked series.
  const price = (m: number) => (linked ? I[m]! : 1);
  // oxlint-disable-next-line finance/mutable-array -- the lots held, a lot added in place by each month's buy and each coupon reinvested
  let lots: Lot[] = [];
  // F-09: what the sale's gain counts beside the price, by who computes its tax (G-20)
  const counted = gainCounted(gainTaxOf(input.gainTax));
  const orders = new OrderCash(tariff.buy, { fxRate: 1 });
  const buy = (cash: number, m: number, eventIndex: number) => {
    const { trade, commission } = orders.buy(cash);
    // an order its cash cannot pay is not placed: the cash waits for the next one (F-12, F-25)
    if (!(trade > 0)) return;
    tally.fee("trade", commission);
    // the order's commission is kept beside the lot's cost, which counts it where the gain's computation does (TXS-06)
    lots.push({ units: trade / price(m), basis: trade, commission, index: eventIndex });
  };

  // oxlint-disable-next-line finance/mutable-field -- each coupon's figure, named as the month loop pays it
  const detail: Record<string, number> = {};
  // oxlint-disable-next-line finance/mutable-field -- each coupon's figure, named as the month loop pays it
  let couponCount = 0;
  // TXS-06: the exit tax year's custody and the account's periodic fee, which the gain counts where its computation does (G-20)
  let exitYearCustody = 0;
  let exitYearAccount = 0;
  let couponsThisYear = 0;
  let withheldThisYear = 0;
  let exitYearCoupons = 0;
  // the tax the exit year's coupons bore, after a refund at the brackets
  let exitYearCouponTax = 0;
  let couponCashAtExit = 0;
  // F-08 step 5: the units removed to pay a fee or a year's surtax are sold, each a sale for tax at the exit's rate (TXI-12 unlinked, TXI-14
  // linked), its gain the nominal one on an unlinked bond and the real one with the fall's cap on a linked one (TXS-02)
  const exitRule = linked ? "TXI-14" : "TXI-12";
  const sales = new SalesDuringRun(() => during.peek.rate(exitRule, "rate"));
  // G-20: the year's sales with every item counted, and what counting them would have given back in each year before the exit's, grown
  // to the exit at the coupon before tax and the index, which no unit outgrows (first order, as the securities run's)
  let salesAllGains = 0;
  let salesLower = 0;
  // each year's part of that, before it grows, so a year's tax is lowered once with G-23's (method §13)
  const g20ByYear = new Map<number, number>();
  let salesCouponTaxBack = 0;
  const saleGainOf = (m: number, v: number, purchase: boolean) => {
    const sold = lotsAsCounted(firstFifo(lots, v / price(m)), purchase);
    if (linked) return saleGain(sold, I[m] ?? Number.NaN, price(m));
    return sold.reduce((g, l) => g + l.units * price(m) - l.basis, 0);
  };
  /** Sells units worth what `pay` asks in month m, with the tax its own gain adds to its year's (none on a sale at par or at the index). */
  const sell = (pay: number, m: number) => {
    if (!(pay > 0)) return;
    const sold = sales.solve(pay, totalUnits(lots) * price(m), (v) => saleGainOf(m, v, counted.purchase));
    salesAllGains += saleGainOf(m, sold.value, true);
    lots = [...removeFifo(lots, sold.value / price(m))];
    sales.record(sold.gain, sold.tax);
    tally.taxDuring += sold.tax;
    // the rule is on the book where the sale paid a tax: a sale the year's tax asks nothing of can leave a fraction of an agora from
    // the order of its sums, which is no tax
    if (Math.abs(sold.tax) >= 1e-9) {
      during.took(exitRule);
    }
  };
  tally.point(0, 1, 0);

  for (let m = 1; m <= T; m++) {
    if (m === 1 && C[0]! > 0) buy(C[0]!, 0, I[0]!);
    if (C[m]! > 0) buy(C[m]!, m, I[m]!);
    tally.paidIn += (m === 1 ? C[0]! : 0) + C[m]!;

    if (m % bond.couponEveryMonths === 0) {
      const face = lots.reduce((s, l) => s + l.units, 0);
      const coupon = bondCoupon((bond.coupon * bond.couponEveryMonths) / 12, face, price(m));
      const tax = couponRate * coupon;
      if (tax > 0) couponTaxed = true;
      detail[`coupon${++couponCount}`] = coupon;
      couponsThisYear += coupon;
      withheldThisYear += tax;
      tally.taxDuring += tax;
      if (m < T) buy(coupon - tax, m, I[m]!);
      else couponCashAtExit = coupon - tax;
    }

    // F-14 and F-17: custody on the bond held and the account's monthly fee, paid by removing units oldest first. The account's fee is owed
    // whether or not a unit is held: where the units cannot pay it, the cash waiting for the next order pays the rest, and what neither can
    // pay is not charged (F-17, as the securities run does).
    const value = lots.reduce((s, l) => s + l.units, 0) * price(m);
    const fee = custodyFee(tariff.custody, m, value);
    const fixed = fixedFee(tariff.monthlyFee, value - fee + orders.waiting);
    // the units pay first; the waiting cash pays only what they cannot
    const fromLots = fee + fixed - orders.pay(fixed - Math.max(0, value - fee));
    if (fee + fixed > 0) {
      // TXS-06: the year's custody and account fees the computation counts come off the year's gains
      sales.fees += (counted.custody ? fee : 0) + (counted.account ? fixed : 0);
      if (fromLots > 0) sell(fromLots, m);
      tally.fee("custody", fee);
      tally.fee("fixed", fixed);
      if (taxYearOf(m, first) === taxYearOf(T, first)) {
        exitYearCustody += fee;
        exitYearAccount += fixed;
      }
    }
    if (closesTaxYear(m, T, first)) {
      // A linked coupon is a "maximum rate" item: at 60 or over the brackets apply, settled through the
      // return (F-42, TXI-19); an unlinked coupon keeps its fixed 15% (TXG-08 case (c)).
      let refund = 0;
      if (linked) {
        const owed = maxRateTax(during, profile, m, couponsThisYear, couponRate, first);
        if (owed.atBrackets) {
          tally.flag("G-21");
          refund = profile.refundClaimed === false ? 0 : withheldThisYear - owed.tax;
          tally.taxDuring -= refund;
          if (m < T) buy(refund, m, I[m]!);
          else couponCashAtExit += refund;
        }
      }
      // F-43: the year's surtax leaves the account when the year's refund comes in, by removing units oldest first as its fees do; at the
      // horizon, off the cash the bond's sale leaves
      const surtax = yearlySurtax(during, profile, couponsThisYear, taxYearOf(m, first));
      tally.taxDuring += surtax;
      if (surtax > 0) {
        // the surtax is settled through the return, never withheld (TXG-11, G-21)
        tally.flag("G-21", m);
        if (m < T) sell(Math.min(surtax, totalUnits(lots) * price(m)), m);
        else couponCashAtExit -= surtax;
      }
      // the coupons' tax the year's sales' loss takes back (TXI-17 (a)), before the exit's year
      let yearBack = 0;
      if (m < T) {
        // TXI-17 (a): a year's loss on its sales is set against the same bond's coupons of that year through the return, their tax on the
        // part it covers coming back with the year's refund and bought back as it is; what they cannot take is left unused (G-07)
        const yearTax = withheldThisYear - refund;
        const offsetIn = (l: number) => (l > 0 && profile.refundClaimed !== false && couponsThisYear > 0 ? Math.min(l, couponsThisYear) : 0);
        const backIn = (l: number) => (couponsThisYear > 0 ? (yearTax * offsetIn(l)) / couponsThisYear : 0);
        const yearLoss = sales.loss();
        const used = offsetIn(yearLoss);
        const back = backIn(yearLoss);
        if (used > 0) {
          // it lowers the year's tax during the run, so its rule is on the run's book of the tax during it
          during.cite("TXI-17");
          if (back > 0) {
            during.took("TXI-17");
            yearBack = back;
            tally.taxDuring -= back;
            salesCouponTaxBack += back;
            buy(back, m, I[m] ?? Number.NaN);
          }
        }
        if (yearLoss > used) tally.flag("G-07", m);
        const grown = (1 + bond.coupon) ** ((T - m) / 12) * (price(T) / price(m));
        const allLoss = Math.max(0, -salesAllGains);
        const lower = Math.max(0, backIn(allLoss < 0.005 ? 0 : allLoss) - back);
        salesLower += lower * grown;
        if (lower > 0) g20ByYear.set(taxYearOf(m, first), lower);
        sales.closeYear(used);
        salesAllGains = 0;
      }
      if (m === T) {
        exitYearCoupons = couponsThisYear;
        exitYearCouponTax = withheldThisYear - refund;
      }
      // G-23: the year's tax on the coupons, less what its sales' loss took back, which unused credit points could lower
      tally.capitalTax(taxYearOf(m, first), withheldThisYear - refund - yearBack, taxedBeside(during, profile, m, first));
      couponsThisYear = withheldThisYear = 0;
    }
    tally.point(m, I[m]!, lots.reduce((s, l) => s + l.units, 0) * price(m) + orders.waiting);
  }

  // F-09 exit: the cost holds each purchase commission and the consideration is the sale's value less its commission, and the exit year's
  // custody and account fees are deducted once, each where the gain's computation counts it (TXS-06); G-20 says how much more the run could
  // leave had it counted every one.
  const units = lots.reduce((s, l) => s + l.units, 0);
  const gross = units * price(T);
  const commission = saleCommission(tariff.sell, gross, { fxRate: 1 });
  tally.fee("trade", commission);
  // A CPI-linked bond is a real-basis security: each lot indexed by I_T / I_lot, and when the CPI fell its
  // inflationary amount is zero and the part of a nominal loss equal to the fall is not allowable (TXS-02; F-09). The exit
  // year's fees come off after that cap (TXS-06), never past the gain.
  const exitYearFees = (counted.custody ? exitYearCustody : 0) + (counted.account ? exitYearAccount : 0);
  // The sale's gain, and the capital loss it leaves. The year's fees come off the gain up to the gain, as the makam's do (F-24): whether
  // fees past it are a capital loss is open (s.92(א)(5); TX2 open question 11; TXI-17's condition on fees). A capital loss is measured in
  // nominal terms only (TXS-02; circular 10/2025 s.2.1, "בערכים נומינאליים בלבד"), after the fall's cap: the smaller of the nominal loss
  // and the real one, so a linked bond whose real gain is below zero while its nominal gain is not has none. Under an agora it is none.
  // The exit year's sales during the run are one base with the exit sale's (F-08 step 5): `salesGains`, their gains and losses.
  const gainOf = (purchase: boolean, sale: boolean, fees: number, salesGains: number) => {
    const consideration = gross - (sale ? commission : 0);
    const held = lotsAsCounted(lots, purchase);
    const nominalGain = consideration - held.reduce((s, l) => s + l.basis, 0);
    const adjusted = linked ? indexedCost(held, I[T]!, gross > 0 ? (price(T) * consideration) / gross : 0) : undefined;
    const before = adjusted ? consideration - adjusted.indexed + adjusted.fallDisallowed : nominalGain;
    const own = before >= 0 ? before : Math.min(0, Math.max(before, nominalGain));
    const base = own + salesGains;
    const loss = Math.max(0, -(own + salesGains));
    return { gain: base - Math.min(fees, Math.max(0, base)), loss: loss < 0.005 ? 0 : loss };
  };
  const { gain, loss } = gainOf(counted.purchase, counted.sale, exitYearFees, sales.gains);
  const purchaseCommissions = lots.some((l) => l.commission > 0);
  const entered = { purchase: purchaseCommissions, sale: commission > 0, custody: exitYearCustody > 0, account: exitYearAccount > 0 };
  const leftOut = (!counted.purchase && entered.purchase) || (!counted.sale && entered.sale) || (!counted.custody && entered.custody) || (!counted.account && entered.account);
  if (linked) atExit.cite("TXS-02");
  // a run in which every order waited holds no bond at T: nothing is sold, so no gain, no loss and no exit tax
  const sells = lots.length > 0;
  // TXI-17 (a): a sale's capital loss is set against the interest paid on the same security in the same tax year, through the annual return
  // (A-14; circular 10/2025 s.3.3.1): the coupons' tax on the part it covers comes back, at the share of their tax a shekel of them bore.
  // What they cannot take is left unused (G-07).
  const offsetOf = (l: number) => (sells && l > 0 && profile.refundClaimed !== false && exitYearCoupons > 0 ? Math.min(l, exitYearCoupons) : 0);
  const backOf = (l: number) => (exitYearCoupons > 0 ? (exitYearCouponTax * offsetOf(l)) / exitYearCoupons : 0);
  const lossOffset = offsetOf(loss);
  const back = backOf(loss);
  if (lossOffset > 0) {
    atExit.cite("TXI-17");
    if (back > 0) atExit.took("TXI-17");
    tally.taxDuring -= back;
  }
  if (sells && loss > lossOffset) tally.flag("G-07");
  const exitOn = (b: typeof atExit, g: number) => exitTax(b, profile, T, g, b.peek.rate(exitRule, "rate"), !linked, exitYearCoupons, first);
  const exit = !sells ? undefined : unlessBlocked(() => exitOn(atExit, gain));
  if (!linked) atExit.cite("TXS-03");
  if (couponTaxed) {
    during.took(couponRule);
    if (!linked) during.took("TXI-03");
    // on the run's one CPI path every coupon's index is below its lot's base index exactly when the CPI falls
    if (linked && input.market.inflation < 0) during.took("TXI-25");
  }
  if (sells && (exitYearFees > 0 || (counted.sale && entered.sale) || (counted.purchase && entered.purchase))) atExit.took("TXS-06");
  // F-09, method §13: a house's own words for what its withholding counts are the rule its figure rests on (TXS-47)
  if (sells) takeCounted(atExit, counted, entered);
  if ((exit?.value?.capitalGainsTax ?? 0) > 0) atExit.took(exitRule);
  if (exit?.value?.settledByReturn) tally.flag("G-21");
  // what the exit year's sales withheld comes off the exit's tax, and where the year's tax is below it, the rest comes back (TXS-19, reg.
  // 9(א)(1)-(2)); what sales that drained the account left unpaid in an earlier year is paid here
  const settled = (exit?.value?.tax ?? 0) - sales.withheld;
  const taxAtExit = Math.max(0, settled) + sales.total.unpaid;
  const givenBack = Math.max(0, -settled);
  tally.taxDuring -= givenBack;
  // the cash of orders not placed is part of what is left, and no gain (F-25)
  // the coupons' tax a loss takes back comes with the exit year's return, part of what is left (TXI-17)
  const nominal = gross - commission - taxAtExit + givenBack + couponCashAtExit + orders.waiting + back;
  // G-20: the same exit with every item counted, its whole tax and what its loss would take back, on a book of its own so its reads leave
  // the run's rules as they are
  let g20: number | null = null;
  if (sells && leftOut && exit?.value) {
    const allCounted = gainOf(true, true, exitYearCustody + exitYearAccount, salesAllGains);
    const dryBook = ruleBook(ctx, years);
    const all = exitOn(dryBook.on("taxAtExit"), allCounted.gain);
    lookedAt(atExit, dryBook.used());
    const exitLower = settled - back - (all.tax - sales.withheld - backOf(allCounted.loss));
    g20 = exitLower + salesLower;
    g20ByYear.set(taxYearOf(T, first), Math.max(0, exitLower));
  }
  // G-23: the exit's tax on the gain, and the exit year's coupons' tax less what the sale's loss takes back, which unused credit points
  // could lower
  tally.capitalTax(taxYearOf(T, first), (exit?.value?.capitalGainsTax ?? 0) - back, taxedBeside(atExit, profile, T, first));
  // G-20 and G-23 each bound how much lower the run's tax could be, so how much more it leaves, and are tested together, never past that
  // tax (method §13)
  const raised = boundsRaised(ctx, { g20: Math.max(0, g20 ?? 0), g23: tally.pointsUnused(atExit, profile, g20 !== null ? g20ByYear : new Map()) }, nominal, tally.taxDuring + taxAtExit);
  if (raised.g23) tally.flag("G-23", undefined, undefined, "tax");
  if (g20 !== null && raised.g20) flagLeftOut(tally, { lower: g20, indexAtExit: cpiAt(I, T), exitMonth: T, read: counted.read });

  return tally.result(book, {
    exitMonth: T,
    nominal,
    index: I,
    taxAtExit,
    outcome: exit?.outcome,
    // F-08 step 5: the sales during the run, their gains, the coupons' tax their losses took back before the exit's year, the losses no year used
    detail: { ...detail, gain, loss, exitYearFees, lossOffset, couponTaxBack: back, salesGain: sales.total.gain, salesCouponTaxBack, salesLossUnused: sales.total.lossUnused, withheldAtSales: sales.total.withheld, givenBack },
    formulas: ["F-25", "F-12", "F-14", ...(tariff.monthlyFee ? ["F-17"] : []), "F-09", "F-40"],
  });
}
