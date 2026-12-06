// Provenance: the number component and the sheet behind it (design-system 3.2, design-spec 1.3 and 3).
// Every figure on the site is a Num; a tap opens where it comes from. The words a rule states (Ruled), glossary terms (Term) and the
// rule chips open their cards in the same sheet, with a back arrow when they were reached from a number. What the sheet shows (the cards) is in
// provenance-sheets.tsx, fetched while the page hydrates, so the script a page needs to show itself holds only the figures and chips.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { assertNever, companyTermRule, isOwnDocument, type CompanyTermRef, type RuleRecord, defined } from "@finance-tool/schema";
import { flagCard, flags as flagCopy, help as helpCopy, numbers, parametersPage, provenance as copy, rule as ruleCopy, scopeWords, strength as strengthCopy, type RuleFigureRef } from "../copy";
import { type ChipDate, type DatedKind, type ReaderKind, type WeakStrength } from "../lib/reader-kind";
import type { RuleFigures, RuleHead } from "../lib/rule-card-file";
import { ruleHeadOf } from "../lib/rule-head";
import { fmt, formatValue, joinLead, SHORT_IN_ROW, shortBillions } from "../lib/format";
import { flagKey as engineFlagKey, flagOfKey, type FlagForm, type FundStatement } from "@finance-tool/engine";
import { isOpenValue, isParameter, isWeak, ownBy, sheetFlags, sheetReadings, statementKey, strengthOf, type SiteValue, type Caveat, type DoubtPart, type LeftOut, type Staleness, type Strength } from "../lib/value";
import type { TermRow } from "../lib/data.server";
import { IconAlert, IconClock, IconDrillIn, IconFile, IconLock, IconPencil } from "./icons";
import { CatchesSaidCtx, OwnCompanyCtx, Sheet, StaleSaidCtx } from "./Sheet";
import { cx, Disclosure, Tag } from "./ui";
import { CatchMark, LongestCase, NameList, When, gershayim, useAheadSaid, countsByItself, useCounting, useGlidingNumbers, useUnseen } from "./kit";
import { chipName, companyLinksOf, isGeneral, joinNames, listedCompanies, ownDocCompanies, shownCompanies, type CompanyLink, type OwnDocs, type PageCompanies } from "../lib/scope";
import { decodedPart } from "../lib/address-hash";
import { fillSlot, slotsAsText } from "../lib/figure-slots";
import { useHydrated } from "../lib/hooks";

// ---------------------------------------------------------------- context

export type Item = { readonly kind: "value"; readonly value: SiteValue; /** The figure was shown with two decimals (a table cell, or near a threshold): the sheet shows the same digits. */ readonly exact?: boolean; /** The word a value that is not a number was shown as ("אין", "עוד לא דווח", "לא צמוד"): the sheet heads with the same word. */ readonly display?: string; /** The rules the place the figure was opened from already opens (`opensAround`): its sheet leaves their chips out. */ readonly shown?: readonly string[]; /** The rule figure it is (`FigureKey`): that rule's card, opened from its sheet, marks the figure's row. */ readonly figure?: FigureKey } | { readonly kind: "rule"; readonly id: string; /** The figure of the rule the card was opened from (a figure's sheet): its row is marked and scrolled to. */ readonly figure?: string } | { readonly kind: "rules"; readonly ids: readonly string[]; /** What the list backs: the fact it closes, under the sheet's title. */ readonly name?: string } | { readonly kind: "term"; readonly id: string } | { readonly kind: "terms"; readonly ids: readonly string[]; /** What the terms make up (a column's head): the sheet's title. */ readonly name: string; /** One line under the title, before the terms; with no terms, the sheet's whole text (a "?" with a text of its own). */ readonly lead?: string; /** After the line: the chip of the rules it rests on (a "?" with a sentence of its own and its rules). */ readonly rules?: readonly string[]; /** After the lead: sentences of the sheet's own, each with what it is about and the document it rests on (why an account sells no fund on an index, a sentence and a source for each kind of fund). */ readonly parts?: readonly SheetPart[] } | { readonly kind: "catch"; readonly value: SiteValue; /** What its "?" says, as the figure's place decided them (`catchesOf`). */ readonly catches: readonly Catch[]; /** As a value's: the figure was shown with two decimals. */ readonly exact?: boolean; /** As a value's: the word a value that is not a number was shown as. */ readonly display?: string; /** What the figure is where it stands among others (a list's row: its account and fund), under the figure in its sheet. */ readonly name?: string } | { readonly kind: "list-catch"; /** What the figures are (a column's head): the sheet's title. */ readonly name: string; readonly scope: "column" | "list"; /** The catches two or more figures there carry (`repeatedCatches`). */ readonly catches: readonly Catch[]; /** For each catch, the names of the figures that carry it, or null where every figure there does. */ readonly of: readonly (readonly string[] | null)[] } | { readonly kind: "obliged"; readonly value: SiteValue; /** Its catches, as the figure's place decided them (`catchesOf`). */ readonly catches: readonly Catch[]; readonly exact?: boolean; readonly display?: string } | { readonly kind: "question"; readonly id: string } | { readonly kind: "proof"; readonly id: string } | { readonly kind: "proofs"; readonly ids: readonly string[] };

/** A figure of a rule record, by the rule and the figure's key in its `figures`: the row its card marks when opened from the figure. */
export interface FigureKey {
  readonly rule: string;
  readonly key: string;
}

/** One sentence of a sheet's own text (`Item` "terms", `parts`): what it is about, the sentence, and the document it rests on. */
export interface SheetPart {
  head?: string;
  readonly text: string;
  readonly doc?: { readonly href: string; readonly title: string };
  /** The open question the sentence rests on (a run its readings stopped, method §13): its chip after the sentence opens its card. */
  readonly question?: string;
  /** A heading the part stands under, after the parts with none ("" for a list with no heading of its own): a part of a group with no
   *  head and no document is a line of a list (what a price list holds and the price leaves out, D106). */
  readonly group?: string;
}

interface ProvenanceApi {
  readonly open: (item: Item, anchor: HTMLElement | null) => void;
}

const Ctx = createContext<ProvenanceApi>({ open: () => {} });
/** The run date of the page (`ProvenanceData.today`), for the future-date flag on a figure. Empty outside a provider: no flag. */
export const TodayCtx = createContext("");

export interface ProvenanceData {
  /** The rule records the page holds in full, for a first view that draws whole records (a company's page lays out rule cards); a page whose first view draws only heads and figures holds none (`heads`, `figures`). */
  readonly rules: Readonly<Record<string, RuleRecord>>;
  readonly terms: Readonly<Record<string, TermRow>>;
  /** Checklist row names, for the dimension tags on a rule card. */
  readonly dimensions: Readonly<Record<string, string>>;
  readonly today: string;
  /** "לכל הכללים של {product}" target, on pages about one product. */
  readonly rulesOf?: { readonly name: string; readonly href: string };
  /**
   * Where each rule is used: pages that show it, and whether the calculation engine reads it. Only a page whose cards say it has it; one
   * whose cards come from their files passes it empty, and each file brings its rule's (`withFetched`).
   */
  readonly ruleUses?: Readonly<Record<string, RuleUses>>;
  /** Per id a card on /parameters answers to: `P-01` to itself, an `A-01` that is an input of a card to that card. PageShell fills it for every page. */
  readonly parameters?: Readonly<Record<string, string>>;
  /**
   * Per open question (`TX2 OQ6`), from data/open-questions.json: the root loader fills it for every page (PageShell), as `parameters`,
   * with every question. The sheet shows its status and Hebrew lines. An answered question is deleted from the rule base, so none here is
   * closed.
   */
  readonly openQuestions?: Record<string, { readonly status?: "open" | "narrowed"; readonly title_he?: string; readonly status_he?: string; readonly blocks_he?: string; readonly meanwhile_he?: string }>;
  /** Per source host, the company's Hebrew name (`data/sources/publishers.json`); PageShell fills it for every page. */
  readonly publishersHe?: Readonly<Record<string, string>>;
  /** Per company of `data/sources/institutions.json`, where its terms are listed (D30): its page, or its group on /documents. PageShell fills it for every page. */
  readonly companies?: Readonly<Record<string, CompanyLink>>;
  /** Per record that is not general, the companies whose own document it cites: only they list it, and the card names only them. PageShell fills it for every page. */
  readonly ownDocs?: OwnDocs;
  /**
   * The records the page's rule cards point at (`derived_from`, `examples`, the rules their figures cite and fill their slots) that the
   * page does not hold itself but ships in full beside `heads`: those whose figures fill a card's slots (`pointedShipment`). Only chips
   * and cards read it; the page's own logic reads `rules`.
   */
  readonly pointed?: Readonly<Record<string, RuleRecord>>;
  /**
   * The heads of the rules the page names or its cards point at that it does not hold in full (`namedShipment` and `pointedShipment` in
   * data.server.ts): a chip says the rule's title and its company from it, and its card is fetched from the rule's own file when it opens
   * (`RuleCard`).
   */
  readonly heads?: Readonly<Record<string, RuleHead>>;
  /**
   * Of the rules the page names but holds only the head of, the figures its words, its slots and its flags read (`namedShipment` in
   * data.server.ts); each one's card and its figures' sources come from the rule's own file when the sheet opens.
   */
  readonly figures?: Readonly<Record<string, RuleFigures>>;
  /** On a company's page, its registry id: a chip of a term that names several companies shows this one's name. */
  readonly company?: string;
  /** On a company's page, every registry id it stands for (a brand's companies): a rule card leads with their documents and names another company's figure. */
  readonly pageCompanies?: readonly string[];
}

/** What a rule affects: links to pages that use it, and whether the calculation engine reads it. */
export interface RuleUses {
  readonly pages: { readonly href: string; readonly label: string }[];
  readonly engine: boolean;
}

/** The companies a page is about, for a chip's and a tag's names (`chipName`): every registry id its brand stands for, else its one company. */
export const pageCompaniesOf = (data: ProvenanceData | null | undefined): readonly string[] => data?.pageCompanies ?? (data?.company ? [data.company] : []);

/** A rule's record for a chip or a card: the page's own, else one of the records its cards point at (`pointed`). */
export const ruleOf = (data: ProvenanceData | null | undefined, id: string): RuleRecord | undefined => data?.rules[id] ?? data?.pointed?.[id];

/** What a chip names of a rule (`RuleHead`): read from its record where the page holds it, else its head; nothing when the page has neither. */
export function headOf(data: ProvenanceData | null | undefined, id: string): RuleHead | undefined {
  const rule = ruleOf(data, id);
  if (!rule || !data) return data?.heads?.[id];
  return ruleHeadOf(rule, data);
}

type Sheets = typeof import("./provenance-sheets");
let sheets: Sheets | null = null;
let sheetsPending: Promise<Sheets> | null = null;
/** The sheet's code, fetched once and kept; a failed fetch (the connection dropped) is tried again at the next need. */
export function loadSheets(): Promise<Sheets> {
  return (sheetsPending ??= import("./provenance-sheets").then(
    (m) => (sheets = m),
    (e: unknown) => {
      sheetsPending = null;
      throw e;
    },
  ));
}

/**
 * The sheet's code is fetched while the page hydrates (entry.client.tsx); should that fetch fail, it is tried again at once when the
 * reader first touches, clicks or types (the pointer goes down before the tap opens anything).
 */
