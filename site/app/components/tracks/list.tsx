// The track browser's list (D54): one table on a computer, one row per track on a phone, built on the kit's ProductTable.
// Under a company's heading the row says the short name and, when the name leaves it out, the kind; in the one list of a chosen kind
// (no heading) it says the company first. The column heads sort. Every figure goes through the provenance component. On a company's page
// the groups are its products (`fixed`: one product, no heading over it), and a track a new member joins by default says so.
import { useMemo, type ReactNode, type ReactElement } from "react";
import { companyPath } from "../../lib/site-paths";
import { Link } from "react-router";
import { company as companyCopy, emptyWords, track as trackCopy, trackBrowser as t } from "../../copy";
import { fmt } from "../../lib/format";
import { CHILD_SAVINGS, HELP_TERMS, assetsText, feeMarkTerms, missingYield, showsKindChip, showsShortName, tracksPhrase, type GroupBy, type ProductView, type SortId, type SortState as Sort, type TbGroup, type TbTrack, ascending } from "../../lib/track-browser";
import type { SiteValue } from "../../lib/value";
import { Num, useProvenanceData } from "../provenance";
import { ExposureCell, FeeNum, gershayim, GoLink, HeldMark, HelpMark, MixedName, ProductFigures, ProductPhoneFold, ProductPhoneRow, ProductTable, RowArrow, ShareNum, SortHead, SortNote, Tag, TrackFeeLines, TextLink, TrackFundId, TrackLabels, cx, type ProductColumn, type ProductGroup } from "../kit";
import { defined } from "@finance-tool/schema";

/** A product's legal fee caps on a company's page (its record's `fee_caps`), and the age from which they bind its member where they bind
 *  only from one (lib/company-page.ts `CAPS_FROM_AGE`). */
export interface ProductCaps {
  readonly balance: SiteValue | null;
  readonly deposit: SiteValue | null;
  readonly from?: SiteValue | null;
}

/** The words before a cap's figure: "התקרה בתקנות:", or with the age it binds from ("התקרה בתקנות אחרי גיל 21:"). */
export function CapLead({ from }: { readonly from?: SiteValue | null }): ReactElement {
  if (!from) return <>{companyCopy.fees.cap}</>;
  return (
    <>
      {companyCopy.fees.capAfterAge} <Num value={from} display={String(from.value)} />:
    </>
  );
}


/** What a child-savings fee's caution "?" opens: the figure is what members past `age` (CS-18's `nii_pays_until_age`, until which
 *  National Insurance pays the fee) paid, averaged over all the track's assets, not the fund's price; the rule base reads it so and keeps
 *  the question open (CS OQ9, its chip in the sheet). CS-18 is listed under it. Nothing without the age. */
export const childFeeHelp = (age: SiteValue | null | undefined): { readonly text: string; readonly rules: readonly string[] } | null => (age ? { text: t.childFee.help(String(age.value)), rules: ["CS-18"] } : null);

/** After a child-savings fee outside its track list (a company's overview, the companies pane): the words the track page labels the figure
 *  with, "על כל המסלול", and the same caution "?" (CS OQ9), held to the last word. The words alone without the age. */
export function ChildFeeWords({ age }: { readonly age: SiteValue | null | undefined }): ReactElement {
  const help = childFeeHelp(age);
  return (
    <span className="text-muted-foreground">
      {help ? <HeldMark words={trackCopy.feeOver21} mark={<HelpMark about={t.childFee.about} text={help.text} rules={help.rules} tone="caution" />} /> : trackCopy.feeOver21}
    </span>
  );
}

const mutedWord = "text-sm text-muted-foreground";
/** An empty figure's sheet says in a sentence what is missing, where the data's note is only the bare word; a note with a reason stays. */
const sayEmpty = (value: SiteValue, sentence: string): SiteValue => (!(value.notes !== undefined && value.notes !== "") || value.notes.trim() === `${t.yield.missing}.` ? { ...value, notes: sentence } : value);

/** A figure of the regulator's that may be empty: its number, or its words on the same button, so the sheet says why. Not reported reads
 *  "עוד לא דווח" in the cell, as an empty fee does (`FeeNum`); a track younger than the window reads "אין". */
