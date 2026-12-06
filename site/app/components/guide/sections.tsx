// Guide page components (design-spec 2): section index, sections, the facts with their rules, fee table, tax steps,
// dimension checklist, related products, term table, institution chips.
import { useEffect, useState, type ReactNode, type ReactElement } from "react";
import type { FeeRowKind } from "../../lib/guide-fees";
import { companyPath, dealPagePath } from "../../lib/site-paths";
import { Link, useParams } from "react-router";
import { feePageLink, guide as copy, guideIndex, trackBrowser } from "../../copy";
import type { Strength } from "../../lib/value";
import { IconCheck, IconChevronDown, IconDrillIn, IconLock, IconMinus } from "../icons";
import { IdRef, RuleTitleList, StrengthLabel } from "../provenance";
import { Breadcrumb } from "../shell";
import { Card, cx, Disclosure, gershayim, GoLink, HelpMark, KeyValueList, PageHead, Section, Stat, StatRow, TableCols, TextLink, MixedName } from "../kit";

export interface SectionDef {
  readonly id: string;
  readonly title: string;
}

export function useCurrentSection(ids: readonly string[]): string {
  const [current, setCurrent] = useState(ids[0] ?? "");
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => Boolean(e));
    if (els.length === 0) return;
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : Number.POSITIVE_INFINITY);
        const best = [...visible.entries()].filter(([, top]) => Number.isFinite(top)).toSorted((a, b) => a[1] - b[1])[0];
        if (best) setCurrent(best[0]);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.1] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return current;
}

export function SectionIndex({ sections, current }: { readonly sections: readonly SectionDef[]; readonly current: string }): ReactElement {
  return (
    <>
      <nav aria-label={copy.indexTitle} className="lg:hidden sticky top-14 z-(--z-sticky) bg-background/95 backdrop-blur -mx-gutter px-gutter py-2 overflow-x-auto scrollbar-none">
        <ul className="flex gap-2 w-max">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} aria-current={current === s.id ? "location" : undefined} className={cx("sec-chip", current === s.id && "sec-chip-on")}>
                {/* the title laid out twice, once at the chosen weight and unseen: the strip keeps its widths while the chosen chip moves on a scroll */}
                <span className="inline-grid *:[grid-area:1/1]">
                  <span aria-hidden="true" className="invisible font-semibold">
                    {s.title}
                  </span>
                  <span>{s.title}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {/* lg:mt-8 is PageHead's top padding: the index starts level with the way back above the title */}
      <nav aria-label={copy.indexTitle} className="hidden lg:block w-[200px] shrink-0 sticky top-24 self-start lg:mt-8 text-sm">
        <span className="block text-xs text-muted-foreground ps-3.5 pb-1.5">{copy.indexTitle}</span>
        <ul>
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} aria-current={current === s.id ? "location" : undefined} className={cx("flex items-center min-h-target py-2.5 px-3.5 border-s-2 hover:text-foreground", current === s.id ? "border-primary text-foreground font-medium" : "border-border text-muted-foreground")}>
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/**
 * A guide page's columns: the section index beside the page's header and sections. The header (`GuideHeader`, the first child) carries the
 * page's top padding.
 */
export function GuideFrame({ sections, current, children }: { readonly sections: readonly SectionDef[]; readonly current: string; readonly children: ReactNode }): ReactElement {
  return (
    <div className="lg:flex lg:gap-12">
      <SectionIndex sections={sections} current={current} />
      <div className="flex-1 min-w-0 flex flex-col gap-section">
        {children}
      </div>
    </div>
  );
}

/** One of the facts a guide opens with: what it is, in the words of the section that holds it, and its value. */
export interface GlanceItem {
  readonly id: string;
  readonly label: ReactNode;
  readonly value: ReactNode;
}

/**
 * A guide page's header: the page's head (the way back to the guide, the title, the `lede`, then what the page adds under it). `glance`
 * is the product's main facts in one card, each as its section states it: under the head, and beside it from `xl`, where the room is.
 */
