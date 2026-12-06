// A bank's or broker's securities account (design-system 8.7), as the company page shows its other products:
// the price list as the account's name and quiet line, then parts with a heading
// each: the fees, under who the prices are for, as the house's terms where its latest list fills a deal (company-terms.tsx), else
// every line of the price list as the table of products, grouped by kind (one row per line, one under the next on a phone); what can be
// bought there, the advertising against the documents, the group prices, and the minimum and the supervisor as the kit's fact cards; the
// product's document entries and the two links last.
// Its missing form is one card: the reason, the price list's page, the comparison.
import { CircleDashed } from "lucide-react";
import { Suspense, use, useId, useMemo, useState, type ReactNode, type ReactElement } from "react";
import type { AdvertisingEntry, FeesSnapshot } from "@finance-tool/schema";
import { groupPrices as groupWords, invest as investCopy, provenance as provenanceCopy, r4catalogue as copy, guideBlocks } from "../../../copy";

import { housePath, ownAccountPath } from "../../../lib/site-paths";
import { IconAlert } from "../../icons";
import { IdRef, Num, NumAfter, Ruled, RuleTitleRow } from "../../provenance";
import { ToolBoundary } from "../../tool-boundary";
import type { HouseTermsData } from "../../../lib/fee-page-data";
import { TERMS_MARK, loadTermsCode, termsCode } from "./terms-code";
import { Card, ClaimList, DocLink, GoLink, GroupPriceRows, HelpMark, HouseAverageLine, LeftOutLine, MixedName, RowList, TariffDate, KeyValueList, LinkButton, LongestCase, ProductPhoneRow, ProductTable, ProductFigures, Section, SegmentedControl, Sentence, Tag, cx, gershayim, type KeyValueItem, type ProductColumn, When } from "../../kit";
import type { SiteValue } from "../../../lib/value";
import { distributionRuleIds, type AccountFees, type AvailabilityRow, type InstitutionKind, type TariffHead, type TariffLineRow } from "./types";
import { isPdfUrl, withoutCodes, type CitedPlace } from "../../../lib/sources";
import { wholeSum } from "../../../lib/format";
import { accountSectionIds, feeKindName, feeKindOf, feeKinds } from "./sections";
import { defined } from "@finance-tool/schema";

/** What a kind of fee is charged on, in the guides' words ("מכל המרה של שקלים למטבע זר או חזרה"). */
const baseDesc = (b: string): string | null => (guideBlocks.fees as Record<string, { readonly base?: string }>)[b]?.base ?? null;
const classWord = (c: string): string | null => (copy.instrumentClasses as Readonly<Record<string, string>>)[c] ?? null;
const classWords = (classes: readonly string[]): string => classes.map(classWord).filter((x): x is string => Boolean(x)).join(", ");

/** What a custody maximum applies to, in words, linked to the document that says it where that is not the one the maximum quotes. */
function ScopeWords({ scope }: { readonly scope: NonNullable<TariffLineRow["maxScope"]> }): ReactElement {
  const words = copy.card.maxScope[scope.per];
  return scope.where ? (
    <DocLink source={scope.where} look="inline">
      {words}
    </DocLink>
  ) : (
    <>{words}</>
  );
}

/** A bound's word after its amount: a trade's bounds are each trade's, a monthly one says so, a custody maximum says what it applies to; an unknown bound ("לא ידוע") has none. */
const boundWord = (l: TariffLineRow, v: SiteValue, side: "min" | "max"): ReactNode =>
  v.value === null ? null : side === "max" && l.maxScope ? <ScopeWords scope={l.maxScope} /> : l.base === "trade" || /per_trade$/.test(v.unit) ? copy.card.perTrade : /per_month$/.test(v.unit) ? copy.card.period.month : null;
/** The price's word: its period, or "להעברה" for a fee per transfer, "למניה" for a price per share. */
const priceWord = (l: TariffLineRow) => (l.period ? copy.card.period[l.period] : /per_transfer$/.test(l.rate.unit) ? copy.card.perTransfer : /per_share$/.test(l.rate.unit) ? copy.card.perShare : null);

/** The page of a PDF the line stands on; a web page has none. */
const pdfPage = (w: NonNullable<TariffLineRow["where"]>) => (isPdfUrl(w.url) && !w.url.includes("#") ? w.page : undefined);

