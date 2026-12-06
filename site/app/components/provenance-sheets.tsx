// What the provenance sheet shows (design-system 3.2, design-spec 1.3 and 3): a figure's source, a calculated figure's catches, a rule's
// card, a term's card, an open question, a statement math proves, and the cards the rules page lays out. A script apart from the figures and chips
// (provenance.tsx `loadSheets`), fetched while the page hydrates (entry.client.tsx), so a page shows itself without waiting for it.
import { fetchJson, writeClipboard } from "../lib/edge";
import { useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type ReactElement } from "react";
import { documentsPath, parametersPath, rulesPath } from "../lib/site-paths";
import { isShownParameter } from "../lib/parameter-pages";
import { Link, useLocation } from "react-router";
import { assertNever, isOwnDocument, settled, type RuleRecord, defined } from "@finance-tool/schema";
import { foreignInvestmentFundIndex, type FlagForm, type FundStatement } from "@finance-tool/engine";
import { system, buttons, computedInputs, flags as flagCopy, notCovered as notCoveredCopy, numbers, provenance as copy, rule as ruleCopy, ruleCardMore, rulesDetail, scopeWords, sourceBlock as sourceCopy, strength as strengthCopy, updateRules } from "../copy";
import { ruleTitle } from "../lib/rule-title";
import { spanWords } from "../lib/rule-row";
import { figureRows, fillSlot, flagLine, missingSlot, withRunAmount, wordUnits, type FigureRow, type SlotSource } from "../lib/figure-slots";
import { fmt } from "../lib/format";
import { headText } from "../lib/working";
import { hasHebrew, mostlyHebrew } from "../lib/source-label";
import { citationFor, documentKey, moreSourcesLabel, pageOfUrl, pickSources, publicUrl, sourceChange, sourceHref, sourceView, type CitedPlace, type RuleSource, type SourcedRule, type SourcePlace, type SourceView } from "../lib/sources";
import { useInputs } from "../lib/inputs";
import { isOpenValue, isParameter, isWeak, ownBy, recheckStale, sheetReading, strengthOf, type SiteValue, type Staleness } from "../lib/value";
import { parseAnswer } from "../lib/answer-slots";
import type { RuleCardFile } from "../lib/rule-card-file";
import { IconAlert, IconCheck, IconClock, IconCopy, IconExternal, IconReset } from "./icons";
import { Button, Callout, cx, Disclosure, LinkButton, Tag } from "./ui";
import { Card, DocLink, GroupHead, KindChip, NameList, PrintedText, StatRow, TextLink, When, gershayim, keepTitleWhole } from "./kit";
import { companyLinksOf, generalOnly, isGeneral, isNotRule, isOwnSourceOf, joinNames, listedCompanies, noCompanyAnchor, ownDocCompanies, sameCompanies, scopeCompanies, tagCompanies, pageScope, pageView, sourceCompany, sourcesForPage, type OwnDocs } from "../lib/scope";
import type { FigureKey, SheetPart } from "./provenance";
import { CloseCtx, DataCtx, IdRef, pageCompaniesOf, IdText, InsideSheetCtx, Num, ReadingTag, RuleRef, RuleTitleList, RuleTitleRow, StateTag, StrengthLabel, TitleRow, TodayCtx, headOf, idKind, kindParts, openQuestionOf, questionOf, ruleOf, scopeTag, startsAfter, textDir, useOpen, type Item, type KindPart, type ProvenanceData, type Catch } from "./provenance";
import { KIND_ORDER, type WeakStrength } from "../lib/reader-kind";
import { proofOf } from "../content/proofs";
import { companyEntryHref } from "../lib/company-page";