function usePreloadSheets(): void {
  useEffect(() => {
    if (sheets) return;
    const go = (): void => {
      stop();
      loadSheets().catch(() => undefined);
    };
    const events = ["pointerdown", "keydown", "focusin"] as const;
    for (const e of events) document.addEventListener(e, go, { capture: true, passive: true });
    function stop(): void {
      for (const e of events) document.removeEventListener(e, go, { capture: true });
    }
    return stop;
  }, []);
}

/** Set by a provider for what it holds: a provider inside it is nested (a deal's popup, which reads the fee page's data). */
const NestedCtx = createContext(false);

export function ProvenanceProvider({ data, children }: { readonly data: ProvenanceData; readonly children: ReactNode }): ReactElement {
  // A nested provider stands inside a dialog that holds it (the deal popup, a window whose sheets open over it, sheet-stack). Its sheet is
  // drawn at the body's end, once in the browser, so it never depends on that dialog: inside a sheet, which closes as a dialog under the one
  // opened from it, it would close with it, out of sight yet modal, and leave the whole page inert.
  const nested = useContext(NestedCtx);
  const hydrated = useHydrated();
  const [stack, setStack] = useState<readonly Item[]>([]);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<Sheets | null>(sheets);
  usePreloadSheets();
  const api = useMemo<ProvenanceApi>(
    () => ({
      // the sheet opens with its card, never empty: when its code is not in yet (a tap in the first moments), it opens as the code arrives
      open: (item, el) => {
        const show = (m: Sheets): void => {
          setCode(() => m);
          setStack([item]);
          setAnchor(el);
          setOpen(true);
        };
        if (sheets) show(sheets);
        else loadSheets().then(show, () => undefined);
      },
    }),
    [],
  );
  const top = stack[stack.length - 1];
  const close = useCallback(() => setOpen(false), []);
  const back = stack.length > 1 ? () => setStack((s) => s.slice(0, -1)) : undefined;
  const push = useCallback((item: Item) => setStack((s) => [...s, item]), []);
  const headId = useId();
  const descId = useId();
  const sheet = (
    <Sheet open={open} onClose={close} anchor={anchor} pc="popover" height={70} className="lg:max-h-[60dvh] lg:backdrop:bg-transparent" labelledBy={headId} describedBy={descId} onBack={back} view={stack.length}>
      {top && code && <code.SheetContent item={top} data={data} headId={headId} descId={descId} />}
    </Sheet>
  );
  return (
    <Ctx.Provider value={api}>
      <DataCtx.Provider value={data}>
      <TodayCtx.Provider value={data.today}>
      <OpenAnchorCtx.Provider value={open ? anchor : null}><NestedCtx.Provider value={true}>{children}</NestedCtx.Provider></OpenAnchorCtx.Provider>
      <PushCtx.Provider value={push}>
       <CloseCtx.Provider value={close}>
        {nested && hydrated ? createPortal(sheet, document.body) : sheet}
       </CloseCtx.Provider>
      </PushCtx.Provider>
      </TodayCtx.Provider>
      </DataCtx.Provider>
    </Ctx.Provider>
  );
}

/** The page's provenance data, for the chips that must know what exists (a parameter card, a rule). */
export const DataCtx = createContext<ProvenanceData | null>(null);

/** The page's provenance data, for a block that lays out rule cards or company links (the company pages' section, "תלוי בחברה"). */
export function useProvenanceData(): ProvenanceData | null {
  return useContext(DataCtx);
}

const PushCtx = createContext<(item: Item) => void>(() => {});

export function useOpen() {
  const api = useContext(Ctx);
  const push = useContext(PushCtx);
  const inside = useContext(InsideSheetCtx);
  return (item: Item, el: HTMLElement | null) => (inside ? push(item) : api.open(item, el));
}

/**
 * Where a search hit for a term leads (`/guide/x#term=<the term>`): the term's card opens at its first marked use on the page, or alone
 * when the page lists it without a mark. The pages' terms list is gone: every term is marked where it is used.
 */
export function TermFromAddress({ hash }: { readonly hash: string }): null {
  const api = useContext(Ctx);
  const data = useContext(DataCtx);
  const terms = data?.terms;
  useEffect(() => {
    const m = /^#term=(.+)$/.exec(hash);
    if (!m || !terms) return;
    const id = decodedPart(defined(m[1], "1 is inside m"));
    if (id === null || !terms[id]) return;
    const el = [...document.querySelectorAll<HTMLElement>("[data-term]")].find((n) => n.dataset.term === id) ?? null;
    el?.scrollIntoView({ block: "center" });
    api.open({ kind: "term", id }, el);
  }, [hash, terms, api]);
  return null;
}

export const InsideSheetCtx = createContext(false);
/** The element whose tap opened the sheet, while the sheet is open (null when it is closed): words that opened it show so (`TapWords`). */
const OpenAnchorCtx = createContext<HTMLElement | null>(null);
/**
 * A page about one company (its company page, a track's page): a company-sourced figure on it that rests on a document of the page's
 * company is that company's own (D31), so it carries no "לפי החברה" or its caution (`Num`), in the page and in every sheet opened on it
 * alike; a figure from another company's document keeps both.
 */
export function OwnCompanyPage({ children }: { readonly children: ReactNode }): ReactElement {
  return <OwnCompanyCtx.Provider value={true}>{children}</OwnCompanyCtx.Provider>;
}

/**
 * Inside a block that sums up figures the person typed in boxes elsewhere on the screen (the kit's `TypedPlain`): an entered figure is
 * plain words, not a control. Its sheet would only say the person typed it, and the box it was typed in is beside the block.
 */
export const TypedPlainCtx = createContext(false);

/**
 * The figures inside leave out their own clock: a notice above them already says their source is old (the regulator's period on the
 * track browser and a company's track list). Their aria-label and their sheet still say it. Use it only where that notice covers every
 * figure inside, from the same source.
 */
export function StaleSaid({ on = true, children }: { readonly on?: boolean; readonly children: ReactNode }): ReactElement {
  return <StaleSaidCtx.Provider value={on}>{children}</StaleSaidCtx.Provider>;
}
/** Closes the sheet: a link inside it that leaves the page calls it. */
export const CloseCtx = createContext<() => void>(() => {});

// ---------------------------------------------------------------- Num

export interface NumProps {
  readonly value: SiteValue;
  readonly size?: "inline" | "cell" | "figure";
  /** Keeps two decimals on a shekel amount (it sits within 0.50 ₪ of a threshold, so rounding could cross it). */
  readonly exact?: boolean;
  /** Replaces the formatted text (for example "שנתיים" for a horizon of two years). */
  readonly display?: string | ((shown: number) => string | undefined);
  /** Moves the digits to a new value over --duration-chart when it changes (design-spec 1.6). */
  readonly animate?: boolean;
  readonly className?: string;
  /** Text that must stay on the line with the number ("ב־", "נכון ל־"): both sit in one non-breaking span. */
  readonly prefix?: ReactNode;
  /** The full word behind a short mark in a crowded cell ("—" for "עוד לא דווח"): what the sheet heads with and a screen reader says. */
  readonly fullWord?: string;
  /** What the figure is of, said first by a screen reader where the words around it do not say it (a cap's figure: whose cap, and that its sheet holds the rules). */
  readonly name?: string;
  /** Its text may take a second line: words in a narrow column ("אין נכסים" under a share's head) that would otherwise set the column's width. */
  readonly wrap?: boolean;
  /** The rule figure it is (a sentence's figure slot): the rule's card, opened from its sheet, marks it. */
  readonly figure?: FigureKey;
}

const stateWord = { sourced: numbers.legend.sourced, entered: numbers.legend.entered };

/**
 * A sourced figure that takes effect after the run date: a rate "from tomorrow" rolled forward for years is
 * not in force yet. A calculated figure never carries it itself: each input that does says it where it shows.
 */
export function startsAfter(value: SiteValue, today: string): string | null {
  if (!today || value.state !== "sourced" || typeof value.value !== "number" || !(value.effective_from !== null && value.effective_from !== "")) return null;
  return value.effective_from > today ? value.effective_from : null;
}

/** A figure is isolated left to right ("1,234.50 ₪"), unless its text carries Hebrew words ("36 חודשים", "חודשיים"), which a forced LTR isolate would print backwards. */
export const textDir = (text: string): "ltr" | "rtl" => (/[\u0590-\u05FF]/.test(text) ? "rtl" : "ltr");

/** A row (of a list or a table) that writes one of its shekel figures in the short form writes its other large ones in it too. */
const ShortRowCtx = createContext(false);
/** Whether a row's figures read in the short form on a phone: one of them is a billion shekels or more. */
export const shortRow = (...values: readonly (number | null | undefined)[]): boolean => values.some((v) => typeof v === "number" && Math.abs(v) >= 1e9);
/** The figures inside read in one form: "758,833,521 ₪" beside "1.57 מיליארד ₪" read as the larger. */
export function ShortRow({ when, children }: { readonly when: boolean; readonly children: ReactNode }): ReactElement {
  return <ShortRowCtx.Provider value={when}>{children}</ShortRowCtx.Provider>;
}

/**
 * A short form's text: the digits and the words may part at a line's end as a last resort, so a figure past what its column holds takes
 * a second line in it rather than running over its neighbour (three figures printed over each other at 390 px).
 */
function ShortText({ text, className }: { readonly text: string; readonly className: string }): ReactElement {
  const at = text.indexOf(` ${numbers.billion}`);
  return (
    <bdi dir={textDir(text)} className={cx("whitespace-normal", className)}>
      <span className="whitespace-nowrap">{text.slice(0, at)}</span> <span className="whitespace-nowrap">{text.slice(at + 1)}</span>
    </bdi>
  );
}

/**
 * What a figure's sheet opens with: the figure as it was shown. A value that is not a number (a word, yes or no, or empty) heads its sheet
 * with the word the figure was shown as, so the sheet never prints the record's raw value: the linkage and tax sheets on every deposit card
 * headed with "none" and "unlinked_15". A number shown in words of its own ("שנתיים") heads it with those words, and any other number with
 * its digits, exact or rounded as shown. `name`, what the figure is of where the words around it say it, is its sheet's line under the
 * figure when the value has none of its own. `shown`: the rules the place it was opened from opens (`opensAround`).
 */
export function valueItem(value: SiteValue, written: string | undefined, exact: boolean, shown: readonly string[] = [], name?: string, figure?: FigureKey): Item {
  const number = typeof value.value === "number";
  const asShown = { ...value, ...(number && written !== undefined && written !== "" ? { written } : {}), ...(name !== undefined && name !== "" && !(value.about !== undefined && value.about !== "") ? { about: name } : {}) };
  return { kind: "value", value: asShown, ...(exact ? { exact: true } : {}), ...(!number && written !== undefined && written !== "" ? { display: written } : {}), ...(shown.length ? { shown } : {}), ...(figure ? { figure } : {}) };
}

/** The ids an element's `data-opens` names, space-separated. */
const opensOf = (el: Element): readonly string[] => (el.getAttribute("data-opens") ?? "").split(/\s+/).filter(Boolean);

/**
 * The rules the place a figure is tapped in already opens, which its sheet then leaves out. The place is the closest element marked
 * `data-opens-scope` (a rule's card, a /rules fact row, a section of a company's card) and, outside a sheet only, else the paragraph or list
 * item the figure stands in. Every element that opens a rule carries `data-opens` with its ids (a phrase that states it, a chip, a row
 * of a list of rules), and a scope may carry the id it is about itself. Inside a sheet only an explicit scope inside that sheet counts, so a
 * figure named in a sheet (a calculated figure's weak input) keeps its chips. No place, no ids.
 */