/** Where a fact stands, in full: the price list and its page, or another document by its name (D57). */
function WhereLink({ w }: { readonly w: NonNullable<TariffLineRow["where"]> }): ReactElement {
  const page = pdfPage(w);
  return (
    <DocLink source={w} className="text-xs">
      {w.tariff ? copy.card.whereTariff(page) : copy.card.whereOther(gershayim(withoutCodes(w.title)), page)}
    </DocLink>
  );
}

/**
 * The same in the table's own column, short: "עמוד 30 ↗" (the page is the link, as a fund's number is). A line from a document
 * other than the price list says so under the link, and the link opens that document; its long title stays out of the row.
 */
function WhereCell({ w }: { readonly w: TariffLineRow["where"] }): ReactElement {
  if (!w) return <span className="text-sm text-muted-foreground">—</span>;
  const page = pdfPage(w);
  const link = (
    <DocLink source={w} className="text-sm -my-2.5">
      {page !== undefined && page !== 0 && !Number.isNaN(page) ? copy.card.page(page) : w.tariff ? copy.card.inTariff : copy.card.otherDoc}
    </DocLink>
  );
  if (w.tariff || !(page !== undefined && page !== 0 && !Number.isNaN(page))) return link;
  return (
    <span className="flex flex-col items-start">
      {link}
      <span className="text-xs text-muted-foreground whitespace-nowrap">{copy.card.otherDoc}</span>
    </span>
  );
}

/** An amount and its quiet word after it ("0.15% לרבעון", "27.00 ₪ לפעולה"): the kit's figure-and-word, one of it. */
const figure = (id: string, value: SiteValue, word: string | null, inline?: boolean): ReactElement => <ProductFigures inline={inline} items={[{ id, figure: <Num value={value} size="cell" />, word }]} />;

/** The kinds whose bounds matter: a percentage of a trade, a holding or a conversion with no printed bound charges none, and says so; the other kinds have none to print. */
const bounded = (l: TariffLineRow): boolean => /^pct_/.test(l.rate.unit) && (l.base === "trade" || l.base === "custody" || l.base === "fx");

/**
 * A bound's figures, each with its word, `lead` before the first (a phone's "מקסימום"). A custody line that prints a maximum on each
 * security and one on the whole deposit has one maximum with two scopes: the deposit's follows, "·" before it, so it never reads as a
 * figure of its own.
 */
const boundItems = (l: TariffLineRow, side: "min" | "max", v: SiteValue, lead?: ReactNode) => [
  {
    id: side,
    figure: (
      <>
        {lead}
        <Num value={v} size="cell" />
      </>
    ),
    word: boundWord(l, v, side),
  },
  ...(side === "max" && l.maxDeposit
    ? [
        {
          id: "maxDeposit",
          figure: (
            <>
              <span className="text-muted-foreground">·</span>
              <Num value={l.maxDeposit} size="cell" />
            </>
          ),
          word: copy.card.maxScope.deposit,
        },
      ]
    : []),
];

/** A bound in the table, under its column's head: its figures one under the other. */
export function Bound({ l, side }: { readonly l: TariffLineRow; readonly side: "min" | "max" }): ReactElement {
  const v = l[side];
  if (v) return <ProductFigures items={boundItems(l, side, v)} />;
  return <span className="text-sm text-muted-foreground">{bounded(l) ? copy.card.noBound[side] : "—"}</span>;
}

/** The open questions a line's price rests on (data-schema §3.6), each by its title, opening its card: a quiet line under the line's prices,
 *  led by the words that say what its chips are, in the table and on a phone alike. */
function QuestionsLine({ ids }: { readonly ids: readonly string[] }): ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">{provenanceCopy.idRef.question}:</span>
      {ids.map((q) => (
        <IdRef key={q} id={q} titled />
      ))}
    </span>
  );
}

/** A flat price for a small conversion or order (F-12, F-13), its amount first as every price's: "3.30 $ להמרה של עד 99 $"; nothing where the line has none. */
function FlatFigure({ l, inline }: { readonly l: TariffLineRow; readonly inline?: boolean }): ReactElement | null {
  if (!l.flat) return null;
  const word = (
    <>
      {copy.card.flatUpTo[l.base === "fx" ? "fx" : "trade"]} <Num value={l.flat.upTo} display={wholeSum(l.flat.upTo.unit)} />
    </>
  );
  return <ProductFigures inline={inline} items={[{ id: "flat", figure: <Num value={l.flat.amount} size="cell" />, word }]} />;
}

