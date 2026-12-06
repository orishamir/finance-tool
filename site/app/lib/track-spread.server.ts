// The track guide's chart data (method F-135), built at build time from the latest Gemel-Net file as the site reads it (a track its
// company's terms close to new members is left out, D51; the pipeline already drops a track not open to the general public): for each
// product the chart offers, the tracks of each of its names, with no track whose fund is, or may be, outside the investment-tracks
// circular (CAT-19 s.2, the readings' `outside_circular`), no self-directed (IRA) fund and no track defined by religious law (D113), each
// with its company's name as the site calls it and its amounts compacted against one template per product. A track whose share cannot be
// computed is dropped on the page (`spreadView`). Server-only.
import { isReligiousLaw, type CmaPeriodFile } from "@finance-tool/schema";
import { trackListName } from "@finance-tool/engine";
import { cmaTracksOf, latestCmaFile, today } from "./data.server";
import { shortCompanyName } from "./track-browser.server";
import { compactHoldings, holdingsTemplate } from "./track-exposure";
import { isSpreadName, SPREAD_PRODUCTS, type SpreadName, type SpreadProductData, type SpreadRow, type TrackSpreadData } from "./track-spread";

export function trackSpreadData(): TrackSpreadData {
  const file = latestCmaFile("gemelnet");
  return file ? spreadDataOf(file, today()) : { products: [] };
}

/** The chart data over one Gemel-Net file as the site reads it (`openTracksOf`), on the day `t`. */
export function spreadDataOf(file: CmaPeriodFile, t: string): TrackSpreadData {
  const holdingsOf = new Map(file.funds.flatMap((f) => (f.holdings ? [[f.fund_id, f.holdings] as const] : [])));
  const legalName = new Map(file.funds.map((f) => [f.managing_corporation.legal_id, f.managing_corporation.name.trim()]));
  const companyName = new Map([...legalName].map(([id, name]) => [id, shortCompanyName(id, name)]));
  const tracks = cmaTracksOf(file).filter((x) => x.inTracksCircular && !x.selfDirected && !isReligiousLaw(x.name, x.subSpecialization) && holdingsOf.has(x.fundId));
  const products = SPREAD_PRODUCTS.flatMap((id): readonly SpreadProductData[] => {
    const list = tracks.filter((x) => x.wrapperId === id);
    const period = list[0]?.reportPeriod;
    const template = period !== undefined && period !== "" ? holdingsTemplate(list.map((x) => holdingsOf.get(x.fundId)), period, t) : null;
    if ((period === undefined || period === "") || !template) return [];
    const names: Partial<Record<SpreadName, SpreadRow[]>> = {};
    for (const x of list) {
      const name = trackListName(x.subSpecialization, x.name);
      const h = compactHoldings(holdingsOf.get(x.fundId), template);
      if (!isSpreadName(name) || !h) continue;
      (names[name] ??= []).push({ f: x.fundId, c: companyName.get(x.companyId) ?? x.companyName, n: x.name, h });
    }
    return [{ id, period, template, names }];
  });
  return { products };
}
