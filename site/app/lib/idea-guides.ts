// The guides with no product record behind them (idea guides, D122 and D123): each explains an idea a reader meets before choosing a
// product, in the beginner shape. Each id is the guide's address, `/guide/<id>`, and a key of the idea guides' content
// (content/guide/ideas.ts), its words (copy `ideaGuide.pages`) and its chart (components/guide/idea-guide.tsx). It imports nothing, so the
// route table (routes.ts) reads it too. The glossary names the same ids for a term's sense on such a guide (gen-terms.ts `OWN_GUIDES`).
//
// The index guide is at /guide/market-index, not /guide/index: the pre-rendered /guide is guide/index.html, which a static host may serve
// for /guide/index.

export const ideaGuideIds = ["market-index"] as const;

export type IdeaGuideId = (typeof ideaGuideIds)[number];

export const isIdeaGuideId = (id: string): id is IdeaGuideId => (ideaGuideIds as readonly string[]).includes(id);
