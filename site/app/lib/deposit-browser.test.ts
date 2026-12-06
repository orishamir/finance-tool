// The deposits page's list (D92): offers a bank prints under one name stand as one row, linked offers never rank among unlinked ones, and
// a chip counts the offers the chosen amount opens, as the count line does.
import { describe, expect, it } from "vitest";
import { depositBrowser as copyDeposits } from "../copy";
import { buildDepositBrowser, offerOf } from "./deposit-browser.server";
import { loadDepositTerms } from "./instruments.server";
import { TERMS, type BarGap, accessOf, gapWords, interestOn, interestUnknown, isLinked, offersOf, periodBest, readSpan, rowSplit, rowsOf, sortRows, type DbData, type DbOffer, type DbRow } from "./deposit-browser";
import { depositName, shownName } from "./deposit-kind";
import { entered } from "./value";
import type { SiteValue } from "./value";
import { defined } from "@finance-tool/schema";

const v = (n: number): SiteValue => ({ value: n }) as unknown as SiteValue;
const offer = (id: string, over: Partial<DbOffer> & { readonly rate: number; readonly min?: number; readonly max?: number | null }): DbOffer => {
  const { rate, min = 1000, max = null, ...rest } = over;
  return {
    id,
    bank: "b1",
    term: "y1",
    name: "פיקדון לשנה",
    kind: "fixed",
    linkage: "none",
    limited: false,
    labels: [],
    rate_offered: v(rate),
    anchor: null,
    spread: null,
    amount_range: { min: v(min), max: max === null ? null : v(max) },
    breakTerm: "not_allowed",
    exits: { exists: false, everyMonths: null, firstMonths: null },
    ...rest,
  };
};

describe("rows of one name", () => {
  const plain = offer("a", { rate: 2.25 });
  const monthly = offer("b", { rate: 0.5, exits: { exists: true, everyMonths: 1, firstMonths: null } });
  const quarterly = offer("c", { rate: 1, exits: { exists: true, everyMonths: 3, firstMonths: null } });

  it("merges a bank's offers of one term, kind and name, best rate first, and says what sets them apart", () => {
    const rows = rowsOf([monthly, quarterly, plain]);
    expect(rows).toHaveLength(1);
    expect(defined(rows[0], "rows[0] is there").offers.map((o) => o.id)).toEqual(["a", "c", "b"]);
    expect(rowSplit(defined(rows[0], "rows[0] is there"))).toEqual({ amount: false, exits: true, break: false });
  });

  it("keeps apart what differs in more than the row shows: another bank, term, kind, linkage, kinds or name", () => {
    const others = [
      offer("d", { rate: 1, bank: "b2" }),
      offer("e", { rate: 1, term: "y2" }),
      offer("f", { rate: 1, kind: "variable" }),
      offer("g", { rate: 1, linkage: "cpi" }),
      offer("h", { rate: 1, labels: [{ id: "deposit-campaign" } as DbOffer["labels"][number]] }),
      offer("i", { rate: 1, name: "פיקדון אחר" }),
    ];
    expect(rowsOf([plain, ...others])).toHaveLength(7);
  });

  it("sorts a row by its best rate, and puts linked rows after unlinked ones", () => {
    const rows = rowsOf([monthly, quarterly, plain, offer("x", { rate: 2.3, bank: "b2" }), offer("y", { rate: 2.24, bank: "b3" }), offer("z", { rate: 9, bank: "b4", linkage: "cpi" })]);
    const sorted = sortRows(rows, { id: "rate", dir: 1 });
    expect(sorted.map((r) => defined(r.offers[0], "r.offers[0] is there").id)).toEqual(["x", "a", "y", "z"]);
    const up = sortRows(rows, { id: "rate", dir: -1 });
    expect(up.map((r) => defined(r.offers[0], "r.offers[0] is there").id)).toEqual(["y", "a", "x", "z"]);
  });
});

