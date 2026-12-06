// A typed fund on an index the person added is measured by its four years against the index's (method F-92 (a), F-133 (c)): only years
// in the index's currency are measured, the fund keeps the index years it was measured against, and a fund whose index has changed since,
// or whose saved years measure no gap, waits for the person to check it and is never priced.
import { describe, expect, it } from "vitest";
import { answeredFunds, parseFund, validCustomFunds, waitingFunds, withCustomEntries, yearsLack, type CustomFund, type FundContext, type FundDraft } from "./custom-entries";
import { draftWithPaste, readPastedPage } from "./justetf-paste";
import { xtrackersEurope } from "./justetf-paste-fixtures";
import { buildIndicesBundle } from "./providers.server";
import { refOfCustom, reportGapFigure } from "./invest";
import { panelStateOf } from "../components/invest/custom-entries";
import { invest as copy } from "../copy";
import { draftOf, indexYearsOf, yearsLagging } from "./typed-fund-fixtures";
import type { CustomIndex } from "./invest";

const t = "2026-12-05";
const years = indexYearsOf(t, [20, 9, 16, -9.5]);
const index: CustomIndex = { id: "custom-europe", name: "MSCI Europe", added: t, years };
const onAdded: FundContext = { others: [], id: "custom-fund-new", indexId: index.id, on: { kind: "years", index: years }, asksHedge: true, today: t, before: null };
/** An Irish fund bought in Europe in euros on the added index, its years in euros, launched in 2010, trailing the index by 0.3 points a year. */
const whole: FundDraft = { ...draftOf(null, { buyAt: "europe-eur", country: "IE" }, false, years), name: "Irish", number: "IE00B4K48X80", fixed: 0.12, hedged: false, payout: "accumulating", unitPrice: { value: 40, unit: "eur" }, years: yearsLagging(years, 0.3), yearsCurrency: "EUR", launched: "2010" };

function saved(d: FundDraft): CustomFund {
  const r = parseFund(d, onAdded);
  if (r.kind !== "complete") throw new Error(`the test's draft is not complete: ${JSON.stringify(r)}`);
  return r.fund;
}

describe("the currency of the fund's years is an answer, and only years in the index's currency are measured", () => {
  it("not given, a save asks for it", () => {
    expect(parseFund({ ...whole, yearsCurrency: null }, onAdded)).toEqual({ kind: "missing", missing: ["years-currency-none"] });
  });
  it("another currency than the index's table is its own blocked shape, naming both, with no fund", () => {
    expect(parseFund({ ...whole, yearsCurrency: "USD" }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "currency-differs", fund: "USD", index: "EUR" } });
    // a fund reporting in shekels, as an Israeli fund's annual report does, against a table in euros or dollars
    expect(parseFund({ ...whole, yearsCurrency: "ILS" }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "currency-differs", fund: "ILS", index: "EUR" } });
  });
  it("a pasted justETF page does not say which currency its returns are in, so the years it fills leave the currency to the person", () => {
    const { draft } = draftWithPaste(whole, readPastedPage(xtrackersEurope), years, true);
    expect(draft.years.map((y) => y.fund)).toEqual([20.05, 8.52, 16, -9.59]);
    expect(draft.yearsCurrency).toBeNull();
    // the checklist then says it is the currency the years lack, not the years, which the person sees filled in
    expect(yearsLack(draft, years, t)).toEqual(["currency"]);
    expect(yearsLack({ ...draft, yearsCurrency: "EUR" }, years, t)).toEqual([]);
    expect(yearsLack({ years: [], yearsCurrency: null, launched: "" }, years, t)).toEqual(["returns", "currency", "launched"]);
  });
});

