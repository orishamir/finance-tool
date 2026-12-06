// Screen 4: the company page (design-spec 5 as redrawn; flows 6.11): every track the company
// runs, grouped by the regulator's product type, same-name tracks grouped, the fee-pending note, the paste card.
// What the company offers is the tracks page's list over
// this company alone (components/tracks/company-browser.tsx): its products, funds and securities account are chips, "כל המוצרים" first.
import { defined } from "@finance-tool/schema";
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { useHash } from "../lib/address";
import { hashId } from "../lib/address-hash";
import { inBackground } from "../lib/background";
import { companyPath } from "../lib/site-paths";
import { useLoaderData, useLocation, useNavigate } from "react-router";
import { keepDataOnSamePath } from "../lib/revalidate";
import type { Route } from "./+types/company";
import { brands as brandsCopy, catalogue, companies as companiesCopy, company as copy, companyPage as w, pagePreview, r4catalogue } from "../copy";
import { pageMeta } from "../lib/page-meta";
import { fmt } from "../lib/format";
import { InstitutionPage } from "../components/decoder/institutions/page";
import { BrandFundList } from "../components/decoder/brand-funds";
import { BrokerageGroupCard } from "../components/decoder/institutions/brokerage-card";
import { loadTermsCode } from "../components/decoder/institutions/terms-code";
import { Num, NumAfter, OwnCompanyPage, StaleSaid } from "../components/provenance";
import { PageShell } from "../components/shell";
import { CompanyTracks } from "../components/tracks/company-browser";
import { CapLead, ChildFeeWords, type ProductCaps } from "../components/tracks/list";
import { assetsText, buildProductView, CHILD_SAVINGS, feeRangeOf, tracksPhrase, type ProductView, type TbData } from "../lib/track-browser";
import { Callout, Card, Disclosure, FeeWordsNote, TariffDate, When, gershayim, MixedName } from "../components/kit";
import { CompanyTemplate, type CompanyPart } from "../components/company/template";
import { Overview, OverviewTable, type OverviewHeads, type OverviewTableRow } from "../components/company/overview";
import { MoreDocs, ProductDocs, docCount } from "../components/company/docs";
import { accountSections } from "../components/decoder/institutions/sections";
import { accountOf, hasFees, type TariffCardData } from "../components/decoder/institutions/types";
import { addressId, capsFromAge, currentEntry, entryIds, splitDocGroups } from "../lib/company-page";
import { companyTermsAnchor } from "../lib/scope";
import { labelRules } from "../lib/label-rests";
import type { SiteValue } from "../lib/value";
import type { RuleRecord } from "@finance-tool/schema";
import type { PointedShipment } from "../lib/data.server";

/** The rules a page holds in full and what it ships of those their cards point at (`pointedShipment`). */
type HeldRules = { readonly rules: Readonly<Record<string, RuleRecord>> } & PointedShipment;

/**
 * The order of a company page's products, by how often a reader comes for them: its tracks' products in
 * `classificationOrder`, then its funds and securities account in `extraOrder` (since the tracks are one list, so they come
 * first); a product not named comes after those named.
 */
const extraOrder = ["funds-tracking", "brokerage", "funds-money-market"];
const classificationOrder = ["קופת גמל להשקעה", "קרנות השתלמות", "תגמולים ואישית לפיצויים", "קופת גמל להשקעה - חסכון לילד", "קרנות חדשות", "קרנות כלליות", "מרכזית לפיצויים", "מטרה אחרת"];

/**
 * What a house's page says beside its prices (D57): its advertising against its binding documents and its group
 * prices. Read here, for the page alone: the site's calculations never read them (site/app/lib stays blind to both).
 */
async function houseNotes(id: string) {
  const { latestSnapshots } = await import("../lib/institutions.server");
  const snap = latestSnapshots().find((s) => s.id === id);
  return { advertising: snap?.advertising ?? [], groups: snap?.groups ?? null };
}

