// A company's securities account, as its page draws it on the server. Its fees are the house's latest price list as its terms, read-only,
// as the indices page shows them, with nothing of a plan: each fee the deal holds with its figures, "עד" before a spread the list prints as
// a ceiling, a bank's distribution fee with who pays it, and each open question beside the price it concerns. A house whose list fills no
// deal keeps the price list's table. What can be bought at a house: the state's word opens the rule the record names for it (D105), and
// the word for a doubt is the indices page's ("לא ברור"), not "unknown".
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it } from "vitest";
import { brokeragePart, buildInstitution, institutionIds } from "../../../lib/institutions.server";
import { houseTermsData } from "../../../lib/fees.server";
import { latestSnapshots } from "../../../lib/providers.server";
import { loadBrands } from "../../../lib/brands.server";
import { startsDeal } from "../../../lib/providers";
import { feeNameOf } from "../../../lib/fee-deal/part-words";
import { feeDeal, help, houseAverage, invest, provenance as provenanceWords, r4catalogue } from "../../../copy";
import { ProvenanceProvider } from "../../provenance";
import { FIXED_AVERAGES, shown } from "../../invest/render-fixtures";
import type { TermsHouse } from "../../../lib/fee-page-data";
import { BrokerageGroupCard, Bound, PhoneBound } from "./brokerage-card";
import { fullWords } from "../../kit/group-prices";
import { loadTermsCode } from "./terms-code";
import { accountOf, type InstitutionKind, type TariffCardData, type TariffLineRow } from "./types";
import type { SiteValue } from "../../../lib/value";
import type { FeesSnapshot, RuleRecord } from "@finance-tool/schema";
import { defined } from "@finance-tool/schema";

type TariffGroups = FeesSnapshot["groups"];

// the house's terms' code, a script of its own, loaded before the render as a company page's loader does
beforeAll(async () => {
  await loadTermsCode();
});

const TODAY = "2026-11-25";
const w = invest.dealAccount;
const card = r4catalogue.card;

/** A house's brokerage part as its page's loader gives it: a brand's broker, else the bank's or broker's own page. */
function partOf(id: string): { readonly kind: InstitutionKind; readonly tariff: TariffCardData; readonly rules: Record<string, RuleRecord> } {
  const brand = brokeragePart(id);
  if (brand) return brand;
  const page = buildInstitution(id);
  if (!page?.tariff) throw new Error(`no brokerage part at ${id}`);
  return { kind: page.kind, tariff: page.tariff, rules: page.rules };
}

/** Nothing the page holds already: the terms carry every rule they cite. */
const NONE_HELD = { rules: new Set<string>(), pointed: new Set<string>() };

/** The part as the server draws it, with the house's terms where its latest list fills a deal, less the rules the page holds already. */
const render = (id: string, house?: (h: TermsHouse) => TermsHouse, groups?: TariffGroups) => {
  const part = partOf(id);
  const filled = houseTermsData(id, TODAY, { rules: new Set(Object.keys(part.rules)), pointed: new Set() });
  const terms = filled && house ? { ...filled, house: house(filled.house) } : filled;
  const data = { rules: part.rules, terms: {}, dimensions: {}, today: TODAY };
  const { tariff, fees } = accountOf(part.tariff, terms);
  const out = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: createElement(BrokerageGroupCard, { id, tariff, fees, kind: part.kind, groups: groups ?? null }) })));
  return { part, terms, out, text: shown(out) };
};