/**
 * A bound on a phone, where no head names it: "מינימום 27.00 ₪ לפעולה", its word held to its first figure; a second scope of a maximum
 * wraps whole after it. Nothing where the kind has none.
 */
export function PhoneBound({ l, side }: { readonly l: TariffLineRow; readonly side: "min" | "max" }): ReactElement | null {
  const v = l[side];
  if (!v) return bounded(l) ? <span className="text-muted-foreground">{copy.card.noBound[side]}</span> : null;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
      <ProductFigures inline items={boundItems(l, side, v, <span className="text-muted-foreground">{copy.card.bounds[side]}</span>)} />
    </span>
  );
}

/** A fee on the account itself (a monthly fee, a transfer out) is charged on no kind of security: these words say on what. */
const onAccount = copy.card.onAccount as Readonly<Record<string, string>>;

/** What the line is charged on: the kinds of securities, a conversion between two foreign currencies, or the account itself. */
function coversText(l: TariffLineRow): string {
  if (l.fxToFx) return copy.card.fxToFx;
  if (onAccount[l.base] !== undefined && onAccount[l.base] !== "") return defined(onAccount[l.base], "l.base is inside onAccount");
  return classWords(l.classes) || (baseDesc(l.base) ?? "");
}

/** The row's first cell: what it is charged on with its channel as a label (a kind is a label, design-system 11), the plan it belongs to, and the conversion spread. */
function Covers({ l, phone, noChannel }: { readonly l: TariffLineRow; /** On a phone the spread comes after the price. */ readonly phone?: boolean; /** The line's price is the same in every channel: no channel's name. */ readonly noChannel?: boolean }): ReactElement {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <MixedName>{coversText(l)}</MixedName>
      {/* one quiet line under the name (the designer's mock): the channel, the plan's own name (it tells two lines of one fee apart: a fixed and
          a tiered price, a standing order, a redemption), and the conversion spread */}
      {((l.channel && !(noChannel === true)) || l.band !== null && l.band !== "" || (!(phone === true) && l.spread)) && (
        <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {[
            l.channel && !(noChannel === true) ? <span key="ch">{copy.card.channel[l.channel]}</span> : null,
            // a Hebrew line even where the plan's name opens in English ("IBKR Pro - Fixed: בורסת תל אביב")
            l.band !== null && l.band !== "" ? <bdi key="band" dir="rtl">{gershayim(l.band)}</bdi> : null,
            !(phone === true) && l.spread ? <Spread key="spread" l={l} /> : null,
          ]
            .filter(Boolean)
            .flatMap((x, i) => (i > 0 ? [" · ", x] : [x]))}
        </span>
      )}
    </span>
  );
}

/** A conversion's spread: up to its printed ceiling, or not limited by the documents (D56: never zero). */
function Spread({ l }: { readonly l: TariffLineRow }): ReactElement | null {
  if (!l.spread) return null;
  return (
    <span>
      {l.spread === "not_limited" ? (
        copy.card.spreadNotLimited
      ) : (
        <>
          {copy.card.spreadUpTo} <Num value={l.spread} />
        </>
      )}
    </span>
  );
}

type Channel = "direct" | "branch";

/** Two lines of one fee that differ only by where the order is given. */
const channelKey = (l: TariffLineRow): string => JSON.stringify([l.base, l.classes, l.band, l.fxToFx, l.distribution, l.period]);
const sameValue = (a: SiteValue | null, b: SiteValue | null): boolean => (a?.value ?? null) === (b?.value ?? null) && (a?.unit ?? null) === (b?.unit ?? null);
const samePrice = (a: TariffLineRow, b: TariffLineRow): boolean => sameValue(a.rate, b.rate) && sameValue(a.min, b.min) && sameValue(a.max, b.max) && sameValue(a.flat?.amount ?? null, b.flat?.amount ?? null) && sameValue(a.flat?.upTo ?? null, b.flat?.upTo ?? null);

/**
 * The lines as the table's rows: a fee the price list prices once for the direct channels and once at a branch is one row, holding both,
 * where the line of the channel chosen shows (its numbers change in place; the other rows stay); one priced alike in both is one row with
 * no channel's name. Every other line is a row of its own, in the price list's order.
 */
