// The track browser's pure logic over the real October 2026 tracks (data/cma/): the order of the groups (F-99, F-100), the filter, the
// search, the sort and its missing figures, and the group headings' figures.
import { describe, expect, it } from "vitest";
import { HELP_TERMS, SORTS, assetsText, feeMarkTerms, sortInForce, sortableIn, ascending, buildGroups, buildProductView, defaultSort, feeRangeOf, filterTracks, missingYield, showsKindChip, showsShortName, sortTracks, type ProductView, type TbData } from "./track-browser";
import { emptyWords } from "../copy";
import { pressSort } from "./list-sort";
import { loadTerms } from "./data.server";
import { buildTrackBrowser, defaultProduct, trackProductIds } from "./track-browser.server";
import { defined } from "@finance-tool/schema";

const data: TbData = buildTrackBrowser();
const view = (id: string): ProductView => defined(buildProductView(data, id), "buildProductView(data, id) is there");
const gemel = view("kupat-gemel-lehashkaa");

describe("the data the loader ships", () => {
  it("has the eight products, the default among them, and every company's name", () => {
    expect(data.products.map((p) => p.id)).toEqual([...trackProductIds]);
    expect(trackProductIds).toContain(defaultProduct);
    expect(gemel.tracks).toHaveLength(134);
    expect(gemel.companies).toHaveLength(12);
    // a self-directed fund is a product of its own (IRA-03): 8 provident and 7 study funds, out of their regulator types' lists; the nine
    // guaranteed-yield tracks and 923, closed on their companies' own terms (CAT-55, CAT-54), are left out (D51)
    expect(view("provident-for-annuity").tracks).toHaveLength(155);
    for (const id of [120, 528, 529, 530, 531, 532, 533, 536, 539, 923]) expect(data.products.flatMap((p) => p.rows).some((r) => r.f === id), `${id}`).toBe(false);
    for (const id of [119, 260, 263]) expect(view("provident-for-annuity").tracks.some((t) => t.id === id), `${id}`).toBe(true);
    // their joining is open (CAT OQ36): each carries the question, from its reading, for the note beside its name; no other track does
    expect(data.products.flatMap((p) => defined(buildProductView(data, p.id), "buildProductView(data, p.id) is there").tracks).filter((t) => t.joiningOpen).map((t) => [t.id, t.joiningOpen])).toEqual([
      [119, "CAT-OQ36"],
      [260, "CAT-OQ36"],
      [263, "CAT-OQ36"],
    ]);
    expect(view("ira-provident").tracks).toHaveLength(8);
    expect(view("ira-hishtalmut").tracks).toHaveLength(7);
    expect(view("child-savings-provident").tracks).toHaveLength(30);
    // the pension funds' general tracks are closed to new joiners and left out (CAT-19, D51): five comprehensive, three general
    expect(view("pension-comprehensive").tracks).toHaveLength(120);
    expect(view("pension-general").tracks).toHaveLength(116);
  });

  it("the pension products have no kinds, and say so", () => {
    expect(view("pension-comprehensive").hasKinds).toBe(false);
    expect(view("pension-general").hasKinds).toBe(false);
    expect(gemel.hasKinds).toBe(true);
    expect(view("pension-comprehensive").kinds).toEqual([]);
  });

  it("every figure is a sourced value of the regulator's file, with the stale rule", () => {
    const x = defined(gemel.tracks.find((t) => t.id === 13414), "gemel.tracks.find((t) => t.id === 13414) is there");
    // the regulator by the Hebrew name the source line shows; the English name and the CSV read are not shipped
    expect(x.fee.source.publisher_he).toBe("רשות שוק ההון, ביטוח וחיסכון");
    expect([x.fee.source.publisher, "fetched_from" in x.fee.source]).toEqual(["", false]);
    expect(x.fee.state).toBe("sourced");
    expect(x.y3?.unit).toBe("pct_per_year");
    expect(x.y3?.rule_ids).toEqual(["CAT-04", "CAT-05"]);
    expect(x.assets?.unit).toBe("nis_millions");
    expect(x.exposure?.stock?.state).toBe("computed");
    expect(x.exposure?.stock?.computed_from?.formula).toBe("F-87");
    // a figure's rules follow its own state through the compacted list: a young track's missing return names only CAT-05, and a total none
    const young = gemel.tracks.find((t) => t.id === 15256);
    if (!young) throw new Error("track 15256 is not in the list");
    expect(young.y3?.value).toBeNull();
    expect(young.y3?.rule_ids).toEqual(["CAT-05"]);
    expect(young.y3?.notes).toContain("23.06.2024");
    expect(young.assets?.rule_ids).toEqual([]);
    expect(young.assets?.notes).toBeUndefined();
  });
});

