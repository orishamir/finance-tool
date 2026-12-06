// The index page's receipt in whole shekels (F-91, F-106, F-109, F-129, F-130): what was paid in, what the index added before any cost,
// what the account's fees and the fund took, what the cash waiting for a whole unit did, all in the shekels of the horizon down to the value
// the account and the fund leave there; then what the inflation takes from that on the way to today's money, the state (F-91) in today's
// money, and what is left, written so that the lines add up as a reader adds them: paid in + added − account − fund − waiting − inflation − tax = left. Each figure is
// its own rounding where it can be; the rounding that makes them agree goes to the cost lines only, the account's to its own lines (its total
// is the account's fees, `accountFees`). What no single line of the account explains (F-91's remainder) is shared among its lines in
// proportion to their size (`jointLines`), so the lines add up to the account's fees with no line of the remainder's own.
import { invest as copy } from "../copy";
import { fmt } from "./format";
import { wholeParts } from "./whole-parts";
import { accountSum, type PairCosts } from "./invest";
import { computed, sumOf, withCatchesOf, type SiteValue } from "./value";
import { defined } from "@finance-tool/schema";

export interface ReceiptAmounts {
  readonly paidIn: number;
  /** F-91's X less what was paid in: what the index added before any cost. */
  readonly added: number;
  readonly tax: number;
  /** The account's fees, and its lines in `pc.dealLines` order, else `pc.account`'s, with the remainder last. */
  readonly account: number;
  readonly accountLines: readonly number[];
  readonly remainder: number;
  readonly fund: number;
  /** F-109: what the cash waiting for a whole unit did against the fund, a cost above zero and a gain below; 0 by amount. Not a fee. */
  readonly waiting: number;
  readonly left: number;
  /** What is left less what was paid in. */
  readonly gain: number;
}

/** Every line in today's money (F-91's receipt): paid in at today's prices (F-106) + added − tax − account − fund − waiting = left. */
export function receiptAmounts(pc: PairCosts): ReceiptAmounts {
  return amountsAt(pc, 1, pc.paidIn.value as number);
}

/** The receipt as it is written (F-129, F-130), top to bottom. */
export interface ReceiptChain {
  /** The lines in the shekels of the horizon: each F-91 figure times `I_T` (`pc.index`), what was paid in as the run paid it (F-05). */
  readonly nominal: ReceiptAmounts;
  /** paid in + added − account − fund − waiting, in the shekels of the horizon: what the account and the fund leave there (F-129's `B^nom`). */
  readonly beforeTax: number;
  /** The same in today's money: what is left and the state's part, both in today's money (F-130's `B^real`). */
  readonly beforeTaxToday: number;
  /** What bringing it to today's money takes: `beforeTax − beforeTaxToday`. */
  readonly inflation: number;
  /** The tax (F-91's state) in today's money, as `receiptAmounts` writes it. */
  readonly tax: number;
  /** What is left in today's money: `beforeTaxToday − tax`. */
  readonly left: number;
}

export function receiptChain(pc: PairCosts): ReceiptChain {
  const nominal = amountsAt(pc, pc.index.value as number, pc.paidInNominal.value as number);
  const real = receiptAmounts(pc);
  const beforeTax = nominal.paidIn + nominal.added - nominal.account - nominal.fund - nominal.waiting;
  const beforeTaxToday = real.left + real.tax;
  return { nominal, beforeTax, beforeTaxToday, inflation: beforeTax - beforeTaxToday, tax: real.tax, left: real.left };
}

/** The receipt's whole shekels with every figure at the horizon times `scale` (1: today's money) and what was paid in as given. */
function amountsAt(pc: PairCosts, scale: number, paidInGiven: number): ReceiptAmounts {
  const of = (v: SiteValue): number => (typeof v.value === "number" ? v.value * scale : 0);
  const paidIn = Math.round(paidInGiven);
  const base = Math.round(pc.base * scale);
  const left = Math.round((pc.left.value as number) * scale);
  const account = Math.round(pc.accountFees * scale);
  const waiting = Math.round(pc.waitingN * scale);
  // the account's own lines: a deal's own fees where it is priced by a deal (F-128), else the tariff's lines, each with its share of the
  // remainder where it can take one, else the remainder after them
  const joint = jointShares(pc);
  const lines = joint ? [...wholeParts(joint.map((x) => x * scale), account), 0] : wholeParts([...ownLines(pc).map((l) => of(l.cost)), pc.interaction * scale], account);
  // a tax under half a shekel (zero, or the engine's float dust around it) takes no rounding: the shekel the whole figures leave goes to the
  // fund, so a zero tax never reads "+1 ₪"
  const [fund, tax] = wholeParts([of(pc.fund), of(pc.tax)], base - left - waiting - account, [true, Math.abs(of(pc.tax)) >= 0.5]);
  return { paidIn, added: base - paidIn, tax: defined(tax, "tax is there"), account, accountLines: lines.slice(0, -1), remainder: defined(lines.at(-1), "lines.at(-1) is there"), fund: defined(fund, "fund is there"), waiting, left, gain: left - paidIn };
}

/** The account's own lines: a deal's own fees where it is priced by a deal (F-128), else the price list's. */
const ownLines = (pc: PairCosts) => pc.dealLines ?? pc.account;

