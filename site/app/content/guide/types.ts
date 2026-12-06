import type { ReactNode } from "react";
import type { GlanceItem, RuleRowItem } from "../../components/guide/sections";
import type { SiteValue } from "../../lib/value";
import type { BreakTerms } from "../../lib/guide-signature";
import type { KeyFact } from "../../components/kit";
import type { GuideEntryKey } from "../../lib/guide-list";

export interface ContentProps {
  /** A figure of a rule record shipped with the page, or null when the page does not hold it. */
  readonly figure: (ruleId: string, name: string) => SiteValue | null;
  /** What the collected deposits say about breaking them (F-104), on the bank-deposit guide; null elsewhere. */
  readonly breakTerms?: BreakTerms | null;
  /** The name of the fund P-05 names for the guide's example, from its record (the securities account's); null where it names none. */
  readonly exampleFund?: string | null;
}

/** A fact of a country's product (data/abroad, D114), by its key in the record; `who`, who may open it. */
export type AbroadFacts = (key: string) => SiteValue;

/** The guide's words for one country's product in the note on other countries. */
export interface AbroadCountryWords {
  /** The heading, "ב{מדינה}: …", with the product's name as its pages write it. */
  readonly title: (product: string) => ReactNode;
  /** Two or three sentences: what it is, who may open it, and how it differs from this guide's product, whose figures `p` gives. The
   *  words that state a rule of this guide's product carry it (`Ruled`, D116). */
  readonly body: (f: AbroadFacts, p: ContentProps) => ReactNode;
  /** The three facts, under `AbroadWords.heads`. */
  readonly tiles: (f: AbroadFacts) => readonly [ReactNode, ReactNode, ReactNode];
}

/** The note on how the product works in other countries (D114), where the guide has a record under data/abroad/. */
export interface AbroadWords {
  /** The three facts' headings, the same for every country, in the record's `tiles` order. */
  readonly heads: readonly [string, string, string];
  /** What was looked for in a country where nothing like the product was found, said of that country. */
  readonly none?: (country: string) => string;
  /** Every country the record found a product in. */
  readonly countries: Partial<Readonly<Record<string, AbroadCountryWords>>>;
}

/**
 * What a beginner guide's words read: a figure of a rule record shipped with the page, always there, since a figure the records do not
 * hold fails the build (a beginner guide has no line that stands in for a missing figure).
 */
interface BeginnerContentProps {
  readonly figure: (ruleId: string, name: string) => SiteValue;
  /** The address of an exposure page the words link, one of the guide's `exposureIds`; another id fails the build. */
  readonly exposure: (id: string) => string;
}

/** What a beginner guide's facts read beyond the rule figures: what members paid on average, by track (F-64), where it was collected. */
interface BeginnerProps extends BeginnerContentProps {
  readonly reportedFee: { readonly low: SiteValue; readonly high: SiteValue } | null;
}

/** A page deeper than the guide that one of its cards opens (D122): the product's tracks, the companies, the fee page, its rules. */
export type DeeperPage = "tracks" | "companies" | "fees" | "rules";

/** One card under "רוצים להעמיק?": the page it opens, its name and one line of what it holds. */
interface DeeperCard {
  readonly to: DeeperPage;
  readonly title: string;
  readonly line: string;
}

/**
 * The "הידעת?" section at the end of a beginner guide: facts that are good to know beside the guide's subject, not part of it. Today it
 * holds the note on other countries (D114).
 */
interface DidYouKnowWords {
  readonly abroad?: AbroadWords;
}

/**
 * A guide that explains one thing to a beginner (D122): what it is, in short paragraphs, beside its one chart (the guide's visual); then
 * the few facts that matter most, each with its rule; then the pages that go deeper and the related guides; then "הידעת?".
 */
export interface BeginnerGuideContent {
  readonly kind: "beginner";
  /**
   * The heading that names this guide's subject (copy `beginnerGuide`); the chart's is its card's question. `name` and `lede`, where
   * given, are the page's title and the line under it in place of the product record's name and its term's explanation: a guide that
   * explains more than one record (D123) is named for all of them.
   */
  readonly titles: { readonly explain: string; readonly name?: string; readonly lede?: string };
  /** The explanation, as paragraphs. The words that state a rule carry it (`Ruled`, D116); every figure is a `Num`. */
  readonly explain: (p: BeginnerContentProps) => ReactNode;
  /** The facts under "מה חשוב לדעת", in order. */
  readonly facts: (p: BeginnerProps) => readonly KeyFact[];
  /**
   * The line under the chart's example where the product's yearly deposit ceiling kept part of what was entered out of the run (F-05):
   * how much a year goes in, and that the rest is not counted. Required of a guide whose run has such a ceiling (`TimelineProps.ceiling`).
   */
  readonly ceilingNote?: (p: BeginnerContentProps) => ReactNode;
  /** The cards under "רוצים להעמיק?", in order; a card whose page the product does not have is left out. */
  readonly deeper: readonly DeeperCard[];
  /** The guides under "כדאי להכיר גם": a product's id, or an idea guide's (lib/idea-guides.ts). */
  readonly relatedIds: readonly string[];
  /** The exposure pages the explanation's words link (`exposure`), among those the product can hold: D123 keeps the general track linked from the guides it belongs to. */
  readonly exposureIds?: readonly string[];
  readonly didYouKnow?: DidYouKnowWords;
  /** Glossary terms the prose and the chart open with <Term>, so their cards ship with the page. */
  readonly termIds: readonly string[];
}

