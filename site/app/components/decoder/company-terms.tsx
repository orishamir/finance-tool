// What the site found in the documents of companies that have no page here (D30; 8dd1f013:research/specs/2026-10-25-rules-scope/spec.md §4),
// on /documents: one fold per company, its entries listed as a company page lists its own (company/docs.tsx), each a line whose title
// opens the entry's card. The fold stands for the company as its page would, so the card shows that company's part only. A company's
// fold holds only records from its own documents; what no fold lists, the not-rules, has a section of its own after them,
// "לא נכלל ככלל", its cards shown in full: the rule card (inline), which names the document and the date it was read.
// Built from the kit's Section, FoldGroup (`variant="section"`, controlled) and Card, the company pages' `Entries` and the provenance
// layer's RuleCard.
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { scopeWords } from "../../copy";
import { companyTermsAnchor, noCompanyAnchor, noPageAnchor } from "../../lib/scope";
import { ProvenanceProvider, useProvenanceData } from "../provenance";
import { RuleCard } from "../provenance-sheets";
import { useHash } from "../../lib/address";
import { Card, FoldGroup, Section, MixedName } from "../kit";
import { Entries } from "../company/docs";

/** Scrolls to the element the address names once it exists (its fold opened after the first paint). */
function useScrollToHash(hash: string, ready: boolean): void {
  useEffect(() => {
    if (!hash || !ready) return;
    const el = document.getElementById(hash);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
  }, [hash, ready]);
}

/** The not-rules, each its rule card in full. */
function Cards({ ids }: { readonly ids: readonly string[] }): ReactElement | null {
  const data = useProvenanceData();
  if (!data) return null;
  return (
    <ul className="grid gap-4 lg:grid-cols-2 pt-2">
      {ids
        .filter((id) => data.rules[id])
        .map((id) => (
          <Card as="li" key={id} id={id} className="min-w-0 [overflow-wrap:anywhere] flex flex-col anchor-target">
            <RuleCard id={id} data={data} inline />
          </Card>
        ))}
    </ul>
  );
}

/** A company's entries as its page would show them: the cards they open read as on that page (`pageView`), the company's part only. */
function CompanyEntries({ ids, company, idOf }: { readonly ids: readonly string[]; readonly company: string; readonly idOf: (id: string) => string }): ReactElement | null {
  const page = useProvenanceData();
  const data = useMemo(() => (page ? { ...page, company, pageCompanies: [company] } : null), [page, company]);
  if (!data) return null;
  return (
    <ProvenanceProvider data={data}>
      <Entries ids={ids} idOf={idOf} />
    </ProvenanceProvider>
  );
}

/**
 * /documents: the terms of the companies the site has no page for, a fold each; then, in a section of its own, what the site keeps but
 * does not show as a rule, which no company's section lists (the not-rules: a list, a count, a site's
 * terms, a company's tariff), its cards shown in full.
 */
export function NoPageCompanyTerms({ companies, none }: { readonly companies: readonly { readonly id: string; readonly name: string; readonly ids: readonly string[] }[]; readonly none: readonly string[] }): ReactElement | null {
  const hash = useHash();
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  // a record from the documents of two companies (TXF-49: BlackRock's and Invesco's) stands under each; its own id names its line under
  // the first of them, where an address of it (#TXF-49) lands, and the other line's id is its company's (`terms-<company>-TXF-49`)
  const firstUnder = new Map<string, string>();
  for (const c of companies) for (const id of c.ids) if (!firstUnder.has(id)) firstUnder.set(id, c.id);
  const lineId = (company: string) => (id: string) => (firstUnder.get(id) === company ? id : `${noPageAnchor(company)}-${id}`);
  // the fold an address names: its own, or the one whose line or card it names, which opens so it is there to land on
  const named = hash === noCompanyAnchor || none.includes(hash) ? noCompanyAnchor : (companies.find((c) => noPageAnchor(c.id) === hash)?.id ?? firstUnder.get(hash) ?? companies.find((c) => hash.startsWith(`${noPageAnchor(c.id)}-`))?.id);
  // a fold the address comes to name opens, once each time it is named; the person may close it again
  const [namedBefore, setNamedBefore] = useState<string | undefined>(undefined);
  if (named !== namedBefore) {
    setNamedBefore(named);
    if (named !== undefined && named !== "" && !opened.has(named)) setOpened(new Set(opened).add(named));
  }
  useScrollToHash(hash, !!(named !== undefined && named !== "") && (named === noCompanyAnchor || opened.has(named)));
  if (companies.length === 0 && none.length === 0) return null;
  const toggle = (key: string) => (now: boolean) => setOpened((o) => { const n = new Set(o); if (now) n.add(key); else n.delete(key); return n; });
  // two sections one after the other: the page's section gap between them
  return (
    <div className="flex flex-col gap-section">
      {companies.length > 0 && (
        <Section id={companyTermsAnchor} title={scopeWords.noPage.title}>
          <div className="flex flex-col gap-3">
            {companies.map((c) => (
              <FoldGroup key={c.id} variant="section" id={noPageAnchor(c.id)} className="anchor-target" title={<MixedName>{c.name}</MixedName>} count={c.ids.length} open={opened.has(c.id)} onOpenChange={toggle(c.id)}>
                <CompanyEntries ids={c.ids} company={c.id} idOf={lineId(c.id)} />
              </FoldGroup>
            ))}
          </div>
        </Section>
      )}
      {none.length > 0 && (
        // a long run of cards beside the point of the page (what a company offers): folded, and opened by a link to it
        <Section id={noCompanyAnchor} title={scopeWords.noPage.none.title} lead={scopeWords.noPage.none.line}>
          <FoldGroup variant="section" title={scopeWords.noPage.none.fold} count={none.length} open={opened.has(noCompanyAnchor)} onOpenChange={toggle(noCompanyAnchor)}>
            <Cards ids={none} />
          </FoldGroup>
        </Section>
      )}
    </div>
  );
}