function YieldFigure({ value, track, years, size }: { readonly value: SiteValue | null; readonly track: TbTrack; readonly years: 3 | 5; readonly size: "inline" | "cell" }): ReactElement {
  const young = years === 3 ? track.young3 : track.young5;
  if (!value) return <span className={mutedWord}>{young ? missingYield(track, years) : trackCopy.feeNotReported}</span>;
  if (value.value === null) return young ? <Num value={value} size={size} display={missingYield(track, years)} /> : <Num value={sayEmpty(value, `${t.yield.emptyNote.before}${years}${t.yield.emptyNote.after}`)} size={size} display={trackCopy.feeNotReported} />;
  return <Num value={value} size={size} />;
}

/** The two yields, each followed by its window: "אין 3 שנים" for a track younger than the window, "עוד לא דווח 3 שנים" for one not reported. */
function Yields({ x, size, inline }: { readonly x: TbTrack; readonly size: "inline" | "cell"; readonly inline?: boolean }): ReactElement {
  if (x.selfManaged) return <span className={cx(mutedWord, "block whitespace-normal")}>{t.yield.selfManaged}</span>;
  const items = ([3, 5] as const).map((years) => {
    const v = years === 3 ? x.y3 : x.y5;
    return { id: `y${years}`, figure: <YieldFigure value={v} track={x} years={years} size={size} />, word: years === 3 ? t.yield.years3 : t.yield.years5 };
  });
  return <ProductFigures items={items} inline={inline} />;
}

/** Assets at the period's end: "19.1 מיליארד ₪" for a thousand million and more. */
function AssetsFigure({ value, size = "cell" }: { readonly value: SiteValue | null; readonly size?: "inline" | "cell" }): ReactElement {
  // not reported reads "עוד לא דווח" in the cell, as an empty fee does, and its sheet says why
  if (!value) return <span className={mutedWord}>{trackCopy.feeNotReported}</span>;
  return typeof value.value === "number" ? <Num value={value} size={size} display={assetsText(value.value)} /> : <Num value={sayEmpty(value, t.assets.emptyNote)} size={size} display={trackCopy.feeNotReported} />;
}

/** "16 מסלולים · כסף מנוהל 19.1 מיליארד ₪": the company's size in the product, each part unbroken. `stacked`: one part under the other, in a
 *  table cell too narrow to hold both on every row (so no row has one line where its neighbour has two). */
export function CompanySize({ count, assets, stacked, mark }: { readonly count: string; readonly assets: SiteValue | null; readonly stacked?: boolean; /** A "?" after the line, held to its last part so it never wraps alone. */ readonly mark?: ReactNode }): ReactElement {
  const money = assets && (
    <span className="whitespace-nowrap">
      {t.group.assets} <AssetsFigure value={assets} size="inline" />
      {mark && <> {mark}</>}
    </span>
  );
  if (stacked === true) {
    return (
      <span className="flex flex-col">
        <span className="whitespace-nowrap">{count}</span>
        {money}
      </span>
    );
  }
  return (
    <>
      <span className="whitespace-nowrap">
        {count}
        {!money && mark && <> {mark}</>}
      </span>
      {money && (
        <>
          {" · "}
          {money}
        </>
      )}
    </>
  );
}

/** A company's line under its name: "16 מסלולים · כסף מנוהל 19.1 מיליארד ₪ · דמי ניהול…"; a narrow screen breaks it at the dots. */
function GroupLine({ g }: { readonly g: TbGroup }): ReactElement {
  const filtered = g.tracks.length < g.total;
  const count = `${tracksPhrase(g.tracks.length)}${filtered ? ` ${t.count.outOf} ${fmt.number(g.total)}` : ""}`;
  return (
    <>
      {/* no fee range: the rows show each track's fees */}
      <CompanySize count={count} assets={g.assets} />
    </>
  );
}

/** How a row under a company's heading reads on a company's page: `isDefault`, the track a new member joins. */
interface RowNotes {
  readonly isDefault?: boolean;
}