function channelRows(lines: readonly TariffLineRow[]): readonly { readonly key: string; readonly line: TariffLineRow; readonly pair: Readonly<Record<Channel, TariffLineRow>> | null; readonly same: boolean }[] {
  const by = new Map<string, readonly TariffLineRow[]>();
  for (const l of lines) if (l.channel) by.set(channelKey(l), [...(by.get(channelKey(l)) ?? []), l]);
  const out: { readonly key: string; readonly line: TariffLineRow; readonly pair: Readonly<Record<Channel, TariffLineRow>> | null; readonly same: boolean }[] = [];
  const done = new Set<string>();
  for (const l of lines) {
    const group = l.channel ? defined(by.get(channelKey(l)), "by has an entry for channelKey(l)") : null;
    const direct = group?.filter((x) => x.channel === "direct") ?? [];
    const branch = group?.filter((x) => x.channel === "branch") ?? [];
    if (group && group.length === 2 && direct.length === 1 && branch.length === 1) {
      if (done.has(channelKey(l))) continue;
      done.add(channelKey(l));
      const pair = { direct: defined(direct[0], "direct has a first item"), branch: defined(branch[0], "branch has a first item") };
      out.push({ key: `${pair.direct.id}|${pair.branch.id}`, line: pair.direct, pair, same: samePrice(pair.direct, pair.branch) });
    } else out.push({ key: l.id, line: l, pair: null, same: false });
  }
  return out;
}

/** Whether the price list prices some fee differently by channel: then the switch is shown. */
export const pricedByChannel = (lines: readonly TariffLineRow[]): boolean => channelRows(lines).some((r) => r.pair && !r.same);

/**
 * Every line of the price list as the site's table of products,
 * grouped by kind under a strip with the fee's name, so a row says only what sets it apart: what it is charged on, the channel, the plan.
 * Where each line stands is its own short column ("עמוד 30 ↗"). On a phone the strips stay, each line is one row, and the link ends the price's line.
 */
function FeeTable({ lines, channel, kind, average }: { readonly lines: readonly TariffLineRow[]; /** Where the order is given: a fee the price list prices by channel shows that channel's line. */ readonly channel: Channel; readonly kind: InstitutionKind; /** The line's average charged, with the house's name and the period (F-122). */ readonly average: (l: TariffLineRow) => ReactNode }): ReactElement {
  const columns: readonly ProductColumn[] = [
    { id: "covers", head: copy.card.cols.covers },
    { id: "price", head: copy.card.cols.price, width: 8.5 },
    { id: "min", head: copy.card.bounds.min, width: 9.5 },
    { id: "max", head: copy.card.bounds.max, width: 10.5 },
    { id: "where", head: copy.card.cols.where, width: 7 },
  ];
  const kinds = feeKinds(lines);
  return (
    <ProductTable
      columns={columns}
      groups={kinds.map((k) => ({
        key: k,
        heading:
          k === "distribution" ? { title: <DistributionName kind={kind} />, ...(kind === "bank" ? { line: copy.card.distribution.chargeable } : {}) } : { title: feeKindName(k) },
        rows: channelRows(lines.filter((l) => feeKindOf(l) === k)).map((r) => {
          // a fee priced by channel shows the chosen channel's line, laid over the other's room: switching changes its numbers, never a height
          const held = (f: (l: TariffLineRow) => ReactNode) => (r.pair && !r.same ? <LongestCase cases={[f(r.pair.direct), f(r.pair.branch)]}>{f(r.pair[channel])}</LongestCase> : f(r.pair ? r.pair[channel] : r.line));
          const cells = [held((l) => <Covers l={l} noChannel={r.same} />), held((l) => figure("price", l.rate, priceWord(l))), held((l) => <Bound l={l} side="min" />), held((l) => <Bound l={l} side="max" />), held((l) => <WhereCell w={l.where} />)];
          // a flat price for a small order or conversion is the row's second line: its price across the price and bound columns, its own place in the documents;
          // what the house charged on average for the kind (F-122) is a quiet line under them, across the same columns
          const flat = r.pair ? Boolean(r.pair.direct.flat || r.pair.branch.flat) : Boolean(r.line.flat);
          const averaged = (r.pair ? r.pair[channel] : r.line).average;
          const questions = (r.pair ? r.pair[channel] : r.line).questions;
          const extra = [
            ...(flat ? [{ key: "flat", cells: [held((l) => <FlatFigure l={l} />), null, null, held((l) => (l.flat ? <WhereCell w={l.flat.where} /> : null))], spans: [3, 1, 1, 1] }] : []),
            ...(questions ? [{ key: "questions", cells: [<QuestionsLine key="questions" ids={questions} />], spans: [4] }] : []),
            ...(averaged ? [{ key: "average", cells: [average(r.pair ? r.pair[channel] : r.line)], spans: [4] }] : []),
          ];
          const lines = extra.length ? { columns: ["price", "min", "max", "where"], rows: [{ key: "rate", cells: cells.slice(1) }, ...extra] } : undefined;
          return {
            key: r.key,
            cells,
            ...(lines ? { lines } : {}),
            phone: <ProductPhoneRow stacked>{held((l) => <PhoneFee l={l} same={r.same} average={average} />)}</ProductPhoneRow>,
          };
        }),
      }))}
    />
  );
}