export function GuideHeader({ title, lede, children, glance = [] }: { readonly title: string; readonly lede?: ReactNode; readonly children?: ReactNode; readonly glance?: readonly GlanceItem[] }): ReactElement {
  return (
    <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,38rem)_minmax(0,1fr)] xl:items-end xl:gap-x-12">
      <PageHead crumb={<Breadcrumb parent={{ href: "/guide", label: guideIndex.title }} current={title} />} title={title} lede={lede}>
        {children}
      </PageHead>
      {/* one fact alone is no summary: the card shows from two */}
      {glance.length > 1 && (
        <Card pad="snug" className="max-w-measure xl:max-w-none">
          <StatRow cols={2}>
            {glance.map((g) => (
              <Stat key={g.id} label={g.label}>
                {g.value}
              </Stat>
            ))}
          </StatRow>
        </Card>
      )}
    </div>
  );
}

/**
 * A section of a guide page, opened by a hairline across the page. Its blocks keep the prose measure, so words, lists and tables share
 * one edge; a block marked `data-wide` (a drawing, a grid of cards) takes the page's width.
 */
export function GuideSection({ id, title, children, className }: { readonly id: string; readonly title: string; readonly children: ReactNode; readonly className?: string }): ReactElement {
  return (
    <Section id={id} title={title} className={cx("border-t border-border pt-8", className)}>
      <div className="flex flex-col gap-4 [&>*:not([data-wide])]:max-w-measure">{children}</div>
    </Section>
  );
}

/**
 * A part of a guide section under a small heading of its own, so a long section reads in short pieces (guidelines/wording.md): the
 * section's opening paragraphs come before the first part, and each part says one thing. `id` makes the part a target of in-page links
 * (a folded product's own section, `guideFoldSections`).
 */
export function GuidePart({ id, title, children }: { readonly id?: string; readonly title: string; readonly children: ReactNode }): ReactElement {
  return (
    <Section id={id} as="div" level="card" heading="h3" gap="snug" title={title}>
      {children}
    </Section>
  );
}

/**
 * Detail inside a guide section that only a specialist needs (an index maker's entry conditions, a fund's tracking asset): one
 * closed line in the link colour that names what it holds, and the detail under it once opened. It sits after the text it adds
 * to, so a glossary term it names for the first time on the page is still the page's first use.
 */
export function GuideFold({ label, children }: { readonly label: string; readonly children: ReactNode }): ReactElement {
  return (
    <Disclosure look="link" label={label}>
      <div className="flex flex-col gap-3 pb-2">{children}</div>
    </Disclosure>
  );
}

export interface RuleRowItem {
  readonly id: string;
  readonly label: ReactNode;
  /** The row's words, carrying its rules: the phrase that states each rule is a `Ruled`, and a figure from a rule opens it from its
   *  sheet (D116). A rule no words and no figure in the row state is not shown in it. */
  readonly value: ReactNode;
  readonly line?: ReactNode;
  readonly tag?: ReactNode;
  readonly lead?: ReactNode;
}

/** The guide page's facts as the kit's key/value rows (design-spec 2); the words of a row that state a rule open it (`Ruled`, D116). */
export function RuleRows({ items }: { readonly items: readonly RuleRowItem[] }): ReactElement {
  return <KeyValueList rows items={items.map((it) => ({ id: it.id, label: it.label, value: it.value, tag: it.tag, line: it.line, lead: it.lead }))} />;
}