/** What words that state several rules (`Ruled`) open: each rule by its title (`RuleTitleRow`), a company's term named; a row opens the card, with the sheet's back arrow to the list. */
function RulesListSheet({ ids, name, headId }: { readonly ids: readonly string[]; readonly name?: string; readonly headId: string }): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">
          {ruleCopy.set} · <bdi dir="ltr">{ids.length}</bdi>
        </h2>
        {name && <p className="text-sm text-muted-foreground">{name}</p>}
      </div>
      <ul className="flex flex-col">
        {ids.map((id) => (
          <li key={id} className="border-t border-border">
            {idKind(id) === "rule" ? <RuleTitleRow id={id} /> : <span className="flex min-h-target items-center"><IdRef id={id} /></span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- source block

const asSourced = (r: RuleRecord): SourcedRule => r;

/** Text that may hold Latin letters or digits: isolated so it keeps its order inside Hebrew. Words with Hebrew in them are laid out right
 *  to left whatever letter they start with: a plain <bdi> took "LAYA: דף הבית" left to right from its first letter. */
function Iso({ children, ltr }: { readonly children: ReactNode; readonly ltr?: boolean }): ReactElement {
  return <bdi dir={ltr === true ? "ltr" : typeof children === "string" && hasHebrew(children) ? "rtl" : undefined}>{children}</bdi>;
}

/**
 * Whether a source is the company's own document on its own term (D31): `true` for a figure's one source (`SiteValue.own`), or a test
 * of each source on a rule card (a source on the named company's own sites; BRK-43 cites IB Ireland's page, which
 * is not Interactive Brokers' own, so it keeps "לפי החברה").
 */
type OwnSource = boolean | ((source: RuleSource) => boolean);

/** A document's names on its head link, each once (`SourceView`): the publisher, a dot, the document's title; either may be left out. */
function DocumentNames({ view }: { readonly view: Pick<SourceView, "publisher" | "title" | "hebrew"> }): ReactElement {
  const pub = view.publisher && <Iso ltr={!hasHebrew(view.publisher)}>{gershayim(view.publisher)}</Iso>;
  const title = view.title && <Iso ltr={view.title.host || !view.hebrew}>{keepTitleWhole(view.title.text)}</Iso>;
  return (
    <>
      {pub}
      {pub && title && " · "}
      {title}
    </>
  );
}

/** The words of a place's own link: its own title and its locator; else its page, or the passage its quote opens at; nothing for a place that is the document itself. */
function placeWords(place: SourcePlace, view: SourceView): string | null {
  const named = [place.title, place.locator].filter((x): x is string => Boolean(x)).join(", ");
  if (named) return named;
  if (view.places.length === 1 || place.href === view.href) return null;
  return place.source.page !== undefined && place.source.page !== 0 && !Number.isNaN(place.source.page) ? sourceCopy.page.replace("{n}", String(place.source.page)) : sourceCopy.passage;
}

/**
 * One document of a source list (`sourceView`, the one shape every source drawing reads): its names as the head link, then each place
 * cited in it on a line of its own: its own link (`placeWords`), its quoted words, and the words that qualify it: a weak strength, what the
 * source is where it is not the binding text in force, and that it may have changed. The day it was read stands once under the document,
 * or on each place when they were read on different days. `strengthSaid`: the sheet states the strength itself (a figure's strength
 * callout over its one source), so the lines leave its word out. `boxed`: a document of the rules page's detail, framed, with its citation
 * copied by a button.
 */
function DocumentSource({ view, rules, today, english, own, strengthSaid, boxed, citation }: { readonly view: SourceView; /** The loaded rules the source serves, whose re-check dates say whether it may have changed. */ readonly rules: readonly Pick<SourcedRule, "recheck_date">[]; readonly today: string; readonly english?: boolean; readonly own?: OwnSource; readonly strengthSaid?: boolean; readonly boxed?: boolean; /** The lines the copy button writes, one per place (`boxed`). */ readonly citation?: string }): ReactElement {
  const oneDay = view.checked.length === 1;
  const single = view.places.length === 1;
  const dateLine = (date: string) => (
    <>
      {sourceCopy.checked} <Iso ltr>{fmt.date(date)}</Iso>
    </>
  );
  const places = view.places.map((place, i) => {
    const s = place.source;
    // D31: a company's own document on its own term carries no "לפי החברה"; `own` lifts only that word, never "מקור משני"
    const isOwn = typeof own === "function" ? own(s) : Boolean(own);
    const weak = !(strengthSaid === true) && s.strength !== "primary" && !(isOwn && s.strength === "institution") ? sourceCopy.weak[s.strength] : null;
    const standing = s.standing;
    const changed = sourceChange(rules, s, today) === "may-have-changed";
    const words = [weak, standing ? sourceCopy.standing[standing] : null, changed ? sourceCopy.mayHaveChanged : null].filter((x): x is string => Boolean(x));
    const link = placeWords(place, view);
    if (!(link !== null && link !== "") && !(place.quote !== null && place.quote !== "") && words.length === 0 && oneDay) return null;
    return (
      <li key={`${i}:${place.href}`} className={cx("flex flex-col gap-0.5", !single && "border-s-2 border-border ps-2.5")}>
        {link && (
          <a href={place.href} target="_blank" rel="noopener noreferrer" className="text-link text-sm hover:underline w-fit [overflow-wrap:anywhere]">
            <Iso>{keepTitleWhole(link)}</Iso>
          </a>
        )}
        {place.quote && <p className={cx("text-sm text-muted-foreground", !boxed && "line-clamp-3")}>״{place.quote}״</p>}
        {(!oneDay || words.length > 0) && (
          <p className={cx("text-xs", changed ? "text-caution-foreground" : "text-muted-foreground")}>
            {!oneDay && dateLine(place.checked)}
            {words.map((w, k) => (
              <span key={w}>
                {k > 0 || !oneDay ? " · " : ""}
                {w}
              </span>
            ))}
          </p>
        )}
      </li>
    );
  });
  const shown = places.filter(Boolean);
  const first = view.places[0];
  return (
    <div className={cx("flex flex-col gap-1.5", boxed && "rounded-md border border-border p-3")}>
      <a href={single ? first.href : view.href} target="_blank" rel="noopener noreferrer" className={cx("text-link inline-flex max-w-full items-start gap-1 hover:underline", boxed && "font-medium")}>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <DocumentNames view={view} />
        </span>
        {view.pdf && <span className="shrink-0 mt-1 text-xs leading-none rounded-sm border border-border px-1 py-0.5 text-muted-foreground font-normal">{sourceCopy.pdfTag}</span>}
        <IconExternal size={16} className="shrink-0 mt-1" />
      </a>
      {shown.length > 0 && <ul className="flex flex-col gap-1.5">{shown}</ul>}
      {(oneDay || citation) && (
        <div className="flex items-center gap-3">
          {oneDay && <p className="text-xs text-muted-foreground">{dateLine(view.checked[0] ?? first.checked)}</p>}
          {citation && <CopyCitation text={citation} />}
        </div>
      )}
      {english === true && !view.hebrew && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{copy.sourced.englishTitle}</summary>
          <bdi dir="ltr" className="[overflow-wrap:anywhere]">
            {first.source.title}
          </bdi>
        </details>
      )}
    </div>
  );
}

/**
 * The source block (synthesis 3.3): its documents (`sourceView`), the first in full; further ones behind "עוד מקור אחד" in the sheet and all
 * shown when `inline` (the rules pages). `english` keeps the English title in a collapsed line when the shown name is not Hebrew.
 */
export function SourceBlock({ source, rules = [], today, inline, english, own, strengthSaid }: { readonly source: RuleSource | readonly RuleSource[]; /** The loaded rules the sources serve (`DocumentSource`). */ readonly rules?: readonly Pick<SourcedRule, "recheck_date">[]; readonly today: string; readonly inline?: boolean; readonly english?: boolean; readonly own?: OwnSource; readonly strengthSaid?: boolean }): ReactElement | null {
  const publishersHe = useContext(DataCtx)?.publishersHe;
  const list = Array.isArray(source) ? (source as readonly RuleSource[]) : [source as RuleSource];
  const [first, ...rest] = sourceView(list, publishersHe);
  if (!first) return null;
  const draw = (v: SourceView): ReactElement => <DocumentSource key={v.key} view={v} rules={rules} today={today} english={english} own={own} strengthSaid={strengthSaid} />;
  return (
    <div className="flex flex-col gap-3">
      {draw(first)}
      {rest.length > 0 &&
        (inline === true ? (
          rest.map(draw)
        ) : (
          <Disclosure label={<span className="text-sm">{moreSourcesLabel(rest.length)}</span>}>
            <div className="flex flex-col gap-3 pt-1">{rest.map(draw)}</div>
          </Disclosure>
        ))}
    </div>
  );
}

// ---------------------------------------------------------------- sheet content

/** The body of the sheet for what was opened (provenance.tsx renders it inside its `Sheet`). */
// ---------------------------------------------------------------- the cards fetched when opened

/** Where the fetch of one rule's card file stands: on its way, in, or failed (tried again on the retry). */
export type CardFetch = { readonly kind: "loading" } | { readonly kind: "loaded"; readonly file: RuleCardFile } | { readonly kind: "failed" };

/** The card files fetched in this visit, by rule id, kept for the session: a card opened again, on this page or another, draws at once. */
let cardFetches: ReadonlyMap<string, CardFetch> = new Map();
const cardListeners = new Set<() => void>();
function setCardFetch(id: string, f: CardFetch): void {
  cardFetches = new Map(cardFetches).set(id, f);
  for (const l of cardListeners) l();
}
function watchCardFetches(l: () => void): () => void {
  cardListeners.add(l);
  return () => {
    cardListeners.delete(l);
  };
}

/**
 * A rule's card file, read: a dropped connection, a server's error or no file is a failure; a file that does not match its schema
 * throws. A file is fetched only for a rule the page has the head of, which the build gives a file, so no file means the page is older
 * than the site's files, and the card says it did not load rather than that the rule has no text. The schema comes with the first file
 * fetched, so a page's own script carries none of it. Exported for its test.
 */
export async function loadCardFile(id: string): Promise<CardFetch> {
  const schema = await settled(() => import("../lib/rule-card-file"));
  if (!schema.ok) return { kind: "failed" };
  const file = await fetchJson(`${import.meta.env.BASE_URL}${schema.value.ruleCardPath(id).slice(1)}`, schema.value.ruleCardFile);
  if (file.ok) return { kind: "loaded", file: file.value };
  switch (file.error.kind) {
    // the connection dropped, the body was cut short, or the server had no file: the card says the fetch failed, with its retry
    case "network":
    case "status":
      return { kind: "failed" };
    case "shape":
      throw new Error(`the card file of ${id} does not match its schema: ${file.error.issues.join("; ")}`);
  }
}

/**
 * Fetches a rule's card file (routes/rule-card.ts), unless it is in or on its way; a failed one is fetched again. Settles when the fetch
 * does. Exported for its test.
 */
export function fetchCard(id: string): Promise<void> {
  const now = cardFetches.get(id);
  if (now && now.kind !== "failed") return Promise.resolve();
  setCardFetch(id, { kind: "loading" });
  return loadCardFile(id).then(
    (f) => setCardFetch(id, f),
    (e: unknown) => {
      // the site's own file is broken: the card says it failed, and the page's notice that something broke says it too
      setCardFetch(id, { kind: "failed" });
      throw e;
    },
  );
}

/** Where the fetch of a rule's card file stands, fetching it as the card opens; nothing for a card the page holds the record of (`id` null). */
function useCardFile(id: string | null): CardFetch | undefined {
  // the server never fetches, so the store it reads is empty, as the browser's is before a card opens
  const get = () => (id !== null && id !== "" ? cardFetches.get(id) : undefined);
  const fetched = useSyncExternalStore(watchCardFetches, get, get);
  useEffect(() => {
    if (id !== null && id !== "") void fetchCard(id);
  }, [id]);
  return fetched;
}

/**
 * Of the rules whose records a part of a sheet reads (`ids`, each held only as a head), one whose file is not in, with where its fetch
 * stands: a failed one before one on its way, so a failure shows while another file still comes. Fetches every one as the part opens;
 * null once all are in, as the sheet's data then holds their records (`withFetched`).
 */
function useCardFiles(ids: readonly string[]): { readonly id: string; readonly fetched: CardFetch | undefined } | null {
  // the server never fetches, so the store it reads is empty, as the browser's is before a card opens
  const fetches = useSyncExternalStore(watchCardFetches, () => cardFetches, () => cardFetches);
  const key = ids.join(" ");
  useEffect(() => {
    for (const id of key.split(" ")) if (id) void fetchCard(id);
  }, [key]);
  const id = ids.find((x) => fetches.get(x)?.kind === "failed") ?? ids[0];
  return id !== undefined && id !== "" ? { id, fetched: fetches.get(id) } : null;
}

/**
 * The page's data with every card file fetched in this visit over it: a fetched card, the chips in it and its figures' sheets read its
 * records and heads as they read the page's own. Where each record is used joins only a page whose cards say it (`ruleUses`). Exported for
 * its test.
 */
export function withFetched(data: ProvenanceData, fetches: ReadonlyMap<string, CardFetch>): ProvenanceData {
  const files = [...fetches.values()].flatMap((f) => (f.kind === "loaded" ? [f.file] : []));
  if (files.length === 0) return data;
  const pointed = { ...data.pointed };
  const heads = { ...data.heads };
  const uses = { ...data.ruleUses };
  for (const f of files) {
    Object.assign(heads, f.heads);
    Object.assign(pointed, f.pointed, { [f.record.id]: f.record });
    Object.assign(uses, f.uses);
  }
  return { ...data, pointed, heads, ...(data.ruleUses ? { ruleUses: uses } : {}) };
}

export function SheetContent({ item, data: page, headId, descId }: { readonly item: Item; readonly data: ProvenanceData; readonly headId: string; readonly descId: string }): ReactElement {
  // the server never fetches, so the store it reads is empty, as the browser's is before a card opens
  const data = withFetched(page, useSyncExternalStore(watchCardFetches, () => cardFetches, () => cardFetches));
  return (
    <DataCtx.Provider value={data}>
    <InsideSheetCtx.Provider value={true}>
      {item.kind === "value" && <ValueSheet value={item.value} exact={Boolean(item.exact)} display={item.display} shown={item.shown} figure={item.figure} data={data} headId={headId} descId={descId} />}
      {item.kind === "rule" && <RuleCard id={item.id} data={data} headId={headId} figure={item.figure} />}
      {item.kind === "rules" && <RulesListSheet ids={item.ids} name={item.name} headId={headId} />}
      {item.kind === "term" && <TermCard id={item.id} data={data} headId={headId} />}
      {item.kind === "terms" && <TermsSheet ids={item.ids} name={item.name} lead={item.lead} rules={item.rules} parts={item.parts} data={data} headId={headId} />}
      {item.kind === "catch" && <CatchSheet value={item.value} catches={item.catches} exact={Boolean(item.exact)} display={item.display} name={item.name} data={data} headId={headId} descId={descId} />}
      {item.kind === "list-catch" && <ListCatchSheet name={item.name} scope={item.scope} catches={item.catches} of={item.of} data={data} headId={headId} descId={descId} />}
      {item.kind === "obliged" && <ObligedSheet value={item.value} catches={item.catches} exact={Boolean(item.exact)} display={item.display} data={data} headId={headId} descId={descId} />}
      {item.kind === "question" && <QuestionSheet id={item.id} data={data} headId={headId} />}
      {item.kind === "proof" && <ProofSheet id={item.id} headId={headId} />}
      {item.kind === "proofs" && <ProofsListSheet ids={item.ids} headId={headId} />}
    </InsideSheetCtx.Provider>
    </DataCtx.Provider>
  );
}

const METHOD_URL = "https://github.com/orishamir/finance-tool/blob/main/docs/method.md";
/** Section 14 of method.md, "What the math proves about bonds", by the anchor GitHub gives its heading. */
const PROOFS_URL = `${METHOD_URL}#14-what-the-math-proves-about-bonds`;

/**
 * A proof's sheet: its Hebrew title with the code small beside it (as a formula's), what it shows, the assumptions under which it holds,
 * what it leaves out where it says, and a link to the proof itself in docs/method.md, in English. The words are content/proofs.ts.
 */
function ProofSheet({ id, headId }: { readonly id: string; readonly headId: string }): ReactElement {
  const proof = proofOf(id);
  return (
    <div className="flex flex-col gap-4">
      <h2 id={headId} data-code-ok className="text-lg font-semibold leading-snug">
        {proof?.title ?? copy.proofChip.one} <bdi dir="ltr" className="slashed-zero text-muted-foreground text-base">{id}</bdi>
      </h2>
      {proof && (
        <>
          <p className="text-sm">{proof.holds}</p>
          <section className="flex flex-col gap-2">
            <h3 className="text-base font-semibold">{copy.proofSheet.when}</h3>
            <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
              {proof.when.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </section>
          {proof.notCovered && (
            <section className="flex flex-col gap-2">
              <h3 className="text-base font-semibold">{copy.proofSheet.notCovered}</h3>
              <p className="text-sm">{proof.notCovered}</p>
            </section>
          )}
        </>
      )}
      <DocLink href={PROOFS_URL} className="text-sm">{copy.proofSheet.full}</DocLink>
    </div>
  );
}

/** What a `ProofsChip` of several opens: each proof by its title, a row opening its sheet, with the sheet's back arrow to the list (as `RulesListSheet`). */
function ProofsListSheet({ ids, headId }: { readonly ids: readonly string[]; readonly headId: string }): ReactElement {
  const open = useOpen();
  return (
    <div className="flex flex-col gap-3">
      <h2 id={headId} className="text-lg font-semibold">
        {copy.proofChip.many} · <bdi dir="ltr">{ids.length}</bdi>
      </h2>
      <ul className="flex flex-col">
        {ids.map((id) => (
          <li key={id} className="border-t border-border">
            <TitleRow onClick={(e) => open({ kind: "proof", id }, e.currentTarget)}>{proofOf(id)?.title ?? copy.proofChip.one}</TitleRow>
          </li>
        ))}
      </ul>
    </div>
  );
}


const notCoveredPath = "/not-covered";

/**
 * The line of what the site does meanwhile, which opens with its own "בינתיים". Where it points to the "not covered" page by its title, the
 * title is a link to that page, and on that page the line is left out, since it only says the topic is there.
 */
function meanwhileLine(text: string | undefined, onNotCovered: boolean): ReactNode {
  if (!(text !== undefined && text !== "")) return null;
  const named = `״${notCoveredCopy.title}״`;
  const at = text.indexOf(named);
  if (at < 0) return text;
  if (onNotCovered) return null;
  return (
    <>
      {text.slice(0, at)}
      <TextLink to={notCoveredPath}>{named}</TextLink>
      {text.slice(at + named.length)}
    </>
  );
}

/**
 * An open question's sheet: its title, status, what it blocks and what the site does meanwhile, from data/open-questions.json, then what
 * an open question is. An answered question is deleted from the rule base once its answer is in a rule, so no sheet is closed.
 */
function QuestionSheet({ id, data, headId }: { readonly id: string; readonly data: ProvenanceData; readonly headId: string }): ReactElement {
  const q = questionOf(data, id);
  const status = q?.status_he ?? (q?.status ? copy.questionSheet.statuses[q.status] : undefined);
  const blocks = q?.blocks_he;
  const meanwhile = meanwhileLine(q?.meanwhile_he, pageOfHref(useLocation().pathname) === notCoveredPath);
  return (
    <div className="flex flex-col gap-3">
      <h2 id={headId} className="text-lg font-semibold">
        {q?.title_he ?? copy.idRef.question}
      </h2>
      {(status || blocks) && (
        <dl className="sheet-dl">
          {status && <Row label={copy.questionSheet.status}>{status}</Row>}
          {blocks && <Row label={copy.questionSheet.blocks}>{blocks}</Row>}
        </dl>
      )}
      {meanwhile && <p className="text-sm">{meanwhile}</p>}
      <p className="text-sm">{copy.questionSheet.what}</p>
    </div>
  );
}

function Row({ label, children }: { readonly label: ReactNode; readonly children: ReactNode }): ReactElement {
  return (
    <>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

/**
 * A source named by its link and title alone (a glossary term's, a figure's file of the site): its document's names as every source drawing
 * names them (`sourceView`), with the English title in a collapsed line when the shown name is not Hebrew; a file of the site is named so.
 */
function SourceLink({ url, title }: { readonly url: string; readonly title: string }): ReactElement | null {
  const publishersHe = useContext(DataCtx)?.publishersHe;
  if (!/^https?:/.test(publicUrl(url))) return <span className="[overflow-wrap:anywhere]">{copy.sourced.localFile}</span>;
  const [view] = sourceView([{ url, title, publisher: "", strength: "primary", checked: "" }], publishersHe);
  if (!view) return null;
  const link = (
    <a href={view.href} target="_blank" rel="noopener noreferrer" className="text-link inline-flex max-w-full items-start gap-1 hover:underline">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <DocumentNames view={view} />
      </span>
      <IconExternal size={16} className="shrink-0 mt-1" />
    </a>
  );
  if (view.hebrew) return link;
  return (
    <span className="flex flex-col gap-1">
      {link}
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">{copy.sourced.englishTitle}</summary>
        <bdi dir="ltr" className="[overflow-wrap:anywhere]">
          {title}
        </bdi>
      </details>
    </span>
  );
}

/**
 * The Hebrew name of a computed input: the copy's name for an English key, else the key as written (already Hebrew). A deal's key numbered
 * after its fee's kind (`deal:custody 5.min`, the fifth custody fee of a deal) takes the unnumbered key's name with the number after the
 * fee's name, so any count of one kind is named.
 */
export function inputName(key: string): string {
  const named = computedInputs.names[key];
  if (named !== undefined) return named;
  const m = /^(deal:[a-z_]+) (\d+)(\.[a-z]+)?$/.exec(key);
  const first = m ? computedInputs.names[defined(m[1], "1 is inside m")] : undefined;
  const whole = m ? computedInputs.names[defined(m[1], "1 is inside m") + (m[3] ?? "")] : undefined;
  return first !== undefined && whole?.startsWith(first) ? `${first} ${defined(m, "m is set here")[2]}${whole.slice(first.length)}` : key;
}

/** An input that is a word the engine wrote in English ("mean"): its Hebrew word; a numeric or already-Hebrew input is shown as it is. */
function inputDisplay(key: string, input: SiteValue): string | undefined {
  if (typeof input.value !== "string") return undefined;
  const word = computedInputs.valueWords[input.value];
  if (word !== undefined && word !== "") return word;
  if (key in computedInputs.names && !hasHebrew(input.value) && !/^\d{4}-\d{2}(-\d{2})?$/.test(input.value)) return input.value.replace(/_/g, " ");
  return undefined;
}

/** A fee or rate takes effect after the run date, or is a calendar-year average: the row the sheet shows instead of "in force until". */
function calendarYearOf(v: SiteValue): string | null {
  const f = v.effective_from;
  const t = v.effective_to;
  if (!(f !== null && f !== "") || !(t !== null && t !== "")) return null;
  return f.slice(0, 4) === t.slice(0, 4) && f.slice(5) === "01-01" && t.slice(5) === "12-31" ? f.slice(0, 4) : null;
}

/** Units whose number has no sign of its own: the rule card prints the word after it. */
const suffixUnits = wordUnits;

function unitWordOf(unit: string): string | null {
  return (copy.unit as Readonly<Record<string, string>>)[unit] ?? null;
}

/**
 * The sourced figure's one source block: the figure's own source, place and date. Of its rules it borrows the document's names (the Hebrew
 * publisher and title, the document's kind), and a place only from its own rule, when that rule cites the document at one place and the
 * figure names none or the same page; the figure's own names come first. Whether it may have changed reads the soonest re-check date of the rules behind it. `strengthSaid`: the sheet's
 * strength callout already names the source's strength.
 */
function FigureSource({ value, data, strengthSaid }: { readonly value: SiteValue; readonly data: ProvenanceData; readonly strengthSaid: boolean }): ReactElement | null {
  if (value.state !== "sourced") return null;
  return <SourcedFigureSource value={value} data={data} strengthSaid={strengthSaid} />;
}

/**
 * `FigureSource` of a sourced figure. The rules behind it that the page holds only the head of come from their files, fetched as the sheet
 * opens: the figure's own source shows at once, the place and Hebrew names it borrows from them join when they arrive, and where one
 * fails the retry line stands under the own source.
 */
function SourcedFigureSource({ value, data, strengthSaid }: { readonly value: SiteValue; readonly data: ProvenanceData; readonly strengthSaid: boolean }) {
  const waiting = useCardFiles((value.rule_ids ?? []).filter((id) => !ruleOf(data, id) && data.heads?.[id]));
  const failed = waiting?.fetched?.kind === "failed" ? waiting.id : null;
  const block = sourceBlockOf(value, data, strengthSaid);
  if (!(failed !== null && failed !== "")) return block;
  return (
    <div className="flex flex-col gap-2">
      {block}
      <CardRetry id={failed} />
    </div>
  );
}

/** The source block of a sourced figure, from its own source and of its rules those the sheet's data holds (`FigureSource`). */
function sourceBlockOf(value: SiteValue, data: ProvenanceData, strengthSaid: boolean): ReactNode {
  const strengthOk = (st: string): st is RuleSource["strength"] => st === "primary" || st === "research" || st === "institution" || st === "secondary";
  // the figure's own place in the document (its PDF page, the words its web page opens at, the words it quotes) and its own Hebrew names
  // (a page abroad: its publisher, its kind, the paragraph of a law); a data file's source object may carry them beside the schema's four
  // fields (a price list's quoted line)
  const at = value.source as CitedPlace & { readonly quote?: string } & Partial<Pick<RuleSource, "publisher_he" | "title_he" | "kind" | "locator_he">>;
  const quote = value.quote ?? at.quote;
  const loaded = (value.rule_ids ?? []).flatMap((id) => {
    const r = ruleOf(data, id);
    return r ? [asSourced(r)] : [];
  });
  // the figure's own page: the one it names, or the one its address opens at (`#page=12`)
  const ownPage = at.page ?? pageOfUrl(value.source.url);
  const inDocument = (r: SourcedRule) => [...new Map(pickSources(r).filter((x) => documentKey(x.url) === documentKey(value.source.url)).map((x) => [`${x.page ?? ""}|${x.quote ?? ""}|${x.locator_he ?? ""}`, x])).values()];
  // a place is borrowed only from the figure's own rule, never from several rules together: when that rule cites the figure's document at
  // one place and the figure names no place of its own, or the page it names is that place's (TXH-02's cap: the booklet's page and row);
  // any other figure takes only the document's names
  const ownRule = (value.rule_ids ?? []).length === 1 ? loaded[0] : undefined;
  const ownPlaces = ownRule ? inDocument(ownRule) : [];
  const place = ownPlaces.length === 1 ? ownPlaces[0] : undefined;
  const whole = place && !at.fragment && (!(quote !== undefined && quote !== "") || quote === place.quote) && (ownPage === undefined || ownPage === place.page) ? place : undefined;
  const places = loaded.flatMap(inDocument);
  const oneTitle = new Set(places.map((x) => x.title_he ?? x.title)).size === 1;
  const known = whole ?? places.find((x) => (x.page ?? null) === (ownPage ?? null) && (x.quote ?? null) === (quote ?? null)) ?? (oneTitle ? places[0] : undefined);
  const publisherHe = at.publisher_he ?? known?.publisher_he;
  const titleHe = at.title_he ?? known?.title_he;
  const kind = at.kind ?? known?.kind;
  const locatorHe = at.locator_he ?? whole?.locator_he;
  const shownQuote = quote ?? whole?.quote;
  const page = ownPage ?? whole?.page;
  const source: RuleSource = {
    title: value.source.title,
    publisher: value.source.publisher,
    ...(publisherHe !== undefined && publisherHe !== "" ? { publisher_he: publisherHe } : {}),
    ...(titleHe !== undefined && titleHe !== "" ? { title_he: titleHe } : {}),
    ...(kind !== undefined && kind !== "" ? { kind } : {}),
    ...(locatorHe !== undefined && locatorHe !== "" ? { locator_he: locatorHe } : {}),
    ...(shownQuote !== undefined && shownQuote !== "" ? { quote: shownQuote } : {}),
    url: value.source.url,
    ...(page !== undefined && page !== 0 && !Number.isNaN(page) ? { page } : {}),
    ...(at.fragment ? { fragment: at.fragment } : {}),
    strength: strengthOk(value.source.strength) ? value.source.strength : (known?.strength ?? "secondary"),
    checked: value.checked,
  };
  // a figure's source can be a file of the site, not a web address: the old plain label stays for it
  if (!/^https?:/.test(publicUrl(source.url))) return <SourceLink url={source.url} title={source.title} />;
  return <SourceBlock source={source} rules={loaded} today={data.today} english own={Boolean(value.own)} strengthSaid={strengthSaid} />;
}

/**
 * Why a site parameter has this value. The clicked number's own line comes first; the parameter file's general line, which
 * covers every number of the file, waits behind "more" (one line for all of P-05's numbers does not say
 * what "2%" is). A number with no line of its own shows the general line directly.
 */
export function ParameterWhy({ value }: { readonly value: SiteValue }): ReactElement {
  const general = value.parameter?.rationaleHe ?? (mostlyHebrew(value.parameter?.rationale) ? value.parameter?.rationale : null) ?? null;
  const own = value.rationale_he ?? null;
  const first = own ?? general ?? copy.parameter.noRationale;
  const more = own !== null && own !== "" && general !== null && general !== "" && general !== own ? general : null;
  return (
    <>
      <span className="text-sm">{first}</span>
      {more && (
        <Disclosure label={<span className="text-sm">{copy.parameter.more}</span>} className="mt-0.5">
          <p className="text-sm text-muted-foreground pt-1">{more}</p>
        </Disclosure>
      )}
    </>
  );
}

/** A slot's figure by its key in the record's `figures`: "rate@2027" and "rate.from" are both the figure "rate". */
const figureKeyOf = (slot: string): string => slot.replace(/\.from$/, "").split("@")[0] ?? slot;

/** A sentence with {ID:figure} slots (the questions' answers, the "הידעת?" facts, the flags' words, a rule's text): each slot is that rule's figure, with its unit in words where the number carries none; "{ID:figure.from}" is the month it takes effect. */
export function SlottedText({ text, source }: { readonly text: string; readonly source: SlotSource }): ReactElement {
  return (
    <>
      {parseAnswer(text).map((p, k) => {
        if (p.kind === "text") return <span key={k}>{p.text}</span>;
        const fill = fillSlot(p, source);
        switch (fill.kind) {
          case "from-now":
            return <span key={k}>{copy.fromNoDate}</span>;
          case "missing":
            return <span key={k}>{missingSlot}</span>;
          case "figure":
            return (
              <span key={k} className="whitespace-nowrap">
                <Num value={{ ...fill.value, notes: "" }} figure={{ rule: p.id, key: figureKeyOf(p.figure) }} />
                {fill.unitWord && <> {fill.unitWord}</>}
              </span>
            );
          default:
            return assertNever(fill);
        }
      })}
    </>
  );
}


/** A figure's note as its sheet shows it: the Hebrew one (`notes_he`), else its working note where that is written in Hebrew. */
const hebrewNote = (value: SiteValue): string | null => value.notes_he ?? (mostlyHebrew(value.notes) ? (value.notes ?? null) : null);

/**
 * Why a figure has no number, said once in its sheet, or null where nothing is said: its note in Hebrew; else, for a sourced figure, the
 * reason its record gives (`empty_because`), or that the source does not hold it. An open value's reason is its blocked callout, and an
 * empty value a rule explains ("אין", PF-06) has that rule's chip: "not found in the source" would be untrue of either.
 */
function missingReason(value: SiteValue, display: string | undefined, blocked: boolean): string | null {
  if (value.value !== null) return null;
  const note = hebrewNote(value);
  if (note !== null && note !== "") return note;
  if (blocked || value.state !== "sourced") return null;
  if (value.empty_because) return copy.sourced.emptyBecause[value.empty_because];
  return display && value.rule_ids?.length ? null : copy.sourced.noValue;
}

/** The open questions an English working note names (`TX2 OQ6`): the only part of it a sheet shows, each as its chip. */
const questionsIn = (notes: string | undefined): readonly string[] => [...new Set([...(notes ?? "").matchAll(/\b([A-Z][A-Z0-9]*)[ -]OQ(\d+)\b/g)].map((m) => `${String(m[1])} OQ${String(m[2])}`))];

/**
 * A figure's head in its sheet: the figure as its line shows it, with its unit's word, then what else stands beside it (a state tag), and
 * its `about` line under it. `ink`: the figure in its state's ink (a sourced or entered figure's sheet), or plain (a catch's sheet).
 */
function FigureHead({ value, text, ink, headId, descId, about = true, children }: { readonly value: SiteValue; readonly text: string; readonly ink: boolean; readonly headId: string; readonly descId: string; /** The line under the figure that says what it is (`SiteValue.about`); a catch's sheet says only the catch. */ readonly about?: boolean; readonly children?: ReactNode }): ReactElement {
  // a long word (a fund's full name) wraps in a smaller size; kept on one line it ran past a phone's edge
  const longHead = text.length > 24;
  // the row's own words where they differ from the unit's (a one-year gap: "ב־2025"), so the head says what the row says (copy 10.4)
  // a number shown in words ("שנתיים") says its unit in them
  const unitWord = typeof value.value === "number" && !hasHebrew(text) ? (value.unitText ?? unitWordOf(value.unit)) : null;
  return (
    <header className="flex flex-col gap-1">
      <div className="flex items-center gap-2 flex-wrap">
        <span id={headId} className={cx("font-semibold tabular-nums", longHead ? "text-xl" : "text-2xl", ink && `num num-static num-${value.state}`, value.value === null && "text-muted-foreground")}>
          <bdi dir={textDir(text)} className={longHead ? undefined : "whitespace-nowrap"}>{text}</bdi>
        </span>
        {unitWord && <span className="text-sm text-muted-foreground">{unitWord}</span>}
        {children}
      </div>
      {about && value.about && (
        <p id={descId} className="text-sm text-muted-foreground">
          {value.about}
        </p>
      )}
    </header>
  );
}

/** A figure not in force yet: its first day, and what that means. */
function AheadLine({ from }: { readonly from: string }): ReactElement {
  return (
    <p className="text-sm text-caution-foreground flex items-start gap-2">
      <IconAlert size={16} className="text-caution shrink-0 mt-1" />
      <span>
        <When iso={from} lead={numbers.startsOn} />. {copy.sourced.notYetInForce}
      </span>
    </p>
  );
}

/**
 * The doubt about a figure (SiteValue.doubt), the record's own or the site's reading of an open rule, with the rules it rests on: a doubt
 * carried from the inputs names them (`from`, by their keys), as the weak inputs are named, and each input's own sheet says the doubt in words.
 */
function DoubtCallout({ doubt, rules, from }: { readonly doubt: string; readonly rules: readonly string[]; readonly from?: readonly string[] | undefined }): ReactElement {
  return (
    <Callout tone="caution" title={numbers.doubt}>
      {from ? `${copy.computed.doubtedInputs} ${from.map(inputName).join(" · ")}` : <PrintedText text={doubt} />}
      {rules.length > 0 && <RuleTitleList ids={rules} className="mt-1.5" />}
    </Callout>
  );
}

/** A weak or open strength, said once: what it means, and for an open value the question it waits on (`openQuestionOf`, "TXI OQ19"). */
function StrengthNote({ strength, question = null }: { readonly strength: "institution" | "secondary" | "open"; readonly question?: string | null }): ReactElement {
  return (
    <Callout tone={strength === "open" ? "blocked" : "caution"} title={strengthCopy[strength].label}>
      {strengthCopy[strength].line}
      {question && (
        <>
          {" "}
          <IdRef id={question} />
        </>
      )}
    </Callout>
  );
}

/** What a stale figure's source last said, and how often it should where its record says. */
function StaleLine({ stale }: { readonly stale: Staleness }): ReactElement {
  return (
    <p className="text-sm text-caution-foreground flex items-start gap-2">
      <IconClock size={16} className="text-caution shrink-0 mt-1" />
      <span>
        <When iso={stale.since} lead={`${copy.stale.before} `} />.{stale.cadence && ` ${copy.stale.middle} ${copy.stale.cadence[stale.cadence]}.`}
      </span>
    </p>
  );
}

/**
 * The engine's flags on a figure, each its words, whose {ID:figure} slots are the rule's figure from the page's records or those its cards
 * point at, and whose `{amount}` is the run's own figure (`amounts`). The code is no reader's word: it stays in `data-flag`, for the scripts
 * and tests that find a flag.
 */
function FlagLines({ codes, left = false, amounts, forms, data }: { readonly codes: readonly string[]; /** Flags about the account's cost on a figure of what is left: their words for it. */ readonly left?: boolean; readonly amounts?: Readonly<Record<string, number>> | undefined; readonly forms?: Readonly<Record<string, FlagForm>> | undefined; readonly data: ProvenanceData }): ReactElement {
  const words = (code: string): string => {
    const w = flagCopy[code];
    return withRunAmount((left && w?.kind === "date" ? w.left : undefined) ?? flagLine(code, forms?.[code]) ?? copy.flagOther, amounts?.[code]);
  };
  return (
    <>
      {codes.map((code) => (
        <p key={code} className="text-sm" data-flag={code}>
          <SlottedText text={words(code)} source={data} />
        </p>
      ))}
    </>
  );
}

/** A catch's part in a sheet (`kindParts`), with what the figures it holds for are, in a list's sheet where it does not hold for all (`on`). */
type SheetPartOf = KindPart & { readonly on?: string };

/** The parts under one chip: of one kind, or one dated part, whose chip is its date. */
type KindGroup = { readonly key: string; readonly head: SheetPartOf; readonly parts: readonly SheetPartOf[] };

/**
 * The parts of a sheet's catches under their kinds' chips (`KindChip`): the kinds in their order (`KIND_ORDER`), each with its parts in
 * the catches' order, so the kind of the mark it was opened from comes first; a dated kind's chip is its date, so each such part has its own.
 */
function kindGroups(parts: readonly SheetPartOf[]): readonly KindGroup[] {
  return KIND_ORDER.flatMap((kind): readonly KindGroup[] => {
    const of = parts.filter((p) => p.kind === kind);
    const [first] = of;
    if (!first) return [];
    return "date" in first ? of.map((p, i) => ({ key: `${kind} ${i}`, head: p, parts: [p] })) : [{ key: kind, head: first, parts: of }];
  });
}

/** A group's chip: its kind's words, or a dated part's date. */
const chipOf = (p: KindPart) => ("date" in p ? <KindChip kind={p.kind} date={p.date} /> : <KindChip kind={p.kind} />);

/** A sheet's catches, each kind under its chip, then its parts (`CatchPart`), each followed by what the figures it holds for are in a list's sheet. */
function KindParts({ parts, data, said }: { readonly parts: readonly SheetPartOf[]; readonly data: ProvenanceData; readonly said: ReadonlySet<string> }): ReactElement {
  return (
    <>
      {kindGroups(withoutTitled(parts)).map((g) => (
        <div key={g.key} className="flex flex-col items-start gap-1.5" data-kind={g.head.kind}>
          {chipOf(g.head)}
          {g.parts.map((p, i) => (
            <div key={i} className="flex flex-col gap-1 self-stretch">
              <CatchPart c={p.part} data={data} said={said} />
              {p.on && <p className="text-sm text-muted-foreground">{p.on}</p>}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

/**
 * The sheet's parts with each rule read left out of its reading's part where a doubt of the same sheet already names that rule with its
 * title (`DoubtPart.ruleId`): the doubt says in words what the reading does, so the rule is listed once; a reading left with no rule goes.
 */
function withoutTitled(parts: readonly SheetPartOf[]): readonly SheetPartOf[] {
  const titled = new Set(parts.flatMap((p) => (p.part.kind === "doubt" ? p.part.parts.map((d) => d.ruleId) : [])));
  return parts.flatMap((p) => {
    if (p.part.kind !== "reading") return [p];
    const rules = p.part.rules.filter((id) => !titled.has(id));
    return rules.length > 0 ? [{ ...p, part: { ...p.part, rules } }] : [];
  });
}

/**
 * A sourced or entered figure's way out, only to a place that holds what the sheet is about: where its one rule is listed (`CardFoot`: the
 * rules page at the rule, or the company's entry); a site parameter's card on the parameters page, where that page shows it; the entry of
 * the company whose own document the figure was read from. Nothing otherwise: a figure of several rules names each on the sheet, and an
 * entered figure, a fact of another country's product or a figure of no company's document has no page of its own behind it.
 */
function FigureFoot({ value, data }: { readonly value: SiteValue; readonly data: ProvenanceData }): ReactElement | null {
  const close = useContext(CloseCtx);
  const here = pageOfHref(useLocation().pathname);
  if (value.foreign === true) return null;
  const ids = value.rule_ids ?? [];
  const [one, ...more] = ids;
  if (one !== undefined && more.length === 0) {
    // a rule the page holds no head of: its card on the rules page, as its own card's way out says (`RuleOnRulesPage`)
    const only = headOf(data, one);
    return only ? <CardFoot rule={only} data={data} /> : <RuleOnRulesPage id={one} />;
  }
  if (ids.length > 0) return null;
  const methodId = value.parameter?.methodId;
  if (methodId !== undefined && methodId !== "" && isShownParameter(methodId)) {
    const to = `${parametersPath}#${methodId}`;
    return pageOfHref(to) === here ? null : <LinkButton to={to} onClick={close}>{copy.parameter.onPage}</LinkButton>;
  }
  const company = value.state === "sourced" ? Object.values(data.companies ?? {}).find((c) => !!c.docs && isOwnDocument(value.source, c.docs)) : undefined;
  if (company && pageOfHref(company.href) !== here) return <LinkButton to={company.href} onClick={close}>{scopeWords.allAt.replace("{name}", company.name)}</LinkButton>;
  return null;
}

/**
 * The sheet a calculated figure's mark opens: the figure in plain ink as its heading, then only what is arguable about it, its catches
 * (provenance `catchesOf`, as the figure's place decided them), each under its kind's chip (`KindParts`), the fund's own statements it
 * rests on among them, and the way to the rules. The weak inputs are named, each with its figure, which opens its own sheet with its source.
 */
export function CatchSheet({ value, catches, exact, display, name, data, headId, descId }: { readonly value: SiteValue; readonly catches: readonly Catch[]; readonly exact: boolean; readonly display?: string; /** What the figure is where it stands among others (a list's row), under it. */ readonly name?: string; readonly data: ProvenanceData; readonly headId: string; readonly descId: string }): ReactElement {
  return (
    <div className="flex flex-col gap-3.5">
      <FigureHead value={name !== undefined && name !== "" ? { ...value, about: name } : value} text={headText(value, exact, display)} ink={false} headId={headId} descId={descId} about={Boolean(name)} />
      <KindParts parts={catches.flatMap(kindParts)} data={data} said={readingsSaid(catches)} />
    </div>
  );
}

/**
 * The sheet of the mark that says once what several calculated figures carry (provenance `ListCatchMark`): what the figures are, then the
 * catches under their kinds' chips, as a figure's own sheet says them. Where a catch holds for some of the figures and not all, what those
 * figures are is named under it (under each flag, for a flag), never their values; where every catch holds for all of them, one line
 * under the title says so. Then the way to the rules.
 */
function ListCatchSheet({ name, scope, catches, of, data, headId, descId }: { readonly name: string; readonly scope: "column" | "list"; readonly catches: readonly Catch[]; readonly of: readonly (readonly string[] | null)[]; readonly data: ProvenanceData; readonly headId: string; readonly descId: string }): ReactElement {
  const all = of.every((who) => !who);
  const onLine = (who: readonly string[] | null | undefined) => (!who ? copy.computed.listCatch[scope] : who.length ? copy.computed.listCatchOf(joinNames(who)) : copy.computed.listCatchSome);
  const parts = catches.flatMap((c, i) => kindParts(c).map((p): SheetPartOf => (all ? p : { ...p, on: onLine(of[i]) })));
  return (
    <div className="flex flex-col gap-3.5">
      <header className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">{name}</h2>
        {all && <p id={descId} className="text-sm text-muted-foreground">{copy.computed.listCatch[scope]}</p>}
      </header>
      <KindParts parts={parts} data={data} said={readingsSaid(catches)} />
    </div>
  );
}

/**
 * The sheet of a calculated figure whose sources' terms require a line beside them (`SiteValue.obligation`, the ECB's attribution): the
 * figure in the sourced ink and what it is, its catches, each source its figures come from with their date, then that line, which no
 * place may leave out.
 */
function ObligedSheet({ value, catches, exact, display, data, headId, descId }: { readonly value: SiteValue; readonly catches: readonly Catch[]; readonly exact: boolean; readonly display?: string; readonly data: ProvenanceData; readonly headId: string; readonly descId: string }): ReactElement {
  // each source once, with the first input's figure that cites it: the ECB's two rates come from one file of one day
  const bySource = new Map<string, SiteValue>();
  for (const input of Object.values((value.computed_from?.inputs ?? {}) as Readonly<Record<string, SiteValue>>)) if (input.state === "sourced" && !bySource.has(input.source.url)) bySource.set(input.source.url, input);
  return (
    <div className="flex flex-col gap-3.5">
      <FigureHead value={{ ...value, state: "sourced" }} text={headText(value, exact, display)} ink headId={headId} descId={descId} />
      {value.lead && <p className="text-sm">{value.lead}</p>}
      <KindParts parts={catches.flatMap(kindParts)} data={data} said={readingsSaid(catches)} />
      {bySource.size > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">{copy.computed.obliged.sources}</span>
          {[...bySource.values()].map((input) => (
            <div key={input.source.url} className="flex flex-col gap-1">
              <FigureSource value={input} data={data} strengthSaid={false} />
              {input.effective_from && (
                <dl className="sheet-dl">
                  <Row label={copy.computed.obliged.dated}>
                    <When iso={input.effective_from} />
                  </Row>
                </dl>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="text-sm text-muted-foreground" data-obligation="">{value.obligation}</p>
    </div>
  );
}

/**
 * A fund's own statements a figure rests on (D84, D119), each said as the fund's, with its document linked at the page and the day the site
 * read it; nothing where there are none.
 */
function Statements({ statements }: { readonly statements: readonly FundStatement[] }): ReactElement | null {
  if (statements.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-muted-foreground">{copy.computed.statements}</span>
      {statements.map((st) => {
        const shown = statementShown(st);
        return (
          <div key={`${st.term}|${shown.href}`} className="flex flex-col">
            <p className="text-sm">{shown.sentence}</p>
            <DocLink href={shown.href}>{shown.doc}</DocLink>
            <p className="text-xs text-muted-foreground">
              {sourceCopy.checked} <Iso ltr>{fmt.date(st.checked)}</Iso>
            </p>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A fund statement by the term it states: its sentence, and its document linked at the page, named by what it is and that page: a stated
 * tax index's annex at the page the statement names (D84); a document naming the fund a foreign-investment fund by the record's own
 * source, whose address opens at the page (D119, data-schema §3.5).
 */
function statementShown(st: FundStatement): { readonly sentence: string; readonly href: string; readonly doc: string } {
  // the document by what it is, at its page, as a link's name: its title is a full citation, quote and all
  const name = st.source.document === "annual-report" ? copy.computed.statementDocName.report : copy.computed.statementDocName.other;
  const at = (page: number | undefined) => (page === undefined ? name : copy.computed.statementDoc(name, page));
  switch (st.term) {
    case "tax-index":
      return { sentence: copy.computed.statement["tax-index"](st), href: sourceHref({ url: st.source.url, page: st.page }), doc: at(st.page) };
    case "foreign-investment-fund":
      return { sentence: copy.computed.statement["foreign-investment-fund"](st), href: sourceHref({ url: st.source.url }), doc: at(pageOfUrl(st.source.url)) };
    default:
      return assertNever(st);
  }
}

/**
 * The rule whose site's reading a fund statement's own sentence says (copy `computed.statement`), by the term it states: a document naming
 * the fund a foreign-investment fund says the site reads the 2003 regulations as still in force (TXS OQ26); a stated tax index is the
 * fund's own and no reading.
 */
const statementReads: { [T in FundStatement["term"]]: string | null } = { "tax-index": null, "foreign-investment-fund": foreignInvestmentFundIndex.ruleId };

/**
 * The rules whose reading another part of the same sheet already says why, so the reading's part leaves their `reading_he` out: a doubt
 * says its cautious readings in words, each with its rule (`DoubtPart`), and a fund's statement says its own (`statementReads`).
 */
function readingsSaid(catches: readonly Catch[]): ReadonlySet<string> {
  return new Set(
    catches.flatMap((c) => {
      if (c.kind === "doubt") return c.parts.map((d) => d.ruleId);
      if (c.kind === "statements") return c.statements.flatMap((st) => statementReads[st.term] ?? []);
      return [];
    }),
  );
}

/**
 * The site's reading a figure rests on, under its kind's chip: each rule read, what it does to the money first where the site words it
 * (`readingEffect`), its reason where its record says one (`reading_he`, carried in its head) and no other part of the sheet says it
 * (`said`), then the rule's title, which opens its card.
 */
function ReadingPart({ rules, data, said }: { readonly rules: readonly string[]; readonly data: ProvenanceData; readonly said: ReadonlySet<string> }): ReactElement {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <ul className="flex flex-col self-stretch">
        {rules.map((id) => {
          const reason = said.has(id) ? undefined : headOf(data, id)?.reading;
          const effect = copy.computed.readingEffect[id];
          return (
            <li key={id} className="border-t border-border first:border-t-0">
              {effect && <p className="text-sm font-medium pt-2">{effect}</p>}
              {reason && <p className="text-sm pt-2">{reason}</p>}
              <RuleTitleRow id={id} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * One catch as a catch's sheet says it under its kind's chip (`KindParts`), which says the kind, and for a date the date, so the part says
 * neither again; `said`: the rules whose reading another part of the sheet says why (`readingsSaid`).
 */
function CatchPart({ c, data, said }: { readonly c: Catch; readonly data: ProvenanceData; readonly said: ReadonlySet<string> }): ReactElement | null {
  switch (c.kind) {
    case "ahead":
      return <p className="text-sm">{copy.sourced.notYetInForce}</p>;
    case "doubt": {
      // each doubt a paragraph of its own; the sentence a doubt opens with, where one before it already said it, is said once
      const said = new Set<string>();
      return (
        <div className="flex flex-col gap-1.5 text-sm">
          {c.parts.map((d) => {
            const again = said.has(d.line) && d.words.startsWith(d.line);
            said.add(d.line);
            return (
              <p key={d.words}>
                <PrintedText text={again ? d.words.slice(d.line.length).trimStart() : d.words} />
              </p>
            );
          })}
          <RuleTitleList ids={[...new Set(c.parts.map((d) => d.ruleId))]} />
        </div>
      );
    }
    case "caveat":
    case "left-out":
      return (
        <p className="text-sm">
          <PrintedText text={c.text} />
        </p>
      );
    case "weak":
      return <WeakInputs strength={c.strength} inputs={c.inputs} />;
    case "open":
      return <StrengthNote strength="open" />;
    case "stale":
      return c.stale.cadence ? <p className="text-sm">{`${copy.stale.middle} ${copy.stale.cadence[c.stale.cadence]}.`}</p> : null;
    case "flags":
      return <FlagLines codes={c.codes} left={Boolean(c.left)} amounts={c.amounts} forms={c.forms} data={data} />;
    case "dated-flag":
      return <FlagLines codes={[c.code]} left={Boolean(c.left)} data={data} />;
    case "reading":
      return <ReadingPart rules={c.rules} data={data} said={said} />;
    case "statements":
      return <Statements statements={c.statements} />;
    default:
      return assertNever(c);
  }
}

/**
 * The inputs a calculated figure's weak strength comes from, each named with its figure, under a line by its strength; a secondary strength,
 * and one no input carries (a rule or a fund's statement the calculation read), is said by its strength's line in its callout. The chip
 * above it (`KindChip`) already names the strength in its word, so the callout carries no title.
 */
function WeakInputs({ strength, inputs }: { readonly strength: WeakStrength; readonly inputs: Extract<Catch, { readonly kind: "weak" }>["inputs"] }): ReactElement {
  const groups = (["institution", "secondary"] as const).map((st) => [st, inputs.filter(([, x]) => strengthOf(x) === st)] as const).filter(([, list]) => list.length > 0);
  return (
    <>
      {(strength === "secondary" || groups.length === 0) && <Callout tone="caution">{strengthCopy[strength].line}</Callout>}
      {groups.map(([st, list]) => (
        <div key={st} className="flex flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">{copy.computed.weakInputs[st]}</span>
          <dl className="readout">
            {list.map(([key, input]) => (
              <div key={key} className="readout-row">
                <dt>{inputName(key)}</dt>
                <dd>
                  <Num value={input} display={inputDisplay(key, input)} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </>
  );
}

/**
 * The sheet behind a sourced or entered figure (exported for the render tests). `shown`: the rules the place it was opened from already
 * opens, whose chips it leaves out, as it leaves out the doubt's rules, which the doubt's callout opens.
 */
export function ValueSheet({ value, exact, display, shown = [], figure, data, headId, descId }: { readonly value: SiteValue; readonly exact: boolean; readonly display?: string; readonly shown?: readonly string[]; /** The rule figure it is: that rule's chip opens its card at the figure's row. */ readonly figure?: FigureKey; readonly data: ProvenanceData; readonly headId: string; readonly descId: string }): ReactElement {
  const strength = strengthOf(value);
  const param = isParameter(value);
  const today = useContext(TodayCtx);
  const blocked = isOpenValue(value);
  // a figure shown with its sign heads its sheet with it: "+0.37%" in the row read "0.37%" in the sheet
  const text = headText(value, exact, display);
  const { setEntered } = useInputs();
  const fromDate = startsAfter(value, today);
  const year = calendarYearOf(value);
  // the sheet says a weak or open strength once, in this callout: a sourced figure's source line leaves its word out
  const weakOrOpen = value.state !== "entered" && (strength === "open" || (isWeak(value) && (strength === "institution" || strength === "secondary"))) ? strength : null;
  const strengthSaid = weakOrOpen !== null;
  const hidden = new Set([...shown, ...(value.doubtRules ?? [])]);
  const chips = (value.rule_ids ?? []).filter((id) => !hidden.has(id));
  const chipRow = chips.length > 0 && (
    <Row label={chips.length === 1 ? copy.sourced.rule : copy.sourced.rules}>
      <span className="flex flex-wrap gap-2">
        {chips.map((id) => <RuleRef key={id} id={id} {...(figure?.rule === id ? { figure: figure.key } : {})} />)}
      </span>
    </Row>
  );
  const missing = value.value === null;
  const reason = missingReason(value, display, blocked);
  // of an English working note only the open questions it names, each as its chip; a Hebrew note is shown whole instead
  const questions = hebrewNote(value) ? [] : questionsIn(value.notes);
  const questionRow = questions.length > 0 && (
    <Row label={copy.idRef.question}>
      <span className="flex flex-wrap gap-2">
        {questions.map((q) => <IdRef key={q} id={q} />)}
      </span>
    </Row>
  );
  return (
    <div className="flex flex-col gap-3.5">
      <FigureHead value={value} text={text} ink headId={headId} descId={descId}>
        {/* a missing figure is no figure of any kind: no state tag */}
        {!blocked && !missing && value.state !== "computed" && <StateTag state={param ? "parameter" : value.state} />}
        {/* a figure that rests on the site's reading of official texts says so wherever it is opened */}
        {sheetReading(value) && <ReadingTag />}
        {value.stale && <IconClock size={16} className="text-caution" />}
      </FigureHead>

      {/* what the figure means, before anything else in the sheet: at the end it sat below the popover's edge */}
      {value.lead && <p className="text-sm">{value.lead}</p>}

      {fromDate && <AheadLine from={fromDate} />}

      {/* the doubt, near the top of the figure's sheet, wherever the figure shows; at the end it sat below a phone's fold */}
      {value.doubt && <DoubtCallout doubt={value.doubt} rules={value.doubtRules ?? []} from={value.doubtFrom} />}

      {/* why a figure is missing, once (`missingReason`); the working notes are English, and only a note written in Hebrew is shown */}
      {reason && <p className="text-sm">{reason}</p>}
      {/* a missing sourced figure: where it was looked for, and the rules that explain its absence ("אין", PF-06; a track too young) */}
      {missing && value.state === "sourced" && !blocked && !param && (
        <>
          <FigureSource value={value} data={data} strengthSaid={strengthSaid} />
          {(chipRow || questionRow) && (
            <dl className="sheet-dl">
              {chipRow}
              {questionRow}
            </dl>
          )}
        </>
      )}

      {value.state === "sourced" && param && (
        <dl className="sheet-dl">
          <Row label={copy.parameter.why}>
            <ParameterWhy value={value} />
          </Row>
        </dl>
      )}

      {value.state === "sourced" && !param && value.value !== null && (
        <>
        <FigureSource value={value} data={data} strengthSaid={strengthSaid} />
        <dl className="sheet-dl">
          {year !== null && year !== "" ? (
            <Row label={copy.sourced.forYear}>
              <bdi dir="ltr">{year}</bdi>
            </Row>
          ) : (
            <>
              {/* a figure not in force yet says its first day above, with what that means */}
              {value.effective_from && !fromDate && (
                <Row label={copy.sourced.from}>
                  <When iso={value.effective_from} />
                </Row>
              )}
              {value.effective_to && (
                <Row label={copy.sourced.to}>
                  <When iso={value.effective_to} />
                </Row>
              )}
            </>
          )}
          {chipRow}
          {hebrewNote(value) ? (
            <Row label=""><span className="text-sm text-muted-foreground"><IdText text={hebrewNote(value) ?? ""} /></span></Row>
          ) : (
            questionRow
          )}
        </dl>
        </>
      )}

      {value.state === "entered" && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">{copy.entered.line}</p>
          {value.replaces && (
            <dl className="readout">
              <div className="readout-row">
                <dt>{copy.entered.instead}</dt>
                <dd>
                  <Num value={value.replaces} />
                  {isParameter(value.replaces) && !(value.replaces.field === true) && <Tag tone="parameter">{numbers.parameter}</Tag>}
                </dd>
              </div>
            </dl>
          )}
          {value.resetKey && (
            <Button variant="quiet" className="self-start -ms-2" onClick={() => setEntered(value.resetKey as never, null)}>
              <IconReset size={16} /> {buttons.resetOne}
            </Button>
          )}
        </div>
      )}

      {weakOrOpen && <StrengthNote strength={weakOrOpen} question={blocked ? openQuestionOf(value) : null} />}
      {value.stale && <StaleLine stale={value.stale} />}

      <FigureFoot value={value} data={data} />
    </div>
  );
}

// ---------------------------------------------------------------- rule card

/** A figure's Hebrew name when the record has one; else its key as written. */
function figureLabel(rule: RuleRecord, name: string, className = "text-xs"): ReactNode {
  return rule.figure_names_he?.[name] ? <span className={className}>{rule.figure_names_he[name]}</span> : <bdi dir="ltr" className={className}>{name}</bdi>;
}

const unitSuffix = (unit: string, className = "text-sm text-muted-foreground") => (suffixUnits.has(unit) ? <span className={className}> {unitWordOf(unit)}</span> : null);

/** The words of a figure's update rule ("קבוע בחוק", "מוקפא בשנים 2025–2027"), the years of a frozen figure isolated; null for a rule with no words. */
function updateWord(updateRule: string): ReactNode | null {
  const frozen = /^frozen (\d{4})-(\d{4})$/.exec(updateRule);
  const word = frozen ? updateRules.frozen : (updateRules as Readonly<Record<string, string>>)[updateRule];
  if (!(word !== undefined && word !== "")) return null;
  const [before, after] = word.split("{years}");
  return (
    <>
      {before}
      {frozen && (
        <bdi dir="ltr">
          {frozen[1]}–{frozen[2]}
        </bdi>
      )}
      {after}
    </>
  );
}

/**
 * "לשנת המס 2026 · קבוע בחוק · בתוקף עד 31.12.2026": the tax year the figure is for (when its label does not say), how it is updated (unless
 * `updated` is false: a row above said it already) and its last day in force (unless it is the label's calendar year).
 */
function FigureNote({ v, labelYear, updated = true, className = "block text-xs text-muted-foreground font-normal" }: { readonly v: { readonly tax_year?: number | null; readonly update_rule: string; readonly effective_to?: string | null }; readonly labelYear: string | null; readonly updated?: boolean; readonly className?: string }): ReactElement | null {
  const bits: ReactNode[] = [];
  if (v.tax_year !== null && v.tax_year !== undefined && v.tax_year !== 0 && !Number.isNaN(v.tax_year) && String(v.tax_year) !== labelYear)
    bits.push(
      <span key="y">
        {ruleCardMore.forTaxYear} <bdi dir="ltr">{v.tax_year}</bdi>
      </span>,
    );
  const word = updated ? updateWord(v.update_rule) : null;
  if (word) bits.push(<span key="u">{word}</span>);
  if (v.effective_to !== null && v.effective_to !== undefined && v.effective_to !== "" && !(labelYear !== null && labelYear !== "" && v.effective_to === `${labelYear}-12-31`)) bits.push(<When key="t" iso={v.effective_to} lead={`${copy.sourced.to} `} />);
  if (bits.length === 0) return null;
  return <span className={className}>{bits.flatMap((b, i) => (i ? [" · ", b] : [b]))}</span>;
}

/** Whether a rule's figures say how they are updated (`FigureNote`), which "לא משתנה מעצמו" would only say less well. */
const figuresSayUpdate = (rule: RuleRecord, today: string): boolean => figureRows(rule, today).some((r) => updateWord(r.value.update_rule) !== null);

/**
 * The rule's "המספרים" block: every figure of the record (`figureRows`), by tax year and by bracket, each a Num; a figure's update rule is
 * said once, on its first row. `marked`: the figure the card was opened from (a figure's sheet), whose rows are marked and scrolled into
 * view.
 */
function RuleFigures({ rule, today, pageValue = (v) => v, head, marked }: { readonly rule: RuleRecord; readonly today: string; readonly pageValue?: (v: SiteValue) => SiteValue; /** In place of the plain muted "המספרים". */ readonly head?: ReactNode; readonly marked?: string }): ReactElement | null {
  const rows = figureRows(rule, today);
  const markedRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    markedRow.current?.scrollIntoView({ block: "nearest" });
  }, [marked]);
  if (rows.length === 0) return null;
  // the figure the card was opened from: its first row holds the scroll, and every row of it is marked
  const firstMarked = rows.find((r) => r.key === marked)?.id;
  const mark = (row: FigureRow) => {
    if (row.key !== marked) return {};
    return { ...(row.id === firstMarked ? { ref: markedRow } : {}), "data-marked": "", className: "readout-row rounded-sm bg-secondary" };
  };
  const said = new Set<string>();
  return (
    <div className="flex flex-col gap-1.5">
      {head ?? <span className="text-sm text-muted-foreground">{ruleCopy.figures}</span>}
      <dl className="readout">
        {rows.map((row) => {
          const v = row.value;
          const firstOfFigure = !said.has(row.key);
          said.add(row.key);
          if (row.bound || row.firstBracket === true) {
            // a bracket's edges and its rates are updated each by its own rule (TXG-02: the edges frozen in 2025–2027, the rates fixed in
            // law): the first row says each under its own figure, the edge's under the edge and the rate's under the rate
            const edge = row.firstBracket === true && row.bound?.kind === "up-to" ? row.bound.value : null;
            return (
              <div key={row.id} className="readout-row" {...mark(row)}>
                <dt>
                  {figureLabel(rule, row.key)} {row.bound && (row.bound.kind === "up-to" ? "≤" : ruleCardMore.above)} {row.bound && <Num value={pageValue(row.bound.value)} />}
                  {row.firstBracket === true && <FigureNote v={edge ?? v} labelYear={null} />}
                </dt>
                <dd>
                  <Num value={pageValue(v)} />
                  {unitSuffix(v.unit)}
                  {edge && v.update_rule !== edge.update_rule && <FigureNote v={{ update_rule: v.update_rule }} labelYear={null} />}
                </dd>
              </div>
            );
          }
          const span = spanWords(v.value, v.unit);
          return (
            <div key={row.id} className="readout-row" {...mark(row)}>
              <dt>
                {figureLabel(rule, row.key)}
                {row.year && (
                  <>
                    {" "}
                    <bdi dir="ltr">{row.year}</bdi>
                  </>
                )}
                <FigureNote v={v} labelYear={row.year} updated={firstOfFigure} />
              </dt>
              <dd>
                {/* one or two years or months in words ("שנה"), never "1 שנים" */}
                <Num value={pageValue(v)} {...(span !== null && span !== "" ? { display: span } : {})} />
                {span !== null && span !== "" ? null : unitSuffix(v.unit)}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function ShownRuleTitle({ rule, slots }: { readonly rule: RuleRecord; readonly slots: SlotSource }): ReactElement {
  const t = ruleTitle(rule, slots);
  return t.english ? <bdi dir="ltr">{t.text}</bdi> : <>{t.text}</>;
}

/**
 * The card of a rule the page holds no record or head of: its code, that this page does not hold its text, and the way to its card on the
 * rules page, which holds every rule and sends a company's term on to where that term is listed. A code that is no rule has no card there.
 */
function NoRecordCard({ id, headId }: { readonly id: string; readonly headId?: string }): ReactElement {
  return (
    <div data-code-ok className="flex flex-col gap-2">
      <h2 id={headId} className="text-lg font-semibold">
        <bdi dir="ltr" className="slashed-zero">{id}</bdi>
      </h2>
      <p className="text-sm text-muted-foreground">{ruleCopy.noText}</p>
      <RuleOnRulesPage id={id} />
    </div>
  );
}

/**
 * The way to a rule's card on the rules page, for a rule the page holds no record or head of: that page holds every rule and sends a
 * company's term on to where that term is listed. None for a code that is no rule, or on the rules page itself.
 */
function RuleOnRulesPage({ id }: { readonly id: string }): ReactElement | null {
  const close = useContext(CloseCtx);
  const here = pageOfHref(useLocation().pathname);
  const to = rulesPath({ hash: id });
  if (isNotRule(id) || pageOfHref(to) === here) return null;
  return (
    <LinkButton to={to} onClick={close}>
      {ruleCopy.all}
    </LinkButton>
  );
}

/**
 * A rule card's heading: its title, or for an open question the words that say it is one (its title stands in the callout under it), then
 * who it applies to and a weak source's strength. The code is no reader's word: it stays in `data-rule`, and the rules page shows it. The same element on the card and while the card's file is on its way (`CardOnWay`), so the heading stays put when the body
 * comes. While the body is on its way it holds nothing to act on, so the heading takes the focus a new view in the sheet gives
 * (`data-autofocus`), and keeps it as the body comes.
 */
function RuleCardHead({ id, rule, title, titleText, data, headId, waiting }: { readonly id: string; readonly rule: Pick<RuleRecord, "id" | "strength" | "scope" | "scope_institutions">; readonly title: ReactNode; /** The title's words, which may name the tag's companies already. */ readonly titleText: string; readonly data: ProvenanceData; readonly headId: string | undefined; readonly waiting?: boolean }): ReactElement {
  const open = rule.strength === "open";
  const page = pageCompaniesOf(data);
  return (
    <header className="flex flex-col gap-1.5">
      <h2 id={headId} tabIndex={-1} data-autofocus={waiting === true || undefined} data-rule={id} className="text-lg font-semibold leading-snug outline-none">
        {open ? strengthCopy.open.label : title}
      </h2>
      {/* who it applies to (D30): a neutral label, never a warning; the strength tag stays only for an open or second-hand source, or a general rule read from a company's document */}
      <div className="flex flex-wrap items-center gap-1.5">
        {!titleSays(titleText, tagCompanies(rule, data.ownDocs, { company: page }), rule) && <Tag tone="neutral" wrap>{scopeTag(rule, data.ownDocs, { company: page })}</Tag>}
        {/* a record the rule base keeps that is not a rule says so, general or not: its foot leads to "לא נכלל ככלל" on /documents */}
        {isNotRule(id) && <Tag tone="neutral">{scopeWords.notRule.tag}</Tag>}
        {/* an open record's heading already says it is an open question */}
        {(rule.strength === "secondary" || (rule.strength === "institution" && rule.scope === "general")) && <StrengthLabel strength={rule.strength} />}
      </div>
    </header>
  );
}

/**
 * Whether a title opens with the companies its scope tag names ("הראל: …" under "של הראל"), so the tag would only say them again. Never for a
 * general or unsettled record, whose tag names no company, nor for a tag that names none in full ("לאומי ועוד 3").
 */
function titleSays(title: string, tagged: readonly { readonly name_he: string }[], rule: Pick<RuleRecord, "scope">): boolean {
  if (rule.scope === "general" || rule.scope === "unsettled" || tagged.length === 0) return false;
  return title.startsWith(joinNames(tagged.map((c) => c.name_he)));
}

/**
 * In the body's place, while a card's file is on its way (`fetchCard`) or after its fetch failed: a quiet "טוען…", or that it did not
 * load and a retry. It holds a few lines' room, so the card does not jump when the body comes.
 */
function CardOnWay({ id, fetched }: { readonly id: string; readonly fetched: CardFetch | undefined }): ReactElement {
  return fetched?.kind === "failed" ? (
    <div className="min-h-24">
      <CardRetry id={id} />
    </div>
  ) : (
    <p role="status" className="min-h-24 text-sm text-muted-foreground">
      {system.loading}
    </p>
  );
}

/** A rule's card file that failed to come: a plain line that the details did not load, and a button that fetches the file again. */
function CardRetry({ id }: { readonly id: string }): ReactElement {
  return (
    <div className="flex flex-col items-start gap-1">
      <p role="status" className="text-sm">
        {ruleCopy.loadFailed}
      </p>
      <Button variant="quiet" flush size="sm" onClick={() => void fetchCard(id)}>
        {ruleCopy.retry}
      </Button>
    </div>
  );
}

export function RuleCard({ id, data, headId, inline, figure }: { readonly id: string; readonly data: ProvenanceData; readonly headId?: string; readonly inline?: boolean; /** The figure the card was opened from (`Item` "rule"): its row is marked. */ readonly figure?: string }): ReactElement {
  const record = ruleOf(data, id);
  // a rule the page ships only the head of: its card comes from its own file, fetched as it opens; once the file is in, the sheet's data
  // holds the record (`withFetched`)
  const head = record ? undefined : data.heads?.[id];
  const fetched = useCardFile(head ? id : null);
  // on a company's page only that company's part of the record (D30): its name, its own documents, the law and the regulator, its figures
  const page = pageCompaniesOf(data);
  if (!record) {
    if (!head) return <NoRecordCard id={id} headId={headId} />;
    // the heading the card will have, from the rule's head, with the title its chip shows and the page's companies its record will name
    // (`pageScope`): the same root and heading as the card below, so both stay in place as the body comes
    const title = head.title.english ? <bdi dir="ltr">{head.title.text}</bdi> : head.title.text;
    return (
      <div data-code-ok data-opens-scope data-opens={id} className={cx("flex-1 flex flex-col gap-3", head.strength === "open" && "rule-open")}>
        <RuleCardHead id={id} rule={pageScope(head, page)} title={title} titleText={head.title.text} data={data} headId={headId} waiting />
        <CardOnWay id={id} fetched={fetched} />
      </div>
    );
  }
  const rule = pageView(record, page, data.companies);
  // the text's slots, its shown title and its citation read the card's own view of the record, so none names a figure the card hides
  const slots: SlotSource = { ...data, rules: { ...data.rules, [id]: rule } };
  const open = rule.strength === "open";
  const sourced = asSourced(rule);
  const sources = page.length ? sourcesForPage(rule, pickSources(sourced), page, data.companies) : pickSources(sourced);
  const firstView = sourceView(sources, data.publishersHe)[0];
  /** A company's figure on its own term, on its own page, is its own (D31): no "לפי החברה". */
  const pageValue = (v: SiteValue): SiteValue => {
    const c = page.length && v.source.strength === "institution" ? sourceCompany(rule, v.source, data.companies) : null;
    return c && page.includes(c.id) && rule.scope === "institution" ? ownBy(v, c.id) : v;
  };
  const uses = data.ruleUses?.[id];
  return (
    // the rule's own card, a place a code may stand (`data-code-ok`); its heading says the title alone
    // a figure of the card opens no chip of the card's own rule (`opensAround`)
    <div data-code-ok data-opens-scope data-opens={id} className={cx("flex-1 flex flex-col gap-3", open && "rule-open")}>
      <RuleCardHead id={id} rule={rule} title={<ShownRuleTitle rule={rule} slots={slots} />} titleText={ruleTitle(rule, slots).text} data={data} headId={headId} />
      {open ? (
        <Callout tone="blocked">
          <span className="block">
            <ShownRuleTitle rule={rule} slots={slots} />
          </span>
          {rule.text_he && (
            <span className="block">
              <SlottedText text={rule.text_he} source={slots} />
            </span>
          )}
          {/* only where the page knows the calculation does not read the record (TXF-04's text says what the site computes meanwhile) */}
          {uses && !uses.engine && <span className="block">{ruleCopy.open.last}</span>}
        </Callout>
      ) : rule.text_he !== undefined && rule.text_he !== "" ? (
        // its figure slots read the card's own view of the record and the records it points at (`pointedIds`)
        <p className="text-sm">
          <SlottedText text={rule.text_he} source={slots} />
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{ruleCopy.noPlainText}</p>
      )}
      {/* the text's sources right under it, then who it applies to and the rules it points to */}
      {sources.length > 0 ? (
        // a company's term read from that company's own document is its own context (D31): the source line carries no "לפי החברה"
        <section className="flex flex-col gap-1.5" aria-label={rulesDetail.sourcesHead}>
          <span className="text-sm text-muted-foreground">{rulesDetail.sourcesHead}</span>
          <SourceBlock source={sources} rules={[sourced]} today={data.today} inline={inline} own={rule.scope === "institution" ? (s) => isOwnSourceOf(rule, s, data.ownDocs, data.companies) : false} />
        </section>
      ) : (
        // rule records without a source link are shown as such, not hidden
        <p className="text-sm text-muted-foreground">{ruleCopy.sourceMissing}</p>
      )}
      {!isGeneral(rule) && <p className="text-sm text-muted-foreground">{scopeLine(rule, data.ownDocs, tagCompanies(rule, data.ownDocs, { company: page }))}</p>}
      <RulePointers rule={rule} />
      <RuleFigures rule={rule} today={data.today} pageValue={pageValue} marked={figure} />
      <dl className="sheet-dl">
        {/* each source line says the day the site read it; the record's own date stands only on a card with no source */}
        {sources.length === 0 && (
          <Row label={ruleCopy.checked}>
            <When iso={rule.checked} />
          </Row>
        )}
        {rule.recheck_date && (
          <Row label={ruleCopy.recheck}>
            <When iso={rule.recheck_date} />
          </Row>
        )}
        {/* only the dimensions the page can name: a page that passes none shows no empty row */}
        {rule.dimensions.some((d) => data.dimensions[d]) && (
          <Row label={ruleCopy.dimensions}>
            <span className="flex flex-wrap gap-1.5">
              {rule.dimensions.filter((d) => data.dimensions[d]).map((d) => (
                <Tag key={d} tone="neutral">
                  {data.dimensions[d]}
                </Tag>
              ))}
            </span>
          </Row>
        )}
        {uses && (uses.pages.length > 0 || uses.engine) && (
          <Row label={ruleCardMore.usesLead}>
            <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {uses.pages.map((u) => (
                <Link key={u.href} to={u.href} className="text-link hover:underline">
                  {u.label}
                </Link>
              ))}
              {uses.engine && <span>{ruleCardMore.usesEngine}</span>}
            </span>
          </Row>
        )}
      </dl>
      {rule.likely_to_change === "no" && !(rule.recheck_date !== null && rule.recheck_date !== undefined && rule.recheck_date !== "") && !figuresSayUpdate(rule, data.today) && <p className="text-xs text-muted-foreground">{ruleCardMore.stable}</p>}
      {uses && uses.pages.length === 0 && !uses.engine && <p className="text-xs text-muted-foreground">{ruleCardMore.usesNone}</p>}
      {/* the card's foot: pushed to the bottom, so cards side by side have it at one height */}
      <div className="mt-auto flex flex-col gap-3 pt-1">
        {/* a title from the data writes its abbreviations with a straight quote; the line shown and copied writes the gershayim (copy 10.4) */}
        {firstView && <CitationBox text={gershayim(citationFor(sourced, firstView, slots))} />}
        {!(inline === true) && <CardFoot rule={rule} data={data} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the rules page's detail and top match

/**
 * "ראו גם:" and the rules the record's Source line points to (`derived_from`: the general rule a company's term sits under, a rule read
 * the same way), each beside the record's own sources, so the words claim no derivation, with the open questions it points to
 * (`see_also`); "לדוגמה:" and a general rule's named examples at companies.
 */
function RulePointers({ rule }: { readonly rule: RuleRecord }): ReactElement {
  const derived = asSourced(rule).derived_from ?? [];
  const questions = (rule.see_also ?? []).flatMap((x) => (x.kind === "question" ? [x.id] : []));
  const examples = rule.examples ?? [];
  return (
    <>
      {(derived.length > 0 || questions.length > 0) && (
        <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{ruleCardMore.seeAlso}</span>
          {derived.map((d) => <RuleRef key={d} id={d} />)}
          {questions.map((q) => <IdRef key={q} id={q} titled />)}
        </p>
      )}
      {examples.length > 0 && (
        <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{ruleCardMore.examples}</span>
          {examples.map((d) => <RuleRef key={d} id={d} />)}
        </p>
      )}
    </>
  );
}


/** A document's citation copied by a press: the citation box's line for each place cited in it, behind a small button with the box's words. Its 44 px reach spills into the block's padding, so the line stays as tall as the date beside it. */
function CopyCitation({ text }: { readonly text: string }): ReactElement {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    // no clipboard permission: nothing is written, nothing is claimed
    if (!(await writeClipboard(text)).ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button variant="quiet" flush size="sm" gap="sm" className="ms-auto" onClick={() => void copy()} aria-live="polite">
      {copied ? <IconCheck size={14} className="text-positive" /> : <IconCopy size={14} />}
      <span className={copied ? "text-positive" : undefined}>{copied ? sourceCopy.citation.copied : ruleCardMore.copyCitation}</span>
    </Button>
  );
}

/** A rule's sources by document (`sourceView`): one framed block per document, each place cited in it on its own line, and the document's copy button. */
function SourcesByDocument({ sources, rule, slots }: { readonly sources: readonly RuleSource[]; readonly rule: SourcedRule; /** The page's records and its day: a citation's title read from the text fills its slots. */ readonly slots: SlotSource }): ReactElement {
  const publishersHe = useContext(DataCtx)?.publishersHe;
  const w = rulesDetail;
  return (
    <section className="flex flex-col gap-3" aria-label={w.sourcesHead}>
      <GroupHead>{w.sourcesHead}</GroupHead>
      {sourceView(sources, publishersHe).map((view) => (
        <DocumentSource key={view.key} view={view} rules={[rule]} today={slots.today} boxed citation={gershayim(view.places.map((place) => citationFor(rule, view, slots, place)).join("\n"))} />
      ))}
    </section>
  );
}

/**
 * The rules page's whole rule, opened from its row: everything the rule card holds, in the order a reader checks it. Its id; the title and the products it applies to; the text; its numbers; its sources by document; then what it touches,
 * what it changes on the site, and when it was read. `after` is the search's line to the companies' documents.
 */
export function RuleDetail({ id, data, products, headId, after }: { readonly id: string; readonly data: ProvenanceData; readonly products: readonly string[]; readonly headId?: string; readonly after?: ReactNode }): ReactElement {
  const rule = ruleOf(data, id);
  if (!rule) return <RuleCard id={id} data={data} headId={headId} inline />;
  const open = rule.strength === "open";
  const sourced = asSourced(rule);
  const sources = pickSources(sourced);
  const uses = data.ruleUses?.[id];
  const dims = rule.dimensions.filter((d) => data.dimensions[d]);
  const usesSome = !!uses && (uses.pages.length > 0 || uses.engine);
  return (
    <article data-code-ok data-opens-scope data-opens={id} className={cx("flex flex-col gap-5 min-w-0 [overflow-wrap:anywhere]", open && "rule-open")}>
      <p className="text-xs-flow text-muted-foreground">
        <bdi dir="ltr" className="tabular-nums slashed-zero">{id}</bdi>
      </p>
      <header className="flex flex-col gap-2 -mt-3">
        <h2 id={headId} tabIndex={-1} className="text-xl font-semibold leading-snug outline-none">
          {open && <>{ruleCopy.open.title} </>}
          <ShownRuleTitle rule={rule} slots={data} />
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {products.map((p) => (
            <Tag key={p} tone="neutral">{gershayim(p)}</Tag>
          ))}
          {/* who it applies to: shown only when it is not every case (D30) */}
          {!isGeneral(rule) && !titleSays(ruleTitle(rule, data).text, tagCompanies(rule, data.ownDocs), rule) && <Tag tone="neutral" wrap>{scopeTag(rule, data.ownDocs)}</Tag>}
          {isNotRule(id) && <Tag tone="neutral">{scopeWords.notRule.tag}</Tag>}
          {/* an open record's heading already says it is an open question */}
          {(rule.strength === "secondary" || (rule.strength === "institution" && rule.scope === "general")) && <StrengthLabel strength={rule.strength} />}
        </div>
      </header>
      {open ? (
        <Callout tone="blocked">
          {rule.text_he && (
            <span className="block">
              <SlottedText text={rule.text_he} source={data} />
            </span>
          )}
          {uses && !uses.engine && <span className="block">{ruleCopy.open.last}</span>}
        </Callout>
      ) : rule.text_he !== undefined && rule.text_he !== "" ? (
        <p className="text-base leading-relaxed">
          <SlottedText text={rule.text_he} source={data} />
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{ruleCopy.noPlainText}</p>
      )}
      {!isGeneral(rule) && <p className="text-sm text-muted-foreground">{scopeLine(rule, data.ownDocs, tagCompanies(rule, data.ownDocs))}</p>}
      <RulePointers rule={rule} />
      <RuleFigures rule={rule} today={data.today} head={<GroupHead>{ruleCopy.figures}</GroupHead>} />
      {sources.length > 0 ? <SourcesByDocument sources={sources} rule={sourced} slots={data} /> : <p className="text-sm text-muted-foreground">{ruleCopy.sourceMissing}</p>}
      {(dims.length > 0 || uses || sources.length === 0 || rule.recheck_date) && (
      <dl className="sheet-dl border-t border-border pt-3">
        {dims.length > 0 && (
          <Row label={ruleCopy.dimensions}>
            <span className="flex flex-wrap gap-1.5">
              {dims.map((d) => (
                <Tag key={d} tone="neutral">
                  {data.dimensions[d]}
                </Tag>
              ))}
            </span>
          </Row>
        )}
        {uses && (
          <Row label={ruleCardMore.usesLead}>
            {usesSome ? (
              <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                {uses.pages.map((u) => (
                  <Link key={u.href} to={u.href} className="text-link hover:underline">
                    {u.label}
                  </Link>
                ))}
                {uses.engine && <span>{ruleCardMore.usesEngine}</span>}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">{ruleCardMore.usesNone}</span>
            )}
          </Row>
        )}
        {/* each document says the day the site read it; the record's own date stands only on a rule with no source */}
        {sources.length === 0 ? (
          <Row label={ruleCopy.checked}>
            <span className="text-sm flex flex-wrap gap-x-2">
              <When iso={rule.checked} />
              {rule.recheck_date !== null && rule.recheck_date !== undefined && rule.recheck_date !== "" ? (
                <span className={recheckStale(rule, data.today) ? "text-caution-foreground" : "text-muted-foreground"}>
                  · <When iso={rule.recheck_date} lead={`${ruleCopy.recheck} `} />
                </span>
              ) : rule.likely_to_change === "no" && !figuresSayUpdate(rule, data.today) ? (
                <span className="text-muted-foreground">· {ruleCardMore.stable}</span>
              ) : null}
            </span>
          </Row>
        ) : (
          rule.recheck_date && (
            <Row label={ruleCopy.recheck}>
              {/* the caution colour only once the date has passed, as on the rule card */}
              <span className={cx("text-sm", recheckStale(rule, data.today) ? "text-caution-foreground" : "text-muted-foreground")}>
                <When iso={rule.recheck_date} />
              </span>
            </Row>
          )
        )}
      </dl>
      )}
      {sources.length > 0 && !(rule.recheck_date !== null && rule.recheck_date !== undefined && rule.recheck_date !== "") && rule.likely_to_change === "no" && !figuresSayUpdate(rule, data.today) && <p className="text-xs text-muted-foreground">{ruleCardMore.stable}</p>}
      {after}
    </article>
  );
}

/**
 * The search's closest match, drawn larger: its title, then its own numbers as headline figures (each with its unit, its name under it
 * and how it is updated), or its first sentence when it has none, then its first source and when it was read. Only what the record
 * holds: no verdict, no answer written for the search.
 */
export function TopMatch({ id, data, label, lead, onOpen }: { readonly id: string; readonly data: ProvenanceData; readonly label: string; readonly lead: string; readonly onOpen: () => void }): ReactElement | null {
  const rule = ruleOf(data, id);
  if (!rule) return null;
  // its own numbers, one per figure (this year's of a figure set by year), no bracket table: its numbers need their bounds
  const figures = figureRows(rule, data.today, Number(data.today.slice(0, 4)))
    .filter((r) => !r.bound && !(r.firstBracket === true) && typeof r.value.value === "number")
    .slice(0, 2);
  const first = sourceView(pickSources(asSourced(rule)), data.publishersHe)[0];
  return (
    <Card edge="accent" pad="tight" className="flex flex-col gap-3" data-opens-scope data-opens={id}>
      <span className="text-xs-flow font-medium text-primary">{label}</span>
      <h3 className="text-lg font-semibold leading-snug -mt-1">
        <button type="button" onClick={onOpen} className="text-start hover:underline">
          <ShownRuleTitle rule={rule} slots={data} />
        </button>
      </h3>
      {/* its first sentence, then its own numbers beside it */}
      {lead && <p className="text-base">{lead}</p>}
      {figures.length > 0 && (
        <StatRow cols={2}>
          {figures.map(({ id: rowId, key, value }) => (
            <div key={rowId} className="flex flex-col gap-0.5 min-w-0">
              <dd className="order-1 flex items-baseline gap-1.5">
                <span className="figure">
                  <Num value={value} size="figure" />
                </span>
                {unitSuffix(value.unit, "text-lg text-muted-foreground")}
              </dd>
              <dt className="order-2 text-sm text-muted-foreground">{figureLabel(rule, key, "text-sm")}</dt>
              <FigureNote v={value} labelYear={null} className="order-3 text-xs text-muted-foreground" />
            </div>
          ))}
        </StatRow>
      )}
      {first && <TopSource view={first} rule={asSourced(rule)} today={data.today} />}
    </Card>
  );
}

/**
 * The search's closest match's first document (`sourceView`), in one line: its names, when it was read, and the words that qualify its
 * first place: what the source is where it is not the binding text in force, and that it may have changed.
 */
function TopSource({ view, rule, today }: { readonly view: SourceView; readonly rule: Pick<SourcedRule, "recheck_date">; readonly today: string }): ReactElement {
  const place = view.places[0];
  const standing = place.source.standing;
  const changed = sourceChange([rule], place.source, today) === "may-have-changed";
  return (
    <p className={cx("text-xs-flow", changed ? "text-caution-foreground" : "text-muted-foreground")}>
      <DocumentNames view={view} /> · {sourceCopy.checked} <Iso ltr>{fmt.date(place.checked)}</Iso>
      {standing && ` · ${sourceCopy.standing[standing]}`}
      {changed && ` · ${sourceCopy.mayHaveChanged}`}
    </p>
  );
}

/**
 * "נמצא במסמכים של …; בחברות אחרות זה יכול להיות אחרת." for a company's term, naming only the companies whose own documents it cites,
 * and only "בחברות אחרות…" when the card's tag (`tagged`, `tagCompanies`) already names those same companies; the unsettled line for a rule not shown to hold everywhere; "המקורות כאן אינם מסמכים של …" for a record about companies that cites
 * none of their documents. A not-rule that cites a company's document says it is
 * kept, not shown as a rule, so its line agrees with its foot ("לכל מה שלא נכלל ככלל").
 */
function scopeLine(rule: RuleRecord, ownDocs: OwnDocs | undefined, tagged: readonly { readonly id: string }[]): string {
  const ownList = ownDocCompanies(rule, ownDocs);
  const own = joinNames(ownList.map((c) => c.name_he));
  const named = joinNames(scopeCompanies(rule).map((c) => c.name_he));
  if (own && isNotRule(rule.id)) return scopeWords.notRule.lineOwn.replace("{names}", own);
  if (rule.scope === "institution") return !own ? scopeWords.line.notTheirs.replace("{names}", named) : sameCompanies(tagged, ownList) ? scopeWords.line.institutionTagged : scopeWords.line.institution.replace("{names}", own);
  return own ? scopeWords.line.unsettledSeen.replace("{names}", own) : scopeWords.line.unsettled;
}

/**
 * Where to read on (spec §4): a general rule to the rules page, filtered to the page's product when there is one; a company's term to
 * everything found at each company whose section lists it (one link per company), and a record no section lists (a not-rule) to its
 * group on /documents.
 */
/** An address without its fragment and its trailing slash: the page it opens. */
const pageOfHref = (href: string): string => (href.split("#")[0] ?? "").replace(/(.)\/$/, "$1");

/**
 * The card's foot: where the record is listed. A not-rule, general or not, is listed with what is not a rule; a general rule on the rules
 * page. A link to the page the card is open on is left out, and two links to one place are one.
 */
function CardFoot({ rule, data }: { readonly rule: Pick<RuleRecord, "id" | "scope" | "scope_institutions">; readonly data: ProvenanceData }): ReactElement | null {
  const close = useContext(CloseCtx);
  const here = pageOfHref(useLocation().pathname);
  const elsewhere = (href: string): boolean => pageOfHref(href) !== here;
  const noCompany = documentsPath({ hash: noCompanyAnchor });
  if (isNotRule(rule.id)) return elsewhere(noCompany) ? <LinkButton to={noCompany} onClick={close}>{scopeWords.allNoCompany}</LinkButton> : null;
  if (isGeneral(rule)) {
    const to = data.rulesOf ? `${data.rulesOf.href}#${rule.id}` : rulesPath({ hash: rule.id });
    if (!elsewhere(to)) return null;
    return data.rulesOf ? <LinkButton to={to} onClick={close}>{scopeWords.rulesOf.replace("{product}", data.rulesOf.name)}</LinkButton> : <LinkButton to={to} onClick={close}>{ruleCopy.all}</LinkButton>;
  }
  const listed = companyLinksOf(listedCompanies(rule, data.ownDocs), data.companies).map((c) => ({ name: c.name, href: companyEntryHref(c, rule.id) }));
  const links = listed.filter((l, i) => elsewhere(l.href) && listed.findIndex((x) => x.href === l.href) === i);
  if (listed.length > 0 && links.length === 0) return null;
  if (links.length === 0) return elsewhere(noCompany) ? <LinkButton to={noCompany} onClick={close}>{scopeWords.allNoCompany}</LinkButton> : null;
  if (links.length === 1) return <LinkButton to={defined(links[0], "links has a first item").href} onClick={close}>{scopeWords.allAt.replace("{name}", defined(links[0], "links has a first item").name)}</LinkButton>;
  return (
    <span onClick={close}>
      <NameList lead={scopeWords.allAt.replace(" {name}", "")} items={links} />
    </span>
  );
}

/**
 * The rule's citation ("מראה מקום") on one line, copied by a press anywhere on it; the line shows what will be copied
 * ("העתקת ההפניה" was a bare text button at another height on every card).
 */
function CitationBox({ text }: { readonly text: string }): ReactElement {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    // no clipboard permission: nothing is written, nothing is claimed
    if (!(await writeClipboard(text)).ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={ruleCardMore.copyCitation}
      className="group flex items-center gap-2 w-full min-h-10 tap-area px-3 rounded-md border border-border bg-background text-xs text-start hover:border-input transition-colors duration-(--duration-fast)"
    >
      <span className={cx("shrink-0 font-medium", copied ? "text-positive" : "text-foreground")}>
        {copied ? sourceCopy.citation.copied : ruleCardMore.citationLabel}
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{text}</span>
      {copied ? <IconCheck size={16} className="shrink-0 text-positive" /> : <IconCopy size={16} className="shrink-0 text-muted-foreground group-hover:text-foreground" />}
    </button>
  );
}

// ---------------------------------------------------------------- term card

export function TermCard({ id, data, headId, sub }: { readonly id: string; readonly data: ProvenanceData; readonly headId?: string; /** One of several on a sheet (`TermsSheet`): a smaller heading under the sheet's own. */ readonly sub?: boolean }): ReactElement {
  const term = data.terms[id];
  const Heading = sub === true ? "h3" : "h2";
  if (!term)
    return (
      <div className="flex flex-col gap-3">
        <Heading id={headId} className={sub === true ? "text-base font-semibold" : "text-lg font-semibold"}>
          {gershayim(id.split("@")[0] ?? id)}
        </Heading>
        <p className="text-sm text-muted-foreground">{copy.termNotHere}</p>
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <Heading id={headId} className={sub === true ? "text-base font-semibold" : "text-lg font-semibold"}>
        {gershayim(term.he)}
      </Heading>
      <p>{gershayim(term.explanation)}</p>
      {term.variants.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {copy.termAlso} {term.variants.map(gershayim).join(" · ")}
        </p>
      )}
      {term.source && (
        <dl className="sheet-dl">
          <Row label={copy.sourced.source}>
            <SourceLink url={term.source.url} title={term.source.title} />
          </Row>
          <Row label={copy.sourced.checked}>
            <When iso={term.source.checked} />
          </Row>
        </dl>
      )}
      {/* a weak source says so in its tag, as on a rule card; a primary one needs no word, and no row with an empty label */}
      {term.source && term.source.strength !== "primary" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <StrengthLabel strength={term.source.strength} />
        </div>
      )}
      {/* a definition rests on general rules only (D30): a company's term the glossary row cites is on that company's page; the rules are
          a list whose rows are the rules, each by its title (D116), and only those whose record the page holds (a row whose rule has no
          record anywhere would open an empty card) */}
      <RuleTitleList ids={generalOnly(term.ruleIds.filter((r) => headOf(data, r)), { ...data.heads, ...data.pointed, ...data.rules })} />
    </div>
  );
}

/** Several glossary terms that make up one thing (a column of three fees): its name, a line, then each term's card under a rule. */
/** One of a sheet's own sentences: what it is about, the sentence, and the document it rests on right under it. */
const sheetPart = (p: SheetPart) => (
  <div key={`${p.head ?? ""}${p.text}`} className="flex flex-col">
    <p className="text-muted-foreground">
      {p.head && <span className="text-foreground font-medium">{p.head}: </span>}
      {p.text}
      {p.question && <> <IdRef id={p.question} /></>}
    </p>
    {p.doc && <DocLink href={p.doc.href}>{p.doc.title}</DocLink>}
  </div>
);

function TermsSheet({ ids, name, lead, rules, parts, data, headId }: { readonly ids: readonly string[]; readonly name: string; readonly lead?: string; readonly rules?: readonly string[] | undefined; readonly parts?: readonly SheetPart[] | undefined; readonly data: ProvenanceData; readonly headId: string }): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">
          {name}
        </h2>
        {/* an open question named in the text ("… שאלה פתוחה CS OQ9") is its chip, as in a value's note */}
        {lead && <p className="text-muted-foreground"><IdText text={lead} /></p>}
      </div>
      {/* the rules the text rests on, under it: a list whose rows are the rules, each by its title (D116) */}
      {rules && <RuleTitleList ids={rules} />}
      {/* the sheet's own sentences, each with the document it rests on right under it; then each group under its heading, where a part
          with no head and no document is a line of a list */}
      {parts?.filter((p) => p.group === undefined).map(sheetPart)}
      {[...new Set(parts?.flatMap((p) => (p.group !== undefined ? [p.group] : [])))].map((g) => {
        const these = defined(parts, "parts is set here").filter((p) => p.group === g);
        const listed = these.filter((p) => !(p.head !== undefined && p.head !== "") && !p.doc);
        return (
          <section key={g} className={cx("flex flex-col gap-2", g && "border-t border-border pt-4")}>
            {g && <h3 className="text-base font-semibold">{g}</h3>}
            {these.filter((p) => p.head !== undefined && p.head !== "" || p.doc).map(sheetPart)}
            {listed.length > 0 && (
              <ul className="flex list-disc flex-col gap-1 ps-5 text-muted-foreground">
                {listed.map((p) => (
                  <li key={p.text}>{p.text}</li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {ids.map((id) => (
        <div key={id} className="border-t border-border pt-4">
          <TermCard id={id} data={data} sub />
        </div>
      ))}
    </div>
  );
}