describe("the order of the groups", () => {
  it("companies by their assets in the product, the largest first (F-99)", () => {
    const assets = gemel.companies.map((c) => defined(c.assets, "c.assets is there").value as number);
    expect([...assets].sort((a, b) => b - a)).toEqual(assets);
    const harel = defined(gemel.companies.find((c) => c.name === "הראל"), "gemel.companies.find((c) => c.name === \"הראל\") is there");
    expect(defined(harel.assets, "harel.assets is there").value as number).toBeCloseTo(19217.38, 2);
    expect(defined(harel.assets, "harel.assets is there").computed_from?.formula).toBe("F-99");
    expect(harel.tracks).toHaveLength(15);
  });

  it("kinds by the median stock share, the highest first, ties by size (F-100)", () => {
    expect(defined(gemel.kinds[0], "gemel.kinds[0] is there").sub).toBe("עוקב מדד S&P 500");
    expect(gemel.kinds[0]!.median!).toBeCloseTo(99.53, 2);
    const names = gemel.kinds.map((k) => k.sub);
    expect(names.slice(-3)).toEqual(["כספי (שקלי)", "אג\"ח ממשלות", "אג\"ח ממשלתי סחיר"]);
    const medians = gemel.kinds.map((k) => k.median ?? -1);
    expect([...medians].sort((a, b) => b - a)).toEqual(medians);
  });
});

describe("filter and search", () => {
  it("a kind keeps only its tracks; the search matches the name as the company writes it and the company's name", () => {
    expect(filterTracks(gemel, { kind: "מניות", q: "" })).toHaveLength(12);
    expect(filterTracks(gemel, { kind: "", q: "הראל" }).length).toBe(15);
    expect(filterTracks(gemel, { kind: "", q: "xyz-nothing" })).toEqual([]);
    expect(filterTracks(gemel, { kind: "", q: "" })).toHaveLength(134);
  });

  it("quotes, dashes and spaces do not matter in the search", () => {
    const a = filterTracks(gemel, { kind: "", q: 'אג"ח ממשלות' });
    const b = filterTracks(gemel, { kind: "", q: "אגח   ממשלות" });
    expect(a.length).toBeGreaterThan(0);
    expect(b.map((x) => x.id)).toEqual(a.map((x) => x.id));
  });

  it("the search finds a track by its fund number", () => {
    for (const x of gemel.tracks.slice(0, 5)) expect(filterTracks(gemel, { kind: "", q: String(x.id) }).map((y) => y.id)).toContain(x.id);
  });

  it("niqqud in the search does not matter, as in the site's search", () => {
    const name = gemel.tracks[0]?.companyName ?? "";
    // a dagesh and a qamats after each letter: "מִגְדָּל" for "מגדל"
    const pointed = Array.from(name).map((c) => (/[א-ת]/.test(c) ? `${c}ָּ` : c)).join("");
    const plain = filterTracks(gemel, { kind: "", q: name });
    expect(plain.length).toBeGreaterThan(0);
    expect(filterTracks(gemel, { kind: "", q: pointed }).map((x) => x.id)).toEqual(plain.map((x) => x.id));
  });

  it("the search also finds a track by the legal name of its company", () => {
    expect(filterTracks(gemel, { kind: "", q: "הראל פנסיה וגמל" }).length).toBe(15);
  });
});

