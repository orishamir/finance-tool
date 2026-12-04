// F-92 (e): the version of the index a collected fund measures itself against, read from its printed index returns beside a record whose
// own document names the net version. Each condition of the method, and each way it is not met.
import { describe, expect, it } from "vitest";
import { comparedGapOf, gapVersionOf, indexVersionsRead, versionAgainstNet, withIndexVersionsRead, printedDecimals, VERSION_MIN_YEARS, versionTolerance } from "../src/index.ts";

const ys = (pairs: [number, number][]) => pairs.map(([year, tracking_pct]) => ({ year, tracking_pct, fund_pct: tracking_pct - 0.1 }));
const NET = ys([[2021, 28.16], [2022, -18.51], [2023, 25.67], [2024, 24.5], [2025, 17.43]]);
const source = { url: "https://example.org/prospectus.pdf", title: "prospectus", publisher: "manager", strength: "institution" as const };

type Bench = { dividends: "net" | "gross" | "unstated"; source?: typeof source; page?: number; name?: string };
const rec = (id: string, years: ReturnType<typeof ys>, benchmark: Bench, more: { exposure_id?: string; currency?: string; hedged?: boolean } = {}) =>
  ({ id, manager: `manager of ${id}`, exposure_id: more.exposure_id ?? "index-sp500", currency: more.currency ?? "USD", ...(more.hedged ? { hedged: true } : {}), tracking_record: { years, years_printed: years.map((y) => y.year), source, page: 1, checked: "2026-12-04", benchmark: { name: "S&P 500", ...benchmark } } }) as never;
const shifted = (by: number[]) => ys(NET.map((y, i) => [y.year, Math.round((y.tracking_pct + (by[i] ?? 0)) * 100) / 100] as [number, number]));

describe("versionAgainstNet: one record beside one documented net record (F-92 (e))", () => {
  it("net: the printed return equals the documented net one within a hundredth in every shared year", () => {
    expect(versionAgainstNet(NET, NET, true)).toEqual({ version: "net", years: 5 });
    expect(versionAgainstNet(shifted([0.01, -0.01, 0, 0.01, 0]), NET, true)).toEqual({ version: "net", years: 5 });
    // with no rule on the index's versions, net still holds: returns equal to a documented net version's are that version's
    expect(versionAgainstNet(NET, NET, false)).toEqual({ version: "net", years: 5 });
  });
  it("gross: above it by more than the tolerance in every shared year, and only where the index's own rule proves price ≤ net ≤ gross", () => {
    expect(versionAgainstNet(shifted([0.55, 0.4, 0.62, 0.52, 0.45]), NET, true)).toEqual({ version: "gross", years: 5 });
    expect(versionAgainstNet(shifted([0.55, 0.4, 0.62, 0.52, 0.45]), NET, false)).toBeNull();
  });
  it("neither: equal in some years and above in others, below in any, or a difference between the tolerance and above it", () => {
    expect(versionAgainstNet(shifted([0.5, 0, 0.5, 0.5, 0.5]), NET, true)).toBeNull();
    expect(versionAgainstNet(shifted([0.5, 0.5, -0.3, 0.5, 0.5]), NET, true)).toBeNull();
    expect(versionAgainstNet(shifted([-0.4, -0.4, -0.4, -0.4, -0.4]), NET, true)).toBeNull();
    // between two-decimal figures a hundredth is equal, two are neither equal nor, in every year, above
    expect(versionTolerance(2, 2)).toBeCloseTo(0.01, 12);
    expect(versionAgainstNet(shifted([0.02, 0, 0, 0, 0]), NET, true)).toBeNull();
  });
  it("the tolerance is each side's rounding: two decimals beside tenths is 0.055, so a net fund's 28.13, −18.47, 25.64 beside 28.1, −18.5, 25.6 is net, never gross", () => {
    expect(printedDecimals(ys([[2021, 28.1], [2022, -18.5], [2023, 25.6]]))).toBe(1);
    expect(printedDecimals(ys([[2021, 28.1], [2022, -18.47], [2023, 25]]))).toBe(2);
    expect(versionTolerance(2, 1)).toBeCloseTo(0.055, 12);
    const tenths = ys([[2021, 28.1], [2022, -18.5], [2023, 25.6]]);
    expect(versionAgainstNet(ys([[2021, 28.13], [2022, -18.47], [2023, 25.64]]), tenths, true)).toEqual({ version: "net", years: 3 });
    // beside a record printing two decimals, the same gaps are beyond both roundings in every year: gross
    expect(versionAgainstNet(ys([[2021, 28.13], [2022, -18.47], [2023, 25.64]]), ys([[2021, 28.1], [2022, -18.5], [2023, 25.61]]), true)).toEqual({ version: "gross", years: 3 });
    // a gross fund is above by far more than either rounding
    expect(versionAgainstNet(ys([[2021, 28.71], [2022, -18.11], [2023, 26.29]]), tenths, true)).toEqual({ version: "gross", years: 3 });
  });
  it("neither with fewer than three shared full years, however they compare", () => {
    expect(VERSION_MIN_YEARS).toBe(3);
    expect(versionAgainstNet(NET.slice(0, 2), NET, true)).toBeNull();
    expect(versionAgainstNet(shifted([0.5, 0.5, 0.5, 0.5, 0.5]).slice(3), NET, true)).toBeNull();
    // only shared years count: three of the record's years outside the documented one's leave two shared
    expect(versionAgainstNet(ys([[2016, 11], [2017, 21], [2018, -4], [2024, 24.5], [2025, 17.43]]), NET, true)).toBeNull();
    expect(versionAgainstNet(NET.slice(0, 3), NET, true)).toEqual({ version: "net", years: 3 });
  });
});

