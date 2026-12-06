// The data of an idea guide (lib/idea-guides.ts): a prose guide's (what its first view shows of its rules and the glossary cards its words
// open, `proseGuideData`), with each word's sense this guide's where the glossary names one, the related guides it links where they are
// written, and what its chart reads: nothing for a chart of the reader's own numbers, the stored data for one drawn from it.
import { assertNever, ownContextGuides } from "@finance-tool/schema";
import { guideIndex } from "../copy";
import { ideaContent } from "../content/guide/ideas";
import { entryPage } from "./guide-list";
import type { IdeaGuideId } from "./idea-guides";
import { proseGuideData } from "./prose-guide.server";
import { loadRules } from "./data.server";
import { SPREAD_RULES, type TrackSpreadData } from "./track-spread";
import { trackSpreadData } from "./track-spread.server";
import { signatureRuleIds, type SignatureData } from "./guide-signature";
import { buildSignatureData } from "./guide-signature.server";

/**
 * What each idea guide's chart reads, by the guide: the index and share guides' run on what the reader sets; the track guide's on the stored
 * tracks; the bond guide's is the government bond's visual (D122: the chart the bond's guide had), on that security's run.
 */
export type IdeaChartData = { readonly id: "market-index" } | { readonly id: "investment-track"; readonly spread: TrackSpreadData } | { readonly id: "share" } | { readonly id: "bond"; readonly signature: SignatureData };

/** The security whose visual the bond guide shows: a government bond series, the one bond the site holds a record and a run of. */
const BOND_VISUAL = "government-bond";

/** A guide's chart data, and the rules its chart's words and figures open beyond the content file's. */
function chartOf(id: IdeaGuideId): { readonly chart: IdeaChartData; readonly ruleIds: readonly string[] } {
  switch (id) {
    case "market-index":
    case "share":
      return { chart: { id }, ruleIds: [] };
    case "investment-track":
      return { chart: { id, spread: trackSpreadData() }, ruleIds: SPREAD_RULES };
    case "bond": {
      const signature = buildSignatureData(BOND_VISUAL, null);
      if (!signature) throw new Error(`idea guide bond: lib/guide-signature.server.ts builds no visual for ${BOND_VISUAL}`);
      return { chart: { id, signature }, ruleIds: signatureRuleIds(signature) };
    }
    default:
      return assertNever(id);
  }
}

export function ideaGuideData(id: IdeaGuideId) {
  const content = ideaContent[id];
  // an entry the guide list does not hold has no page, and so no chip
  const related = content.relatedEntries.flatMap((key) => {
    const page = entryPage(key);
    return page !== null && page !== "" ? [{ href: page, label: guideIndex.entries[key].name }] : [];
  });
  const { chart, ruleIds } = chartOf(id);
  // the records the guide may cite in their company's own context (D31): their figures are that company's own here, by the company each names
  const all = loadRules();
  const ownFigures: Record<string, string> = Object.fromEntries((ownContextGuides[id] ?? []).flatMap((rule) => {
    const company = all[rule]?.scope_institutions?.[0]?.id;
    return company !== undefined && company !== "" ? [[rule, company]] : [];
  }));
  return { id, ...proseGuideData({ content: id, ruleIds, termIds: content.termIds, product: content.termProduct, guide: id }), related, chart, ownFigures };
}

export type IdeaGuideData = ReturnType<typeof ideaGuideData>;
