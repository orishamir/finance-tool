// An idea guide (lib/idea-guides.ts): the beginner shape (D122, `BeginnerFrame`) with no product record behind it. Its words are its
// content file's, its name and lede copy's (`ideaGuide.pages`), its one chart the one its data names (`IdeaChart`), and every figure its
// words show a rule record's the page ships (`strictFigure`) or a worked example of a method entry.
import { assertNever } from "@finance-tool/schema";
import { ideaGuide as copy } from "../../copy";
import type { IdeaGuideContent } from "../../content/guide/types";
import type { IdeaChartData, IdeaGuideData } from "../../lib/idea-guide.server";
import { computed } from "../../lib/value";
import { PageShell } from "../shell";
import { IndexMoveCard } from "../guide-signature/index-move";
import { BeginnerFrame, strictFigure } from "./beginner-guide";

export function IdeaGuide({ content, data }: { content: IdeaGuideContent; data: IdeaGuideData }) {
  const provenance = { rules: data.rules, pointed: data.pointed, heads: data.heads, terms: data.terms, dimensions: data.dimensions, today: data.today, ruleUses: data.ruleUses };
  return (
    <PageShell current="guide" data={provenance}>
      <IdeaGuideBody content={content} data={data} />
    </PageShell>
  );
}

/** Each idea guide's one chart, from what its data holds for it. */
function IdeaChart({ chart, today }: { chart: IdeaChartData; today: string }) {
  switch (chart.id) {
    case "market-index":
      return <IndexMoveCard today={today} />;
    default:
      return assertNever(chart.id);
  }
}

/** The page inside the site's frame: it reads the rule records the page ships, for the figures its words show (`strictFigure`). */
export function IdeaGuideBody({ content, data }: { content: IdeaGuideContent; data: IdeaGuideData }) {
  const page = copy.pages[data.id];
  const cp = {
    figure: strictFigure(data.rules, data.today, data.id),
    example: (value: number, unit: Parameters<typeof computed>[1], formula: string) => computed(value, unit, formula, {}, { today: data.today }),
  };
  return <BeginnerFrame title={page.name} lede={page.lede} explainTitle={page.explain} explain={content.explain(cp)} chart={<IdeaChart chart={data.chart} today={data.today} />} facts={content.facts(cp)} cards={content.deeper} related={data.related} didYouKnow={null} />;
}