describe("on the site's own deposits", () => {
  const data: DbData = buildDepositBrowser();

  it("a period's bar is the highest rate open to everyone that the amount opens, and none is higher in the list", () => {
    for (const a of data.amounts) {
      const amount = a.value as number;
      for (const kind of ["fixed", "variable"] as const)
        for (const term of TERMS) {
          const { pick, gap } = periodBest(data, term, kind, amount);
          const open = offersOf(data, term, kind).filter((o) => !isLinked(o) && !o.limited && typeof o.rate_offered.value === "number" && o.amount_range.min.value !== null && amount >= (o.amount_range.min.value as number) && (o.amount_range.max === null || amount <= (o.amount_range.max.value as number)));
          if (pick) expect(open.every((o) => (o.rate_offered.value as number) <= (pick.rate_offered.value as number))).toBe(true);
          else expect(gap).not.toBeNull();
        }
    }
  });

  it("a row's offers differ only in what its lines show, and every offer stands in one row", () => {
    for (const kind of ["fixed", "variable"] as const)
      for (const term of TERMS) {
        const offers = offersOf(data, term, kind);
        const rows = rowsOf(offers);
        expect(rows.flatMap((r) => r.offers).length).toBe(offers.length);
        for (const r of rows) {
          const same = (f: (o: DbOffer) => unknown) => new Set(r.offers.map((o) => JSON.stringify(f(o)))).size;
          expect(same((o) => [o.bank, o.term, o.kind, o.linkage, o.limited, o.labels.map((l) => l.id), o.anchor, o.name]), r.key).toBe(1);
        }
      }
  });

  it("a linked row is never ranked among the unlinked ones", () => {
    for (const kind of ["fixed", "variable"] as const) {
      const sorted = sortRows(rowsOf(offersOf(data, null, kind)), { id: "rate", dir: 1 });
      const firstLinked = sorted.findIndex((r) => isLinked(defined(r.offers[0], "r.offers[0] is there")));
      if (firstLinked >= 0) expect(sorted.slice(firstLinked).every((r) => isLinked(defined(r.offers[0], "r.offers[0] is there")))).toBe(true);
    }
  });
});