describe("indexVersionsRead: over the records (F-92 (e) condition 1)", () => {
  const cspx = rec("cspx", NET, { dividends: "net", source, page: 33 });
  it("reads an unstated record beside a documented net record on the same index in the same currency, citing the index's rule", () => {
    const read = indexVersionsRead([cspx, rec("a", shifted([0.5, 0.4, 0.6, 0.5, 0.4]), { dividends: "unstated" }), rec("b", NET, { dividends: "unstated" })]);
    expect(read.get("a")).toEqual({ dividends: "gross", rule_ids: ["ETF-40"], from: ["cspx"], years: 5, source, page: 33, manager: "manager of cspx", checked: "2026-12-04" });
    expect(read.get("b")).toMatchObject({ dividends: "net", rule_ids: [], from: ["cspx"], years: 5 });
    expect(read.has("cspx")).toBe(false);
  });
  it("sets it beside no record of another index or currency, none whose net version names no document, and none whose version was itself read", () => {
    const fund = rec("a", NET, { dividends: "unstated" });
    expect(indexVersionsRead([rec("w", NET, { dividends: "net", source }, { exposure_id: "index-msci-world" }), fund]).size).toBe(0);
    expect(indexVersionsRead([rec("n", NET, { dividends: "net", source }, { currency: "NIS" }), fund]).size).toBe(0);
    expect(indexVersionsRead([rec("u", NET, { dividends: "net" }), fund]).size).toBe(0);
    expect(indexVersionsRead([rec("g", NET, { dividends: "gross", source }), fund]).size).toBe(0);
    expect(indexVersionsRead([rec("p", NET, { dividends: "net", page: 2 }), fund]).get("a")?.dividends).toBe("net");
    // a record read net is not a documented one: an unstated record beside it alone stays unstated
    const readNet = withIndexVersionsRead([cspx, rec("b", NET, { dividends: "unstated" })]).filter((r: { id: string }) => r.id === "b");
    expect(indexVersionsRead([...readNet, fund]).size).toBe(0);
  });
  it("sets a fund beside records hedged as it is only, and reads no series whose name marks another than the provider's versions", () => {
    const fund = rec("a", NET, { dividends: "unstated" });
    expect(indexVersionsRead([rec("h", NET, { dividends: "net", source }, { hedged: true }), fund]).size).toBe(0);
    expect(indexVersionsRead([rec("h", NET, { dividends: "net", source }, { hedged: true }), rec("a", NET, { dividends: "unstated" }, { hedged: true })]).get("a")?.dividends).toBe("net");
    expect(indexVersionsRead([rec("l", NET, { dividends: "net", source, name: "S&P 500 Local Currency" }), fund]).size).toBe(0);
    expect(indexVersionsRead([cspx, rec("a", NET, { dividends: "unstated", name: "S&P 500 Hedged to EUR" })]).size).toBe(0);
  });
  it("stands where one documented record answers and none answers otherwise; two that answer apart leave it unstated", () => {
    const coarse = rec("coarse", ys(NET.map((y) => [y.year, Math.round(y.tracking_pct * 10) / 10] as [number, number])), { dividends: "net", source });
    // the coarse record's returns, printed to a tenth, are equal within its rounding too: both answer net
    expect(indexVersionsRead([cspx, coarse, rec("a", NET, { dividends: "unstated" })]).get("a")).toMatchObject({ dividends: "net", rule_ids: [], from: ["coarse", "cspx"], years: 5 });
    const other = rec("other", shifted([-0.5, -0.5, -0.5, -0.5, -0.5]), { dividends: "net", source });
    expect(indexVersionsRead([cspx, other, rec("a", NET, { dividends: "unstated" })]).size).toBe(0);
  });
  it("links the document of the record that shares the most years with it, and says those years: its benchmark's own, else its report's at the benchmark's page", () => {
    const short = rec("short", NET.slice(2), { dividends: "net", source: { ...source, url: "https://example.org/short.pdf" } });
    const long = rec("long", NET, { dividends: "net", page: 7 });
    const read = indexVersionsRead([short, long, rec("a", NET, { dividends: "unstated" })]).get("a");
    expect(read).toMatchObject({ from: ["long", "short"], years: 5, page: 7 });
    expect(read?.source.url).toBe(source.url);
  });
  it("on an index with no rule on its versions, net may be read, as on any index citing none, and gross may not", () => {
    const n = rec("n", NET, { dividends: "net", source }, { exposure_id: "index-nasdaq100" });
    expect(indexVersionsRead([n, rec("a", NET, { dividends: "unstated" }, { exposure_id: "index-nasdaq100" })]).get("a")).toEqual({ dividends: "net", rule_ids: [], from: ["n"], years: 5, source, manager: "manager of n", checked: "2026-12-04" });
    expect(indexVersionsRead([n, rec("a", shifted([0.5, 0.5, 0.5, 0.5, 0.5]), { dividends: "unstated" }, { exposure_id: "index-nasdaq100" })]).size).toBe(0);
  });
  it("the gap of a record read takes the version read, settled, and says it was read; a typed fund's gap never is", () => {
    const [, a] = withIndexVersionsRead([cspx, rec("a", shifted([0.5, 0.4, 0.6, 0.5, 0.4]), { dividends: "unstated" })]);
    expect(comparedGapOf(a as never)).toMatchObject({ kind: "years", benchmark: "gross", said: true, read: { rule_ids: ["ETF-40"], from: ["cspx"] } });
    expect(gapVersionOf("unstated", { dividends: "net", rule_ids: [], from: ["x"] })).toEqual({ benchmark: "net", said: true, read: { rule_ids: [], from: ["x"] } });
    // a stated version is the documents', whatever a read field says
    expect(gapVersionOf("net", { dividends: "gross", rule_ids: ["ETF-40"], from: ["x"] })).toEqual({ benchmark: "net", said: true });
  });
});