export function opensAround(el: Element, insideSheet: boolean): string[] {
  const sheet = insideSheet ? el.closest("dialog") : null;
  const marked = el.closest("[data-opens-scope]");
  const scope = insideSheet ? (marked && (!sheet || sheet.contains(marked)) ? marked : null) : (marked ?? el.closest("p, li"));
  if (!scope) return [];
  const ids = new Set(opensOf(scope));
  for (const n of scope.querySelectorAll("[data-opens]")) for (const id of opensOf(n)) ids.add(id);
  return [...ids];
}

/**
 * The page's company a company-sourced figure is the own figure of (D31): the one whose document is its source, or, for a computed
 * figure, the one company whose documents every company-sourced input it rests on comes from; none where that is not one of the page's.
 */
function pageOwner(v: SiteValue, data: ProvenanceData | null): string | null {
  if (v.state === "computed") {
    const weak = Object.values((v.computed_from?.inputs ?? {}) as Readonly<Record<string, SiteValue>>).filter((x) => strengthOf(x) === "institution" && !(x.own !== undefined && x.own !== ""));
    const owners = new Set(weak.map((x) => pageOwner(x, data)));
    const [c] = owners;
    return owners.size === 1 && c !== null && c !== undefined && c !== "" ? c : null;
  }
  return (
    (data?.pageCompanies ?? []).find((id) => {
      const docs = data?.companies?.[id]?.docs;
      return !!docs && isOwnDocument(v.source, docs);
    }) ?? null
  );
}

/** A company-sourced figure on a page about one company, marked as that company's own where it rests on that company's documents. */
function ownOnPage(v: SiteValue, data: ProvenanceData | null): SiteValue {
  const c = pageOwner(v, data);
  return c !== null && c !== "" ? ownBy(v, c) : v;
}

/** A figure as a page shows it: on a page about one company (`OwnCompanyCtx`), a company-sourced figure that rests on that company's documents is its own (`ownOnPage`). */
function onPage(v: SiteValue, ownPage: boolean, data: ProvenanceData | null): SiteValue {
  return ownPage && !(v.own !== undefined && v.own !== "") && strengthOf(v) === "institution" ? ownOnPage(v, data) : v;
}

/**
 * A catch a calculated figure carries: what to know before trusting it, which its catch's mark opens (`catchesOf`). A calculated figure shows
 * nothing else of where it came from. Each catch holds what its sheet says, so a sheet can say catches that several figures share.
 * - `ahead`: it takes effect after the page's date;
 * - `doubt`: its cautious readings' doubt (`SiteValue.doubtParts`), each in words with its kind for the reader and the rule it rests on;
 * - `caveat`: an assumption its value rests on (`SiteValue.caveat`);
 * - `left-out`: what it leaves out (`SiteValue.leftOut`);
 * - `weak`: it rests on a secondary source, with the inputs that do, by their key (in a line or a cell each such input says its own source
 *   where it stands); the kind also holds a company's document out of its own context, which no calculated figure carries today;
 * - `open`: it rests on an open rule;
 * - `stale`: what it rests on is older than its cadence;
 * - `flags`: the engine's flags on it (`sheetFlags`); `dated-flag`: one of them that says the date the figure changes on, with the date;
 * - `reading`: it rests on the site's own reading of the rules it names (`sheetReadings`).
 */
export type Catch =
  | { readonly kind: "ahead"; readonly from: string }
  | { readonly kind: "doubt"; readonly parts: readonly DoubtPart[] }
  | ({ readonly kind: "caveat" } & Caveat)
  | ({ readonly kind: "left-out" } & LeftOut)
  | { readonly kind: "weak"; readonly strength: WeakStrength; readonly inputs: readonly (readonly [key: string, input: SiteValue])[] }
  | { readonly kind: "open" }
  | { readonly kind: "stale"; readonly stale: Staleness }
  /**
   * `left`: flags about the account's cost on a figure of what is left (`SiteValue.costFlags`), said in their words for it; `amounts`: the
   * run's own figure each flag's words hold, by code (`SiteValue.flagAmounts`); `forms`: the wording each takes (`SiteValue.flagForms`).
   */
  | { readonly kind: "flags"; readonly codes: readonly string[]; readonly left?: true; readonly amounts?: Readonly<Record<string, number>>; readonly forms?: Readonly<Record<string, FlagForm>> }
  /** An engine flag that says the date its figure changes on (copy.ts `FlagWords` of kind "date"), with that date. */
  | { readonly kind: "dated-flag"; readonly code: string; readonly from: string; readonly left?: true }
  | { readonly kind: "reading"; readonly rules: readonly string[] }
  /** The fund's own statements the figure rests on (D84's tax index, D119's foreign-investment fund): no other place shows them. */
  | { readonly kind: "statements"; readonly statements: readonly FundStatement[] };

/**
 * A fund statement's kind for the reader: a stated tax index is the fund's own word, which the calculation takes as it stands (an
 * assumption); a document naming the fund a foreign-investment fund is run on the site's reading of TXS OQ26 (`statementReads`).
 */
const statementKind: { [T in FundStatement["term"]]: Exclude<ReaderKind, DatedKind> } = { "tax-index": "assumption", "foreign-investment-fund": "reading" };

/** A part of a catch of one kind for the reader (`kindParts`); a dated kind's part carries the date its chip says. */
export type KindPart = { readonly kind: Exclude<ReaderKind, DatedKind>; readonly part: Catch } | { readonly kind: DatedKind; readonly part: Catch; readonly date: ChipDate };

/**
 * A catch split by its kind for the reader (lib/reader-kind.ts), each part a catch of its own: a date it takes effect on, with that date;
 * what it rests on not updated since a date, with that date; the site's reading of the rules it names; a calculated figure's doubt, each
 * cautious reading's by the kind its copy names (lib/value.ts `readingDoubtOf`); an assumption it rests on (its caveat); a weak source, by
 * its strength; what is not known, an open source; each flag by the kind its copy names (a code with no copy is not known); each fund
 * statement by the term it states (`statementKind`).
 */
export function kindParts(c: Catch): readonly KindPart[] {
  switch (c.kind) {
    case "ahead":
      return [{ kind: "date", part: c, date: { iso: c.from, lead: helpCopy.aheadFrom } }];
    case "stale":
      return [{ kind: "stale", part: c, date: { iso: c.stale.since, lead: `${copy.stale.before} ` } }];
    case "doubt":
      return [...new Set(c.parts.map((d) => d.kind))].map((kind) => ({ kind, part: { kind: "doubt", parts: c.parts.filter((d) => d.kind === kind) } }));
    case "reading":
      return [{ kind: "reading", part: c }];
    case "caveat":
      return [{ kind: "assumption", part: c }];
    case "left-out":
      return [{ kind: "not-known", part: c }];
    case "weak":
      return [{ kind: c.strength, part: c }];
    case "open":
      return [{ kind: "not-known", part: c }];
    case "flags":
      // a dated flag whose date the page could not read is what is not known (`catchesOf`); each part keeps its own flag's figure and wording
      return c.codes.map((code) => {
        const { amounts, forms, ...rest } = c;
        return { kind: wordKindOf(code), part: { ...rest, codes: [code], ...(amounts?.[code] !== undefined ? { amounts: { [code]: amounts[code] } } : {}), ...(forms?.[code] !== undefined ? { forms: { [code]: forms[code] } } : {}) } };
      });
    case "dated-flag":
      return [{ kind: "date", part: c, date: { iso: c.from, lead: helpCopy.aheadFrom } }];
    case "statements":
      return c.statements.map((st) => ({ kind: statementKind[st.term], part: { kind: "statements", statements: [st] } }));
    default:
      return assertNever(c);
  }
}

/** A flag's kind in words: its copy's, and what is not known for a code with no copy or a dated one whose date is not on the page. */
function wordKindOf(code: string): Exclude<ReaderKind, DatedKind> {
  const w = flagCopy[code];
  return w && w.kind !== "date" ? w.kind : "not-known";
}

/**
 * The parts of a catch that can be said once for many figures, each by a key: a flag and a rule read are each a part of their own, so a list
 * whose every figure carries one flag says that flag once while a flag some figures carry stays on them; any other catch is one part.
 */
function partsOf(c: Catch): readonly string[] {
  switch (c.kind) {
    case "ahead":
      return [`ahead ${c.from}`];
    case "doubt":
      return [["doubt", ...c.parts.map((d) => `${d.kind} ${d.ruleId} ${d.words}`)].join("|")];
    case "caveat":
      // one id can state more than one assumption (F-92's `lower` and `either`), each a catch of its own; one assumption in other words is one
      return [`caveat ${c.id}${c.form ? ` ${c.form}` : ""}`];
    case "left-out":
      return [`left-out ${c.id}`];
    case "weak":
      return [`weak ${c.strength}|${c.inputs.map(([k, x]) => `${k}=${String(x.value)}@${x.source.url}`).join(" ")}`];
    case "open":
      return ["open"];
    case "stale":
      return [`stale ${c.stale.since} ${c.stale.cadence ?? ""}`];
    case "flags":
      return c.codes.map((code) => flagPart(c, code));
    case "dated-flag":
      return [`flag ${c.code}`];
    case "reading":
      return c.rules.map((r) => `reading ${r}`);
    case "statements":
      return c.statements.map((st) => `statement ${statementKey(st)}`);
    default:
      return assertNever(c);
  }
}

/** A flag's part of a catch: its code, and its wording where that wording is a flag of its own (G-23's `tax`, the engine's `flagKey`). */
function flagPart(c: Extract<Catch, { readonly kind: "flags" }>, code: string): string {
  const form = c.forms?.[code];
  return `flag ${engineFlagKey({ code, ...(form ? { form } : {}) })}`;
}

/** The catches with only the parts `keep` accepts: a flag or a rule read goes alone, any other catch goes whole; one left with no part goes. */
function catchParts(catches: readonly Catch[], keep: (part: string) => boolean): readonly Catch[] {
  return catches.flatMap((c): readonly Catch[] => {
    if (c.kind === "flags") {
      const codes = c.codes.filter((code) => keep(flagPart(c, code)));
      return codes.length ? [{ ...c, codes }] : [];
    }
    if (c.kind === "reading") {
      const rules = c.rules.filter((r) => keep(`reading ${r}`));
      return rules.length ? [{ ...c, rules }] : [];
    }
    if (c.kind === "statements") {
      const statements = c.statements.filter((st) => keep(`statement ${statementKey(st)}`));
      return statements.length ? [{ ...c, statements }] : [];
    }
    return partsOf(c).every(keep) ? [c] : [];
  });
}

/** `catches` less the parts `said` holds (a flag, a rule read or a statement alone, any other catch whole): what is left to say of them. */
export function withoutParts(catches: readonly Catch[], said: readonly Catch[]): readonly Catch[] {
  const keys = new Set(said.flatMap(partsOf));
  return catchParts(catches, (part) => !keys.has(part));
}

/** `catches` with only the parts `of` says too (a flag, a rule read or a statement alone, any other catch whole): what both say. */
export function partsAlsoIn(catches: readonly Catch[], of: readonly Catch[]): readonly Catch[] {
  const keys = new Set(of.flatMap(partsOf));
  return catchParts(catches, (part) => keys.has(part));
}

