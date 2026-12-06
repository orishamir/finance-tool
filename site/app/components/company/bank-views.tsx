// A bank's deposits and savings plans on its company page (components/company/template.tsx): one table each, built on the kit's ProductTable.
// The records the bank prints under one name and terms, differing only by the amount, are one row (lib/bank-table.ts). Deposits stand under
// their kind. What every row shares is said once over the table (kit SharedFacts); what only some rows have stays in them. Where every deposit
// has the same amount ranges, each range is a rate column, and "כמה מפקידים" keeps one lit and dims the others in place; where the ranges
// differ, each row lists its amounts as lines, as the deposits page does. A phone shows a row per deposit, its rates as small tiles.
import { Fragment, useId, useMemo, useState, type ReactNode, type ReactElement } from "react";
import { guidePath } from "../../lib/site-paths";
import { companyPage as w, r4catalogue as copy } from "../../copy";
import { kindGroups, lineAt, rangeKey, saidByStart, sharedBands, sharedFacts, tableRows, taxPerLinkage, type AmountBand, type Shared, type TableRow } from "../../lib/bank-table";
import { amountRangeText, breakText, depositLabels, exitsText, onlyAtExits, renewText, taxWord, termWords } from "../../lib/deposit-kind";
import { HELP_TERMS as DEPOSIT_TERMS } from "../../lib/deposit-browser";
import { numberOf, type SiteValue } from "../../lib/value";
import { IconAlert, IconFile } from "../icons";
import { Num, NumAfter, statedKnown } from "../provenance";
import { AmountRange, AnchorSpread, ChoiceChips, DateSpanText, Disclosure, GoLink, HelpMark, SegmentedControl, DoubtNote, FigureLines, LabelRow, LabelSheetHost, MixedName, PrintedQuotes, PrintedText, ProductPhoneRow, ProductTable, RowFoldButton, SharedFacts, Tag, When, cx, gershayim, type FoldMark, type ProductColumn, type ProductRow } from "../kit";
import type { ProductRowData } from "../decoder/institutions/types";
import type { DateSpan } from "../../lib/date-span";
import { asOfDay } from "../../lib/bank-table";
import { defined } from "@finance-tool/schema";

const muted = "text-sm text-muted-foreground";

const ALL = "all";
/** A rate column, as wide as its longest real content over every bank: a deposit's rate with its anchor and spread under it ("0.02%" over
 *  "פריים פחות 4.73") and its amount's head ("מ־100,000 ₪"); a savings plan's, whose rates and heads run wider ("100 עד 10,000 ₪"). */
const RATE_REM = { deposits: 8.5, savings: 9 } as const;

/** An amount band's range in plain words, for a chip (a control holds no figure that opens its own sheet; the column's head holds the sourced one). */
const rangeText = (b: AmountBand, fromOnly?: boolean): string => amountRangeText(numberOf(b.min), numberOf(b.max), fromOnly, b.edges);

/** A rate, its anchor and spread under it in the short form ("פריים פחות 4.73"); `inline`, after it on its line (a phone's list of amounts). */
function Rate({ p, inline }: { readonly p: ProductRowData; readonly inline?: boolean }): ReactElement {
  return (
    <span className={inline === true ? "inline-flex flex-wrap items-baseline justify-end gap-x-1.5" : "flex flex-col gap-0.5 leading-snug"}>
      <Num value={p.rate} size="cell" />
      <AnchorSpread variable={p.rateType === "variable"} anchor={p.anchor} spread={p.spread} look={inline === true ? "after" : "under"} />
    </span>
  );
}

const exitsOf = (p: ProductRowData): string => exitsText(p.exitPoints, p.conditions);
/** A row's exits: where the shared box says only that no deposit can be broken (not all have exits), a deposit with exits says too that its
 *  money comes out only at them, as the box says it when every deposit has exits ("אין אפשרות שבירה" alone read as locked money). */
const rowExits = (p: ProductRowData, shared: Shared): string =>
  shared.breakTerms && !shared.breakAtExits && onlyAtExits(p.breakTerms.penalty, p.exitPoints.exists) ? `${exitsOf(p)}. ${copy.onlyAtExits}.` : exitsOf(p);

