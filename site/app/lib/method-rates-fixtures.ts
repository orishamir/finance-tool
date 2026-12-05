// F-107 (b)'s table as docs/method.md prints it, as the figures of the rules it names, in percent: what a test of the logic of the tax
// inside a fund runs on, so that a refresh of data/rules/ never moves it. The engine's own tests hold the same table as a rate
// (packages/engine/test/inside-tax.test.ts, `methodRate`).
import type { RuleRecord } from "@finance-tool/schema";

/** Each cell's rate where the fund's claim is accepted, and each company country's own rate (TXF-53), as method F-107 (b) prints them. */
export const METHOD_RATES: Record<string, Record<string, number>> = {
  "TXF-53": { us: 30, uk: 0, ch: 35, fr: 25, de: 26.375, nl: 15, jp: 15.315, ca: 25 },
  "TXF-16": { irish_fund_us_dividend_treaty_rate: 15 },
  "TXF-54": { ch_accepted: 15, fr_accepted: 0, de_accepted: 15 },
  "TXF-55": { fr_accepted: 0, de_accepted: 15 },
  "TXF-56": { us: 0, ch: 15, fr_treaty: 15, de_accepted: 15, jp_treaty: 10, ca_treaty: 15 },
  "TXF-57": { us_accepted: 25, ch_accepted: 15, fr_accepted: 0, de_accepted: 15 },
};

/** The rules with F-107 (b)'s figures set to the method's table (`METHOD_RATES`), every other rule and field as given. */
export function withMethodRates<R extends Pick<RuleRecord, "id" | "figures">>(rules: readonly R[]): R[] {
  return rules.map((r) => {
    const over = METHOD_RATES[r.id];
    if (!over) return r;
    const figures = { ...r.figures };
    for (const [name, pct] of Object.entries(over)) {
      const f = figures[name];
      if (!f || Array.isArray(f) || "by_tax_year" in f) throw new Error(`${r.id} holds no single figure ${name}`);
      figures[name] = { ...f, value: pct };
    }
    return { ...r, figures };
  });
}
