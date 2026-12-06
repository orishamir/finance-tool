// The bank page and the broker page (flows 32, 33), on the company pages' template (components/company/template.tsx): a bank's deposits and
// savings plans as one table each, its current account as one card, its securities account; a broker's securities account alone, with no
// list and no overview. The overview lists each product with its headline fact, then the documents about none of them and the catalogue's
// names.
import type { AdvertisingEntry, FeesSnapshot } from "@finance-tool/schema";
import { companyPath } from "../../../lib/site-paths";
import { catalogue, companyPage as w, r4catalogue as copy } from "../../../copy";
import { Num, NumAfter } from "../../provenance";
import { PageShell } from "../../shell";
import { Callout, Card, DateSpanText, DocLink, Section, TariffDate, When, gershayim } from "../../kit";
import { BrokerageGroupCard } from "./brokerage-card";
import { CurrentAccountCard } from "./current-account-card";
import { hasFees, type AccountFees, type InstitutionPageData, type ProductGroup, type TariffHead } from "./types";
import { withoutLtd } from "../../../lib/company-name";
import { entryIds, splitDocGroups } from "../../../lib/company-page";
import { depositCount, paysNoInterest, rangeLinkage, rateRange, termRange } from "../../../lib/bank-table";
import { accountSections } from "./sections";
import { CompanyTemplate, type CompanyPart } from "../../company/template";
import { Overview, type OverviewRow } from "../../company/overview";
import { MoreDocs, ProductDocs, docCount } from "../../company/docs";
import { BankLinks, BankTable } from "../../company/bank-views";
import { asOfDay } from "../../../lib/bank-table";
import { companyTermsAnchor } from "../../../lib/scope";
import { countPhrase } from "../../../lib/count";
import { defined } from "@finance-tool/schema";
import type { ReactElement } from "react";

const groupTitle: Readonly<Record<string, string>> = { "bank-deposit": copy.groups.deposits, "savings-plan": copy.groups.savings, "current-account": copy.groups.current };

/** How a bank's product shows: a current account is one account, said as a card; deposits and savings plans are a table however many the
 *  bank has, so a bank with one plan shows it as every other bank's plans are shown. A group with no record is no card. */
export const bankView = (g: ProductGroup): "card" | "table" => (g.wrapperId === "current-account" && g.products.length > 0 ? "card" : "table");

/** A bank product's part, over its documents: a current account as its card; deposits or savings plans as their table, with the links under it. */
export function BankProduct({ g, known }: { readonly g: ProductGroup; readonly known: ReadonlySet<string> }) {
  if (bankView(g) === "card") return g.products.map((p) => <CurrentAccountCard key={p.id} p={p} known={known} wrapperName={g.wrapperName} />);
  return (
    <>
      <BankTable kind={g.wrapperId === "bank-deposit" ? "deposits" : "savings"} products={g.products} known={known} asOf={g.asOf} />
      <BankLinks wrapperId={g.wrapperId} wrapperName={g.wrapperName} {...(g.wrapperId === "bank-deposit" ? { compare: { to: "/deposits", label: w.deposits.compare } } : {})} />
    </>
  );
}

type Notes = { readonly advertising: readonly AdvertisingEntry[]; readonly groups: FeesSnapshot["groups"] | null };

