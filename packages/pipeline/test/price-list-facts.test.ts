// The data check for the price-list facts of data-schema §3.6a, the distribution agreements of §3.6, a fund's promotions (§3.5) and the
// averages of §3.9: each check fails a planted fault, and the records as they stand pass.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { averagesRecord, feesSnapshot, fundRecord, type FeesSnapshot, defined } from "@finance-tool/schema";
import { checkFundPromotions, checkLineFacts, checkSnapshotFacts } from "../src/price-list-facts.ts";

const data = fileURLToPath(new URL("../../../data", import.meta.url));
const read = <T>(path: string): T => JSON.parse(readFileSync(join(data, path), "utf8")) as T;
const snap = (name: string) => feesSnapshot.parse(read<unknown>(`fees/${name}.json`));
const line = (s: FeesSnapshot, id: string) => structuredClone(defined(s.lines.find((l) => l.id === id), "s.lines.find((l) => l.id === id) is there"));

describe("a minimum in the trade's currency (§3.6a item 1)", () => {
  const ibi = snap("ibi@2026-11-12");
  it("the records pass", () => expect(checkLineFacts(line(ibi, "ibi-buy-sell-foreign-other-markets"), true)).toEqual([]));
  it("fails without the words naming the trade's currency", () => {
    const l = line(ibi, "ibi-buy-sell-foreign-other-markets");
    defined(l.min, "l.min is there").source.quote = "0.3%, מינימום 30";
    expect(checkLineFacts(l, true).join()).toMatch(/מטבע העסקה/);
  });
  it("fails on a bound in the trade's currency on a line that is no trade line", () => {
    const trade = line(ibi, "ibi-buy-sell-foreign-other-markets");
    const custody = line(ibi, "ibi-custody");
    expect(checkLineFacts({ ...custody, min: trade.min }, true).join()).toMatch(/on a custody line; only a trade line takes one/);
  });
  it("fails on currencies with no bound in the trade's currency beside them", () => {
    const l = line(ibi, "ibi-custody");
    expect(checkLineFacts({ ...l, trade_currencies: ["USD"] }, true).join()).toMatch(/trade_currencies belongs/);
  });
});

describe("a cap with nothing on whether it or the minimum wins (§3.6a item 8)", () => {
  const ii = snap("interactive-israel@2026-11-12");
  const us = () => line(ii, "interactive-israel-buy-sell-us");
  it("the records pass, and Interactive Israel's US cap says it", () => {
    expect(us().cap_over_min).toBe("unstated");
    expect(checkLineFacts(us(), true)).toEqual([]);
  });
  it("fails on a line with no cap, or no minimum, or no trade line", () => {
    const { cap: _cap, ...noCap } = us();
    expect(checkLineFacts(noCap, true).join()).toMatch(/cap_over_min belongs/);
    expect(checkLineFacts({ ...us(), min: null }, true).join()).toMatch(/cap_over_min belongs/);
    expect(checkLineFacts({ ...us(), base: "custody" }, true).join()).toMatch(/cap_over_min belongs/);
  });
});

describe("a custody maximum's scope (§3.6a item 2)", () => {
  const leumi = snap("leumi@2026-11-12");
  it("the records pass", () => expect(checkLineFacts(line(leumi, "leumi-custody-israel"), true)).toEqual([]));
  it("a latest record's maximum says what it bounds; an older record stands as read", () => {
    const { max_per: _p, max_deposit: _d, ...l } = line(leumi, "leumi-custody-israel");
    expect(checkLineFacts(l, true).join()).toMatch(/max_per/);
    expect(checkLineFacts(l, false)).toEqual([]);
  });
  it("a scope read from the house's own sheet cites it, and an unstated scope cites nothing", () => {
    const jerusalem = line(snap("jerusalem@2026-11-04"), "jerusalem-custody-israel");
    expect(jerusalem.max_per).toBe("deposit");
    expect(jerusalem.max_per_source?.strength).toBe("institution");
    expect(checkLineFacts(jerusalem, true)).toEqual([]);
    expect(checkLineFacts({ ...jerusalem, max_per: "unstated" }, true).join()).toMatch(/max_per_source cites/);
    expect(checkLineFacts({ ...jerusalem, max_per_source: { ...defined(jerusalem.max_per_source, "jerusalem.max_per_source is there"), strength: "secondary" } }, true).join()).toMatch(/strength institution/);
  });
  it("a maximum on the deposit stands beside one on each security, and not below it", () => {
    const l = line(leumi, "leumi-custody-israel");
    expect(checkLineFacts({ ...l, max_per: "deposit" }, true).join()).toMatch(/beside a maximum on each security/);
    expect(checkLineFacts({ ...l, max_deposit: { ...defined(l.max_deposit, "l.max_deposit is there"), value: 100 } }, true).join()).toMatch(/below the maximum on each security/);
  });
});

