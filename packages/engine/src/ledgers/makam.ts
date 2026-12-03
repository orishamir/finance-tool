// Makam held directly in a securities account (a security, not a wrapper: D6), bought at issue and rolled: F-24, with F-12
// commissions, F-14 custody where the account's member may charge it, and the F-40 exit for a sale before redemption.
import { custodyFee, fixedFee, saleCommission, tradeCommission, type Commission, type Custody } from "../formulas/fees.ts";
import { makamPrice } from "../formulas/holding-tax.ts";
import { closesTaxYear, contributions, cpiPath, taxYearOf, type Goal } from "../formulas/time.ts";
import { BlockedError, ruleBook } from "../resolver.ts";
import { acrossReadings } from "../open-readings.ts";
import { RUN_RESULT_FIELDS, type Outcome, type RunContext, type RunResult } from "../result.ts";
import { commissionsCounted, exitTax, flagCommissionsLeftOut, gainTaxOf, OrderCash, Tally, unlessBlocked, yearlySurtax, type GainTax, type Profile } from "./common.ts";

export interface MakamInput {
  goal: Goal;
  market: { inflation: number };
  /** A-22 yield to redemption; series term in months (12 for the yearly series, GOV-23). */
  makam: { yield: number; termMonths?: number };
  /**
   * Buy and sell lines for makam (F-12). `redeem` is the tariff's own line for a redemption where it names one (F-24); with
   * none, a redemption costs nothing. The custody line, if the tariff has one for makam (F-14), and the account's F-17 monthly fee in NIS,
   * which the account charges whatever it holds.
   */
  tariff: { buy?: Commission; sell?: Commission; redeem?: Commission; custody?: Custody; monthlyFee?: number };
  /**
   * F-14: a bank may not charge custody on makam (BRK-17, BANK-18); no rule limits a non-bank member's custody fee on
   * it (BRK-52), so there the tariff's custody line applies. Default `bank`, the case P-05's tariff (a bank's) is.
   */
  memberKind?: "bank" | "non-bank";
  profile?: Profile;
  /** F-09, G-20: who computes the tax on a sale, so which commissions its gain counts; absent, a withholder that confirms none (`gainTaxOf`). */
  gainTax?: GainTax;
}

interface Series {
  face: number;
  /** The price paid for it, against which its discount is measured at redemption (TXI-11). */
  cost: number;
  maturity: number;
  /**
   * The purchase commission paid on it. A sale's gain counts it in the cost where the gain's computation does (TXS-06, G-20); a redemption's
   * discount does not, since whether a commission lowers a discount taxed as interest is not in the rule base (G-39).
   */
  commission: number;
}

const DAYS = 365;

/**
 * F-24 Makam, rolled yearly. Each amount buys a new series at issue at `p = 100 / (1 + y)^(N/365)`; at
 * redemption the discount is interest taxed at TXI-11's rate and the net proceeds buy the next series. A
 * series still open at the horizon is sold at the price implied by the unchanged yield, its gain taxed as a
 * capital gain on an unlinked asset (TXI-12). A redemption pays the tariff's redemption line, once a month on the face value redeemed that
 * month: amounts with one maturity are one series, so one redemption. It comes out of the proceeds and does not reduce the taxed discount
 * (G-39: whether a commission lowers a discount taxed as interest is not in the rule base). A sale's gain counts the series' purchase
 * commission in its cost and the sale's commission off its consideration where the gain's computation counts them (TXS-06, as F-09), and
 * G-20 bounds what those left out could lower the tax by.
 * Custody and the account's monthly fee are paid by selling a slice of each series held: each slice is a sale before redemption, so its
 * own gain is a capital gain of its tax year (TXI-12), and that year's custody and account fees come off that year's capital gains (TXS-06).
 * A year whose capital gains are a loss, which the commissions they count can make, sets it against that year's discounts through the
 * annual return (TXI-17): the tax on the part it covers comes back at the year's close and buys the next series like any cash.
 * The account's fee the series cannot pay comes out of the cash waiting for the next order (F-17).
 * A purchase its cash cannot pay buys no series: the cash waits in the account, earning nothing, for the next purchase, and at the horizon
 * is part of what is left (F-12, F-24).
 */