/**
 * One catch as several figures carry it, to say once for them all (`repeatedCatches`): only what is true of each of them. A
 * figure's flag holds its own amount and wording (`amounts`, `forms`), which another figure's flag of the same code may not share, so a flag
 * keeps its amount only where every figure there carries the same one, and where the figures word it differently it splits into one catch
 * per wording, each with the figures that word it so. `c` is the catch as one of them carries it; `each`, every carrier's own catches.
 * Returns each catch with its carriers, by their places in `each`; any other catch holds nothing of one figure alone and comes back whole.
 */
function sharedWording(c: Catch, each: readonly (readonly Catch[])[]): { readonly c: Catch; readonly who: readonly number[] }[] {
  // the amounts and wordings are read off every carrier's own flag, never off `c`'s, which may be a figure's outside `each`
  const all = each.map((_, i) => i);
  if (c.kind !== "flags") return [{ c, who: all }];
  const versions = (code: string) => each.map((cs) => cs.find((x): x is Extract<Catch, { readonly kind: "flags" }> => x.kind === "flags" && x.codes.includes(code)));
  const amountOf = (code: string): number | undefined => {
    const [first, ...more] = versions(code).map((x) => x?.amounts?.[code]);
    return more.every((a) => a === first) ? first : undefined;
  };
  const said = (codes: readonly string[], form: (code: string) => FlagForm | undefined): Catch => {
    const a: Record<string, number> = {};
    const f: Record<string, FlagForm> = {};
    for (const code of codes) {
      const amount = amountOf(code);
      const wording = form(code);
      if (amount !== undefined) a[code] = amount;
      if (wording !== undefined) f[code] = wording;
    }
    return { kind: "flags", codes, ...(c.left ? { left: c.left } : {}), ...(Object.keys(a).length ? { amounts: a } : {}), ...(Object.keys(f).length ? { forms: f } : {}) };
  };
  const formsOf = (code: string) => versions(code).map((x) => x?.forms?.[code]);
  const alike = c.codes.filter((code) => new Set(formsOf(code)).size === 1);
  const out: { readonly c: Catch; readonly who: readonly number[] }[] = alike.length ? [{ c: said(alike, (code) => formsOf(code)[0]), who: all }] : [];
  for (const code of c.codes.filter((x) => !alike.includes(x))) {
    const of = formsOf(code);
    for (const form of new Set(of)) out.push({ c: said([code], () => form), who: all.filter((i) => of[i] === form) });
  }
  return out;
}

/**
 * The catches two or more of several figures carry (each figure's `catchesOf`), to say once for them all, by one mark at the head of
 * their view, list or column (`ListCatchMark`), and to leave out of each figure's own mark (`CatchesSaid`); a catch only one figure carries
 * stays on that figure. A part may hold for some of the figures and not all, so each catch keeps the figures that carry it (`of`, their
 * places in `each`), or null where every figure does; the parts the same figures carry go together, those more figures carry first. Each
 * says only what is true of every figure it holds for (`sharedWording`).
 */
export function repeatedCatches(each: readonly (readonly Catch[])[]): { readonly catches: readonly Catch[]; readonly of: (readonly number[] | null)[] } {
  const carriers = new Map<string, readonly number[]>();
  each.forEach((cs, i) => {
    for (const part of new Set(cs.flatMap(partsOf))) carriers.set(part, [...(carriers.get(part) ?? []), i]);
  });
  // each set of figures that carries a part, by its first figure: the parts of a set are read from that figure's own catches
  const groups = new Map<string, { readonly who: readonly number[]; readonly first: number; readonly from: readonly Catch[] }>();
  for (const who of carriers.values()) {
    const [first, second] = who;
    const from = first === undefined ? undefined : each[first];
    if (first !== undefined && second !== undefined && from) groups.set(who.join(" "), { who, first, from });
  }
  const ordered = [...groups.entries()].toSorted(([, x], [, y]) => y.who.length - x.who.length || x.first - y.first);
  const catches: Catch[] = [];
  const of: (readonly number[] | null)[] = [];
  for (const [key, { who, from }] of ordered)
    for (const c of catchParts(from, (part) => carriers.get(part)?.join(" ") === key))
      for (const w of sharedWording(c, who.map((i) => each[i] ?? []))) {
        const at = w.who.flatMap((j) => who[j] ?? []);
        catches.push(w.c);
        of.push(at.length === each.length ? null : at);
      }
  return { catches, of };
}

/** A figure of a view, a list or a column (`useViewCatches`): its value, or its value with its size and the words that name what it is there. */
export type ViewFigure = SiteValue | null | undefined | false | { readonly value: SiteValue | null | undefined | false; readonly figure?: boolean; readonly name?: string };

/**
 * What several figures say once (`repeatedCatches`): the catches, and for each what the figures that carry it are, by their names there (a
 * row's name, else the figure's `about`), never their values, or null where every figure there does.
 */
export interface ViewCatches {
  readonly catches: readonly Catch[];
  readonly of: readonly (readonly string[] | null)[];
}

export const NO_VIEW_CATCHES: ViewCatches = { catches: [], of: [] };

/**
 * The figures inside leave out of their own mark the catches said once around them, in the head of their column or above their list
 * (`ListCatchMark`); a figure left with no catch has no "?". Nested, the outer ones stay said. No sheet inherits it (Sheet.tsx).
 */
export function CatchesSaid({ catches, children }: { readonly catches: readonly Catch[]; readonly children?: ReactNode }): ReactElement {
  const outer = useContext(CatchesSaidCtx);
  const said = useMemo(() => (catches.length === 0 ? outer : new Set([...outer, ...catches.flatMap(partsOf)])), [outer, catches]);
  return <CatchesSaidCtx.Provider value={said}>{children}</CatchesSaidCtx.Provider>;
}

/** A place inside a `CatchesSaid` of `catches`, for a figure whose catches are counted before it is drawn there (the room a "?" takes). */
export function saidAround(place: CatchPlace, catches: readonly Catch[]): CatchPlace {
  return catches.length === 0 ? place : { ...place, said: new Set([...(place.said ?? []), ...catches.flatMap(partsOf)]) };
}

/** What decides a figure's catches beyond the figure: the page's date, its size, the notices around it that already say a catch, and how the page shows a figure (`onPage`). */
export interface CatchPlace {
  readonly today: string;
  /** At figure size (a headline), where a catch could differ from a figure in a line; none does today. */
  readonly figure: boolean;
  /** A notice around it already says its source is old (`StaleSaid`). */
  readonly staleSaid: boolean;
  /** A callout around it already says these rules start later (`useAheadSaid`). */
  readonly aheadSaid: boolean;
  /** The parts of catches said once around it (`CatchesSaid`), which it leaves out. */
  readonly said?: ReadonlySet<string>;
  readonly onPage: (v: SiteValue) => SiteValue;
  /** The start of a rule figure as the page holds it, for a flag that says the date its figure changes on; none without it. */
  readonly dateOf?: (on: RuleFigureRef) => string | null;
}

/** Where a figure stands, for its catches (`CatchPlace`): the page's date, the notices around it and the page's company, at a size. */
export function useCatchPlace(): (figure: boolean) => CatchPlace {
  const today = useContext(TodayCtx);
  const staleSaid = useContext(StaleSaidCtx);
  const aheadSaid = useAheadSaid();
  const said = useContext(CatchesSaidCtx);
  const ownPage = useContext(OwnCompanyCtx);
  const data = useContext(DataCtx);
  return (figure) => ({ today, figure, staleSaid, aheadSaid, said, onPage: (v) => onPage(v, ownPage, data), dateOf: (on) => (data ? figureStart(data, on) : null) });
}

/** The day a rule figure starts, as the page's data holds it (a slot's `.from`); null where it holds none. */
function figureStart(data: ProvenanceData, on: RuleFigureRef): string | null {
  const fill = fillSlot({ id: on.rule, figure: `${on.figure}.from` }, data);
  return fill.kind === "figure" && typeof fill.value.value === "string" ? fill.value.value : null;
}

/**
 * The catches two or more figures of one view, list or column carry where they stand (`repeatedCatches` over each one's `catchesOf`): for it
 * to say once (`ListCatchMark`) and to leave out of each figure's own mark (`CatchesSaid`). Only calculated figures count, each once however
 * many times the view shows it; `figure`: every one of them is at figure size; `around`: the catches a view around them says already, which
 * they leave out (`CatchesSaid` of a view that holds this one).
 */
export function useViewCatches(): (figures: readonly ViewFigure[], figure?: boolean, around?: readonly Catch[]) => ViewCatches {
  const placeAt = useCatchPlace();
  return (figures, figure = false, around = []) => {
    const seen = new Set<SiteValue>();
    const each: { readonly v: SiteValue; readonly figure: boolean; readonly name: string | undefined }[] = [];
    for (const f of figures) {
      const entry = !f ? null : "state" in f ? { value: f } : f;
      const v = entry?.value;
      if (!entry || !v || v.state !== "computed" || seen.has(v)) continue;
      seen.add(v);
      each.push({ v, figure: figure || Boolean(entry.figure), name: entry.name ?? v.about });
    }
    const { catches, of } = repeatedCatches(
      each.map(({ v, figure: big }) => {
        const place = saidAround(placeAt(big), around);
        return catchesOf(place.onPage(v), place);
      }),
    );
    // two figures of one name (a headline and its readout) are named once; a figure with no name there is not named
    return { catches, of: of.map((who) => who && [...new Set(who.flatMap((i) => each[i]?.name ?? []))]) };
  };
}

/**
 * The catches a figure carries (`Catch`), in the order its sheet says them, less those said once around it (`CatchPlace.said`). A plain
 * difference, sum or ratio of figures on the page (`SiteValue.plain`: `differenceOf`, `sumOf`, `ratioOf`) carries none: it is arithmetic on
 * figures the reader sees, so each of its catches is an input's, said where that input stands or once for the view around them.
 */
