// data/instruments/exposures/: one record per exposure type. docs/data-schema.md §3.4.
// Strict: a field the schema does not name is an error.
import { z } from "zod";
import { isoDate, productId, valueObject } from "../value.ts";

/** An exposure record's `kind`. */
export const exposureKind = z.enum(["equity_index", "bond_index", "cash_like", "mixed", "commodity", "other"]);

export const exposureRecord = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "id is lowercase ASCII, digits and single hyphens"),
  names: z.strictObject({ he: z.array(z.string().min(1)), en: z.array(z.string().min(1)) }),
  /** One Hebrew line on what the money is invested in (flows 6.6), shown under the h1 and on the guide list. */
  one_line_he: z.string().min(1).optional(),
  kind: exposureKind,
  /** ISO 4217 code, e.g. "USD", "ILS". */
  currency: z.string().regex(/^[A-Z]{3}$/, "currency is an ISO 4217 code"),
  cash_like: z.boolean(),
  return_source: z.strictObject({ mode: z.enum(["entered", "series"]), series: z.string().min(1).nullable() }),
  /** Fund records under data/funds/, as `fund:<id>`; other entries are free text until the fund record exists. */
  variants: z.array(z.string().min(1)),
  /** Wrappers that can hold this exposure (data-schema §3.4). */
  wrapper_ids: z.array(productId).optional(),
  rule_ids: z.array(z.string().min(1)).optional(),
  open_questions: z.array(z.string().min(1)).optional(),
  /** S5: true when the index is made of Israeli companies. Left out for cash, bond and general tracks. */
  constituents_israeli: z.boolean().optional(),
  /** true when the index holds shares priced in currencies other than `currency` (ETF-48: MSCI World's 23 countries). A
   * fund that neutralises `currency` keeps the others, against it. Left out for a one-currency index. */
  other_currencies: z.boolean().optional(),
  /**
   * F-107: the index's US shares as an Irish fund that holds them meets them, from the index provider's own factsheet. `yield` is the
   * dividend yield of those shares (`pct_per_year`); `weight` is their share of the index (`pct`), left out when the index is made of US
   * companies only. Left out where the provider prints no dividend yield.
   */
  us_dividends: z.strictObject({ yield: valueObject, weight: valueObject.optional() }).optional(),
  /**
   * F-133: the rule whose figures give what the index's net version deducts from each company country's dividends, the index provider's
   * own (MSCI's TXF-59, S&P's ETF-126). Left out where that deduction is not known (the NASDAQ-100, which prints no yield) or the index has
   * no net version on the records.
   */
  net_deduction_rule: z.string().regex(/^[A-Z0-9]+-[A-Z0-9]+$/, "a rule id").optional(),
  checked: isoDate,
});

export type ExposureRecord = z.infer<typeof exposureRecord>;