/**
 * The house's price list split into its head and its fees (`accountOf`): its terms where its latest list fills a deal, with the data their
 * read-only fees draw on the first view but the rules and records the page holds already (`page`, its provenance's); else its table.
 */
async function houseAccount(id: string, tariff: TariffCardData, page: HeldRules) {
  const { houseTermsData } = await import("../lib/fees.server");
  const { loadRules, pointedShipment, today } = await import("../lib/data.server");
  const { valueRuleIds } = await import("../lib/page-rules.server");
  const account = accountOf(tariff, houseTermsData(id, today(), { rules: new Set(Object.keys(page.rules)), pointed: new Set(Object.keys(page.pointed)) }));
  // the terms' code is a script of its own, in before the render so the pre-rendered page holds them
  if (account.fees.kind === "terms") await loadTermsCode();
  // the rules the account's figures name that neither the page nor the account's own data holds (its fee kinds' caps): the page ships
  // them, so every chip in those figures' sheets opens
  const all = loadRules();
  const own = account.fees.kind === "terms" ? new Set([...account.fees.terms.data.rules, ...(account.fees.terms.data.pointed ?? [])].map((r) => r.id)) : new Set<string>();
  const added = valueRuleIds(account).filter((r) => all[r] && !page.rules[r] && !page.pointed[r] && !own.has(r));
  if (added.length === 0) return { account, page };
  const rules = { ...page.rules, ...Object.fromEntries(added.flatMap((r) => (all[r] ? [[r, all[r]] as const] : []))) };
  return { account, page: { rules, ...pointedShipment(rules, all) } };
}