function NameCell({ x, by, view, notes }: { readonly x: TbTrack; readonly by: GroupBy; readonly view: ProductView; readonly notes: RowNotes }): ReactElement {
  if (by === "company") {
    return (
      <span className="flex flex-col items-start gap-1.5">
        <TextLink tone="plain" to={x.href} className="font-medium">
          <MixedName>{x.short}</MixedName>
        </TextLink>
        <span className="flex flex-wrap gap-1.5 empty:hidden">
          <TrackLabels isDefault={notes.isDefault} track={{ inception: x.inception, reportPeriod: x.reportPeriod, joiningOpen: x.joiningOpen }} />
          {showsKindChip(x) && <Tag>{gershayim(x.sub)}</Tag>}
        </span>
      </span>
    );
  }
  const company = view.companies.find((c) => c.index === x.company);
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex flex-col items-start gap-0.5">
        <TextLink tone="plain" to={companyPath(company?.id ?? "")} className="font-semibold">
          <MixedName>{x.companyName}</MixedName>
        </TextLink>
        {company && (
          <span className={mutedWord}>
            <CompanySize count={tracksPhrase(company.tracks.length)} assets={company.assets} stacked />
          </span>
        )}
      </span>
      {showsShortName(x) && (
        <TextLink tone="plain" to={x.href}>
          <MixedName>{x.short}</MixedName>
        </TextLink>
      )}
      <span className="flex flex-wrap gap-1.5 empty:hidden">
        <TrackLabels track={{ inception: x.inception, reportPeriod: x.reportPeriod, joiningOpen: x.joiningOpen }} />
      </span>
    </span>
  );
}

/** A company page's shorter table: the track's short name (the link to it), its labels, and its kind as a quiet line under it; a
 *  self-managed track says so there, its yields being "אין". */
function CompactName({ x, notes }: { readonly x: TbTrack; readonly notes: RowNotes }): ReactElement {
  const sub = [showsKindChip(x) ? gershayim(x.sub) : null, x.selfManaged ? t.yield.selfManagedShort : null].filter(Boolean).join(" · ");
  return (
    <span className="flex flex-col items-start gap-0.5 whitespace-normal leading-snug">
      <TextLink tone="plain" to={x.href} className="font-medium">
        <MixedName>{x.short}</MixedName>
      </TextLink>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      <span className="flex flex-wrap gap-1.5 empty:hidden pt-0.5">
        <TrackLabels isDefault={notes.isDefault} track={{ inception: x.inception, reportPeriod: x.reportPeriod, joiningOpen: x.joiningOpen }} />
      </span>
    </span>
  );
}

/** The exposure and the two yields, then the assets and the fund's number: the lines a phone's row shows under its name and fees. */
function PhoneFigures({ x }: { readonly x: TbTrack }): ReactElement {
  return (
    <>
      {/* the exposure and the two yields are two short lines each: side by side, as their columns stand on a computer */}
      <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {x.exposure ? <ExposureCell value={x.exposure} /> : <span className={mutedWord}>{t.assets.missing}</span>}
        <span className="flex flex-col gap-0.5 min-w-0">
          {/* what the figure is in a few words, as the computer's head says it under its name: past, before fees and tax */}
          {!x.selfManaged && <span className={mutedWord}>{`${t.yield.phone}, ${t.columns.beforeFees}`}</span>}
          <Yields x={x} size="inline" />
        </span>
      </span>
      {/* the fund's number closes every row at the same place, whatever the lines above it hold */}
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-1.5">
          <span className={mutedWord}>{t.assets.phone}</span>
          <AssetsFigure value={x.assets} size="inline" />
        </span>
        <span className={mutedWord}>
          {t.columns.fund} <TrackFundId fundId={x.id} dataset={x.dataset} />
        </span>
      </span>
    </>
  );
}

/** A track under its company on a phone, in a long list: one line, its name and its fee from savings; a tap opens the rest of the row in
 *  place (its labels, the fee from deposits, the exposure, the yields, the assets, the fund's number and the link to its page). */
function FoldedPhoneRow({ x, notes }: { readonly x: TbTrack; readonly notes: RowNotes }): ReactElement {
  return (
    <ProductPhoneFold name={<MixedName>{x.short}</MixedName>} figure={<TrackFeeLines fee={x.fee} inline />} label={gershayim(x.fullName)}>
      <span className="flex flex-wrap gap-1.5 empty:hidden">
        <TrackLabels isDefault={notes.isDefault} track={{ inception: x.inception, reportPeriod: x.reportPeriod, joiningOpen: x.joiningOpen }} />
        {showsKindChip(x) && <Tag>{gershayim(x.sub)}</Tag>}
      </span>
      <TrackFeeLines deposit={x.deposit} inline />
      <PhoneFigures x={x} />
      <GoLink to={x.href} className="self-start">
        {t.openTrack}
      </GoLink>
    </ProductPhoneFold>
  );
}