describe("a fund keeps the index years it was measured against", () => {
  const fund = saved(whole);
  const edited: CustomIndex = { ...index, years: indexYearsOf(t, [21, 9, 16, -9.5]) };
  it("saved, it holds them, and is priced while they are the index's", () => {
    expect(fund.measure.kind === "years" ? fund.measure.against : null).toEqual(years);
    expect(answeredFunds([fund], [index]).map((f) => f.id)).toEqual([fund.id]);
    expect(waitingFunds([fund], [index], index.id)).toEqual([]);
  });
  it("once the index's years are edited, it waits for the person to check it, with its reason, and has no record to price", () => {
    expect(answeredFunds([fund], [edited])).toEqual([]);
    expect(waitingFunds([fund], [edited], index.id)).toEqual([{ fund, why: { kind: "index-changed" } }]);
    expect(withCustomEntries(buildIndicesBundle(), [fund], [edited]).funds.some((f) => f.id === fund.id)).toBe(false);
    // the table's currency changed alike
    expect(waitingFunds([fund], [{ ...index, years: { ...years, currency: "USD" } }], index.id)).toEqual([{ fund, why: { kind: "index-changed" } }]);
  });
  it("every record of a fund measured by years holds its gap: none is priced at a gap of 0 it never had", () => {
    const rec = withCustomEntries(buildIndicesBundle(), [fund], [index]).funds.find((f) => f.id === fund.id);
    expect(rec?.entered_tracking?.benchmark).toBe("gross");
    expect(typeof rec?.entered_tracking?.gap?.value).toBe("number");
  });
});

describe("a document read in is measured as the panel measures (`validCustomFunds`)", () => {
  const fund = saved(whole);
  const json = JSON.parse(JSON.stringify(fund)) as Record<string, unknown> & { measure: Record<string, unknown> };
  it("as saved, it reads back complete", () => {
    const [back] = validCustomFunds([json]);
    expect(back && "incomplete" in back).toBe(false);
  });
  it("years that measure no gap against the index years it holds read back as a fund to check, never priced", () => {
    const against = { ...years, rows: years.rows.map((r) => ({ ...r, gross: { ...r.gross, value: (r.gross.value as number) + 200 } })) };
    const [back] = validCustomFunds([{ ...json, measure: { ...json.measure, against } }]);
    expect(back && "incomplete" in back).toBe(true);
  });
  it("years held with no index years beside them read back as a fund to check", () => {
    const { against: _against, ...rest } = json.measure;
    const [back] = validCustomFunds([{ ...json, measure: rest }]);
    expect(back && "incomplete" in back).toBe(true);
  });
});

describe("the year the fund was launched is an answer for every fund on an index the person added, pasted or typed", () => {
  it("not given, a save asks for it, an Israeli fund typed by hand alike", () => {
    expect(parseFund({ ...whole, launched: "" }, onAdded)).toEqual({ kind: "missing", missing: ["launched-none"] });
    const israeli: FundDraft = { ...whole, buyAt: "tase", country: "IL", number: "1159250", variable: 0, trustee: 0, unitPrice: { value: 1000, unit: "agorot" }, launched: "" };
    expect(parseFund(israeli, onAdded)).toEqual({ kind: "missing", missing: ["launched-none"] });
  });
  it("launched in or after the index's first year: no four full years, its own blocked shape", () => {
    expect(parseFund({ ...whole, launched: "2022" }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "young", launched: 2022 } });
    expect(parseFund({ ...whole, launched: "2021" }, onAdded).kind).toBe("complete");
  });
  it("a year not yet reached is no launch year: a save asks for it again, never blocks the fund as launched then", () => {
    // the panel's day is 2026-12-05: 2026 is reached, 2027 is not
    expect(parseFund({ ...whole, launched: "2027" }, onAdded)).toEqual({ kind: "missing", missing: ["launched-none"] });
    expect(parseFund({ ...whole, launched: "3000" }, onAdded)).toEqual({ kind: "missing", missing: ["launched-none"] });
    expect(parseFund({ ...whole, launched: "07" }, onAdded)).toEqual({ kind: "missing", missing: ["launched-none"] });
    expect(parseFund({ ...whole, launched: "2026" }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "young", launched: 2026 } });
  });
  it("the young block's words are true for a launch in the index's years and after them, and the \"?\" gives the whole rule", () => {
    for (const year of [2022, 2026]) {
      const text = copy.customEntries.blocked.young(year);
      expect(text).toContain(String(year));
      expect(text).not.toContain("באחת מארבע השנים");
      expect(text).toContain("ארבע שנים מלאות");
    }
    expect(copy.customEntries.launchedWhere.text).toContain("בשנה הראשונה מארבע השנים של המדד או אחריה");
    expect(copy.customEntries.errors["launched-none"]).toContain("עד השנה הנוכחית");
  });
  it("the paste fills it from the page's launch date", () => {
    const { draft } = draftWithPaste({ ...whole, launched: "" }, readPastedPage(xtrackersEurope), years, true);
    expect(draft.launched).toBe("2007");
  });
  it("a saved fund keeps it, and one read in launched within its index's years reads back as a fund to check", () => {
    const fund = saved(whole);
    expect(fund.measure.kind === "years" ? fund.measure.launched : null).toBe(2010);
    const json = JSON.parse(JSON.stringify(fund)) as Record<string, unknown> & { measure: Record<string, unknown> };
    const [back] = validCustomFunds([{ ...json, measure: { ...json.measure, launched: 2023 } }]);
    expect(back && "incomplete" in back).toBe(true);
  });
});