describe("sorting by a column head", () => {
  const all = gemel.tracks;
  it("the first press gives the natural order: the lowest fee, the most stocks, the largest assets; the second reverses it", () => {
    let s = pressSort(defaultSort, "stock");
    expect(s).toEqual({ id: "stock", dir: 1 });
    const stocks = sortTracks(all, s, "company").map((x) => x.stock);
    expect(defined(stocks[0], "stocks[0] is there")).toBeGreaterThanOrEqual(defined(stocks[1], "stocks[1] is there"));
    expect(ascending(s)).toBe(false);
    s = pressSort(s, "stock");
    expect(ascending(s)).toBe(true);
    const up = sortTracks(all, s, "company").map((x) => defined(x.stock, "x.stock is there"));
    expect(defined(up[0], "up[0] is there")).toBeLessThanOrEqual(defined(up[1], "up[1] is there"));

    const fees = sortTracks(all, { id: "fee", dir: 1 }, "company").map((x) => x.fee.value as number);
    expect(defined(fees[0], "fees[0] is there")).toBeLessThanOrEqual(defined(fees[1], "fees[1] is there"));
    const big = sortTracks(all, { id: "assets", dir: 1 }, "company").map((x) => defined(x.assets, "x.assets is there").value as number);
    expect(defined(big[0], "big[0] is there")).toBeGreaterThanOrEqual(defined(big[1], "big[1] is there"));
  });

  it("a missing figure is last either way", () => {
    const withGap = view("pension-general");
    const missing = withGap.tracks.filter((x) => x.fee.value === null).length;
    expect(missing).toBeGreaterThan(0);
    for (const dir of [1, -1] as const) {
      const sorted = sortTracks(withGap.tracks, { id: "fee", dir }, "company");
      expect(sorted.slice(-missing).every((x) => x.fee.value === null)).toBe(true);
      expect(sorted.slice(0, sorted.length - missing).every((x) => x.fee.value !== null)).toBe(true);
    }
  });

  it("another column starts in its own natural order", () => {
    expect(pressSort({ id: "fee", dir: -1 }, "assets")).toEqual({ id: "assets", dir: 1 });
  });

  it("there is no sort by past return", () => {
    expect(Object.keys(SORTS).sort()).toEqual(["assets", "dep", "fee", "name", "stock"]);
  });

  it("the name column sorts the short names under a company and the companies under a kind", () => {
    const byCompany = sortTracks(all, { id: "name", dir: 1 }, "company").slice(0, 3).map((x) => x.short);
    const byKind = sortTracks(all, { id: "name", dir: 1 }, "kind").slice(0, 3).map((x) => x.companyName);
    expect([...byCompany].sort((a, b) => a.localeCompare(b, "he"))).toEqual(byCompany);
    expect([...byKind].sort((a, b) => a.localeCompare(b, "he"))).toEqual(byKind);
  });
});

