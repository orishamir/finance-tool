// The note on other countries (D114) as the guides ship it: every record under data/abroad/ has the guide's words for each country it
// found a product in, every fact the words name is in the record, amounts keep their currency, and the sheet reads the page's own words.
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { ProvenanceProvider } from "../components/provenance";
import { abroadPlaces } from "../components/guide/abroad";
import { AbroadNote } from "../components/kit";
import { abroadWords } from "../content/guide";
import { ValueSheet } from "../components/provenance-sheets";
import { abroadView } from "./abroad";
import { loadAbroad, loadRules } from "./data.server";
import { ruleFigure } from "./value";
import type { ContentProps } from "../content/guide/types";
import { defined } from "@finance-tool/schema";

const ids = ["kupat-gemel-lehashkaa", "keren-hishtalmut"];
const rules = loadRules();
const cp: ContentProps = { figure: (id, name) => (rules[id] ? ruleFigure(rules[id], name, "2026-11-13") : null) };
const html = (el: React.ReactElement) => renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data: { rules: {}, terms: {}, dimensions: {}, today: "2026-11-13" }, children: el })));

describe("the note on other countries", () => {
  for (const id of ids) {
    const record = defined(loadAbroad(id), "loadAbroad(id) is there");
    const view = abroadView(record);
    const words = defined(abroadWords(id), "abroadWords(id) is there");

    it(`${id}: the guide has words for every country the record found, and they name only facts the record holds`, () => {
      const places = abroadPlaces(view, words, cp);
      expect(places).not.toBeNull();
      expect(defined(places, "places is there").map((p) => p.id)).toEqual(["gb", "us", "fr", "it"]);
      expect(() => html(createElement(AbroadNote, { places: defined(places, "places is there"), start: view.opensOn, heads: words.heads }))).not.toThrow();
    });

    it(`${id}: an amount keeps its own currency and the page's words, without the record's working notes`, () => {
      for (const c of view.countries) {
        if (!c.found) continue;
        for (const v of Object.values(c.facts)) {
          expect(v.quote?.length).toBeGreaterThan(7);
          expect(v.notes).toBeUndefined();
          expect(v.foreign).toBe(true);
          expect("superseded" in v.source).toBe(false);
          expect("locator" in v.source).toBe(false);
          if (["gbp", "usd", "eur"].includes(v.unit)) expect(v.unitText).toBeTruthy();
        }
      }
    });
  }

  it("opens who may open a product on the page's own words, like a fact", () => {
    for (const id of ids) {
      for (const c of abroadView(defined(loadAbroad(id), "loadAbroad(id) is there")).countries) {
        if (!c.found) continue;
        const who = c.facts.who;
        expect(who, `${id} ${c.country}`).toBeDefined();
        expect(defined(who, "who is there").state).toBe("sourced");
        expect(defined(who, "who is there").foreign).toBe(true);
        expect(defined(who, "who is there").quote?.length).toBeGreaterThan(7);
      }
    }
    const kupat = abroadPlaces(abroadView(loadAbroad("kupat-gemel-lehashkaa")!), abroadWords("kupat-gemel-lehashkaa")!, cp)!;
    // the comparison with the page's own product carries its rules in the words that state them (D116)
    expect(kupat.filter((p) => html(createElement("p", null, p.body)).includes('class="ruled"')).map((p) => p.id)).toEqual(["gb", "us"]);
  });

  it("ends a foreign fact's sheet at its own page, with no link to the Israeli rules, as any figure's sheet with no rule, parameter or company behind it", () => {
    const view = abroadView(defined(loadAbroad("kupat-gemel-lehashkaa"), "loadAbroad(\"kupat-gemel-lehashkaa\") is there"));
    const gb = defined(view.countries[0], "view.countries[0] is there");
    if (!gb.found) throw new Error("Britain is found");
    const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-13", rulesOf: { name: "קופת גמל להשקעה", href: "/rules?product=x" } };
    const sheet = (value: typeof gb.facts.deposit_limit) => html(createElement(ValueSheet, { value: defined(value, "value is there"), exact: false, data, headId: "h", descId: "d" }));
    const foreign = sheet(gb.facts.deposit_limit);
    expect(foreign).toContain("gov.uk");
    expect(foreign).not.toContain(data.rulesOf.href);
    expect(foreign).not.toContain("/rules");
    expect(sheet({ ...defined(gb.facts.deposit_limit, "gb.facts.deposit_limit is there"), foreign: undefined })).not.toContain("/rules");
  });

  it("writes a figure the law prints with decimals as it prints them, and an amount in its own currency", () => {
    const keren = abroadPlaces(abroadView(loadAbroad("keren-hishtalmut")!), abroadWords("keren-hishtalmut")!, cp)!;
    const out = html(createElement(AbroadNote, { places: keren, start: "fr", heads: abroadWords("keren-hishtalmut")!.heads }));
    expect(out).toContain("3,844.80");
    expect(out).toContain("אירו");
    const kupat = abroadPlaces(abroadView(loadAbroad("kupat-gemel-lehashkaa")!), abroadWords("kupat-gemel-lehashkaa")!, cp)!;
    const out2 = html(createElement(AbroadNote, { places: kupat, start: "gb", heads: abroadWords("kupat-gemel-lehashkaa")!.heads }));
    for (const w of ["20,000", "ליש״ט", "7,500", "150,000", "40,000", "200,000", "59½"]) expect(out2, w).toContain(w);
    expect(out2).not.toMatch(/₪/);
  });
});
