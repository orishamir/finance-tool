// What the tests give a typed fund: the five answers a save asks for, checked (`asAnswered`), and what the panel needs for a price: a fund
// bought on an exchange is bought in whole units and has no price without its unit price (F-109, `customFundGaps`).
import { answered, draftPriceUnit, type AnsweredDraft, type FundDraft } from "./custom-entries";

/** A draft with the least unit price its unit takes, one cent or one agora, where it is bought on an exchange, which buys nearly as by amount. A unit price the draft already has is kept. */
export function withCent<D extends Pick<FundDraft, "buyAt" | "unitPrice">>(d: D): D {
  if (d.unitPrice) return d;
  const unit = draftPriceUnit(d);
  return unit ? { ...d, unitPrice: { value: unit === "agorot" ? 1 : 0.01, unit } } : d;
}

/** A draft the test gives its five answers (`answered`), as the type a save takes; one that lacks any is the test's own mistake. */
export function asAnswered(d: FundDraft): AnsweredDraft {
  if (!answered(d)) throw new Error(`the test's draft lacks an answer a save asks for: ${JSON.stringify({ buyAt: d.buyAt, country: d.country, fixed: d.fixed, payout: d.payout, tracking: d.tracking })}`);
  return d;
}