/** A savings plan's term: its figure, or "ללא תקופה" where it has none. */
const PlanTerm = ({ p }: { readonly p: ProductRowData }): ReactElement => {
  const said = termWords(p.term);
  return said !== null && said !== "" ? <Num value={p.term} display={said} /> : <>{copy.term.none}</>;
};

function RateType({ p }: { readonly p: ProductRowData }): ReactElement {
  return <Tag tone="outline">{p.rateType === "variable" ? w.deposits.variable : w.deposits.fixed}</Tag>;
}

/** The row's first cell: the bank's name for the deposit and its kinds' labels, then a quiet line, "דגם 401/0 · צמוד למדד" (the designer's mocks: the period is the kind's heading and the name's). */
function NameCell({ row, known }: { readonly row: TableRow; readonly known: ReadonlySet<string> }): ReactElement {
  const p = defined(row.lines[0], "row.lines has a first item");
  const tags = p.variant.length > 0;
  const linked = p.linkage !== "none" ? copy.linkage[p.linkage] : null;
  return (
    <span className="flex flex-col items-start gap-0.5 whitespace-normal leading-snug">
      {row.lines.map((x) => (
        <span key={x.id} id={`product-${x.id}`} aria-hidden="true" className="anchor-target" />
      ))}
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">
          <MixedName>{p.name}</MixedName>
        </span>
        {tags && <LabelRow labels={depositLabels(p.variant, known, p.table)} />}
      </span>
      {(p.model !== null && p.model !== "" || linked) && (
        <span className="text-xs text-muted-foreground">
          {[
            p.model && (
              <Fragment key="model">
                {w.deposits.modelWord} <bdi dir="ltr" className="num-id">{p.model}</bdi>
              </Fragment>
            ),
            linked && <Fragment key="link">{linked}</Fragment>,
          ]
            .filter(Boolean)
            .flatMap((x, i) => (i > 0 ? [" · ", x] : [x]))}
        </span>
      )}
    </span>
  );
}

/**
 * Whether a row says that its rate's date is after the day the site read it (`copy.asOfAfterRead`). It does not: the row's own "בתוקף מ־"
 * date says when the rate holds, and a day between the read and that date changes no choice (design.md, "Say a catch only where it earns
 * it"). The tag's words and its place stay for a page that may need them.
 */
const SAYS_READ_BEFORE_DATE: boolean = false;

/**
 * The rest of what is known about one deposit, folded under its row: the bank's conditions, its other names, whatever about a break, a
 * renewal or the tax the shared box does not say, the bank's own words, a doubt, a late or stale date. Null when there is nothing.
 */
