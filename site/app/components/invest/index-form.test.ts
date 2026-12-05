// The form of an index the person adds (D44, method F-107): where its companies are, what it says a fund on the index can be counted for,
// and what a save does, new and edited. The expected ends are F-107 (b)'s table times the yield typed, its rates read from the rule files;
// none is copied from what the code printed.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { COMPANY_COUNTRIES } from "@finance-tool/engine";
import { buildIndicesBundle } from "../../lib/providers.server";
import { INDEX_REGIONS, ONE_COUNTRIES, type IndexFacts } from "../../lib/index-region";
import { entered, ruleFigure, type SiteValue } from "../../lib/value";
import { fmt } from "../../lib/format";
import type { CustomIndex } from "../../lib/invest";
import { help, invest as copy, kit } from "../../copy";
import { METHOD_RATES, withMethodRates } from "../../lib/method-rates-fixtures";
import { IndexPanel, indexPlace, indexSaveOf, reachOf, type IndexDraft } from "./index-form";

const bundle = buildIndicesBundle();
const t = bundle.today;
/** A rule's figure as a fraction, from the rule files. */
const rateOf = (rule: string, figure: string): number => {
  const r = bundle.rules.find((x) => x.id === rule);
  if (!r) throw new Error(rule);
  const v = ruleFigure(r, figure, t)?.value;
  if (typeof v !== "number") throw new Error(`${rule} ${figure}`);
  return v / 100;
};
/** The bundle with F-107 (b)'s rates as the method prints them (`withMethodRates`): what a case that rests on one cell's rate runs on. */
const fixed = { ...bundle, rules: withMethodRates(bundle.rules) };
/** A rate of the method's table, as a fraction. */
const methodRate = (rule: string, figure: string): number => {
  const v = METHOD_RATES[rule]?.[figure];
  if (v === undefined) throw new Error(`${rule} ${figure}`);
  return v / 100;
};
/** The rules a figure's inputs cite. */
const inputRules = (v: SiteValue | undefined): string[] => Object.values((v?.computed_from?.inputs ?? {}) as Record<string, SiteValue>).flatMap((x) => x.rule_ids ?? []);
/** What a line says behind its "?", as text. */
const helpOf = (x: { help?: { text: string } } | undefined): string => x?.help?.text ?? "";
/** A fraction of the fund a year as its figure shows it: to the thousandth of a percent where it has one (F-107's worked 0.30630% reads 0.306%). */
const pct = (x: number) => fmt.pctNonZero(Math.round(x * 100 * 1000) / 1000);
const y31 = entered(3.1, "pct_per_year", t);
/** MSCI Europe: its companies in Europe, its yield typed. */
const europe: IndexFacts = { region: "europe", dividendYield: y31 };

describe("where the companies are", () => {
  it("offers one country only among those whose rates the rule base has read, the United States aside, which is a region of its own", () => {
    expect(new Set(ONE_COUNTRIES)).toEqual(new Set(COMPANY_COUNTRIES.filter((x) => x !== "us")));
    for (const x of ["se", "il", "us", "ie"]) expect((ONE_COUNTRIES as readonly string[]).includes(x), x).toBe(false);
    // the chip row: the regions, one country, Israel, and "other" last
    expect(INDEX_REGIONS).toEqual(["us", "europe", "world", "country", "israel", "other"]);
  });

  it("says where an index's companies are in short, the one country by its name", () => {
    expect(indexPlace(europe)).toBe(copy.customEntries.indexLine.places.europe);
    expect(indexPlace({ region: "country", country: "jp" })).toBe(copy.customEntries.indexLine.inCountry(copy.indexForm.countries.jp));
    expect(indexPlace({})).toBeNull();
  });
});