export async function loader({ params }: Route.LoaderArgs) {
  const { loadCma, loadRules, loadTerms, loadWrappers, today } = await import("../lib/data.server");
  const { institutionCompanies, loadCatalog, seenValue, seenWhere } = await import("../lib/instruments.server");
  const cma = loadCma();
  // D33: a brand's every address shows its one page: the managing company's tracks, the funds, the brokerage account
  const { brandOfPage, brandFunds } = await import("../lib/brands.server");
  const { buildTrackBrowser, shortCompanyName, templateRuleIds } = await import("../lib/track-browser.server");
  const brand = brandOfPage(params.id) ?? null;
  const companyId = brand ? brand.cmaId : params.id;
  const company = companyId !== null && companyId !== "" ? cma.companies.find((c) => c.id === companyId) : undefined;
  if (!company && !brand) {
    // the id is not a managing company: a bank or broker of the fee snapshots or deposit records (flows 15.4)
    const { buildInstitution } = await import("../lib/institutions.server");
    const institution = buildInstitution(params.id);
    if (!institution) throw new Response("Not found", { status: 404 });
    const { tariff, ...rest } = institution;
    const house = tariff ? await houseAccount(params.id, tariff, institution) : null;
    const account = house?.account ?? null;
    return { kind: "institution" as const, institution: { ...rest, ...house?.page, tariff: account?.tariff ?? null }, fees: account?.fees ?? null, notes: await houseNotes(params.id) };
  }
  const wrapperCaps = new Map<string, { readonly balance: SiteValue | null; readonly deposit: SiteValue | null }>(
    loadWrappers()
      .filter((w) => w.fee_caps?.balance || w.fee_caps?.deposit)
      .map((w) => [w.id, { balance: (w.fee_caps?.balance?.value != null ? w.fee_caps.balance : null) as SiteValue | null, deposit: (w.fee_caps?.deposit?.value != null ? w.fee_caps.deposit : null) as SiteValue | null }]),
  );
  const terms = loadTerms();
  const t = today();
  // every track the company runs: the tracks page's data over this company, its products in the founder's order
  const tracks = cma.tracks.filter((x) => x.companyId === company?.id);
  // a self-directed (IRA) product stands after its regulator type's product (the sort keeps the browser's order between the two)
  const rank = (id: string): number => classificationOrder.indexOf(tracks.find((x) => x.selfDirected === id || (x.wrapperId === id && !x.selfDirected) || (!x.wrapperId && x.classification === id))?.classification ?? "") + 1 || 99;
  const tb = company ? buildTrackBrowser(company.id) : null;
  // a brand with no managing company (funds and an account only) has no tracks: its list holds those alone
  const browser: TbData = tb ? { ...tb, products: [...tb.products].toSorted((a, b) => rank(a.id) - rank(b.id)) } : { today: t, reportPeriod: String(cma.periodValue.value), feeYear: null, period: cma.periodValue, companies: [], products: [] };
  // the product's legal caps (its wrapper record's fee_caps, sourced to the regulations), for the line under its list
  // and, where they bind only from an age, that age as its rule's figure (CAPS_FROM_AGE)
  const capsRules = loadRules();
  const caps = Object.fromEntries(
    browser.products.map((p) => {
      const c = wrapperCaps.get(p.id);
      const from = capsFromAge(capsRules, p.id, t)?.age;
      return [p.id, c ? { ...c, ...(from ? { from } : {}) } : null];
    }),
  );
  // the catalogue: this company's entries (data/catalog/), found through the tracks they name
  const catalog = loadCatalog();
  const owner = institutionCompanies(catalog, cma.tracks);
  const mine = company ? catalog.filter((c) => owner.get(c.institution) === company.id) : [];
  const defaultIds = mine.filter((c) => c.default_at_joining).flatMap((c) => c.maps_to.track_ids);
  const unassigned = mine
    .filter((c) => c.status === "not-catalogued-yet")
    .map((c) => ({ id: c.id, names: c.names.he, where: seenWhere(c), seen: seenValue(c) }));
  // what the site found in the company's own documents (D30): the records that cite them, by topic, with their cards' data
  const { brokeragePart, companyTermGroups, registryIdsOfPage } = await import("../lib/institutions.server");
  const { valueRuleIds } = await import("../lib/page-rules.server");
  const { loadChecklistRows, pointedShipment } = await import("../lib/data.server");
  const { topicName } = await import("../copy");
  const allRules = loadRules();
  const pageId = brand?.page ?? defined(company, "company is there").id;
  const registryIds = registryIdsOfPage(pageId);
  const termGroups = companyTermGroups(registryIds, allRules, topicName);
  const brokerage = brand?.brokerId ? brokeragePart(brand.brokerId) : null;
  const funds = brand ? brandFunds(brand) : [];
  // the rules the funds' label sheets name (the label set's own, as on the index page)
  const labelRuleIds = [...new Set(funds.flatMap((g) => g.funds.flatMap((f) => f.labels.flatMap(labelRules))))].filter((id) => allRules[id]);
  // the glossary cards behind the track list's "?" (the fee and exposure heads) and the fund lists' fees, with the rules they cite
  const { HELP_TERMS } = await import("../lib/track-browser");
  const helpNames = new Set<string>([...Object.values(HELP_TERMS), ...(funds.length ? brandsCopy.funds.feeTerms : [])]);
  const helpTerms = Object.fromEntries(terms.filter((x) => helpNames.has(x.he)).map((x) => [x.he, x]));
  const helpRuleIds = Object.values(helpTerms).flatMap((x) => x.ruleIds).filter((id) => allRules[id]);
  // and the rules the browser's figures name (their sheets), as on the tracks page
  const browserRuleIds = ["PF-06", "PF-10", ...templateRuleIds(browser), ...browser.products.flatMap((p) => capsFromAge(allRules, p.id, t)?.rule ?? [])].filter((id) => allRules[id]);
  // and the rules the figures of the track list, the caps and the fund lists name (their sheets' chips)
  const valueIds = valueRuleIds([browser, caps, funds]).filter((id) => allRules[id]);
  const termRules = { ...brokerage?.rules, ...Object.fromEntries([...termGroups.flatMap((g) => g.ids), ...labelRuleIds, ...helpRuleIds, ...browserRuleIds, ...valueIds].map((id) => [id, defined(allRules[id], "allRules[id] is there")])) };
  const { loadInstitutionRegistry } = await import("../lib/institutions.server");
  const name = brand?.name ?? shortCompanyName(defined(company, "company is there").id, defined(company, "company is there").name);
  const shortName = brand?.name ?? loadInstitutionRegistry().find((r) => r.id === registryIds[0])?.name_he ?? name;
  const { pageRuleUses } = await import("../lib/rule-uses.server");
  const shipped = { rules: termRules, ...pointedShipment(termRules, allRules) };
  const house = brokerage && brand?.brokerId ? await houseAccount(brand.brokerId, brokerage.tariff, shipped) : null;
  const held = house?.page ?? shipped;
  const companyTerms = { groups: termGroups, rules: held.rules, pointed: held.pointed, heads: held.heads, ruleUses: pageRuleUses(held.rules, held.pointed), company: registryIds[0] ?? null, pageCompanies: registryIds, helpTerms, name: shortName, dimensions: termGroups.length ? Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name])) : {} };
  // the legal companies the page stands for, as their own data writes them (the CMA, the tariff, the fund records)
  const members = brand ? [...new Set([company?.name, brokerage?.tariff.providerName, ...brand.fundManagers].filter((x): x is string => Boolean(x)))] : [];
  const brokerageCard = brokerage && house && brand?.brokerId ? { id: brand.brokerId, kind: brokerage.kind, ...house.account, ...(await houseNotes(brand.brokerId)) } : null;
  return { kind: "company" as const, pageId, name, company: company ?? null, browser, caps, funds, brokerage: brokerageCard, members, period: cma.periodValue, defaultIds, unassigned, today: t, companyTerms };
}