export function rowDetail(row: TableRow, shared: Shared, known: ReadonlySet<string>): { readonly body: ReactNode; readonly marks: readonly FoldMark[]; readonly label: string } | null {
  const p = defined(row.lines[0], "row.lines has a first item");
  const doubts = [...new Set(row.lines.map((x) => x.doubt).filter((x): x is string => Boolean(x)))];
  const late = SAYS_READ_BEFORE_DATE && row.lines.some((x) => x.asOfAfterRead);
  const note = Boolean(p.conditions) && !p.currentAccount && !shared.conditions;
  // a break in words carries its rules; the tax is a figure, which opens its own (D116)
  const extras: readonly { readonly key: string; readonly label: string; readonly value: ReactNode }[] = [
    ...(!shared.breakTerms ? [{ key: "break", label: copy.labels.breakTerms, value: statedKnown(breakText(p.breakTerms.penalty, p.exitPoints.exists), p.breakTerms.rules, known) }] : []),
    ...(!shared.autoRenew ? [{ key: "renew", label: copy.labels.autoRenew, value: renewText(p.autoRenew.value, p.autoRenew.maxRenewals) }] : []),
    ...(!shared.tax && !shared.taxByLinkage ? [{ key: "tax", label: copy.labels.tax, value: <Num value={p.taxBucket} display={taxWord(p.taxBucket.value)} /> }] : []),
  ];
  const quotes = !shared.breakQuotes ? p.breakTerms.quotes : [];
  if (!note && p.alsoCalled.length === 0 && extras.length === 0 && quotes.length === 0 && doubts.length === 0 && !late && !p.stale) return null;
  const caution = [...(doubts.length ? [w.deposits.marks.doubt] : []), ...(late ? [copy.asOfAfterRead] : []), ...(p.stale ? [w.deposits.marks.stale] : [])];
  const marks: readonly FoldMark[] = [
    ...(note ? [{ key: "note", icon: <IconFile size={16} />, label: w.deposits.marks.note }] : []),
    ...(caution.length ? [{ key: "caution", icon: <IconAlert size={16} className="text-caution" />, label: caution.join(", ") }] : []),
  ];
  const body = (
    <span className="flex flex-col items-start gap-1.5 text-sm max-w-measure">
      {note && (
        <span>
          <span className="text-muted-foreground">{copy.conditionsLead}</span> <PrintedText text={defined(p.conditions, "p.conditions is set here")} />
        </span>
      )}
      {p.alsoCalled.length > 0 && (
        <span className={cx(muted, "flex flex-wrap items-center gap-1.5")}>
          <span>{copy.alsoCalled}</span>
          {p.alsoCalled.map((n) => (
            <Tag key={n} wrap>
              <MixedName>{n}</MixedName>
            </Tag>
          ))}
        </span>
      )}
      {extras.map((x) => (
        <span key={x.key} className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span className="text-muted-foreground">{x.label}:</span> {x.value}
        </span>
      ))}
      {quotes.length > 0 && <BankWords quotes={quotes} />}
      {doubts.map((d) => (
        <DoubtNote key={d} text={d} />
      ))}
      {late && (
        <Tag tone="caution" icon={<IconAlert size={14} />}>
          {copy.asOfAfterRead}
        </Tag>
      )}
      {p.stale && (
        <span className="flex items-start gap-1.5 text-caution-foreground">
          <IconAlert size={16} className="text-caution shrink-0 mt-0.5" />
          <span>
            <When iso={p.snapshot} lead={copy.card.stale.before} />
            {copy.card.stale.after}
          </span>
        </span>
      )}
    </span>
  );
  return { body, marks, label: w.deposits.detail(gershayim(p.name)) };
}

/** "הבנק כותב: ״אין אפשרות שבירה״": the bank's own words about a break. */
function BankWords({ quotes }: { readonly quotes: readonly string[] }): ReactElement {
  return (
    <span className="flex flex-col gap-1">
      <span className="text-muted-foreground">{copy.breakDisclosure}</span>
      <PrintedQuotes quotes={quotes} />
    </span>
  );
}

/**
 * What every row of the table shares, said once (kit SharedFacts), in plain sentences (the designer's mocks): the facts no row tells apart
 * and the tax, and that the rate is no offer (a caution, in sight at every width). The words of a break and of "no offer" open the rules
 * they state, and the tax's figure its own (D116). What the rate figure is (nominal, yearly, before tax) is the "?" of the rate's head
 * from md, and stays here on a phone.
 */