export function catchesOf(v: SiteValue, place: CatchPlace): readonly Catch[] {
  if (v.plain === true) return [];
  const inputs = Object.entries((v.computed_from?.inputs ?? {}) as Readonly<Record<string, SiteValue>>).map(([k, x]) => [k, place.onPage(x)] as const);
  const out: Catch[] = [];
  const from = place.aheadSaid ? null : startsAfter(v, place.today);
  if (from !== null && from !== "") out.push({ kind: "ahead", from });
  if (v.doubtParts?.length) out.push({ kind: "doubt", parts: v.doubtParts });
  if (v.caveat) out.push({ kind: "caveat", ...v.caveat });
  const strength = strengthOf(v);
  // a company's document out of its own context is no catch on a calculated figure, at any size (design.md, "Say a catch only where it earns
  // it"): the tag says it on /documents and on the rule cards; a secondary source is one
  if (isWeak(v) && strength === "secondary") out.push({ kind: "weak", strength, inputs: inputs.filter(([, x]) => isWeak(x)) });
  if (strength === "open" || isOpenValue(v)) out.push({ kind: "open" });
  if (v.stale && !place.staleSaid) out.push({ kind: "stale", stale: v.stale });
  // a flag that says the date its figure changes on is said by that date where the page holds it; a flag about the account's cost on a
  // figure of what is left in its words for it
  // Each flag comes by its key (`SiteValue.flags`): a wording that is a flag of its own (G-23's `tax`) is a catch of its own under its code,
  // so a figure carrying both of a code's wordings carries two catches
  const flagsOf = (keys: readonly string[], left: boolean): void => {
    const dated = keys.map((key) => {
      const w = flagCopy[flagOfKey(key).code];
      return { key, from: w?.kind === "date" ? (place.dateOf?.(w.on) ?? null) : null };
    });
    const turned = left ? ({ left: true } as const) : {};
    const plain = dated.filter((d) => !(d.from !== null && d.from !== "")).map((d) => d.key);
    const catchOf = (of: readonly string[]): Catch => {
      const codes = of.map((key) => flagOfKey(key).code);
      const by = (m: Readonly<Record<string, number | FlagForm>> | undefined) => Object.fromEntries(of.flatMap((key) => (m?.[key] !== undefined ? [[flagOfKey(key).code, m[key]]] : [])));
      const amounts = left ? {} : (by(v.flagAmounts) as Readonly<Record<string, number>>);
      const forms = left ? {} : { ...(by(v.flagForms) as Readonly<Record<string, FlagForm>>), ...Object.fromEntries(of.flatMap((key) => { const f = flagOfKey(key); return f.form ? [[f.code, f.form]] : []; })) };
      return { kind: "flags", codes, ...turned, ...(Object.keys(amounts).length ? { amounts } : {}), ...(Object.keys(forms).length ? { forms } : {}) };
    };
    const own = plain.filter((key) => flagOfKey(key).form === undefined);
    if (own.length > 0) out.push(catchOf(own));
    for (const key of plain) if (flagOfKey(key).form !== undefined) out.push(catchOf([key]));
    for (const d of dated) if (d.from !== null && d.from !== "") out.push({ kind: "dated-flag", code: flagOfKey(d.key).code, from: d.from, ...turned });
  };
  flagsOf(sheetFlags(v), false);
  if (!v.plain && v.costFlags?.length) flagsOf([...new Set(v.costFlags.map(flagCard))], true);
  // what the figure's own price leaves out after the run's flags on it: a fund's charges open with the treaty its inside tax rests on, then
  // what its cost leaves out of the net index's deduction
  if (v.leftOut) out.push({ kind: "left-out", ...v.leftOut });
  const rules = [...new Set(sheetReadings(v).map((l) => l.ruleId))];
  if (rules.length > 0) out.push({ kind: "reading", rules });
  if (v.statements?.length) out.push({ kind: "statements", statements: v.statements });
  const said = place.said;
  return said && said.size > 0 ? catchParts(out, (part) => !said.has(part)) : out;
}

/**
 * The caution "?" that says once the catches several figures carry (`useViewCatches`): in the head of their column, as a column's shared
 * mark stands in its head (D60), or after the words that head a view or a list. It opens their sheet, under `name`, what the figures are,
 * each catch with the figures it holds for; nothing where they share none. The figures inside its `CatchesSaid` leave them out of their own mark.
 */
export function ListCatchMark({ said, name, scope, className }: { readonly said: ViewCatches; readonly name: string; /** Where the figures stand: a table's column, or a view, a list or a set of lines. */ readonly scope: "column" | "list"; readonly className?: string }): ReactElement | null {
  if (said.catches.length === 0) return null;
  return <CatchMark about={name} item={{ kind: "list-catch", name, scope, catches: said.catches, of: said.of }} className={className} />;
}

/**
 * A part of a catch as one figure carries it (`partsOf`'s `key`), with only that part's own amount and wording: two figures carry the part
 * alike where these are equal.
 */
function ownPart(c: Catch, key: string): Catch | undefined {
  const [part] = catchParts([c], (k) => k === key);
  if (!part || part.kind !== "flags") return part;
  const [code] = part.codes;
  if (code === undefined) return undefined;
  const amount = part.amounts?.[code];
  const form = part.forms?.[code];
  return { kind: "flags", codes: [code], ...(part.left ? { left: part.left } : {}), ...(amount !== undefined ? { amounts: { [code]: amount } } : {}), ...(form !== undefined ? { forms: { [code]: form } } : {}) };
}

/**
 * Where a list's catches are said (design.md, "Say a catch only where it earns it" and Number states): each row's own mark says every catch
 * it carries, with its own amount and wording, however many rows carry the same catch. A part every row with a figure carries alike (the
 * same amount and wording on each, `ownPart`), where two rows or more have a figure, is true of everything in the list: no row's mark says
 * it, and one line of words under the list's head does (`ListCatchLine`), unless the view around already says it (`around`), where the
 * list says it nowhere. `rows`: each row's figure's catches (`catchesOf`), or what the view around says of it where its figure is said
 * there (the chosen pair's row), or null where it has no figure (a row that prices nothing). Returns the parts no row says (`hidden`, for a
 * `CatchesSaid` around the rows) and those of them the line under the head says (`line`).
 */
export function listCatches(rows: readonly (readonly Catch[] | null)[], around: readonly Catch[]): { readonly hidden: readonly Catch[]; readonly line: readonly Catch[] } {
  const figured = rows.filter((r): r is readonly Catch[] => Boolean(r));
  const [first] = figured;
  if (!first || figured.length < 2) return { hidden: [], line: [] };
  const aroundKeys = new Set(around.flatMap(partsOf));
  const versionOf = (cs: readonly Catch[], key: string) => cs.flatMap((c) => (partsOf(c).includes(key) ? (ownPart(c, key) ?? []) : []))[0];
  const hidden: Catch[] = [];
  const line: Catch[] = [];
  for (const key of new Set(first.flatMap(partsOf))) {
    const part = versionOf(first, key);
    if (!part) continue;
    const said = JSON.stringify(part);
    if (!figured.every((cs) => JSON.stringify(versionOf(cs, key)) === said)) continue;
    hidden.push(part);
    if (!aroundKeys.has(key)) line.push(part);
  }
  return { hidden, line };
}

/**
 * What a catch says in a line of words, in place of a mark: its own `line`, what it does to the reader's money in one short sentence (a
 * flag's words, for what is left where it carries `left`; a caveat's, a doubt's part's, what a price leaves out), a reading's effect where
 * the site words one (`readingEffect`), a statement's sentence, its figures written as the page shows them. A catch with no words of its
 * own (a source's strength, a stale figure, an open rule, one not yet in force, a reading the site words no effect for) says its kind.
 */
function catchSentence(c: Catch, data: ProvenanceData | null): string {
  const flagLine = (code: string, left: boolean): string => {
    const w = flagCopy[code];
    return (left && w?.kind === "date" ? w.leftLine : undefined) ?? w?.line ?? copy.flagOther;
  };
  const text = ((): string => {
    switch (c.kind) {
      case "flags":
        return c.codes.map((code) => flagLine(code, Boolean(c.left))).join(" ");
      case "dated-flag":
        return flagLine(c.code, Boolean(c.left));
      case "caveat":
      case "left-out":
        return c.line;
      case "doubt":
        return [...new Set(c.parts.map((d) => d.line))].join(" ");
      case "reading":
        return c.rules.map((id) => copy.computed.readingEffect[id] ?? copy.computed.listLine.reading).join(" ");
      case "statements":
        return c.statements.map((st) => (st.term === "tax-index" ? copy.computed.statement["tax-index"](st) : copy.computed.statement["foreign-investment-fund"](st))).join(" ");
      case "weak":
        return copy.computed.listLine[c.strength];
      case "stale":
        return copy.computed.listLine.stale;
      case "open":
        return copy.computed.listLine["not-known"];
      case "ahead":
        return copy.sourced.notYetInForce;
      default:
        return assertNever(c);
    }
  })();
  return data ? slotsAsText(text, data) : text;
}

/**
 * The line under a list's head that says what every row carries alike (`listCatches`'s `line`): the list's words for all its rows
 * (`every`), then what each catch says (`catchSentence`), with no mark beside it, since the words are the catch (design.md, "A mark stands
 * in place of its words"); nothing where every row carries none.
 */
export function ListCatchLine({ catches, every }: { readonly catches: readonly Catch[]; readonly every: string }): ReactElement | null {
  const data = useContext(DataCtx);
  if (catches.length === 0) return null;
  return <span className="col-span-full pt-1 text-xs text-muted-foreground">{copy.computed.listLineOf(every, catches.map((c) => catchSentence(c, data)).join(" "))}</span>;
}

/**
 * The provenance number. A sourced or entered figure is a button holding the formatted value in an isolating span, its marks before the
 * digits, never between a number and the unit word that follows it; a tap opens where it comes from. A calculated figure is plain text, with
 * a catch's mark after it only where it carries a catch (`catchesOf`).
 */
