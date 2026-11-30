// A beginner guide (D122): the explanation beside its one chart, the few facts that matter, the pages that go deeper with the related
// guides, and "הידעת?". From `lg` the explanation and the chart sit side by side, 5 to 7; below that the chart comes after the words. The
// chart is the guide's signature visual, or where it has none the chart over time, in its narrow form; it has no section heading of its
// own: its card's question is the heading there.
import { useRef, type ReactNode } from "react";
import { beginnerGuide as copy } from "../../copy";
import type { BeginnerGuideContent, DeeperPage } from "../../content/guide/types";
import type { AbroadView } from "../../lib/abroad";
import type { SignatureData } from "../../lib/guide-signature";
import type { Bundle, Timeline as TimelineRun } from "../../lib/engine";
import { ruleFigure, type SiteValue } from "../../lib/value";
import type { RuleFigures } from "../../lib/rule-card-file";
import type { ProvenanceData } from "../provenance";
import { FactList, gershayim, LinkCards, Section, useStickyColumn, type KeyFact, type LinkCardItem } from "../kit";
import { MQ, useMedia } from "../../lib/hooks";
import { PageShell } from "../shell";
import { hasSignatureVisual, SignatureCard } from "../guide-signature";
import { Timeline, type TimelineProps } from "../timeline/Timeline";
import { GuideAbroad } from "./abroad";
import { GuideHeader, RelatedChips } from "./sections";

export interface BeginnerGuideData {
  id: string;
  name: string;
  lede: string | null;
  /** The guide's chart (its visual's data), or null where the run behind it could not be built. */
  signature: SignatureData | null;
  /** The chart over time, on a guide with no signature visual: its run, the run on P-05, and what the product page passes it. */
  timeline: { bundle: Bundle; initial: TimelineRun; lock: NonNullable<TimelineProps["lock"]>; cash: TimelineProps["cash"]; lumpSum: boolean } | null;
  /** What members paid on average, by track (F-64), where the regulator's file has it. */
  reportedFee: { low: SiteValue; high: SiteValue } | null;
  /** The address of each deeper page the product has. */
  deeper: Partial<Record<DeeperPage, string>>;
  related: { href: string; label: string }[];
  /** The exposure pages the explanation links (the content's `exposureIds`), each with its address. */
  exposures: { id: string; href: string }[];
  abroad: AbroadView | null;
  today: string;
}

export function BeginnerGuide({ content, data, provenance }: { content: BeginnerGuideContent; data: BeginnerGuideData; provenance: ProvenanceData }) {
  return (
    <PageShell current="guide" data={provenance}>
      <BeginnerGuideBody content={content} data={data} figures={provenance.figures ?? {}} />
    </PageShell>
  );
}

/**
 * A figure of the rules' figures the page ships (`RuleFigures`), read on `today`. A figure they do not hold (a rule not shipped, a figure
 * renamed or not in force today) throws, so the pre-render fails rather than print a sentence with a gap: a beginner page has no line that stands in for one.
 */
export function strictFigure(rules: Readonly<Record<string, RuleFigures>>, today: string, page: string): (ruleId: string, name: string) => SiteValue {
  return (ruleId, name) => {
    const r = rules[ruleId];
    if (!r) throw new Error(`guide ${page}: its words read ${ruleId}:${name}, but the page ships no figures of ${ruleId}`);
    const v = ruleFigure(r, name, today);
    if (!v) throw new Error(`guide ${page}: its words read ${ruleId}:${name}, which the record of ${ruleId} does not hold on ${today}`);
    return v;
  };
}

/** The page inside the site's frame: it reads the rule figures the page ships, for the figures its words show (`strictFigure`). */
export function BeginnerGuideBody({ content, data, figures }: { content: BeginnerGuideContent; data: BeginnerGuideData; figures: Readonly<Record<string, RuleFigures>> }) {
  const figure = strictFigure(figures, data.today, data.id);
  const exposure = (id: string): string => {
    const e = data.exposures.find((x) => x.id === id);
    if (!e) throw new Error(`guide ${data.id}: its words link the exposure ${id}, which the page does not ship (the content's exposureIds)`);
    return e.href;
  };
  const cp = { figure, exposure };
  const cards: LinkCardItem[] = content.deeper.flatMap((c) => {
    const to = data.deeper[c.to];
    return to ? [{ id: c.to, to, title: c.title, line: c.line }] : [];
  });
  const abroad = data.abroad && content.didYouKnow?.abroad ? <GuideAbroad view={data.abroad} words={content.didYouKnow.abroad} cp={cp} /> : null;
  const chart = hasSignatureVisual(data.id, data.signature) ? (
    <SignatureCard id={data.id} data={data.signature} today={data.today} />
  ) : data.timeline ? (
    <Timeline variant="narrow" bundle={data.timeline.bundle} initial={data.timeline.initial} wrapperName={data.name} ageMarker={{ ruleId: "TXG-04", figure: "age" }} lock={data.timeline.lock} cash={data.timeline.cash} lumpSum={data.timeline.lumpSum ? { note: null } : null} />
  ) : null;
  return <BeginnerFrame title={data.name} lede={data.lede} explainTitle={content.titles.explain} explain={content.explain(cp)} chart={chart} facts={content.facts({ ...cp, reportedFee: data.reportedFee })} cards={cards} related={data.related} didYouKnow={abroad} />;
}

/**
 * The beginner shape (D122), whatever stands behind the guide: the header, the explanation beside its one chart, the few facts that matter,
 * the pages that go deeper with the related guides, and "הידעת?". A product's guide and an idea guide each fill it from their own data.
 */
export function BeginnerFrame({ title, lede, explainTitle, explain, chart, chartPlace = "flow", facts, cards, related, didYouKnow }: {
  title: string;
  lede: string | null;
  explainTitle: string;
  explain: ReactNode;
  /** The guide's one chart, in its card; null where it has none. */
  chart: ReactNode;
  /** `sticky`: from `lg`, the chart stays in view beside the explanation as it scrolls (a chart short enough to read beside every part of it). */
  chartPlace?: "flow" | "sticky";
  facts: KeyFact[];
  cards: readonly LinkCardItem[];
  related: { href: string; label: string }[];
  didYouKnow: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-section">
      <GuideHeader title={gershayim(title)} lede={lede && gershayim(lede)} />
      <div className="grid grid-cols-1 gap-section lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:items-start">
        <Section id="what" title={explainTitle}>
          <div className="flex flex-col gap-4 max-w-measure">{explain}</div>
        </Section>
        {chart && (
          // a sticky chart's box runs the row's height, so the chart has the explanation's length to stay in view along
          <div id="numbers" className={chartPlace === "sticky" ? "anchor-target min-w-0 lg:self-stretch" : "anchor-target min-w-0"}>
            {chartPlace === "sticky" ? <StickyChart>{chart}</StickyChart> : chart}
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

/** The chart held in view beside the explanation from `lg` (`useStickyColumn`); below that it flows after the words. */
function StickyChart({ children }: { children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  const wide = useMedia(MQ.lg);
  useStickyColumn(column, wide);
  return (
    <div ref={column} className="lg:sticky scrollbar-none">
      {children}
    </div>
  );
}

function Related({ items }: { items: { href: string; label: string }[] }): ReactNode {
  return (
    <Section as="div" level="card" heading="h3" gap="snug" title={copy.related}>
      <div className="flex flex-wrap items-center gap-2">
        <RelatedChips items={items} />
      </div>
    </Section>
  );
}
