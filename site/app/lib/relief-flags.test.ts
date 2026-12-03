// A flag about the relief on deposits (G-23, TXP-OQ20) moves what the deposits buy and so what is left, never the tax a run charges: no
// figure of that tax carries it (`onTaxFigure`). The study fund's guide runs a self-employed person, so its run reaches TXH-05's deduction;
// on 60,000 a year the tax, 6,000, is under the 6,534 of the credit points every resident has (TXG-36, TXG-05), so at the floor the
// deduction is worth nothing and the run raises G-23 (method G-23).
import { describe, expect, it } from "vitest";
import { RELIEF_FLAG_CODES } from "@finance-tool/engine";
import { buildGuidePage } from "./guide.server";
import { runTimeline } from "./engine";
import { makamModel } from "./guide-signature";
import { onTaxFigure } from "./run-rules";

describe("a relief flag is on no tax figure", () => {
  it("the study fund's timeline raises G-23 on its deduction, which what is left carries and its tax total does not", () => {
    const b = buildGuidePage("keren-hishtalmut")?.bundle;
    if (!b) throw new Error("the study fund's guide has a timeline");
    expect(b.terms.hishtalmut?.employment).toBe("self-employed");
    const t = runTimeline(b, { entered: { annual_income: 60_000 }, age: null });
    if (t.kind !== "ok") throw new Error("the study fund's timeline runs");
    // what is left carries every flag of the run (Timeline.tsx), the tax total those `onTaxFigure` keeps
    expect(t.flags).toContain("G-23");
    expect(t.flags.filter(onTaxFigure)).not.toContain("G-23");
  });
  it("keeps the fee flags and every relief flag off a tax figure, and the rest on it", () => {
    for (const code of [...RELIEF_FLAG_CODES, "G-14", "PF-13"]) expect(onTaxFigure(code), code).toBe(false);
    for (const code of ["G-21", "G-07", "TXS-18"]) expect(onTaxFigure(code), code).toBe(true);
    // G-23 in its tax wording is about the tax itself (method G-23), and stays on it
    expect(onTaxFigure({ code: "G-23", form: "tax" })).toBe(true);
    expect(onTaxFigure({ code: "G-23" })).toBe(false);
  });
});

describe("G-09 is said by the makam's tax line, which names the 15% wherever the run raises it", () => {
  const d = buildGuidePage("makam")?.signature;
  if (!d) throw new Error("the makam guide has its visual");
  it("on the guide's visual: a sale before redemption charges no 15% and raises no G-09; a redemption does, and its tax line names the discount's rate", () => {
    const term = d.bundles["makam"]?.terms.makam?.termMonths ?? 12;
    for (let month = 1; month <= term; month++) {
      const m = makamModel(d, { amount: 10000, month });
      if (!m) throw new Error(`the makam at month ${month}`);
      // the tax line names the discount's rate where the series is redeemed (makam.tsx `taxRate`)
      expect(m.flags.some((f) => f.code === "G-09"), `month ${month}`).toBe(m.atRedemption);
    }
    expect(d.facts.discountRate).toBeDefined();
  });
  it("on the guide's timeline: the run raises G-09, and the rule its tax names the rate from is in the bundle", () => {
    const b = buildGuidePage("makam")?.bundle;
    if (!b) throw new Error("the makam guide has a timeline");
    const t = runTimeline(b, { entered: {}, age: null });
    if (t.kind !== "ok") throw new Error("the makam's timeline runs");
    expect(t.flags).toContain("G-09");
    // Timeline.tsx names TXI-11's rate on the tax wherever the run's flags hold G-09
    expect(b.rules.find((r) => r.id === "TXI-11")).toBeDefined();
  });
});
