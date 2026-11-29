// The data of an idea guide (lib/idea-guides.ts): a prose guide's (its rules, the glossary cards its words open and what the rule cards
// need, `proseGuideData`), with each word's sense this guide's where the glossary names one, and the related guides it links where they
// are written.
import { guideIndex } from "../copy";
import { ideaContent } from "../content/guide/ideas";
import { entryPage } from "./guide-list";
import type { IdeaGuideId } from "./idea-guides";
import { proseGuideData } from "./prose-guide.server";

export function ideaGuideData(id: IdeaGuideId) {
  const content = ideaContent[id];
  // a guide not written yet has no chip: the list keeps its place, and the chip comes when its page does
  const related = content.relatedEntries.flatMap((key) => {
    const page = entryPage(key);
    return page ? [{ href: page, label: guideIndex.entries[key].name }] : [];
  });
  return { id, ...proseGuideData({ content: id, termIds: content.termIds, product: content.termProduct, guide: id }), related };
}

export type IdeaGuideData = ReturnType<typeof ideaGuideData>;