export function InstitutionPage({ data, fees, notes }: { readonly data: Omit<InstitutionPageData, "tariff"> & { readonly tariff: TariffHead | null }; /** Its securities account's fees, where it has a price list (`BrokerageGroupCard`). */ readonly fees: AccountFees | null; /** What the page says beside the prices: advertising against the documents, group prices (D57 amended). */ readonly notes?: Notes }): ReactElement {
  const known = new Set(Object.keys(data.rules));
  const isBank = data.kind === "bank";
  const tariff = data.tariff;
  const name = withoutLtd(data.name);
  const hasAccount = !!tariff && !tariff.missing;
  const groups = data.groups.filter((g) => g.products.length > 0);
  const productIds = [...groups.map((g) => g.wrapperId), ...(tariff ? ["brokerage"] : [])];
  const docs = splitDocGroups(data.terms.groups, productIds);
  const sections = hasAccount ? accountSections({ fees: !!fees && hasFees(fees), canBuy: tariff.availability.length > 0, claims: (notes?.advertising ?? []).length > 0, groups: !!notes?.groups }) : [];

  const bankPart = (g: ProductGroup): CompanyPart => {
    const label = groupTitle[g.wrapperId] ?? g.wrapperName;
    const docGroups = docs.byProduct[g.wrapperId] ?? [];
    const card = bankView(g) === "card";
    return {
      id: g.wrapperId,
      label,
      ...(card ? {} : { count: depositCount(g.products) }),
      anchors: [...g.products.map((p) => `product-${p.id}`), ...entryIds(docGroups)],
      body: (
        <>
          <BankProduct g={g} known={known} />
          <ProductDocs product={label} groups={docGroups} />
        </>
      ),
    };
  };
  const docsAnchor = "brokerage-docs";
  const brokerageDocs = docCount(docs.byProduct.brokerage ?? [], (x) => known.has(x));
  const parts: readonly CompanyPart[] = [
    ...groups.map(bankPart),
    ...(tariff
      ? [
          {
            id: "brokerage",
            label: copy.groups.brokerage,
            parts: [...sections.map((s) => ({ id: s.id, label: s.title })), ...(brokerageDocs ? [{ id: docsAnchor, label: w.docs.part(brokerageDocs) }] : [])],
            anchors: [...sections.map((s) => s.id), docsAnchor, ...entryIds(docs.byProduct.brokerage)],
            body: (
              <BrokerageGroupCard id={data.id} tariff={tariff} fees={fees} kind={data.kind} advertising={notes?.advertising} groups={notes?.groups} docs={<ProductDocs product={copy.groups.brokerage} groups={docs.byProduct.brokerage ?? []} id={docsAnchor} />} />
            ),
          },
        ]
      : []),
  ];

  // the products' headline facts: a table's count and its lowest and highest rate over the periods it spans, the current account's rate, the
  // account's parts and its price list's date
  const rows: readonly OverviewRow[] = parts.map((p) => {
    const g = groups.find((x) => x.wrapperId === p.id);
    const base = { id: p.id, title: p.label, to: companyPath(data.id, { product: p.id }), label: p.label };
    if (g) {
      // one linkage's records (BANK OQ17: whether a linked rate is real or nominal is open), named where the product holds others or is linked
      const ranged = rangeLinkage(g.products);
      const range = ranged ? rateRange(ranged.products) : null;
      const linkageWord = ranged && (ranged.mixed || ranged.linkage !== "none") ? (w.overviewFact.linkage[ranged.linkage] ?? null) : null;
      const many = g.products.length > 1;
      const current = bankView(g) === "card";
      // a current account whose bank prints that it offers no interest (BANK-09) says so in words, with no condition to qualify for
      const noInterest = current && paysNoInterest(g.products);
      // the date of the records the range is from, not of every record the product holds
      const dated = range?.asOf ?? g.asOf;
      return {
        ...base,
        // a table counts its deposits or plans, as its own count line does; a current account counts its products
        end: current ? countPhrase(g.products.length, copy.count) : (g.wrapperId === "bank-deposit" ? w.units.deposits : w.units.plans)(depositCount(g.products)),
        ...(range
          ? {
              fact: {
                label: current ? w.overviewFact.current(!noInterest && g.products.some((x) => Boolean(x.conditions))) : w.overviewFact.rate(termRange(ranged?.products ?? g.products), linkageWord),
                value: noInterest ? (
                  <Num value={range.high} display={w.overviewFact.noInterest} />
                ) : many && range.low.value !== range.high.value ? (
                    <>
                      <Num value={range.low} /> {w.overviewLine.to} <Num value={range.high} />
                    </>
                  ) : (
                    <Num value={range.high} />
                  ),
              },
            }
          : {}),
        date: dated ? <DateSpanText span={dated} day={asOfDay} words={w.overviewFact.asOf} renderDate={(v, lead) => <NumAfter lead={lead} value={v} />} /> : undefined,
      };
    }
    return {
      ...base,
      fact: { label: w.overviewFact.parts, value: hasAccount ? sections.map((s) => s.title).join(", ") : copy.missingTariff, words: true },
      date: tariff?.published ? <TariffDate dated={tariff.dated} checked={false} date={(lead) => <NumAfter lead={lead} value={defined(tariff.published, "tariff.published is set here")} />} /> : tariff ? <NumAfter lead={copy.ledeTariff} value={tariff.snapshot} /> : undefined,
    };
  });
  const notCollected = isBank && !data.hasDeposits ? (
    <span className="inline-flex flex-wrap items-center gap-x-3">
      {`${copy.depositsNotCollected.before}${data.name}${copy.depositsNotCollected.after}`}
      {data.rateTable && (
        <DocLink href={data.rateTable.href}>{copy.rateTableLink}</DocLink>
      )}
    </span>
  ) : null;

  const names =
    data.catalogue.length > 0 ? (
      <Section id="inst-also" title={catalogue.alsoCalled}>
        <Card as="div" pad="none">
          <ul className="flex flex-col divide-y divide-border">
            {data.catalogue.map((u) => (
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
      </Section>
    ) : null;
  const after = (
    <>
      <MoreDocs company={data.terms.name} whose={isBank ? w.docs.bank : name} groups={docs.rest} id={companyTermsAnchor} />
      {names}
    </>
  );

  return (
    <PageShell current="decoder" data={{ rules: data.rules, pointed: data.pointed, heads: data.heads, terms: data.helpTerms, dimensions: data.terms.dimensions, today: data.today, ...(data.terms.company !== null && data.terms.company !== "" ? { company: data.terms.company } : {}), pageCompanies: data.terms.pageCompanies }}>
      <CompanyTemplate
        pageId={data.id}
        name={name}
        line={isBank ? `${copy.classWord.bank} · ${gershayim(data.name)}` : copy.brokerClassLine}
        header={
          hasAccount && tariff.stale ? (
            <Callout tone="caution">
              <When iso={String(tariff.snapshot.value)} lead={copy.card.stale.before} />
              {copy.card.stale.after}
            </Callout>
          ) : undefined
        }
        {...(isBank ? { listLabel: w.bankList } : {})}
        parts={parts}
        overview={{
          anchors: [companyTermsAnchor, "inst-also", ...entryIds(docs.rest)],
          body: (
            <Overview heading={isBank ? w.whatsInBank : w.whatsIn(name)} rows={rows} quiet={notCollected ? [notCollected] : []}>
              {after}
            </Overview>
          ),
        }}
        single={
          <div className="flex flex-col gap-section pt-4">
            {notCollected && <p className="text-sm text-muted-foreground max-w-measure">{notCollected}</p>}
            {after}
          </div>
        }
      />
    </PageShell>
  );
}
