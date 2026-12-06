// A fund's country as the rule base knows it: the rows of F-107's table (the tax a fund bears on what it receives from its index), what
// F-20 reads of the tax that country takes from the fund's distribution to an Israeli resident, and what it taxes the fund itself on. A
// page that asks whether a fund of a country can be priced, or what its yearly fee holds, asks this, so it asks what the run reads.
import { unreachable, assertNever } from "@finance-tool/schema";

/** The fund countries the rule base has rules for: F-107's table has a row for each (TXF-54 to TXF-57). */
export type FundCountry = "ireland" | "luxembourg" | "us" | "israel";

/** A fund record's domicile as its country; undefined for a country the rule base has no rules for, or one not known (TXF-53). */
export function fundCountryOf(domicile: string): FundCountry | undefined {
  switch (domicile) {
    case "IE":
      return "ireland";
    case "LU":
      return "luxembourg";
    case "US":
      return "us";
    case "IL":
      return "israel";
    default:
      return undefined;
  }
}

/** A foreign fund's country: what `Fund.domicile` holds (F-20). */
export type ForeignFundCountry = Exclude<FundCountry, "israel">;

/** A figure the run reads from a rule. */
export interface RuleFigure {
  readonly rule: string;
  readonly figure: string;
}

/**
 * F-20: what a foreign fund's country deducts from the fund's distribution to an Israeli resident. Nothing, by the rule that says so; or a
 * dividend's withholding under the treaty (`treaty`), whose rate depends on a form the payer holds: one rate with it (`withForm`), another
 * without it (`withoutForm`), whose rule also says what happens without the form.
 */
export type DistributionWithholding = { readonly kind: "none"; readonly rule: string } | { readonly kind: "treaty-dividend-by-form"; readonly treaty: string; readonly withForm: RuleFigure; readonly withoutForm: RuleFigure; readonly noTreaty: string };

/** F-20, by the fund's country: its withholding on a distribution. */
export const DISTRIBUTION_WITHHOLDING: Readonly<Record<ForeignFundCountry, DistributionWithholding>> = {
  ireland: { kind: "none", rule: "TXF-28" },
  luxembourg: { kind: "none", rule: "TXF-62" },
  // a US fund is a US corporation for the treaty, so the tax withheld on its distribution is a dividend's (TXF-41), at the treaty's rate
  // with a W-8BEN (TXF-12) and TXF-13's without one; with no treaty at all, the country's own rate, TXF-53's 30%, the most it withholds
  us: {
    kind: "treaty-dividend-by-form",
    treaty: "TXF-41",
    withForm: { rule: "TXF-12", figure: "us_withholding" },
    withoutForm: { rule: "TXF-13", figure: "us_withholding_without_form" },
    noTreaty: "TXF-53",
  },
};

/** A record's domicile as the run's `Fund.domicile`: a foreign country whose withholding on a distribution F-20 reads. */
export function distributionCountryOf(domicile: string): ForeignFundCountry | undefined {
  const c = fundCountryOf(domicile);
  return c === "israel" ? undefined : c;
}

/**
 * Whether F-20 knows the tax on a distribution by a fund of this domicile: an Israeli fund's is Israel's own (TXS-10), a foreign fund's
 * what its country's row in `DISTRIBUTION_WITHHOLDING` says; not for a country the rule base has no rules for, or one not known.
 */
export function distributionTaxKnown(domicile: string): boolean {
  const c = fundCountryOf(domicile);
  if (c === undefined) return false;
  if (c === "israel") return true;
  const row = DISTRIBUTION_WITHHOLDING[c];
  switch (row.kind) {
    case "none":
    case "treaty-dividend-by-form":
      return true;
    default:
      return assertNever(row);
  }
}

/** A tax a fund's country charges the fund itself, by its name: the site's words for it are looked up by this name. */
export type CountryTaxName = "subscription-tax";

/** A tax a fund's country charges the fund itself, and the rule that says what it is and where the run counts it. */
export interface CountryTax {
  readonly tax: CountryTaxName;
  readonly rule: string;
}

/**
 * What a fund's country taxes the fund itself on, as the run reads it: nothing, by the rule that says so; taxes the fund pays out of its
 * assets that its published cost already holds (`in-fee`), so the run counts them in the fund's yearly fee and not again; or `not-read`,
 * where no rule read says what the country taxes a fund on, and the run counts no such tax.
 */
export type CountryFundTax = { readonly kind: "none"; readonly rule: string } | { readonly kind: "in-fee"; readonly taxes: readonly CountryTax[] } | { readonly kind: "not-read" };

export const COUNTRY_FUND_TAX: Readonly<Record<FundCountry, CountryFundTax>> = {
  ireland: { kind: "none", rule: "TXF-66" },
  // the subscription tax, where the fund pays it, is a payment from its assets that the EU cost methods count in its TER or ongoing charges,
  // the fee the run charges (TXF-65, the method's reading)
  luxembourg: { kind: "in-fee", taxes: [{ tax: "subscription-tax", rule: "TXF-65" }] },
  us: { kind: "not-read" },
  israel: { kind: "not-read" },
};

/** The taxes a fund's country charges the fund itself that the fund's yearly fee already holds. */
export function taxesInFeeOf(country: FundCountry): readonly CountryTax[] {
  const row = COUNTRY_FUND_TAX[country];
  switch (row.kind) {
    case "in-fee":
      return row.taxes;
    case "none":
    case "not-read":
      return [];
    default:
      return unreachable(row, "taxesInFeeOf: row.kind is of no kind a case handles");
  }
}

/** The taxes the country of a fund of this domicile charges the fund itself that its yearly fee already holds; none for a country without rules. */
export function countryTaxesInFee(domicile: string): readonly CountryTax[] {
  const c = fundCountryOf(domicile);
  return c ? taxesInFeeOf(c) : [];
}
