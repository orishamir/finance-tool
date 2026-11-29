// An idea guide (lib/idea-guides.ts): the beginner shape (D122, `BeginnerFrame`) with no product record behind it. Its words are its
// content file's, its name and lede copy's (`ideaGuide.pages`), its one chart the one `ideaCharts` names, and every figure its words show a
// rule record's the page ships (`strictFigure`) or a worked example of a method entry.
import type { ComponentType } from "react";
import type { RuleRecord } from "@finance-tool/schema";
import { ideaGuide as copy } from "../../copy";
import type { IdeaGuideContent } from "../../content/guide/types";
import type { IdeaGuideData } from "../../lib/idea-guide.server";
import type { IdeaGuideId } from "../../lib/idea-guides";
import { computed } from "../../lib/value";
import { PageShell } from "../shell";
import { IndexMoveCard } from "../guide-signature/index-move";
import { BeginnerFrame, strictFigure } from "./beginner-guide";

/** Each idea guide's one chart, by its id. */
const ideaCharts: Record<IdeaGuideId, ComponentType<{ today: string }>> = {
  "market-index": IndexMoveCard,
};

export function IdeaGuide({ content, data }: { content: IdeaGuideContent; data: IdeaGuideData & { id: IdeaGuideId } }) {
  const rules = data.rules as Record<string, RuleRecord>;
  const page = copy.pages[data.id];
  const Chart = ideaCharts[data.id];
  const provenance = { rules, pointed: data.pointed as Record<string, RuleRecord>, heads: data.heads, terms: data.terms, dimensions: data.dimensions, today: data.today, ruleUses: data.ruleUses };
  const cp = {
    figure: strictFigure(rules, data.today, data.id),
    example: (value: number, unit: Parameters<typeof computed>[1], formula: string) => computed(value, unit, formula, {}, { today: data.today }),
  };
  return (
    <PageShell current="guide" data={provenance}>
      <BeginnerFrame title={page.name} lede={page.lede} explainTitle={page.explain} explain={content.explain(cp)} chart={<Chart today={data.today} />} facts={content.facts(cp)} cards={content.deeper} related={data.related} didYouKnow={null} />
    </PageShell>
  );
}
