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
// each against its scenario text.
export const r2Expected = {
  s50: { bankA2: 132_867.89, bankA: 132_813.19, gapPct: 0.04 },
};

// Release 4 scenarios: S44, S45 (provider workbench, F-63), copied from the
// "Independent check" lines in scenarios.md and the tables in workings.md. r4.test.ts checks each against its scenario text.
/** One provider row of S44: horizon cost (real), year-1 cost (nominal, liquidation value at 12), year-1 fees paid, and the cost by type (real, horizon). */
interface S44Row {
  cost: number;
  year1: number;
  fees1: number;
  trade: number;
  custody: number;
  fixed: number;
}
export const r4Expected = {
  s44: {
    oneOrder: {
      cAverage: { cost: 976.57, year1: 174.97, fees1: 228.65, trade: 144.95, custody: 0, fixed: 831.29 },
      cList: { cost: 1_279.98, year1: 239.07, fees1: 312.09, trade: 448.36, custody: 0, fixed: 831.24 },
      bAverage: { cost: 2_073.82, year1: 194.46, fees1: 255.77, trade: 388.82, custody: 1_679.96, fixed: 0 },
      aAverage: { cost: 2_529.59, year1: 227.8, fees1: 299.66, trade: 428.23, custody: 2_094.35, fixed: 0 },
      /** S45: bank A with an entered 0.1% min 10. */
      aEntered: { cost: 2_652.03, year1: 243.01, fees1: 318.78, trade: 550.68, custody: 2_091.19, fixed: 0 },
      bList: { cost: 3_289.97, year1: 474.12, fees1: 600.06, trade: 1_604.97, custody: 1_661.45, fixed: 0 },
      aList: { cost: 3_531.04, year1: 460.44, fees1: 587.49, trade: 1_429.68, custody: 2_075.21, fixed: 0 },
    } satisfies Record<string, S44Row>,
    tenOrders: {
      cAverage: { cost: 976.57, year1: 174.97, fees1: 228.65, trade: 144.95, custody: 0, fixed: 831.29 },
      bAverage: { cost: 2_073.82, year1: 194.46, fees1: 255.77, trade: 388.82, custody: 1_679.96, fixed: 0 },
      aAverage: { cost: 2_529.59, year1: 227.8, fees1: 299.66, trade: 428.23, custody: 2_094.35, fixed: 0 },
      cList: { cost: 4_510.62, year1: 1_065.55, fees1: 1_175.38, trade: 3_679.01, custody: 0, fixed: 831.24 },
      aEntered: { cost: 6_611.99, year1: 1_288.01, fees1: 1_393.56, trade: 4_510.64, custody: 2_013.66, fixed: 0 },
      aList: { cost: 15_359.85, year1: 3_209.21, fees1: 3_268.92, trade: 13_258.5, custody: 2_102.12, fixed: 0 },
      bList: { cost: 17_831.46, year1: 3_777.79, fees1: 3_822.86, trade: 16_146.46, custody: 1_649.11, fixed: 0 },
    } satisfies Record<string, S44Row>,
    /** The two cheapest at each level, the gap between their costs, the deciding fee type's gap by type (second minus top), and the tie measure in percent. */
    deciding: {
      oneOrderList: { costGap: 2_009.99, trade: 1_156.61, custody: 1_661.45, fixed: -831.24, tiePct: 1.49 },
      oneOrderAverage: { costGap: 1_097.26, trade: 243.87, custody: 1_679.96, fixed: -831.29, tiePct: 0.81 },
      tenOrdersList: { costGap: 10_849.23, trade: 9_579.5, custody: 2_102.12, fixed: -831.24, tiePct: 8.23 },
      tenOrdersAverage: { costGap: 1_097.26, trade: 243.87, custody: 1_679.96, fixed: -831.29, tiePct: 0.81 },
    },
  },
};