function SharedBox({ products, shared, known, deposits, one }: { readonly products: readonly ProductRowData[]; readonly shared: Shared; readonly known: ReadonlySet<string>; readonly deposits: boolean; /** The table has one row: the box speaks of the one deposit or plan. */ readonly one: boolean }): ReactElement | null {
  const p = products[0];
  if (!p) return null;
  const say = w.deposits.say;
  // a set number of renewals is counted in words, as a row's fold counts it (`renewText`: "חידוש אוטומטי עד פעם אחת")
  const renew = p.autoRenew.value ? (p.autoRenew.maxRenewals !== null ? `${copy.labels.autoRenew} ${renewText(true, p.autoRenew.maxRenewals)}` : say.renew.yes) : say.renew.no;
  const brk = breakText(p.breakTerms.penalty, shared.breakAtExits);
  // what the rate figure is stands in the "?" of the rate's head from md (RateHead); a phone, with no heads, keeps it here. The break's
  // words open the rules every record shares (`Shared.breakRules`), stated only when they are shared
  const brkWords = statedKnown(brk, shared.breakRules ?? [], known);
  // a plan's term is a column while the plans differ in it; when they all share one it is said here, "ללא תקופה" as the column says it (a
  // deposit's table has no term column)
  const term = !deposits && shared.term ? <>{say.term} <PlanTerm p={p} />.</> : null;
  const firstParts = [term, shared.rateType ? say.rateType[p.rateType === "variable" ? "variable" : "fixed"] : null, shared.linkage && p.linkage === "none" ? say.unlinked[one ? (deposits ? "deposit" : "plan") : deposits ? "deposits" : "plans"] : null, shared.breakTerms && shared.autoRenew ? <>{brkWords}{say.and.mid}{renew}{say.and.end}</> : shared.breakTerms ? <>{brkWords}.</> : shared.autoRenew ? `${renew}.` : null, shared.exits ? say.exits(exitsOf(p)) : null].filter((x) => x !== null);
  const first = firstParts.length > 0 ? <>{firstParts.map((x, i) => <Fragment key={i}>{i > 0 && " "}{x}</Fragment>)}</> : null;
  const items: readonly { readonly key: string; readonly text: ReactNode; readonly className?: string }[] = [
    { key: "rate", text: say.rate, className: "md:hidden" },
    ...(first ? [{ key: "first", text: first }] : []),
    ...(shared.tax && taxWord(p.taxBucket.value) ? [{ key: "tax", text: <>{copy.labels.tax}: <Num value={p.taxBucket} display={taxWord(p.taxBucket.value)} /></> }] : []),
    ...(shared.taxByLinkage ? [{ key: "tax", text: <TaxByLinkage products={products} /> }] : []),
    ...(shared.conditions && p.conditions !== null && p.conditions !== "" ? [{ key: "conditions", text: <><span>{copy.conditionsLead}</span> <PrintedText text={p.conditions} /></> }] : []),
    { key: "offer", text: <>{copy.notAnOffer.before} {statedKnown(copy.notAnOffer.stated, ["BANK-13"], known)}{copy.notAnOffer.after}</> },
  ];
  const quotes = shared.breakTerms && shared.breakQuotes ? p.breakTerms.quotes : [];
  return (
    <SharedFacts
      plain
      title={one ? (deposits ? w.deposits.sharedDeposit : w.deposits.sharedPlan) : deposits ? w.deposits.sharedDeposits : w.deposits.sharedPlans}
      items={items}
      foot={
        quotes.length > 0 && (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
            <Disclosure look="link" label={copy.breakDisclosure} summaryClassName="text-sm">
              <PrintedQuotes quotes={quotes} />
            </Disclosure>
          </span>
        )
      }
    />
  );
}

/** A rate column's head, or the caption over the rate columns, with a "?" that opens what the figure is: over a deposits table, above the
 *  card of the published rate (the card of the deposits page's "?" beside its rate); over a savings-plans table, that sentence alone, since
 *  the card speaks of a deposit. */
function RateHead({ label, deposits }: { readonly label: string; readonly deposits: boolean }): ReactElement {
  const say = w.deposits.say;
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      {deposits ? <HelpMark term={[DEPOSIT_TERMS.rate]} about={w.deposits.cols.rate} lead={say.rate} /> : <HelpMark about={w.deposits.cols.rate} text={say.rate} />}
    </span>
  );
}

/** "מס על הריבית: בפיקדון לא צמוד, המס של ריבית לא צמודה; בפיקדון צמוד למדד, המס של ריבית צמודה. השיעורים בעמוד המדריך." */
function TaxByLinkage({ products }: { readonly products: readonly ProductRowData[] }): ReactElement {
  const each = taxPerLinkage(products) ?? [];
  return (
    <>
      {copy.labels.tax}:{" "}
      {each.map((p, i) => (
        <span key={p.linkage}>
          {i > 0 && "; "}
          {w.deposits.taxIn[p.linkage]}, <Num value={p.taxBucket} display={p.taxBucket.value === "linked_25" ? w.deposits.taxOf.linked : w.deposits.taxOf.unlinked} />
        </span>
      ))}
      . {w.deposits.taxRates}
    </>
  );
}