describe("a company's brokerage fees, as the house's terms", () => {
  it("are in the server's HTML: each fee the deal its latest list fills holds, by its name, and none of the price list's table", () => {
    const { terms, text } = render("meitav-trade");
    expect(terms).not.toBeNull();
    expect(defined(terms, "the test checked terms is not null above").deal.fees.length).toBeGreaterThan(0);
    for (const f of defined(terms, "the test checked terms is not null above").deal.fees) expect(text).toContain(feeNameOf(f.kind, f.name));
    expect(text).toContain(card.linesTitle);
    expect(text).not.toContain(card.cols.covers);
  });
  it("say \"עד\" before a spread the list prints as a ceiling: Meitav Trade's 0.8%, IBI's 0.7% and 0.5%", () => {
    const upTo = feeDeal.cases.parts.ceiling.trim();
    expect(render("meitav-trade").text).toMatch(new RegExp(`${upTo}\\s*0\\.8%`));
    const ibi = render("ibi").text;
    expect(ibi).toMatch(new RegExp(`${upTo}\\s*0\\.7%`));
    expect(ibi).toMatch(new RegExp(`${upTo}\\s*0\\.5%`));
  });
  it("draw a bank's distribution fee with its \"?\" and the rules it opens, that the bank may charge it, and each type of fund's price", () => {
    const d = card.distribution;
    const { terms, out, text } = render("leumi");
    expect(text).toContain(d.name);
    expect(out).toContain(`aria-label="${help.markLabel.replace("{about}", d.name)}"`);
    expect(text).toContain(d.chargeable);
    expect(text).toMatch(/קרן מסוג 1\s*0\.2%\s*בשנה/);
    // the "?"'s sheet opens MF-24 and MF-26, from the page's rules or the terms' own
    const { part } = render("leumi");
    const ids = [...Object.keys(part.rules), ...(terms?.data.rules.map((r) => r.id) ?? [])];
    expect(ids).toEqual(expect.arrayContaining(["MF-24", "MF-26"]));
    // a broker's list prints none
    expect(render("meitav-trade").text).not.toContain(d.name);
  });
  it("set each open question beside the price it concerns: Interactive Israel's trade in Europe (BRK-OQ25)", () => {
    const { terms, out } = render("interactive-israel");
    const trade = terms!.deal.fees.find((f) => f.kind === "trade")!;
    expect(JSON.stringify(trade)).toContain("BRK-OQ25");
    expect(out).toMatch(new RegExp(`0\\.15%(?:(?!<li)[\\s\\S])*?aria-label="${provenanceWords.idRef.question}"`));
  });
  it("carry nothing of a plan: no tile, no plan line, no figure or chip of a plan, no sentence on why a plan charges nothing, no button to enter terms", () => {
    for (const id of ["meitav-trade", "leumi", "interactive-israel", "ibi"]) {
      const { out, text } = render(id);
      expect(text).not.toContain(w.tiles.place);
      expect(text).not.toContain(w.tiles.leftNote);
      expect(text).not.toContain(w.plan("", "", 1, "", "", "").slice(0, 12));
      expect(out).not.toContain(`>${w.onPlan}<`);
      expect(text).not.toContain(w.offPlan);
      for (const why of Object.values(w.off)) expect(text).not.toContain(why);
      expect(out).not.toMatch(new RegExp(`<button[^>]*>[^<]*${w.fromHouse("").slice(0, 12)}`));
    }
  });
});

describe("a company's brokerage terms, under each fee's name", () => {
  /** The text with the marks that keep a figure's direction taken out. */
  const plain = (text: string) => text.replace(/[\u2066-\u2069\u200e\u200f]/g, "");
  it("say what the house's customers paid on average, every column of the fee's kind, each by its name where the kind has several", () => {
    const { text } = render("meitav-trade", (h) => ({ ...h, everyColumn: FIXED_AVERAGES }));
    const c = houseAverage.columns;
    const paid = houseAverage.paidBy("(.+?)");
    // a trade's three columns on one line, each by its name, in the averages' order; custody's one column with no name
    expect(plain(text)).toMatch(new RegExp(`${paid} ${String(c.trade_il_shares_bonds)} 0\\.07% עד 0\\.08%, ${String(c.trade_il_makam)} 0\\.05%, ${String(c.trade_foreign)} 0\\.12% עד 0\\.28%, ${houseAverage.byPortfolio}`));
    expect(plain(text)).toMatch(new RegExp(`${paid} 0\\.02% ${houseAverage.perYear}`));
    expect(text).not.toContain(c.custody_il);
  });
  it("print Hapoalim's flat price for a small conversion: 3.30 $ up to 99 $, online, from its own line of the list", () => {
    const { terms, text } = render("hapoalim");
    const fx = terms?.deal.fees.find((f) => f.kind === "fx");
    const small = fx && "cases" in fx ? fx.cases?.[0]?.stages[0]?.price : undefined;
    expect(small).toMatchObject({ form: "perAction", currency: "USD", amount: { v: 3.3, src: { url: "https://www.bankhapoalim.co.il/sites/default/files/media/PDFS/Taarifon/single_small_221126.pdf" } } });
    const direct = feeDeal.cases.values.channel.direct;
    expect(plain(text)).toMatch(new RegExp(`${String(direct)}\\s*\\S+\\s99\\s\\$\\s*3\\.30\\s\\$\\s*${String(feeDeal.price.perAction.fx)}`));
  });
});