export interface FeeRow {
  readonly id: string;
  /** Absent on the rows the table adds by itself (direct expenses, no exit fee). */
  readonly kind?: FeeRowKind;
  readonly name: string;
  readonly base: string;
  readonly cap: ReactNode;
  /** Under the cap: the case it holds in and what holds where it does not bind (a cap that binds banks only), from its record. */
  readonly capNote?: ReactNode;
  readonly tag?: ReactNode;
  /** "תלוי בחברה" and the companies whose own rate the site holds for this fee (D30), under the cap. */
  readonly varies?: ReactNode;
  /** What the collected managers' binding documents charge for this fee, over all of them (F-105), under the cap. */
  readonly range?: ReactNode;
  /** The cell holds a cap the fee regulations set. */
  readonly regsCap?: boolean;
}

/**
 * `feePage`: the fee page builds a deal of this guide's product (its record lists a fee base); without one the guide does not send the reader there.
 * The cap column's head says whose caps it holds, read from the rows: "התקרה שבתקנות" where a row holds a cap the fee regulations set
 * (`regsCap`), since such a cap is the regulations' and never "the law's" (copy.md 3, guard 18), and a cell of that table with no cap says so
 * in its own words; "תקרה בחוק", the general head, where no row holds one. A phone, whose rows have no heads, says it in the first sentence
 * under them.
 */
export function FeeTable({ fees, note, feePage }: { readonly fees: readonly FeeRow[]; readonly note: ReactNode; readonly feePage: boolean }): ReactElement {
  const { id } = useParams();
  const cap = fees.some((f) => f.regsCap) ? "regs" : "law";
  return (
    <div className="flex flex-col gap-3">
      <Card className="md:hidden flex flex-col divide-y divide-border p-0 md:p-0">
        {fees.map((f) => (
          <div key={f.id} className="flex flex-col gap-1 p-4">
            <h3 className="font-semibold">{f.name}</h3>
            <span className="text-sm text-muted-foreground">{f.base}</span>
            <span className="flex flex-wrap items-center gap-2">
              {f.cap}
              {f.tag}
            </span>
            {f.capNote && <span className="block text-sm text-muted-foreground">{f.capNote}</span>}
            {f.range && <span className="block text-sm text-muted-foreground">{f.range}</span>}
            {f.varies && <span className="block">{f.varies}</span>}
          </div>
        ))}
      </Card>
      <Card className="hidden md:block p-0 md:p-0 overflow-hidden">
        <table className="tbl">
          <TableCols widths={["26%", "34%", "40%"]} />
          <thead>
            <tr>
              <th scope="col">{copy.feeTable.type}</th>
              <th scope="col">{copy.feeTable.base}</th>
              <th scope="col">{copy.feeTable.cap[cap]}</th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.name}</th>
                <td className="text-muted-foreground">{f.base}</td>
                <td>
                  <span className="flex flex-wrap items-center gap-2">
                    {f.cap}
                    {f.tag}
                  </span>
                  {f.capNote && <span className="block pt-1 text-sm text-muted-foreground">{f.capNote}</span>}
                  {f.range && <span className="block pt-1 text-sm text-muted-foreground">{f.range}</span>}
                  {f.varies && <span className="block pt-1">{f.varies}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-sm text-muted-foreground max-w-measure">
        <span className="md:hidden">{copy.feeCapsPhone[cap]} </span>
        {note}
      </p>
      {id && feePage && (
        <TextLink look="line" to={dealPagePath({ wrapper: id })} className="self-start">
          {feePageLink}
        </TextLink>
      )}
    </div>
  );
}

export interface TaxStep {
  readonly id: string;
  readonly when: string;
  readonly headline: ReactNode;
  readonly text: ReactNode;
  readonly tag?: ReactNode;
  readonly alt?: ReactNode;
}

/**
 * The three moments of the money as a rail of 28px circles: one under the other on a phone, the line at the start side and a down
 * chevron in each (UX fix 22); side by side across the page from `lg`, the line along the top and the arrow pointing the way the
 * money goes.
 */