/** A fee's lines on a phone: what it is charged on, the price with where it stands at the line's end, as the table's column ("עמוד 30 ↗"); the
 *  two bounds on the next line (each keeps its words whole, and no bound drops alone); a flat price for a small order or conversion with
 *  where it stands; a conversion's spread. */
function PhoneFee({ l, same, average }: { readonly l: TariffLineRow; readonly same: boolean; readonly average: (l: TariffLineRow) => ReactNode }): ReactElement {
  return (
    <span className="flex flex-col gap-1">
      <Covers l={l} phone noChannel={same} />
      <span className="flex items-center justify-between gap-3">
        {figure("price", l.rate, priceWord(l), true)}
        {l.where && <WhereCell w={l.where} />}
      </span>
      {(l.min || l.max || bounded(l)) && (
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <PhoneBound l={l} side="min" />
          <PhoneBound l={l} side="max" />
        </span>
      )}
      {/* a flat price for a small order or conversion, with where it stands at the line's end, as the price's line */}
      {l.flat && (
        <span className="flex flex-wrap items-center justify-between gap-x-3">
          <FlatFigure l={l} inline />
          {l.flat.where && <WhereCell w={l.flat.where} />}
        </span>
      )}
      <Spread l={l} />
      {l.questions && <QuestionsLine ids={l.questions} />}
      {average(l)}
    </span>
  );
}

/** Whether a price list's title names its house already: its first two words ("בנק לאומי" in "… - בנק לאומי"). */
const namesHouse = (title: string, house: string): boolean => title.includes(house.split(/\s+/).slice(0, 2).join(" "));

/** Where a can-buy row stands, as a `WhereLink`'s place. */
const placeOf = (a: AvailabilityRow) => ({ url: a.source.url, title: a.source.title, ...(a.source.page !== undefined && a.source.page !== 0 && !Number.isNaN(a.source.page) ? { page: a.source.page } : {}), ...((a.source as CitedPlace).fragment ? { fragment: (a.source as CitedPlace).fragment } : {}), tariff: false });

/**
 * What can be bought at the house, as its own documents say, with the reason where they leave it open: one row per kind between hairlines,
 * its state as a chip first. Where one document says it all, it is named once under the list (the designer's mock); else under each row.
 */
function CanBuy({ rows }: { readonly rows: readonly AvailabilityRow[] }): ReactElement | null {
  if (rows.length === 0) return null;
  // one document and page for every row, whatever words its link would light (a text fragment)
  const one = new Set(rows.map((a) => `${a.source.url}|${a.source.title}|${a.source.page ?? ""}`)).size === 1;
  return (
    <Section level="card" heading="h3" id={accountSectionIds.canBuy} title={copy.card.canBuy.title}>
      <div className="flex flex-col gap-1">
        <RowList plain>
          {rows.map((a) => (
            <li key={a.classes.join()} className="flex flex-col items-start gap-1 px-1 py-2.5">
              <span className="flex flex-wrap items-center gap-2.5">
                {/* where the record names the rule that settles it, the state's word opens the rule's card (D105, D116) */}
                <Tag tone={a.state === "yes" ? "positive" : a.state === "no" ? "blocked" : "caution"}>
                  <Ruled id={a.rules ?? []} name={classWords(a.classes)}>
                    {copy.card.canBuy.state[a.state]}
                  </Ruled>
                </Tag>
                <MixedName>{classWords(a.classes)}</MixedName>
              </span>
              {a.reason && <span className="text-sm text-muted-foreground max-w-measure">{a.reason}</span>}
              {!one && <WhereLink w={placeOf(a)} />}
            </li>
          ))}
        </RowList>
        {one && (
          <span className="inline-flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
            {copy.card.canBuyFrom} <WhereLink w={placeOf(defined(rows[0], "rows has a first item"))} />
          </span>
        )}
      </div>
    </Section>
  );
}

