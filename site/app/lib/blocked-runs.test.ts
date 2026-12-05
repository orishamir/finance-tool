// A run its ledger listed before the exit tax on an open rule (outcome "listed-not-ranked") still carries `nominal`, `real` and a zero
// `taxAtExit`: its value before that tax (ledgers/common.ts, `unlessBlocked`). A blocked figure has no number to show (guidelines/code.md),
// so a page built on such a run shows no end value, no tax and no net. Two of the cases take the guide's own runs and list them on a rule
// as a ledger does (`listedOn`); the timeline's case opens a rule in the bundle.
import { describe, expect, it } from "vitest";
import type { RunResult } from "@finance-tool/engine";
import { buildGuidePage } from "./guide.server";
import { makamOfRun, planOfRuns, runAtMonths } from "./guide-signature";
import { runTimeline } from "./engine";

/** `run` as its ledger returns it when its exit tax is blocked on `rule`: the value before that tax, no tax at the exit, listed on the rule. */
function listedOn(rule: string, run: RunResult): RunResult {
  const before = run.nominal + run.taxAtExit;
  return { ...run, nominal: before, real: before / (run.series.at(-1)?.index ?? 1), taxAtExit: 0, outcome: { code: "listed-not-ranked", reason: rule } };
}

/** A run the guide's page makes, which every case here has. */
function must(run: RunResult | null): RunResult {
  if (!run) throw new Error("the guide's run stops");
  return run;
}

/** The guide's page, which every case here has. */
function guide(id: string) {
  const page = buildGuidePage(id);
  if (!page) throw new Error(`no guide page ${id}`);
  return page;
}

/** The guide's visual data, which the makam's and the savings plan's pages have. */
function signature(id: string) {
  const d = guide(id).signature;
  if (!d) throw new Error(`no visual on the guide page ${id}`);
  return d;
}

describe("a run blocked before its exit tax shows no number", () => {
  it("a makam sold in month 6 whose capital gains tax an open rule blocks (TXI-12) has no tax and no net, only the rule", () => {
    const b = signature("makam").bundles["makam"];
    if (!b) throw new Error("no makam bundle");
    const m = makamOfRun(b, 6, listedOn("TXI-12", must(runAtMonths(b, { amount_now: 10000, monthly_deposit: 0 }, 6))));
    expect(m).toMatchObject({ kind: "blocked", blocked: "TXI-12" });
    expect(m).not.toHaveProperty("tax");
    expect(m).not.toHaveProperty("net");
  });

  it("a savings plan whose deposits' runs an open rule blocks (TXI-03) has no value at its end, only the rule", () => {
    const b = signature("savings-plan").bundles["savings-plan"];
    if (!b) throw new Error("no savings plan bundle");
    const runs = Array.from({ length: 36 }, (_, from) => listedOn("TXI-03", must(runAtMonths(b, { amount_now: 500, monthly_deposit: 0 }, 36 - from))));
    const m = planOfRuns(500, runs);
    expect(m).toMatchObject({ kind: "blocked", blocked: "TXI-03" });
    expect(m).not.toHaveProperty("values");
    expect(m).not.toHaveProperty("endValue");
    expect(m.at(36)).not.toHaveProperty("freeValue");
  });

  it("the brokerage account's timeline with its exit tax rule open (TXS-09) draws no year at its value before that tax", () => {
    const b = guide("brokerage-account").bundle;
    if (!b) throw new Error("no timeline on the brokerage account's guide");
    const open = { ...b, rules: b.rules.map((r) => (r.id === "TXS-09" ? { ...r, strength: "open" as const } : r)) };
    expect(runTimeline(open, { entered: {}, age: null })).toMatchObject({ kind: "blocked", ruleId: "TXS-09" });
  });
});