describe("a conversion priced by its size (§3.6a item 3)", () => {
  const fibi = snap("fibi@2026-11-12");
  it("the records pass", () => expect(checkLineFacts(line(fibi, "fibi-fx-conversion-branch"), true)).toEqual([]));
  it("the flat step and the line's flat price say the same", () => {
    const l = line(fibi, "fibi-fx-conversion-branch");
    l.size_tiers![1]!.flat!.value = 4;
    expect(checkLineFacts(l, true).join()).toMatch(/flat_up_to and the flat size step differ/);
  });
  it("steps run from the smallest up, the last open above", () => {
    const l = line(fibi, "fibi-fx-conversion-branch");
    l.size_tiers = [...defined(l.size_tiers, "l.size_tiers is there")].reverse();
    expect(checkLineFacts(l, true).join()).toMatch(/smallest up/);
  });
  it("every recorded step passes the check that a step never raises the price", () => {
    const sized = [snap("ibi@2026-11-12"), snap("discount@2026-11-14"), snap("fibi@2026-11-21"), snap("massad@2026-11-21"), snap("mizrahi-tefahot@2026-11-12"), snap("hapoalim@2026-11-12")].flatMap((s) => s.lines.filter((l) => l.size_tiers));
    expect(sized.length).toBeGreaterThan(4);
    for (const l of sized) expect(checkLineFacts(structuredClone(l), true), l.id).toEqual([]);
  });
  it("a spread step above the line's spread fails", () => {
    const l = line(snap("ibi@2026-11-12"), "ibi-fx-spread");
    l.size_tiers![1]!.rate!.value = 0.8;
    expect(checkLineFacts(l, true).join()).toMatch(/spread of 0.8%, above the line's 0.7%/);
  });
  it("a share off outside 0 to 100 fails", () => {
    const l = line(snap("discount@2026-11-14"), "discount-fx-conversion-direct");
    l.size_tiers![1]!.discount_pct!.value = 120;
    expect(checkLineFacts(l, true).join()).toMatch(/outside 0 to 100/);
  });
  it("a flat step above the line's minimum, or above the line's price at the step's bottom, fails", () => {
    const l = line(fibi, "fibi-fx-conversion-branch");
    l.size_tiers![1]!.flat!.value = 7;
    defined(l.flat_up_to, "l.flat_up_to is there").amount.value = 7;
    expect(checkLineFacts(l, true).join()).toMatch(/flat price 7 is above the line's minimum 6.25/);
    // a line with no minimum: a flat 3 $ from 10 $ is above 0.175% of 10 $
    const { flat_up_to: _f, ...bare } = { ...line(fibi, "fibi-fx-conversion-branch"), min: null };
    expect(checkLineFacts(bare, true).join()).toMatch(/above the line's own price at the step's bottom/);
  });
});

describe("an offset and when a fee is collected (§3.6a items 4 and 6)", () => {
  it("each sits on its kind of line", () => {
    const ibi = snap("ibi@2026-11-12");
    const fee = line(ibi, "ibi-account-fee");
    expect(checkLineFacts(fee, true)).toEqual([]);
    expect(checkLineFacts({ ...fee, base: "trade" }, true).join()).toMatch(/offset belongs/);
    const custody = line(snap("excellence@2026-11-12"), "excellence-custody");
    expect(checkLineFacts({ ...custody, base: "trade" }, true).join()).toMatch(/collection belongs/);
  });
});

describe("a conversion line that converts only on a purchase (§3.6a item 7)", () => {
  const ib = snap("interactive-brokers@2026-11-12");
  const auto = line(ib, "interactive-brokers-fx-auto-conversion");
  it("the record passes: its automatic conversion converts a purchase, and its spot line a sale", () => {
    expect(auto.conversion_side?.only).toBe("buy");
    expect(checkLineFacts(auto, true)).toEqual([]);
    expect(checkSnapshotFacts(ib)).toEqual([]);
  });
  it("sits on a conversion line, and leaves a sale to another conversion line", () => {
    expect(checkLineFacts({ ...auto, base: "trade" }, true).join()).toMatch(/conversion_side belongs/);
    const alone = { ...ib, lines: ib.lines.filter((l) => l.id !== "interactive-brokers-fx-spot") };
    expect(checkSnapshotFacts(alone).join()).toMatch(/no other conversion line converts a sale of foreign_securities/);
    // a recurring plan's line or a line set aside does not convert the sale
    const spot = line(ib, "interactive-brokers-fx-spot");
    const source = auto.conversion_side?.source;
    if (!source) throw new Error("the automatic conversion cites its clause");
    for (const other of [{ ...spot, band: "השקעה קבועה אוטומטית" }, { ...spot, band: "x", not_ranked: { reason_he: "x", source } }])
      expect(checkSnapshotFacts({ ...alone, lines: [...alone.lines, other] }).join(), other.band ?? "").toMatch(/no other conversion line converts a sale/);
  });
});

describe("distribution agreements (§3.6)", () => {
  const oneZero = snap("one-zero@2026-11-12");
  it("the record passes, and holds every report the search found with every fund number each lists", () => {
    expect(checkSnapshotFacts(oneZero)).toEqual([]);
    const da = defined(oneZero.distribution_agreements, "oneZero.distribution_agreements is there");
    expect(da.reports).toHaveLength(13);
    expect(da.reports.reduce((n, r) => n + r.funds.length, 0)).toBe(1767);
    // what a page says of a fund no report names: open, with the rule and the open question
    expect(da.unnamed.rule_ids).toEqual(["BRK-38"]);
    expect(da.unnamed.open_questions).toEqual(["BRK-OQ24"]);
  });
  it("the class stays open for a fund no record names", () => {
    const s = structuredClone(oneZero);
    s.availability = defined(s.availability, "s.availability is there").map((a) => (a.applies_to.includes("mutual_fund_units") ? { ...a, available: true } : a));
    expect(checkSnapshotFacts(s).join()).toMatch(/fund by fund/);
  });
});

describe("a fund's promotion (§3.5)", () => {
  const rec = fundRecord.parse(read<unknown>("funds/1148162@2026-11-14.json"));
  it("the records pass", () => {
    expect(checkFundPromotions(rec)).toEqual([]);
    expect(checkFundPromotions(fundRecord.parse(read<unknown>("funds/1223866@2026-11-14.json")))).toEqual([]);
  });
  it("a promotion lowers the fee, in its unit, for stated days", () => {
    const p = rec.promotions![0]!;
    expect(checkFundPromotions({ ...rec, promotions: [{ ...p, rate: { ...p.rate, value: 0.02 } }] }).join()).toMatch(/below the fee's own/);
    expect(checkFundPromotions({ ...rec, promotions: [{ ...p, rate: { ...p.rate, effective_to: null } }] }).join()).toMatch(/first and last days/);
    expect(checkFundPromotions({ ...rec, promotions: [{ ...p, rate: { ...p.rate, unit: "pct" } }] }).join()).toMatch(/unit/);
  });
});

describe("the averages a house charged (§3.9)", () => {
  const files = readdirSync(join(data, "averages"));
  it("every record parses, named by its id and snapshot", () => {
    expect(files.length).toBe(15);
    for (const f of files) {
      const r = averagesRecord.parse(read<unknown>(`averages/${f}`));
      expect(f).toBe(`${r.id}@${r.snapshot}.json`);
    }
  });
  it("a cell outside the reporting period, or two cells for one band, fail", () => {
    const r = read<{ averages: { rows: { rate: { effective_to: string } }[] } }>(`averages/${String(files[0])}`);
    const moved = structuredClone(r);
    defined(moved.averages.rows[0], "moved.averages.rows[0] is there").rate.effective_to = "2026-12-31";
    expect(averagesRecord.safeParse(moved).success).toBe(false);
    const twice = structuredClone(r);
    twice.averages.rows.push(defined(twice.averages.rows[0], "twice.averages.rows[0] is there"));
    expect(averagesRecord.safeParse(twice).success).toBe(false);
  });
  it("an empty cell without a note fails", () => {
    const r = read<{ averages: { rows: { rate: { value: number | null; notes?: string } }[] } }>(`averages/${String(files[0])}`);
    const empty = structuredClone(r);
    defined(empty.averages.rows[0], "empty.averages.rows[0] is there").rate.value = null;
    delete defined(empty.averages.rows[0], "empty.averages.rows[0] is there").rate.notes;
    expect(averagesRecord.safeParse(empty).success).toBe(false);
    defined(empty.averages.rows[0], "empty.averages.rows[0] is there").rate.notes = "The sheet leaves this cell empty.";
    expect(averagesRecord.safeParse(empty).success).toBe(true);
  });
  it("two bands of one column that overlap fail", () => {
    type Row = { fee: string; securities: string; band: { text_he: string; above_thousands_nis: number | null; up_to_thousands_nis: number | null } };
    const r = read<{ averages: { rows: Row[] } }>(`averages/${String(files[0])}`);
    const first = defined(r.averages.rows[0], "r.averages.rows[0] is there");
    const overlap = structuredClone(r);
    const other = defined(overlap.averages.rows.find((x) => x.fee === first.fee && x.securities === first.securities && x.band.text_he !== first.band.text_he), "overlap.averages.rows.find((x) => x.fee === first.fee && x.securiti... is there");
    other.band = { ...first.band, text_he: `${first.band.text_he} (planted)` };
    const parsed = averagesRecord.safeParse(overlap);
    expect(parsed.success).toBe(false);
    expect(JSON.stringify(parsed.error?.issues)).toMatch(/overlaps/);
  });
});

describe("the citations of the price-list facts (2026-11-14)", () => {
  it("each step of the six banks' small conversions cites its own bank's record", () => {
    const own: Record<string, string> = { "discount@2026-11-14": "BRK-86", "mercantile@2026-11-12": "BRK-86", "fibi@2026-11-21": "BRK-68", "massad@2026-11-21": "BRK-68", "mizrahi-tefahot@2026-11-12": "BRK-85", "hapoalim@2026-11-12": "BRK-84" };
    for (const [name, id] of Object.entries(own))
      for (const l of snap(name).lines)
        for (const t of l.size_tiers ?? []) for (const v of [t.up_to, t.discount_pct, t.flat, t.rate]) if (v) expect(v.rule_ids, `${name} ${l.id}`).toContain(id);
  });
});
