// Method G-23 and P-01 on the provident pages: every bundle that runs a bound holds the tie threshold, each mark is tested against the
// figure it sits on, and a figure carrying both of G-23's wordings keeps two catches. The points every resident has are 2¼ (TXG-36) at 242 a
// month in 2026 (TXG-05), 6,534 a year; TXG-02's first band is 10% to 84,120, so an income of 65,240 is taxed 6,524 and leaves 10 unused.
import { describe, expect, it } from "vitest";
import { catchesOf, catchSentence } from "../components/provenance";
import { flags as flagCopy } from "../copy";
import { buildGuidePage } from "./guide.server";
import { factNumber } from "./guide-signature";
import { studyYear } from "./guide-signature-g2";
import { runTimeline } from "./engine";
import { computed } from "./value";

const signature = buildGuidePage("keren-hishtalmut")?.signature;
const study = signature?.bundles["keren-hishtalmut"];
const lock = signature ? factNumber(signature, "lockYears") : null;
if (!study || lock === null) throw new Error("the study fund's visual has its bundle and its lock");
const g23 = (flags: readonly { code: string; form?: string }[]) => flags.filter((f) => f.code === "G-23").map((f) => f.form ?? "relief");

describe("P-01 on the provident pages' bundles (G-23's tax side at 10 unused)", () => {
  it("the investment provident fund's timeline: a year's exit tax lowered by at most 10 is under 0.5% of what is left", () => {
    const b = buildGuidePage("kupat-gemel-lehashkaa")?.bundle;
    if (!b) throw new Error("the provident fund for investing's guide has a timeline");
    const t = runTimeline(b, { entered: { annual_income: 65_240, horizon_years: 1 }, age: null });
    if (t.kind !== "ok") throw new Error("the timeline runs");
    expect(t.taxWorded).toEqual([]);
  });
  it("the study fund's visual: an employee's year whose taxes the 10 unused could lower carries no G-23 on any figure", () => {
    const y = studyYear(study, lock, { employment: "employee", income: 65_240 / 12, ownMonthly: 136, employerMonthly: 1_000, returnPct: 7 }, 1);
    if (!y.slice) throw new Error("the year has a figure");
    expect(y.runs.flatMap((r) => g23(r.flags))).toEqual([]);
    expect(y.marks.left).toEqual([]);
  });
});

describe("each mark is tested against the figure it sits on (method §13)", () => {
  it("a self-employed study fund's tax back on 68,000 a year: the points come off the 6,800 of tax, so the deduction's relief carries G-23", () => {
    const y = studyYear(study, lock, { employment: "self-employed", income: 68_000 / 12, ownMonthly: 300, employerMonthly: 0, returnPct: 7 }, 12);
    if (!y.slice) throw new Error("the year has a figure");
    expect(y.marks.relief).toEqual([{ code: "G-23" }]);
  });
});

describe("a figure carrying both of G-23's wordings", () => {
  it("a self-employed study fund on 36,000 a year with deposits above the limit, withdrawn after seven years: the relief and the tax on the excess are two catches", () => {
    const y = studyYear(study, lock, { employment: "self-employed", income: 3_000, ownMonthly: 2_500, employerMonthly: 0, returnPct: 7 }, 7);
    if (!y.slice) throw new Error("the year has a figure");
    expect(g23(y.marks.left)).toEqual(["relief", "tax"]);
    const left = computed(y.slice.net, "nis", "F-96", {}, { today: study.runDate, about: "נשאר", flags: y.marks.left });
    const said = catchesOf(left, { today: study.runDate, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v }).map((c) => catchSentence(c, null)).join(" ");
    const words = flagCopy["G-23"];
    if (!words || words.kind === "date") throw new Error("G-23 has its words");
    expect(said).toContain(words.line);
    expect(said).toContain(words.formLines?.tax ?? "the tax wording's line");
  });
});