export function TaxSteps({ steps }: { readonly steps: readonly TaxStep[] }): ReactElement {
  return (
    <ol data-wide className="flex flex-col lg:grid lg:grid-cols-3">
      {steps.map((s, i) => (
        <li key={s.id} className="relative ps-10 pb-6 last:pb-0 lg:ps-0 lg:pb-0 lg:pt-11 lg:pe-8">
          {i < steps.length - 1 && <span className="absolute bg-border inset-s-[13px] top-7 bottom-0 w-0.5 lg:inset-s-7 lg:inset-e-0 lg:top-[13px] lg:bottom-auto lg:w-auto lg:h-0.5" aria-hidden="true" />}
          <span className="absolute inset-s-0 top-0 size-7 rounded-full border-2 border-primary bg-card flex items-center justify-center text-primary" aria-hidden="true">
            <span className="lg:hidden">
              <IconChevronDown size={16} />
            </span>
            <span className="max-lg:hidden">
              <IconDrillIn size={16} />
            </span>
          </span>
          <div className="flex flex-col gap-1 lg:h-full">
            <span className="text-sm text-muted-foreground">{s.when}</span>
            <span className="font-medium lg:text-lg lg:font-semibold">{s.headline}</span>
            <span className="text-sm">{s.text}</span>
            {s.tag}
            {s.alt && <span className="text-sm text-muted-foreground">{s.alt}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export interface ChecklistRowView {
  readonly id: string;
  readonly name: string;
  readonly explanation: string;
  /** `uncovered`: no rule the product's record cites answers the question yet, which is not the same as the question not applying. */
  readonly mark: "covered" | "uncovered" | "blocked";
  readonly code?: string;
  readonly rules: readonly string[];
  readonly weak?: Strength | null;
  readonly applies?: ReactNode;
}

/**
 * A row's mark from the product record's dimension mark (data-schema 3.3): `covered`; `blocked:<question>` or a bare `blocked`, with its
 * open question where it names one; and a dimension the record has no mark for, which no rule it cites carries, is not covered yet.
 */
export function checklistMark(mark: string | undefined): Pick<ChecklistRowView, "mark" | "code"> {
  if (mark === "covered") return { mark: "covered" };
  if (mark === "blocked") return { mark: "blocked" };
  if (mark?.startsWith("blocked:") === true) return { mark: "blocked", code: mark.slice("blocked:".length) };
  return { mark: "uncovered" };
}

/** A dimension's row: its mark, its name and its state in sight; the question it asks and, while it is blocked, that the site does not compute
 *  it are its "?" beside the name; the rules behind it fold under it. */
function ChecklistRow({ r }: { readonly r: ChecklistRowView }): ReactElement {
  const endsSentence = /[.!?:]$/.test(r.explanation.trim());
  const help = `${gershayim(r.explanation)}${r.mark === "blocked" && !endsSentence ? "." : ""}${r.mark === "blocked" ? ` ${copy.checklist.blockedLast}` : ""}`;
  return (
    <li className="flex gap-3 py-3 border-b border-border">
      <span className="shrink-0 mt-0.5" aria-hidden="true">
        {r.mark === "covered" ? <IconCheck size={24} className="text-positive" /> : r.mark === "blocked" ? <IconLock size={24} className="text-blocked" /> : <IconMinus size={24} className="text-muted-foreground" />}
      </span>
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">
            {r.name} <HelpMark about={r.name} text={help} />
          </span>
          <span className={cx("text-xs", r.mark === "covered" ? "text-positive-foreground" : r.mark === "blocked" ? "text-blocked-foreground" : "text-muted-foreground")}>
            {r.mark === "covered" ? copy.checklist.considered : r.mark === "uncovered" ? copy.checklist.uncovered : <>{copy.checklist.blockedMark} {r.code !== undefined && r.code !== "" ? <IdRef id={r.code} /> : null}</>}
          </span>
          {r.weak && (r.weak === "institution" || r.weak === "secondary") && <StrengthLabel strength={r.weak} />}
          {r.applies}
        </span>
        {r.rules.length > 0 && (
          <Disclosure look="link" label={copy.checklist.expand} summaryClassName="text-xs [&>svg]:size-4">
            {/* a list whose rows are the rules themselves: each by its title (D101) */}
            <RuleTitleList ids={r.rules} className="pb-2" />
          </Disclosure>
        )}
      </div>
    </li>
  );
}

/**
 * What the site took into account for this product: the open questions first, as rows, and the full list
 * (every question the site asks of every product) one tap away. It is the site's coverage, not a to-do list for the person.
 */
export function DimensionChecklist({ rows }: { readonly rows: readonly ChecklistRowView[] }): ReactElement {
  const blocked = rows.filter((r) => r.mark === "blocked");
  return (
    <div className="flex flex-col gap-3">
      {blocked.length > 0 && (
        <>
          <p className="text-sm text-blocked-foreground flex items-center gap-2">
            <IconLock size={16} className="text-blocked" />
            {copy.checklist.blocked} {blocked.map((r) => r.name).join(", ")}
          </p>
          <ul className="grid lg:grid-cols-2 gap-x-8">
            {blocked.map((r) => (
              <ChecklistRow key={r.id} r={r} />
            ))}
          </ul>
        </>
      )}
      <Disclosure look="link" label={copy.checklist.showAll} openLabel={copy.checklist.hideAll}>
        <ul className="grid lg:grid-cols-2 gap-x-8">
          {rows.map((r) => (
            <ChecklistRow key={r.id} r={r} />
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}

/** Other guides, each a chip that opens it. */
export function RelatedChips({ items }: { readonly items: readonly { readonly href: string; readonly label: string }[] }): ReactElement {
  return (
    <>
      {items.map((it) => (
        <Link key={it.href} to={it.href} className="a-chip">
          {gershayim(it.label)}
        </Link>
      ))}
    </>
  );
}

export function RelatedProducts({ items, label = copy.related }: { readonly items: readonly { readonly href: string; readonly label: string }[]; readonly label?: string }): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>{label}</span>
      <RelatedChips items={items} />
    </p>
  );
}

/** The links to the exposures a product can hold. */
export function ExposureLinks({ items }: { readonly items: readonly { readonly id: string; readonly name: string; readonly href: string }[] }): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>{copy.exposuresRow}</span>
      {items.map((it) => (
        <Link key={it.id} to={it.href} className="a-chip">
          {gershayim(it.name)}
        </Link>
      ))}
    </p>
  );
}

/** The companies that offer a product, each a link to its page on a line of its own (a 44 px target), in two columns from `md`. */
function CompanyColumns({ companies }: { readonly companies: readonly { readonly id: string; readonly name: string }[] }): ReactElement {
  return (
    <ul className="text-sm md:columns-2 md:gap-x-10">
      {companies.map((c) => (
        <li key={c.id} className="flex break-inside-avoid">
          <TextLink to={companyPath(c.id)} look="line">
            <MixedName>{c.name}</MixedName>
          </TextLink>
        </li>
      ))}
    </ul>
  );
}

/** The companies that offer the product, behind one toggle; the "all companies" link stays outside. */
export function InstitutionChips({ companies, allHref, tracks }: { readonly companies: readonly { readonly id: string; readonly name: string }[]; readonly allHref: string; /** The product's track browser (`/tracks/<id>`) and the product's name, for the link to every company's tracks of it. */ readonly tracks?: { readonly href: string; readonly name: string } }): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      {companies.length > 0 && (
        <Disclosure look="link" label={copy.companiesShow} openLabel={copy.companiesHide}>
          <div className="pb-2">
            <CompanyColumns companies={companies} />
          </div>
        </Disclosure>
      )}
      <GoLink to={allHref} className="self-start">
        {copy.allCompanies}
      </GoLink>
      {tracks && (
        <GoLink to={tracks.href} className="self-start">
          {trackBrowser.guideLink.before}
          {tracks.name}
          {trackBrowser.guideLink.after}
        </GoLink>
      )}
    </div>
  );
}