export function Num({ value: given, size = "inline", display, animate, className, prefix, exact, fullWord, name, wrap, figure: figureKey }: NumProps): ReactElement {
  const ownPage = useContext(OwnCompanyCtx);
  const pageData = useContext(DataCtx);
  const value = onPage(given, ownPage, pageData);
  const open = useOpen();
  const inside = useContext(InsideSheetCtx);
  const today = useContext(TodayCtx);
  const staleSaid = useContext(StaleSaidCtx);
  const aheadSaid = useAheadSaid();
  const catchPlace = useCatchPlace();
  const param = isParameter(value);
  const counting = useCounting();
  const unseen = useUnseen();
  // a copy that only holds a block's size (LongestCase) is not on the page
  const plain = Boolean(value.field);
  const typedPlain = useContext(TypedPlainCtx);
  // a copy laid out unseen holds a height only: it lands at once, and its frames cost nothing (a list's cases counted on every key)
  const shown = useAnimatedValue(typeof value.value === "number" ? value.value : null, !unseen && (animate ?? (counting && countsByItself(value.state, value.unit))));
  // display rounding (A13): computed and entered amounts round, in table cells too ("16,000.00 ₪" in a table); `exact` keeps the agorot
  const keepDecimals = Boolean(exact);
  const roundState = keepDecimals ? undefined : value.state;
  // a figure that lands on whole shekels glides through whole shekels: the frames showed agorot, then snapped
  const target = typeof value.value === "number" ? value.value : null;
  const landing = landingOf(target, shown, display, (n) => formatValue(n, value.unit, roundState, param));
  const frame = glideFrame(shown, landing);
  // an empty value whose rule is open (D7 blocked: no rule covers it) says so, with the lock, instead of "unknown" (a deposit's
  // tax bucket printed "null"), and never the text its caller wrote for it: a blocked figure has no number to show (code.md)
  const blocked = isOpenValue(value);
  // a formatter gets the moving value, so a signed figure counts like any other
  const written = blocked ? undefined : typeof display === "function" ? (frame !== null ? display(frame) : undefined) : display;
  const text = blocked ? strengthCopy.open.label : (written ?? (frame !== null && typeof value.value === "number" ? formatValue(frame, value.unit, roundState, param) : formatValue(value.value, value.unit, roundState, param)));
  // a billion shekels or more reads in its short form on a phone, so no column cuts it, and a thousand billion on a
  // computer; a row with one short figure writes its other large ones short too. The sheet and label keep the digits.
  const inShortRow = useContext(ShortRowCtx);
  const nisFigure = typeof value.value === "number" && !keepDecimals && /^nis/.test(value.unit);
  const short = nisFigure ? shortBillions(text, inShortRow ? SHORT_IN_ROW : 1e9) : null;
  const shortPc = nisFigure ? shortBillions(text, 1e12) : null;
  const strength = strengthOf(value);
  const weak = isWeak(value) && (strength === "institution" || strength === "secondary") ? numbers.weak[strength] : null;
  // in a callout that already says these rules start later, the figure leaves out its own "starts on" mark; its sheet says it
  const fromDate = aheadSaid ? null : startsAfter(value, today);
  const future = fromDate !== null && fromDate !== "" ? `${numbers.startsOn}${fmt.date(fromDate)}` : null;
  // an open value is no sourced figure: its label says the open question and the lock, not "ממקור"
  const doubt = value.doubt !== undefined && value.doubt !== "" ? numbers.doubt : null;
  // a long text value (a fund's full name) may wrap: kept on one line it ran 73 px past a phone's edge; any other figure is
  // one unit with its icon, which stood alone on the line above its digits in a phone's table
  const oneLine = !(wrap === true) && !(typeof value.value === "string" && text.length > 24);
  // a field's value (its default, or what the reader typed) is a plain number: no mark, no sheet; the field beside it is where it changes
  // (charts.md); so is a typed figure in a block that sums up typed boxes (`TypedPlainCtx`)
  if (plain || (typedPlain && value.state === "entered")) {
    const bare = <bdi dir={textDir(text)} className={cx("whitespace-nowrap", className)}>{text}</bdi>;
    return prefix ? <span className="whitespace-nowrap">{typeof prefix === "string" ? joinLead(prefix, text) : prefix}{bare}</span> : bare;
  }
  const digits = short !== null && short !== "" ? (
    <>
      {shortPc !== null && shortPc !== "" ? <ShortText text={shortPc} className="max-md:hidden" /> : <bdi dir={textDir(text)} className="whitespace-nowrap max-md:hidden">{text}</bdi>}
      <ShortText text={short} className="md:hidden" />
    </>
  ) : (
    <bdi dir={textDir(text)} className={oneLine ? "whitespace-nowrap" : undefined}>{text}</bdi>
  );
  // a maqaf lead before a figure said in words ("תעריפון מ־" before "נובמבר 2025") writes its letter on the word: "מנובמבר 2025" (copy.md 10)
  const led = (figure: ReactElement): ReactElement => (prefix ? <span className="whitespace-nowrap">{typeof prefix === "string" ? joinLead(prefix, text) : prefix}{figure}</span> : figure);
  // a calculated figure is plain text in the ink around it: it opens nothing, and only a catch it carries shows, as a catch's mark held to
  // its last digit, which opens what the catch is (`catchesOf`)
  if (value.state === "computed") {
    const catches = catchesOf(value, catchPlace(size === "figure"));
    const shownAs = typeof value.value !== "number" && ((fullWord ?? written) !== undefined && (fullWord ?? written) !== "") ? { display: fullWord ?? written } : {};
    // a figure whose source's terms require a line beside it (the ECB's attribution, `obligation`) keeps a way to that source: it draws as a
    // sourced figure does and opens its sources, that line and its catches; a catch shows as a sourced figure's does, by an icon before it
    if (value.obligation !== undefined && value.obligation !== "") {
      const others = catches.some((c) => c.kind !== "stale");
      return led(
        <button
          type="button"
          className={cx("num num-sourced", size === "figure" && "num-figure", size === "cell" && "num-cell", oneLine && "whitespace-nowrap", className)}
          aria-label={[name, fullWord ?? text, numbers.legend.sourced, value.stale ? `${numbers.staleSince} ${fmt.date(value.stale.since)}` : null, numbers.details].filter(Boolean).join(", ")}
          onClick={(e) => open({ kind: "obliged", value, catches, ...(keepDecimals ? { exact: true } : {}), ...shownAs }, e.currentTarget)}
        >
          {catches.some((c) => c.kind === "stale") && <IconClock size={14} className="text-caution me-1 inline-block align-[-2px] select-none" aria-hidden="true" />}
          {others && <IconAlert size={14} className="text-caution me-1 inline-block align-[-2px] select-none" aria-hidden="true" />}
          {digits}
        </button>,
      );
    }
    const figure = <span className={cx("num-plain", size === "figure" && "num-figure", value.value === null && "num-unknown", oneLine && "whitespace-nowrap", className)}>{digits}</span>;
    if (catches.length === 0) return led(figure);
    return led(
      <span className="whitespace-nowrap">
        {figure}
        <CatchMark about={name ?? value.about ?? text} item={{ kind: "catch", value, catches, ...(keepDecimals ? { exact: true } : {}), ...shownAs, ...(name !== undefined && name !== "" ? { name } : {}) }} className="ms-1" />
      </span>,
    );
  }
  const label = [name, fullWord ?? text, blocked ? null : stateWord[value.state], param ? numbers.parameter : null, weak, doubt, future, value.stale ? `${numbers.staleSince} ${fmt.date(value.stale.since)}` : null, numbers.details].filter(Boolean).join(", ");
  // one caution icon, before the digits, for a weak source, a doubt or a date still ahead (the sheet says which). The words stay out of the
  // line: a word between a number and its unit ("4 לפי החברה ימי עסקים") broke the sentence. At figure size a date ahead is also said in
  // words, before the digits.
  const mark = "inline-block align-[-2px] select-none";
  const button = (
    <button
      type="button"
      className={cx("num", `num-${value.state}`, doubt && "num-doubt", size === "figure" && "num-figure", size === "cell" && "num-cell", value.value === null && "num-unknown", oneLine && "whitespace-nowrap", className)}
      aria-label={label}
      onClick={(e) => open(valueItem(value, fullWord ?? written, keepDecimals, opensAround(e.currentTarget, inside), name, figureKey), e.currentTarget)}
    >
      {value.stale && !staleSaid && <IconClock size={14} className={cx("text-caution me-1", mark)} aria-hidden="true" />}
      {(fromDate !== null && fromDate !== "" || weak || doubt) && <IconAlert size={14} className={cx("text-caution me-1", mark)} aria-hidden="true" />}
      {blocked && <IconLock size={14} className={cx("text-blocked me-1", mark)} aria-hidden="true" />}
      {fromDate && size === "figure" && <span className="text-xs text-caution-foreground font-normal me-1 no-underline select-none"><When iso={fromDate} lead={numbers.startsOn} /></span>}
      {digits}
    </button>
  );
  return led(button);
}

/** A lead text that ends in a maqaf word ("נכון ל־", "ב־") or a word and a space ("ממוצע ") followed by a number: only its last word is
 * bound to the number (one non-breaking span, the space kept), so the rest of the sentence still wraps. `text`, the words of what follows
 * when it is not digits ("נובמבר 2025", "שנה"), drops a maqaf lead's "־": "מנובמבר 2025", "בשנה" (copy.md 10). */
export function LeadTail({ lead: written, text, children }: { readonly lead: string; readonly text?: string; readonly children: ReactNode }): ReactElement {
  const lead = text === undefined ? written : joinLead(written, text);
  const m = /^([\s\S]*?)(\S+)(\s*)$/.exec(lead);
  if (!m) return <>{children}</>;
  return (
    <>
      {m[1]}
      <span className="whitespace-nowrap">
        {m[2]}
        {m[3]}
        {children}
      </span>
    </>
  );
}

/** A mark before a text (a caution icon, a lock): bound to the text's first word, so it never ends a line alone. The mirror
 *  of `LeadTail`, which binds a text's last word to what follows it: a mark after a text is `<LeadTail lead={text}>{mark}</LeadTail>`. */
export function MarkHead({ mark, text }: { readonly mark: ReactNode; readonly text: string }): ReactElement {
  const m = /^(\s*\S+)([\s\S]*)$/.exec(text);
  if (!m) return <>{mark}{text}</>;
  return (
    <>
      <span className="whitespace-nowrap">
        {mark}
        {m[1]}
      </span>
      {m[2]}
    </>
  );
}

export function NumAfter({ lead, ...rest }: NumProps & { readonly lead: string }): ReactElement {
  const m = /^([\s\S]*?)(\S+)(\s*)$/.exec(lead);
  if (!m) return <Num {...rest} />;
  return (
    <>
      {m[1]}
      {/* the space after the last word stays: a lead that ends "ממוצע " read "ממוצע2025" */}
      <Num {...rest} prefix={`${String(m[2])}${String(m[3])}`} />
    </>
  );
}

/** Digits count to a new value over --duration-chart; zero when the device asks for reduced motion. */
/**
 * How a gliding figure will be written once it lands on `target` (null where it has landed, or has no number): by the page's formatter,
 * or as the value is written (`written`) where the formatter has no form for it (a computed percent: `computedSum` writes only money).
 */
export function landingOf(target: number | null, shown: number | null, display: NumProps["display"], written: (n: number) => string): string | null {
  if (target === null || shown === target) return null;
  return (typeof display === "function" ? display(target) : undefined) ?? written(target);
}

/**
 * The number a gliding figure shows on its way (`shown`) to a value written `landing` (null once it has landed): a figure that lands on a
 * whole number glides through whole numbers, one written with decimals glides through them. A 0.065% never shows as 0% on its way.
 */
export function glideFrame(shown: number | null, landing: string | null): number | null {
  return shown !== null && landing !== null && !/\d\.\d/.test(landing) ? Math.round(shown) : shown;
}

export function useAnimatedValue(target: number | null, enabled: boolean): number | null {
  // not a number to glide to: NaN takes its goal at once, either way
  const moves = enabled && target !== null;
  const shown = defined(useGlidingNumbers([moves ? target : Number.NaN])[0], "useGlidingNumbers([moves ? target... has a first item");
  return moves && Number.isFinite(shown) ? shown : target;
}

// ---------------------------------------------------------------- tags, chips, lines

export function StateTag({ state }: { readonly state: "sourced" | "entered" | "parameter" }): ReactElement {
  if (state === "parameter") return <Tag tone="parameter">{numbers.parameter}</Tag>;
  if (state === "entered") return <Tag tone="entered" icon={<IconPencil size={14} />}>{numbers.legend.entered}</Tag>;
  return <Tag tone="neutral" icon={<IconFile size={14} />}>{numbers.legend.sourced}</Tag>;
}

export function StrengthLabel({ strength }: { readonly strength: Strength }): ReactElement {
  const label = strengthCopy[strength].label;
  if (strength === "institution" || strength === "secondary") return <Tag tone="caution" icon={<IconAlert size={14} />}>{label}</Tag>;
  if (strength === "open") return <Tag tone="blocked" icon={<IconLock size={14} />}>{label}</Tag>;
  if (strength === "entered") return <Tag tone="entered" icon={<IconPencil size={14} />}>{label}</Tag>;
  return <Tag tone="neutral">{label}</Tag>;
}

/**
 * A figure or rate that rests on the site's own reading of official texts (the engine's "reading" label): never "מקור משני".
 * `held`: a row that may come to rest on a reading as the person types keeps the tag's place, empty while `shown` is false, on a
 * line that is always there (a card's assumptions line, an exposure row's return line), so the tag appearing moves nothing
 * and costs no line of its own.
 */
export function ReadingTag({ held = false, shown = true }: { readonly held?: boolean; readonly shown?: boolean } = {}): ReactElement | null {
  const tag = <Tag tone="caution" icon={<IconAlert size={14} />}>{numbers.reading}</Tag>;
  if (!held) return shown ? tag : null;
  return <LongestCase cases={[tag]}>{shown ? tag : null}</LongestCase>;
}

export type IdKind = "rule" | "formula" | "parameter" | "assumption" | "question" | "proof";
const QUESTION_ID = /^([A-Z0-9]+)[ -]OQ(\d+)$/;
/** The open question an open value cites (`TXI OQ19`), in its source's title or its notes; null when it names none. */
export const openQuestionOf = (v: SiteValue): string | null => {
  const src = v.state === "sourced" ? (v.source as { readonly title?: string }).title ?? "" : "";
  const m = /\b([A-Z][A-Z0-9]*)[ -]OQ(\d+)\b/.exec(`${src} ${v.notes ?? ""}`);
  return m ? `${String(m[1])} OQ${String(m[2])}` : null;
};
/**
 * What an id is, from its shape: `TX2 OQ6` a question; `M-01` a statement math proves (docs/method.md section 14), which has the
 * shape of a rule's code and is told apart first; `F-80` a formula; `P-01` a site parameter; `A-nn` an assumption of the method (a
 * parameter card links to it only when the card has it as an input), a formula of its own or not; `ABC-12` a rule. Anything else is
 * null: no chip.
 */