export function runMakam(input: MakamInput, ctx: RunContext): RunResult {
  return acrossReadings(ctx, (c) => runMakamUnder(input, c), RUN_RESULT_FIELDS);
}

/** `runMakam` under the readings `ctx` holds (method §13). */
function runMakamUnder(input: MakamInput, ctx: RunContext): RunResult {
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
  tally.flag("G-09");
  // F-09: the commissions a sale's gain counts, by who computes its tax (G-20)
  const counted = commissionsCounted(gainTaxOf(input.gainTax));

  const price = (monthsLeft: number) => makamPrice(makam.yield, (DAYS * monthsLeft) / 12);
  let held: Series[] = [];
  const orders = new OrderCash(tariff.buy, { fxRate: 1 });
  const buy = (cash: number, maturity: number) => {
    const { trade, commission } = orders.buy(cash);
    // an order its cash cannot pay is not placed: the cash waits for the next one (F-12, F-24)
    if (!(trade > 0)) return;
    tally.fee("trade", commission);
    // The purchase commission is kept apart from the price paid: a sale's gain counts it (TXS-06), the taxed discount does not (G-39, flagged
    // where the series is redeemed).
    held.push({ face: (trade / price(term)) * 100, cost: trade, maturity, commission });
  };

  let cashAtExit = 0;
  let taxAtExit = 0;
  let exitCapitalGainsTax = 0;
  let saleGain = 0;
  let interestThisYear = 0;
  let exitYearInterest = 0;
  // TXI-17: a year's discounts, against which the year's capital loss is set
  const interestByYear = new Map<number, number>();
  let exitYearFees = 0;
  let taxedGain = 0;
  let taxedDiscount = 0;
  // capital gains realised on the slices sold to pay custody and the account's fee, and those fees, by tax year (TXI-12, TXS-06)
  const sliceGainByYear = new Map<number, number>();
  const feesByYear = new Map<number, number>();
  const add = (m: Map<number, number>, year: number, v: number) => m.set(year, (m.get(year) ?? 0) + v);
  let blocked: Outcome | undefined;
  // TXS-06: the commissions the capital gains counted, the slices' (their share of the purchase commissions) and the sale's (its own and
  // the purchase commissions of the paper it sold)
  let sliceCommissions = 0;
  let saleCommissions = 0;
  // G-20: the same gains with every commission counted, by tax year, the loss they would set against the discounts beyond the one set, and
  // whether any commission was left out
  const sliceGainAllByYear = new Map<number, number>();
  let saleGainAll = 0;
  let offsetLeftOut = 0;
  let leftOut = false;
  // a year's capital loss set against its discounts (TXI-17), and what is left of it
  let lossOffset = 0;
  let lossUnused = 0;
  const refundClaimed = profile.refundClaimed !== false;
  tally.point(0, 1, 0);

  for (let m = 1; m <= T; m++) {
    const cash = (m === 1 ? C[0]! : 0) + C[m]!;
    tally.paidIn += cash;
    if (cash > 0) buy(cash, m + term - 1);

    const redeemed = held.filter((s) => s.maturity === m);
    held = held.filter((s) => s.maturity !== m);
    let proceeds = 0;
    for (const s of redeemed) {
      const tax = discountRate * (s.face - s.cost);
      interestThisYear += s.face - s.cost;
      add(interestByYear, taxYearOf(m, first), s.face - s.cost);
      taxedDiscount += s.face - s.cost;
      tally.taxDuring += tax;
      proceeds += s.face - tax;
    }
    if (redeemed.length > 0) {
      const face = redeemed.reduce((sum, s) => sum + s.face, 0);
      const commission = Math.min(proceeds, tradeCommission(tariff.redeem, face, { fxRate: 1 }));
      tally.fee("trade", commission);
      if (commission > 0 || redeemed.some((s) => s.commission > 0)) tally.flag("G-39");
      proceeds -= commission;
    }
    // before the horizon the net proceeds buy the next series at once, so a redemption month holds paper when custody is counted
    if (m < T && proceeds > 0) {
      buy(proceeds, m + term);
      proceeds = 0;
    }
    // F-14 and F-17: a custody fee and the account's monthly fee on the series held at the month's price, paid by selling a slice of each.
    // A slice is a sale before redemption: its own gain is a capital gain of the month's tax year (TXI-12), and the year's custody and
    // account fees come off that year's capital gains (TXS-06), the exit year's off the sale gain with it, once. The account's fee is owed
    // whether or not a series is held: where the series cannot pay it, the cash waiting for the next order pays the rest, and what neither
    // can pay is not charged (F-17, as the securities run does).
    const heldValue = held.reduce((v, s) => v + (s.face * price(Math.max(0, s.maturity - m))) / 100, 0);
    const fee = custodyFee(custodyLine, m, heldValue);
    const fixed = fixedFee(tariff.monthlyFee, heldValue - fee + orders.waiting);
    // the series pay first; the waiting cash pays only what they cannot
    const fromSeries = fee + fixed - orders.pay(fixed - Math.max(0, heldValue - fee));
    if (fee + fixed > 0) {
      const year = taxYearOf(m, first);
      let sliceGain = 0;
      if (fromSeries > 0 && heldValue > 0) {
        const sold = fromSeries / heldValue;
        // a slice is a sale: its cost holds its share of the purchase commission where the gain's computation counts it (TXS-06, G-20)
        const heldPrice = held.reduce((c, s) => c + s.cost, 0);
        const heldCommission = held.reduce((c, s) => c + s.commission, 0);
        if (counted.purchase) sliceCommissions += sold * heldCommission;
        else if (heldCommission > 0) leftOut = true;
        held = held.map((s) => ({ ...s, face: s.face * (1 - sold), cost: s.cost * (1 - sold), commission: s.commission * (1 - sold) }));
        sliceGain = sold * (heldValue - heldPrice - (counted.purchase ? heldCommission : 0));
        add(sliceGainAllByYear, year, sold * (heldValue - heldPrice - heldCommission));
      }
      tally.fee("custody", fee);
      tally.fee("fixed", fixed);
      // a year whose fees the waiting cash paid alone has no slice, and its fees still come off its capital gains (TXS-06)
      add(sliceGainByYear, year, sliceGain);
      add(feesByYear, year, fee + fixed);
      if (year === taxYearOf(T, first)) exitYearFees += fee + fixed;
    }
    if (closesTaxYear(m, T, first)) {
      tally.taxDuring += yearlySurtax(during, profile, interestThisYear, taxYearOf(m, first));
      if (m === T) exitYearInterest = interestThisYear;
      interestThisYear = 0;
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
        saleGainAll += gross - commission - s.cost - s.commission;
        cashAtExit += gross - commission;
      }
      if (held.length > 0) {
        const atExit = book.on("taxAtExit");
        if (exitYearFees > 0 || saleCommissions > 0) atExit.cite("TXS-06");
        taxedGain = saleGain + (sliceGainByYear.get(taxYearOf(T, first)) ?? 0) - exitYearFees;
        const exit = unlessBlocked(() => exitTax(atExit, profile, T, taxedGain, atExit.rate("TXI-12", "rate"), true, exitYearInterest, first));
        taxAtExit = exit.value?.tax ?? 0;
        exitCapitalGainsTax = exit.value?.capitalGainsTax ?? 0;
        blocked = exit.outcome;
      }
    }
    // TXI-17: a year's capital gains, the exit sale's with the exit year's, that are a loss are set against the year's discounts, interest
    // on securities taxed at no more than the rule's rate, through the annual return (A-14): the discount's tax on the part the loss covers
    // comes back at the year's close. What the discounts cannot take is left unused (G-07). The surtax stays on the year's whole discount.
    if (closesTaxYear(m, T, first)) {
      const year = taxYearOf(m, first);
      const loss = Math.max(0, -((sliceGainByYear.get(year) ?? 0) + (m === T ? saleGain : 0)));
      const interest = interestByYear.get(year) ?? 0;
      let offset = 0;
      // G-20: the loss the year's gains would make with every commission counted, set against the same discounts
      const lossAll = Math.max(0, -((sliceGainAllByYear.get(year) ?? 0) + (m === T ? saleGainAll : 0)));
      const offsets = (loss > 0 || lossAll > 0) && interest > 0 && refundClaimed && discountRate <= during.peek.rate("TXI-17", "max_interest_rate_for_offset");
      if (offsets) offsetLeftOut += Math.min(lossAll, interest) - Math.min(loss, interest);
      if (loss > 0 && offsets) {
        offset = Math.min(loss, interest);
        during.took("TXI-17");
        const back = discountRate * offset;
        tally.taxDuring -= back;
        // before the horizon the tax back buys the next series like any cash; at the horizon it is part of what is left
        if (m < T) buy(back, m + term);
        else cashAtExit += back;
      }
      lossOffset += offset;
      lossUnused += loss - offset;
    }
    const value = held.reduce((v, s) => v + (s.face * price(Math.max(0, s.maturity - m))) / 100, 0);
    tally.point(m, I[m]!, m < T ? value + orders.waiting : cashAtExit);
  }

  // A year with no sale owes nothing on its slices: a slice's gain is less than its value, which is the fee it pays, so the year's fees
  // always cover its slices' gains. `deductedFees` is what the fees took off capital gains, year by year, at most each year's gains. A year
  // whose gains are a loss, which the commissions they count can make (TXS-06), sets it against the year's discounts (`lossOffset`, TXI-17)
  // and leaves the rest unused (`lossUnused`, G-07). With the taxed base they add up to every capital gain of the run (the sale's and the
  // slices').
  const exitYear = taxYearOf(T, first);
  let deductedFees = 0;
  let sliceGain = 0;
  const years = new Set(sliceGainByYear.keys());
  if (held.length > 0) years.add(exitYear);
  for (const year of years) {
    const g = sliceGainByYear.get(year) ?? 0;
    sliceGain += g;
    const gains = g + (year === exitYear && held.length > 0 ? saleGain : 0);
    deductedFees += Math.min(feesByYear.get(year) ?? 0, Math.max(0, gains));
  }
  if (lossUnused > 0) tally.flag("G-07");
  // the figures rest on these rules whenever a slice was sold, a sale or not: the slices are sales during the run
  if (sliceGain !== 0) during.cite("TXI-12");
  if (deductedFees > 0 || sliceCommissions > 0) during.cite("TXS-06");
  // G-20: the exit year's taxed gain with every commission counted, and the discounts' tax a loss of theirs would have taken back, at the same
  // 15% (TXI-11, TXI-12)
  if (leftOut && !blocked) {
    const gainAllCounted = held.length > 0 ? saleGainAll + (sliceGainAllByYear.get(exitYear) ?? 0) - exitYearFees : 0;
    flagCommissionsLeftOut(tally, ctx, { rate: discountRate, gain: held.length > 0 ? taxedGain : 0, gainAllCounted, beyond: offsetLeftOut, taxCap: exitCapitalGainsTax + tally.taxDuring, left: cashAtExit - taxAtExit, indexAtExit: I[T]!, exitMonth: T });
  }

  return tally.result(book, {
    exitMonth: T,
    nominal: cashAtExit - taxAtExit,
    index: I,
    taxAtExit,
    outcome: blocked,
    // what a reader needs to redo the tax: the sale's gain and the exit year's slice gains less that year's custody and account fees (TXS-06),
    // every discount taxed at a redemption (TXI-11) and the capital loss set against it (TXI-17), and the commissions the gains counted
    // (TXS-06), which the discounts do not (G-39)
    detail: { saleGain, sliceGain, commissionsInGains: sliceCommissions + saleCommissions, exitYearSliceGain: sliceGainByYear.get(exitYear) ?? 0, exitYearFees: held.length > 0 ? exitYearFees : 0, deductedFees, lossOffset, lossUnused, taxedGain, taxedDiscount },
    formulas: ["F-24", "F-12", ...(custodyLine ? ["F-14"] : []), ...(tariff.monthlyFee ? ["F-17"] : []), "F-40"],
  });
}
