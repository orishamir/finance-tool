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
  s50: { bankA2: 132_240.31, bankA: 132_167.84, gapPct: 0.05, g23A2: 2_297.58, g23A: 2_297.42 },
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
      cAverage: { cost: 1_062.99, year1: 232.19, fees1: 228.65, trade: 191.6, custody: 0, fixed: 870.76, g23: 2_364.21 },
      cList: { cost: 1_461.78, year1: 317.38, fees1: 312.09, trade: 590.39, custody: 0, fixed: 870.67, g23: 2_357.72 },
      bAverage: { cost: 2_350.08, year1: 258.59, fees1: 255.77, trade: 514.12, custody: 1_828.95, fixed: 0, g23: 2_331.83 },
      aAverage: { cost: 2_855.66, year1: 302.91, fees1: 299.66, trade: 566.15, custody: 2_279.78, fixed: 0, g23: 2_317.47 },
      /** S45: bank A with an entered 0.1% min 10. */
      aEntered: { cost: 3_016.17, year1: 323.07, fees1: 318.78, trade: 726.66, custody: 2_277.41, fixed: 0, g23: 2_312.44 },
      bList: { cost: 3_952.31, year1: 610.13, fees1: 600.06, trade: 2_116.35, custody: 1_808.01, fixed: 0, g23: 2_306.37 },
      aList: { cost: 4_176.4, year1: 596.49, fees1: 587.49, trade: 1_886.89, custody: 2_257.99, fixed: 0, g23: 2_297.42 },
    } satisfies Record<string, S44Row>,
    tenOrders: {
      cAverage: { cost: 1_062.99, year1: 232.19, fees1: 228.65, trade: 191.6, custody: 0, fixed: 870.76, g23: 2_364.21 },
      bAverage: { cost: 2_350.08, year1: 258.59, fees1: 255.77, trade: 514.12, custody: 1_828.95, fixed: 0, g23: 2_331.83 },
      aAverage: { cost: 2_855.66, year1: 302.91, fees1: 299.66, trade: 566.15, custody: 2_279.78, fixed: 0, g23: 2_317.47 },
      cList: { cost: 5_706.51, year1: 1_199.33, fees1: 1_175.38, trade: 4_835.12, custody: 0, fixed: 870.67, g23: 2_286.67 },
      aEntered: { cost: 8_236.2, year1: 1_421.14, fees1: 1_393.56, trade: 5_946.69, custody: 2_192.61, fixed: 0, g23: 2_226.23 },
      aList: { cost: 17_199.96, year1: 3_336.15, fees1: 3_268.92, trade: 14_910.45, custody: 2_046.41, fixed: 0, g23: 2_081.91 },
      bList: { cost: 19_639.98, year1: 3_902.85, fees1: 3_822.86, trade: 17_804.01, custody: 1_605.43, fixed: 0, g23: 2_046.17 },
    } satisfies Record<string, S44Row>,
    /** The two cheapest at each level, the gap between their costs, the deciding fee type's gap by type (second minus top), and the tie measure in percent. */
    deciding: {
      oneOrderList: { costGap: 2_490.53, trade: 1_525.96, custody: 1_808.01, fixed: -870.67, tiePct: 1.85 },
      oneOrderAverage: { costGap: 1_287.09, trade: 322.52, custody: 1_828.95, fixed: -870.76, tiePct: 0.95 },
      tenOrdersList: { costGap: 11_493.45, trade: 10_075.33, custody: 2_046.41, fixed: -870.67, tiePct: 8.8 },
      tenOrdersAverage: { costGap: 1_287.09, trade: 322.52, custody: 1_828.95, fixed: -870.76, tiePct: 0.95 },
    },
  },
};
