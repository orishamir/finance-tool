// F-135 over the regulator's 2026-10 Gemel-Net file through the site's own selection of tracks (`spreadDataOf`) and the chart's view of
// one name (`spreadView`): the worked example of docs/method.md, the site's split of "אשראי ואג"ח", and one track of each kind the
// method leaves out, each a track that would otherwise stand in a name the chart offers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cmaPeriodFile } from "@finance-tool/schema";
import { openTracksOf } from "./data.server";
import { spreadDataOf } from "./track-spread.server";
import { spreadView, type SpreadName, type SpreadProduct } from "./track-spread";

const stored = cmaPeriodFile.parse(JSON.parse(readFileSync(new URL("../../../data/cma/gemelnet@2026-10.json", import.meta.url), "utf8")));
const data = spreadDataOf(openTracksOf(stored), "2026-11-20");
const productOf = (id: SpreadProduct) => {
  const p = data.products.find((x) => x.id === id);
  if (!p) throw new Error(`the 2026-10 file has tracks of ${id}`);
  return p;
};
const ids = (id: SpreadProduct, name: SpreadName) => (productOf(id).names[name] ?? []).map((r) => r.f);
const everyId = data.products.flatMap((p) => Object.values(p.names).flatMap((rows) => (rows ?? []).map((r) => r.f)));
const fund = (id: number) => {
  const f = stored.funds.find((x) => x.fund_id === id);
  if (!f) throw new Error(`fund ${id} is in the 2026-10 file`);
  return f;
};

describe("F-135 over the 2026-10 file", () => {
  it("is 38.1% to 99.5% over the 11 kupat gemel lehashkaa tracks named משולב סחיר, of 11 companies, Ayalon's 15979 lowest and Meitav's 15349 highest", () => {
    const view = spreadView(productOf("kupat-gemel-lehashkaa"), "משולב סחיר", "2026-11-20");
    if (!view) throw new Error("the kupat gemel lehashkaa has tracks named משולב סחיר with a share");
    expect(view.count.value).toBe(11);
    expect(view.companies.value).toBe(11);
    expect(view.oneEach).toBe(true);
    expect(Number(view.lowShare.value)).toBeCloseTo(38.1, 1);
    expect(Number(view.highShare.value)).toBeCloseTo(99.5, 1);
    expect(view.low.id).toBe("15979");
    expect(view.high.id).toBe("15349");
  });

  it("splits the kind אשראי ואג\"ח by the track's name: 11 plain and 12 with stocks in the kupat gemel lehashkaa", () => {
    expect(ids("kupat-gemel-lehashkaa", 'אשראי ואג"ח')).toHaveLength(11);
    expect(ids("kupat-gemel-lehashkaa", 'אשראי ואג"ח עם מניות')).toHaveLength(12);
  });

  it("leaves out a track its company's terms close (923), a self-directed fund (1487) and a sick-pay fund (857)", () => {
    // each would otherwise stand in "כללי" of its product: the regulator's kind, with amounts to compute a share from
    for (const id of [923, 1487, 857]) {
      expect(fund(id).sub_specialization.trim(), `${id}`).toBe("כללי");
      expect(fund(id).holdings?.total_assets.value, `${id}`).toBeGreaterThan(0);
    }
    for (const id of [923, 1487, 857]) expect(everyId, `${id}`).not.toContain(id);
  });

  it("leaves out every track whose fund is, or may be, outside the tracks circular, so the provident funds for annuity have no כללי", () => {
    const outside = stored.funds.filter((f) => f.outside_circular).map((f) => f.fund_id);
    expect(outside).toEqual(expect.arrayContaining([119, 260, 263, 857, 872, 1008, 1161]));
    for (const id of outside) expect(everyId, `${id}`).not.toContain(id);
    expect(productOf("provident-for-annuity").names["כללי"]).toBeUndefined();
  });
});
