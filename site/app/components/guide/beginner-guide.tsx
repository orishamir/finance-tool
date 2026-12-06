// A beginner guide (D122): the explanation beside its one chart, the few facts that matter, the pages that go deeper with the related
// guides, and "הידעת?". From `lg` the explanation and the chart sit side by side, 5 to 7; below that the chart comes after the words. The
// chart is the guide's signature visual, or where it has none the chart over time, in its narrow form; it has no section heading of its
// own: its card's question is the heading there.
import { useRef, type ReactNode, type ReactElement } from "react";
import { beginnerGuide as copy } from "../../copy";
import type { BeginnerGuideContent, DeeperPage } from "../../content/guide/types";
import type { AbroadView } from "../../lib/abroad";
import type { SignatureData } from "../../lib/guide-signature";
import type { Bundle, Timeline as TimelineRun } from "../../lib/engine";
import { ownBy, ruleFigure, type SiteValue } from "../../lib/value";
import type { RuleFigures } from "../../lib/rule-card-file";
import type { ProvenanceData } from "../provenance";
import { FactList, gershayim, LinkCards, Section, useStickyChart, type KeyFact, type LinkCardItem } from "../kit";
import { MQ, useMedia } from "../../lib/hooks";
import { PageShell } from "../shell";
import { hasSignatureVisual, SignatureCard } from "../guide-signature";
import { Timeline, type TimelineProps } from "../timeline/Timeline";
import { GuideAbroad } from "./abroad";
import { GuideHeader, RelatedChips } from "./sections";

export interface BeginnerGuideData {
  readonly id: string;
  readonly name: string;
  readonly lede: string | null;
  /** The guide's chart (its visual's data), or null where the run behind it could not be built. */
  readonly signature: SignatureData | null;
  /** The chart over time, on a guide with no signature visual: its run, the run on P-05, and what the product page passes it. */
  readonly timeline: { readonly bundle: Bundle; readonly initial: TimelineRun; readonly lock: NonNullable<TimelineProps["lock"]>; readonly cash: TimelineProps["cash"]; readonly lumpSum: boolean } | null;
  /** What members paid on average, by track (F-64), where the regulator's file has it. */
  readonly reportedFee: { readonly low: SiteValue; readonly high: SiteValue } | null;
  /** The address of each deeper page the product has. */
  readonly deeper: Partial<Readonly<Record<DeeperPage, string>>>;
  readonly related: readonly { readonly href: string; readonly label: string }[];
  /** The exposure pages the explanation links (the content's `exposureIds`), each with its address. */
  readonly exposures: readonly { readonly id: string; readonly href: string }[];
  readonly abroad: AbroadView | null;
  readonly today: string;
}

export function BeginnerGuide({ content, data, provenance }: { readonly content: BeginnerGuideContent; readonly data: BeginnerGuideData; readonly provenance: ProvenanceData }): ReactElement {
  return (
    <PageShell current="guide" data={provenance}>
      <BeginnerGuideBody content={content} data={data} figures={provenance.figures ?? {}} />
    </PageShell>
  );
}

/**
 * A figure of the rules' figures the page ships (`RuleFigures`), read on `today`. A figure they do not hold (a rule not shipped, a figure
 * renamed or not in force today) throws, so the pre-render fails rather than print a sentence with a gap: a beginner page has no line that stands in for one.
 * `own`, by rule id, the company whose own figures a rule's are on this page (D31, `ownContextGuides`): they read as sourced, with no "לפי החברה".
 */
export function strictFigure(rules: Readonly<Record<string, RuleFigures>>, today: string, page: string, own: Readonly<Record<string, string>> = {}): (ruleId: string, name: string) => SiteValue {
  return (ruleId, name) => {
    const r = rules[ruleId];
    if (!r) throw new Error(`guide ${page}: its words read ${ruleId}:${name}, but the page ships no figures of ${ruleId}`);
    const v = ruleFigure(r, name, today);
    if (!v) throw new Error(`guide ${page}: its words read ${ruleId}:${name}, which the record of ${ruleId} does not hold on ${today}`);
    const company = own[ruleId];
    return company !== undefined && company !== "" ? ownBy(v, company) : v;
  };
}