describe("the brokerage pages whose list fills no deal", () => {
  it("are those whose snapshot starts no deal, and only those keep the price list's table: Pepper, which stands under Leumi (D43)", () => {
    const snaps = new Map(latestSnapshots().map((s) => [s.id, s]));
    const pages = [...institutionIds(), ...loadBrands().flatMap((b) => (b.brokerId ? [b.brokerId] : []))].filter((id) => snaps.get(id) && !defined(snaps.get(id), "snaps has an entry for id").missing && (buildInstitution(id)?.tariff || brokeragePart(id)));
    const keep = [...new Set(pages)].filter((id) => !houseTermsData(id, TODAY, NONE_HELD));
    expect(keep).toEqual([...new Set(pages)].filter((id) => !startsDeal(defined(snaps.get(id), "snaps has an entry for id"))));
    expect(keep).toContain("pepper");
    const { terms, text } = render("pepper");
    expect(terms).toBeNull();
    expect(text).toContain(card.cols.covers);
  });
  it("Pepper's trade line prints its 4 ₪ up to 30,000 ₪ with a link to page 11, not the rate's page 13", () => {
    const { part, out } = render("pepper");
    const tase = defined(part.tariff.lines.find((l) => l.id === "pepper-buy-sell-tase"), "the find over part.tariff.lines matches an item");
    expect(tase.where?.page).toBe(13);
    expect(defined(tase.flat, "tase.flat is set here").where?.page).toBe(11);
    expect(out).toContain(card.flatUpTo.trade);
    expect(out).toContain(`>${card.page(11)}<`);
  });
});

describe("a custody maximum with two scopes", () => {
  const src = { url: "https://example.org/tariff.pdf", title: "תעריפון", publisher: "p", strength: "institution" } as const;
  const value = (v: number, unit: SiteValue["unit"]): SiteValue => ({ value: v, unit, source: src, checked: "2026-11-14", effective_from: null, effective_to: null, update_rule: "provider-set", state: "sourced" });
  const sheet = { url: "https://market.tase.co.il/he/market_data/trading_fees", title: "מחשבון עמלות מסחר", tariff: false };
  const line = (over: Partial<TariffLineRow> = {}): TariffLineRow => ({
    id: "house-custody-israel", base: "custody", classes: [], channel: null, band: null, fxToFx: false, distribution: false, rate: value(0.15, "pct_of_balance_per_period"), period: "quarter",
    min: null, max: value(3700, "nis"), maxScope: { per: "security", where: null }, maxDeposit: value(11500, "nis"), where: null, flat: null, spread: null, ...over,
  });
  const data = { rules: {}, terms: {}, dimensions: {}, today: TODAY };
  /** One bound alone, in a section of its own, without the provider's sheet beside it. */
  const draw = (el: typeof Bound | typeof PhoneBound, l: TariffLineRow) => {
    const out = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement("section", null, createElement(el, { l, side: "max" })))));
    return /<section>([\s\S]*)<\/section>/.exec(out)?.[1] ?? "";
  };
  /** Its words as the reader sees them, each element's words apart. */
  const words = (out: string) => shown(out.replace(/></g, "> <")).replace(/[\u2066-\u2069\u200e\u200f]/g, "").replace(/\s+/g, " ").trim();
  it("reads as one maximum in the table, the deposit's after the security's with \"·\" between", () => {
    expect(words(draw(Bound, line()))).toBe(`3,700 ₪ ${card.maxScope.security} · 11,500 ₪ ${card.maxScope.deposit}`);
  });
  it("reads as one maximum on a phone, led once by \"מקסימום\"", () => {
    expect(words(draw(PhoneBound, line()))).toBe(`${card.bounds.max} 3,700 ₪ ${card.maxScope.security} · 11,500 ₪ ${card.maxScope.deposit}`);
  });
  it("keeps a lone maximum with its scope, and says where the list does not say what it applies to", () => {
    expect(words(draw(Bound, line({ maxScope: { per: "deposit", where: null }, maxDeposit: null })))).toBe(`3,700 ₪ ${card.maxScope.deposit}`);
    expect(words(draw(PhoneBound, line({ maxScope: { per: "unstated", where: null }, maxDeposit: null })))).toBe(`${card.bounds.max} 3,700 ₪ ${card.maxScope.unstated}`);
  });
  it("links the scope's words to the document that says them, where that is not the one the maximum quotes", () => {
    const linked = (out: string) => [...out.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: /href="([^"]*)"/.exec(m[1] ?? "")?.[1], words: words(m[2] ?? "") }));
    for (const el of [Bound, PhoneBound]) {
      expect(linked(draw(el, line({ maxScope: { per: "deposit", where: sheet }, maxDeposit: null })))).toContainEqual({ href: sheet.url, words: card.maxScope.deposit });
      expect(linked(draw(el, line({ maxScope: { per: "deposit", where: null }, maxDeposit: null })))).toEqual([]);
    }
  });
});

