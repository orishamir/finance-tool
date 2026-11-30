// The guide list (/guide, D123): six groups by what the reader wants to do, each entry a guide, or the place of one not written yet.
// The names and lines are in copy (`guideIndex.entries`); the well-known indices come from the exposure records.

import type { guideIndex } from "../copy";
import { guidePath } from "./site-paths";

/** An entry of the list, by its key in copy (`guideIndex.entries`). */
export type GuideEntryKey = keyof typeof guideIndex.entries;
type GuideGroupId = keyof typeof guideIndex.groups;

/** An entry of the list: the page its guide is on, or null while the guide is not written. A guide goes live by giving it a page. */
export interface GuideEntry {
  key: GuideEntryKey;
  page: string | null;
}

/** A group of cards, one per entry; or the well-known indices, one chip per equity index the exposure records hold. */
export type GuideGroup = { id: GuideGroupId; kind: "cards"; entries: readonly GuideEntry[] } | { id: GuideGroupId; kind: "equity-indices" };

/** The well-known indices in the order the founder drew them; an index record not named here follows, in file order. */
export const indexChipOrder: readonly string[] = ["index-sp500", "index-nasdaq100", "index-msci-world", "index-msci-acwi", "index-ta35", "index-ta90", "index-ta125"];
const chipRank = (id: string) => (indexChipOrder.includes(id) ? indexChipOrder.indexOf(id) : indexChipOrder.length);
/** Puts index ids in the list's order; a stable sort keeps file order among the unnamed. */
export const inIndexChipOrder = <T extends { id: string }>(items: readonly T[]): T[] => [...items].sort((a, b) => chipRank(a.id) - chipRank(b.id));

const live = (key: GuideEntryKey, id: string): GuideEntry => ({ key, page: guidePath(id) });
const planned = (key: GuideEntryKey): GuideEntry => ({ key, page: null });

export const guideList: readonly GuideGroup[] = [
  { id: "soon", kind: "cards", entries: [live("current-account", "current-account"), live("deposit", "bank-deposit"), live("money-market-fund", "money-market-fund-daily"), live("makam", "makam")] },
  { id: "salary", kind: "cards", entries: [live("keren-hishtalmut", "keren-hishtalmut"), live("pension", "pension-comprehensive"), live("provident-for-annuity", "provident-for-annuity")] },
  { id: "own", kind: "cards", entries: [live("kupat-gemel-lehashkaa", "kupat-gemel-lehashkaa"), live("child-savings", "child-savings-provident")] },
  // the bond fund's guide is the fund with a set end until the one bond-fund guide is written (D123)
  { id: "market", kind: "cards", entries: [live("brokerage-account", "brokerage-account"), live("funds", "mutual-funds"), live("bond-fund", "limited-bond-fund")] },
  // the bond's guide is the government bond's until the one bond guide is written (D123)
  { id: "ideas", kind: "cards", entries: [planned("share"), live("bond", "government-bond"), live("index", "market-index"), live("investment-track", "investment-track")] },
  { id: "indices", kind: "equity-indices" },
];

/** The page of an entry of the list, or null while its guide is not written (or the key names no entry). */
export const entryPage = (key: GuideEntryKey): string | null => guideList.flatMap((g) => (g.kind === "cards" ? g.entries : [])).find((e) => e.key === key)?.page ?? null;