/** The product, the kind and the order are in the query: changing them keeps the page's data (it is all loaded). */
export const shouldRevalidate = keepDataOnSamePath;

export function meta({ loaderData: data, location }: Route.MetaArgs): readonly MetaDescriptor[] {
  const name = data?.kind === "institution" ? data.institution.name : data?.name;
  if (!name) return pageMeta({ title: companiesCopy.title, description: pagePreview.companies, location });
  return pageMeta({ title: gershayim(name), description: pagePreview.company(w.whatsIn(name)), location });
}

export default function Company(): ReactElement {
  const data = useLoaderData<typeof loader>();
  useMovedEntry(data.kind === "institution" ? null : data.pageId);
  // a page about one company: its own figures carry no "לפי החברה"
  return <OwnCompanyPage>{data.kind === "institution" ? <InstitutionPage data={data.institution} fees={data.fees} notes={data.notes} /> : <ManagerCompany data={data} />}</OwnCompanyPage>;
}

/** An old address of an entry this page now lists under another record (`currentEntry`) is replaced by the entry's address now. */
function useMovedEntry(pageId: string | null): void {
  const location = useLocation();
  const navigate = useNavigate();
  const asked = hashId(location.hash);
  const now = pageId !== null && pageId !== "" ? currentEntry(pageId, asked) : asked;
  const search = location.search;
  useEffect(() => {
    if (now !== asked) inBackground(navigate({ search, hash: `#${now}` }, { replace: true, preventScrollReset: true }));
  }, [asked, now, search, navigate]);
}

type CompanyData = Extract<ReturnType<typeof useLoaderData<typeof loader>>, { readonly kind: "company" }>;

