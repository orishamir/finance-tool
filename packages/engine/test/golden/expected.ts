// Golden expected values, copied from tests/golden/scenarios.md ("Independent check" lines, approved by
// the founder) and, for year-end series, from tests/golden/workings.md. Never edit a value here to make a
// test pass: golden.test.ts checks that every value below appears verbatim in its scenario's section.
import { readFileSync } from "node:fs";

const root = new URL("../../../../", import.meta.url);
const scenarios = readFileSync(new URL("tests/golden/scenarios.md", root), "utf8");
const workings = readFileSync(new URL("tests/golden/workings.md", root), "utf8");
const toleranceFile = JSON.parse(
  readFileSync(new URL("data/parameters/golden-tolerance.json", root), "utf8"),
);

/** P-06: 1 NIS or 0.01%, whichever is larger (docs/parameters-rationale.md). */
export const tolerance = {
  absNis: toleranceFile.abs_nis.value as number,
  relPct: toleranceFile.rel_pct.value as number,
};

export function withinTolerance(actual: number, expected: number): boolean {
  const allowed = Math.max(tolerance.absNis, (Math.abs(expected) * tolerance.relPct) / 100);
  return Math.abs(actual - expected) <= allowed;
}

/** The text of one scenario in scenarios.md and in workings.md, e.g. "S14". */
export function sectionText(id: string): string {
  const pick = (doc: string) => {
    const start = doc.search(new RegExp(`^### ${id} `, "m"));
    if (start < 0) return "";
    const rest = doc.slice(start + 4);
    const end = rest.search(/^#{2,3} /m);
    return end < 0 ? rest : rest.slice(0, end);
  };
  return `${pick(scenarios)}\n${pick(workings)}`;
}

/** 86024.8 → "86,024.80", the way the scenario text prints it. */
export function printed(value: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Whether the scenario text prints this value: "83,641.00" may be printed "83,641", and zero as "0". */
export function isPrinted(text: string, value: number): boolean {
  const forms = [printed(value)];
  if (Number.isInteger(value)) forms.push(value.toLocaleString("en-US"));
  return forms.some((f) => new RegExp(`(^|[^\\d.,])${f.replace(/[.,]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(text));
}

// S50 (a tie, F-80), copied from its "Independent check" line in scenarios.md and its table in workings.md. s50-tie.test.ts checks
// each against its scenario text. `g23A2` and `g23A`: how much the credit points no other income uses could take off each bank's tax
// (method G-23, nominal).
export const r2Expected = {
  s50: { bankA2: 132_199.96, bankA: 132_127.51, gapPct: 0.05, g23A2: 2_341.12, g23A: 2_340.95 },
};

// Release 4 scenarios: S44, S45 (provider workbench, F-63), copied from the
// "Independent check" lines in scenarios.md and the tables in workings.md. r4.test.ts checks each against its scenario text.
/**
 * One provider row of S44: horizon cost (real), year-1 cost (nominal, liquidation value at 12), year-1 fees paid, the cost by type (real,
 * horizon), and `g23`, how much the credit points no other income uses could take off the row's tax (method G-23, nominal).
 */
interface S44Row {
  cost: number;
  year1: number;
  fees1: number;
  trade: number;
  custody: number;
  fixed: number;
  g23: number;
}
export const r4Expected = {
  s44: {
    oneOrder: {
      cAverage: { cost: 1_074.65, year1: 232.72, fees1: 228.64, trade: 191.59, custody: 0, fixed: 882.42, g23: 2_376.39 },
      cList: { cost: 1_473.44, year1: 317.91, fees1: 312.09, trade: 590.38, custody: 0, fixed: 882.33, g23: 2_369.9 },
      bAverage: { cost: 2_382.8, year1: 259.06, fees1: 255.76, trade: 513.99, custody: 1_861.67, fixed: 0, g23: 2_367.06 },
      aAverage: { cost: 2_896.39, year1: 303.49, fees1: 299.65, trade: 565.98, custody: 2_320.51, fixed: 0, g23: 2_361.39 },
      /** S45: bank A with an entered 0.1% min 10. */
      aEntered: { cost: 3_056.85, year1: 323.66, fees1: 318.78, trade: 726.44, custody: 2_318.09, fixed: 0, g23: 2_356.26 },
      bList: { cost: 3_984.65, year1: 610.6, fees1: 600.06, trade: 2_115.84, custody: 1_840.34, fixed: 0, g23: 2_341.21 },
      aList: { cost: 4_216.72, year1: 597.08, fees1: 587.49, trade: 1_886.31, custody: 2_298.31, fixed: 0, g23: 2_340.95 },
    } satisfies Record<string, S44Row>,
    tenOrders: {
      cAverage: { cost: 1_074.65, year1: 232.72, fees1: 228.64, trade: 191.59, custody: 0, fixed: 882.42, g23: 2_376.39 },
      bAverage: { cost: 2_382.8, year1: 259.06, fees1: 255.76, trade: 513.99, custody: 1_861.67, fixed: 0, g23: 2_367.06 },
      aAverage: { cost: 2_896.39, year1: 303.49, fees1: 299.65, trade: 565.98, custody: 2_320.51, fixed: 0, g23: 2_361.39 },
      cList: { cost: 5_718.17, year1: 1_199.85, fees1: 1_175.38, trade: 4_835.11, custody: 0, fixed: 882.33, g23: 2_298.85 },
      aEntered: { cost: 8_275.32, year1: 1_421.71, fees1: 1_393.56, trade: 5_944.91, custody: 2_231.73, fixed: 0, g23: 2_268.37 },
      aList: { cost: 17_236.4, year1: 3_336.69, fees1: 3_268.91, trade: 14_905.99, custody: 2_082.86, fixed: 0, g23: 2_121.24 },
      bList: { cost: 19_668.57, year1: 3_903.27, fees1: 3_822.86, trade: 17_799.76, custody: 1_634.02, fixed: 0, g23: 2_076.97 },
    } satisfies Record<string, S44Row>,
    /** The two cheapest at each level, the gap between their costs, the deciding fee type's gap by type (second minus top), and the tie measure in percent. */
    deciding: {
      oneOrderList: { costGap: 2_511.21, trade: 1_525.46, custody: 1_840.34, fixed: -882.33, tiePct: 1.86 },
      oneOrderAverage: { costGap: 1_308.15, trade: 322.4, custody: 1_861.67, fixed: -882.42, tiePct: 0.97 },
      tenOrdersList: { costGap: 11_518.23, trade: 10_070.88, custody: 2_082.86, fixed: -882.33, tiePct: 8.82 },
      tenOrdersAverage: { costGap: 1_308.15, trade: 322.4, custody: 1_861.67, fixed: -882.42, tiePct: 0.97 },
    },
  },
};