export function idKind(id: string): IdKind | null {
  if (QUESTION_ID.test(id)) return "question";
  if (/^M-\d+$/.test(id)) return "proof";
  if (/^F-\d+$/.test(id)) return "formula";
  if (/^P-\d+$/.test(id)) return "parameter";
  if (/^A-\d+$/.test(id)) return "assumption";
  if (/^[A-Z][A-Z0-9]*-\d+$/.test(id)) return "rule";
  return null;
}

/**
 * The punctuation that closes a sentence on a chip (".", ",", ";", ":"): held to the chip on one line, right after its edge, so it
 * never reads as a stray mark with a gap before it ("פרטים ."). A chip is its own frame and takes no
 * brackets (`IdText` drops them too). Kit guard 20.
 */
function ChipEnd({ chip, end }: { readonly chip: ReactNode; readonly end?: string }): ReactElement {
  if (!(end !== undefined && end !== "")) return <>{chip}</>;
  return (
    <span className="whitespace-nowrap">
      {chip}
      {end}
    </span>
  );
}

/**
 * One chip for any id the site has: a rule opens its card, an open question its sheet, a proof its sheet, a parameter goes to its card on
 * the parameters page. The chip says words, never the code (D101): a rule's chip is the rule's title, or "חוק או כלל" for a record the page
 * does not hold; a parameter's says its name, an open question's "פרטים", a proof's "הוכחה" (`ProofsChip`). The code stays in the card or
 * sheet it opens and in the chip's address. A 44px tap area.
 * - `asLabel`: the chip as a label that does nothing (a parameter's own card, which a link would only point back at).
 * An empty id renders nothing; an id that is no kind, or a formula, renders as plain text; a parameter or an `A-nn` no card has, nothing.
 */
export function IdRef(props: { readonly id: string; readonly className?: string; readonly asLabel?: boolean; /** A list of questions: the chip says the question's title, the rows being otherwise alike (D49). */ readonly titled?: boolean; /** Punctuation that closes the sentence on the chip (`ChipEnd`). */ readonly end?: string; /** A rule's figure the chip was reached from: its card marks the row (`RuleRef`). */ readonly figure?: string }): ReactElement {
  return <ChipEnd chip={<IdChip {...props} />} end={props.end} />;
}

function IdChip({ id, className, asLabel, titled, figure }: { readonly id: string; readonly className?: string; readonly asLabel?: boolean; readonly titled?: boolean; readonly figure?: string }): ReactElement | null {
  const open = useOpen();
  const close = useContext(CloseCtx);
  const data = useContext(DataCtx);
  if (!id) return null;
  const kind = idKind(id);
  const plain = <bdi dir="ltr" className="slashed-zero whitespace-nowrap">{id}</bdi>;
  // a formula opens nothing: a figure the site calculates is plain, and says only its catches
  if (!kind || kind === "formula") return plain;
  const shown = kind === "question" ? id.replace("-OQ", " OQ") : id;
  // a rule's chip says its title, from its record or its head; a rule the page has neither of says "חוק או כלל", and its card says so
  const rule = kind === "rule" ? headOf(data, shown) : undefined;
  // a proof's chip says "הוכחה"; its title is in the sheet's script (content/proofs.ts), which a page's own script does not carry
  if (kind === "proof" && !(asLabel === true)) return <ProofsChip ids={[id]} className={className} />;
  // an open question's chip says a word, not its code: the sentence around it says "שאלה פתוחה", the sheet says which
  const title = titled === true && kind === "question" ? questionOf(data, shown)?.title_he : undefined;
  const ruleName = rule?.title;
  let card: string | undefined;
  if (kind === "parameter") card = data?.parameters ? data.parameters[id] : id;
  if (kind === "assumption") card = data?.parameters?.[id];
  if ((kind === "parameter" || kind === "assumption") && !(card !== undefined && card !== "")) return null;
  const words = title ?? (ruleName ? ruleName.text : card !== undefined && card !== "" ? parametersPage.names[card] ?? copy.idRef.parameter : kind === "question" ? copy.idRef.questionChip : kind === "proof" ? copy.proofChip.one : ruleCopy.title);
  // a short word stays on one line; a title or a name wraps inside the chip
  const long = Boolean(title || ruleName || (card && parametersPage.names[card]));
  const chip = ruleName?.english === true ? <bdi dir="ltr" className="text-start">{words}</bdi> : <span className={long ? "text-start" : "whitespace-nowrap"}>{words}</span>;
  if (asLabel === true) return <span className={cx("rule-chip pointer-events-none", long && "whitespace-normal", className)}>{chip}</span>;
  if (card !== undefined && card !== "") {
    return (
      <Link to={`/parameters#${card}`} className={cx("rule-chip", long && "whitespace-normal", className)} onClick={close} aria-label={`${copy.idRef.parameter}: ${words}`}>
        {chip}
      </Link>
    );
  }
  const aria = kind === "rule" ? (rule ? `${ruleCopy.title}: ${words}` : ruleCopy.title) : copy.idRef.question;
  const item: Item = kind === "question" ? { kind: "question", id: shown } : { kind: "rule", id: shown, ...(figure !== undefined && figure !== "" ? { figure } : {}) };
  return (
    <button type="button" className={cx("rule-chip", long && "whitespace-normal", className)} onClick={(e) => open(item, e.currentTarget)} aria-label={aria} data-opens={kind === "rule" ? shown : undefined}>
      {chip}
    </button>
  );
}

/** A rule's code inside text: two to four capitals and maybe a digit, a hyphen and a number; an index's name (`TA-35`) is not one. */
const RULE_CODE = "(?!TA-)[A-Z]{2,4}[0-9]?-\\d{1,3}";
const QUESTION_CODE = "[A-Z0-9]+[ -]OQ\\d+";

/**
 * Text that names open questions or rules inside a sentence (a copy string that ends "... שאלה פתוחה SW OQ4", a note that cites
 * "BANK-35"): each code in it becomes an `IdRef`, so no code is printed as text (D101). `assumptions` also turns the method's assumption
 * ids (`A-01`) into chips: printed as plain text, "(A-03)" broke at its hyphen on a phone (the parameters page). A string with no code
 * comes back unchanged.
 */
export function IdText({ text, assumptions }: { readonly text: string; readonly assumptions?: boolean }): ReactElement {
  const code = [QUESTION_CODE, RULE_CODE, ...(assumptions === true ? ["A-\\d+"] : [])].join("|");
  // the chip is its own frame: "(A-03)", "(SW OQ4)" and "(BANK-35)" lose their brackets; the punctuation after a chip is held to it (ChipEnd)
  const unbracketed = text.replace(new RegExp(`\\(\\s*(${code})\\s*\\)`, "g"), "$1");
  const parts = unbracketed.split(new RegExp(`(?<![A-Za-z0-9-])(${code})(?![A-Za-z0-9-])`));
  if (parts.length === 1) return <>{text}</>;
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      // the punctuation right after a chip went to the chip
      const rest = i > 0 && /^[.,;:]/.test(defined(parts[i], "i is inside parts")) ? defined(parts[i], "i is inside parts").slice(1) : defined(parts[i], "i is inside parts");
      if (rest) out.push(rest);
      continue;
    }
    const end = /^[.,;:]/.test(parts[i + 1] ?? "") ? defined(parts[i + 1], "i + 1 is inside parts")[0] : undefined;
    out.push(<IdRef key={i} id={defined(parts[i], "i is inside parts")} {...(end !== undefined && end !== "" ? { end } : {})} />);
  }
  return <>{out}</>;
}

/**
 * The rule chip, where the chip names the rule itself (a figure's sheet's "rules used", the rule a run stopped on): `IdRef` for a rule
 * id, the rule's title. A company's term (scope `institution`, or `unsettled` seen at named companies) shows the company's name instead
 * (spec 2026-10-25-rules-scope §4): on that company's page its own name, elsewhere the first with "ועוד" and the count of the others.
 * The code stays in the card it opens and in the chip's spoken name.
 */
export function RuleRef({ id, className, end, figure }: { readonly id: string; readonly className?: string; /** Punctuation that closes the sentence on the chip (`ChipEnd`). */ readonly end?: string; /** The figure of this rule the chip was reached from (a figure's sheet): the card marks its row. */ readonly figure?: string }): ReactElement {
  const open = useOpen();
  const data = useContext(DataCtx);
  const rule = headOf(data, id);
  const name = rule && !isGeneral(rule) ? chipName(rule, data?.ownDocs, pageCompaniesOf(data), chipMore) : null;
  if (!(name !== null && name !== "")) return <IdRef id={id} className={className} end={end} figure={figure} />;
  return (
    <ChipEnd
      end={end}
      chip={
        <button type="button" className={cx("rule-chip", className)} onClick={(e) => open({ kind: "rule", id, ...(figure !== undefined && figure !== "" ? { figure } : {}) }, e.currentTarget)} aria-label={`${ruleCopy.title} ${id}, ${scopeTag(defined(rule, "rule is set here"), data?.ownDocs)}`} data-opens={id}>
          <bdi className="whitespace-nowrap">{name}</bdi>
        </button>
      }
    />
  );
}

const chipMore = (n: number) => (n === 1 ? scopeWords.chipMore.one : n === 2 ? scopeWords.chipMore.two : scopeWords.chipMore.many.replace("{n}", String(n)));

/**
 * The card's scope label: "חל על כולם", "של הראל ואלטשולר שחם" (the companies whose own documents say it), "לא הוכח שחל על כולם";
 * "על סלייס וגלובלנט" for a record about companies that rests on none of their documents (a regulator's announcement about them).
 */
export function scopeTag(rule: Pick<RuleRecord, "id" | "scope" | "scope_institutions">, ownDocs: OwnDocs | undefined, short?: { readonly company: PageCompanies }): string {
  if (rule.scope === "general") return scopeWords.tag.general;
  if (rule.scope === "unsettled") return scopeWords.tag.unsettled;
  // the same companies the chip counts (`shownCompanies`): those whose own documents say it, else everyone it is about. `short` (the card's
  // tag) names them as the chip does, the page's company or the first and "ועוד N": six fund managers in one tag ran 400 px past a phone's
  // edge; the card's scope line under the text names them all.
  const names = short ? chipName(rule, ownDocs, short.company, chipMore) ?? "" : joinNames(shownCompanies(rule, ownDocs).map((c) => c.name_he));
  return (ownDocCompanies(rule, ownDocs).length > 0 ? scopeWords.tag.institution : scopeWords.tag.about).replace("{names}", names);
}

/**
 * "תלוי בחברה" and the companies, each a link to where its terms are listed: for a property each company sets for itself (spec §4: the
 * guide never states one company's term as the product's). `ids` are the records that hold the companies' terms (a wrapper's
 * `company_terms` entries: a record, or a record with the companies whose term on the property it states); the companies are those
 * whose sections list them (their own documents say it), in order, once each. `lead` replaces "תלוי בחברה" ("תלוי בבנק"). Nothing
 * renders when none of the records is on the page.
 */
