// The guides with no product record behind them (idea guides, D122 and D123): each explains an idea a reader meets before choosing a
// product, in the beginner shape, at `/guide/<id>`. The one list of their ids: the site keys its route table, content, copy and chart on
// them (site/app/lib/idea-guides.ts), and a glossary term names its sense on such a guide by one (`termRecord.guide_ids`, written by
// packages/pipeline/scripts/gen-terms.ts), so a typo or a renamed guide fails the data check.
//
// The index guide is at /guide/market-index, not /guide/index: the pre-rendered /guide is guide/index.html, which a static host may serve
// for /guide/index.
import { z } from "zod";

export const ideaGuideId = z.enum(["market-index", "investment-track", "share", "bond"]);

export type IdeaGuideId = z.infer<typeof ideaGuideId>;

export const ideaGuideIds = ideaGuideId.options;