function ManagerCompany({ data }: { readonly data: CompanyData }): ReactElement {
  const company = data.company;
  const browser = data.browser;
  const views = useMemo(() => browser.products.map((p) => defined(buildProductView(browser, p.id), "buildProductView(browser, p.id) is there")), [browser]);
  const fundIds = data.funds.map((g) => `funds-${g.kind}`);
  const docs = splitDocGroups(data.companyTerms.groups, [...views.map((v) => v.id), ...fundIds, ...(data.brokerage ? ["brokerage"] : [])]);
  const b = data.brokerage;
  const sections = b && !b.tariff.missing ? accountSections({ fees: hasFees(b.fees), canBuy: b.tariff.availability.length > 0, claims: b.advertising.length > 0, groups: Boolean(b.groups) }) : [];
  const many = views.length + data.funds.length + (b ? 1 : 0) > 4;
  const tracksPart = (v: ProductView): CompanyPart => ({
    id: addressId(v.id),
    label: v.name,
    count: v.tracks.length,
    ...(many ? { group: "savings" } : {}),
    anchors: entryIds(docs.byProduct[v.id]),
    body: (
      <>
        <StaleSaid on={Boolean(data.period.stale)}>
          <CompanyTracks data={browser} product={v.id} defaults={data.defaultIds} caps={data.caps[v.id] ?? null} foot={(depositCapAbove) => <FeeFoot caps={data.caps[v.id] ?? null} depositCapAbove={depositCapAbove} />} />
        </StaleSaid>
        <ProductDocs product={v.name} groups={docs.byProduct[v.id] ?? []} />
      </>
    ),
  });
  // the funds and the securities account come after the tracks, in the founder's order (extraOrder)
  const fundParts: readonly CompanyPart[] = data.funds.map((g) => {
    const id = `funds-${g.kind}`;
    const name = brandsCopy.funds.groups[g.kind];
    return {
      id,
      label: name,
      count: g.funds.length,
      ...(many ? { group: "funds" } : {}),
      anchors: entryIds(docs.byProduct[id]),
      body: (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground max-w-measure">{brandsCopy.funds.collected}</p>
            {g.funds.some((f) => f.noVariable || f.noTrustee) && <FeeWordsNote />}
            <BrandFundList funds={g.funds} kind={g.kind} />
          </div>
          <ProductDocs product={name} groups={docs.byProduct[id] ?? []} />
        </>
      ),
    };
  });
  const brokerageDocs = docCount(docs.byProduct.brokerage ?? [], (x) => Boolean(data.companyTerms.rules[x]));
  const brokeragePart: readonly CompanyPart[] = b
    ? [
        {
          id: "brokerage",
          label: r4catalogue.groups.brokerage,
          ...(many ? { group: "trade" } : {}),
          parts: [...sections.map((s) => ({ id: s.id, label: s.title })), ...(brokerageDocs ? [{ id: "brokerage-docs", label: w.docs.part(brokerageDocs) }] : [])],
          anchors: [...sections.map((s) => s.id), "brokerage-docs", ...entryIds(docs.byProduct.brokerage)],
          body: (
            <BrokerageGroupCard id={b.id} tariff={b.tariff} fees={b.fees} kind={b.kind} advertising={b.advertising} groups={b.groups} docs={<ProductDocs product={r4catalogue.groups.brokerage} groups={docs.byProduct.brokerage ?? []} id="brokerage-docs" />} />
          ),
        },
      ]
    : [];
  const extraParts = [...fundParts, ...brokeragePart]
    .map((e, i) => ({ e, i, rank: extraOrder.indexOf(e.id) === -1 ? extraOrder.length : extraOrder.indexOf(e.id) }))
    .toSorted((a, c) => a.rank - c.rank || a.i - c.i)
    .map((x) => x.e);
  // grouped, the list stands in its groups' order, and the overview in the list's
  const groupRank = (p: CompanyPart): number => ["savings", "funds", "trade"].indexOf(p.group ?? "savings");
  const parts = [...views.map(tracksPart), ...extraParts].map((p, i) => ({ p, i })).toSorted((a, c) => groupRank(a.p) - groupRank(c.p) || a.i - c.i).map((x) => x.p);

  // the overview's table: a provident product's tracks, managed money and its fee range; a group of funds' count; the securities account's
  // price list; under the list's groups when it has them
  const assetsOf = (v: ProductView): SiteValue | null => v.companies[0]?.assets ?? null;
  const to = (id: string): string => companyPath(data.pageId, { product: id });
  const tableRow = (p: CompanyPart): OverviewTableRow => {
    const v = views.find((x) => addressId(x.id) === p.id);
    const base = { id: p.id, title: p.label, to: to(p.id) };
    if (v) {
      const assets = assetsOf(v);
      const fees = feeRangeOf(v.tracks, browser.today);
      return {
        ...base,
        count: tracksPhrase(v.tracks.length),
        assets: assets && (typeof assets.value === "number" ? <Num value={assets} display={assetsText(assets.value)} /> : <Num value={assets} />),
        fees: fees ? (
          <>
            <span className="whitespace-nowrap">
              <Num value={fees.low} />
              {fees.high.value !== fees.low.value && (
                <>
                  {" "}
                  {w.overviewLine.to} <Num value={fees.high} />
                </>
              )}
            </span>
            {/* a child-savings fee is what members past National Insurance's age paid, over the whole track (CS OQ9), as its track page says */}
            {v.id === CHILD_SAVINGS && (
              <>
                {" "}
                <ChildFeeWords age={data.caps[v.id]?.from} />
              </>
            )}
          </>
        ) : (
          "—"
        ),
      };
    }
    const g = data.funds.find((x) => `funds-${x.kind}` === p.id);
    if (g) return { ...base, count: w.units.funds(g.funds.length), assets: null, fees: <span className="text-muted-foreground">{w.overviewTable.fundsFees(g.funds.length)}</span> };
    return {
      ...base,
      assets: null,
      fees:
        b && !b.tariff.missing ? (
          <span className="text-muted-foreground">
            {w.overviewTable.tariff}
            {", "}
            <TariffDate dated={b.tariff.dated} checked={false} {...(b.tariff.published ? { date: (lead: string) => <NumAfter lead={lead} value={defined(b.tariff.published, "b.tariff.published is there")} /> } : {})} />
          </span>
        ) : (
          <span className="text-muted-foreground">{r4catalogue.missingTariff}</span>
        ),
    };
  };
  const listGroups = [
    { key: "savings", label: w.groups.savings },
    { key: "funds", label: w.groups.funds },
    { key: "trade", label: w.groups.trade },
  ];
  const tableGroups = many ? listGroups.map((g) => ({ key: g.key, label: g.label, rows: parts.filter((p) => p.group === g.key).map(tableRow) })).filter((g) => g.rows.length > 0) : [{ key: "all", rows: parts.map(tableRow) }];
  // what the tracks' fee range is and the date of their money: in the heads from md, in the note under the table on a phone
  // the fees are the regulator's averages of one calendar year (CAT-36), the year the browser's fee figures carry
  const feeYear = browser.feeYear && typeof browser.feeYear.value === "string" ? browser.feeYear.value : null;
  const tableHeads: OverviewHeads | undefined = views.length > 0 ? { fees: w.overviewTable.heads.fees(feeYear), assets: w.overviewTable.heads.assets(fmt.period(browser.reportPeriod)) } : undefined;
  const tableNote =
    views.length > 0 ? (
      <>
        {w.overviewTable.note.fees(feeYear)} <NumAfter lead={w.overviewTable.note.assets} value={data.period} />
        {w.overviewTable.note.end}
      </>
    ) : null;

  // the names not yet matched, folded behind one link-like line at the overview's end (the designer's mock); an address `#unassigned` opens it
  const unassigned = data.unassigned.length > 0 ? <Unassigned rows={data.unassigned} /> : null;
  const after = (
    <>
      <MoreDocs company={data.companyTerms.name} whose={data.name} groups={docs.rest} id={companyTermsAnchor} />
      {unassigned}
    </>
  );
  return (
    <PageShell current="decoder" data={{ rules: data.companyTerms.rules, pointed: data.companyTerms.pointed, heads: data.companyTerms.heads, ruleUses: data.companyTerms.ruleUses, terms: data.companyTerms.helpTerms, dimensions: data.companyTerms.dimensions, today: data.today, ...(data.companyTerms.company !== null && data.companyTerms.company !== "" ? { company: data.companyTerms.company } : {}), pageCompanies: data.companyTerms.pageCompanies }}>
      <CompanyTemplate
        pageId={data.pageId}
        name={data.name}
        line={
          data.members.length > 1 ? (
            <>
              {brandsCopy.members}{" "}
              {data.members.map((m, i) => (
                <span key={m}>
                  {i > 0 && " · "}
                  <MixedName>{m}</MixedName>
                </span>
              ))}
            </>
          ) : company ? (
            <MixedName>{company.name}</MixedName>
          ) : undefined
        }
        header={
          company && data.period.stale ? (
            <Callout tone="caution">
              <When iso={String(data.period.value)} lead={`${copy.oldData} `} />.
            </Callout>
          ) : undefined
        }
        parts={parts}
        groups={many ? listGroups : undefined}
        overview={{ anchors: [companyTermsAnchor, "unassigned", ...entryIds(docs.rest)], body: <Overview heading={w.whatsIn(data.name)} table={parts.length > 0 ? <OverviewTable groups={tableGroups} heads={tableHeads} note={tableNote} /> : null}>{after}</Overview> }}
        single={<div className="flex flex-col gap-section pt-4">{after}</div>}
      />
    </PageShell>
  );
}