describe("groups", () => {
  const sorted = sortTracks(gemel.tracks, defaultSort, "company");

  it("by company: the groups keep the order of the assets, and a group's tracks the chosen sort", () => {
    const groups = buildGroups(gemel, sorted, "company", data.today);
    expect(groups.map((g) => g.title)).toEqual(gemel.companies.map((c) => c.name));
    const harel = defined(groups.find((g) => g.title === "הראל"), "groups.find((g) => g.title === \"הראל\") is there");
    expect(harel.tracks).toHaveLength(15);
    expect(harel.total).toBe(15);
    const fees = harel.tracks.map((x) => x.fee.value as number);
    expect([...fees].sort((a, b) => a - b)).toEqual(fees);
    expect(defined(harel.assets, "harel.assets is there").computed_from?.formula).toBe("F-99");
  });

  it("a group's fee range is the lowest and highest reported fee of its shown tracks (F-100: Harel 0.54% to 0.58%)", () => {
    const harel = defined(gemel.companies.find((c) => c.name === "הראל"), "gemel.companies.find((c) => c.name === \"הראל\") is there");
    const range = defined(feeRangeOf(harel.tracks, data.today), "feeRangeOf(harel.tracks, data.today) is there");
    expect(range.low.value).toBe(0.54);
    expect(range.high.value).toBe(0.58);
    expect(range.low.computed_from?.formula).toBe("F-100");
    expect(range.low.unit).toBe("pct_per_year");
    // narrowed by a kind, the range follows the shown tracks
    const sp = harel.tracks.filter((x) => x.sub === "עוקב מדד S&P 500");
    expect(defined(feeRangeOf(sp, data.today), "feeRangeOf(sp, data.today) is there").low.value).toBe(defined(sp[0], "sp[0] is there").fee.value);
    expect(feeRangeOf([], data.today)).toBeNull();
  });

  it("a group with no reported fee has no range", () => {
    const none = view("pension-general").tracks.filter((x) => x.fee.value === null);
    expect(none.length).toBeGreaterThan(0);
    expect(feeRangeOf(none, data.today)).toBeNull();
  });

  it("a chosen kind is one list of every company's track, and the sort orders it across the companies", () => {
    // "sorting by דמי ניהול doesnt work" with a kind chosen, when each company held one row under its own heading
    const kind = "עוקב מדדי מניות";
    const shown = filterTracks(gemel, { kind, q: "" });
    expect(sortableIn(gemel, "kind")).toEqual(sortableIn(gemel, "company"));
    const groups = buildGroups(gemel, sortTracks(shown, { id: "fee", dir: -1 }, "kind"), "kind", data.today);
    expect(groups).toHaveLength(1);
    expect(new Set(defined(groups[0], "groups[0] is there").tracks.map((x) => x.company)).size).toBe(11);
    // the highest fee first; a track that reported none is last either way
    const fees = defined(groups[0], "groups[0] is there").tracks.map((x) => x.fee.value as number | null);
    const reported = fees.filter((f): f is number => f !== null);
    expect(fees.slice(0, reported.length)).toEqual([...reported].sort((a, b) => b - a));
    expect(reported[0]).toBeGreaterThan(defined(reported.at(-1), "reported.at(-1) is there"));
  });

  it("a product without kinds is always grouped by company", () => {
    const pension = view("pension-comprehensive");
    const groups = buildGroups(pension, sortTracks(pension.tracks, defaultSort, "kind"), "kind", data.today);
    expect(groups.every((g) => g.by === "company")).toBe(true);
  });
});