/** The line of math F-91 draws for a line's share (`L_f = ℓ_f × fees / S`), with the input each of its symbols stands for. */
const JOINT_WORKING = { kind: "formula", entry: "F-91", line: 0, symbols: { [copy.pair.joint.line]: String.raw`\ell_f`, [copy.pair.joint.fees]: "fees", [copy.pair.joint.lines]: "S" } } as const;

/**
 * Each account line's share of the account's fees (F-91, "Rounding"), in today's money: `L_f = ℓ_f × fees / S`, so they add up to the
 * fees. Null where no share can be taken, so the remainder keeps its own line: where it holds more than what the lines take from each
 * other's money, a deal's (F-128) or a whole-unit run's lines (F-109), each what was paid on it carried, whose remainder holds what the
 * orders placed in other months did and the surtax on the carried money's distributions; fees not above zero (a share would turn every
 * line below zero, money given back), no line, a line under zero, or lines that come to nothing.
 */
function jointShares(pc: PairCosts): readonly number[] | null {
  if (pc.dealLines || pc.units) return null;
  const at = ownLines(pc).map((l) => (typeof l.cost.value === "number" ? l.cost.value : Number.NaN));
  const sum = at.reduce((a, x) => a + x, 0);
  if (at.length === 0 || at.some((x) => !Number.isFinite(x) || x < 0) || !(sum > 0) || !(pc.accountFees > 0)) return null;
  return at.map((x) => (x * pc.accountFees) / sum);
}

/**
 * The account's lines with their shares (`jointShares`) as figures of F-91, each working the line of math F-91 draws with the line alone,
 * the account's fees and the lines alone added up. Each keeps the line's own catches: the fees and the lines added up carry every line's,
 * each of which its own line says. Null where the remainder keeps its own line.
 */
export function jointLines(pc: PairCosts, today: string): readonly SiteValue[] | null {
  const shares = jointShares(pc);
  const own = ownLines(pc).map((l) => l.cost);
  if (!shares || own.length === 0) return null;
  const fees = accountSum(pc, copy.pair.joint.fees, today);
  // each line under its own name, two of one name told apart by their order
  const named: Record<string, SiteValue> = {};
  for (const [i, v] of own.entries()) named[v.about !== undefined && v.about !== "" && !(v.about in named) ? v.about : `${v.about ?? ""} (${i + 1})`] = v;
  const lines = sumOf(named, "F-91", { today, about: copy.pair.joint.lines });
  return own.map((v, i) => withCatchesOf(computed(shares[i] ?? 0, "nis", "F-91", { [copy.pair.joint.line]: v, [copy.pair.joint.fees]: fees, [copy.pair.joint.lines]: lines }, { today, about: v.about, working: JOINT_WORKING }), v));
}

/**
 * One of the account's lines as the receipt writes them, with its whole shekels from `ReceiptAmounts`: a deal's own fee (F-128), a price
 * list's line, or the remainder no single line explains, whether the account is a house's price list or the person's deal.
 */
export type AccountLine =
  | { readonly kind: "deal"; readonly key: string; readonly fee: string; readonly name: string; readonly cost: SiteValue; readonly amount: number }
  | { readonly kind: "list"; readonly key: string; readonly line: PairCosts["account"][number]["line"]; readonly cost: SiteValue; readonly amount: number }
  | { readonly kind: "remainder"; readonly key: "remainder"; readonly cost: SiteValue; readonly amount: number };

/**
 * The account's lines in the receipt's order, each with its share of `r.account` (the remainder only where it is not zero); a line's figure
 * holds its share of the remainder where the lines take it (`jointLines`).
 */
export function accountLinesOf(pc: PairCosts, r: ReceiptAmounts, today: string): readonly AccountLine[] {
  // `r.accountLines` holds one whole figure for each of the lines, in their order (`amountsAt`)
  const amount = (i: number): number => {
    const n = r.accountLines[i];
    if (n === undefined) throw new Error(`accountLinesOf: the receipt has no whole figure for the account's line ${i}`);
    return n;
  };
  const joint = jointLines(pc, today);
  const cost = (v: SiteValue, i: number): SiteValue => joint?.[i] ?? v;
  const own: readonly AccountLine[] = pc.dealLines
    ? pc.dealLines.map((l, i) => ({ kind: "deal", key: l.fee, fee: l.fee, name: l.name, cost: cost(l.cost, i), amount: amount(i) }))
    : pc.account.map((l, i) => ({ kind: "list", key: l.line, line: l.line, cost: cost(l.cost, i), amount: amount(i) }));
  return r.remainder !== 0 ? [...own, { kind: "remainder", key: "remainder", cost: pc.remainder, amount: r.remainder }] : own;
}

/**
 * A cost line's amount as the receipt writes it, isolated in Hebrew: what was taken with a true minus ("−1,057 ₪"), and a line below zero
 * (the remainder of the account's fees together, the cash waiting for a unit while the fund fell, or a part the whole-shekel rounding took
 * under zero) with a plus, as the money it gave back ("+3 ₪"), so it never reads as one more cost.
 */
export const takenWords = (n: number): string => fmt.signedNisWhole(-n);