function PhoneRow({ row, shared, known, bands, amount, fromOnly, deposits }: { readonly row: TableRow; readonly shared: Shared; readonly known: ReadonlySet<string>; readonly bands: readonly AmountBand[] | null; readonly amount: string; readonly fromOnly: boolean; readonly deposits: boolean }): ReactElement {
  const p = defined(row.lines[0], "row.lines has a first item");
  const [open, setOpen] = useState(false);
  const detail = rowDetail(row, shared, known);
  const id = useId();
  // what the computer's columns say of this row and the shared box does not, in the columns' order
  const facts: readonly ReactNode[] = [
    ...(!deposits && !shared.term ? [<PlanTerm key="term" p={p} />] : []),
    ...(!shared.rateType ? [p.rateType === "variable" ? w.deposits.variable : w.deposits.fixed] : []),
    ...(!shared.exits ? [`${copy.labels.exits}: ${rowExits(p, shared)}`] : []),
  ];
  const tiles = bands
    ? bands.flatMap((b) => {
        const x = lineAt(row, b.key);
        return x ? [{ id: b.key, label: <AmountRange min={b.min} max={b.max} fromOnly={fromOnly} edges={b.edges} />, figure: <Rate p={x} inline />, dim: amount !== ALL && amount !== b.key }] : [];
      })
    : row.lines.map((x) => ({ id: x.id, label: <AmountRange min={x.amountMin} max={x.amountMax} edges={x.amountEdges} />, figure: <Rate p={x} inline /> }));
  return (
    <ProductPhoneRow stacked roomy>
      <span className="flex items-start justify-between gap-2">
        <NameCell row={row} known={known} />
        {detail && <RowFoldButton open={open} onToggle={() => setOpen(!open)} marks={detail.marks} label={detail.label} controls={id} className="shrink-0 -me-2" />}
      </span>
      {facts.length > 0 && (
        <span className={muted}>
          {facts.map((x, i) => (
            <Fragment key={i}>
              {i > 0 && " · "}
              {x}
            </Fragment>
          ))}
        </span>
      )}
      <FigureLines items={tiles} />
      {detail && open && (
        <div id={id} className="pt-1">
          {detail.body}
        </div>
      )}
    </ProductPhoneRow>
  );
}

/** What a table is built of: its rows, the facts every record shares (said once over the rows, and left out of each row and its fold), and
 *  the amount ranges every row shares (null when the rows' ranges differ). */
export function tableModel(products: readonly ProductRowData[]): { readonly rows: readonly TableRow[]; readonly shared: Shared; readonly bands: readonly AmountBand[] | null } {
  const rows = tableRows(products);
  return { rows, shared: sharedFacts(products), bands: sharedBands(rows) };
}