/**
 * What an idea guide's words read: a figure of a rule record shipped with the page, always there (a figure the records do not hold fails
 * the build, as on a beginner guide), and a number of a worked example of the method entry its chart computes, under that entry.
 */
interface IdeaContentProps {
  readonly figure: (ruleId: string, name: string) => SiteValue;
  /** A worked example's number (`value` in `unit`), traced to the method entry `formula` (docs/method.md), whose example it is. */
  readonly example: (value: number, unit: SiteValue["unit"], formula: string) => SiteValue;
}

/** One card under "רוצים להעמיק?" of an idea guide: the page it opens, its name and one line of what it holds. */
interface IdeaDeeperCard {
  readonly id: string;
  readonly to: string;
  readonly title: string;
  readonly line: string;
}

/**
 * A guide in the beginner shape (D122) with no product record behind it (an idea guide, lib/idea-guides.ts): what an idea is, beside its
 * one chart; the few facts that matter; the pages that go deeper and the related guides. Its name, lede and heading are copy's
 * (`ideaGuide.pages`); its chart is its own (components/guide/idea-guide.tsx).
 */
export interface IdeaGuideContent {
  /** The explanation, as paragraphs. The words that state a rule carry it (`Ruled`, D116); every figure is a `Num`. */
  readonly explain: (p: IdeaContentProps) => ReactNode;
  /** The facts under "מה חשוב לדעת", in order. */
  readonly facts: (p: IdeaContentProps) => readonly KeyFact[];
  /** The cards under "רוצים להעמיק?", in order. */
  readonly deeper: readonly IdeaDeeperCard[];
  /** The guide list's entries under "כדאי להכיר גם" (copy `guideIndex.entries`), each shown where its guide is written. */
  readonly relatedEntries: readonly GuideEntryKey[];
  /** Glossary terms the prose opens with <Term>, or whose card the page holds, so their cards ship with the page. */
  readonly termIds: readonly string[];
  /** Whose sense a word with senses in several products takes, where the glossary names none for this guide. */
  readonly termProduct: string;
}

export interface GuideContent {
  readonly kind?: "product";
  readonly what: (p: ContentProps) => ReactNode;
  /** Left out where the guide has no such section (lib/guide-nav.ts). */
  readonly who?: (p: ContentProps) => ReactNode;
  /** The "מעבר בין מסלולים וקופות" line of the money-in-and-out list; only a guide with that section has it. The words that state a
   *  rule carry it (`Ruled`, D116), and the rules the record's switch fact cites show only where these words state them. */
  readonly switchLine?: ReactNode | ((p: ContentProps) => ReactNode);
  /** More rows of that list, after the shared ones, whose words carry their rules (`Ruled`). A rule named here ships with the page, as any rule its prose names. */
  readonly inoutRows?: (p: ContentProps) => readonly RuleRowItem[];
  /** A company-terms row left off this page, where general rules also apply and the company names would mislead. */
  readonly omitCompanyTerms?: readonly string[];
  /** The prose already says when the money is free, so the list does not say it again. */
  readonly omitFreeRow?: boolean;
  /** The guides under "כדאי להכיר גם", where the record's transfer routes would not be the ones a reader of this page wants. */
  readonly relatedIds?: readonly string[];
  /** Glossary terms the prose opens with <Term>, so their cards ship with the page. */
  readonly termIds: readonly string[];
  /** On a guide whose chart runs one amount (`lumpSumIds`), the line under the chart's example that says where money paid in every month goes. */
  readonly lumpNote?: ReactNode;
  /** Prose under the fee table: how the costs are charged and what limits them. */
  readonly cost?: (p: ContentProps) => ReactNode;
  /** Anything after the tax steps (a blocked route, a note). */
  readonly afterTax?: (p: ContentProps) => ReactNode;
  readonly risks: (p: ContentProps) => ReactNode;
  /** The note on other countries at the end of "שווה לדעת". */
  readonly abroad?: AbroadWords;
  /** Left out on a guide that omits the section (`omitsSection`). */
  readonly use?: (p: ContentProps) => ReactNode;
}

/** Prose of an exposure guide page (flows 6.6: no timeline, no money-in-and-out section). */
export interface ExposureContent {
  /** The page's own figures for the card beside the title, each as the prose states it; the kind and the currency follow them from the record. */
  readonly glance?: (p: ContentProps) => readonly GlanceItem[];
  readonly what: (p: ContentProps) => ReactNode;
  /** Optional line above the "how to hold it" cards (which wrappers can hold it, and any tax caveat). */
  readonly holdNote?: (p: ContentProps) => ReactNode;
  readonly risks: (p: ContentProps) => ReactNode;
  /** Glossary terms the prose opens with <Term>, so their cards ship with the page. */
  readonly termIds: readonly string[];
}
