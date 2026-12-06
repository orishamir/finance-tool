import { describe, expect, expectTypeOf, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { INDEX_VERSIONS_RULE, comparedYears, taxIndexStatementOf } from "@finance-tool/engine";
import { loadRules } from "./data.server";
import { loadExposures, loadFunds } from "./instruments.server";
import { indexSeenBy, knownIndices, rulesRate, type IndexRef } from "./invest";
import { withCustomEntries } from "./custom-entries";
import { asAnswered, withCent, fundFromDraft, draftOf } from "./typed-fund-fixtures";
import { allLabels, dividendTaxChip, dividendTaxLabel, fundCostLeftOut, fundLabels, isHedgeLabel, label, labelDefs, netReadingWhy, statementExamples, versionReadLabel, type Label, type NetReadingWhy } from "./labels";
import { currencyWord, invest as copy } from "../copy";
import { labelDoc, labelRules } from "./label-rests";
import { buildIndicesBundle } from "./providers.server";

/**
 * The years a collected fund's gap is measured over (F-92 (d)), by the dividends of the series it is measured against; null where it has
 * none, or where a published 12-month gap stands in for them. F-133 (b) reaches a fund with net years, or years whose version is not
 * stated, read at the net version, on an index whose net deduction is known, and (c) one with gross years.
 */
const listBundle = buildIndicesBundle();
/** The rule files' rates the tax inside a fund rests on (F-107). */
const rate = rulesRate(listBundle);
const yearsOf = (f: FundRecord, _i: IndexRef): "net" | "gross" | "unstated" | null => {
  const years = typeof f.fees.tracking_difference_12m?.value === "number" ? null : comparedYears(f.tracking_record);
  // a version its documents do not name is the one its printed returns show, where they show one (F-92 (e))
  const b = f.tracking_record?.benchmark;
  return years && years.length > 0 ? (b?.read?.dividends ?? b?.dividends ?? null) : null;
};
/** A record whose printed returns show it measures itself against the gross version (F-92 (e)): its tax is in its gap (F-133 (c)). */
const grossRead = (f: FundRecord, i: IndexRef) => yearsOf(f, i) === "gross" && !!f.tracking_record?.benchmark.read;
const netYears = (f: FundRecord, i: IndexRef) => (yearsOf(f, i) === "net" || yearsOf(f, i) === "unstated") && !!i.exposure?.net_deduction_rule;
/** What of its index the run counts on a collected index: the whole where its record gives the US part no weight (an index of US companies alone), else a part. */
const scopeOf = (i: IndexRef): "whole" | "part" => (i.exposure?.us_dividends && !i.exposure.us_dividends.weight ? "whole" : "part");

describe("label icons (2026-11-05 sweep)", () => {
  // labels that say the same thing of a different case share an icon; any other two never do
  const same = [
    ["currency", "currency-many", "currency-bought"],
    ["hedged", "hedged-many", "hedged-into"],
    ["tax-index-currency", "tax-index-cpi"],
    ["tax-fund-dividend", "tax-fund-dividend-claim-open", "tax-fund-dividend-left-out", "tax-fund-dividend-part", "tax-fund-dividend-swap", "tax-fund-dividend-way", "tax-fund-dividend-us-keeps", "tax-fund-dividend-need-index", "tax-fund-dividend-israel", "tax-fund-dividend-place", "tax-fund-dividend-net", "tax-fund-dividend-net-reading", "tax-fund-dividend-range", "tax-fund-dividend-us-fund", "tax-fund-dividend-il-fund", "tax-fund-dividend-net-entered"],
  ];
  const kin = (a: string, b: string) => same.some((g) => g.includes(a) && g.includes(b));

  it("labels about different things never share an icon", () => {
    const all = allLabels(statementExamples(loadFunds()));
    for (const a of all) for (const b of all) if (a.id < b.id && !kin(a.id, b.id)) expect(`${a.id} ${a.icon}`).not.toBe(`${a.id} ${b.icon}`);
  });

  it("the hedge's chip, which the stairs pick out of a fund's labels, is every label that draws the shield", () => {
    for (const id of Object.keys(labelDefs) as (keyof typeof labelDefs)[]) expect(isHedgeLabel(id), id).toBe(labelDefs[id].icon === "shield");
  });

  it("a currency label draws that currency's sign, and the general sign for one without its own", () => {
    expect(label("currency", "USD").icon).toBe("dollar");
    expect(label("currency", "EUR").icon).toBe("euro");
    expect(label("currency", "INR").icon).toBe("currency");
    expect(label("currency-foreign").icon).toBe("currency");
  });
});

describe("one chip text, one meaning", () => {
  /**
   * Every chip text a page can show, by label id: each label as the gallery makes it, and a label whose words name a currency in the words
   * of every currency the site names (`invest.currencies`), and of an added index's currency, which the site does not know (`indexCurrency`).
   */
  const chipTexts = (labels: readonly { id: Label["id"] | "planted"; text: string }[]): { id: string; text: string }[] => {
    const currencies = [...Object.keys(copy.currencies).map(currencyWord), copy.indexCurrency];
    return labels.flatMap((l) => {
      const words = (copy.labels as Record<string, { text?: unknown }>)[l.id]?.text;
      return typeof words === "function" ? currencies.map((ccy) => ({ id: l.id, text: (words as (ccy: string) => string)(ccy) })) : [{ id: l.id, text: l.text }];
    });
  };
  /** The texts that two labels say alike, each with the labels that say it. */
  const sharedWords = (texts: readonly { id: string; text: string }[]): [string, string[]][] => {
    const by = new Map<string, Set<string>>();
    for (const t of texts) by.set(t.text, (by.get(t.text) ?? new Set()).add(t.id));
    return [...by].filter(([, ids]) => ids.size > 1).map(([text, ids]) => [text, [...ids]]);
  };
  it("no two labels a page can show say the same words, in any currency the site names", () => {
    expect(sharedWords(chipTexts(allLabels(statementExamples(loadFunds()))))).toEqual([]);
  });
  it("is caught where two labels share their words, or a label's words in one currency are another's", () => {
    const swap = label("tax-fund-dividend-swap");
    expect(sharedWords(chipTexts([swap, { ...label("tax-fund-dividend-us-keeps"), text: swap.text }]))).toEqual([[swap.text, ["tax-fund-dividend-swap", "tax-fund-dividend-us-keeps"]]]);
    // the words of a label that names no currency, said as a currency label says one currency
    const planted = { id: "planted" as const, text: copy.labels.currency.text(currencyWord("EUR")) };
    expect(sharedWords(chipTexts([label("currency", "USD"), planted]))).toEqual([[planted.text, ["currency", "planted"]]]);
  });
});

describe("the tax inside an Irish fund that holds its index's shares (TXF-16, F-107)", () => {
  const rec = loadFunds().find((f) => f.id === "ie00b5bmr087");
  const index = knownIndices(buildIndicesBundle()).find((i) => i.id === rec?.exposure_id);
  const exposure = index?.exposure;
  const replication = rec?.replication;
  if (!rec || !index || !exposure?.us_dividends || !replication) throw new Error("the Irish S&P 500 fund ie00b5bmr087, how it follows its index, and the index's dividend yield are in the data");
  const ids = (r: FundRecord, i: typeof index) => fundLabels(r, i, "abroad", rate, listBundle.rules).map((l) => l.id);

  it("says the tax where the figure holds it, and that it is left out where the index's record has no dividend yield to work it from", () => {
    // on an index whose net deduction is not known, where the fund's years do not carry it (F-133 (d)); on the S&P 500 they do (ETF-126)
    const { net_deduction_rule: _rule, ...noRule } = exposure;
    const noNet = { ...index, exposure: noRule };
    expect(ids(rec, noNet)).toContain("tax-fund-dividend");
    expect(ids(rec, noNet)).not.toContain("tax-fund-dividend-left-out");
    // on the S&P 500 its years against the net index hold it, and no label says so (F-133 (b))
    expect(dividendTaxLabel(rec, index, rate)).toBe("in-gap");
    expect(ids(rec, index).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual([]);
    const { us_dividends: _none, ...bare } = exposure;
    const noYield = { ...index, exposure: bare };
    expect(ids(rec, noYield)).toContain("tax-fund-dividend-left-out");
    expect(ids(rec, noYield)).not.toContain("tax-fund-dividend");
    // a fund on a swap holds none of the shares, but what its swap pays is set by its terms (TXS-41): with no yield not counted, never
    // "none"; on an index whose net deduction is not known, at the cautious end of two (F-107). A fund whose way is not recorded may hold
    // the shares or not: with no yield it says the site does not know what it bears, not what a fund that holds them bears
    const { replication: _way, ...unrecorded } = rec;
    expect(ids(unrecorded, noYield).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual(["tax-fund-dividend-way"]);
    // a US fund that pays out: holding the shares, it may bear what other countries withhold (TXF-56); its way not recorded, it may not hold them
    const us = { ...rec, domicile: "US", distribution_policy: "distributing" as const };
    const usUnrecorded = { ...unrecorded, domicile: "US", distribution_policy: "distributing" as const };
    expect(ids(us, noYield).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual(["tax-fund-dividend-us-fund"]);
    expect(ids(usUnrecorded, noYield).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual(["tax-fund-dividend-way"]);
    const swap = { ...rec, replication: { ...replication, method: "swap" as const } };
    expect(ids(swap, noYield).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual(["tax-fund-dividend-swap"]);
    expect(ids(swap, noNet).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual(["tax-fund-dividend-range"]);
    expect(ids(swap, index).filter((id) => id.startsWith("tax-fund-dividend"))).toEqual([]);
    expect(dividendTaxLabel(swap, index, rate)).toBe("in-gap");
  });

  it("every fund on the records carries the label its own run agrees with", () => {
    const bundle = buildIndicesBundle();
    for (const i of knownIndices(bundle)) {
      for (const f of bundle.funds.filter((x) => x.exposure_id === i.id && x.domicile === "IE" && x.replication?.method === "physical")) {
        const own = typeof f.fees.fund_level_withholding_drag?.value === "number" || typeof f.fees.tracking_difference_12m?.value === "number";
        // F-107 counts the US part of the index (its US share, MSCI's country weight where the record gives one); the rest is not counted,
        // unless the fund's years against a net index whose deduction is known carry it (F-133 (b))
        // years against a net index whose deduction is known hold it (F-133 (b)), and no chip says so
        const expected = own ? "tax-fund-dividend" : netYears(f, i) ? "" : !i.exposure?.us_dividends ? "tax-fund-dividend-left-out" : i.exposure.us_dividends.weight ? "tax-fund-dividend-part" : "tax-fund-dividend";
        expect(`${f.id} ${ids(f, i).filter((id) => id.startsWith("tax-fund-dividend")).join()}`).toBe(`${f.id} ${expected}`);
        if (!own && netYears(f, i)) expect(dividendTaxLabel(f, i, rate), f.id).toBe("in-gap");
      }
    }
  });
});

describe("what a fund's cost leaves out where its tax is counted through its years (F-133 (b), (c))", () => {
  const bundle = buildIndicesBundle();
  const indices = knownIndices(bundle);
  const cases = bundle.funds.flatMap((f) => {
    const i = indices.find((x) => x.id === f.exposure_id);
    return i ? [{ f, i, left: fundCostLeftOut(f, i, rate)?.id ?? null }] : [];
  });
  it("a fund with years against a net index of which only a part is counted says the net index's deduction outside that part is not counted against them; on an index counted whole, or against a gross index, nothing", () => {
    for (const { f, i, left } of cases) expect(`${f.id} ${left}`).toBe(`${f.id} ${netYears(f, i) && scopeOf(i) === "part" ? "net-outside-parts" : null}`);
    // each case is on the records: in part (MSCI World, ACWI), whole (the S&P 500) and against a gross index
    expect(cases.some(({ f, i }) => netYears(f, i) && scopeOf(i) === "part")).toBe(true);
    expect(cases.some(({ f, i }) => netYears(f, i) && scopeOf(i) === "whole")).toBe(true);
    expect(cases.some(({ f, i }) => yearsOf(f, i) === "gross")).toBe(true);
  });
  it("its words say the cost can be higher, and why", () => {
    const left = cases.find((x) => x.left)?.f;
    if (!left) throw new Error("a fund whose cost leaves out the net index's deduction outside its parts");
    const i = indices.find((x) => x.id === left.exposure_id);
    if (!i) throw new Error(`${left.id}'s index`);
    expect(fundCostLeftOut(left, i, rate)).toEqual({ id: "net-outside-parts", ...copy.pair.netPartLeftOut });
    expect(copy.pair.netPartLeftOut.line).toContain("גבוהה יותר");
  });
});

describe("wherever a collected fund may bear dividend tax inside it that the run does not count, its row says so (D56, F-107, A-11)", () => {
  const bundle = buildIndicesBundle();
  const indices = knownIndices(bundle);
  const indexOf = (f: FundRecord) => {
    const i = indices.find((x) => x.id === f.exposure_id);
    if (!i) throw new Error(`the index of ${f.id}`);
    return i;
  };
  const taxOf = (f: FundRecord) => dividendTaxLabel(f, indexOf(f), rate);
  /** F-133 (b) first: a fund with years against a net index whose deduction is known is counted through them, whatever else it is. */
  const orYears = (f: FundRecord, label: string | null) => (netYears(f, indexOf(f)) ? "in-gap" : label);
  const funds = (pick: (f: FundRecord) => boolean) => {
    const out = bundle.funds.filter(pick);
    if (out.length === 0) throw new Error("no fund on the records is of this case");
    return out;
  };
  const weighed = (f: FundRecord) => !!bundle.exposures.find((e) => e.id === f.exposure_id)?.us_dividends?.weight;

  it("an Irish fund holding the shares of an index with companies outside the United States (MSCI World, MSCI ACWI): the US part counted, the rest not (TXF-54), unless its years carry it (F-133 (b))", () => {
    for (const f of funds((x) => x.domicile === "IE" && x.replication?.method === "physical" && weighed(x))) expect(`${f.id} ${String(taxOf(f))}`).toBe(`${f.id} ${String(orYears(f, "tax-fund-dividend-part"))}`);
    expect(labelDefs["tax-fund-dividend-part"].rules).toEqual(expect.arrayContaining(["TXF-16", "TXF-53", "TXF-54"]));
  });

  it("a fund on a swap, futures or a mix, Israeli or Irish, with no figure of its own: counted through its years against a net index (F-133 (b)), a swap fund at the net index's deduction where its documents measure it against one (F-133 (a)), a futures or mixed fund at the cautious end of two, and with no part of the index whose yield the site holds not counted, a swap fund citing what a swap pays (TXS-41) and a futures or mixed fund saying the site does not know what it bears, stating no rate", () => {
    // every swap fund on an index with a net version whose deduction is known is read at that net index (F-133 (a)); a futures or mixed
    // fund runs at the cautious end of what the rules allow it, on an index with a part whose yield the site holds (F-107); with none, no
    // rule says what a futures price holds (method F-107), so it is not counted for a swap's reason
    const hasPart = (f: FundRecord) => indexOf(f).exposure?.us_dividends !== undefined;
    const swapLabel = (f: FundRecord) => (f.replication?.method === "swap" ? (indexOf(f).exposure?.net_deduction_rule ? "tax-fund-dividend-net" : "tax-fund-dividend-swap") : hasPart(f) ? "tax-fund-dividend-range" : "tax-fund-dividend-way");
    for (const f of funds((x) => x.replication?.method === "swap" || x.replication?.method === "futures")) expect(`${f.id} ${String(taxOf(f))}`).toBe(`${f.id} ${String(orYears(f, swapLabel(f)))}`);
    for (const f of funds((x) => x.replication?.method === "mixed")) expect(`${f.id} ${taxOf(f)}`).toBe(`${f.id} ${yearsOf(f, indexOf(f)) === "gross" ? "in-gap" : orYears(f, swapLabel(f))}`);
    // the S&P 500's mixed fund with no years is one such, at the cautious end (F-107)
    const mixed = bundle.funds.find((x) => x.id === "1218916");
    if (!mixed) throw new Error("the S&P 500's mixed fund 1218916");
    expect(taxOf(mixed)).toBe("tax-fund-dividend-range");
    expect(labelDefs["tax-fund-dividend-swap"].rules).toEqual(["TXS-41", "ETF-53"]);
    expect(copy.labels["tax-fund-dividend-swap"].explain).not.toMatch(/\d+(\.\d+)?%/);
    // a swap fund's words speak of a swap alone; a futures price's are the way label's
    expect(copy.labels["tax-fund-dividend-swap"].explain).not.toContain("חוזים עתידיים");
    expect(copy.labels["tax-fund-dividend-way"].explain).not.toMatch(/\d+(\.\d+)?%/);
  });

  it("a label that speaks of the fund's net index rests on that index's own rule for what its net version deducts (F-133), says what of the index is counted, names that rule's index provider (D30) and no fund company, and links the fund's own document where it names the net index", () => {
    const seen = new Set<string>();
    // the collected funds, and a typed swap fund with no gap on each index whose net deduction is known, by each answer on its index's
    // version (F-133 (a)): its own statement, or the site's reading
    const typed = indices.filter((i) => i.exposure?.net_deduction_rule).flatMap((i) =>
      (["net", "gross", "unsure"] as const).map((indexVersion) => {
        const id = `custom-fund-net-${i.id}-${indexVersion}`;
        return fundFromDraft(asAnswered(withCent({ ...draftOf(null, { buyAt: "tase", country: "IL" }), name: id, fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating", tracking: "swap", hedged: false, indexVersion })), id, i.id, listBundle.today);
      }),
    );
    const withTyped = withCustomEntries(bundle, typed, []);
    for (const f of withTyped.funds) {
      const known = indices.find((x) => x.id === f.exposure_id);
      const i = known ? indexSeenBy(known, f, withTyped) : undefined;
      const id = i ? dividendTaxLabel(f, i, rate) : null;
      if (!i || !id || id === "in-gap" || !labelDefs[id].ofNetIndex) continue;
      const shown = fundLabels(f, i, "abroad", rate, listBundle.rules).find((x) => x.id === id);
      if (!shown) throw new Error(`${f.id} shows its ${id} label`);
      const netRule = i.exposure?.net_deduction_rule;
      expect(labelRules(shown), f.id).toContain(netRule);
      // the provider the index's rule record names (D30): S&P Dow Jones Indices on the S&P 500, MSCI on MSCI World and ACWI
      const institution = listBundle.rules.find((r) => r.id === netRule)?.scope_institutions?.[0];
      const provider = institution?.name_he;
      if (!provider) throw new Error(`${String(netRule)}, ${i.id}'s net rule, names its index provider`);
      expect(shown.explain, f.id).toContain(`לפי ${provider}, גרסת הנטו`);
      // on the S&P 500, of US companies alone, nothing the net index deducts is outside what is counted; on MSCI World and ACWI it is; the
      // words of what the net version deducts are the provider's own, by the institution its rule record names
      const words = copy.labels[id].explain as Record<"whole" | "part", (provider: string | null, why: NetReadingWhy) => string>;
      expect(shown.explain, f.id).toBe(words[scopeOf(i)](provider, netReadingWhy(f)));
      // only a fund whose own document names the net index says "by its documents", and that document opens under the rules
      expect(!!labelDoc(shown), f.id).toBe(id === "tax-fund-dividend-net");
      seen.add(`${id} ${scopeOf(i)}`);
    }
    expect([...seen].some((x) => x.endsWith(" whole")) && [...seen].some((x) => x.endsWith(" part"))).toBe(true);
    // S&P's net version deducts on regular cash dividends only (ETF-126), and MSCI's reinvests the regular cash dividend after its deduction
    // (ETF-49): the one text of what a net version deducts says so, on the whole index and on a part alike
    const whys: NetReadingWhy[] = ["no-document", "not-said", "said-gross"];
    for (const id of ["tax-fund-dividend-net", "tax-fund-dividend-net-reading", "tax-fund-dividend-net-entered"] as const) {
      const said = copy.labels[id].explain as Record<"whole" | "part", (provider: string | null, why: NetReadingWhy) => string>;
      for (const words of whys.map((why) => ({ whole: said.whole(null, why), part: said.part(null, why) }))) {
        // with a general rule, or none (the kit's gallery), the words name no provider
        for (const w of Object.values(words)) expect(w, id).not.toMatch(/MSCI|S&P (?!500)/);
        // a treaty or a relief can only lower the company country's own rate (TXF-53), so a swap that deducts less leaves a lower cost
        for (const w of Object.values(words)) expect(w, id).toContain("אם העסקה מנכה פחות, העלות של הקרן נמוכה ממה שמוצג כאן");
        for (const w of Object.values(words)) expect(w, id).toContain("מכל דיבידנד רגיל");
        expect(words.whole, id).not.toContain("מחוץ לארה״ב");
        expect(words.part, id).toContain("מחוץ לארה״ב");
        // a label names no company (D30): what a company's document says is that company's
        for (const w of Object.values(words)) expect(w, id).not.toMatch(/Invesco|אי\.בי\.אי|קסם|MTF|מור /);
      }
    }
    expect(Object.keys(labelDefs).filter((id) => labelDefs[id as keyof typeof labelDefs].ofNetIndex).sort()).toEqual(["tax-fund-dividend-net", "tax-fund-dividend-net-entered", "tax-fund-dividend-net-reading"]);
  });

  it("a collected index whose net deduction is another provider's rule makes its label with that provider's name: the words of what a net version deducts are one, whatever the rule", () => {
    // MSCI's withholding table under another id and another provider's name, as a record of a provider no publisher answer names
    const msci = listBundle.rules.find((r) => r.id === "TXF-59");
    if (!msci) throw new Error("TXF-59, MSCI's withholding table");
    const other = { ...msci, id: "TXF-900", scope_institutions: [{ id: "other-provider", name_he: "מפרסם אחר" }] };
    const rules = [...listBundle.rules, other];
    const otherRate = rulesRate({ rules, today: listBundle.today });
    let made = 0;
    for (const f of bundle.funds) {
      const i = indices.find((x) => x.id === f.exposure_id);
      if (i?.exposure?.net_deduction_rule !== "TXF-59") continue;
      const on = { ...i, exposure: { ...i.exposure, net_deduction_rule: other.id } };
      const id = dividendTaxLabel(f, on, otherRate);
      if (!id || id === "in-gap" || !labelDefs[id].ofNetIndex) continue;
      const shown = dividendTaxChip(f, on, otherRate, rules);
      if (!shown) throw new Error(`${f.id} shows its ${id} label`);
      expect(shown.explain, f.id).toContain("לפי מפרסם אחר, גרסת הנטו");
      expect(labelRules(shown), f.id).toContain(other.id);
      made++;
    }
    expect(made).toBeGreaterThan(0);
  });

  it("a label that speaks of the net index is chosen only where the fund's index names a rule for its net deduction (F-133, `net_deduction_rule`)", () => {
    let netCases = 0;
    for (const f of bundle.funds) {
      const i = indices.find((x) => x.id === f.exposure_id);
      if (!i?.exposure) continue;
      // the same fund on its index with the rule taken out: whatever it is, no label of the net index
      const { net_deduction_rule: rule, ...noRule } = i.exposure;
      const without = dividendTaxLabel(f, { ...i, exposure: noRule }, rate);
      expect(`${f.id} ${without && without !== "in-gap" && labelDefs[without].ofNetIndex ? without : "no net label"}`).toBe(`${f.id} no net label`);
      const id = dividendTaxLabel(f, i, rate);
      if (id && id !== "in-gap" && labelDefs[id].ofNetIndex) {
        expect(rule, f.id).toBeDefined();
        netCases++;
      }
    }
    expect(netCases).toBeGreaterThan(0);
    // the words are made only with the index's rule: a label of the net index has no words of its own without one
    expect(() => label("tax-fund-dividend-net")).toThrow(/net index/);
  });

  // with years against the net index, a way not recorded is read as the shares' dearest answer (F-133 (b)), which bears none on US
  // companies either: none at either end, so its years say no tax inside it; years whose printed returns show the gross version hold its
  // tax in its gap (F-92 (e), F-133 (c))
  it("a US fund that pays out its income and holds the shares bears none on an index of US companies, one whose record does not say how it follows it runs at the cautious end of two, and either may on one with companies elsewhere (TXF-56, F-107)", () => {
    const sp = funds((x) => x.domicile === "US" && x.distribution_policy === "distributing" && x.exposure_id === "index-sp500");
    for (const f of sp) expect(`${f.id} ${taxOf(f)}`).toBe(`${f.id} ${grossRead(f, indexOf(f)) ? "in-gap" : f.replication?.method === "physical" || netYears(f, indexOf(f)) ? null : "tax-fund-dividend-range"}`);
    expect(sp.some((f) => f.replication?.method === "physical") && sp.some((f) => (f.replication?.method ?? null) === null)).toBe(true);
    for (const f of funds((x) => x.domicile === "US" && x.distribution_policy === "distributing" && weighed(x))) expect(`${f.id} ${taxOf(f)}`).toBe(`${f.id} ${orYears(f, "tax-fund-dividend-us-fund")}`);
  });

  it("a US fund that keeps its income pays US tax on what it keeps inside it (TXF-50): not counted, whatever its index, unless its years carry it (F-133 (b))", () => {
    // years against the gross version, read from its printed returns, hold its tax in its gap, a fund that keeps its income's too (F-133 (c))
    for (const f of funds((x) => x.domicile === "US")) expect(`${f.id} ${taxOf({ ...f, distribution_policy: "accumulating" })}`).toBe(`${f.id} ${grossRead(f, indexOf(f)) ? "in-gap" : orYears(f, "tax-fund-dividend-us-keeps")}`);
    expect(labelDefs["tax-fund-dividend-us-keeps"].rules).toContain("TXF-50");
  });

  it("an Israeli fund holding shares on an index of Israeli companies may hold foreign ones too (ETF-44): counted in its gap against the gross index where it has years (F-133 (c)), not counted otherwise (TXF-57)", () => {
    for (const f of funds((x) => x.domicile === "IL" && x.exposure_id === "index-ta35")) expect(`${f.id} ${String(taxOf(f))}`).toBe(`${f.id} ${yearsOf(f, indexOf(f)) === "gross" ? "in-gap" : "tax-fund-dividend-il-fund"}`);
    // an Israeli mixed fund on the S&P 500 runs at the cautious end of two, and on the NASDAQ-100, which has no part whose yield the site
    // holds, is not counted for its way's reason, not as a fund that may hold foreign shares, unless its years against a net index whose
    // deduction is known carry it (F-133 (b))
    for (const f of funds((x) => x.domicile === "IL" && x.replication?.method === "mixed" && (x.exposure_id === "index-sp500" || x.exposure_id === "index-nasdaq100"))) expect(`${f.id} ${String(taxOf(f))}`).toBe(`${f.id} ${String(orYears(f, f.exposure_id === "index-sp500" ? "tax-fund-dividend-range" : "tax-fund-dividend-way"))}`);
  });

  it("a figure of the fund's own, or a published 12-month gap, may hold the tax: counted", () => {
    const [f] = funds((x) => x.domicile === "IE" && x.replication?.method === "physical" && weighed(x));
    if (!f) throw new Error("an Irish fund on MSCI World or ACWI");
    const fee = f.fees.fixed_management;
    if (!fee) throw new Error(`the fee of ${f.id}`);
    const gap = { ...f, fees: { ...f.fees, tracking_difference_12m: { ...fee, value: 0.1 } } };
    expect(taxOf(gap)).toBe("tax-fund-dividend");
  });

  it("each sentence that a tax is withheld where the countries are not known says it may be, never that it is", () => {
    for (const id of ["tax-fund-dividend-part", "tax-fund-dividend-israel", "tax-fund-dividend-place", "tax-fund-dividend-us-fund", "tax-fund-dividend-il-fund", "tax-fund-dividend-way"] as const) {
      expect(copy.labels[id].explain).toContain("עשוי להיות מנוכה");
      expect(copy.labels[id].explain.replaceAll("עשוי להיות מנוכה", "")).not.toContain("מנוכה");
    }
  });
});

describe("the currency's tax on an Israeli fund on a foreign index (TXS-14, F-04)", () => {
  const rec = loadFunds().find((f) => f.id === "5129275");
  const status = rec?.tax_status.foreign_investment_fund;
  const index = knownIndices(buildIndicesBundle()).find((i) => i.id === rec?.exposure_id);
  if (!rec || !status || !index) throw new Error("the S&P 500 fund 5129275, its status and its index are in the data");
  const withStatus = (hedged: boolean, value: string | false | null) => ({ ...rec, hedged, tax_status: { ...rec.tax_status, foreign_investment_fund: { ...status, value, notes: "as the test sets it" } } });
  const ids = (hedged: boolean, value: string | false | null) => fundLabels(withStatus(hedged, value), index, "il-etf", rate, listBundle.rules).map((l) => l.id);
  it("says the currency is taxed only where the fund is known not to be a foreign-investment fund", () => {
    expect(ids(false, false)).toContain("tax-currency");
    expect(ids(false, false)).not.toContain("tax-currency-unknown");
    expect(ids(true, false)).not.toContain("tax-currency");
  });
  it("where the fund's documents name it one, says nothing of the currency's tax, the site's reading being said in its figures' sheets (D119); where its status is not known, says so", () => {
    for (const hedged of [false, true]) {
      expect(ids(hedged, "USD").filter((id) => id.startsWith("tax-currency"))).toEqual([]);
      expect(ids(hedged, null)).toEqual(expect.arrayContaining(["tax-currency-unknown"]));
      expect(ids(hedged, null)).not.toContain("tax-currency");
    }
    expect(label("tax-currency-unknown").explain).toContain("האתר לא יודע אם הקרן הזו היא קרן נאמנות להשקעות חוץ");
  });
});

describe("the tax index a Tel Aviv foreign fund's own annex states (F-04, D84)", () => {
  const rec = loadFunds().find((f) => f.id === "1159250");
  const index = knownIndices(buildIndicesBundle()).find((i) => i.id === rec?.exposure_id);
  if (!rec?.tax_ruling || !index) throw new Error("the S&P 500's Tel Aviv line 1159250, its ruling and its index are in the data");
  const ruling = rec.tax_ruling;
  const { index: _stated, ...unstated } = ruling;
  const main = { basis: "main-currency" as const, currency: "USD", page: 17, quote: "בסיס המדד", currency_quote: "דולר ארה״ב", checked: "2026-11-25" };
  const cpi = { basis: "cpi" as const, page: 16, quote: "מדד המחירים לצרכן", checked: "2026-11-25" };
  const tax = (r: typeof rec, option: "tase-foreign" | "abroad") => fundLabels(r, index, option, rate, listBundle.rules).filter((l) => l.id === "tax-index-currency" || l.id === "tax-index-cpi");
  it("says the fund's own statement, with its annex opened at the page, on the Tel Aviv line only", () => {
    const onDollar = tax({ ...rec, tax_ruling: { ...ruling, index: main } }, "tase-foreign");
    expect(onDollar.map((l) => l.id)).toEqual(["tax-index-currency"]);
    expect(onDollar[0]?.text).toBe("רווח מול שער הדולר");
    expect(onDollar.map((l) => labelDoc(l)?.href)).toEqual([`${ruling.source.url}#page=17`]);
    expect(onDollar[0]?.explain).toContain("זו הצהרה של הקרן, ואין נוסח רשמי של רשות המסים שמאשר אותה");
    const onCpi = tax({ ...rec, tax_ruling: { ...ruling, index: cpi } }, "tase-foreign");
    expect(onCpi.map((l) => l.id)).toEqual(["tax-index-cpi"]);
    expect(onCpi.map((l) => labelDoc(l)?.href)).toEqual([`${ruling.source.url}#page=16`]);
    expect(onCpi[0]?.explain).toContain("מדד המחירים לצרכן");
    // the statement is the fund's, never a rule: the chip opens no rule card, only the annex
    for (const l of [...onDollar, ...onCpi]) expect(labelRules(l)).toEqual([]);
    expect(onDollar[0]?.rests).toEqual({ statement: taxIndexStatementOf({ tax_ruling: { ...ruling, index: main } }) });
    // a statement label is made only from a statement, never from its id, so none is without its document
    expectTypeOf<"tax-index-currency" | "tax-index-cpi">().not.toExtend<Parameters<typeof label>[0]>();
    // the same units bought abroad keep TXF-03; an annex that states no index says nothing
    expect(tax({ ...rec, tax_ruling: { ...ruling, index: main } }, "abroad")).toEqual([]);
    expect(tax({ ...rec, tax_ruling: unstated }, "tase-foreign")).toEqual([]);
  });
  it("says a distributing fund's statement as an accumulating one's: its runs read the index its annex states whether or not it pays out (F-04, D84, D85)", () => {
    expect(tax({ ...rec, distribution_policy: "distributing", tax_ruling: { ...ruling, index: main } }, "tase-foreign").map((l) => l.id)).toEqual(["tax-index-currency"]);
    expect(tax({ ...rec, distribution_policy: "distributing", tax_ruling: { ...ruling, index: main } }, "abroad")).toEqual([]);
  });
});

describe("statementExamples", () => {
  // made-up rulings over fixed inputs: what the gallery shows its statement labels by
  const ruling = (url: string, index?: Record<string, unknown>) => ({
    tax_ruling: { ruling_date: "2019-07-01", source: { url, title: url, publisher: "test", strength: "institution" }, pages: { ruling: 1, sale: 1, distribution: 1 }, quote: "q", checked: "2026-11-25", ...(index ? { index } : {}) },
  }) as unknown as Pick<FundRecord, "tax_ruling">;
  const usd = ruling("https://a.invalid/usd.pdf", { basis: "main-currency", currency: "USD", page: 3, quote: "q", currency_quote: "q", checked: "2026-11-25" });
  const eur = ruling("https://a.invalid/eur.pdf", { basis: "main-currency", currency: "EUR", page: 4, quote: "q", currency_quote: "q", checked: "2026-11-25" });
  const cpi = ruling("https://a.invalid/cpi.pdf", { basis: "cpi", page: 5, quote: "q", checked: "2026-11-25" });
  const none = ruling("https://a.invalid/none.pdf");

  it("keeps one statement for each label, the first record's, and skips a ruling that states no index", () => {
    const got = statementExamples([none, usd, eur, cpi]);
    expect(got.map((s) => s.source.url)).toEqual(["https://a.invalid/usd.pdf", "https://a.invalid/cpi.pdf"]);
    expect(statementExamples([none])).toEqual([]);
  });
});

// A label's rules travel as its `rests.rules`, not as a value's `rule_ids`, so the page-data walk that holds every `rule_ids` to a record
// (pointed.test.ts) never read them, and a chip whose rule has no record fell back to a bare id on its sheet (`RuleRef`, `IdRef`). This
// holds every rule a label can rest on to its record: each label's own, the net index's rule a label of the net index rests on first, and
// the index provider's rule a version read from printed returns cites.
describe("every rule a label rests on has a record under data/rules/", () => {
  const records = loadRules();
  it("each label's own rules, the net indices' rules and the version rules", () => {
    const cited = new Set<string>([
      ...Object.values(labelDefs).flatMap((d) => d.rules),
      ...loadExposures().flatMap((e) => (e.net_deduction_rule ? [e.net_deduction_rule] : [])),
      ...Object.values(INDEX_VERSIONS_RULE),
    ]);
    expect([...cited].filter((id) => !records[id]).sort()).toEqual([]);
  });
  it("is caught where a label cites a rule with no record", () => {
    const missing = (rules: readonly string[]) => rules.filter((id) => !records[id]);
    expect(missing(["TXF-16", "TXF-99"])).toEqual(["TXF-99"]);
  });
});

describe("a version read from a fund's printed returns (F-92 (e)): its label, never the fund's statement", () => {
  const funds = loadFunds();
  const rules = Object.values(loadRules());
  const of = (id: string) => {
    const f = funds.find((x) => x.id === id);
    if (!f) throw new Error(`${id} is in the data`);
    return f;
  };
  it("VOO and IVV, read gross, name S&P Dow Jones Indices, whose rule on the S&P 500's versions the reading rests on, and link the fund they were set beside", () => {
    for (const id of ["us-voo", "us-ivv"]) {
      const l = versionReadLabel(of(id), rules);
      if (!l) throw new Error(`${id}'s version is read`);
      expect(l.tone, id).toBe("caution");
      expect(labelRules(l), id).toEqual(["ETF-40"]);
      expect(l.explain, id).toContain("S&P Dow Jones Indices");
      expect(l.explain, id).toContain("ברוטו");
      expect(labelDoc(l)?.href, id).toBeTruthy();
    }
  });
  it("IE0031442068, read net, cites no provider's rule and says the returns are equal", () => {
    const l = versionReadLabel(of("ie0031442068"), rules);
    if (!l) throw new Error("ie0031442068's version is read");
    expect(labelRules(l)).toEqual([]);
    expect(l.explain).toContain("שוות");
    expect(l.explain).not.toContain("S&P Dow Jones Indices");
  });
  it("a fund whose own documents name the version has none, and a fund whose version is read carries the label", () => {
    expect(versionReadLabel(of("ie00b5bmr087"), rules)).toBeNull();
    const voo = of("us-voo");
    const index = knownIndices(listBundle).find((i) => i.id === voo.exposure_id);
    if (!index) throw new Error("VOO's index is collected");
    expect(fundLabels(voo, index, "abroad", rate, rules).map((l) => l.id)).toContain("index-version-read");
  });
});
