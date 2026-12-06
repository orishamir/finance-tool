// Makam held directly in a securities account (a security, not a wrapper: D6), bought at issue and rolled: F-24, with F-12
// commissions, F-14 custody where the account's member may charge it, and the F-40 exit for a sale before redemption.
import { custodyFee, fixedFee, saleCommission, tradeCommission, type Commission, type Custody } from "../formulas/fees.ts";
import { makamPrice } from "../formulas/holding-tax.ts";
import { closesTaxYear, contributions, cpiAt, cpiPath, taxYearOf, type Goal } from "../formulas/time.ts";
import { BlockedError, ruleBook } from "../resolver.ts";
import { acrossReadings } from "../open-readings.ts";
import { RUN_RESULT_FIELDS, stampRun, type Outcome, type RunContext, type RunResult } from "../result.ts";
import { boundsRaised, exitTax, flagLeftOut, gainCounted, gainTaxOf, lookedAt, OrderCash, takeCounted, taxedBeside, Tally, unlessBlocked, yearlySurtax, type GainTax, type Profile } from "./common.ts";

export interface MakamInput {
  readonly goal: Goal;
  readonly market: { readonly inflation: number };
  /** A-22 yield to redemption; series term in months (12 for the yearly series, GOV-23). */
  readonly makam: { readonly yield: number; readonly termMonths?: number };
  /**
   * Buy and sell lines for makam (F-12). `redeem` is the tariff's own line for a redemption where it names one (F-24); with
   * none, a redemption costs nothing. The custody line, if the tariff has one for makam (F-14), and the account's F-17 monthly fee in NIS,
   * which the account charges whatever it holds.
   */
  readonly tariff: { readonly buy?: Commission; readonly sell?: Commission; readonly redeem?: Commission; readonly custody?: Custody; readonly monthlyFee?: number };
  /**
   * F-14: a bank may not charge custody on makam (BRK-17, BANK-18); no rule limits a non-bank member's custody fee on
   * it (BRK-52), so there the tariff's custody line applies. Default `bank`, the case P-05's tariff (a bank's) is.
   */
  readonly memberKind?: "bank" | "non-bank";
  readonly profile?: Profile;
  /** F-09, G-20: who computes the tax on a sale, so what its gain counts beside the price; absent, a withholder that confirms none (`gainTaxOf`). */
  readonly gainTax?: GainTax;
}

interface Series {
  readonly face: number;
  /** The price paid for it, against which its discount is measured at redemption (TXI-11). */
  readonly cost: number;
  readonly maturity: number;
  /**
   * The purchase commission paid on it. A sale's gain counts it in the cost where the gain's computation does (TXS-06, G-20); a redemption's
   * discount does not, since whether a commission lowers a discount taxed as interest is open (TXI open question 21, G-39).
   */
  readonly commission: number;
}

const DAYS = 365;

/**
 * F-24 Makam, rolled yearly. Each amount buys a new series at issue at `p = 100 / (1 + y)^(N/365)`; at
 * redemption the discount is interest taxed at TXI-11's rate and the net proceeds buy the next series. A
 * series still open at the horizon is sold at the price implied by the unchanged yield, its gain taxed as a
 * capital gain on an unlinked asset (TXI-12). A redemption pays the tariff's redemption line, once a month on the face value redeemed that
 * month: amounts with one maturity are one series, so one redemption. It comes out of the proceeds and does not reduce the taxed discount
 * (G-39: whether a commission lowers a discount taxed as interest is TXI open question 21). A sale's gain counts the series' purchase
 * commission in its cost and the sale's commission off its consideration where the gain's computation counts them (TXS-06, as F-09), and
 * G-20 says how much more the run could leave had it counted every item.
 * Custody and the account's monthly fee are paid by selling a slice of each series held: each slice is a sale before redemption, so its
 * own gain is a capital gain of its tax year (TXI-12), less that year's custody and account fees where the computation counts them
 * (TXS-06), withheld at the slice's sale, which pays it too (TXS-05). A year whose capital gains are a loss, which the commissions they
 * count can make, is set against no discount: whether TXI-17's "ריבית" reaches a discount is TXI open question 22, so the loss is left unused (G-07), the cautious side.
 * The account's fee the series cannot pay comes out of the cash waiting for the next order (F-17).
 * A purchase its cash cannot pay buys no series: the cash waits in the account, earning nothing, for the next purchase, and at the horizon
 * is part of what is left (F-12, F-24).
 */