/** What the house's advertising says against its binding documents (D57): both sides with their sources. */
function Claims({ entries }: { readonly entries: readonly AdvertisingEntry[] }): ReactElement | null {
  if (entries.length === 0) return null;
  return (
    <Section level="card" heading="h3" id={accountSectionIds.claims} title={copy.card.claims.title} lead={copy.card.claims.lead}>
      <Card pad="snug">
        <ClaimList entries={entries} />
      </Card>
    </Section>
  );
}

/** Group prices and offers, beside the comparison and never in it (D43): the sub-rows with where each stands, or why there are none. */
function Groups({ groups }: { readonly groups: FeesSnapshot["groups"] | null }): ReactElement | null {
  if (!groups) return null;
  if (groups.state !== "prices") return <Section level="card" heading="h3" id={accountSectionIds.groups} title={copy.card.groupsTitle} lead={groupWords.states[groups.state]}>{null}</Section>;
  return (
    <FigureScope>
      <Section level="card" heading="h3" id={accountSectionIds.groups} title={copy.card.groupsTitle} lead={copy.card.groupsLead}>
        <Card pad="snug">
          <GroupPriceRows entries={groups.entries} sources headHelp />
        </Card>
      </Section>
    </FigureScope>
  );
}

/**
 * One part of the card as the place its figures are opened from (`opensAround`): a figure's sheet leaves out the rules its own part opens,
 * and keeps those only another part of the card opens. No layout of its own.
 */
function FigureScope({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <div data-opens-scope className="contents">
      {children}
    </div>
  );
}

/** The minimum to open an account and who supervises the house, as two cards side by side; then what protects the money, as a list. */
function Facts({ tariff }: { readonly tariff: TariffHead }): ReactElement {
  const regulator = tariff.regulator === "foreign" ? (tariff.foreignRegulator ?? "") : copy.regulators[tariff.regulator];
  const items: readonly KeyValueItem[] = [
    {
      id: "minimum",
      label: copy.card.minimum,
      value: tariff.minimum ? <Num value={tariff.minimum} /> : <span className="text-muted-foreground">{copy.card.minimumNone}</span>,
    },
    {
      id: "regulator",
      label: copy.card.regulator,
      value: <MixedName>{regulator}</MixedName>,
      tag: tariff.tase ? <Tag>{copy.card.tase}</Tag> : undefined,
      // the words name what the rules say: the notice a provider gives before it changes its fees (D116)
      footer: tariff.notice.length > 0 ? <p className="text-sm text-muted-foreground"><Ruled id={tariff.notice}>{copy.card.notice}</Ruled></p> : undefined,
    },
  ];
  return (
    <FigureScope>
    <Section level="card" heading="h3" id={accountSectionIds.facts} title={copy.card.factsTitle}>
      <KeyValueList items={items} />
      {tariff.protection.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">{copy.card.protectionDisclosure}</h4>
          {/* each row is the rule itself: its title is the link to its card (D101), between hairlines */}
          <RowList plain>
            {tariff.protection.map((r) => (
              <li key={r.id} className="px-1">
                <RuleTitleRow id={r.id} className="max-w-measure" />
              </li>
            ))}
          </RowList>
        </div>
      )}
    </Section>
    </FigureScope>
  );
}

/**
 * The distribution fee's strip: its name, and beside it a "?" that says who pays it, from the regulations (MF-24), with the chip of the
 * rules: not a charge the account's price list adds. At a bank, that it may charge the reader without an agreement (MF-26) is the strip's
 * weak line, in sight (a caution), so the "?" doesn't say it again; its chip still opens MF-26.
 */
