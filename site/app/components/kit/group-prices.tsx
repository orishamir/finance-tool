// Group prices (D43): who pays less than the ordinary customer, stated beside a ranking and never in it. One sub-row per price, in three
// columns: who, what is cheaper, until when. Entries whose short words for what is cheaper are the same are one sub-row (the data check
// makes entries with the same prices share those words). On a house's own page the same rows also say where each one's words stand.
import type { FeesSnapshot } from "@finance-tool/schema";
import { Fragment, type ReactElement } from "react";
import { groupPrices as copy } from "../../copy";
import { cx } from "./cx";
import { HelpMark } from "./help-mark";
import { isPdfUrl, sourceHref, type CitedPlace } from "../../lib/sources";
import { DocLink } from "./doc-link";
import { TableCols } from "./table-cols";
import { MixedName } from "./name";
import { Term, type SheetPart } from "../provenance";
import { defined } from "@finance-tool/schema";

type Groups = NonNullable<FeesSnapshot["groups"]>;
export type GroupEntry = Groups["entries"][number];
type Source = GroupEntry["who_source"];
type Fee = GroupEntry["prices"][number]["fee"];

export interface GroupBlock {
  /** What is cheaper, in the entries' own short words. */
  readonly cheaper: string;
  entries: GroupEntry[];
  /** Every entry of the sub-row ends the same way: one "until when" for all. */
  sameEnd: boolean;
  /** The fees whose document names funds, over the sub-row's entries; `all` when every fee of the sub-row does. */
  funds: readonly Fee[] | "all";
}

const FEES: readonly Fee[] = ["trade_israel", "trade_abroad", "custody_israel", "custody_abroad"];
const ends = (e: GroupEntry): string => e.ends_short_he ?? e.ends_he;

const priced = (e: GroupEntry): boolean => e.prices.some((p) => p.value != null);

/**
 * The sub-rows, in the order the record lists its entries: one per short words for what is cheaper, a priced entry never with one not
 * priced (the data check fails such a pair, checkGroupWords).
 */
export function groupBlocks(entries: readonly GroupEntry[]): readonly GroupBlock[] {
  const out: GroupBlock[] = [];
  for (const e of entries) {
    const cheaper = e.cheaper_he ?? e.name_he;
    const b = out.find((x) => x.cheaper === cheaper && priced(defined(x.entries[0], "x.entries has a first item")) === priced(e));
    if (b) b.entries.push(e);
    else out.push({ cheaper, entries: [e], sameEnd: true, funds: "all" });
  }
  for (const b of out) {
    b.sameEnd = b.entries.every((e) => ends(e) === ends(defined(b.entries[0], "b.entries has a first item")));
    // a fee names funds when one of the documents behind the sub-row says the price is for funds too
    const fees = FEES.filter((f) => b.entries.some((e) => e.prices.some((x) => x.fee === f)));
    const named = fees.filter((f) => b.entries.some((e) => e.prices.some((x) => x.fee === f && x.names_fund)));
    b.funds = named.length === fees.length ? "all" : named;
  }
  return out;
}

/** "נוקב בקרנות רק בדמי הניהול": a pair of fees in both places is said once. */
function fundWords(named: readonly Fee[]): readonly string[] {
  const out: string[] = [];
  for (const base of ["trade", "custody"] as const) {
    const both = named.includes(`${base}_israel`) && named.includes(`${base}_abroad`);
    if (both) out.push(defined(copy.fees[base], "base is inside copy.fees"));
    else for (const f of named) if (f.startsWith(base)) out.push(defined(copy.fees[f], "f is inside copy.fees"));
  }
  return out;
}

function FundMark({ b }: { readonly b: GroupBlock }): ReactElement | null {
  if (b.funds === "all") return null;
  return <span className="block text-xs text-muted-foreground">{b.funds.length ? copy.fundsOnly(fundWords(b.funds)) : copy.noFund}</span>;
}

/** Where a sub-row's words stand: one link per page of a PDF, a sheet's rows as one, a web page once. */
function SourceLinks({ entries }: { readonly entries: readonly GroupEntry[] }): ReactElement {
  const all = entries.flatMap((e) => [e.who_source, e.ends_source, ...e.prices.map((x) => x.source)]).filter((s): s is Source => Boolean(s));
  const urls = [...new Set(all.map((s) => s.url))];
  const links = urls.flatMap((url) => {
    const here = all.filter((s) => s.url === url);
    const title = defined(here[0], "here has a first item").title;
    const rows = [...new Set(here.flatMap((s) => (s.row !== undefined && s.row !== 0 && !Number.isNaN(s.row) ? [s.row] : [])))].toSorted((x, y) => x - y);
    if (rows.length) return [{ href: sourceHref({ url }), title, word: `${title}, ${copy.atRows(rows)}` }];
    const pdf = isPdfUrl(url);
    const pages = pdf ? [...new Set(here.flatMap((s) => (s.page !== undefined && s.page !== 0 && !Number.isNaN(s.page) ? [s.page] : [])))].toSorted((x, y) => x - y) : [];
    // a web page is linked once, opening at the first quoted words found on it
    if (pages.length === 0) return [{ href: sourceHref(here.find((s) => (s as CitedPlace).fragment) ?? { url }), title, word: title }];
    return pages.map((n) => ({ href: sourceHref({ url, page: n }), title, word: `${title}, ${copy.atPage(n)}` }));
  });
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-0 text-xs">
      <span className="text-muted-foreground">{copy.sources}</span>
      {links.map((l) => (
        <DocLink key={`${l.href}-${l.word}`} href={l.href}>
          {l.word}
        </DocLink>
      ))}
    </span>
  );
}

