// The guides with no product record behind them (idea guides, D122 and D123), by their ids in the schema (`ideaGuideIds`): each id is the
// guide's address, `/guide/<id>`, and a key of the idea guides' content (content/guide/ideas.ts), its words (copy `ideaGuide.pages`) and its
// chart (components/guide/idea-guide.tsx). The route table (routes.ts) reads it too.
import { ideaGuideIds, type IdeaGuideId } from "@finance-tool/schema";

export { ideaGuideIds, type IdeaGuideId };

export const isIdeaGuideId = (id: string): id is IdeaGuideId => (ideaGuideIds as readonly string[]).includes(id);