function DistributionName({ kind }: { readonly kind: InstitutionKind }): ReactElement {
  const d = copy.card.distribution;
  return (
    <span className="inline-flex items-center gap-1">
      {d.name}
      {/* positioned, so where the strip's weak line wraps under the name (a phone) the mark lies over it and keeps its 44 px */}
      <span className="relative inline-flex">
        <HelpMark about={d.name} text={d.who(kind === "bank" ? d.toBank : d.toBroker)} rules={distributionRuleIds(kind)} />
      </span>
    </span>
  );
}

/**
 * One bar over the fees: who these prices are for, and, over the price list's table where it prices a fee by channel (`channels`), where
 * the order is given; a house's terms say a price by channel in its fee's cases.
 */
function FeeBar({ priceFor, channels }: { readonly priceFor: string | null; readonly channels: { readonly channel: Channel; readonly onChannel: (c: Channel) => void } | null }): ReactElement | null {
  if (!(priceFor !== null && priceFor !== "") && !channels) return null;
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg bg-muted px-4 py-3">
      {priceFor && (
        <p className="text-sm">
          <span className="text-muted-foreground">{copy.card.priceFor}:</span> <bdi className="font-medium">{priceFor}</bdi>
        </p>
      )}
      {channels && (
        // 20 px between the label and the switch on a phone: the "?" beside the label keeps its 44 px clear of the switch's own press area
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-3 md:shrink-0">
          {/* what the switch does to the rows, in the "?" beside its label */}
          <span className="inline-flex items-center gap-1">
            <span id="channel-pick" className="text-sm font-medium">
              {copy.card.channelPick}
            </span>
            <HelpMark about={copy.card.channelPick} text={copy.card.channelNote} />
          </span>
          <SegmentedControl<Channel> labelledBy="channel-pick" check={false} className="sm:w-auto sm:min-w-64 whitespace-nowrap" options={[{ value: "direct", label: copy.card.channel.direct }, { value: "branch", label: copy.card.channel.branch }]} value={channels.channel} onChange={channels.onChannel} />
        </div>
      )}
    </div>
  );
}

/** The house's terms once their code is here; until then it suspends, starting the load as `lazy` does. */
function LoadedTerms({ terms }: { readonly terms: HouseTermsData }): ReactElement {
  const { CompanyTerms } = termsCode() ?? use(loadTermsCode());
  return <CompanyTerms terms={terms} />;
}

/** The price list's table: who its prices are for and the channel's switch where it prices a fee by channel, its lines, what they leave out (D106). */
function PriceTable({ table, priceFor, house, kind }: { readonly table: Extract<AccountFees, { readonly kind: "table" }>["table"]; readonly priceFor: string | null; readonly house: string; readonly kind: InstitutionKind }): ReactElement {
  const [channel, setChannel] = useState<Channel>("direct");
  const byChannel = useMemo(() => pricedByChannel(table.lines), [table.lines]);
  return (
    <>
      <FeeBar priceFor={priceFor} channels={byChannel ? { channel, onChannel: setChannel } : null} />
      <FeeTable lines={table.lines} channel={channel} kind={kind} average={(l) => (l.average && table.averages ? <HouseAverageLine averages={[l.average]} house={gershayim(house)} /> : null)} />
      {/* what the house's documents hold and these prices leave out (D106) */}
      <LeftOutLine view={table.leftOut ?? null} house={gershayim(house)} className="text-sm" />
    </>
  );
}

