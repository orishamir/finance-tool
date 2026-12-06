// The track browser's data, built at build time (D54): for each of the six products that have regulator tracks, every
// company's tracks with the two fee averages, the amounts the exposure shares are computed from, and the two average annual
// yields, compacted against one template per product (as the company page does). Server-only.
import { loadCma, loadCmaFees, loadCmaHoldings, loadCmaYields, loadWrappers, today } from "./data.server";
import { brandOfPage } from "./brands.server";
import { loadInstitutionRegistry } from "./institutions.server";
import { compactHoldings, holdingsTemplate } from "./track-exposure";
import { defaultProduct, trackProductIds, type TbData, type TbProduct, type TbRow } from "./track-browser";
import { cmaFeeValue, compactFee, feeYear, staleCma, type SiteValue } from "./value";
import type { ValueObject } from "@finance-tool/schema";
import { withoutLtd } from "./company-name";
import { cmaAbout } from "../copy";
import { fmt } from "./format";
import { SELF_DIRECTED_PRODUCTS } from "./self-directed";
import { defined } from "@finance-tool/schema";

// the six products and the default are in lib/track-browser.ts (the guides read them too)
export { defaultProduct, trackProductIds };

/** The name the site calls a company by: its brand's, else the company registry's, else the regulator's name without the legal suffix.
 *  The tracks page, the companies list and a company's page all call it so. */
export function shortCompanyName(id: string, legalName: string): string {
  const brand = brandOfPage(id);
  if (brand) return brand.name;
  const registered = loadInstitutionRegistry().find((r) => r.cma_legal_id === id);
  if (registered) return registered.name_he;
  return withoutLtd(legalName);
}

/**
 * A product's fee template: the first track's average that holds a number (else the first), with the yearly stale rule and its head line
 * for the sheet, which names the fee's calendar year (CAT-36). Every track's fee is expanded from it (`expandFee`) and keeps that line;
 * the track page builds its two fees with it from the track's own.
 */
export function feeTemplate(list: readonly ValueObject[], today: string, about: (year: string) => string): SiteValue {
  const v = cmaFeeValue(list.find((b) => b.value !== null) ?? defined(list[0], "list[0] is there"), today);
  const year = feeYear(v);
  return year !== null && year !== "" ? { ...v, about: about(year) } : v;
}

/** `companyId`: one company's tracks only (its page); the figures' templates are then built over its tracks, and its
 *  tracks of a type the site has no product page for (מרכזית לפיצויים, מטרה אחרת) are products too, named by the regulator's type. */