describe("an offer's words and interest", () => {
  it("ranks an offer only some may open among the others, by its rate", () => {
    const rows = rowsOf([offer("a", { rate: 2 }), offer("b", { rate: 3, bank: "b2", limited: true }), offer("c", { rate: 1, bank: "b3" })]);
    expect(sortRows(rows, { id: "rate", dir: 1 }).map((r) => defined(r.offers[0], "r.offers[0] is there").id)).toEqual(["b", "a", "c"]);
  });

  it("says how the money comes out: exit points, a break, or locked to the end", () => {
    expect(accessOf(offer("a", { rate: 1 })).map((x) => x.kind)).toEqual(["locked"]);
    expect(accessOf(offer("b", { rate: 1, breakTerm: "with_penalty" })).map((x) => x.words)).toEqual(["שבירה בקנס"]);
    expect(defined(accessOf(offer("c", { rate: 1, exits: { exists: true, everyMonths: 3, firstMonths: null } }))[0], "accessOf(offer(\"c\", { rate: 1, exits: { exists: true, everyM is there").words).toBe("יציאה כל 3 חודשים");
    expect(defined(accessOf(offer("d", { rate: 1, exits: { exists: true, everyMonths: null, firstMonths: null } }))[0], "accessOf(offer(\"d\", { rate: 1, exits: { exists: true, everyM is there").words).toBe("יש תחנות יציאה");
  });

  it("computes the interest over the term by F-21: a year's at the rate, a shorter term's at the rate × its share of the year (BANK-50), a longer one yearly", () => {
    const amount = entered(10000, "nis", "2026-11-10");
    const real = defined(buildDepositBrowser().offers.find((o) => typeof o.rate_offered.value === "number"), "buildDepositBrowser().offers.find((o) => typeof o.rate_offer is there");
    const plain = { ...real, termDays: undefined, calc: undefined, paidOut: undefined };
    const at = (rate: number, term: DbOffer["term"], more: Partial<DbOffer> = {}) => interestOn({ ...plain, ...more, term, rate_offered: { ...real.rate_offered, value: rate } }, 10000, amount, "2026-11-10")?.value as number | undefined;
    expect(at(3.25, "y1")).toBeCloseTo(325, 6);
    // three months paid at maturity: 10,000 × 2.2% × 3/12 = 55
    expect(at(2.2, "m3")).toBeCloseTo(55, 6);
    // a day: 10,000 × 3.65% / 365 = 1
    expect(at(3.65, "day")).toBeCloseTo(1, 6);
    // Yahav's "(90 יום)": 10,000 × 2.2% × 90/365
    expect(at(2.2, "m3", { termDays: 90 })).toBeCloseTo(10000 * 0.022 * 90 / 365, 6);
    // two years: only where the record gives how often interest is calculated, else unknown (BANK OQ21). Mizrahi-Tefahot's 132 prints
    // 1.81% and an effective 1.81% printed to two decimals, interest yearly: 10,000 × (1.0181² − 1)
    const twoPlaces = { ...real.rate_offered, unit: "count" as const, value: 2 };
    expect(at(1.81, "y2", { calc: { effectiveAnnual: { ...real.rate_offered, value: 1.81 }, effectiveDecimals: twoPlaces } })).toBeCloseTo(10000 * (1.0181 * 1.0181 - 1), 6);
    // Mizrahi-Tefahot's 259 prints 1.15% beside 1.15%, which m = 1 to 4 all give: at its own rate the figure stands at m = 1
    const at259 = { calc: { effectiveAnnual: { ...real.rate_offered, value: 1.15 }, effectiveDecimals: twoPlaces } };
    expect(at(1.15, "y2", at259)).toBeCloseTo(10000 * (1.0115 * 1.0115 - 1), 6);
    expect(interestUnknown({ ...plain, ...at259, term: "y2", rate_offered: { ...real.rate_offered, value: 1.15 } })).toBe(false);
    expect(at(3.2, "m3")).toBeCloseTo(80, 6);
    expect(at(3.5, "y2")).toBeUndefined();
    expect(interestUnknown({ ...plain, term: "y2" })).toBe(true);
    expect(interestUnknown({ ...plain, term: "y1" })).toBe(false);
  });

  it("puts back a parenthesis a table read in visual order left at the name's start", () => {
    expect(shownName("(איתן-בשקלים בריבית קבועה (לשנה ויותר")).toBe("איתן-בשקלים בריבית קבועה (לשנה ויותר)");
    expect(shownName("פיקדון לשנה (365 יום)")).toBe("פיקדון לשנה (365 יום)");
  });

  it("names a deposit by the bank's own name, after the model number where the table prints the kind first (Leumi)", () => {
    expect(depositName({ names: { "447": ["פיקדון לשנה", "דגם: 231/1 חסכון שקלי לשנה", "חסכון שקלי לשנה"] }, type_447: "פיקדון לשנה" } as never)).toBe("חסכון שקלי לשנה");
    expect(depositName({ names: { "447": ["(איתן-בשקלים בריבית קבועה (לשנה ויותר"] }, type_447: "פיקדון לשנה" } as never)).toBe("איתן-בשקלים בריבית קבועה (לשנה ויותר)");
    expect(depositName({ names: { "447": [] }, type_447: "פיקדון לשנה" } as never)).toBe("פיקדון לשנה");
  });
});

describe("the days a list's rates were read (readSpan)", () => {
  it("are its rows' own oldest and newest `checked`, not every record's newest", () => {
    const at = (checked: string) => ({ rate_offered: { checked } }) as unknown as DbOffer;
    const row = (...days: readonly string[]) => ({ offers: days.map(at) }) as unknown as DbRow;
    expect(readSpan([row("2026-11-09", "2026-10-23"), row("2026-11-14")])).toEqual({ from: "2026-10-23", to: "2026-11-14" });
    expect(readSpan([row("2026-11-09")])).toEqual({ from: "2026-11-09", to: "2026-11-09" });
    expect(readSpan([])).toBeNull();
  });
});