describe("an added index's years are in euros or dollars, so no fund on it says the index is in shekels", () => {
  it("a draft that says so saves a fund that moves with the currency it is bought in, as any other", () => {
    // a document saved when the answer was offered may still hold it; the draft has no place for it
    const said = { ...whole, shekelIndex: true };
    const r = parseFund(said, onAdded);
    if (r.kind !== "complete") throw new Error(JSON.stringify(r));
    expect("shekelIndex" in r.fund).toBe(false);
  });
  it("a saved fund that said so reads back without it", () => {
    const json = { ...JSON.parse(JSON.stringify(saved(whole))), shekelIndex: true };
    const [back] = validCustomFunds([json]);
    expect(back && "shekelIndex" in back).toBe(false);
  });
});

describe("the sheets say what was entered and what the figure is", () => {
  const bundle = buildIndicesBundle();
  const fund = saved(whole);
  const b = withCustomEntries(bundle, [fund], [index]);
  const rec = b.funds.find((f) => f.id === fund.id);
  it("the gap from the years is the fund's return less the index's, after every cost, the management fee among them", () => {
    const gap = rec?.entered_tracking?.gap;
    // the fund trailed the index by 0.3 a year: G = −0.3, below zero
    expect(gap?.value).toBeCloseTo(-0.3, 9);
    expect(copy.customEntries.fields.gapFromIndexYears).toContain("תשואת הקרן פחות תשואת המדד");
    expect(copy.customEntries.fields.gapFromIndexYears).toContain("דמי הניהול");
  });
  it("A-07's sheet names the years entered, never a tracking difference entered", () => {
    const figure = rec ? reportGapFigure(b, rec) : null;
    const inputs = Object.keys(figure?.value.computed_from?.inputs ?? {});
    expect(inputs).toContain(copy.pair.fundInputs.yearsGap);
    expect(inputs).not.toContain(copy.pair.fundInputs.enteredGap);
    expect(figure?.value.about).not.toContain("הפרש העקיבה שהזנתם");
  });
  it("the years' \"?\" asks for the return with the distributions, from any source, and says the cost is the lag less the fee", () => {
    const text = copy.customEntries.where.years.text;
    expect(text).toContain("כולל החלוקות");
    expect(text).toContain("פחות דמי הניהול");
  });
});

describe("the checklist's years item says only what the years lack", () => {
  const added = refOfCustom(index);
  it("the four years, their currency and the launch year given: done, before where it is bought is chosen", () => {
    const needs = panelStateOf({ ...whole, buyAt: null }, added, t, buildIndicesBundle()).needs;
    expect(needs.find((x) => x.id === "years")?.state).toBe("done");
  });
  it("a year missing: still to fill", () => {
    const needs = panelStateOf({ ...whole, buyAt: null, years: whole.years.slice(1) }, added, t, buildIndicesBundle()).needs;
    expect(needs.find((x) => x.id === "years")?.state).not.toBe("done");
  });
});
