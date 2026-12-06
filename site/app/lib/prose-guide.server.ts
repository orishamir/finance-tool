// The data of a guide page that is prose only (no product record, no comparison): what it shows of its rules, and the glossary cards its
// prose opens. Its rules are the ones its content file names (and the parts that file imports); their cards come from each rule's own file.
import type { RuleRecord } from "@finance-tool/schema";
import { loadChecklistRows, loadRules, namedShipment, termsFor, today, type TermRow } from "./data.server";
import { addTermRules } from "./page-rules.server";
import { scanRuleIds } from "./scan-rule-ids.server";
import { defined } from "@finance-tool/schema";

export function proseGuideData({ content, ruleIds = [], termIds, product, guide }: { /** The guide's content file under content/guide/, without its extension: the page ships the head of every rule it names. */ readonly content: string; /** Rules the route shows beside the content (outside the content file). */ readonly ruleIds?: readonly string[]; readonly termIds: readonly string[]; /** Whose sense a word with senses in several products takes. */ readonly product: string; /** The guide's own id, where the glossary names a sense for it (an idea guide): that sense comes first. */ readonly guide?: string }) {
  const all = loadRules();
  const ids = new Set([...ruleIds, ...scanRuleIds(`site/app/content/guide/${content}.tsx`, all)]);
  const rules: Record<string, RuleRecord> = Object.fromEntries([...ids].filter((id) => all[id]).map((id) => [id, defined(all[id], "all[id] is there")]));
  const terms: Record<string, TermRow> = termsFor(termIds, product, guide);
  // the rules the term cards cite are named on the page too
  addTermRules(rules, terms, all);
  // the words read figures of the rules they name; the term cards' rules only name theirs
  return { ...namedShipment({ named: Object.keys(rules), figured: ids }, all), terms, dimensions: Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name])), today: today() };
}

export type ProseGuideData = ReturnType<typeof proseGuideData>;