export function buildTrackBrowser(companyId?: string): TbData {
  const cma = loadCma();
  const feesOf = loadCmaFees();
  const holdingsOf = loadCmaHoldings();
  const yieldsOf = loadCmaYields();
  const t = today();
  const wrappers = loadWrappers();

  const companyIds: string[] = [];
  const own = (x: (typeof cma.tracks)[number]): boolean => (companyId === undefined || companyId === "") || x.companyId === companyId;
  // a self-directed (IRA) fund is a product of its own, with its own guide and cap (lib/self-directed.ts), on the tracks page and on a
  // company's page alike: its regulator type's list, range and count leave it out (method F-100)
  const selfDirected = (id: string): boolean => (SELF_DIRECTED_PRODUCTS as readonly string[]).includes(id);
  const kinds = [
    ...trackProductIds.map((id) => ({ id, page: true, of: (x: (typeof cma.tracks)[number]) => (selfDirected(id) ? x.selfDirected === id : x.wrapperId === id && !x.selfDirected) })),
    ...(companyId !== undefined && companyId !== "" ? [...new Set(cma.tracks.filter((x) => own(x) && !x.wrapperId).map((x) => x.classification))].map((c) => ({ id: c, page: false, of: (x: (typeof cma.tracks)[number]) => !x.wrapperId && x.classification === c })) : []),
  ];
  const products: TbProduct[] = kinds.flatMap(({ id, page, of }) => {
    const list = cma.tracks.filter((x) => of(x) && own(x));
    if (list.length === 0) return [];
    const period = defined(list[0], "list[0] is there").reportPeriod;
    const balances = list.map((x) => defined(feesOf.get(x.fundId), "feesOf.get(x.fundId) is there").balance);
    const deposits = list.map((x) => defined(feesOf.get(x.fundId), "feesOf.get(x.fundId) is there").deposit);
    const balance = feeTemplate(balances, t, cmaAbout.avg_annual_management_fee);
    const deposit = feeTemplate(deposits, t, cmaAbout.avg_deposit_fee);
    const holdings = holdingsTemplate(list.map((x) => holdingsOf.get(x.fundId)), period, t);
    const stale = staleCma(period, t);
    const month = fmt.period(period);
    const yieldTemplate = (pick: (y: NonNullable<ReturnType<typeof yieldsOf.get>>) => SiteValue, about: (period: string) => string): SiteValue | null => {
      const all = list.map((x) => yieldsOf.get(x.fundId)).filter((y): y is NonNullable<typeof y> => Boolean(y));
      const first = all.find((y) => pick(y).value !== null) ?? all[0];
      return first ? { ...pick(first), stale, about: about(month) } : null;
    };
    const y3 = yieldTemplate((y) => y.avg_annual_yield_3y, cmaAbout.avg_annual_yield_3y);
    const y5 = yieldTemplate((y) => y.avg_annual_yield_5y, cmaAbout.avg_annual_yield_5y);
    const rows: TbRow[] = list.map((x, i) => {
      if (!companyIds.includes(x.companyId)) companyIds.push(x.companyId);
      // a self-managed (IRA) fund: each member directs its money (IRA-01), and the file reports 0 in its yields
      const ira = Boolean(x.selfDirected);
      const y = ira ? undefined : yieldsOf.get(x.fundId);
      return {
        f: x.fundId,
        c: companyIds.indexOf(x.companyId),
        n: x.name,
        sub: x.subSpecialization,
        sp: x.specialization,
        inc: x.inception,
        b: compactFee(defined(balances[i], "balances[i] is there"), balance),
        d: compactFee(defined(deposits[i], "deposits[i] is there"), deposit),
        h: compactHoldings(holdingsOf.get(x.fundId), holdings),
        y3: y && y3 ? compactFee(y.avg_annual_yield_3y, y3) : null,
        y5: y && y5 ? compactFee(y.avg_annual_yield_5y, y5) : null,
        ...(ira ? { s: 1 as const } : {}),
        ...(x.joiningOpen !== null && x.joiningOpen !== "" ? { jo: x.joiningOpen } : {}),
      };
    });
    const wrapper = wrappers.find((w) => w.id === id);
    return [{ id, name: wrapper?.names.he[0] ?? defined(list[0], "list[0] is there").classification, ...(page ? {} : { noPage: true as const }), dataset: defined(list[0], "list[0] is there").dataset, period, templates: { balance, deposit, holdings, y3, y5 }, rows }];
  });

  const companies = companyIds.map((id) => {
    const c = defined(cma.companies.find((x) => x.id === id), "cma.companies.find((x) => x.id === id) is there");
    return { id, name: shortCompanyName(id, c.name), fullName: c.name };
  });
  const firstBalance = products.find((p) => feeYear(p.templates.balance))?.templates.balance;
  const year = firstBalance ? feeYear(firstBalance) : null;
  return { today: t, reportPeriod: cma.periodValue.value as string, feeYear: firstBalance && year ? { ...withoutAbout(firstBalance), value: year, unit: "text", notes: "" } : null, period: cma.periodValue, companies, products };
}

/** A value with its head line taken off, for a value built from it that is something else (the fee's year). */
function withoutAbout(v: SiteValue): SiteValue {
  const { about: _about, ...rest } = v;
  return rest;
}

/** Every rule id any value of the products' templates names: the sheets open on them, so the page's loader ships these rules. */
export function templateRuleIds(data: TbData): ReadonlySet<string> {
  const out = new Set<string>();
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) for (const v of x) walk(v);
    else if (x && typeof x === "object") {
      for (const [k, v] of Object.entries(x)) {
        if (k === "rule_ids" && Array.isArray(v)) {
          for (const id of v) if (typeof id === "string") out.add(id);
        } else walk(v);
      }
    }
  };
  for (const p of data.products) walk(p.templates);
  return out;
}
