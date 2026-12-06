// The site's reading of a rule in words (data-schema §3.1 `reading_he`, §4 item 23): every rule a run can label as the site's own reading
// (`readingLabelRules`: those the ledgers label by name, the tax-index cases' rules, and the net-deduction rules the exposures name) says
// why in its record, since the caution "?" of a figure that rests on the reading says it there. A rule whose entry in the rule base does not
// record why it is a reading is listed under "no-reading" in its group's file, leftovers/rules/<group>.json, and the list only shrinks.
// The sentence names no figure: it carries no `{ID:figure}` slot and does not type one of the rule's own figures (`typedFigures`).
import { readingLabelRules } from "@finance-tool/engine";
import { figureSlots, typedFigures } from "../rule-text.ts";
import { latestRecords, ruleCards, ruleRatchet, type CheckData, type CheckProblem, type Offence } from "./lib/kit.ts";

export const name = "rule-reading";

/** The net-deduction rules the exposures name (`net_deduction_rule`), which a swap fund on that index may be counted on as a reading. */
function netDeductionRules(data: CheckData): readonly string[] {
  return latestRecords(data, "instruments").flatMap(({ key, record }) => {
    const rule = key.startsWith("instruments/exposures/") ? (record as { readonly net_deduction_rule?: unknown } | undefined)?.net_deduction_rule : undefined;
    return typeof rule === "string" ? [rule] : [];
  });
}

export function check(data: CheckData): readonly CheckProblem[] {
  const cards = ruleCards(data);
  const out: CheckProblem[] = [];
  const missing = new Map<string, Offence>();
  for (const id of readingLabelRules(netDeductionRules(data))) {
    const card = cards.get(id);
    // a rule with no record is the rule-records check's to report
    if (card && (card.reading_he === undefined || card.reading_he === "")) missing.set(id, { file: card.file, what: "a figure can rest on the site's reading of this rule, and its record has no reading_he", fix: "write what the site found no official text to state and what it takes in its place, from the rule's entry in the rule base (data-schema §3.1)" });
  }
  out.push(...ruleRatchet(data, "no-reading", missing, (id) => cards.has(id)));
  for (const card of cards.values()) {
    if (card.reading_he === undefined || card.reading_he === "") continue;
    if (figureSlots(card.reading_he).length > 0) out.push({ file: card.file, message: `${card.id}: reading_he carries a figure slot; the site's reading names no figure (data-schema §3.1)` });
    for (const figure of typedFigures({ text_he: card.reading_he, ...(card.figures ? { figures: card.figures } : {}) })) out.push({ file: card.file, message: `${card.id}: reading_he types the figure ${figure} in digits; the site's reading names no figure (data-schema §3.1)` });
  }
  return out;
}
