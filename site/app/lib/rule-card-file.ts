// What a page carries of a rule it does not hold in full (a head, and its figures where its words show them), and the file of one rule's
// card that the browser fetches when its card opens (/rule-card/<id>.json, routes/rule-card.ts). Shared by the loaders, the route and the sheet.
import { z } from "zod";
import { ruleRecord, type RuleRecord } from "@finance-tool/schema";

/**
 * What a chip and a card's heading need of a rule the page does not hold in full: its title as the page shows it (`ruleTitle`, its
 * slots filled), its strength (an open question heads its card so), who it applies to (the chip's company, the card's tag), and the site's
 * reading of it in words (`reading_he`), which the sheet of a figure's "~" says above its title where the figure rests on that reading.
 */
export const ruleHead = z.object({
  id: ruleRecord.shape.id,
  title: z.object({ text: z.string().min(1), english: z.boolean() }),
  reading: ruleRecord.shape.reading_he,
  strength: ruleRecord.shape.strength,
  scope: ruleRecord.shape.scope,
  scope_institutions: ruleRecord.shape.scope_institutions,
});
export type RuleHead = z.infer<typeof ruleHead>;

/**
 * What a page's words read of a rule's figures (`ruleFigure`, a sentence's slot): the figures with their names, and the dates their
 * staleness reads. A page whose first view shows a rule's figure ships this beside the rule's head, never the record's text and sources,
 * which only its card shows.
 */
export type RuleFigures = Pick<RuleRecord, "id" | "checked" | "recheck_date" | "figures" | "figure_names_he">;

/** Where a rule is used, as its card says it (`RuleUses` in provenance.tsx). */
const ruleUses = z.object({ pages: z.array(z.object({ href: z.string(), label: z.string() })), engine: z.boolean() });

/**
 * One rule's card file: its record; in full, the records whose figures fill the slots of its text (and theirs), which the card draws;
 * the head of every other rule those cards point at, so each chip says its title and opens by its own file; and where each record in
 * full is used.
 */
export const ruleCardFile = z.object({
  record: ruleRecord,
  pointed: z.record(z.string(), ruleRecord),
  heads: z.record(z.string(), ruleHead),
  uses: z.record(z.string(), ruleUses),
});
export type RuleCardFile = z.infer<typeof ruleCardFile>;

/** The address of a rule's card file, under the site's base. */
export const ruleCardPath = (id: string): string => `/rule-card/${id}.json`;