/** The page inside the site's frame: it reads the rule figures the page ships, for the figures its words show (`strictFigure`). */
export function BeginnerGuideBody({ content, data, figures }: { readonly content: BeginnerGuideContent; readonly data: BeginnerGuideData; readonly figures: Readonly<Record<string, RuleFigures>> }): ReactElement {
  const figure = strictFigure(figures, data.today, data.id);
  const exposure = (id: string): string => {
    const e = data.exposures.find((x) => x.id === id);
    if (!e) throw new Error(`guide ${data.id}: its words link the exposure ${id}, which the page does not ship (the content's exposureIds)`);
    return e.href;
  };
  const cp = { figure, exposure };
  const cards: readonly LinkCardItem[] = content.deeper.flatMap((c) => {
    const to = data.deeper[c.to];
    return to !== undefined && to !== "" ? [{ id: c.to, to, title: c.title, line: c.line }] : [];
  });
  const abroad = data.abroad && content.didYouKnow?.abroad ? <GuideAbroad view={data.abroad} words={content.didYouKnow.abroad} cp={cp} /> : null;
  const chart = hasSignatureVisual(data.id, data.signature) ? (
    <SignatureCard id={data.id} data={data.signature} today={data.today} />
  ) : data.timeline ? (
    <Timeline variant="narrow" bundle={data.timeline.bundle} initial={data.timeline.initial} wrapperName={data.name} ageMarker={{ ruleId: "TXG-04", figure: "age" }} lock={data.timeline.lock} cash={data.timeline.cash} lumpSum={data.timeline.lumpSum ? { note: null } : null} ceiling={content.ceilingNote ? { note: content.ceilingNote(cp) } : null} />
  ) : null;
  return <BeginnerFrame title={data.name} lede={data.lede} explainTitle={content.titles.explain} explain={content.explain(cp)} chart={chart} facts={content.facts({ ...cp, reportedFee: data.reportedFee })} cards={cards} related={data.related} didYouKnow={abroad} />;
}

/**
 * The beginner shape (D122), whatever stands behind the guide: the header, the explanation beside its one chart, the few facts that matter,
 * the pages that go deeper with the related guides, and "הידעת?". A product's guide and an idea guide each fill it from their own data.
 */
export function BeginnerFrame({ title, lede, explainTitle, explain, chart, facts, cards, related, didYouKnow }: {
  readonly title: string;
  readonly lede: string | null;
  readonly explainTitle: string;
  readonly explain: ReactNode;
  /** The guide's one chart, in its card; null where it has none. From `lg` it stays in view beside the explanation as it scrolls. */
  readonly chart: ReactNode;
  readonly facts: readonly KeyFact[];
  readonly cards: readonly LinkCardItem[];
  readonly related: readonly { readonly href: string; readonly label: string }[];
  readonly didYouKnow: ReactNode;
}): ReactElement {
  return (
    <div className="flex flex-col gap-section">
      <GuideHeader title={gershayim(title)} lede={lede && gershayim(lede)} />
      <div className="grid grid-cols-1 gap-section lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:items-start">
        <Section id="what" title={explainTitle}>
          <div className="flex flex-col gap-4 max-w-measure">{explain}</div>
        </Section>
        {chart && (
          // the chart's box runs the row's height, so the chart has the explanation's length to stay in view along
          <div id="numbers" className="anchor-target min-w-0 lg:self-stretch">
            <StickyChart>{chart}</StickyChart>
          </div>
        )}
      </div>
      <Section id="facts" title={copy.facts}>
        <FactList items={facts} />
      </Section>
      {(cards.length > 0 || related.length > 0) && (
        <Section id="deeper" title={copy.deeper}>
          {cards.length > 0 && <LinkCards items={cards} />}
          {related.length > 0 && <Related items={related} />}
        </Section>
      )}
      {didYouKnow && (
        <Section id="did-you-know" title={copy.didYouKnow}>
          {didYouKnow}
        </Section>
      )}
    </div>
  );
}

/**
 * The chart held in view beside the explanation from `lg` (`useStickyChart`); below that it flows after the words. `data-sticky-chart` is
 * what the layout check scrolls past. Only while held it is marked `data-keep-clear`, as a chart held by its foot sits where the site's
 * "back to the top" stands; on a phone the chart passes once with the page and the button stays.
 */
function StickyChart({ children }: { readonly children: ReactNode }): ReactElement {
  const held = useRef<HTMLDivElement>(null);
  const wide = useMedia(MQ.lg);
  useStickyChart(held, wide);
  return (
    <div ref={held} className="lg:sticky" data-sticky-chart="" {...(wide ? { "data-keep-clear": "" } : {})}>
      {children}
    </div>
  );
}

function Related({ items }: { readonly items: readonly { readonly href: string; readonly label: string }[] }): ReactNode {
  return (
    <Section as="div" level="card" heading="h3" gap="snug" title={copy.related}>
      <div className="flex flex-wrap items-center gap-2">
        <RelatedChips items={items} />
      </div>
    </Section>
  );
}
