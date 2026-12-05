// The form of an index the person adds (D44, method F-107): where its companies are, what it says a fund on the index can be counted for,
// and what a save does, new and edited. The expected ends are F-107 (b)'s table times the yield typed, its rates read from the rule files;
// none is copied from what the code printed.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { COMPANY_COUNTRIES } from "@finance-tool/engine";
import { buildIndicesBundle } from "../../lib/providers.server";
import { INDEX_REGIONS, ONE_COUNTRIES, type IndexFacts } from "../../lib/index-region";
import { entered, ruleFigure } from "../../lib/value";
import { fmt } from "../../lib/format";
import type { CustomIndex } from "../../lib/invest";
import { help, invest as copy, kit } from "../../copy";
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
    // the why behind its "?": the countries it runs between, each at its rate; Switzerland's own 35% is settled for it, not a lower rate on
    // its claim, so nothing says a claim is accepted (TXF-55); the "?" opens Luxembourg's row's rule
    expect(helpOf(lu)).toContain(copy.indexForm.countries.uk);
    expect(helpOf(lu)).toContain(`${copy.indexForm.countries.ch} ${fmt.pctPrinted(rateOf("TXF-53", "ch") * 100)}`);
    expect(helpOf(lu)).toContain("כמה מהמדד בכל מדינה");
    expect(helpOf(lu)).not.toContain("הבקשה של הקרן");
    expect(lu?.help?.rules).toContain("TXF-55");
    expect(lu?.help?.rules).not.toContain("TXF-54");
    // Irish and Israeli funds: the dearest European country with their claim accepted is Switzerland's 15%, the same ends for both, a lower
    // rate on their claim (TXF-54, TXF-57)
    const others = items.find((x) => x.id === "held-ireland-israel");
    expect(others?.state).toBe("done");
    expect(others?.text).toContain(`0% עד ${pct(rateOf("TXF-54", "ch_accepted") * 0.031)} בשנה, לפי הקצה הגבוה`);
    expect(helpOf(others)).toContain("הבקשה של הקרן לשיעור מופחת");
    expect(others?.help?.rules).toEqual(expect.arrayContaining(["TXF-54", "TXF-57"]));
    expect(rateOf("TXF-57", "ch_accepted")).toBe(rateOf("TXF-54", "ch_accepted"));
    // a US fund: the same ends, Switzerland's rate for it read with nothing open (TXF-56), on a line of its own that names it as one that
    // pays out, since only such a fund is counted (TXF-50)
    const us = items.find((x) => x.id === "held-us");
    expect(us?.text).toBe(`${copy.indexForm.reach.heldUs}: 0% עד ${pct(rateOf("TXF-56", "ch") * 0.031)} בשנה, לפי הקצה הגבוה`);
    expect(us?.text).toContain("שמחלקת");
    expect(helpOf(us)).not.toContain("הבקשה של הקרן");
    expect(us?.help?.rules).toContain("TXF-56");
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

  it("the whole world at 3.1%: an Irish fund's dearest country is Canada at its own rate, no treaty rate read for the fund, which its \"?\" says instead of a claim accepted (TXF-54)", () => {
    const ie = reachOf(bundle, { region: "world", dividendYield: y31 }).items.find((x) => x.id.startsWith("held-") && x.id.includes("ireland"));
    expect(helpOf(ie)).toContain(`${copy.indexForm.countries.ca} ${fmt.pctPrinted(rateOf("TXF-53", "ca") * 100)}`);
    expect(helpOf(ie)).toContain("האתר לא קרא אם אמנה מורידה אותו");
    expect(helpOf(ie)).not.toContain("הבקשה של הקרן");
    expect(ie?.help?.rules).toEqual(expect.arrayContaining(["TXF-54", "TXF-16", "TXF-53"]));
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
  const draft = (over: Partial<IndexDraft> = {}): IndexDraft => ({ name: "MSCI Europe", region: "europe", country: null, yieldPct: 3.1, ...over });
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
