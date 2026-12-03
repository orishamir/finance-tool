// Method G-23 in its tax wording: where the credit points every resident has (TXG-36) that the tax on the person's income leaves unused
// could lower a tax the run charges by P-01 of what it leaves, the timeline's tax and what is left say the tax may be lower, in G-23's `tax`
// wording, apart from the flags said under their code alone.
import { describe, expect, it } from "vitest";
import { buildGuidePage } from "./guide.server";
import { runTimeline } from "./engine";

describe("the timeline carries G-23's tax wording apart", () => {
  const b = buildGuidePage("government-bond")?.bundle;
  if (!b) throw new Error("the government bond's guide has a timeline");
  it("at an income whose tax leaves points unused: 60,000 a year, taxed 6,000, under the 6,534 of the points", () => {
    const t = runTimeline(b, { entered: { annual_income: 60_000 }, age: null });
    if (t.kind !== "ok") throw new Error("the timeline runs");
    expect(t.taxWorded).toEqual([{ code: "G-23", form: "tax" }]);
    expect(t.flags).not.toContain("G-23");
  });
  it("not at P-05's income, 144,000 a year, whose tax uses every point", () => {
    const t = runTimeline(b, { entered: {}, age: null });
    if (t.kind !== "ok") throw new Error("the timeline runs");
    expect(t.taxWorded).toEqual([]);
  });
});