function PhoneRow({ x, by, view, notes }: { readonly x: TbTrack; readonly by: GroupBy; readonly view: ProductView; readonly notes: RowNotes }): ReactElement {
  const company = view.companies.find((c) => c.index === x.company);
  return (
    <ProductPhoneRow stacked>
      <Link to={x.href} className="flex items-center justify-between gap-3 min-w-0 min-h-11">
        <span className="flex flex-col gap-1 min-w-0 items-start">
          {by === "company" ? (
            <span className="font-medium">
              <MixedName>{x.short}</MixedName>
            </span>
          ) : (
            <>
              <span className="font-semibold">
                <MixedName>{x.companyName}</MixedName>
              </span>
              {showsShortName(x) && (
                <span>
                  <MixedName>{x.short}</MixedName>
                </span>
              )}
            </>
          )}
          <span className="flex flex-wrap gap-1.5 empty:hidden">
            <TrackLabels isDefault={notes.isDefault} track={{ inception: x.inception, reportPeriod: x.reportPeriod, joiningOpen: x.joiningOpen }} />
            {by === "company" && showsKindChip(x) && <Tag>{gershayim(x.sub)}</Tag>}
          </span>
        </span>
        <RowArrow />
      </Link>
      {by === "kind" && company && (
        <span className={mutedWord}>
          <CompanySize count={tracksPhrase(company.tracks.length)} assets={company.assets} />
        </span>
      )}
      <TrackFeeLines fee={x.fee} deposit={x.deposit} inline />
      <PhoneFigures x={x} />
    </ProductPhoneRow>
  );
}

/** `limit`: how many rows of the open groups are drawn, from the top; the headings, the counts and the key under the list always speak of every
 *  row of the group. `fold`: the page holds which groups are open (the track browser's companies, folded but the first); without it every
 *  group starts open. `foldRows`: on a phone a row is one line that opens in place (a long list under the companies).
 *  On a company's page: `fixed`, its one product, with no heading; `defaults`, its tracks a new member joins; `foot`, lines under the key. */