describe("a record's doubt and notes on the deposits page", () => {
  const records = loadDepositTerms();
  const record = (id: string) => {
    const d = records.find((r) => r.id === id);
    if (!d) throw new Error(`no deposit record ${id}`);
    return d;
  };
  const offerOfRecord = (d: ReturnType<typeof record>) => {
    const o = offerOf(d, "2026-11-27", new Set());
    if (!o) throw new Error(`${d.id} is not on the deposits page`);
    return o;
  };

  it("puts a doubt about the rate on the rate, and one about another field beside that field, never on the rate", () => {
    const litchi = offerOfRecord(record("mizrahi-tefahot-litchi-kvua-shana-189"));
    expect(litchi.rate_offered.doubt).toBe(record("mizrahi-tefahot-litchi-kvua-shana-189").doubt_he);
    expect(litchi.doubt).toBeUndefined();
    const exits = offerOfRecord(record("fibi-pikadon-leshana-kavua-901-from-10000"));
    expect(exits.rate_offered.doubt).toBeUndefined();
    expect(exits.doubt).toEqual({ on: "exits", text: record("fibi-pikadon-leshana-kavua-901-from-10000").doubt_he });
    const linkage = offerOfRecord(record("jerusalem-pikadon-leshana-madad"));
    expect(linkage.rate_offered.doubt).toBeUndefined();
    expect(linkage.doubt?.on).toBe("linkage");
  });

  it("puts a doubt about the amounts on the top of the range", () => {
    const d = { ...record("discount-pikadon-leshana-0122"), doubt_he: "הטבלה מציינת סכום אחר בתנאי התוכנית.", doubt_on: "amount_range" as const };
    const o = offerOfRecord(d);
    expect(o.amount_range.max?.doubt ?? o.amount_range.min.doubt).toBe(d.doubt_he);
    expect(o.rate_offered.doubt).toBeUndefined();
  });

  it("drops a rate's note that says again what the doubt says, and keeps one that carries another limit", () => {
    const litchi = record("mizrahi-tefahot-litchi-kvua-shana-189");
    // Litchi's rate is its printed effective rate, whose Hebrew note gives the four rates its doubt speaks of
    expect(litchi.rate_effective?.notes).toMatch(/ארבעה שיעורי ריבית/);
    expect(offerOfRecord(litchi).rate_offered.notes).toBe("");
    const limit = "הבנק כותב שהריבית הזו היא ״לתקופה הראשונה״.";
    const effective = litchi.rate_effective;
    if (!effective) throw new Error("Litchi's record holds no effective rate");
    const other = { ...litchi, rate_effective: { ...effective, notes: limit } };
    expect(offerOfRecord(other).rate_offered.notes).toBe(limit);
  });

  it("shows a rate's Hebrew note in place of its English working note, as the bank's own limit on the rate", () => {
    const firstPeriod = record("fibi-pikadon-leshana-kavua-842-from-10000");
    expect(firstPeriod.conditions_he).toBeUndefined();
    expect(firstPeriod.rate_offered.notes_he).toMatch(/לתקופה הראשונה/);
    expect(offerOfRecord(firstPeriod).rate_offered.notes).toBe(firstPeriod.rate_offered.notes_he);
    // beside an exit-points doubt the note stays too: it says another thing
    const withDoubt = record("fibi-pikadon-leshana-kavua-901-from-10000");
    expect(offerOfRecord(withDoubt).rate_offered.notes).toBe(withDoubt.rate_offered.notes_he);
  });

  it("carries the bank's printed conditions", () => {
    const withConditions = records.filter((r) => r.wrapper_id === "bank-deposit" && r.conditions_he);
    expect(withConditions.length).toBeGreaterThan(0);
    const offers = buildDepositBrowser().offers;
    const onPage = withConditions.filter((r) => offers.some((x) => x.id === r.id));
    expect(onPage.length).toBeGreaterThan(0);
    for (const r of onPage) expect(offers.find((x) => x.id === r.id)?.conditions, r.id).toBe(r.conditions_he);
    // a record with none carries none
    const without = offers.find((o) => !records.find((r) => r.id === o.id)?.conditions_he);
    expect(without?.conditions).toBeUndefined();
  });
});

describe("a period's bar with no rate", () => {
  it("says which of the four gaps it is, each in words of its own", () => {
    const gaps: BarGap[] = ["otherKind", "unknownAtAmount", "notAtAmount", "none"];
    for (const kind of ["fixed", "variable"] as const) {
      const words = gaps.map((g) => gapWords(g, kind, 10_000));
      expect(new Set(words).size, kind).toBe(4);
      for (const w of words) expect(w, kind).not.toBe("");
    }
    // with no amount chosen, only "the other kind only" holds
    expect(gapWords("otherKind", "fixed", null)).toBe(copyDeposits.chart.gap.otherKind.fixed);
    expect(gaps.slice(1).map((g) => gapWords(g, "fixed", null))).toEqual(["", "", ""]);
  });
});
