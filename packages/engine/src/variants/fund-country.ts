// A fund's country as the rule base knows it: the rows of F-107's table (the tax a fund bears on what it receives from its index) and what
// F-20 reads of the tax that country takes from the fund's distribution to an Israeli resident. A page that asks whether a fund of a
// country can be priced asks this, so it asks what the run reads.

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

/**
 * F-20: what a foreign fund's country deducts from the fund's distribution to an Israeli resident. Nothing, by the rule that says so; or
 * the US withholding, a dividend's (TXF-41), whose rate depends on the W-8BEN (TXF-12, TXF-13).
 */
export type DistributionWithholding = { kind: "none"; rule: string } | { kind: "us" };

/** F-20, by the fund's country: its withholding on a distribution. */
export const DISTRIBUTION_WITHHOLDING: Record<ForeignFundCountry, DistributionWithholding> = {
  ireland: { kind: "none", rule: "TXF-28" },
  luxembourg: { kind: "none", rule: "TXF-62" },
  us: { kind: "us" },
};

/** A record's domicile as the run's `Fund.domicile`: a foreign country whose withholding on a distribution F-20 reads. */
export function distributionCountryOf(domicile: string): ForeignFundCountry | undefined {
  const c = fundCountryOf(domicile);
  return c === "israel" ? undefined : c;
}

/**
 * Whether F-20 knows the tax on a distribution by a fund of this domicile: an Israeli fund's is Israel's own (TXS-10), a foreign fund's
 * its country's row; not for a country the rule base has no rules for, or one not known.
 */
export const distributionTaxKnown = (domicile: string): boolean => fundCountryOf(domicile) !== undefined;

/**
 * What a fund's country takes that the run does not count, each said by the fund's labels: a tax on the fund itself whose rate the rule
 * base does not hold (Luxembourg's subscription tax, TXF-62), and a redemption or sale of units, which the rule on the country's tax on
 * distributions does not reach and no rule read covers (TXF-62).
 */
export type CountryTaxLeftOut = "fund-tax" | "exit";
export const COUNTRY_TAX_LEFT_OUT: Record<FundCountry, readonly CountryTaxLeftOut[]> = {
  ireland: [],
  luxembourg: ["fund-tax", "exit"],
  us: [],
  israel: [],
};

/** What the country of a fund of this domicile takes that the run does not count (`COUNTRY_TAX_LEFT_OUT`); none for a country without rules. */
export function countryTaxLeftOut(domicile: string): readonly CountryTaxLeftOut[] {
  const c = fundCountryOf(domicile);
  return c ? COUNTRY_TAX_LEFT_OUT[c] : [];
}
