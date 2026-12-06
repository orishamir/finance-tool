// The words of each idea guide (lib/idea-guides.ts), by its id: a guide in the beginner shape with no product record behind it.
import type { IdeaGuideId } from "../../lib/idea-guides";
import type { IdeaGuideContent } from "./types";
import { content as marketIndex } from "./market-index";
import { content as investmentTrack } from "./investment-track";
import { content as share } from "./share";
import { content as bond } from "./bond";

export const ideaContent: Readonly<Record<IdeaGuideId, IdeaGuideContent>> = {
  "market-index": marketIndex,
  "investment-track": investmentTrack,
  share,
  bond,
};