/** One bank's deposits or savings plans as one table. */
export function BankTable({ kind, products, known, asOf }: { readonly kind: "deposits" | "savings"; readonly products: readonly ProductRowData[]; readonly known: ReadonlySet<string>; /** The oldest and the newest as-of date of the table's records, for the line under the heading. */ readonly asOf: DateSpan<SiteValue> | null }): ReactElement {
  const { rows, shared, bands } = useMemo(() => tableModel(products), [products]);
  const deposits = kind === "deposits";
  const [amount, setAmount] = useState(ALL);
  // one amount for every row: no amount column, and no choice of amount
  const oneAmount = !bands || bands.length === 1;
  const amountColumn = !bands && new Set(products.map(rangeKey)).size > 1;
  const groups = deposits ? kindGroups(rows) : [{ kind: "", rows: [...rows].toSorted((a, b) => (numberOf(defined(a.lines[0], "a.lines has a first item").term) ?? 0) - (numberOf(defined(b.lines[0], "b.lines has a first item").term) ?? 0)) }];
  // ranges that follow one another with no gap and run on with no top are said by where each starts
  const fromOnly = !!bands && saidByStart(bands);
  const columns: readonly ProductColumn[] = [
    { id: "name", head: deposits ? w.deposits.cols.deposit : w.deposits.cols.plan },
    ...(!deposits && !shared.term ? [{ id: "term", head: copy.labels.term, width: 7 }] : []),
    ...(!shared.rateType ? [{ id: "rateType", head: copy.labels.rateType, width: 6.5 }] : []),
    ...(amountColumn ? [{ id: "amount", head: w.deposits.cols.amount, width: 10, wrap: true }] : []),
    ...(bands
      ? bands.map((b) => ({ id: `r:${b.key}`, head: <AmountRange min={b.min} max={b.max} fromOnly={fromOnly} edges={b.edges} />, band: w.deposits.cols.rateBand, bandHead: <RateHead label={w.deposits.cols.rateBand} deposits={deposits} />, width: RATE_REM[kind], dim: amount !== ALL && amount !== b.key }))
      : [{ id: "rate", head: <RateHead label={w.deposits.cols.rate} deposits={deposits} />, width: RATE_REM[kind] }]),
    ...(!shared.exits ? [{ id: "exits", head: copy.labels.exits, width: 9, wrap: true }] : []),
  ];
  const cellsOf = (row: TableRow, p: ProductRowData): readonly ReactNode[] => [
    <NameCell row={row} known={known} />,
    ...(!deposits && !shared.term ? [<PlanTerm p={p} />] : []),
    ...(!shared.rateType ? [<RateType p={p} />] : []),
    ...(amountColumn ? [<AmountRange min={p.amountMin} max={p.amountMax} edges={p.amountEdges} />] : []),
    ...(bands ? bands.map((b) => { const x = lineAt(row, b.key); return x ? <Rate p={x} /> : <span className={muted}>—</span>; }) : [<Rate p={p} />]),
    ...(!shared.exits ? [rowExits(p, shared)] : []),
  ];
  const tableRow = (row: TableRow): ProductRow => {
    const p = defined(row.lines[0], "row.lines has a first item");
    const many = !bands && row.lines.length > 1;
    const detail = rowDetail(row, shared, known);
    return {
      key: row.key,
      cells: cellsOf(row, p),
      ...(detail ? { detail } : {}),
      phone: <PhoneRow row={row} shared={shared} known={known} bands={bands} amount={amount} fromOnly={fromOnly} deposits={deposits} />,
      ...(many ? { lines: { columns: [...(amountColumn ? ["amount"] : []), "rate"], rows: row.lines.map((x) => ({ key: x.id, cells: [...(amountColumn ? [<AmountRange min={x.amountMin} max={x.amountMax} edges={x.amountEdges} />] : []), <Rate p={x} />] })) } } : {}),
    };
  };
  const countWords = (n: number): string => (deposits ? w.units.deposits : w.units.plans)(n);
  return (
    <LabelSheetHost>
      <div className="flex flex-col gap-4">
        <p className={muted}>
          {countWords(rows.length)}
          {asOf && (
            <>
              {" · "}
              <DateSpanText span={asOf} day={asOfDay} words={w.deposits.asOf} renderDate={(v, lead) => <NumAfter lead={lead} value={v} />} />
            </>
          )}
        </p>
        <SharedBox products={products} shared={shared} known={known} deposits={deposits} one={rows.length === 1} />
        {bands && !oneAmount && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium" id="amount-pick">
              {w.deposits.amount}
            </span>
            {/* joined from 640 px (the designer's mock); on a phone the chips wrap, the joined row being wider than the screen */}
            {bands.length <= 3 && (
              <div className="hidden sm:block">
                <SegmentedControl labelledBy="amount-pick" fit check={false} className="whitespace-nowrap" options={[{ value: ALL, label: w.deposits.allAmounts }, ...bands.map((b) => ({ value: b.key, label: rangeText(b, fromOnly) }))]} value={amount} onChange={setAmount} />
              </div>
            )}
            <div className={bands.length <= 3 ? "sm:hidden" : undefined}>
              <ChoiceChips ids={[ALL, ...bands.map((b) => b.key)]} labels={{ [ALL]: w.deposits.allAmounts, ...Object.fromEntries(bands.map((b) => [b.key, <bdi key={b.key}>{rangeText(b, fromOnly)}</bdi>])) }} value={amount} onChange={setAmount} ariaLabel={w.deposits.amount} />
            </div>
          </div>
        )}
        <ProductTable columns={columns} groups={groups.map((g) => ({ key: g.kind || "all", ...(g.kind ? { heading: { title: <MixedName>{g.kind}</MixedName>, line: countWords(g.rows.length) } } : {}), rows: g.rows.map(tableRow) }))} />
      </div>
    </LabelSheetHost>
  );
}

/** Under a bank product's table: the same product at every bank, and what it is and how its interest is taxed (its guide page). */
export function BankLinks({ wrapperId, wrapperName, compare }: { readonly wrapperId: string; readonly wrapperName: string; /** The page that sets this product side by side at every bank, when the site has one. */ readonly compare?: { readonly to: string; readonly label: string } }): ReactElement {
  return (
    <p className="flex flex-wrap gap-x-6">
      {compare && <GoLink to={compare.to}>{compare.label}</GoLink>}
      <GoLink to={guidePath(wrapperId)}>{w.deposits.whatIsTax(wrapperName)}</GoLink>
    </p>
  );
}
