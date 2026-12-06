// The documents page (8dd1f013:research/knowledge/2026-10-24-synthesis.md §3.5): the documents the rules were read from, one card
// each with the rules that rest on it, then the data records the site read, each pointing at the page that uses it.
// Every kind of document and every kind of data starts folded, its head with its count. A folded group draws nothing, and the documents'
// cards are not in the page's first HTML: they come from /documents-data.json when a kind of document is opened, or when the address
// names a document (a rule's card, the search), which opens its group, and the fold of the short rows if it is one of them, and scrolls to it.
import { defined } from "@finance-tool/schema";
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLoaderData, useLocation } from "react-router";
import { documents as copy } from "../copy";
import { pageMeta, type MetaPlace } from "../lib/page-meta";
import { Num, StrengthLabel } from "../components/provenance";
import { PageShell } from "../components/shell";
import { NoPageCompanyTerms } from "../components/decoder/company-terms";
import { Card, cx, Disclosure, DocLink, FoldGroup, MixedName, PageHead, Section, Sentence, TariffDate, TextLink, When } from "../components/kit";
import { fmt } from "../lib/format";
import type { DocumentCard, DocumentSection } from "../lib/documents.server";
import { isPdfUrl } from "../lib/sources";
import { useHash } from "../lib/address";
import { keepDataOnSamePath } from "../lib/revalidate";

export const shouldRevalidate = keepDataOnSamePath;

export async function loader() {
  const { today, loadChecklistRows, loadRules, pointedShipment } = await import("../lib/data.server");
  const { loadDocuments, loadDocumentData, documentSections } = await import("../lib/documents.server");
  const { noPageCompanyTerms } = await import("../lib/institutions.server");
  // the rule links open the rule on its shelf page, so the page carries no rule records (the chips of 500 rules made it 2 MB), except the
  // cards of what the documents of companies with no page of their own say, and of what the site keeps that is not a rule
  const all = loadRules();
  const noPage = noPageCompanyTerms(all);
  const rules = Object.fromEntries([...noPage.companies.flatMap((c) => c.ids), ...noPage.none].map((id) => [id, defined(all[id], "all[id] is there")]));
  return { sections: documentSections(loadDocuments()), data: await loadDocumentData(), today: today(), noPage, rules, ...pointedShipment(rules, all), dimensions: Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name])) };
}

/** The documents' cards, fetched once for the page (the first group opened, or a document the address names). */
let docsOnce: Promise<readonly DocumentCard[]> | null = null;
function fetchDocs(): Promise<readonly DocumentCard[]> {
  docsOnce ??= fetch(`${import.meta.env.BASE_URL}documents-data.json`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<readonly DocumentCard[]>;
  });
  docsOnce.catch(() => (docsOnce = null));
  return docsOnce;
}

/** The documents, once a group needs them: `null` while they load, `"failed"` if they could not. */
function useDocs(wanted: boolean): readonly DocumentCard[] | null | "failed" {
  const [docs, setDocs] = useState<readonly DocumentCard[] | null | "failed">(null);
  useEffect(() => {
    if (!wanted || (docs && docs !== "failed")) return;
    let live = true;
    fetchDocs().then(
      (d) => live && setDocs(d),
      () => live && setDocs("failed"),
    );
    return () => {
      live = false;
    };
  }, [wanted, docs]);
  return docs;
}

/** The data groups' anchors: a group's own id, and the cards inside it a link may name. */
const dataGroups = ["data-tariffs", "data-funds", "data-deposits", "data-series", "data-datasets"] as const;

export function meta({ location }: MetaPlace): readonly MetaDescriptor[] {
  return pageMeta({ title: copy.title, description: copy.lede, location });
}

const firstRules = 6;

function Latin({ text, english }: { readonly text: string; readonly english: boolean }): ReactElement {
  return english ? <bdi dir="ltr">{text}</bdi> : <MixedName>{text}</MixedName>;
}

/** A rule that rests on a document: its title is the link to the rule; the code stays in the rule's card. */
function RuleLink({ rule }: { readonly rule: DocumentCard["rules"][number] }): ReactElement {
  return (
    <TextLink look="line" to={rule.href}>
      <MixedName>{rule.title}</MixedName>
    </TextLink>
  );
}

