import type { ReactNode } from "react";
import type { GlanceItem, RuleRowItem } from "../../components/guide/sections";
import type { SiteValue } from "../../lib/value";
import type { BreakTerms } from "../../lib/guide-signature";
import type { KeyFact } from "../../components/kit";
import type { GuideEntryKey } from "../../lib/guide-list";

export interface ContentProps {
  /** A figure of a rule record shipped with the page, or null when the page does not hold it. */
  figure: (ruleId: string, name: string) => SiteValue | null;
  /** What the collected deposits say about breaking them (F-104), on the bank-deposit guide; null elsewhere. */
  breakTerms?: BreakTerms | null;
  /** The name of the fund P-05 names for the guide's example, from its record (the securities account's); null where it names none. */
  exampleFund?: string | null;
}

/** A fact of a country's product (data/abroad, D114), by its key in the record; `who`, who may open it. */
export type AbroadFacts = (key: string) => SiteValue;

/** The guide's words for one country's product in the note on other countries. */
export interface AbroadCountryWords {
  /** The heading, "ב{מדינה}: …", with the product's name as its pages write it. */
  title: (product: string) => ReactNode;
  /** Two or three sentences: what it is, who may open it, and how it differs from this guide's product, whose figures `p` gives. The
   *  words that state a rule of this guide's product carry it (`Ruled`, D116). */
  body: (f: AbroadFacts, p: ContentProps) => ReactNode;
  /** The three facts, under `AbroadWords.heads`. */
  tiles: (f: AbroadFacts) => readonly [ReactNode, ReactNode, ReactNode];
}

/** The note on how the product works in other countries (D114), where the guide has a record under data/abroad/. */
export interface AbroadWords {
  /** The three facts' headings, the same for every country, in the record's `tiles` order. */
  heads: readonly [string, string, string];
  /** What was looked for in a country where nothing like the product was found, said of that country. */
  none?: (country: string) => string;
  /** Every country the record found a product in. */
  countries: Partial<Record<string, AbroadCountryWords>>;
}

/**
 * What a beginner guide's words read: a figure of a rule record shipped with the page, always there, since a figure the records do not
 * hold fails the build (a beginner guide has no line that stands in for a missing figure).
 */
interface BeginnerContentProps {
  figure: (ruleId: string, name: string) => SiteValue;
  /** The address of an exposure page the words link, one of the guide's `exposureIds`; another id fails the build. */
  exposure: (id: string) => string;
}

/** What a beginner guide's facts read beyond the rule figures: what members paid on average, by track (F-64), where it was collected. */
interface BeginnerProps extends BeginnerContentProps {
  reportedFee: { low: SiteValue; high: SiteValue } | null;
}

/** A page deeper than the guide that one of its cards opens (D122): the product's tracks, the companies, the fee page, its rules. */
export type DeeperPage = "tracks" | "companies" | "fees" | "rules";

/** One card under "רוצים להעמיק?": the page it opens, its name and one line of what it holds. */
interface DeeperCard {
  to: DeeperPage;
  title: string;
  line: string;
}

/**
 * The "הידעת?" section at the end of a beginner guide: facts that are good to know beside the guide's subject, not part of it. Today it
 * holds the note on other countries (D114).
 */
interface DidYouKnowWords {
  abroad?: AbroadWords;
}

/**
 * A guide that explains one thing to a beginner (D122): what it is, in short paragraphs, beside its one chart (the guide's visual); then
 * the few facts that matter most, each with its rule; then the pages that go deeper and the related guides; then "הידעת?".
 */
export interface BeginnerGuideContent {
  kind: "beginner";
  /**
   * The heading that names this guide's subject (copy `beginnerGuide`); the chart's is its card's question. `name` and `lede`, where
   * given, are the page's title and the line under it in place of the product record's name and its term's explanation: a guide that
   * explains more than one record (D123) is named for all of them.
   */
  titles: { explain: string; name?: string; lede?: string };
  /** The explanation, as paragraphs. The words that state a rule carry it (`Ruled`, D116); every figure is a `Num`. */
  explain: (p: BeginnerContentProps) => ReactNode;
  /** The facts under "מה חשוב לדעת", in order. */
  facts: (p: BeginnerProps) => KeyFact[];
  /** The cards under "רוצים להעמיק?", in order; a card whose page the product does not have is left out. */
  deeper: readonly DeeperCard[];
  /** The guides under "כדאי להכיר גם". */
  relatedIds: string[];
  /** The exposure pages the explanation's words link (`exposure`), among those the product can hold: D123 keeps the general track linked from the guides it belongs to. */
  exposureIds?: readonly string[];
  didYouKnow?: DidYouKnowWords;
  /** Glossary terms the prose and the chart open with <Term>, so their cards ship with the page. */
  termIds: string[];
}