export function VariesByCompany({ ids, lead = scopeWords.varies, size, end, className }: { readonly ids: readonly CompanyTermRef[]; /** A ReactNode, so a glossary term it names first on its page carries its mark. */ readonly lead?: ReactNode; readonly size?: "sm" | "xs"; /** Closes a line that is a sentence ("."). */ readonly end?: string; readonly className?: string }): ReactElement {
  const data = useContext(DataCtx);
  const seen = new Set<string>();
  const items = ids
    .flatMap((ref) => {
      const r = headOf(data, companyTermRule(ref));
      if (!r) return [];
      const listed = listedCompanies(r, data?.ownDocs);
      return companyLinksOf(typeof ref === "string" ? listed : listed.filter((c) => ref.companies.includes(c.id)), data?.companies);
    })
    .filter((c) => !seen.has(c.id) && seen.add(c.id));
  return <NameList lead={lead} items={items} size={size} end={end} className={className} />;
}

/** What words resting on rules open: one rule's card at once, or the list of their titles under `name`. */
const rulesItem = (ids: readonly string[], name?: string): Item => (ids.length === 1 ? { kind: "rule", id: defined(ids[0], "ids has a first item") } : { kind: "rules", ids, ...(name !== undefined && name !== "" ? { name } : {}) });

/**
 * The statements math proves that a fact rests on (docs/method.md section 14), as one chip: "הוכחה" for one, which opens its sheet at
 * once, and "הוכחות · N" for several, which opens the list of their titles. Never the code (D101). No ids, no chip. It stands after the
 * sentence it backs first (`IdRef` for one proof in a sentence).
 */
export function ProofsChip({ ids, className }: { readonly ids: readonly string[]; readonly className?: string }): ReactElement | null {
  const open = useOpen();
  const only = ids.length === 1 ? defined(ids[0], "ids has a first item") : null;
  if (ids.length === 0) return null;
  const item: Item = only !== null && only !== "" ? { kind: "proof", id: only } : { kind: "proofs", ids };
  return (
    <button type="button" className={cx("rule-chip", className)} onClick={(e) => open(item, e.currentTarget)} aria-label={only !== null && only !== "" ? copy.proofChip.one : `${copy.proofChip.many}, ${ids.length}`}>
      {only !== null && only !== "" ? (
        copy.proofChip.one
      ) : (
        <>
          {copy.proofChip.many}
          <span aria-hidden="true" className="mx-1 text-muted-foreground">·</span>
          <bdi dir="ltr">{ids.length}</bdi>
        </>
      )}
    </button>
  );
}

/**
 * A row that is a rule itself (a list of rules, a company's terms from its documents): the rule's title is the link, and opens its card;
 * a company's term says whose it is under the title (`scope`). No code: it stays in the card. The whole row is one button, at least 44 px.
 */
export function RuleTitleRow({ id, scope = true, className }: { readonly id: string; /** Under a company's term, the companies it is about. */ readonly scope?: boolean; readonly className?: string }): ReactElement {
  const open = useOpen();
  const data = useContext(DataCtx);
  const rule = headOf(data, id);
  // a rule the page has neither the record nor the head of: the row still opens the card, which says so
  if (!rule || !data) return <TitleRow onClick={(e) => open({ kind: "rule", id }, e.currentTarget)} opens={id} className={className}>{ruleCopy.title}</TitleRow>;
  const title = rule.title;
  return (
    <TitleRow onClick={(e) => open({ kind: "rule", id }, e.currentTarget)} opens={id} under={scope && !isGeneral(rule) ? scopeTag(rule, data.ownDocs, { company: pageCompaniesOf(data) }) : undefined} className={className}>
      {title.english ? <bdi dir="ltr">{title.text}</bdi> : gershayim(title.text)}
    </TitleRow>
  );
}

/**
 * A list whose items are rules (a text's rules under it in a sheet, a checklist row's "מאיפה זה"): one `RuleTitleRow` per rule, each
 * opening the rule's card (inside a sheet with the back arrow), divided by a line. No chip and no count (D116). No ids, nothing.
 */
export function RuleTitleList({ ids, className }: { readonly ids: readonly string[]; readonly className?: string }): ReactElement | null {
  if (ids.length === 0) return null;
  return (
    <ul className={cx("flex flex-col", className)}>
      {ids.map((id) => (
        <li key={id} className="border-t border-border first:border-t-0">
          <RuleTitleRow id={id} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A row of a list whose row is the thing itself (a rule, a proof): its title in the link colour opens it, with a drill-in arrow and an
 * optional line under the title. The whole row is one button, at least 44 px. `opens`: the rule a rule's row opens (`opensAround`).
 */
export function TitleRow({ children, under, onClick, opens, className }: { readonly children: ReactNode; readonly under?: string; readonly onClick: (e: MouseEvent<HTMLButtonElement>) => void; readonly opens?: string; readonly className?: string }): ReactElement {
  return (
    <button type="button" onClick={onClick} data-opens={opens} className={cx("group flex w-full min-h-target items-center gap-3 py-2 text-start text-sm", className)}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-link group-hover:underline leading-snug [overflow-wrap:anywhere]">{children}</span>
        {under && <span className="text-xs text-muted-foreground">{under}</span>}
      </span>
      <IconDrillIn size={16} className="shrink-0 text-muted-foreground" />
    </button>
  );
}

/** What a reader presses to act on it: a control of its own inside words that open a sheet (`TapWords`). */
const CONTROL = "a[href], button, input, select, textarea, summary, [role=button]";

/**
 * Whether a press that reached `TapWords`'s words is theirs: it landed on their own words, not on a control inside them (a glossary term or
 * a figure in the words a rule states, a "?" after a figure there), which opens its own sheet. A press goes to the innermost control under
 * it, so the words a rule states open the rule only from their words outside such a control.
 */
const ownPress = (target: EventTarget, words: Element): boolean => !(target instanceof Element) || target.closest(CONTROL) === words;

/**
 * Words in running text that open where they come from (`Term`, `Ruled`): an inline element, not a <button>, since a line may break after
 * a button, which left a sentence's full stop alone at the start of the next line; inline, the mark that closes the sentence follows the
 * words on their line with nothing between (`</Ruled>.`). `prefix`, a one-letter Hebrew prefix ("ה", "ו", "ב", "ל", "מ", "ש", "כ"; "וה" and
 * the like too), stays outside the control, in one non-breaking span with it, so a line never breaks between the letter and the words.
 * `aria-expanded` is true while the sheet it opened is open, which the look reads (teal while open).
 */
function TapWords({ item, look, prefix, data, children }: { readonly item: Item; readonly look: string; readonly prefix?: string; /** `data-term`, where a search hit for a term finds its first use (`TermFromAddress`). */ readonly data?: string; readonly children: ReactNode }): ReactElement {
  const open = useOpen();
  const tap = useId();
  const expanded = useContext(OpenAnchorCtx)?.dataset.tap === tap;
  const button = (
    <span
      role="button"
      tabIndex={0}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      className={look}
      data-tap={tap}
      data-term={data}
      data-opens={item.kind === "rule" ? item.id : item.kind === "rules" ? item.ids.join(" ") : undefined}
      onClick={(e) => {
        if (ownPress(e.target, e.currentTarget)) open(item, e.currentTarget);
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && ownPress(e.target, e.currentTarget)) {
          e.preventDefault();
          open(item, e.currentTarget);
        }
      }}
    >
      {children}
    </span>
  );
  // The prefix touches the words with no space between them, so a line can never break there; no no-wrap span is needed, and
  // without one a long phrase of `Ruled` wraps with its sentence (a glossary term stays whole by its own `.term` style).
  return (
    <>
      {prefix}
      {button}
    </>
  );
}

/**
 * A glossary term in running text: a dotted grey underline (`.term`), opens its card. The content decides which use is the first.
 * `prefix`: the word's one-letter Hebrew prefix, outside the term and held to it (`TapWords`).
 */
export function Term({ id, children, prefix, name, lead, parts, rules, className }: { /** Several ids open one sheet of them all, titled `name` (`HelpMark`'s too). */ readonly id: string | readonly string[]; readonly children?: ReactNode; readonly prefix?: string; readonly name?: string; readonly lead?: string; /** With several ids or none: the sheet's own sentences, each with its document (a status word in a row that opens why and the source). */ readonly parts?: readonly SheetPart[]; /** The word rests on rules, not on a glossary term: it opens the rule's card, or the list of them under `name` (a row's status words open the rule that says so, with its sources). */ readonly rules?: readonly string[]; /** Added to the term's own classes (a mark that is an icon widens its touch area). */ readonly className?: string }): ReactElement {
  const item: Item = rules?.length ? rulesItem(rules, name) : typeof id === "string" ? { kind: "term", id } : { kind: "terms", ids: id, name: name ?? "", lead, ...(parts ? { parts } : {}) };
  return (
    <TapWords item={item} look={className !== undefined && className !== "" ? `term ${className}` : "term"} prefix={prefix} data={typeof id === "string" ? id : undefined}>
      {children ?? (typeof id === "string" ? id : name)}
    </TapWords>
  );
}

/**
 * The words of a sentence that state what a rule says ("מוגבל בצו", "מנכה מס הכנסה"): they are the link to the rule, the way a figure is
 * its own citation. A solid grey underline (`.ruled`), the line of a sourced figure, so a solid grey line means "tap to see where this comes
 * from" for a figure or for words. A tap opens the rule's card, or with several rules the list of their titles (`name` heads it), in the
 * sheet a figure opens. The words are the shortest phrase that states the rule; a rule marks one phrase in a block, and a figure from the
 * rule needs no words marked, since it opens the rule itself. `prefix` and the closing mark as in `TapWords`. No ids: the words, plain.
 */
export function Ruled({ id, prefix, name, children }: { /** The rule or rules the words state. */ readonly id: string | readonly string[]; readonly prefix?: string; /** With several rules: what they back, under the list's title. */ readonly name?: string; readonly children: ReactNode }): ReactElement {
  const ids = typeof id === "string" ? [id] : id;
  if (ids.length === 0) return <>{prefix}{children}</>;
  return (
    <TapWords item={rulesItem(ids, name)} look="ruled" prefix={prefix}>
      {children}
    </TapWords>
  );
}

/**
 * The words of a sentence that state what math proves (docs/method.md section 14): like `Ruled`, the solid grey underline of a sourced
 * figure, and a tap opens the proof's sheet (its title, when it holds, what it leaves out). For a proof the words carry, where `ProofsChip`
 * stands after a sentence. No code: the words, plain.
 */
export function Proved({ id, prefix, children }: { /** The proof's id, `M-nn`. */ readonly id: string; readonly prefix?: string; readonly children: ReactNode }): ReactElement {
  return (
    <TapWords item={{ kind: "proof", id }} look="ruled" prefix={prefix}>
      {children}
    </TapWords>
  );
}

/** Words that state the rules behind them, those the page holds (D116): a figure opens its own rules from its sheet, so a term in words carries them. */
export const statedKnown = (words: ReactNode, ids: readonly string[], known: ReadonlySet<string>): ReactElement => <Ruled id={[...new Set(ids)].filter((id) => known.has(id))}>{words}</Ruled>;

/** A question's entry in the page's `openQuestions`, by either spelling of its code (`TX2 OQ6`, `TX2-OQ6`). */
export function questionOf(data: ProvenanceData | null, id: string) {
  return data?.openQuestions?.[id.replace("-OQ", " OQ")] ?? data?.openQuestions?.[id];
}

export { Disclosure };
