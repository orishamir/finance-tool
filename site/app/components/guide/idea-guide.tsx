// An idea guide (lib/idea-guides.ts): the beginner shape (D122, `BeginnerFrame`) with no product record behind it. Its words are its
// content file's, its name and lede copy's (`ideaGuide.pages`), its one chart the one its data names (`IdeaChart`), and every figure its
// words show a rule's figure the page ships (`strictFigure`) or a worked example of a method entry.
import { assertNever } from "@finance-tool/schema";
import { ideaGuide as copy } from "../../copy";
import type { IdeaGuideContent } from "../../content/guide/types";
import type { IdeaChartData, IdeaGuideData } from "../../lib/idea-guide.server";
import { computed, type SiteValue } from "../../lib/value";
import { PageShell } from "../shell";
import { IndexMoveCard } from "../guide-signature/index-move";
import { TrackSpreadCard } from "../guide-signature/track-spread";
import { FallRiseCard } from "../guide-signature/fall-rise";
import { SignatureCard } from "../guide-signature";
import { BeginnerFrame, strictFigure } from "./beginner-guide";
import type { ReactElement } from "react";

export function IdeaGuide({ content, data }: { readonly content: IdeaGuideContent; readonly data: IdeaGuideData }): ReactElement {
  // a card opened here says where its rule is used: the card's file brings it (`withFetched`)
  const provenance = { rules: {}, heads: data.heads, figures: data.figures, terms: data.terms, dimensions: data.dimensions, today: data.today, ruleUses: {} };
  return (
    <PageShell current="guide" data={provenance}>
      <IdeaGuideBody content={content} data={data} />
    </PageShell>
  );
}

/** Each idea guide's one chart, from what its data holds for it. */
function IdeaChart({ chart, today, figure }: { readonly chart: IdeaChartData; readonly today: string; readonly figure: (ruleId: string, key: string) => SiteValue }): ReactElement {
  switch (chart.id) {
    case "market-index":
      return <IndexMoveCard today={today} />;
    case "investment-track":
      return <TrackSpreadCard data={chart.spread} today={today} figure={figure} />;
    case "share":
      return <FallRiseCard today={today} />;
    case "bond":
      return <SignatureCard id={chart.signature.id} data={chart.signature} today={today} />;
    default:
      return assertNever(chart);
  }
}

/** The page inside the site's frame: it reads the rule figures the page ships, for the figures its words show (`strictFigure`). */
export function IdeaGuideBody({ content, data }: { readonly content: IdeaGuideContent; readonly data: IdeaGuideData }): ReactElement {
  const page = copy.pages[data.id];
  const cp = {
    figure: strictFigure(data.figures, data.today, data.id, data.ownFigures),
    example: (value: number, unit: Parameters<typeof computed>[1], formula: string) => computed(value, unit, formula, {}, { today: data.today }),
  };
  return <BeginnerFrame title={page.name} lede={page.lede} explainTitle={page.explain} explain={content.explain(cp)} chart={<IdeaChart chart={data.chart} today={data.today} figure={cp.figure} />} facts={content.facts(cp)} cards={content.deeper} related={data.related} didYouKnow={null} />;
}