function DocCard({ doc }: { readonly doc: DocumentCard }): ReactElement {
  const shown = doc.rules.slice(0, firstRules);
  const rest = doc.rules.slice(firstRules);
  const chip = (r: DocumentCard["rules"][number]): ReactElement => (
    <li key={r.id} className="min-w-0">
      <RuleLink rule={r} />
    </li>
  );
  return (
    <Card as="li" id={doc.key} className="anchor-target min-w-0 [overflow-wrap:anywhere] flex flex-col gap-2">
      <h3 className="text-lg font-semibold">
        <Latin text={doc.title} english={doc.titleEnglish} />
      </h3>
      <p className="text-sm text-muted-foreground">
        {doc.publisher && (
          <>
            <MixedName>{doc.publisher}</MixedName> ·{" "}
          </>
        )}
        {copy.kinds[doc.kind] ?? copy.kinds.other}
      </p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <DocLink source={doc}>
          {copy.open}
          {isPdfUrl(doc.url) && <span className="ms-1.5 text-xs font-medium rounded-sm bg-muted text-foreground px-1.5">PDF</span>}
        </DocLink>
        {doc.strength !== "primary" && <StrengthLabel strength={doc.strength} />}
      </p>
      {doc.checked && (
        <p className="text-sm text-muted-foreground">
          <When iso={doc.checked} lead={`${copy.checked} `} />
        </p>
      )}
      {doc.rules.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{copy.rulesLead}</p>
          <ul className="flex flex-col text-sm">{shown.map(chip)}</ul>
          {rest.length > 0 && (
            <Disclosure look="link" label={copy.rulesMore.replace("{n}", fmt.number(rest.length))} summaryClassName="text-sm">
              <ul className="flex flex-col text-sm">{rest.map(chip)}</ul>
            </Disclosure>
          )}
        </div>
      )}
    </Card>
  );
}

/** A kind of document or of data, folded until opened, its head with its count; a folded group draws nothing. */
function Group({ id, title, count, level, open, onOpen, children }: { readonly id: string; readonly title: string; readonly count?: number; readonly level: 2 | 3; readonly open: boolean; readonly onOpen: (open: boolean) => void; readonly children: () => ReactNode }): ReactElement {
  return (
    <FoldGroup id={id} variant="section" level={level} title={title} count={count} open={open} onOpenChange={onOpen} className="anchor-target">
      {open && children()}
    </FoldGroup>
  );
}

function DataLink({ href }: { readonly href: string | null }): ReactElement | null {
  if (!(href !== null && href !== "")) return null;
  return (
    <TextLink look="line" to={href}>
      {copy.data.toPage}
    </TextLink>
  );
}