describe("what a fund on the index can be counted for, as the form is typed (F-107)", () => {
  it("MSCI Europe at 3.1%: each fund country's two ends with its claim accepted, one short line each, wide because the share of each country is not known, which its \"?\" says; a Luxembourg fund 0% to 1.085% a year", () => {
    const { items, standing } = reachOf(bundle, europe);
    // a Luxembourg fund: the UK withholds nothing, and Switzerland's own 35% stands for it by Luxembourg's list (F-107 (b), TXF-55)
    const lu = items.find((x) => x.id === "held-luxembourg");
    // the range is the index's, said once here: a line of what is counted, never an orange state or a paragraph under it
    expect(lu?.state).toBe("done");
    expect(lu?.note).toBeUndefined();
    // named by where the fund is registered
    expect(lu?.text).toMatch(new RegExp(`^קרן רשומה בלוקסמבורג שמחזיקה את המניות: 0% עד ${pct(rateOf("TXF-53", "ch") * 0.031).replace(".", "\\.")} בשנה, לפי הקצה הגבוה$`));
    // the why behind its "?": the countries it runs between, the UK's nothing and Switzerland's own 35%, settled for it (TXF-55); every
    // country at the rate its row counts, and, since 35% is above every domestic rate it claims below (France's, Germany's), a refused
    // claim leaves it no more than the high end; the "?" opens Luxembourg's row's rule
    const uk = { country: copy.indexForm.countries.uk, rate: null };
    const atRate = (country: "ch" | "ca", rule: string, figure: string) => ({ country: copy.indexForm.countries[country], rate: fmt.pctPrinted(rateOf(rule, figure) * 100) });
    expect(helpOf(lu)).toBe(copy.indexForm.reach.rangeWhy(uk, atRate("ch", "TXF-53", "ch"), "within-high"));
    expect(rateOf("TXF-53", "ch")).toBeGreaterThan(Math.max(rateOf("TXF-55", "fr_accepted"), rateOf("TXF-53", "fr"), rateOf("TXF-53", "de")));
    expect(helpOf(lu)).toContain("כמה מהמדד בכל מדינה");
    expect(lu?.help?.rules).toContain("TXF-55");
    expect(lu?.help?.rules).not.toContain("TXF-54");
    // its high end is the run's figure, with the run's "~" of two ends and the question the region and the claims hold open (F-107, G-44)
    expect(lu?.figure?.value.value).toBe(Math.round(rateOf("TXF-53", "ch") * 3.1 * 1000) / 1000);
    expect(lu?.figure?.value.doubt).toBeTruthy();
    expect(lu?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    // Irish and Israeli funds: the dearest European country with their claim accepted is Switzerland's 15%, the same ends for both, but
    // each on its own line, since their claims are held open by different questions (TXF-OQ29; TXF-OQ30 for an Israeli fund); a refused
    // claim (France's 25%, Switzerland's 35%, Germany's 26.375%) leaves them more than the high end
    const ie = items.find((x) => x.id === "held-ireland");
    const il = items.find((x) => x.id === "held-israel");
    expect(items.some((x) => x.id === "held-ireland-israel")).toBe(false);
    for (const [x, rule, flags] of [[ie, "TXF-54", ["TXF-OQ29"]], [il, "TXF-57", ["TXF-OQ29", "TXF-OQ30"]]] as const) {
      expect(x?.state, rule).toBe("done");
      expect(x?.text, rule).toContain(`0% עד ${pct(rateOf(rule, "ch_accepted") * 0.031)} בשנה, לפי הקצה הגבוה`);
      expect(helpOf(x), rule).toBe(copy.indexForm.reach.rangeWhy(uk, atRate("ch", rule, "ch_accepted"), "above-high"));
      expect(x?.help?.rules, rule).toContain(rule);
      expect([...(x?.figure?.value.flags ?? [])].sort(), rule).toEqual(flags);
    }
    expect(rateOf("TXF-57", "ch_accepted")).toBe(rateOf("TXF-54", "ch_accepted"));
    // an Israeli fund's line cites what decides its tax, as its run does (TXS-41)
    expect(il?.help?.rules).toContain("TXS-41");
    // a US fund: the same ends, Switzerland's rate for it read with nothing open (TXF-56), on a line of its own that names it as one that
    // pays out, since only such a fund is counted (TXF-50); France's own 25% and Germany's 26.375%, refused, are above its 15%
    const us = items.find((x) => x.id === "held-us");
    expect(us?.text).toBe(`${copy.indexForm.reach.heldUs}: 0% עד ${pct(rateOf("TXF-56", "ch") * 0.031)} בשנה, לפי הקצה הגבוה`);
    expect(us?.text).toContain("שמחלקת");
    expect(helpOf(us)).toBe(copy.indexForm.reach.rangeWhy(uk, { country: copy.indexForm.countries.ch, rate: fmt.pctPrinted(rateOf("TXF-56", "ch") * 100) }, "above-high"));
    expect(us?.help?.rules).toContain("TXF-56");
    expect(us?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    expect(rateOf("TXF-56", "ch")).toBe(rateOf("TXF-54", "ch_accepted"));
    expect(standing).toBe("range");
  });

  it("says only what follows from the index: a US fund that keeps its income, a fund's own answer, is said on its own checklist, never here (TXF-50)", () => {
    const places: IndexFacts[] = [europe, { region: "us", dividendYield: y31 }, { region: "world", dividendYield: y31 }, { region: "country", country: "jp", dividendYield: y31 }, { region: "europe" }, {}, { region: "israel", dividendYield: y31 }, { region: "other", dividendYield: y31 }];
    for (const facts of places) {
      const { items } = reachOf(bundle, facts);
      expect(items.some((x) => x.id === "us-keeps"), JSON.stringify(facts)).toBe(false);
      // no line of its own, nor words, on the fund that keeps its income; a US fund's line names it by the one it counts, one that pays out
      for (const x of items) expect(`${x.text} ${x.note ?? ""} ${helpOf(x)}`, JSON.stringify(facts)).not.toMatch(/צוברת|שומרת/);
      for (const x of items.filter((y) => y.id.startsWith("held-") && y.id.includes("us"))) expect(x.text, JSON.stringify(facts)).toMatch(new RegExp(`^${copy.indexForm.reach.heldUs}: `));
      // every line is short: what it says longer stands behind its "?"
      for (const x of items) expect(x.text.length, x.id).toBeLessThan(90);
    }
  });

  it("the Russell 2000 (the US) and MSCI World: each fund country as the run reads it, one figure on one country and two ends on a region", () => {
    const us = reachOf(bundle, { region: "us", dividendYield: y31 });
    // an Irish fund: the treaty's rate, its claim accepted (TXF-16), one figure as for a collected fund
    const ie = us.items.find((x) => x.id.startsWith("held-") && x.id.includes("ireland"));
    expect(ie?.state).toBe("done");
    expect(ie?.text).toContain(pct(rateOf("TXF-16", "irish_fund_us_dividend_treaty_rate") * 0.031));
    // one figure: no range to explain, so no "?"; the run's own figure, with the treaty claim the rule base holds open as its flag
    expect(ie?.text).not.toContain(" עד ");
    expect(ie?.help).toBeUndefined();
    expect(ie?.figure?.value.flags).toEqual(["TXF-OQ7"]);
    // an Israeli fund: its claim held open by TXS-OQ24
    expect(us.items.find((x) => x.id === "held-israel")?.figure?.value.flags).toEqual(["TXS-OQ24"]);
    // a Luxembourg fund: the US's own rate, settled by Luxembourg's list (TXF-55), one figure with nothing open
    const lu = us.items.find((x) => x.id.startsWith("held-") && x.id.includes("luxembourg"));
    expect(lu?.state).toBe("done");
    expect(lu?.figure?.value.flags ?? []).toEqual([]);
    expect(us.standing).toBe("counted");
    const world = reachOf(bundle, { region: "world", dividendYield: y31 });
    // two ends, said in its one line, with why behind its "?"
    const ieWorld = world.items.find((x) => x.id.startsWith("held-") && x.id.includes("ireland"));
    expect(ieWorld?.text).toMatch(/ עד .* בשנה, לפי הקצה הגבוה$/);
    expect(ieWorld?.help).toBeDefined();
    expect(world.standing).toBe("range");
  });

  it("one country read, the Nikkei 225's Japan at 2%: every fund one figure, its claim accepted; Luxembourg and Irish funds Japan's own rate, a US fund the treaty's, each with the open question F-107 puts on it", () => {
    const { items, standing } = reachOf(bundle, { region: "country", country: "jp", dividendYield: entered(2, "pct_per_year", t) });
    const own = rateOf("TXF-53", "jp") * 0.02;
    // F-107's worked figure, 15.315% × 2% = 0.30630% a year, shows its third decimal
    expect(pct(own)).toBe(fmt.pct(0.306));
    // a Luxembourg fund: Japan's own rate settled by Luxembourg's list (TXF-55), nothing open; an Irish one the same rate, with its starred
    // cell's question (TXF-OQ29), so each on a line of its own
    const lu = items.find((x) => x.id === "held-luxembourg");
    expect(lu?.state).toBe("done");
    expect(lu?.text).toContain(pct(own));
    expect(lu?.figure?.value.flags ?? []).toEqual([]);
    const ie = items.find((x) => x.id === "held-ireland");
    expect(ie?.text).toContain(pct(own));
    expect(ie?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    expect(items.find((x) => x.id === "held-israel")?.figure?.value.flags).toEqual(["TXF-OQ30"]);
    const us = items.find((x) => x.id === "held-us");
    expect(us?.state).toBe("done");
    expect(us?.text).toContain(pct(rateOf("TXF-56", "jp_treaty") * 0.02));
    expect(us?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    expect(standing).toBe("counted");
  });

  it("the whole world at 3.1%: an Irish fund's dearest country is Canada at its own rate, no treaty rate read for the fund; its \"?\" says every country is at the rate its row counts, and that a refused claim leaves it more than the high end (the US's 30%, Switzerland's 35%, Germany's 26.375%, TXF-54)", () => {
    const ie = reachOf(bundle, { region: "world", dividendYield: y31 }).items.find((x) => x.id.startsWith("held-") && x.id.includes("ireland"));
    expect(helpOf(ie)).toBe(copy.indexForm.reach.rangeWhy({ country: copy.indexForm.countries.uk, rate: null }, { country: copy.indexForm.countries.ca, rate: fmt.pctPrinted(rateOf("TXF-53", "ca") * 100) }, "above-high"));
    expect(rateOf("TXF-53", "us")).toBeGreaterThan(rateOf("TXF-53", "ca"));
    expect(ie?.help?.rules).toEqual(expect.arrayContaining(["TXF-54", "TXF-16", "TXF-53"]));
    // its figure carries the US claim's question and the region's (F-107, "One reading, or two ends")
    expect(ie?.figure?.value.flags).toEqual(expect.arrayContaining(["TXF-OQ7", "TXF-OQ29"]));
  });

  it("one country whose rate for some funds is 0 on a claim held open, France's companies: each such line shows its 0 as the run's figure, with its source and its question, and funds stand together only where their questions are the same (F-107, A-11 (3))", () => {
    // on the method's table, France's cell for an Irish, a Luxembourg and an Israeli fund is 0 on a claim held open (F-107 (b))
    const { items } = reachOf(fixed, { region: "country", country: "fr", dividendYield: y31 });
    // an Irish and a Luxembourg fund: France's exemption read for them, held open by TXF-OQ29 (TXF-54, TXF-55)
    const luIe = items.find((x) => x.id === "held-luxembourg-ireland");
    expect(methodRate("TXF-54", "fr_accepted")).toBe(0);
    expect(luIe?.figure?.value.value).toBe(0);
    expect(luIe?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    expect(luIe?.figure?.value.rulesUsed?.map((r) => r.id)).toEqual(expect.arrayContaining(["TXF-54", "TXF-55"]));
    // its inputs are every row's rates, each with its own rule, and one rate on one part is no longer worked as one formula
    expect(inputRules(luIe?.figure?.value)).toEqual(expect.arrayContaining(["TXF-54", "TXF-55"]));
    expect(luIe?.figure?.value.computed_from?.working).toBeUndefined();
    // an Israeli fund: the same 0, its claim held open by TXF-OQ30, on its own line
    const il = items.find((x) => x.id === "held-israel");
    expect(il?.figure?.value.value).toBe(0);
    expect(il?.figure?.value.flags).toEqual(["TXF-OQ30"]);
    expect(il?.figure?.value.rulesUsed?.map((r) => r.id)).toEqual(expect.arrayContaining(["TXF-57", "TXS-41"]));
  });

  it("one country whose rate for two funds is the same on claims held open by the same question, Germany's companies: their one line cites both rows' rules (TXF-54, TXF-55)", () => {
    const { items } = reachOf(fixed, { region: "country", country: "de", dividendYield: y31 });
    expect(methodRate("TXF-54", "de_accepted")).toBe(methodRate("TXF-55", "de_accepted"));
    const luIe = items.find((x) => x.id === "held-luxembourg-ireland");
    expect(luIe?.figure?.value.flags).toEqual(["TXF-OQ29"]);
    expect(luIe?.figure?.value.rulesUsed?.map((r) => r.id)).toEqual(expect.arrayContaining(["TXF-54", "TXF-55"]));
    // a rate both rows read under one name is one input citing both rules
    expect(inputRules(luIe?.figure?.value)).toEqual(expect.arrayContaining(["TXF-54", "TXF-55"]));
  });

  it("a US fund that pays out, on US companies: 0 inside it, since the US tax falls on its distribution to the holder and is credited, which its \"?\" says and opens (TXF-56, TXF-41, F-20)", () => {
    const us = reachOf(fixed, { region: "us", dividendYield: y31 }).items.find((x) => x.id === "held-us");
    expect(methodRate("TXF-56", "us")).toBe(0);
    expect(us?.text).toBe(`${copy.indexForm.reach.heldUs}: 0% בשנה`);
    expect(us?.figure).toBeUndefined();
    expect(helpOf(us)).toBe(copy.indexForm.reach.atDistributionWhy([copy.indexForm.countries.us]));
    expect(us?.help?.rules).toEqual(expect.arrayContaining(["TXF-56", "TXF-41", "TXF-13"]));
  });

  it("a yield typed as 0 has nothing to tax: every place with a rule draws each fund kind's 0 with no figure, no open question and no mark (F-107, `no-dividends`)", () => {
    const y0 = entered(0, "pct_per_year", t);
    const places: IndexFacts[] = [{ region: "us" }, { region: "europe" }, { region: "world" }, ...ONE_COUNTRIES.map((country) => ({ region: "country" as const, country }))];
    for (const place of places) {
      const facts = { ...place, dividendYield: y0 };
      const what = JSON.stringify(place);
      for (const data of [bundle, fixed]) {
        const { items, standing } = reachOf(data, facts);
        const held = items.filter((x) => x.id.startsWith("held-"));
        if (items.some((x) => x.id === "untaxed")) continue;
        expect(held.length, what).toBeGreaterThan(0);
        for (const x of held) {
          expect(x.text, `${what} ${x.id}`).toMatch(/: 0% בשנה$/);
          expect(x.figure, `${what} ${x.id}`).toBeUndefined();
          expect(x.help, `${what} ${x.id}`).toBeUndefined();
          expect(x.state, `${what} ${x.id}`).toBe("done");
        }
        expect(standing, what).toBe("counted");
      }
      const html = renderToString(createElement(IndexPanel, { headId: "h", index: { id: "custom-zero", name: "x", added: t, ...facts }, customs: [], data: fixed, fundsOn: 0, writable: true, onSave: () => undefined, onCancel: () => undefined }));
      expect(html, what).not.toMatch(/data-catch-mark/);
    }
  });

  it("a 0 with nothing open and no country whose tax falls on the distribution is drawn as a plain line: a settled cell read as 0, a US fund on Switzerland's companies", () => {
    const zero = { ...fixed, rules: withMethodRates(bundle.rules).map((r) => (r.id === "TXF-56" ? { ...r, figures: { ...r.figures, ch: { ...(r.figures?.ch as object), value: 0 } } } : r)) } as typeof fixed;
    const us = reachOf(zero, { region: "country", country: "ch", dividendYield: y31 }).items.find((x) => x.id === "held-us");
    expect(us?.text).toBe(`${copy.indexForm.reach.heldUs}: 0% בשנה`);
    expect(us?.figure).toBeUndefined();
    expect(us?.help).toBeUndefined();
  });

  it("with no yield or no place, says what to enter, and that until then nothing is counted", () => {
    const noYield = reachOf(bundle, { region: "europe" });
    expect(noYield.items.filter((x) => x.state === "fill").map((x) => x.id)).toEqual(["need-yield"]);
    expect(noYield.items.some((x) => x.id.startsWith("held-"))).toBe(false);
    expect(noYield.standing).toBe("missing");
    expect(reachOf(bundle, {}).items.filter((x) => x.state === "fill").map((x) => x.id)).toEqual(["need-place", "need-yield"]);
    expect(reachOf(bundle, { dividendYield: y31 }).items.filter((x) => x.state === "fill").map((x) => x.id)).toEqual(["need-place"]);
  });

  it("one country whose own rate is 0: no fund on it bears the tax, said as done, with no yield asked and nothing to fill (TXF-53)", () => {
    const free = ONE_COUNTRIES.filter((x) => rateOf("TXF-53", x) === 0);
    expect(free.length).toBeGreaterThan(0);
    for (const country of free) {
      for (const facts of [{ region: "country", country }, { region: "country", country, dividendYield: y31 }] as const) {
        const { items, standing } = reachOf(bundle, facts);
        expect(items.map((x) => [x.id, x.state]), country).toEqual([["untaxed", "done"]]);
        // no tax in any fund on it but a US fund that keeps its income, which is not counted (F-107): the line names the one counted
        expect(items[0]?.text, country).toBe(copy.indexForm.reach.untaxed);
        expect(helpOf(items[0]), country).toBe(copy.indexForm.reach.untaxedWhy([copy.indexForm.countries[country]]));
        // its "?" opens what the countries withhold and what a US fund that does not pay out bears in the US (TXF-53, TXF-50)
        expect(items[0]?.help?.rules, country).toEqual(["TXF-53", "TXF-50"]);
        expect(standing, country).toBe("counted");
      }
    }
  });

  it("Israel and another place count nothing and say why; they ask for no yield", () => {
    for (const region of ["israel", "other"] as const) {
      const r = reachOf(bundle, { region, dividendYield: y31 });
      expect(r.items.map((x) => [x.id, x.state]), region).toEqual([["none", "left-out"]]);
      // not counted, in a short line: why stands behind its "?"
      expect(r.items[0]?.note, region).toBeUndefined();
      expect(helpOf(r.items[0]), region).toBe(copy.indexForm.reach.noneWhy[region]);
      expect(r.standing, region).toBe("notCounted");
    }
  });
});

describe("the form as drawn", () => {
  const draw = (index: CustomIndex | null) =>
    renderToString(createElement(IndexPanel, { headId: "h", index, customs: [], data: bundle, fundsOn: 0, writable: true, onSave: () => undefined, onCancel: () => undefined }));

  it("asks where the companies are in one row of chips, and the one country's choice only once it is chosen", () => {
    const fresh = draw(null);
    expect(fresh).toContain(copy.indexForm.steps.place);
    for (const r of INDEX_REGIONS) expect(fresh, r).toContain(copy.indexForm.regionNames[r]);
    expect(fresh).not.toContain(copy.indexForm.oneCountry);
    const japan = draw({ id: "custom-nikkei", name: "Nikkei 225", added: t, region: "country", country: "jp" });
    expect(japan).toContain(copy.indexForm.oneCountry);
    for (const x of ONE_COUNTRIES) expect(japan, x).toContain(copy.indexForm.countries[x]);
  });

  it("draws each fund kind on a region as one line with its \"?\", with no state word of a range and no fund kind's own answer under it", () => {
    const html = draw({ id: "custom-msci-europe", name: "MSCI Europe", added: t, ...europe });
    expect(html).toContain(copy.indexForm.reach.title);
    expect(html).not.toContain(kit.needStates.range);
    expect(html).not.toMatch(/צוברת/);
    // the "?" of each line names its fund kind; the Luxembourg line's words run up to it
    const lu = copy.indexForm.reach.held([copy.indexForm.reach.places.luxembourg]);
    expect(html).toContain(`aria-label="${help.markLabel.replace("{about}", lu)}"`);
    expect(html).toContain(`${lu}: 0% עד`);
    // each line's high end is the run's figure with its "~", named by the line's fund kind
    expect(html).toContain(`aria-label="${help.catchLabel.replace("{about}", lu)}"`);
  });

  it("draws a line of one figure with that figure's mark of what is open, and none where nothing is (F-107)", () => {
    const html = draw({ id: "custom-russell", name: "Russell 2000", added: t, region: "us", dividendYield: y31 });
    const ie = copy.indexForm.reach.held([copy.indexForm.reach.places.ireland]);
    const lu = copy.indexForm.reach.held([copy.indexForm.reach.places.luxembourg]);
    const after = (name: string) => html.slice(html.indexOf(`${name}: `), html.indexOf(`${name}: `) + 2000).split("</li>")[0] ?? "";
    expect(html).toContain(`${ie}: `);
    expect(after(ie)).toMatch(/data-catch-mark="uncertain"/);
    expect(after(lu)).not.toMatch(/data-catch-mark/);
  });

  it("focuses the name of a new index as it opens, and isolates an edited index's name in its title", () => {
    expect(draw(null)).toMatch(/<input[^>]*data-autofocus/);
    const edit = draw({ id: "custom-msci-europe", name: "MSCI Europe", added: t, region: "europe" });
    expect(edit).not.toContain("data-autofocus");
    expect(edit).toMatch(/<h2[^>]*>[^<]*(<!-- -->)?[^<]*<bdi[^>]*>MSCI Europe<\/bdi><\/h2>/);
  });

  it("asks the yield, with where to find it, except where its place has no rule it feeds or bears nothing", () => {
    // what only the yield's step draws: its note and its field's label (the side list names the yield too, as what is missing)
    const asks = (html: string) => html.includes(copy.indexForm.stepNotes.yield) && html.includes(`>${copy.indexForm.yield}<`);
    const fresh = draw(null);
    expect(asks(fresh)).toBe(true);
    expect(copy.indexForm.yieldWhere.text).toContain("Dividend Yield");
    expect(copy.indexForm.yieldWhere.text).toContain("FTSE Russell");
    // no figure of any index in the words
    expect(copy.indexForm.yieldWhere.text).not.toMatch(/\d+(\.\d+)?%/);
    expect(asks(draw({ id: "custom-ta", name: "ת״א", added: t, region: "israel" }))).toBe(false);
    expect(asks(draw({ id: "custom-other", name: "x", added: t, region: "other" }))).toBe(false);
    expect(asks(draw({ id: "custom-jp", name: "Nikkei 225", added: t, region: "country", country: "jp" }))).toBe(true);
    for (const country of ONE_COUNTRIES.filter((x) => rateOf("TXF-53", x) === 0)) expect(asks(draw({ id: `custom-${country}`, name: "x", added: t, region: "country", country })), country).toBe(false);
  });
});

describe("saving the form", () => {
  const draft = (over: Partial<IndexDraft> = {}): IndexDraft => ({ name: "MSCI Europe", region: "europe", country: null, yieldPct: 3.1, publisher: null, ...over });
  const saved: CustomIndex = { id: "custom-msci-europe", name: "MSCI Europe", added: "2026-01-02", ...europe };

  it("a new index: its id from its name, today's date, its place and the yield as entered", () => {
    const r = indexSaveOf(draft(), null, [], bundle, t);
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index).toMatchObject({ id: "custom-msci-europe", name: "MSCI Europe", added: t, region: "europe" });
    expect("country" in r.index).toBe(false);
    expect(r.index.dividendYield).toMatchObject({ value: 3.1, unit: "pct_per_year", state: "entered" });
    const japan = indexSaveOf(draft({ name: "Nikkei 225", region: "country", country: "jp" }), null, [], bundle, t);
    if (japan.kind !== "save") throw new Error(japan.kind);
    expect(japan.index).toMatchObject({ region: "country", country: "jp" });
  });

  it("a name the site knows goes to its page instead; a name another added index has, or none, or one country with none chosen, is said and not saved", () => {
    expect(indexSaveOf(draft({ name: "S&P 500" }), null, [], bundle, t)).toEqual({ kind: "known", id: "index-sp500" });
    expect(indexSaveOf(draft(), null, [saved], bundle, t)).toEqual({ kind: "wrong", errors: ["name-taken"] });
    expect(indexSaveOf(draft({ name: "  " }), null, [], bundle, t)).toEqual({ kind: "wrong", errors: ["name-empty"] });
    expect(indexSaveOf(draft({ region: "country" }), null, [], bundle, t)).toEqual({ kind: "wrong", errors: ["no-country"] });
  });

  it("an edit keeps the index's id, the day it was added and the date of a yield it does not change", () => {
    const r = indexSaveOf(draft({ name: "MSCI Europe (EUR)" }), saved, [saved], bundle, "2026-12-01");
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index).toMatchObject({ id: saved.id, name: "MSCI Europe (EUR)", added: "2026-01-02" });
    expect(r.index.dividendYield).toBe(saved.dividendYield);
    // a changed yield is dated the day of the edit
    const changed = indexSaveOf(draft({ yieldPct: 3.2 }), saved, [saved], bundle, "2026-12-01");
    if (changed.kind !== "save") throw new Error(changed.kind);
    expect(changed.index.dividendYield).toMatchObject({ value: 3.2, checked: "2026-12-01" });
    // its own name is not taken by itself
    expect(indexSaveOf(draft(), saved, [saved], bundle, t).kind).toBe("save");
  });

  it("saves who publishes the index where the yield is asked, and none where it is not (F-133 (e))", () => {
    for (const publisher of ["msci", "sp-dji", "other"] as const) {
      const r = indexSaveOf(draft({ publisher }), null, [], bundle, t);
      if (r.kind !== "save") throw new Error(r.kind);
      expect(r.index.publisher, publisher).toBe(publisher);
    }
    const unsaid = indexSaveOf(draft(), null, [], bundle, t);
    if (unsaid.kind !== "save") throw new Error(unsaid.kind);
    expect("publisher" in unsaid.index).toBe(false);
    // a place with no rule the yield feeds asks neither
    const other = indexSaveOf(draft({ region: "other", publisher: "msci" }), null, [], bundle, t);
    if (other.kind !== "save") throw new Error(other.kind);
    expect("publisher" in other.index).toBe(false);
  });

  it("says where a US fund that keeps its income is counted by whether the publisher is said: with any gap, and with it not said, at the dearest publisher's reading against the net version (F-133 (e)), which on an index that reads the gross return gives way to the deduction it gives (F-133 (f))", () => {
    const status = copy.indexForm.status.range.full;
    // the index the panel shows below is in Europe with its yield typed, so it reads the gross return
    const said = status({ said: true, readsGross: true });
    const unsaid = status({ said: false, readsGross: true });
    const unsaidNoGross = status({ said: false, readsGross: false });
    // said, the publisher's own deduction stands, gross return or not; not said, the gross return takes the dearest publisher's place only
    // on an index that reads it
    expect(status({ said: true, readsGross: false })).toBe(said);
    expect(unsaid.startsWith(unsaidNoGross.slice(0, -1))).toBe(true);
    expect(unsaid).toContain("תשואת הברוטו של המדד");
    expect(unsaidNoGross).not.toContain("תשואת הברוטו");
    // a gap against either version, or not sure of it, counts it either way: never "only against the gross version"
    for (const words of [said, unsaid]) expect(words).not.toContain("גרסת הברוטו");
    expect(unsaid.startsWith(said.slice(0, -1))).toBe(true);
    expect(unsaid.length).toBeGreaterThan(said.length);
    const panel = (publisher?: "msci" | "sp-dji" | "other") =>
      renderToString(createElement(IndexPanel, { headId: "h", index: { id: "custom-eu", name: "x", added: t, ...europe, ...(publisher ? { publisher } : {}) }, customs: [], data: bundle, fundsOn: 0, writable: true, onSave: () => undefined, onCancel: () => undefined }));
    for (const publisher of ["msci", "sp-dji"] as const) expect(panel(publisher), publisher).toContain(said);
    for (const publisher of ["other", undefined] as const) expect(panel(publisher), String(publisher)).toContain(unsaid);
  });

  it("an edit that clears the yield or the place leaves them out; a place with no rule keeps no yield", () => {
    const r = indexSaveOf(draft({ region: null, yieldPct: null }), saved, [saved], bundle, t);
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index.dividendYield).toBeUndefined();
    expect(r.index.region).toBeUndefined();
    const other = indexSaveOf(draft({ region: "other" }), saved, [saved], bundle, t);
    if (other.kind !== "save") throw new Error(other.kind);
    expect(other.index.region).toBe("other");
    expect(other.index.dividendYield).toBeUndefined();
    // nor one whose every rate is 0: the yield feeds nothing there
    for (const country of ONE_COUNTRIES.filter((x) => rateOf("TXF-53", x) === 0)) {
      const free = indexSaveOf(draft({ region: "country", country }), saved, [saved], bundle, t);
      if (free.kind !== "save") throw new Error(free.kind);
      expect(free.index.dividendYield, country).toBeUndefined();
    }
  });
});
