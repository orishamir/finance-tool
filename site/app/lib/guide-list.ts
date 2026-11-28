// The guide list (/guide, D123): six groups by what the reader wants to do, each entry a guide, or the place of one not written yet.
// The names and lines are in copy (`guideIndex.entries`); the well-known indices come from the exposure records.

import type { guideIndex } from "../copy";
import { guidePath } from "./site-paths";

type GuideEntryKey = keyof typeof guideIndex.entries;
type GuideGroupId = keyof typeof guideIndex.groups;

/** An entry of the list: the page its guide is on, or null while the guide is not written. A guide goes live by giving it a page. */
export interface GuideEntry {
  key: GuideEntryKey;
  page: string | null;
}

/** A group of cards, one per entry; or the well-known indices, one chip per equity index the exposure records hold. */
export type GuideGroup = { id: GuideGroupId; kind: "cards"; entries: readonly GuideEntry[] } | { id: GuideGroupId; kind: "equity-indices" };

const live = (key: GuideEntryKey, id: string): GuideEntry => ({ key, page: guidePath(id) });
const planned = (key: GuideEntryKey): GuideEntry => ({ key, page: null });

export const guideList: readonly GuideGroup[] = [
  { id: "soon", kind: "cards", entries: [live("current-account", "current-account"), live("deposit", "bank-deposit"), live("money-market-fund", "money-market-fund-daily"), live("makam", "makam")] },
  { id: "salary", kind: "cards", entries: [live("keren-hishtalmut", "keren-hishtalmut"), live("pension", "pension-comprehensive"), live("provident-for-annuity", "provident-for-annuity")] },
  { id: "own", kind: "cards", entries: [live("kupat-gemel-lehashkaa", "kupat-gemel-lehashkaa"), live("child-savings", "child-savings-provident")] },
  // the bond fund's guide is the fund with a set end until the one bond-fund guide is written (D123)
  { id: "market", kind: "cards", entries: [live("brokerage-account", "brokerage-account"), live("funds", "mutual-funds"), live("bond-fund", "limited-bond-fund")] },
  // the bond's guide is the government bond's until the one bond guide is written (D123)
  { id: "ideas", kind: "cards", entries: [planned("share"), live("bond", "government-bond"), planned("index"), planned("investment-track")] },
  { id: "indices", kind: "equity-indices" },
];