/** An entry's full words, each with the document it stands in: who the price is for, and until when and on what conditions. */
export const fullWords = (e: GroupEntry): readonly SheetPart[] => [
  { head: copy.colWho, text: e.who_he, doc: { href: sourceHref(e.who_source), title: e.who_source.title } },
  { head: copy.colEnds, text: e.ends_he, ...(e.ends_source ? { doc: { href: sourceHref(e.ends_source), title: e.ends_source.title } } : {}) },
];

/** Who a group is, in its short words; on a house's own page the words open the entry's full words, conditions and dates among them. */
function Who({ e, full }: { readonly e: GroupEntry; readonly full?: boolean }): ReactElement {
  const short = e.who_short_he ?? e.name_he;
  if (!(full === true)) return <MixedName>{short}</MixedName>;
  return (
    <Term id={[]} name={short} parts={fullWords(e)}>
      <MixedName>{short}</MixedName>
    </Term>
  );
}

/**
 * The sub-rows as a table with three heads. A sub-row of several groups gives each group its own line of who and until when, beside
 * one "what is cheaper" (one "until when" too when they all end alike). `sources`: a line under each sub-row with where its words stand
 * (a house's own page), and who a group is opens the entry's full words. What "names no fund" means, when a sub-row carries it, is a note under the rows, or with `headHelp` a "?" beside
 * "מה זול יותר", whose cells it explains (a house's own page).
 */
export function GroupPriceRows({ entries, sources, className, headHelp }: { readonly entries: readonly GroupEntry[]; readonly sources?: boolean; readonly className?: string; /** What "names no fund" means as a "?" beside the head of the cells that say it, instead of a note under the rows. */ readonly headHelp?: boolean }): ReactElement {
  const blocks = groupBlocks(entries);
  const marked = blocks.some((b) => b.funds !== "all");
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      {/* three columns on a phone too: the cells keep a narrower padding than a list's */}
      <table className="tbl text-sm [&_td]:px-2 [&_th]:px-2 md:[&_td]:px-3 md:[&_th]:px-3">
        <TableCols widths={[{ pc: "32%", phone: "31%" }, { pc: "40%", phone: "39%" }, "auto"]} />
        <thead>
          <tr>
            <th scope="col">{copy.colWho}</th>
            <th scope="col">
              {marked && headHelp === true ? (
                <span className="inline-flex items-center gap-1">
                  {copy.colCheaper}
                  <HelpMark about={copy.colCheaper} text={copy.noFundNote} />
                </span>
              ) : (
                copy.colCheaper
              )}
            </th>
            <th scope="col">{copy.colEnds}</th>
          </tr>
        </thead>
        <tbody>
          {blocks.map((b) => (
            <Fragment key={b.cheaper}>
              {b.entries.map((e, i) => {
                // the lines of one sub-row are ruled once, under the last; a cell that spans them keeps its own rule
                const own = cx(i < b.entries.length - 1 || sources === true ? "border-b-0 pb-1" : undefined, i > 0 && "pt-1");
                return (
                  <tr key={e.name_he}>
                    {/* a group's words wrap in the narrow column, opening its full words or not */}
                    <td className={cx("[overflow-wrap:anywhere] [&_.term]:whitespace-normal", own)}>
                      <Who e={e} full={sources} />
                      {sources && e.who_short_he && e.who_short_he !== e.name_he && <span className="block text-xs text-muted-foreground"><MixedName>{e.name_he}</MixedName></span>}
                    </td>
                    {i === 0 && (
                      <td rowSpan={b.entries.length} className={cx("[overflow-wrap:anywhere]", sources && "border-b-0")}>
                        <MixedName>{b.cheaper}</MixedName>
                        <FundMark b={b} />
                      </td>
                    )}
                    {(!b.sameEnd || i === 0) && (
                      <td rowSpan={b.sameEnd ? b.entries.length : undefined} className={cx("[overflow-wrap:anywhere]", b.sameEnd ? sources && "border-b-0" : own)}>
                        <MixedName>{ends(e)}</MixedName>
                      </td>
                    )}
                  </tr>
                );
              })}
              {sources && (
                <tr>
                  <td colSpan={3} className="pt-0">
                    <SourceLinks entries={b.entries} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      {marked && !(headHelp === true) && <p className="text-xs text-muted-foreground max-w-measure">{copy.noFundNote}</p>}
    </div>
  );
}