describe("rows", () => {
  it("a track is marked new when it opened in or after the fee year, and a younger one says it", () => {
    const young = gemel.tracks.find((x) => x.young3);
    expect(young).toBeDefined();
    expect(missingYield(defined(young, "young is there"), 3)).toBe("אין");
    const old = gemel.tracks.find((x) => !x.young5 && x.y5?.value === null);
    if (old) expect(missingYield(old, 5)).toBe(emptyWords.notReported);
    expect(gemel.tracks.some((x) => x.isNew)).toBe(true);
  });

  it("the kind shows as a chip only when the short name leaves it out, and the short name under a kind only when it says more", () => {
    const general = defined(view("provident-for-annuity").tracks.find((x) => x.fullName === "מנורה מבטחים יותר מסלול ד'"), "view(\"provident-for-annuity\").tracks.find((x) => x.fullName  is there");
    expect(general.sub).toBe("כללי");
    expect(showsKindChip(general)).toBe(true);
    const shares = defined(gemel.tracks.find((x) => x.sub === "מניות" && x.short === "מניות"), "gemel.tracks.find((x) => x.sub === \"מניות\" && x.short === \"מ is there");
    expect(showsKindChip(shares)).toBe(false);
    expect(showsShortName(shares)).toBe(false);
    const split = defined(gemel.tracks.find((x) => x.sub === "אשראי ואג\"ח" && x.short.includes("עם מניות")), "gemel.tracks.find((x) => x.sub === \"אשראי ואג\\\"ח\" && x.short is there");
    expect(showsShortName(split)).toBe(true);
  });

  it("a self-managed fund shows no yield, and says why (the file reports 0 there; IRA-01: each member directs the money)", () => {
    const ira = defined(view("ira-hishtalmut").tracks.find((x) => x.id === 1487), "view(\"ira-hishtalmut\").tracks.find((x) => x.id === 1487) is there");
    expect(ira.selfManaged).toBe(true);
    expect(ira.y3).toBeNull();
    expect(ira.y5).toBeNull();
    expect(missingYield(ira, 3)).toBe(missingYield(ira, 5));
    expect(gemel.tracks.every((x) => !x.selfManaged)).toBe(true);
    expect(view("keren-hishtalmut").tracks.every((x) => !x.selfManaged)).toBe(true);
  });

  it("one kind written two ways is one group (עוקב מדדים - גמיש and עוקב מדדים גמיש)", () => {
    const subs = view("provident-for-annuity").kinds.map((k) => k.sub);
    expect(subs).toContain("עוקב מדדים - גמיש");
    expect(subs).not.toContain("עוקב מדדים גמיש");
  });

  it("a head sorts only where its figure differs inside a group; a fee the rule says is none counts as 0", () => {
    expect(sortableIn(view("keren-hishtalmut"), "company").has("dep")).toBe(false);
    expect(sortableIn(view("provident-for-annuity"), "company").has("dep")).toBe(true);
    // a pension fund's fee is the fund's own, one for all its tracks: within a company it cannot sort
    const pension = sortableIn(view("pension-comprehensive"), "company");
    expect(pension.has("fee")).toBe(false);
    expect(sortInForce(defaultSort, pension)).toEqual({ id: "stock", dir: 1 });
    expect(sortableIn(gemel, "company").has("fee")).toBe(true);
  });

  it("a track's own page is under its company's", () => {
    const x = defined(gemel.tracks[0], "gemel.tracks[0] is there");
    expect(x.href).toBe(`/companies/${defined(data.companies[x.company], "data.companies[x.company] is there").id}/${x.id}`);
  });
});

describe("the page's words", () => {
  it("writes assets of a billion or more with the site's two decimals, and millions whole", () => {
    expect(assetsText(19_137.4)).toBe("19.14 מיליארד ₪");
    expect(assetsText(19_000)).toBe("19.00 מיליארד ₪");
    expect(assetsText(850.4)).toBe("850 מיליון ₪");
  });
});

describe("a fee head's \"?\"", () => {
  const terms = loadTerms();
  const wrappers = (he: string) => terms.find((t) => t.he === he)?.wrapperIds;
  it("opens the regulator's average the column shows, and the fee's card where the card names the table's product", () => {
    expect(feeMarkTerms("savings", "kupat-gemel-lehashkaa", wrappers)).toEqual([HELP_TERMS.fee, HELP_TERMS.savingsCard]);
    expect(feeMarkTerms("deposit", "kupat-gemel-lehashkaa", wrappers)).toEqual([HELP_TERMS.depositFee, HELP_TERMS.depositCard]);
    expect(feeMarkTerms("savings", "keren-hishtalmut", wrappers)).toEqual([HELP_TERMS.fee, HELP_TERMS.savingsCard]);
    expect(feeMarkTerms("deposit", "pension-comprehensive", wrappers)).toEqual([HELP_TERMS.depositFee, HELP_TERMS.depositCard]);
  });
  it("leaves out a fee's card for a product the card does not name: a study fund charges no fee from deposits", () => {
    expect(feeMarkTerms("deposit", "keren-hishtalmut", wrappers)).toEqual([HELP_TERMS.depositFee]);
    expect(feeMarkTerms("savings", "child-savings-provident", wrappers)).toEqual([HELP_TERMS.fee]);
  });
  it("names cards the glossary holds", () => {
    for (const he of Object.values(HELP_TERMS)) expect(terms.some((t) => t.he === he), he).toBe(true);
  });
});