/** The rows of a kind of document that only one or two rules rest on, under the group's second fold. */
function DocRows({ rows }: { readonly rows: readonly DocumentCard[] }): ReactElement {
  return (
    <ul className="flex flex-col">
      {rows.map((doc) => (
        <li key={doc.key} id={doc.key} className="anchor-target flex flex-wrap items-center gap-x-2 gap-y-0.5 py-2 border-b border-border text-sm min-w-0 [overflow-wrap:anywhere]">
          <DocLink source={doc}>
            <Latin text={doc.title} english={doc.titleEnglish} />
          </DocLink>
          {doc.publisher && (
            <span className="text-muted-foreground">
              <MixedName>{doc.publisher}</MixedName>
            </span>
          )}
          {doc.strength !== "primary" && <StrengthLabel strength={doc.strength} />}
          <ul className="basis-full flex flex-col">
            {doc.rules.map((r) => (
              <li key={r.id} className="min-w-0">
                <RuleLink rule={r} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** An open kind of document: its cards, then the fold of its short rows; a line while the cards load, or if they could not. */
function DocSection({ docs, section, moreOpen, onMore }: { readonly docs: readonly DocumentCard[] | null | "failed"; readonly section: DocumentSection; readonly moreOpen: boolean; readonly onMore: (open: boolean) => void }): ReactElement {
  if (docs === null) return <p className="text-sm text-muted-foreground py-3">{copy.loading}</p>;
  if (docs === "failed") return <p className="text-sm text-muted-foreground py-3">{copy.failed}</p>;
  const list = docs.filter((x) => x.section === section.id);
  const cards = list.filter((x) => x.featured);
  const rows = list.filter((x) => !x.featured);
  return (
    <>
      <ul className="grid gap-4 lg:grid-cols-2 pt-2">
        {cards.map((doc) => (
          <DocCard key={doc.key} doc={doc} />
        ))}
      </ul>
      {rows.length > 0 && (
        <Disclosure open={moreOpen} onOpenChange={onMore} label={rows.length === 1 ? copy.more.one : copy.more.many.replace("{n}", fmt.number(rows.length))} className="pt-3" look="link" summaryClassName="text-sm">
          <p className="text-sm text-muted-foreground max-w-measure pb-2">{copy.more.line}</p>
          {moreOpen && <DocRows rows={rows} />}
        </Disclosure>
      )}
    </>
  );
}

/** Which group an address's id opens, and whether it is one of the short rows: a group's own id, a document's, or a price list's card. */
function groupOf(id: string, sections: readonly DocumentSection[]): { readonly group: string; readonly more?: boolean } | null {
  if (!id) return null;
  for (const s of sections) {
    if (id === s.id || s.cards.includes(id)) return { group: s.id };
    if (s.rows.includes(id)) return { group: s.id, more: true };
  }
  if ((dataGroups as readonly string[]).includes(id)) return { group: id };
  if (id.startsWith("tariff-")) return { group: "data-tariffs" };
  return null;
}

export default function Documents(): ReactElement {
  const { sections, data, today, noPage, rules, pointed, heads, dimensions } = useLoaderData<typeof loader>();
  const pd = { rules, pointed, heads, terms: {}, dimensions, today };
  const d = copy.data;
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [more, setMore] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (set: typeof setOpen, key: string) => (now: boolean) =>
    set((o) => {
      if (o.has(key) === now) return o;
      const n = new Set(o);
      if (now) n.add(key);
      else n.delete(key);
      return n;
    });
  const docs = useDocs(sections.some((s) => open.has(s.id)));
  // the id the address names (a rule's card, the search, another page): its group opens, then the page scrolls to it once it is drawn
  // a router navigation fires no event: reading the location renders the page again on one, and `useHash` reads the new address then
  useLocation();
  const hash = useHash();
  const named = groupOf(hash, sections) ? hash : null;
  const [hashBefore, setHashBefore] = useState("");
  if (hash !== hashBefore) {
    setHashBefore(hash);
    const at = groupOf(hash, sections);
    if (at && !open.has(at.group)) setOpen(new Set(open).add(at.group));
    if (at?.more === true && !more.has(at.group)) setMore(new Set(more).add(at.group));
  }
  const target = useRef<string | null>(null);
  useEffect(() => {
    target.current = named;
  }, [named]);
  useEffect(() => {
    const id = target.current;
    const el = id && document.getElementById(id);
    if (!el) return;
    target.current = null;
    // and again once the folds that opened have grown to their height
    const fold = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--duration-fold")) || 0;
    requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
    const later = window.setTimeout(() => el.scrollIntoView({ block: "start" }), fold + 60);
    return () => window.clearTimeout(later);
  }, [open, more, docs]);
  const dataGroup = (id: (typeof dataGroups)[number], title: string, count: number | undefined, body: () => ReactNode): ReactElement => (
    <Group id={id} title={title} count={count} level={3} open={open.has(id)} onOpen={toggle(setOpen, id)}>
      {body}
    </Group>
  );
  return (
    <PageShell current="other" data={pd}>
      <div className="flex flex-col gap-6 lg:gap-8">
        <PageHead title={copy.title} lede={copy.lede} />
        <div className="flex flex-col gap-3">
          {sections.map((sec) => (
            <Group key={sec.id} id={sec.id} title={copy.sections[sec.id]} count={sec.count} level={2} open={open.has(sec.id)} onOpen={toggle(setOpen, sec.id)}>
              {() => <DocSection docs={docs} section={sec} moreOpen={more.has(sec.id)} onMore={toggle(setMore, sec.id)} />}
            </Group>
          ))}
        </div>

        <div className="pt-4">
          <NoPageCompanyTerms companies={noPage.companies} none={noPage.none} />
        </div>

        <Section title={d.title} lead={d.lede} className="pt-4">
          <div className="flex flex-col gap-3">
            {dataGroup("data-tariffs", d.tariffs, data.tariffs.length, () => (
              <ul className="grid gap-4 lg:grid-cols-2 pt-2">
                {data.tariffs.map((t) => (
                  <Card as="li" key={t.key} id={`tariff-${t.key}`} className="anchor-target flex flex-col gap-1 min-w-0">
                    <h4 className="text-lg font-semibold">{d.tariffLine.replace("{provider}", t.title)}</h4>
                    <p className="text-sm text-muted-foreground">
                      {t.missing === true ? d.missing : <TariffDate dated={t.dated} titled />}
                      {!(t.missing === true) && Boolean(t.lines) && <> · <bdi dir="ltr" className="tabular-nums">{fmt.number(t.lines ?? 0)}</bdi>{d.linesAfter}</>}
                    </p>
                    <DataLink href={t.href} />
                  </Card>
                ))}
              </ul>
            ))}
            {dataGroup("data-funds", d.funds, data.funds.length, () => (
              <>
                <p className="text-sm text-muted-foreground max-w-measure pt-1">{d.fundsLine}</p>
                <ul className="grid gap-4 lg:grid-cols-2 pt-2">
                  {data.funds.map((f) => (
                    <Card as="li" key={f.key} className="flex flex-col gap-1 min-w-0">
                      <h4 className="text-lg font-semibold"><MixedName>{f.title}</MixedName></h4>
                      <p className="text-sm text-muted-foreground"><bdi>{f.line}</bdi></p>
                      <DataLink href={f.href} />
                    </Card>
                  ))}
                </ul>
              </>
            ))}
            {dataGroup("data-deposits", d.deposits, data.deposits.length, () => (
              <ul className="grid gap-4 lg:grid-cols-2 pt-2">
                {data.deposits.map((x) => (
                  <Card as="li" key={x.key} className="flex flex-col gap-1 min-w-0">
                    <h4 className="text-lg font-semibold"><MixedName>{x.title}</MixedName></h4>
                    <p className="text-sm text-muted-foreground"><MixedName>{x.line ?? ""}</MixedName></p>
                    <DataLink href={x.href} />
                  </Card>
                ))}
              </ul>
            ))}
            {dataGroup("data-series", d.series, data.series.length, () => (
              <ul className="grid gap-4 lg:grid-cols-2 pt-2">
                {data.series.map((s) => (
                  <Card as="li" key={s.key} className="flex flex-col gap-1 min-w-0 [overflow-wrap:anywhere]">
                    <h4 className="text-lg font-semibold"><MixedName>{s.title}</MixedName></h4>
                    {s.valueDate && (
                      <Sentence size="sm" tone="muted">
                        {s.value ? <>{d.latest}: <Num value={s.value} /> </> : <>{copy.checked} </>}
                        {s.value ? <>(<When iso={s.valueDate} />)</> : <When iso={s.valueDate} />}
                      </Sentence>
                    )}
                    {s.attribution && <p className={cx("text-xs text-muted-foreground")}><MixedName>{s.attribution}</MixedName></p>}
                  </Card>
                ))}
              </ul>
            ))}
            {/* one card that points at the regulator's lists, not a list of its own: no count */}
            {dataGroup("data-datasets", d.datasets, undefined, () => (
              <Card className="mt-2 flex flex-col gap-1">
                <p className="text-sm text-muted-foreground max-w-measure">{d.datasetsLine}</p>
                <DataLink href={data.datasetsHref} />
              </Card>
            ))}
          </div>
        </Section>
      </div>
    </PageShell>
  );
}