export function BrokerageGroupCard({ id, tariff, fees, kind, className, advertising = [], groups = null, docs }: { readonly id: string; readonly tariff: TariffHead | null; /** Its fees: the house's terms where its latest list fills a deal (`houseTermsData`), else the price list's table. */ readonly fees: AccountFees | null; readonly kind: InstitutionKind; readonly className?: string; /** The product's document entries, before the links that end it. */ readonly docs?: ReactNode; /** What its advertising says against its documents (D57). */ readonly advertising?: readonly AdvertisingEntry[]; /** Its group prices and offers (D43). */ readonly groups?: FeesSnapshot["groups"] | null; }): ReactElement {
  const h = useId();
  const compareHref = housePath(id);
  if (!tariff || tariff.missing) {
    return (
      <>
        <Card as="section" aria-labelledby={h} className={className}>
        <div className="flex flex-col gap-3">
          <h3 id={h} className="text-lg font-semibold flex items-center gap-2">
            <CircleDashed size={20} strokeWidth={1.75} aria-hidden="true" className="text-caution shrink-0" />
            {copy.missingTariff}
          </h3>
          {tariff?.reasonHe && <p className="text-sm text-muted-foreground max-w-measure">{tariff.reasonHe}</p>}
          {tariff && (
            <DocLink source={tariff} className="text-sm">
              {copy.missingLinks.tariffPageBefore}
              <MixedName>{tariff.providerName}</MixedName>
            </DocLink>
          )}
          <LinkButton to={compareHref} variant="secondary">
            {kind === "bank" ? copy.missingLinks.compare : copy.missingLinks.compareBroker}
          </LinkButton>
        </div>
        </Card>
        {docs}
      </>
    );
  }
  return (
    <div className={cx("flex flex-col gap-8", className)}>
      {/* each part that holds a figure is its own place for what a figure's sheet leaves out (`FigureScope`), never the whole card: a fee's
          rule opened only in another part keeps its chip */}
      {/* the account's price list first, as a product's name and its quiet line: the document (its title is the link), its dates, who pays these prices */}
      {/* 8 px under the part's heading, whose section leaves 16 */}
      <div className="flex flex-col gap-1.5 -mt-2">
        {/* one muted line under the product's heading (the designer's mock): the price list, its title the link to it (a title may hold an
            address with no space in it: it breaks anywhere rather than widen the page), its house, its date and when it was collected */}
        <Sentence size="sm" tone="muted">
          <DocLink source={tariff} look="inline" className="max-w-measure">
            {gershayim(tariff.title)}
          </DocLink>
          {/* the house, unless the title names it already ("… - בנק לאומי") */}
          {!namesHouse(tariff.title, tariff.providerName) && (
            <>
              {", "}
              <MixedName>{tariff.providerName}</MixedName>
            </>
          )}
          {" · "}
          <TariffDate dated={tariff.dated} checked={false} date={(lead) => <NumAfter lead={lead} value={defined(tariff.published, "tariff.published is set here")} />} />
          <NumAfter lead={copy.card.collectedAt} value={tariff.snapshot} />
        </Sentence>
        {tariff.stale && (
          <p className="flex items-start gap-1.5 text-sm text-caution-foreground">
            <IconAlert size={18} className="text-caution shrink-0 mt-0.5" />
            <span>
              <When iso={String(tariff.snapshot.value)} lead={copy.card.stale.before} />
              {copy.card.stale.after}
            </span>
          </p>
        )}
      </div>
      {fees?.kind === "terms" ? (
        <Section level="card" heading="h3" id={accountSectionIds.fees} title={copy.card.linesTitle}>
          <FeeBar priceFor={tariff.priceFor} channels={null} />
          {/* the deal editor draws the terms, inside its own error boundary as in the popup, so a house whose deal it cannot draw leaves
              the rest of the page standing. Their code is a script of its own (terms-code.ts), in before the page hydrates where its
              first view shows them (the mark); shown later, the part stands empty (the fallback) while it loads */}
          <div {...{ [TERMS_MARK]: "" }} className="contents">
            <ToolBoundary resetKey={fees.terms.house.id}>
              <Suspense fallback={null}>
                <LoadedTerms terms={fees.terms} />
              </Suspense>
            </ToolBoundary>
          </div>
        </Section>
      ) : fees?.kind === "table" && fees.table.lines.length > 0 && (
        <FigureScope>
          <Section level="card" heading="h3" id={accountSectionIds.fees} title={copy.card.linesTitle}>
            <PriceTable table={fees.table} priceFor={tariff.priceFor} house={tariff.providerName} kind={kind} />
          </Section>
        </FigureScope>
      )}
      <CanBuy rows={tariff.availability} />
      <Claims entries={advertising} />
      <Groups groups={groups} />
      <Facts tariff={tariff} />
      {docs}
      <div className="flex flex-wrap items-center gap-x-6">
        <GoLink to={compareHref}>{copy.card.compare}</GoLink>
        {/* the index page opens with a new deal filled from this house's price list, in the popup that edits a deal on the page */}
        <GoLink to={ownAccountPath(id)}>{investCopy.dealAccount.fromHouse(gershayim(tariff.providerName))}</GoLink>
      </div>
    </div>
  );
}
