// data/rules/: rule figures the engine reads. docs/data-schema.md §3.1.
import { z } from "zod";
import { citedPlace, isoDate, source, textFragment, valueObject } from "../value.ts";
import { ruleScope, scopeInstitution } from "../scope.ts";
import { openQuestionId } from "./open-questions.ts";
import { sourceKind } from "./sources.ts";

/** A rule figure: its source names its place in the document (`citedPlace`), so the source's title names the document alone. */
const figureValue = valueObject.safeExtend({ source: source.extend(citedPlace) });

const bracket = z.object({ up_to: figureValue, rate: figureValue });

const figure = z.union([
  figureValue,
  z.object({ by_tax_year: z.record(z.string().regex(/^\d{4}$/), figureValue) }),
  z.array(bracket),
]);

/**
 * What a source is, where it is not the binding text in force that its kind names (docs/data-schema.md §3.1): `draft`, a draft not
 * in force; `bill`, a bill before the Knesset or its explanatory notes; `superseded`, a text no longer in force; `consolidated-not-binding`,
 * a state body's consolidated copy, not the binding gazette wording; `translation`, a translation, the Hebrew text binding;
 * `foreign-view`, a foreign authority's text or a foreign law; `does-not-answer`, a text cited beside the rule that does not itself
 * settle it. Absent where nothing the extraction reads (the qualifier, the title, another passage of the same file in the record) names
 * one: that is not a claim that the source is the binding text in force.
 */
export const sourceStanding = z.enum(["draft", "bill", "superseded", "consolidated-not-binding", "translation", "foreign-view", "does-not-answer"]);

export type SourceStanding = z.infer<typeof sourceStanding>;

/** A pointer of a rule to what is not a rule: a method entry (`F-nn`) or an open question (`<PREFIX> OQnn`). */
export const seeAlso = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("method"), id: z.string().regex(/^F-\d{2,3}$/, "a method entry is `F-nn`") }),
  z.strictObject({ kind: z.literal("question"), id: openQuestionId }),
]);

export type SeeAlso = z.infer<typeof seeAlso>;

/** The strength vocabulary of a source entry (value.ts without `open` and `entered`). */
export const sourceStrength = z.enum(["primary", "research", "institution", "secondary"]);

export type SourceStrength = z.infer<typeof sourceStrength>;

/**
 * One source of a rule, read from the `- Source:` line of the rule base by `packages/pipeline/scripts/extract-sources.ts`
 * (docs/data-schema.md §3.1). Entries are sorted by preference: regulator or ministry document, Knesset gazette,
 * institution, article. A copy of an official text is never a source (CLAUDE.md).
 */
export const ruleSource = z.object({
  url: z.string().url(),
  /** As the markdown wrote it (an English working title is allowed). */
  title: z.string().min(1),
  /** The document's Hebrew name (documents.json, or a Hebrew markdown title). */
  title_he: z.string().min(1).optional(),
  /** English, from data/sources/publishers.json by host (fallback: the host). */
  publisher: z.string().min(1),
  publisher_he: z.string().min(1).optional(),
  kind: sourceKind,
  strength: sourceStrength,
  /** Raw, as written: "s. 3(ה4)(3)", "reg. 2(א)(7)", "pp. 27–30". */
  locator: z.string().optional(),
  /** "סעיף 3(ה4)(3)", "תקנה 2(א)(7)", "עמודים 27 עד 30". */
  locator_he: z.string().optional(),
  /** First page, for "#page=" on a PDF link. */
  page: z.number().int().positive().optional(),
  /** A section id on an HTML page, without "#". */
  anchor: z.string().optional(),
  /** The document's own words, verbatim, Hebrew, at most 240 characters; only when the markdown holds them inside quotes. */
  quote: z.string().optional(),
  /** Attached when the site reads the record, never written here (`textFragment`). */
  fragment: textFragment.optional(),
  checked: isoDate,
  /** "(historical)", "(unofficial consolidation)" ...: the rule base's words after the strength word, never shown. */
  qualifier: z.string().optional(),
  /** What the source is where it is not the binding text in force (`sourceStanding`), read from `qualifier` by the extraction. */
  standing: sourceStanding.optional(),
  /** English working note; never shown. */
  note: z.string().optional(),
});

