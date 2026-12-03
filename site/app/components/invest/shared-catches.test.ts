// A difference or a comparison between options carries no catch every side carries the same way (design.md, "Say a catch only where it
// earns it"): a doubt both sides of a difference hold, and on the deal's figures, which compare accounts on a fund the deal's page holds
// fixed, what rests on that fund (TXF-11's reading of an accumulating foreign fund's tax). A catch only one side carries stays.
import { describe, expect, it } from "vitest";
import { feesData } from "../../lib/fees.server";
import { dealOnFunds, indexById, pairCosts } from "../../lib/invest";
import { dealProviderId, withDeals } from "../../lib/deal-account/bundle";
import { houseDeal } from "../../lib/deal-account/house-deal";
import { computed, differenceOf, type SiteValue } from "../../lib/value";
import { catchesOf, type Catch } from "../provenance";
import { bundle, plan, t } from "./render-fixtures";

const place = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v: SiteValue) => v, dateOf: () => null };
const parts = (v: SiteValue): string[] => catchesOf(v, place).flatMap((c: Catch) => (c.kind === "reading" ? c.rules.map((r) => `reading ${r}`) : c.kind === "flags" ? c.codes.map((x) => `flag ${x}`) : [c.kind]));
const src = { value: 1, unit: "nis", state: "sourced", checked: t, effective_from: null, effective_to: null, update_rule: "market", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" } } as unknown as SiteValue;
const doubted = (n: number, doubt: string) => ({ ...computed(n, "nis", "F-08", { a: src }, { today: t, labels: [{ code: "reading", ruleId: "TXF-11" }] }), doubt, doubtRules: ["TXF-04"], doubtParts: [{ kind: "reading" as const, words: doubt, line: doubt, ruleId: "TXF-04" }] });

describe("a difference of two runs", () => {
  it("that both rest on TXF-11's reading and hold one doubt carries neither", () => {
    const d = differenceOf(["א", doubted(100, "ספק.")], ["ב", doubted(80, "ספק.")], "F-65", { today: t, about: "פער" });
    expect(parts(d)).not.toContain("reading TXF-11");
    expect(d.doubt).toBeUndefined();
  });
  it("where one side holds a doubt and the other does not, or the two differ, keeps it", () => {
    expect(differenceOf(["א", doubted(100, "ספק.")], ["ב", src], "F-65", { today: t, about: "פער" }).doubt).toBe("ספק.");
    expect(differenceOf(["א", doubted(100, "ספק.")], ["ב", doubted(80, "ספק אחר.")], "F-65", { today: t, about: "פער" }).doubt).toBeTruthy();
  });
});

describe("the deal's figures on an accumulating foreign fund", () => {
  const index = indexById(bundle, "index-sp500");
  const deal = houseDeal("house:psagot", feesData(), t);
  it("the pair's own run rests on TXF-11's reading, and no fee's cost nor what is left on the deal carries it", () => {
    if (!index || !deal) throw new Error("the S&P 500 index and Psagot's deal are in the collected data");
    const fund = "1183441";
    expect(parts(must(pairCosts({ bundle, index, plan, fundId: fund, providerId: "psagot" })).tax)).toContain("reading TXF-11");
    const at = dealOnFunds({ bundle: withDeals(bundle, [deal], feesData().kinds), index, plan, fundIds: [fund], providerId: dealProviderId(deal.id) }).get(fund);
    if (at?.kind !== "ok") throw new Error("the deal prices the fund");
    for (const v of [at.figure(-6111, "עמלה", "trade"), at.figure(-21873, "עמלה"), at.left(100000, "נשאר")]) expect(parts(v), v.about).not.toContain("reading TXF-11");
  });
});

function must<T>(x: T | null | undefined): T {
  if (x === null || x === undefined) throw new Error("missing");
  return x;
}
