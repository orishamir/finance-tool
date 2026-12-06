// A guide page that is prose only: the header, then each section of the copy in order, its block from the page's content file.
import type { ReactNode, ReactElement } from "react";
import type { ProseGuideData } from "../../lib/prose-guide.server";
import { ruleFigure, type SiteValue } from "../../lib/value";
import { PageShell } from "../shell";
import { GuideFrame, GuideHeader, GuideSection, useCurrentSection, type SectionDef } from "./sections";

export type RuleFigure = (ruleId: string, name: string) => SiteValue | null;

export function ProseGuide<Id extends string>({ copy, data, body, children }: {
  readonly copy: { readonly title: string; readonly lede: string; readonly sections: readonly (SectionDef & { readonly id: Id })[] };
  readonly data: ProseGuideData;
  /** Each section's block, given the page's rule figures. */
  readonly body: (figure: RuleFigure) => Readonly<Record<Id, ReactNode>>;
  /** What follows the last section. */
  readonly children?: ReactNode;
}): ReactElement {
  const figures = data.figures;
  const figure: RuleFigure = (id, name) => (figures[id] ? ruleFigure(figures[id], name, data.today) : null);
  // a card opened here says where its rule is used: the card's file brings it (`withFetched`)
  const pd = { rules: {}, heads: data.heads, figures, terms: data.terms, dimensions: data.dimensions, today: data.today, ruleUses: {} };
  const current = useCurrentSection(copy.sections.map((s) => s.id));
  const blocks = body(figure);
  return (
    <PageShell current="guide" data={pd}>
      <GuideFrame sections={copy.sections} current={current}>
        <GuideHeader title={copy.title} lede={copy.lede} />
        {copy.sections.map((s) => (
          <GuideSection key={s.id} id={s.id} title={s.title}>
            {blocks[s.id]}
          </GuideSection>
        ))}
        {children}
      </GuideFrame>
    </PageShell>
  );
}