export type RuleSource = z.infer<typeof ruleSource>;

export const ruleRecord = z
  .object({
    id: z.string().regex(/^[A-Z0-9]+-[A-Z0-9]+$/),
    title: z.string().min(1),
    strength: z.enum(["primary", "research", "institution", "secondary", "open"]),
    dimensions: z.array(z.string()),
    likely_to_change: z.enum(["yes", "no"]),
    recheck_date: isoDate.nullable().optional(),
    figures: z.record(z.string(), figure).optional(),
    /** 2-4 sentences of plain Hebrew shown on the rule card; `title` (English) stays the key the rules page falls back to. */
    /** Hebrew title for lists and cards; the English `title` stays the fallback. */
    title_he: z.string().min(1).optional(),
    text_he: z.string().min(1).optional(),
    /**
     * The site's own reading of the rule, where a figure can rest on one (the engine's or the site's `reading` label): one or two plain
     * Hebrew sentences saying what the site found no official text to state and what it takes in its place, written by hand from what the rule base
     * records as the reading. The caution "?" of a figure that rests on the reading says it above the rule's title (data-schema §3.1).
     */
    reading_he: z.string().min(1).optional(),
    /** Figure key to Hebrew name, for the rule card. */
    figure_names_he: z.record(z.string(), z.string().min(1)).optional(),
    /** Who it applies to (D30), extracted from the `- Scope:` line of the rule base (data-schema §3.1, spec 2026-10-25-rules-scope §1). */
    scope: ruleScope,
    /** `institution`: the companies whose own term it is (required); `unsettled`: the companies whose documents were seen ("seen at"), if any. */
    scope_institutions: z.array(scopeInstitution).min(1).optional(),
    /** `unsettled` only: what would settle it, as the rule base writes it (English working text, never shown). */
    scope_settle: z.string().min(1).optional(),
    /** Where the rule comes from, extracted from the rule base (data-schema §3.1). */
    sources: z.array(ruleSource).min(1).optional(),
    /** Why `sources` is absent: the raw Source line when it names no link. */
    sources_missing_reason: z.string().optional(),
    /** Rules this one is derived from or points to (chips on the card). A general rule's are general (D30: it never rests on a company's term). */
    derived_from: z.array(z.string().regex(/^[A-Z0-9]+-[A-Z0-9]+$/)).optional(),
    /**
     * A general rule's pointers to companies' terms (its Source line names them beside the general source): named examples of how a
     * company applies it (spec §1), never a derivation. The card shows them under "לדוגמה".
     */
    examples: z.array(z.string().regex(/^[A-Z0-9]+-[A-Z0-9]+$/)).optional(),
    /** The method entries and open questions the rule's Source and Conditions lines point to (`derived_from` holds its rule ids). */
    see_also: z.array(seeAlso).min(1).optional(),
    il_finance_file: z.string().regex(/\.md$/),
    checked: isoDate,
  })
  .refine((r) => r.strength !== "open" || r.figures === undefined, {
    message: "an open rule carries no figures (data-schema §4 item 3)",
    path: ["figures"],
  })
  .refine((r) => r.likely_to_change !== "yes" || (r.recheck_date ?? "") !== "", {
    message: "a rule likely to change needs a recheck_date (product.md 3.8)",
    path: ["recheck_date"],
  })
  .refine((r) => r.scope !== "institution" || (r.scope_institutions?.length ?? 0) > 0, {
    message: "an institution rule names its companies in scope_institutions (D30)",
    path: ["scope_institutions"],
  })
  .refine((r) => (r.scope === "unsettled") === ((r.scope_settle ?? "") !== ""), {
    message: "scope_settle is set exactly when the scope is unsettled (D30)",
    path: ["scope_settle"],
  })
  .refine((r) => r.scope === "general" || r.examples === undefined, {
    message: "only a general rule carries examples (its pointers to companies' terms)",
    path: ["examples"],
  })
  .refine((r) => r.scope !== "general" || r.scope_institutions === undefined, {
    message: "a general rule names no companies in scope_institutions (a company is a named example in its text)",
    path: ["scope_institutions"],
  });

export type RuleRecord = z.infer<typeof ruleRecord>;