describe("a house's custody lines", () => {
  it("carry what each maximum applies to, with the document that says it where the record names one, and the deposit's own maximum", () => {
    const snaps = new Map(latestSnapshots().map((s) => [s.id, s]));
    for (const id of institutionIds()) {
      const rows = buildInstitution(id)?.tariff?.lines ?? [];
      for (const l of snaps.get(id)?.lines ?? []) {
        const row = rows.find((r) => r.id === l.id);
        if (!row || !l.max) continue;
        expect(row.maxScope?.per ?? null, l.id).toBe(l.max_per ?? null);
        expect(row.maxScope?.where?.url ?? null, l.id).toBe(l.max_per_source?.url ?? null);
        expect(row.maxDeposit?.value ?? null, l.id).toBe(l.max_deposit?.value ?? null);
      }
    }
  });
});

describe("the can-buy rows on a company's card", () => {
  it("Interactive Brokers' \"no\" on Tel Aviv opens its rule, which the page holds", () => {
    const { part, out } = render("interactive-brokers");
    const no = part.tariff.availability.filter((a) => a.state === "no");
    expect(no.length).toBeGreaterThan(0);
    for (const a of no) expect(a.rules).toEqual(["BRK-64"]);
    expect(Object.keys(part.rules)).toContain("BRK-64");
    expect(out).toMatch(new RegExp(`class="ruled"[^>]*>${card.canBuy.state.no}<`));
  });
  it("a row whose record names no rule keeps its plain word; a doubt reads \"לא ברור\"", () => {
    // Pepper's record leaves open whether funds and foreign securities can be bought there, and names no rule for it
    const { part, out } = render("pepper");
    const doubt = part.tariff.availability.find((a) => a.state === "unknown");
    expect(doubt).toBeTruthy();
    expect(doubt?.rules).toBeUndefined();
    expect(out).toContain(`>${card.canBuy.state.unknown}<`);
    expect(card.canBuy.state.unknown).toBe("לא ברור");
  });
});

describe("the group prices on a company's card", () => {
  /** The words of each element whose role is a button (words that open a sheet are a span with that role), as the reader sees them. */
  const buttons = (out: string) =>
    [...out.matchAll(/<(button|span)\b[^>]*\brole="button"[^>]*>|<button\b[^>]*>/g)].map((m) => {
      const tag = m[0].startsWith("<button") ? "button" : "span";
      // the element's own markup, to its matching close
      let depth = 1;
      let at = (m.index ?? 0) + m[0].length;
      const from = at;
      const step = new RegExp(`<${tag}\\b|</${tag}>`, "g");
      step.lastIndex = at;
      for (let t = step.exec(out); t && depth > 0; t = step.exec(out)) {
        depth += t[0].startsWith("</") ? -1 : 1;
        at = t.index;
      }
      return shown(out.slice(from, at)).replace(/[\u2066-\u2069\u200e\u200f]/g, "").trim();
    });
  it("open each group's full words from its short ones, with who it is for and until when and on what conditions", () => {
    const groups = latestSnapshots().find((s) => s.groups)?.groups;
    expect(groups).toBeTruthy();
    const house = latestSnapshots().find((s) => s.groups === groups)?.id ?? "";
    const { out } = render(house, undefined, groups);
    const tapped = buttons(out);
    for (const e of groups?.entries ?? []) {
      expect(tapped).toContain(e.who_short_he ?? e.name_he);
      const [who, ends] = fullWords(e);
      expect([who?.text, ends?.text]).toEqual([e.who_he, e.ends_he]);
      expect(who?.doc?.title).toBe(e.who_source.title);
    }
  });
});