export function runMakam(input: MakamInput, ctx: RunContext): RunResult {
  return stampRun(acrossReadings(ctx, (c) => runMakamUnder(input, c), RUN_RESULT_FIELDS));
}

/**
 * How a run of `runMakamUnder` reads what the rule base leaves open, for the run made beside the person's to bound a flag (method §13):
 * `offDiscount`, a redemption's commissions and its series' purchase commissions taken off the discount its tax is on (G-39's other
 * reading); `beside`, a run made only to be compared, which bounds no flag of its own.
 */
type MakamReading = { readonly offDiscount?: boolean; readonly beside?: boolean };

/** `runMakam` under the readings `ctx` holds (method §13). */
function runMakamUnder(input: MakamInput, ctx: RunContext, reading: MakamReading = {}): RunResult {
  const book = ruleBook(ctx, { inflation: input.market.inflation });
  const { goal, makam, tariff } = input;
  const profile = input.profile ?? {};
  const term = makam.termMonths ?? 12;
  const T = goal.months;
  const first = goal.firstMonth ?? 1;
  const I = cpiPath(input.market.inflation, T);
  const C = contributions(goal, I);
  // G-41: a negative yield is a series issued above 100, which has no discount; the rule base holds no rule for its shortfall at redemption
  // (TXI OQ20), whether negative interest (TXI-01) or a capital loss on redemption (s.88's sale includes redemption; TXI-12, TXI-17), so the
  // run stops on the discount's rule rather than tax it at a negative amount
  if (makam.yield < 0) throw new BlockedError("TXI-11", undefined, "G-41");
  // the discount's tax is charged at each redemption, during the run
  const during = book.on("taxDuring");
  const discountRate = during.rate("TXI-11", "rate");
  const custodyFree = input.memberKind !== "non-bank";
  if (custodyFree) book.on("fees", "custody").cite("BRK-17");
  else if (tariff.custody) book.on("fees", "custody").cite("BRK-52");
  const custodyLine = custodyFree ? undefined : tariff.custody;
  const tally = new Tally();
  // F-09: what a sale's gain counts beside the price, by who computes its tax (G-20)
  const counted = gainCounted(gainTaxOf(input.gainTax));
  // a sale's capital gain at TXI-12's rate, read where a sale is made
  const gainRate = () => during.peek.rate("TXI-12", "rate");

  const price = (monthsLeft: number) => makamPrice(makam.yield, (DAYS * monthsLeft) / 12);
  let held: Series[] = [];
  const orders = new OrderCash(tariff.buy, { fxRate: 1 });
  const buy = (cash: number, maturity: number) => {
    const { trade, commission } = orders.buy(cash);
    // an order its cash cannot pay is not placed: the cash waits for the next one (F-12, F-24)
    if (!(trade > 0)) return;
    tally.fee("trade", commission);
    // The purchase commission is kept apart from the price paid: a sale's gain counts it where its computation does (TXS-06, G-20), the
    // taxed discount does not (G-39, bounded by the run made with the commissions off each discount).
    held.push({ face: (trade / price(term)) * 100, cost: trade, maturity, commission });
  };

  let cashAtExit = 0;
  let taxAtExit = 0;
  let saleGain = 0;
  let interestThisYear = 0;
  let taxedGain = 0;
  let taxedDiscount = 0;
  let blocked: Outcome | undefined;
  // TXS-06: the commissions the capital gains counted, the slices' (their share of the purchase commissions) and the sale's (its own and
  // the purchase commissions of the paper it sold)
  let sliceCommissions = 0;
  let saleCommissions = 0;
  // the year's capital gains on the slices sold to pay the account's fees, the fees the gain's computation counts, and the tax withheld on
  // the slices so far (TXI-12, TXS-06); across the run, what each year's fees took off its gains, the gains taxed at the slices in the years
  // with no exit sale, the loss no year could use, and the slices' gains
  let gainsThisYear = 0;
  let feesThisYear = 0;
  let withheldThisYear = 0;
  let deductedFees = 0;
  let taxedAtSlices = 0;
  let lossUnused = 0;
  // F-43: the surtax the years during the run paid, on their discounts and the gains taxed at their slices
  let surtaxPaid = 0;
  // TXI-12, TXS-05: the tax withheld at the slices' sales
  let withheldAtSlices = 0;
  // TXS-05: what the exit sale's loss gave back of the exit year's withholding at the slices, with the year's settling
  let givenBack = 0;
  // whether a counted custody or account fee went into a year's computation, for the rules the slices' tax rests on (TXS-47)
  let custodyCounted = false;
  let accountCounted = false;
  let sliceGain = 0;
  let exitYearSliceGain = 0;
  let exitYearFees = 0;
  // G-20: whether the computation left out an item that went into the account
  let leftOut = false;
  // G-39: whether a redemption had a commission, its own or its series' purchase commission
  let commissionsAtRedemption = false;
  // a year's capital gains and the fees it counts, closed: its fees off its gains, and a loss no year can use (G-07)
  const closeYear = (gains: number, fees: number) => {
    deductedFees += Math.min(fees, Math.max(0, gains));
    lossUnused += Math.max(0, -gains);
  };
  // A slice of each series held, sold to pay `fromSeries` of `heldValue` (F-14, F-17, F-43). A slice is a sale before redemption: its own gain is a capital gain
  // of the month's tax year (TXI-12), withheld at the sale where it is above what the year's fees the computation counts take off the year's
  // gains (TXS-05, TXS-06), so the slice also pays that tax, and `more`, what else its gain of `g` adds to what it pays (a surtax slice's own
  // surtax). `m` is the month it is sold in. Returns what `more` took.
  const sellSlice = (fromSeries: number, heldValue: number, m: number, more: (g: number) => number = () => 0): number => {
    const year = taxYearOf(m, first);
    // a slice's cost holds its share of the purchase commission where the gain's computation counts it (TXS-06, G-20)
    const heldPrice = held.reduce((c, s) => c + s.cost, 0);
    const heldCommission = held.reduce((c, s) => c + s.commission, 0);
    if (!counted.purchase && heldCommission > 0) leftOut = true;
    const perValue = (heldValue - heldPrice - (counted.purchase ? heldCommission : 0)) / heldValue;
    // the year's tax on its gains less its counted fees, less what its earlier slices withheld: the part a slice of `v` adds
    const owed = (v: number) => gainRate() * Math.max(0, gainsThisYear + perValue * v - feesThisYear) - withheldThisYear;
    // the slice pays the fees and the tax on its own gain: v = fees + owed(v) + more(gain), each step closer by the rates times the gain's share
    let v = fromSeries;
    for (let k = 0; k < 60; k++) {
      const next = Math.min(heldValue, Math.max(0, fromSeries + owed(v) + more(perValue * v)));
      if (Math.abs(next - v) <= 1e-12 * Math.max(1, v)) {
        v = next;
        break;
      }
      v = next;
    }
    const extra = more(perValue * v);
    const tax = v - fromSeries - extra;
    if (tax !== 0) {
      tally.taxDuring += tax;
      tally.capitalTax(year, tax, taxedBeside(during, profile, m, first));
      withheldThisYear += tax;
      withheldAtSlices += tax;
      during.took("TXI-12");
    }
    const sold = v / heldValue;
    if (counted.purchase) sliceCommissions += sold * heldCommission;
    held = held.map((s) => ({ ...s, face: s.face * (1 - sold), cost: s.cost * (1 - sold), commission: s.commission * (1 - sold) }));
    const gain = perValue * v;
    gainsThisYear += gain;
    sliceGain += gain;
    if (year === taxYearOf(T, first)) exitYearSliceGain += gain;
    return extra;
  };
  tally.point(0, 1, 0);

  for (let m = 1; m <= T; m++) {
    const cash = (m === 1 ? C[0]! : 0) + C[m]!;
    tally.paidIn += cash;
    if (cash > 0) buy(cash, m + term - 1);

    const redeemed = held.filter((s) => s.maturity === m);
    held = held.filter((s) => s.maturity !== m);
    let proceeds = 0;
    const face = redeemed.reduce((sum, s) => sum + s.face, 0);
    const asked = redeemed.length > 0 ? tradeCommission(tariff.redeem, face, { fxRate: 1 }) : 0;
    // G-39: under its other reading the redemption's commission and the series' purchase commissions come off the discount, never below 0
    let offDiscount = reading.offDiscount ? asked + redeemed.reduce((sum, s) => sum + s.commission, 0) : 0;
    for (const s of redeemed) {
      const off = Math.min(offDiscount, Math.max(0, s.face - s.cost));
      offDiscount -= off;
      const discount = s.face - s.cost - off;
      const tax = discountRate * discount;
      interestThisYear += discount;
      taxedDiscount += discount;
      tally.taxDuring += tax;
      tally.capitalTax(taxYearOf(m, first), tax, taxedBeside(during, profile, m, first));
      proceeds += s.face - tax;
    }
    if (redeemed.length > 0) {
      const commission = Math.min(proceeds, asked);
      tally.fee("trade", commission);
      if (commission > 0 || redeemed.some((s) => s.commission > 0)) commissionsAtRedemption = true;
      proceeds -= commission;
    }
    // before the horizon the net proceeds buy the next series at once, so a redemption month holds paper when custody is counted
    if (m < T && proceeds > 0) {
      buy(proceeds, m + term);
      proceeds = 0;
    }
    // F-14 and F-17: a custody fee and the account's monthly fee on the series held at the month's price, paid by selling a slice of each.
    // A slice is a sale before redemption: its own gain is a capital gain of the month's tax year (TXI-12), withheld at the sale where it is
    // above what the year's fees the computation counts take off the year's gains (TXS-05, TXS-06), so the slice also pays that tax. The
    // account's fee is owed whether or not a series is held: where the series cannot pay it, the cash waiting for the next order pays the rest,
    // and what neither can pay is not charged (F-17, as the securities run does).
    const heldValue = held.reduce((v, s) => v + (s.face * price(Math.max(0, s.maturity - m))) / 100, 0);
    const fee = custodyFee(custodyLine, m, heldValue);
    const fixed = fixedFee(tariff.monthlyFee, heldValue - fee + orders.waiting);
    // the series pay first; the waiting cash pays only what they cannot
    const fromSeries = fee + fixed - orders.pay(fixed - Math.max(0, heldValue - fee));
    if (fee + fixed > 0) {
      const year = taxYearOf(m, first);
      const countedFees = (counted.custody ? fee : 0) + (counted.account ? fixed : 0);
      if (countedFees < fee + fixed) leftOut = true;
      feesThisYear += countedFees;
      if (counted.custody && fee > 0) custodyCounted = true;
      if (counted.account && fixed > 0) accountCounted = true;
      if (year === taxYearOf(T, first)) exitYearFees += countedFees;
      if (fromSeries > 0 && heldValue > 0) sellSlice(fromSeries, heldValue, m);
      tally.fee("custody", fee);
      tally.fee("fixed", fixed);
    }
    if (m === T) {
      // the cash of orders not placed is part of what is left, and no gain (F-24)
      cashAtExit += proceeds + orders.waiting;
      for (const s of held) {
        const gross = (s.face * price(s.maturity - T)) / 100;
        const commission = saleCommission(tariff.sell, gross, { fxRate: 1 });
        tally.fee("trade", commission);
        // the sale's commission off its consideration and the purchase commission in its cost, where counted (TXS-06, G-20)
        const inGain = (counted.sale ? commission : 0) + (counted.purchase ? s.commission : 0);
        if (inGain < commission + s.commission) leftOut = true;
        saleCommissions += inGain;
        saleGain += gross - s.cost - inGain;
        cashAtExit += gross - commission;
      }
      if (held.length > 0) {
        const atExit = book.on("taxAtExit");
        if (exitYearFees > 0 || saleCommissions > 0) atExit.cite("TXS-06");
        takeCounted(atExit, counted, { purchase: held.some((s) => s.commission > 0), sale: saleCommissions > 0, custody: exitYearFees > 0, account: exitYearFees > 0 });
        // the exit year's gains, the sale's with its slices', less its counted fees; its slices' tax was withheld at their sales
        taxedGain = saleGain + gainsThisYear - feesThisYear;
        const exit = unlessBlocked(() => exitTax(atExit, profile, T, taxedGain, atExit.rate("TXI-12", "rate"), true, interestThisYear, first));
        // a sale whose loss takes back what the year's slices withheld gets it back with the year's settling (TXI-12, TXS-05); an exit whose
        // tax is blocked has no tax to settle against, so the year's withholding stands and its value is before that tax (B3)
        const settled = exit.value ? exit.value.tax - withheldThisYear : 0;
        // G-23: the exit year's tax on its gains, less what its slices withheld (already the year's), which unused credit points could lower
        if (exit.value) tally.capitalTax(taxYearOf(T, first), exit.value.capitalGainsTax - withheldThisYear, taxedBeside(atExit, profile, T, first));
        if (settled >= 0) taxAtExit = settled;
        else {
          tally.taxDuring += settled;
          cashAtExit -= settled;
          givenBack = -settled;
        }
        blocked = exit.outcome;
        gainsThisYear += saleGain;
      }
    }
    if (closesTaxYear(m, T, first)) {
      const year = taxYearOf(m, first);
      // F-43: the year's discounts and, before the exit year, its capital gains above its fees, with `g` more of them, which a year's surtax is on
      const exitSale = m === T && held.length > 0;
      const surtaxOn = (g: number) => yearlySurtax(during, profile, interestThisYear + (exitSale ? 0 : Math.max(0, gainsThisYear + g - feesThisYear)), year);
      // the year's surtax leaves the account at the year's close: out of the cash waiting for the next order, then a slice of the series
      // held, as the fees are paid; at the horizon, out of what is left. A surtax slice's gain is a gain of the year, so it pays its own
      // surtax too, the cautious side (F-43)
      let surtax = surtaxOn(0);
      if (surtax > 0) {
        // the surtax is settled through the return, never withheld (TXG-11, G-21)
        tally.flag("G-21", m);
        if (m === T) cashAtExit -= surtax;
        else {
          const rest = surtax - orders.pay(surtax);
          const heldValue = held.reduce((v, s) => v + (s.face * price(Math.max(0, s.maturity - m))) / 100, 0);
          if (rest > 0 && heldValue > 0) surtax += sellSlice(Math.min(rest, heldValue), heldValue, m, (g) => surtaxOn(g) - surtaxOn(0));
        }
      }
      tally.taxDuring += surtax;
      surtaxPaid += surtax;
      // a year with no exit sale has its gains taxed at its slices' sales, the surtax's slice among them
      if (!exitSale) taxedAtSlices += Math.max(0, gainsThisYear - feesThisYear);
      closeYear(gainsThisYear, feesThisYear);
      interestThisYear = gainsThisYear = feesThisYear = withheldThisYear = 0;
    }
    const value = held.reduce((v, s) => v + (s.face * price(Math.max(0, s.maturity - m))) / 100, 0);
    tally.point(m, I[m]!, m < T ? value + orders.waiting : cashAtExit);
  }

  // `deductedFees` is what each year's counted fees took off its capital gains, at most that year's gains; `taxedAtSlices` the gains above
  // them in the years with no exit sale, withheld at the slices' sales (TXI-12, TXS-05); `lossUnused` a year's gains that are a loss, which
  // the commissions they count can make (TXS-06): no discount is set against it (G-07; whether TXI-17's "ריבית" reaches a discount is TXI
  // open question 22, so the run takes the cautious side, method F-24). With the exit year's taxed base they add up to every capital gain of the
  // run (the sale's and the slices') less the commissions counted.
  if (lossUnused > 0) tally.flag("G-07");
  // G-09: a discount was taxed at a redemption, at TXI-11's 15%; a run that sells every series before it redeems charges no 15%
  if (taxedDiscount > 0) tally.flag("G-09");
  // the figures rest on these rules whenever a slice was sold, a sale or not: the slices are sales during the run
  if (sliceGain !== 0) during.cite("TXI-12");
  // what a slice's gain counts beside its price is looked at wherever one was sold, and the rule is taken where it counted something
  if (sliceGain !== 0) during.peek.cite("TXS-06");
  if (deductedFees > 0 || sliceCommissions > 0) during.cite("TXS-06");
  // F-09, method §13: where a house's own words put an item into the slices' gains and it lowered their tax, the tax during the run rests
  // on that rule too (TXS-47), as the exit's does, so a run that ends on a redemption carries it
  if (sliceGain !== 0) takeCounted(during, counted, { purchase: sliceCommissions > 0, custody: deductedFees > 0 && custodyCounted, account: deductedFees > 0 && accountCounted });
  const nominal = cashAtExit - taxAtExit;
  // G-20: the same run with every item counted, the money it leaves at the exit against this run's: the tax its slices, its sale and its
  // surtax would not have charged, with what that cash would have bought in the meantime
  let g20: number | null = null;
  if (leftOut && !blocked && !reading.beside) {
    const all = runMakamUnder({ ...input, gainTax: { by: "self" } }, ctx, { beside: true });
    lookedAt(book.on("taxAtExit"), all.rules);
    if (all.outcome.code === "eligible") g20 = all.nominal - nominal;
  }
  // G-39: the same run with the commissions off each discount, the money it leaves at the exit against this run's: each redemption's lower
  // tax with what it bought through the rolls after it. A run whose exit tax is blocked (B3) is compared too: its redemptions were taxed
  // during the run, and both runs' values stand before the exit tax alike
  let g39: number | null = null;
  if (commissionsAtRedemption && !reading.beside) {
    const off = runMakamUnder(input, ctx, { offDiscount: true, beside: true });
    lookedAt(book.on("taxDuring"), off.rules);
    if (off.outcome.code === (blocked?.code ?? "eligible")) g39 = off.nominal - nominal;
  }
  // G-23: the credit points every resident has that the tax on the person's income leaves unused could lower the tax on the discounts and
  // the gains. G-20, G-23 and G-39 each bound how much more the run could leave, and are tested together, never past the run's tax (method
  // §13). G-39 rests on the house's price list, its commissions, so it is the account's (`Flag.account`)
  if (!reading.beside) {
    const raised = boundsRaised(ctx, { g20: Math.max(0, g20 ?? 0), g23: tally.pointsUnused(during, profile), g39: Math.max(0, g39 ?? 0) }, nominal, tally.taxDuring + taxAtExit);
    if (raised.g23) tally.flag("G-23", undefined, undefined, "tax");
    if (g39 !== null && raised.g39) tally.accountFlag("G-39", undefined, {});
    if (g20 !== null && raised.g20) flagLeftOut(tally, { lower: g20, indexAtExit: cpiAt(I, T), exitMonth: T, read: counted.read });
  }

  return tally.result(book, {
    exitMonth: T,
    nominal,
    index: I,
    taxAtExit,
    outcome: blocked,
    // what a reader needs to redo the tax: the sale's gain and the exit year's slice gains less that year's counted custody and account fees
    // (TXS-06), the gains taxed at the slices in the years with no sale, every discount taxed at a redemption (TXI-11), the loss no discount takes (G-07),
    // and the commissions the gains counted (TXS-06), which the discounts do not (G-39)
    detail: { saleGain, sliceGain, commissionsInGains: sliceCommissions + saleCommissions, exitYearSliceGain, exitYearFees: held.length > 0 ? exitYearFees : 0, deductedFees, taxedAtSlices, lossUnused, taxedGain, taxedDiscount, withheldAtSlices, givenBack, surtaxDuring: surtaxPaid },
    formulas: ["F-24", "F-12", ...(custodyLine ? ["F-14"] : []), ...(tariff.monthlyFee ? ["F-17"] : []), "F-40"],
  });
}
