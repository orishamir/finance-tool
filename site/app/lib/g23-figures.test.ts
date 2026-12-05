// Method G-23 and P-01 on the provident pages: every bundle that runs a bound holds the tie threshold, each mark is tested against the
// figure it sits on, and a figure carrying both of G-23's wordings keeps two catches. The incomes are set from the bundle's own rules, so a
// refresh of the figures keeps each case where it stands: the points every resident has (TXG-36 at TXG-05's value, `pointsFloor`) against
// the tax at TXG-02's first band.
import { describe, expect, it } from "vitest";
import { catchesOf, type Catch } from "../components/provenance";
import { flags as flagCopy } from "../copy";
import { buildGuidePage } from "./guide.server";
import { factNumber } from "./guide-signature";
import { studyFigureFlags, studyYear } from "./guide-signature-g2";
import { runTimeline, type Bundle } from "./engine";
import { computed } from "./value";
import { pointsFloor, ruleBook, type RunResult } from "@finance-tool/engine";

const signature = buildGuidePage("keren-hishtalmut")?.signature;
const study = signature?.bundles["keren-hishtalmut"];
const lock = signature ? factNumber(signature, "lockYears") : null;
if (!study || lock === null)
  throw new Error("the study fund's visual has its bundle and its lock");
const g23 = (flags: readonly { readonly code: string; readonly form?: string }[]) =>
  flags.filter((f) => f.code === "G-23").map((f) => f.form ?? "relief");

/**
 * A yearly income whose tax at TXG-02's first band is `share` of the points every resident has, less `unused`, in the bundle's run date's
 * year, so the tax leaves `unused` of the points where `share` is 1.
 */
function incomeAt(
  b: Pick<Bundle, "rules" | "runDate">,
  share: number,
  unused = 0,
): number {
  const book = ruleBook({ rules: b.rules, runDate: b.runDate });
  const first = book.peek.brackets("TXG-02", "brackets")[0];
  if (!first?.upTo) throw new Error("TXG-02 has a first band");
  const income = Math.round((share * pointsFloor(book) - unused) / first.rate);
  if (income > first.upTo)
    throw new Error("the income is inside the first band");
  return income;
}

/** What each flag a figure's catches hold says in its own line, by its wording (`formLines`), as the figure's sheet says it. */
function flagLinesOf(
  cs: readonly Catch[],
  words: Record<
    string,
    | {
        readonly kind: string;
        readonly line?: string;
        readonly formLines?: Partial<Record<string, string>>;
      }
    | undefined
  >,
): string {
  return cs
    .flatMap((c) =>
      c.kind === "flags"
        ? c.codes.map((code) => {
            const w = words[code];
            const f = c.forms?.[code];
            return w && w.kind !== "date"
              ? ((f ? w.formLines?.[f] : undefined) ?? w.line ?? "")
              : "";
          })
        : [],
    )
    .join(" ");
}

describe("P-01 on the provident pages' bundles (G-23's tax side at 10 unused)", () => {
  it("the investment provident fund's timeline: a year's exit tax lowered by at most 10 is under 0.5% of what is left", () => {
    const b = buildGuidePage("kupat-gemel-lehashkaa")?.bundle;
    if (!b)
      throw new Error(
        "the provident fund for investing's guide has a timeline",
      );
    const income = incomeAt(b, 1, 10);
    const t = runTimeline(b, {
      entered: { annual_income: income, horizon_years: 1 },
      age: null,
    });
    if (t.kind !== "ok") throw new Error("the timeline runs");
    expect(t.taxWorded).toEqual([]);
  });
  it("the study fund's visual: an employee's year whose taxes the 10 unused could lower carries no G-23 on any figure", () => {
    const income = incomeAt(study, 1, 10);
    const y = studyYear(
      study,
      lock,
      {
        employment: "employee",
        income: income / 12,
        ownMonthly: 136,
        employerMonthly: 1_000,
        returnPct: 7,
      },
      1,
    );
    if (!y.slice) throw new Error("the year has a figure");
    expect(y.runs.flatMap((r) => g23(r.flags))).toEqual([]);
    expect(y.marks.left).toEqual([]);
  });
});

describe("each mark is tested against the figure it sits on (method §13)", () => {
  it("a self-employed study fund's tax back on an income taxed a little above the points: they come off that tax, so the deduction's relief carries G-23", () => {
    const y = studyYear(
      study,
      lock,
      {
        employment: "self-employed",
        income: incomeAt(study, 1.04) / 12,
        ownMonthly: 300,
        employerMonthly: 0,
        returnPct: 7,
      },
      12,
    );
    if (!y.slice) throw new Error("the year has a figure");
    expect(y.marks.relief).toEqual([{ code: "G-23" }]);
  });
});

describe("a figure carrying both of G-23's wordings", () => {
  it("a self-employed study fund on an income taxed at about half the points, deposits above the limit, withdrawn after seven years: the relief and the tax on the excess are two catches", () => {
    const y = studyYear(
      study,
      lock,
      {
        employment: "self-employed",
        income: incomeAt(study, 0.55) / 12,
        ownMonthly: 2_500,
        employerMonthly: 0,
        returnPct: 7,
      },
      7,
    );
    if (!y.slice) throw new Error("the year has a figure");
    expect(g23(y.marks.left)).toEqual(["relief", "tax"]);
    const left = computed(
      y.slice.net,
      "nis",
      "F-96",
      {},
      { today: study.runDate, about: "נשאר", flags: y.marks.left },
    );
    const said = catchesOf(left, {
      today: study.runDate,
      figure: false,
      staleSaid: false,
      aheadSaid: false,
      onPage: (v) => v,
    });
    const saidLines = flagLinesOf(said, flagCopy);
    const words = flagCopy["G-23"];
    if (!words || words.kind === "date") throw new Error("G-23 has its words");
    expect(saidLines).toContain(words.line);
    expect(saidLines).toContain(
      words.formLines?.tax ?? "the tax wording's line",
    );
  });
});

describe("G-23's tax wording goes only on a tax and on what is left (`studyFigureFlags`)", () => {
  // two runs' flags as a ledger leaves them, and the marks tested against their sum: both of G-23's wordings
  const runs = [
    { flags: [{ code: "G-23" }, { code: "G-14" }] },
    { flags: [{ code: "G-23", form: "tax" as const }, { code: "G-21" }] },
  ] as unknown as RunResult[];
  const marks = {
    left: [{ code: "G-23" }, { code: "G-23", form: "tax" as const }],
    relief: [],
  };
  const keys = (figure: "tax" | "left" | "part") =>
    studyFigureFlags(runs, marks, figure).map((f) =>
      f.form ? `${f.code} ${f.form}` : f.code,
    );
  it("the fees, the gain and the loss: the relief's G-23 and the runs' own flags, no tax wording", () => {
    expect(keys("part")).toEqual(["G-14", "G-21", "G-23"]);
  });
  it("what is left: both wordings", () => {
    expect(keys("left")).toEqual(["G-14", "G-21", "G-23", "G-23 tax"]);
  });
  it("a tax: the tax wording and what moves a tax, not the relief's flags or the fees'", () => {
    expect(keys("tax")).toEqual(["G-21", "G-23 tax"]);
  });
});