/** The names a company uses that are not yet matched to a track, folded; open when the address names them. */
function Unassigned({ rows }: { readonly rows: CompanyData["unassigned"] }): ReactElement {
  // a router navigation fires no event: reading the location renders this again on one, and `useHash` reads the new address then
  useLocation();
  const hash = useHash();
  const [open, setOpen] = useState(false);
  const [hashBefore, setHashBefore] = useState("");
  if (hash !== hashBefore) {
    setHashBefore(hash);
    if (hash === "unassigned") setOpen(true);
  }
  return (
    <section id="unassigned" aria-label={catalogue.unassigned.title} className="anchor-target flex flex-col gap-3">
      <Disclosure look="link" open={open} onOpenChange={setOpen} label={catalogue.unassigned.title} className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground max-w-measure">{catalogue.unassigned.line}</p>
        <Card as="div" pad="none">
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((u) => (
              <li key={u.id} className="flex flex-col gap-1 p-4">
                <span className="font-medium flex flex-col gap-0.5">
                  {u.names.map((n) => (
                    <bdi key={n}>{n}</bdi>
                  ))}
                </span>
                <span className="text-sm text-muted-foreground">
                  {catalogue.seenAt} {u.where} <NumAfter lead={catalogue.seenOn} value={u.seen} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </Disclosure>
    </section>
  );
}

/** Under each track table on a phone, whose rows have no heads (D36): the product's legal caps. From md they are the captions over the fee
 *  heads; that the direct expenses come on top (PF-10) is the phone's "?" over the list and the savings fee's "?" from md; a deposit fee's
 *  cap with no column under it is the line over the list's, at every width, and not repeated here. */
function FeeFoot({ caps: all, depositCapAbove }: { readonly caps: ProductCaps | null; /** The line over the list says the deposit fee's cap: the foot leaves it out. */ readonly depositCapAbove: boolean }): ReactElement {
  const caps = all && depositCapAbove ? { ...all, deposit: null } : all;
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      {caps && (caps.balance || caps.deposit) && (
        <span>
          <CapLead from={caps.from} />{" "}
          {caps.balance && (
            <>
              <Num value={caps.balance} /> {caps.deposit ? copy.fees.capSavings : copy.fees.savings}{" "}
            </>
          )}
          {caps.deposit && (
            <>
              <Num value={caps.deposit} /> {copy.fees.capDeposits}
            </>
          )}
        </span>
      )}
    </div>
  );
}
