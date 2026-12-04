// What the tests give a typed fund that the panel needs for a price: a fund bought on an exchange is bought in whole units and has no price
// without its unit price (F-109, `customFundGaps`).
import { draftPriceUnit, type FundDraft } from "./custom-entries";

/**
 * A draft with the least unit price its unit takes, one cent or one agora, where it is bought on an exchange, which buys nearly as by amount;
 * `currencyOfIndex` as the panel passes it, the index's currency. A unit price the draft already has is kept.
 */
export function withCent<D extends Pick<FundDraft, "buyAt" | "country" | "unitPrice">>(d: D, currencyOfIndex: string | null = null): D {
  if (d.unitPrice) return d;
  const unit = draftPriceUnit(d, currencyOfIndex);
  return unit ? { ...d, unitPrice: { value: unit === "agorot" ? 1 : 0.01, unit } } : d;
}