export function TrackList({ view, groups, by, sort, sortable, onSort, feeYear, period, limit = Infinity, fixed, defaults, foot, compact, caps, childAge, fold, foldRows }: { readonly view: ProductView; readonly groups: readonly TbGroup[]; readonly by: GroupBy; readonly sort: Sort; /** The columns whose head sorts here (lib/track-browser sortableIn); the others are plain words. */ readonly sortable: ReadonlySet<SortId>; readonly onSort: (id: SortId) => void; readonly feeYear: string | null; readonly period: string; readonly limit?: number; readonly fixed?: boolean; readonly defaults?: readonly number[]; readonly foot?: ReactNode; /** A company page's shorter table: one figure a cell, no rings, a "?" only on the fee, exposure and past yield heads, no row arrow, the name the link; a deposit fee column only where the tracks differ in it. */ readonly compact?: "with-deposit" | "no-deposit"; /** A company page's shorter table: the product's legal caps (its record's `fee_caps`), each the caption over the fee head it limits. */ readonly caps?: ProductCaps | null; /** On a child-savings list: CS-18's age until which National Insurance pays the fee, for the fee head's caution "?" (CS OQ9). */ readonly childAge?: SiteValue | null; readonly fold?: { readonly isOpen: (key: string) => boolean; readonly toggle: (key: string) => void }; readonly foldRows?: boolean }): ReactElement {
  const state = (...ids: readonly SortId[]) => (ids.includes(sort.id) ? (ascending(sort) ? ("ascending" as const) : ("descending" as const)) : ("none" as const));
  const head = (id: SortId, label: string, alsoHolds?: readonly string[], note?: string, raised?: boolean): ReactElement =>
    sortable.has(id) ? (
      <SortHead label={label} state={state(id)} onPress={() => onSort(id)} alsoHolds={alsoHolds} note={note} raised={raised} />
    ) : note !== undefined && note !== "" ? (
      <SortNote label={label} note={note} />
    ) : (
      <span className="inline-flex min-h-11 -my-1 pt-1">{label}</span>
    );
  // a company page's fee heads: the fee, the year whose average the column shows under it, and a "?" beside the head (never inside its
  // button) that opens what the figure is and, where its card names this product, the fee's own card; the savings fee's also opens, first,
  // what the column leaves out (the direct expenses, with their card and its rules)
  const provenance = useProvenanceData();
  const wrappers = (term: string) => provenance?.terms[term]?.wrapperIds;
  // a pension track's fees are its fund's, the same on every track of the fund (CAT-39): the note under the fee head says so
  const average = (feeYear !== null && feeYear !== "" ? t.columns.average.replace("{year}", feeYear) : t.columns.averageNoYear) + (view.dataset === "pensia-net" ? `, ${trackCopy.feeWhole}` : "");
  // a child-savings fee is not the fund's price (CS OQ9): no words under the head say it; the savings fee's "?" turns caution and says it
  // first (who paid it, over the whole track, who pays until the age), with CS-18 under it
  const childHelp = view.id === CHILD_SAVINGS ? childFeeHelp(childAge) : null;
  const feeHead = (id: SortId, label: string, side: "savings" | "deposit"): ReactElement => {
    const terms = side === "savings" ? [...feeMarkTerms(side, view.id, wrappers), HELP_TERMS.direct] : feeMarkTerms(side, view.id, wrappers);
    const child = side === "savings" ? childHelp : null;
    return (
      <span className="inline-flex items-start gap-1">
        {head(id, label, undefined, average, true)}
        <HelpMark term={terms.length === 1 ? terms[0] : terms} about={side === "savings" ? t.help.fee : t.help.deposit} lead={side === "savings" ? [child?.text, `${companyCopy.fees.direct.stated} ${companyCopy.fees.direct.after}`].filter(Boolean).join(" ") : undefined} rules={child?.rules} tone={child ? "caution" : undefined} />
      </span>
    );
  };
  const periodText = fmt.period(period);
  const periodNote = t.columns.endOf.replace("{period}", periodText);
  // the full table's past yield: what it is in the head, before fees and tax in the muted line under it, and the whole caution in its "?"
  const pastMark = <HelpMark about={t.help.past} text={t.pastNote} />;
  const pastHead = (label: string, note: string): ReactElement => <SortNote label={label} note={note} mark={pastMark} />;
  const short = t.columns.short;
  // a cap over the fee head it limits, its figure opening its source (the regulations)
  // the caption wraps inside its column: one with the age it binds from ("התקרה בתקנות אחרי גיל 21: 1.05%") is wider than the fee column,
  // and kept on one line it ran over the date caption of the columns beside it
  const capHead = (cap: SiteValue) => (
    <span className="block whitespace-normal">
      <CapLead from={caps?.from} /> <Num value={cap} />
    </span>
  );
  // one date over the five columns whose figures share it (the exposure, the yields, the assets)
  const asOf = t.columns.asOf.replace("{period}", periodText);
  const dated = { band: asOf };
  // a company page's head over its two yields is the words and the "?" alone: that the figures are before fees and tax is in the "?"
  // (t.pastNote), which says it first ("make 'לפני דמי ניהול ומס' go into the ?")
  const pastOver = {
    key: "past",
    head: (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        {short.past}
        {/* positioned, so the mark lies over the years' heads under it and keeps its 44 px */}
        <span className="relative inline-flex">{pastMark}</span>
      </span>
    ),
    spoken: short.past,
  };
  // A dense table (8 px between columns, 12 at its outer edges), each fixed column as wide as its longest real content over every company's
  // tracks, measured with that padding: the fund's number with its link mark (5.35), the fee head with its arrow and "?" in two lines in every
  // sort state (10.3; its cap caption wraps under that where it names an age), the deposit fee's cap caption ("התקרה בתקנות: 4%", 7.9), a share
  // above 100% with the caution "?" its caveat gives it ("123% ?", 4.3, wider than the sorted head "מניות ▼" and than "מט״ח ?"), where the words a
  // share takes without a figure ("אין נכסים", "עוד לא דווח") take two lines, a
  // yield's figure ("33.05%", 4.9 each, the head over both with its "?" fitting over that), the money ("110.79 מיליארד ₪", 9.6, at the table's end). The
  // name keeps the least width where the longest name of the companies with the most tracks still takes two lines ("אשראי ואג״ח עם מניות (עד
  // 25% מניות)", 10.95); a longer name elsewhere may take three.
  const compactColumns: readonly ProductColumn[] = [
    { id: "name", head: head("name", t.columns.track), sort: state("name"), least: 10.95 },
    { id: "fund", head: t.columns.fund, width: 5.35 },
    { id: "fee", head: feeHead("fee", short.fee, "savings"), width: 10.3, sort: state("fee"), ...(caps?.balance ? { band: "cap-savings", bandHead: capHead(caps.balance) } : {}) },
    ...(compact === "with-deposit" ? [{ id: "dep", head: feeHead("dep", short.deposit, "deposit"), width: 7.9, sort: state("dep"), ...(caps?.deposit ? { band: "cap-deposit", bandHead: capHead(caps.deposit) } : {}) }] : []),
    { id: "stocks", head: head("stock", short.stocks), width: 4.3, wrap: true, sort: state("stock"), ...dated },
    // the "?" the full table's exposure head has, after the second of its two heads, as the full table's fee "?" follows its second head
    { id: "currency", head: <HeldMark words={short.currency} mark={<HelpMark term={HELP_TERMS.exposure} about={t.help.exposure} />} />, width: 4.3, wrap: true, ...dated },
    // one head over the two past yields, what it is with its "?", and each column's years under it
    { id: "y3", head: t.yield.years3, over: pastOver, width: 4.9, ...dated },
    { id: "y5", head: t.yield.years5, over: pastOver, width: 4.9, ...dated },
    { id: "assets", head: head("assets", short.assets), width: 9.6, sort: state("assets"), ...dated },
  ];
  // the full table's one fee head over both figures: its "?" opens the two averages, then each fee's card that names the product
  const [savingsAverage, ...savingsCard] = feeMarkTerms("savings", view.id, wrappers);
  const [depositAverage, ...depositCard] = feeMarkTerms("deposit", view.id, wrappers);
  const fullFeeTerms = [defined(savingsAverage, "savingsAverage is set here"), defined(depositAverage, "depositAverage is set here"), ...savingsCard, ...depositCard];
  const columns: readonly ProductColumn[] = compact ? compactColumns : [
    { id: "name", head: head("name", by === "company" ? t.columns.track : t.columns.company, [t.columns.track, t.columns.company]), sort: state("name") },
    { id: "fund", head: t.columns.fund, width: 5.5 },
    {
      id: "fee",
      head: (
        <span className="flex flex-col">
          {/* the year of the average in muted words beside the head, the two heads that sort under them and the "?" after them: on the
              heads' line it covers no arrow and keeps its 44 px, and the raised heads keep every press on their own words and arrows */}
          <span className="inline-flex items-center gap-1">
            {t.columns.fee}
            <span className="font-normal">{average}</span>
          </span>
          <span className="flex flex-wrap gap-x-3">
            {head("fee", t.columns.feeSavings, undefined, undefined, true)}
            <span className="inline-flex items-start gap-1">
              {head("dep", t.columns.feeDeposits, undefined, undefined, true)}
              <HelpMark term={fullFeeTerms} about={t.help.fee} lead={childHelp?.text} rules={childHelp?.rules} tone={childHelp ? "caution" : undefined} />
            </span>
          </span>
        </span>
      ),
      width: 14,
      sort: state("fee", "dep"),
    },
    {
      id: "exposure",
      head: (
        <span className="inline-flex items-start gap-1">
          {head("stock", t.columns.exposure, undefined, periodNote, true)}
          <HelpMark term={HELP_TERMS.exposure} about={t.help.exposure} />
        </span>
      ),
      // a line for each share: its word, a 4 rem bar and its figure, at most "מניות ▬ 101%"
      width: 12.75,
      sort: state("stock"),
    },
    { id: "yield", head: pastHead(t.columns.yield, `${t.columns.beforeFees} · ${periodNote}`), width: 15.25 },
    {
      id: "assets",
      head: (
        <span className="inline-flex items-start gap-1">
          {head("assets", t.columns.assets, undefined, periodNote, true)}
          <HelpMark term={HELP_TERMS.assets} about={t.help.assets} />
        </span>
      ),
      // the date under the head is wider than the label, so the "?" stands far along the head: 10.75 rem keeps its 44 px inside the column,
      // clear of the arrow column's sticky head
      width: 10.75,
      sort: state("assets"),
    },
    { id: "open", head: <span className="sr-only">{t.columns.open}</span>, width: 4.5 },
  ];
  // A row's cells do not depend on the order or the filter, so they are built once per product and grouping: a sort or a search then
  // moves finished rows, and React draws none of them again (what keeps a click under 100 ms with 180 rows).
  const parts = useMemo(
    () =>
      new Map(
        view.tracks.map((x): readonly [number, { readonly phone: ReactNode; readonly cells: readonly ReactNode[] }] => {
          const notes: RowNotes = { isDefault: defaults?.includes(x.id) };
          return [
          x.id,
          {
            phone: foldRows === true && by === "company" ? <FoldedPhoneRow x={x} notes={notes} /> : <PhoneRow x={x} by={by} view={view} notes={notes} />,
            cells: compact ? [
              <CompactName x={x} notes={notes} />,
              <TrackFundId fundId={x.id} dataset={x.dataset} />,
              <span className="font-semibold"><FeeNum value={x.fee} size="cell" /></span>,
              ...(compact === "with-deposit" ? [<FeeNum value={x.deposit} size="cell" />] : []),
              // an exposure the track did not report says so as the full table does; a self-managed track has no yield of its own
              x.exposure?.stock ? <ShareNum value={x.exposure.stock} size="cell" wrap /> : <span className={mutedWord}>{t.assets.missing}</span>,
              x.exposure?.currency ? <ShareNum value={x.exposure.currency} size="cell" wrap /> : <span className={mutedWord}>{t.assets.missing}</span>,
              x.selfManaged ? <span className={mutedWord}>{emptyWords.none}</span> : <YieldFigure value={x.y3} track={x} years={3} size="cell" />,
              x.selfManaged ? <span className={mutedWord}>{emptyWords.none}</span> : <YieldFigure value={x.y5} track={x} years={5} size="cell" />,
              <AssetsFigure value={x.assets} />,
            ] : [
              <NameCell x={x} by={by} view={view} notes={notes} />,
              <TrackFundId fundId={x.id} dataset={x.dataset} />,
              <TrackFeeLines fee={x.fee} deposit={x.deposit} size="cell" />,
              x.exposure ? <ExposureCell value={x.exposure} size="cell" /> : <span className={mutedWord}>{t.assets.missing}</span>,
              <span className="flex flex-col gap-1">
                <Yields x={x} size="cell" />
              </span>,
              <AssetsFigure value={x.assets} />,
              <Link to={x.href} aria-label={gershayim(x.fullName)} className="inline-flex size-target items-center justify-center -my-2">
                <RowArrow />
              </Link>,
            ],
          },
          ];
        }),
      ),
    [view, by, defaults, compact, foldRows],
  );
  let left = limit;
  const tableGroups: ProductGroup[] = [];
  for (const g of groups) {
    // a folded group is its heading alone; an open one past the rows drawn so far waits for the rest
    const shut = !!fold && !fold.isOpen(g.key);
    if (!shut && left <= 0) continue;
    const drawn = shut ? [] : g.tracks.slice(0, left);
    left -= drawn.length;
    tableGroups.push({
      key: g.key,
      fold: fold && { open: !shut, onToggle: () => fold.toggle(g.key) },
      // a chosen kind is one list with no heading: the chip names it, and the count line holds its count and its fees
      heading: g.by === "kind" || fixed === true ? undefined : {
        title: g.companyId !== undefined && g.companyId !== "" ? (
          <TextLink tone="plain" to={companyPath(g.companyId)} className="inline-flex items-center min-h-target min-w-11 md:min-h-0 md:min-w-0 md:tap-area">
            <MixedName>{g.title}</MixedName>
          </TextLink>
        ) : (
          <MixedName>{g.title}</MixedName>
        ),
        line: <GroupLine g={g} />,
      },
      rows: drawn.map((x) => ({ key: String(x.id), ...defined(parts.get(x.id), "parts has an entry for x.id") })),
    });
  }
  return (
    <ProductTable
      stickyHead
      foldable
      dense={Boolean(compact)}
      columns={columns}
      groups={tableGroups}
      foot={(place) => (
        <>
          {foot && !compact && <div className={cx("py-3 border-t border-border", place === "phone" ? "px-4" : "px-3")}>{foot}</div>}
        </>
      )}
    />
  );
}