/**
 * What an idea guide's words read: a figure of a rule record shipped with the page, always there (a figure the records do not hold fails
 * the build, as on a beginner guide), and a number of a worked example of the method entry its chart computes, under that entry.
 */
interface IdeaContentProps {
  figure: (ruleId: string, name: string) => SiteValue;
  /** A worked example's number (`value` in `unit`), traced to the method entry `formula` (docs/method.md), whose example it is. */
  example: (value: number, unit: SiteValue["unit"], formula: string) => SiteValue;
}

/** One card under "רוצים להעמיק?" of an idea guide: the page it opens, its name and one line of what it holds. */
interface IdeaDeeperCard {
  id: string;
  to: string;
  title: string;
  line: string;
}

/**
 * A guide in the beginner shape (D122) with no product record behind it (an idea guide, lib/idea-guides.ts): what an idea is, beside its
 * one chart; the few facts that matter; the pages that go deeper and the related guides. Its name, lede and heading are copy's
 * (`ideaGuide.pages`); its chart is its own (components/guide/idea-guide.tsx).
 */
export interface IdeaGuideContent {
  /** The explanation, as paragraphs. The words that state a rule carry it (`Ruled`, D116); every figure is a `Num`. */
  explain: (p: IdeaContentProps) => ReactNode;
  /** The facts under "מה חשוב לדעת", in order. */
  facts: (p: IdeaContentProps) => KeyFact[];
  /** The cards under "רוצים להעמיק?", in order. */
  deeper: readonly IdeaDeeperCard[];
  /** The guide list's entries under "כדאי להכיר גם" (copy `guideIndex.entries`), each shown where its guide is written. */
  relatedEntries: readonly GuideEntryKey[];
  /** Glossary terms the prose opens with <Term>, or whose card the page holds, so their cards ship with the page. */
  termIds: string[];
  /** Whose sense a word with senses in several products takes, where the glossary names none for this guide. */
  termProduct: string;
  /** `sticky`: the chart stays in view beside the explanation at wide widths (`BeginnerFrame`), for a chart short enough to read beside it. */
  chartPlace?: "flow" | "sticky";
}

export interface GuideContent {
  kind?: "product";
  what: (p: ContentProps) => ReactNode;
  /** Left out where the guide has no such section (lib/guide-nav.ts). */
  who?: (p: ContentProps) => ReactNode;
  /** The "מעבר בין מסלולים וקופות" line of the money-in-and-out list; only a guide with that section has it. The words that state a
   *  rule carry it (`Ruled`, D116), and the rules the record's switch fact cites show only where these words state them. */
  switchLine?: ReactNode | ((p: ContentProps) => ReactNode);
  /** More rows of that list, after the shared ones, whose words carry their rules (`Ruled`). A rule named here ships with the page, as any rule its prose names. */
  inoutRows?: (p: ContentProps) => RuleRowItem[];
  /** A company-terms row left off this page, where general rules also apply and the company names would mislead. */
  omitCompanyTerms?: readonly string[];
  /** The prose already says when the money is free, so the list does not say it again. */
  omitFreeRow?: boolean;
  /** The guides under "כדאי להכיר גם", where the record's transfer routes would not be the ones a reader of this page wants. */
  relatedIds?: string[];
  /** Glossary terms the prose opens with <Term>, so their cards ship with the page. */
  termIds: string[];
  /** On a guide whose chart runs one amount (`lumpSumIds`), the line under the chart's example that says where money paid in every month goes. */
  lumpNote?: ReactNode;
  /** A line under the chart's example where the run does something the product's own terms may not allow (makam: a purchase with every monthly deposit, below the exchange's minimum order). */
  chartNote?: (p: ContentProps) => ReactNode;
  /** Prose under the fee table: how the costs are charged and what limits them. */
  cost?: (p: ContentProps) => ReactNode;
  /** Anything after the tax steps (a blocked route, a note). */
  afterTax?: (p: ContentProps) => ReactNode;
  risks: (p: ContentProps) => ReactNode;
  /** The note on other countries at the end of "שווה לדעת". */
  abroad?: AbroadWords;
  /** Left out on a guide that omits the section (`omitsSection`). */
  use?: (p: ContentProps) => ReactNode;
}

/** Prose of an exposure guide page (flows 6.6: no timeline, no money-in-and-out section). */
export interface ExposureContent {
  /** The page's own figures for the card beside the title, each as the prose states it; the kind and the currency follow them from the record. */
  glance?: (p: ContentProps) => GlanceItem[];
  what: (p: ContentProps) => ReactNode;
  /** Optional line above the "how to hold it" cards (which wrappers can hold it, and any tax caveat). */
  holdNote?: (p: ContentProps) => ReactNode;
  risks: (p: ContentProps) => ReactNode;
  /** Glossary terms the prose opens with <Term>, so their cards ship with the page. */
  termIds: string[];
}
