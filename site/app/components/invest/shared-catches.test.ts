// A difference or a comparison between options carries no catch every side carries from the same fund (design.md, "Say a catch only where
// it earns it"): a reading, a flag or a doubt both sides of a difference hold from one fund, and on the deal's figures, which compare
// accounts on a fund the deal's page holds fixed, what comes from that fund (TXF-11's reading of an accumulating foreign fund's tax, the
// inside tax's open question). A catch only one side carries stays, and so does one from an account, which sets accounts apart.
import { describe, expect, it } from "vitest";
import { feesData } from "../../lib/fees.server";
import { dealOnFunds, indexById, pairCosts } from "../../lib/invest";
import { dealProviderId, withDeals } from "../../lib/deal-account/bundle";
import { houseDeal } from "../../lib/deal-account/house-deal";
import { computed, differenceOf, fundOrigin, houseOrigin, onlyFrom, type SiteValue } from "../../lib/value";
import { catchesOf, type Catch } from "../provenance";
import { bundle, plan, t } from "./render-fixtures";

const place = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v: SiteValue) => v, dateOf: () => null };
const parts = (v: SiteValue): string[] => catchesOf(v, place).flatMap((c: Catch) => (c.kind === "reading" ? c.rules.map((r) => `reading ${r}`) : c.kind === "flags" ? c.codes.map((x) => `flag ${x}`) : [c.kind]));
const src = { value: 1, unit: "nis", state: "sourced", checked: t, effective_from: null, effective_to: null, update_rule: "market", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" } } as unknown as SiteValue;
/** A run's figure of `fund` at `house`: TXF-11's reading and TXS-18 from the fund, and a doubt in `words` on rule `rule`, from `from`. */
const run = (n: number, o: { fund: string; house: string; words?: string; rule?: string; doubtFrom?: "fund" | "house" }) => {
  const v = computed(n, "nis", "F-08", { a: src }, { today: t, labels: [{ code: "reading", ruleId: "TXF-11" }], flags: ["TXS-18"], origin: { fund: o.fund, house: o.house } });
  if (!o.words) return v;
  const key = `doubt:reading|${o.rule ?? "TXF-04"}`;
  return { ...v, doubt: o.words, doubtRules: [o.rule ?? "TXF-04"], doubtParts: [{ kind: "reading" as const, words: o.words, line: o.words, ruleId: o.rule ?? "TXF-04" }], origins: { ...v.origins, [key]: [o.doubtFrom === "house" ? houseOrigin(o.house) : fundOrigin(o.fund)] } };
};
const gap = (a: SiteValue, b: SiteValue) => differenceOf(["א", a], ["ב", b], "F-65", { today: t, about: "פער" });

describe("a difference of two figures", () => {
  it("drops what both sides carry from the same fund: its reading, its flags, the doubt of its reading", () => {
    const d = gap(run(100, { fund: "f", house: "a", words: "ספק." }), run(80, { fund: "f", house: "b", words: "ספק." }));
    expect(d.labels ?? []).toEqual([]);
    expect(d.flags ?? []).toEqual([]);
    expect(d.doubt).toBeUndefined();
  });
  it("keeps a catch one side alone carries", () => {
    const d = gap(run(100, { fund: "f", house: "a", words: "ספק." }), src);
    expect(d.doubt).toBe("ספק.");
    expect(d.flags).toEqual(["TXS-18"]);
  });
  it("keeps a doubt in the same words on another rule, or from another fund's record", () => {
    expect(gap(run(100, { fund: "f", house: "a", words: "ספק.", rule: "TXF-04" }), run(80, { fund: "f", house: "b", words: "ספק.", rule: "TXS-14" })).doubt).toBe("ספק.");
    expect(gap(run(100, { fund: "f", house: "a", words: "ספק." }), run(80, { fund: "g", house: "a", words: "ספק." })).doubt).toBe("ספק.");
  });
  it("keeps the same reading from two funds: each fund's own", () => {
    const d = gap(run(100, { fund: "f", house: "a" }), run(80, { fund: "g", house: "a" }));
    expect(d.labels?.map((l) => l.ruleId)).toEqual(["TXF-11"]);
    expect(d.flags).toEqual(["TXS-18"]);
  });
  it("keeps what comes from two different accounts, even the same words on both sides: the exchange each account is priced on is its own", () => {
    // a typed fund whose exchange is not known: each account priced on the exchange that leaves the least (F-65, ETF-95)
    const priced = (n: number, house: string) => computed(n, "nis", "F-65", { a: src }, { today: t, labels: [{ code: "unknown-exchange", ruleId: "ETF-95", account: true, chosen: "least" }], origin: { fund: "custom-fund-x", house } });
    expect(priced(100, "a").doubt).toBeTruthy();
    expect(gap(priced(100, "a"), priced(80, "b")).doubt).toBe(priced(100, "a").doubt);
  });
  it("keeps the exchange reading of two typed funds at one account, each fund's own exchange, and drops it on one fund at one account", () => {
    const priced = (n: number, fund: string) => computed(n, "nis", "F-65", { a: src }, { today: t, labels: [{ code: "unknown-exchange", ruleId: "ETF-95", account: true, chosen: "least" }], origin: { fund, house: "a" } });
    const both = gap(priced(100, "custom-fund-x"), priced(80, "custom-fund-y"));
    expect(both.doubt).toBe(priced(100, "custom-fund-x").doubt);
    const same = gap(priced(100, "custom-fund-x"), priced(80, "custom-fund-x"));
    expect(same.doubt).toBeUndefined();
    expect(same.labels ?? []).toEqual([]);
  });
  it("keeps the exchange reading on what is left on a deal, which keeps the account's catches", () => {
    const left = onlyFrom(computed(100, "nis", "F-65", { a: src }, { today: t, labels: [{ code: "unknown-exchange", ruleId: "ETF-95", account: true, chosen: "least" }], origin: { fund: "custom-fund-x", house: "a" } }), (o) => o === houseOrigin("a"));
    expect(left.labels?.map((l) => l.ruleId)).toEqual(["ETF-95"]);
    expect(left.doubt).toBeTruthy();
  });
  it("drops what both sides carry from the same account, and keeps it where the accounts differ: BANK-35 on two funds at one bank", () => {
    const at = (n: number, fund: string, house: string) => computed(n, "nis", "F-08", { a: src }, { today: t, flags: [{ code: "BANK-35", account: { charge: "current_account" } }], origin: { fund, house } });
    expect(at(100, "f", "bank").flags).toEqual(["BANK-35"]);
    expect(gap(at(100, "f", "bank"), at(80, "g", "bank")).flags ?? []).toEqual([]);
    expect(gap(at(100, "f", "bank"), at(80, "g", "other")).flags).toEqual(["BANK-35"]);
    expect(gap(at(100, "f", "bank"), at(80, "f", "other")).flags).toEqual(["BANK-35"]);
  });
  it("strips only the shared part of a doubt, and keeps a doubt of the difference's own", () => {
    const a = run(100, { fund: "f", house: "a", words: "ספק." });
    const both = { ...a, doubt: "ספק. אחר.", doubtRules: ["TXF-04", "TXS-14"], doubtParts: [...(a.doubtParts ?? []), { kind: "reading" as const, words: "אחר.", line: "אחר.", ruleId: "TXS-14" }], origins: { ...a.origins, "doubt:reading|TXS-14": [fundOrigin("f")] } };
    expect(gap(both, run(80, { fund: "f", house: "b", words: "ספק." })).doubt).toBe("אחר.");
    const own = differenceOf(["א", run(100, { fund: "f", house: "a", words: "ספק." })], ["ב", run(80, { fund: "f", house: "b", words: "ספק." })], "F-65", { today: t, about: "פער", labels: [{ code: "unknown-exchange", ruleId: "ETF-95", account: true, chosen: "least" }] });
    expect(own.doubt).toBeTruthy();
    expect(own.doubtRules).toEqual(["ETF-95"]);
  });
});

describe("a difference with a side that left a fund's catches out", () => {
  // what is left on a deal keeps what comes from its account alone (`onlyFrom`); the house's figure on the same fund still carries the fund's
  const fromAccount = (house: string) => (o: string) => o === houseOrigin(house);
  const ofHouse = (house: string) => computed(80, "nis", "F-08", { a: src }, { today: t, flags: ["G-36", { code: "BRK-OQ25", account: {} }], origin: { fund: "f", house } });
  it("a plain difference carries neither the fund's doubt nor its flags from the other side, and keeps the house's own", () => {
    const left = onlyFrom(run(100, { fund: "f", house: "deal", words: "ספק." }), fromAccount("deal"));
    const house = { ...ofHouse("h"), doubt: "ספק.", doubtRules: ["TXF-04"], doubtParts: [{ kind: "reading" as const, words: "ספק.", line: "ספק.", ruleId: "TXF-04" }] };
    const withFundDoubt = { ...house, origins: { ...house.origins, "doubt:reading|TXF-04": [fundOrigin("f")] } };
    for (const [a, b] of [[left, withFundDoubt], [withFundDoubt, left]] as const) {
      const d = gap(a, b);
      expect(d.doubt).toBeUndefined();
      expect(d.flags).toEqual(["BRK-OQ25"]);
      expect(d.labels ?? []).toEqual([]);
    }
  });
  it("keeps a catch from another fund, which the side that left out its own fund's never carried", () => {
    const left = onlyFrom(run(100, { fund: "f", house: "deal" }), fromAccount("deal"));
    expect(gap(left, run(80, { fund: "g", house: "h" })).flags).toEqual(["TXS-18"]);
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

describe("the deal's figures keep what comes from the account", () => {
  const acwi = indexById(bundle, "index-msci-acwi");
  const dealAt = (house: string, fund: string, on: typeof plan = plan) => {
    const deal = houseDeal(`house:${house}`, feesData(), t);
    if (!acwi || !deal) throw new Error(`the MSCI ACWI index and ${house}'s deal are in the collected data`);
    const at = dealOnFunds({ bundle: withDeals(bundle, [deal], feesData().kinds), index: acwi, plan: on, fundIds: [fund], providerId: dealProviderId(deal.id) }).get(fund);
    if (at?.kind !== "ok") throw new Error(`${house}'s deal prices ${fund}`);
    return { deal, at };
  };
  it("Interactive Israel on an Irish fund: what is left keeps the price list's open question (BRK-OQ25), and no figure the fund's inside tax's (TXF-OQ7)", () => {
    const { deal, at } = dealAt("interactive-israel", "ie00b6r52259");
    expect(must(pairCosts({ bundle, index: must(acwi), plan, fundId: "ie00b6r52259", providerId: "interactive-israel" })).left.flags).toContain("TXF-OQ7");
    const left = at.left(100000, "נשאר");
    // G-20 is raised only where what it bounds reaches P-01 of what is left (method G-20), which this plan's does not
    expect(left.flags).toEqual(expect.arrayContaining(["BRK-OQ25"]));
    for (const v of [left, ...deal.fees.map((f) => at.figure(-100, "עמלה", f.id))]) expect(v.flags ?? [], v.about).not.toContain("TXF-OQ7");
  });
  it("One Zero on a US fund: the custodian's charge per dividend (G-32) does not ride on G-20, and is on no fee's cost", () => {
    // on the page's plan G-32's bound alone is below P-01 of what is left, and G-20's, which pushes the same way, reaches it alone: a bound
    // is added only to others below the threshold (method §13), so only G-20 is said on what is left
    const { deal, at } = dealAt("one-zero", "us-acwi");
    expect(deal.fees.some((f) => f.kind === "corporate_event")).toBe(true);
    const left = at.left(100000, "נשאר").flags;
    expect(left).toContain("G-20");
    expect(left).not.toContain("G-32");
    for (const f of deal.fees) expect(at.figure(-100, "עמלה", f.id).flags ?? []).not.toContain("G-32");
  });
  it("Leumi's current account: BANK-35 is said on the current account's fee, whose cost it moves, and not again on what is left", () => {
    const { deal, at } = dealAt("leumi", "us-acwi", { ...plan, currentAccounts: true });
    const account = deal.fees.find((f) => f.kind === "current_account");
    if (!account) throw new Error("Leumi's deal holds its current account");
    expect(at.figure(-100, "עמלה", account.id).flags).toContain("BANK-35");
    expect(at.left(100000, "נשאר").flags ?? []).not.toContain("BANK-35");
    for (const f of deal.fees.filter((x) => x !== account)) expect(at.figure(-100, "עמלה", f.id).flags ?? [], f.kind).not.toContain("BANK-35");
  });
});

function must<T>(x: T | null | undefined): T {
  if (x === null || x === undefined) throw new Error("missing");
  return x;
}
