// The index page's answer: the chosen pair's receipt (F-91, F-106, F-129, F-130), one line each, top to bottom, to one total: what was
// paid in, what the index added before any cost, what the account and the fund took (and, beside the account's fees, what the cash waiting
// for a whole unit did, F-109, not a fee), all in the shekels of the horizon; then what the inflation takes from what they leave on the
// way to today's money, the tax in today's money (F-91's state), and what is left, in today's money. Under the total one line says that
// the dollar holds still, where the figure rests on it (D118). The figures follow the plan as a slider moves (the pair is priced once per plan for this card and what else reads it,
// `pairCostsKept`), and they add up as a reader adds them (lib/receipt).
// From 1280 px it is a ticket across the page's column, above the two lists and the ruler: the account's part at the start side and the
// fund's at the end side, each with its facts as labels under its name and its own lines (each fee and its rate), and the lines that add
// up to the total in the middle. Below 1280 px it is paper above the lists with the middle's lines only, each part (the same facts and
// lines) behind a tap on its name; its stub at the screen's foot keeps what is left in sight and leads back to it.
import { Fragment, type ReactNode, type Ref, type RefObject, type ReactElement } from "react";
import { brands, feeDeal, invest as c, site } from "../../copy";
import { amountShown, fmt, wholeSum } from "../../lib/format";
import { beyondFeesOf, pricedVariable, accountSum, pairCostsKept, withoutCostFlags, type FundWay, type InvestView, type PairCosts, allFunds, indexSeenBy, rulesRate } from "../../lib/invest";
import { priced } from "../../lib/stretch";
import { assertNever, filingHosts, isOwnDocument, type FundDocument, type FundRecord } from "@finance-tool/schema";
import { startsDeal, type IndicesBundle, type WorkbenchInputs } from "../../lib/providers";
import { monthlyBound, rateWords, type RatePart, type RateWords } from "../../lib/rate-words";
import { accountLinesOf, receiptAmounts, receiptChain, takenWords, type AccountLine, type ReceiptChain } from "../../lib/receipt";
import { computed, differenceOf, insideTaxPct, ownBy, restated, stepSentences, sumOf, type LeftOut, type SiteValue } from "../../lib/value";
import { catchesOf, CatchesSaid, ListCatchMark, Num, partsAlsoIn, repeatedCatches, ShortRow, shortRow, useCatchPlace, useProvenanceData, useViewCatches, withoutParts, type CatchPlace } from "../provenance";
import { hostOf } from "../../lib/source-label";
import type { CompanyLink } from "../../lib/scope";
import { DocLink, FEE_WORDS_HELP, HeldMark, HelpMark, LabelChip, MixedName, PartFacts, ProductIdLink, ReceiptLine, ReceiptPaper, ReceiptRule, ReceiptStub, ReceiptTicket, SourcedTag, Tag, TicketPart, When } from "../kit";
import { isCustomFund } from "../../lib/custom-entries";
import { GapCell, gapNoteOf, gapStateOf, labelsOf, listChipsOf, fundPageOf, pairVerdict, phoneOf, steadyOf, whole } from "./pair";
import type { Pick } from "../../lib/pair-pick";
import { OptionTag } from "./parts";
import { brokerLabels, fundCostLeftOut, isChip } from "../../lib/labels";
import { providerName } from "./sections";
import { fundFeeItems } from "./funds";
import { TermsMark, useDealAccounts } from "./deal-account";

/** The names `data-anchor` gives the two lists, by which the ruler between them finds their rows. */
export const ANCHOR = { accounts: "accounts", funds: "funds" } as const;

/** A cost line's amount: what was taken with a minus, a line under zero with a plus (lib/receipt). */
const minus = takenWords;

/** One part of a rate in words: the figure (it opens the house's price list) and what it is of. */
function RatePartWords({ part, house }: { readonly part: RatePart; readonly house: string }): ReactElement {
  const r = c.rate;
  const fig = <Num value={ownBy({ ...part.value }, house)} />;
  const per = part.per ? <> {r.per[part.per]}</> : null;
  if (part.kind === "rate") return <>{fig}{per}</>;
  if (part.kind === "cap") return <>{r.cap.before} {fig} {r.cap.after}</>;
  // "3.30 $ להמרה של עד 99 $": the sum it holds up to is the list's own figure too
  if (part.kind === "flat" && part.upTo) return <>{fig} {r.flat[part.per ?? "eachTrade"]} <Num value={ownBy({ ...part.upTo }, house)} display={wholeSum(part.upTo.unit)} /></>;
  if (part.kind === "spread") return <>{r.spread} {fig}</>;
  return <>{part.kind === "min" ? r.min : r.max} {fig}{per}</>;
}

/** A line's rates, the standing order's first: "בהוראת קבע: 0% · בפעולה אחרת: 0.07% מכל פעולה, מינימום 2 ₪". */
function RateLine({ words, house }: { readonly words: readonly RateWords[]; readonly house: string }): ReactElement {
  const two = words.length > 1;
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          {w.standing ? `${c.rate.standing} ` : two ? `${c.rate.regular} ` : null}
          {w.parts.map((p, k) => (
            <Fragment key={k}>
              {k > 0 && ", "}
              <RatePartWords part={p} house={house} />
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}

/** The verdict on the chosen pair in today's words, as the headline above the lists says it; `top`: the pair is among the cheapest. */
export function verdictOf(v: ReturnType<typeof pairVerdict>, chosen: boolean): { readonly top: boolean; readonly words: ReactNode } {
  const { onBest, tie, tied, n, nFunds, moreIfOther } = v;
  const top = onBest || (chosen && tied);
  const words: ReactNode = chosen ? (
    top ? (
      <>{c.pair.yours} · {tie || tied ? c.pair.tiedWith : c.pair.cheapestTag}</>
    ) : (
      <>
        {c.pair.yours} · {moreIfOther && <Num value={moreIfOther} display={fmt.signedNisWhole} />} {c.pair.moreIfCheapest}
      </>
    )
  ) : onBest ? (
    tie ? c.pair.tieTop(n, nFunds) : c.pair.cheapestStar
  ) : (
    c.shownPair(false).name
  );
  return { top, words };
}

/**
 * What the fund charges beyond its fees, as rows after them, in % a year (`beyondFeesOf`): the rows' rates, its fees' and these, add up to
 * the yearly rate its line charges, which the line itself shows in shekels. One row for its tax and gap together where its years, or a
 * gap entered, against the net index are its whole cost beyond its fees (F-133 (b)), from its low end to its figure where it has two ends;
 * else a row for the tax inside the fund and one for the lag beyond the fees, each where it has a figure.
 */
function beyondFeeRows(rec: FundRecord, bundle: IndicesBundle) {
  const w = c.receipt.beyondFees;
  const b = beyondFeesOf(bundle, rec);
  const row = (key: string, label: string, value: SiteValue, low: number | null = null) => (
    <ReceiptLine key={key} size="sm" label={label} value={low === null ? <Num value={value} size="inline" /> : <>{w.from(fmt.pctNonZero(insideTaxPct(low)))}<Num value={value} size="inline" /></>} />
  );
  switch (b.kind) {
    case "together":
      return [row("together", w.together[b.from], b.value)];
    case "apart":
      return [...(b.tax ? [row("tax", w.tax, b.tax)] : []), ...(b.lag ? [row("lag", w.lag(rec.domicile === "IL"), b.lag)] : [])];
    default:
      return assertNever(b);
  }
}

/**
 * The fund's fees as rows under its line, as the account's are: a name, the leader, the rate; then what it charges beyond them
 * (`beyondFeeRows`). A foreign fund's "אין" and "עוד לא נאסף" in place of a rate are said in a "?" beside the first of them (wording.md: a
 * note beside what it qualifies).
 */
function feeRows(rec: FundRecord, bundle: IndicesBundle, today: string) {
  const items = fundFeeItems(rec, { inline: true, priced: pricedVariable(rec, today), today });
  const noted = rec.domicile !== "IL" && !isCustomFund(rec) ? items.find((it) => it.missing)?.id : undefined;
  // what "אין" says, and what "עוד לא נאסף" says only where a fee says it
  const help = items.some((it) => it.notCollected) ? FEE_WORDS_HELP.text : FEE_WORDS_HELP.none;
  return items.map((it) => (
    <ReceiptLine
      key={it.id}
      size="sm"
      label={
        it.id === noted ? (
          // the "?" stays on the line of the name's last word
          <>
            {it.name.slice(0, it.name.lastIndexOf(" ") + 1)}
            <span className="whitespace-nowrap">
              {it.name.slice(it.name.lastIndexOf(" ") + 1)}
              <HelpMark about={c.pair.colFees} text={help} rules={FEE_WORDS_HELP.rules} className="ms-1" />
            </span>
          </>
        ) : (
          it.name
        )
      }
      value={it.figure}
    />
  )).concat(beyondFeeRows(rec, bundle));
}

type Costs = NonNullable<ReturnType<typeof pairCostsKept>>;

/**
 * A figure of the receipt's chain in the shekels of the horizon: an F-91 figure, a value at the horizon divided by `I_T`, times `I_T` (F-06
 * read back), its sheet listing the figure in today's money and the index (`pc.index`, F-03, which the plan's inflation sets).
 */
export function nominalOf(pc: Costs, v: SiteValue, label: string, today: string): SiteValue {
  const n = typeof v.value === "number" && typeof pc.index.value === "number" ? v.value * pc.index.value : null;
  // F-129's first line, `Y^nom = Y × I_T`
  const working = { kind: "formula", entry: "F-129", line: 0, symbols: { [c.receipt.nominal.today]: "Y", [c.pair.indexInput]: "I_T" } } as const;
  return computed(n, "nis", "F-129", { [c.receipt.nominal.today]: v, [c.pair.indexInput]: pc.index }, { today, about: c.receipt.nominal.about(label), working });
}

/** What the index added before any cost, in the shekels of the horizon: F-91's X there less the deposits as they are paid (F-05). */
export function addedOf(pc: Costs, today: string): SiteValue {
  return differenceOf([c.pair.baseInput, whole(nominalOf(pc, pc.baseValue, c.pair.baseInput, today))], [c.pair.paidIn, whole(pc.paidInNominal)], "F-129", { today, about: c.receipt.added, lead: c.receipt.addedLead });
}

/** The gain, in today's money: what is left less what was paid in at today's prices (F-106), which the deposits' line is not. */
function gainOf(pc: Costs, today: string): SiteValue {
  return differenceOf([c.receipt.left, whole(pc.left)], [c.receipt.paidInToday, whole(pc.paidIn)], "F-91", { today, about: c.receipt.gain });
}

/**
 * What is left, in today's money, as its sheet opens it: what was paid in at today's prices (F-106) and the gain, which add up to it, the
 * gain opening the run's own figure, where the run's rules and statements are. It carries the run's labels, which the figure rests on, and
 * the run's flags, each with the month it applies from, through the gain (`sumOf` carries its inputs' flags).
 */
export function leftOf(pc: Costs, today: string): SiteValue {
  return sumOf({ [c.receipt.paidInToday]: whole(pc.paidIn), [c.receipt.gain]: gainOf(pc, today) }, "F-91", { today, about: c.receipt.leftAbout, labels: pc.left.labels });
}

/**
 * A line as the receipt writes it, in whole shekels (`n`): the figure with that number, its working kept where the figure as the page
 * writes it is that number; otherwise its working is left off (`restated`), since it comes to another number.
 */
function asWritten(v: SiteValue, n: number): SiteValue {
  return typeof v.value === "number" && amountShown(v.value, v.unit, v.state) === n ? { ...v, value: n } : restated(v, n);
}

/** The tax line, in today's money (F-91's state); its sheet says so, and that it holds the surtax where the income with the gain passes its threshold (F-43). */
export function taxOf(pc: Costs): SiteValue {
  return { ...pc.tax, about: pc.distributes ? c.receipt.taxSheet.payouts : c.receipt.taxSheet.sale };
}

/**
 * What the lines above the inflation leave, in the shekels of the horizon (F-129's `B^nom`): the sum of those lines as the receipt writes
 * them, whole shekels each, so its sheet lists each line, the costs as the amounts they take.
 */
function beforeTaxOf(pc: Costs, ch: ReceiptChain, today: string): SiteValue {
  const at = asWritten;
  const r = ch.nominal;
  const nom = (v: SiteValue, label: string, n: number) => at(nominalOf(pc, v, label, today), n);
  const lines: Readonly<Record<string, SiteValue>> = {
    [c.pair.paidIn]: at(pc.paidInNominal, r.paidIn),
    [c.receipt.added]: addedOf(pc, today),
    [c.receipt.parts.account]: nom(accountSum(pc, c.pair.who.account, today), c.receipt.parts.account, r.account),
    ...(pc.waiting && r.waiting !== 0 ? { [c.pair.waiting]: nom(pc.waiting, c.pair.waiting, r.waiting) } : {}),
    [c.receipt.parts.fund]: nom(pc.fund, c.receipt.parts.fund, r.fund),
  };
  // what is left before tax is no cost: the account line's flag about its cost stays on that line (F-102)
  return withoutCostFlags(computed(ch.beforeTax, "nis", "F-129", lines, { today, about: c.receipt.beforeTax.nominal, lead: c.receipt.beforeTax.lead }));
}

/**
 * What bringing what the lines above leave to today's money takes (F-130): that value in the shekels of the horizon (`beforeTaxOf`) less the
 * same value in today's money, what is left and the state. Each input holds the whole shekels the receipt writes.
 */
export function inflationOf(pc: Costs, ch: ReceiptChain, taxName: string, today: string): SiteValue {
  const at = asWritten;
  const b = c.receipt.beforeTax;
  const real = sumOf({ [c.receipt.left]: at(pc.left, ch.left), [taxName]: at(taxOf(pc), ch.tax) }, "F-130", { today, about: b.today });
  // F-130's first line, `inflation = B^nom − B^real`
  const working = { kind: "formula", entry: "F-130", line: 0, symbols: { [b.nominal]: "B^{nom}", [b.today]: "B^{real}" } } as const;
  return differenceOf([b.nominal, beforeTaxOf(pc, ch, today)], [b.today, real], "F-130", { today, about: c.receipt.inflation, lead: c.receipt.inflationLead, working });
}

/**
 * The label families a fund's part shows after its kind, in this order; a family the fund has no label in shows nothing. What owning the
 * fund asks of the reader (`asks`: a US fund's estate tax, TXF-27) is the fund's own; an account's asks are its part's (`brokerLabels`).
 */
const FUND_FAMILIES = ["follow", "payout", "currency", "tax", "asks"] as const;

/**
 * The account's facts: a standing order's price where the monthly deposit is bought on one, the house's labels, a phone-only purchase
 * (its source behind the tag); then, in a sheet, the house's terms (on the ticket, beside the caption). The person's own deal is named in the
 * entered ink in the part's head, not here. Not a kit piece: what it lists is the index page's reading of an account (its labels, its
 * price list, a deal), and only the receipt's account part shows it.
 */
function AccountFacts({ view, bundle, plan, pick, refs }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly plan: WorkbenchInputs; readonly pick: Pick; /** Its price list among the details (a sheet), or left to the part's caption (the ticket). */ readonly refs: boolean }): ReactElement | null {
  const house = providerName(view, pick.house);
  if (!house) return null;
  const at = allFunds(view).find((f) => f.rec.id === pick.fund)?.byHouse[pick.house];
  const phone = phoneOf(view, bundle, pick);
  const labels = [
    priced(at) && at.standing && plan.monthly > 0 ? <Tag key="standing">{c.pair.standingTag}</Tag> : null,
    ...brokerLabels(house).map((l) => <LabelChip key={l.id} label={l} />),
    phone ? <SourcedTag key="phone" value={phone}>{c.pair.phoneTag}</SourcedTag> : null,
  ];
  return <PartFacts labels={labels} details={[refs ? <AccountRefs key="refs" view={view} bundle={bundle} pick={pick} /> : null]} />;
}

/**
 * The house's terms (D106): the list's file icon, opening its latest price list read-only on the plan, with the day it was collected and
 * what its price leaves out; on the ticket beside the part's caption, in a sheet among its details. Where no deal starts from its price
 * list (`startsDeal`), the price list itself with that day. The person's own deal has neither: its pencil edits it in the list.
 */
function AccountRefs({ view, bundle, pick }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly pick: Pick }): ReactElement | null {
  const house = providerName(view, pick.house);
  const snap = bundle.snapshots.find((s) => s.id === pick.house);
  const dealApi = useDealAccounts();
  if (!house || !snap || house.custom) return null;
  if (dealApi && startsDeal(snap)) return <TermsMark id={pick.house} house={house.short} />;
  return (
    <DocLink look="inline" source={snap.tariff}>
      <When iso={snap.snapshot} lead={c.chosen.collected} />
    </DocLink>
  );
}

/**
 * The fund's facts: its kind and its labels (how it tracks, what it does with dividends, the currency hedge, how it is taxed, each opening
 * what it means and its rules), and a fund the person typed marked as theirs; then its number (opening its page at the exchange), its
 * document, its yield where it pays out, its gap from the index with its years (a figure that opens its source, a "?" that says what it is
 * measured against). Not a kit piece: what it lists is the index page's reading of a fund record (its labels, its gap
 * list, its document), and only the receipt's fund part shows it.
 */
/**
 * What the fund's document is, by its kind (`source.document`): the fund's report, prospectus or the like where a fund manager published it;
 * a web page, or a document another company published (a bank's page on the fund), by its publisher, in Hebrew where the site knows the
 * name (`publishersHe`). Who published it is read off the registry's own documents (`isOwnDocument`, by host or filing name), never the
 * names; a filing of a filer the registry does not list is the fund's own, since a fund's reports are filed by its manager.
 */
export function fundDocName(doc: { readonly url: string; readonly title: string; readonly publisher: string; readonly document?: FundDocument | undefined }, companies: Readonly<Record<string, CompanyLink>> | undefined, publishersHe: Readonly<Record<string, string>> | undefined): string {
  const host = hostOf(doc.url);
  const publisher = (host !== null && host !== "" ? publishersHe?.[host] : undefined) ?? doc.publisher;
  if (doc.document === "web-page") return c.chosen.fundDocBy["web-page"](publisher);
  const owners = Object.values(companies ?? {}).filter((co) => !!co.docs && isOwnDocument(doc, co.docs));
  const own = owners.length > 0 ? owners.some((co) => co.managesFunds) : !!(host !== null && host !== "") && filingHosts.has(host);
  if (!own) return c.chosen.fundDocBy.other(publisher);
  return doc.document ? c.chosen.fundDoc[doc.document] : c.chosen.fundDocOther;
}

/** The fund's number, opening its page, and its own document: on the ticket beside the part's caption, in a sheet among its details. */
function FundRefs({ fund }: { readonly fund: FundWay }): ReactElement | null {
  const publishersHe = useProvenanceData()?.publishersHe;
  const companies = useProvenanceData()?.companies;
  const doc = isCustomFund(fund.rec) ? null : (fund.rec.fees.fixed_management?.source ?? null);
  const page = fundPageOf(fund);
  if (!fund.number && !doc) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {fund.number && (
        <span className="inline-flex items-center gap-1">
          {c.chosen.number} <ProductIdLink id={fund.number} href={page?.href ?? null} label={page ? brands.funds.pageLink[page.site](fund.number) : fund.number} />
        </span>
      )}
      {doc && (
        <DocLink look="inline" source={doc}>
          {fundDocName(doc, companies, publishersHe)}
        </DocLink>
      )}
    </span>
  );
}

function FundFacts({ view, bundle, fund, refs }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly fund: FundWay; /** Its number and document among the details (a sheet), or left to the part's caption (the ticket). */ readonly refs: boolean }): ReactElement {
  const today = bundle.today;
  const own = labelsOf(view, fund, bundle);
  const state = gapStateOf(fund.rec);
  const gapNote = gapNoteOf([fund.rec], [state]);
  // a label a line of the receipt already names (`LabelSay`) is no chip here, nor one every fund on the list carries, which a line under the
  // list says (`listChipsOf`)
  const listSays = new Set(listChipsOf(view, bundle).map((l) => l.id));
  const labels = [
    <OptionTag key="kind" option={fund.option} />,
    ...FUND_FAMILIES.flatMap((g) => own.filter((l) => l.family === g && isChip(l) && !listSays.has(l.id))).map((l) => <LabelChip key={l.id} label={l} />),
  ];
  const details = [
    refs ? <FundRefs key="refs" fund={fund} /> : null,
    // a fund that pays out: its yield as its manager reports it
    fund.rec.distribution ? (
      <span key="yield">
        {c.pair.colYield} <Num value={ownBy(fund.rec.distribution.yield as SiteValue, fund.rec.manager)} />
      </span>
    ) : null,
    <span key="gap" className="inline-flex items-baseline gap-1.5">
      {state === "net" || state === "gross" ? c.kinds.gapHead[state] : c.kinds.colGap}
      <GapCell rec={fund.rec} today={today} />
      {gapNote && <HelpMark about={c.kinds.colGap} text={gapNote} className="self-center" />}
    </span>,
  ];
  return <PartFacts labels={labels} details={details} />;
}

/**
 * What holds for the chosen fund in the whole calculation, said as lines at the foot of its part (the ticket's, or, below 1280 px, under
 * the fund list's title): its unit price not collected, so it is bought by amount (F-109), and, where some funds of the index have their
 * bid-ask spread collected, that this one has none (A-08); where none has, the funds list says it once (`noSpreadOnPage`).
 */
export function fundFootOf(view: InvestView, fund: FundWay | undefined): readonly string[] {
  if (!fund) return [];
  const spreadOf = (f: FundWay): boolean => typeof f.rec.fees.median_spread?.value === "number";
  const onExchange = (f: FundWay): boolean => f.option !== "il-tracking";
  // where no fund has one, the funds list says so once (`noSpreadOnPage`); only where some do is this fund's own lack said here
  const spread = !onExchange(fund) || spreadOf(fund) || noSpreadOnPage(view) ? null : c.pair.spreadNotThis;
  // a fund the person typed with no unit price has no price at all (`customFundGaps`), so only a collected one reaches this
  const unit = fund.noUnitPrice ? c.pair.unitPriceMissing : null;
  const lines: string[] = [];
  if (unit) lines.push(unit);
  if (spread) lines.push(spread);
  return lines;
}

/** Whether funds bought on an exchange are on the page and none has its bid-ask spread collected (A-08): then the funds list says once
 *  that the calculation takes none, and no fund's part says it again (founder, 2026-12-05). */
export function noSpreadOnPage(view: InvestView): boolean {
  const onExchange = allFunds(view).filter((f) => f.option !== "il-tracking");
  return onExchange.length > 0 && onExchange.every((f) => typeof f.rec.fees.median_spread?.value !== "number");
}

/** The lines of `fundFootOf`, small and muted. */
export function FundFoot({ lines }: { readonly lines: readonly string[] }): ReactElement | null {
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      {lines.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  );
}

/** An account line's name: a deal's fee by its own name, a price list's line by its part's, the remainder as itself. */
function accountLineName(l: AccountLine): string {
  switch (l.kind) {
    case "deal":
      return l.name;
    case "list":
      // a fee type the page has no name of its own for (a bank's current account has one) is "other"
      return c.pair.lines[l.line] ?? c.pair.lines.other ?? "";
    case "remainder":
      return c.pair.remainder;
    default:
      return assertNever(l);
  }
}

/** The words under an account line: a deal's fee as the deal prices it, a price list's line at its rate; none under the remainder. */
function accountLineSub(l: AccountLine, at: { readonly pc: PairCosts; readonly plan: WorkbenchInputs; readonly pick: Pick; readonly dealApi: ReturnType<typeof useDealAccounts> }): ReactNode {
  switch (l.kind) {
    case "deal": {
      const words = at.dealApi?.feeWords(at.pick.house, at.pick.fund, l.fee) ?? null;
      return words ? <span className="text-xs text-muted-foreground">{words}</span> : null;
    }
    case "list": {
      const words = rateWords(l.line, at.pc.priced, at.plan.monthly);
      if (!words) return null;
      // where most of the run's monthly orders paid the line's minimum, its cap or its one sum, a line under the rate says so, with the price
      // list's figure; a cap whose line's documents do not say it wins over its minimum is the site's reading of it (`cap_over_min`, F-12),
      // said as such
      const bound = l.line === "trade" ? monthlyBound(at.pc.priced, at.plan.monthly, at.pc.monthlyOrders) : null;
      const said = bound ? c.rate.monthlyBound[bound.kind] : null;
      return (
        <>
          <RateLine words={words} house={at.pc.priced.house} />
          {bound && said && (
            <span className="block text-xs text-muted-foreground">
              {said.before} <Num value={ownBy({ ...bound.figure }, at.pc.priced.house)} /> {bound.all ? said.all : said.some(bound.count, bound.of)}
              {bound.kind === "cap" && bound.line.cap_over_min === "unstated" && ` ${String(feeDeal.cases.parts.notes.capRead)}.`}
            </span>
          )}
        </>
      );
    }
    case "remainder":
      return null;
    default:
      return assertNever(l);
  }
}

/**
 * The pair's receipt: `paper` (one column, above the lists below 1280 px: the lines that add up to the total, the account's and the fund's
 * parts behind a tap on each one's name) or `ticket` (across the page's column from 1280 px, above the lists: the account's part at the
 * start side, the lines that add up to the total in the middle, the fund's part at the end side). Same figures and sources
 * either way. `ref`: the ticket, whose foot the ruler's point is joined to.
 */
export function PairReceipt({ view, bundle, plan, pick, chosen, layout = "paper", ref }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly plan: WorkbenchInputs; readonly pick: Pick; /** The person picked this pair; else it is the page's own, and is never called theirs. */ readonly chosen: boolean; readonly layout?: "paper" | "ticket"; readonly ref?: Ref<HTMLElement> }): ReactElement | null {
  const v = pairVerdict(view, bundle, plan, pick, chosen);
  const pc = v.pc;
  const dealApi = useDealAccounts();
  const shared = useViewCatches();
  const placeAt = useCatchPlace();
  if (!pc) return null;
  const today = bundle.today;
  // the chain in the shekels of the horizon down to what the account and the fund leave, then the inflation, then the tax and what is left
  // in today's money
  const ch = receiptChain(pc);
  const r = ch.nominal;
  const house = providerName(view, pick.house);
  const fund = allFunds(view).find((f) => f.rec.id === pick.fund);
  // the person's own account and fund in the entered ink, as in the lists
  const mine = Boolean(house?.custom);
  const fundName = <MixedName className={fund && isCustomFund(fund.rec) ? "text-entered" : undefined}>{fund?.name ?? pick.fund}</MixedName>;
  const short = house?.short ?? pick.house;
  // the figures each line shows are whole shekels that add up; each opens the figure it stands for, with that figure's sources
  // what is left rests on the dollar holding still where it does (D118): a line under it
  const steady = steadyOf(view, bundle, pick.fund);
  const years = plan.years;
  const ticket = layout === "ticket";
  const shown = receiptFigures(pc, v.taxName, today, fundLeftOutOf(view, bundle, pick));
  const said = receiptSays(shown, placeAt(false));
  const waits = Boolean(pc.waiting) && r.waiting !== 0;
  // a catch two or more of the lines that add up to the total carry, beyond what the account's and the fund's parts say, is said once,
  // after the receipt's title, with the lines it holds for by their names
  const line = (value: SiteValue | null | false, name: string) => value && { value, name };
  const lineCatches = shared([line(shown.paidIn, c.pair.paidIn), line(shown.added, c.receipt.added), line(shown.account, short), waits && line(shown.waiting, c.pair.waiting), line(shown.fund, fund?.name ?? pick.fund), line(shown.inflation, c.receipt.inflation), line(shown.tax, v.taxName), line(shown.left, c.receipt.left)], false, ticket ? said.parts : said.fund);
  const top = (
    <>
      <span>
        {site.name} · {lineCatches.catches.length > 0 ? <HeldMark words={c.receipt.title} mark={<ListCatchMark said={lineCatches} name={c.receipt.title} scope="list" />} /> : c.receipt.title}
      </span>
      <span className="text-end">
        <MixedName>{view.index.name}</MixedName> · {fmt.years(years)}
      </span>
    </>
  );
  // F-128: an account priced by a deal writes the deal's own fees, each under its name, in whole shekels that add up with the remainder;
  // a catch one line carries is said on it, one two or more carry on the account's charges (`receiptSays`)
  const accountParts = (
    <CatchesSaid catches={said.linesShared}>
      {shown.accountLines.map(({ l, name, value }) => {
        const sub = accountLineSub(l, { pc, plan, pick, dealApi });
        // the remainder is no one fee: its "?" says where it comes from
        const label = l.kind === "remainder" ? <HeldMark words={name} mark={<HelpMark about={name} text={c.pair.remainderAbout} />} /> : name;
        return <ReceiptLine key={l.key} size="sm" label={label} value={<Num value={value} display={minus(l.amount)} />} sub={sub ?? undefined} />;
      })}
    </CatchesSaid>
  );
  const accountValue = <Num value={shown.account} display={minus(r.account)} />;
  // F-109: what the cash waiting for a whole unit did, never among the account's fees (it is no charge of the house): a minus where the
  // fund rose while it waited, a plus where it fell; written once, among the lines that add up to the total, with why behind its "?"
  const waitingValue = shown.waiting && <Num value={shown.waiting} display={minus(r.waiting)} />;
  const waitingLabel = <HeldMark words={c.pair.waiting} mark={<HelpMark about={c.pair.waiting} text={r.waiting > 0 ? c.pair.waitingWhy.rose : c.pair.waitingWhy.fell} />} />;
  const fundValue = <Num value={shown.fund} display={minus(r.fund)} />;
  // the account's and the fund's own facts and lines, written once: the ticket's side parts, and on paper the sheet each one's name opens,
  // which leaves out what the line that opened it says
  const accountOwn = (
    <CatchesSaid catches={ticket ? said.fund : [...said.fund, ...said.account]}>
      <AccountFacts view={view} bundle={bundle} plan={plan} pick={pick} refs={!ticket} />
      <ReceiptLine size="sm" edge="border-chart-by-account" label={c.receipt.accountCharges} value={<CatchesSaid catches={said.lineOwn}>{accountValue}</CatchesSaid>} parts={accountParts} />
    </CatchesSaid>
  );
  const fundOwn = (
    <CatchesSaid catches={ticket ? [] : said.fund}>
      {fund && <FundFacts view={view} bundle={bundle} fund={fund} refs={!ticket} />}
      <ReceiptLine size="sm" edge="border-chart-by-fund" label={c.receipt.fundCharges} value={fundValue} parts={fund && feeRows(fund.rec, bundle, today)} />
      {/* on paper these lines stand under the fund list's title (`PairLists`) */}
      {ticket && <FundFoot lines={fundFootOf(view, fund)} />}
    </CatchesSaid>
  );
  const accountName = (
    <>
      {ticket ? null : <>{c.pair.who.account} </>}
      <MixedName className={mine ? "text-entered" : undefined}>{short}</MixedName>
    </>
  );
  const fundLabel = ticket ? fundName : <>{c.pair.who.fund} {fundName}</>;
  // the lines that add up to the total, one each; on the ticket the account's and the fund's carry their part's colour, and say no catch
  // their parts beside say; on paper the account's and the fund's line says its part's, and every other line leaves out the fund's
  const lines = (
    <div className="flex flex-col gap-2.5 text-sm">
      <CatchesSaid catches={ticket ? said.parts : said.fund}>
        <ReceiptLine size="sm" label={c.pair.paidIn} value={<Num value={shown.paidIn} display={fmt.nisWhole(r.paidIn)} />} />
        <ReceiptLine size="sm" label={c.receipt.added} value={<Num value={shown.added} display={fmt.signedNisWhole(r.added)} />} />
        <ReceiptLine size="sm" swatch={ticket ? "bg-chart-by-account" : undefined} label={accountName} value={accountValue} opens={ticket ? undefined : { title: accountName, body: accountOwn }} />
        {waits && <ReceiptLine size="sm" label={waitingLabel} value={waitingValue} />}
      </CatchesSaid>
      <CatchesSaid catches={ticket ? said.parts : []}>
        <ReceiptLine size="sm" swatch={ticket ? "bg-chart-by-fund" : undefined} label={fundLabel} value={fundValue} opens={ticket ? undefined : { title: <>{c.pair.who.fund} {fundName}</>, body: fundOwn }} />
      </CatchesSaid>
      <CatchesSaid catches={ticket ? said.parts : said.fund}>
        <ReceiptLine size="sm" label={c.receipt.inflation} value={<Num value={shown.inflation} display={minus(ch.inflation)} />} />
        {/* what the tax rests on that every option shares, said in the step the receipt shows for it rather than by a mark (`stepSentences`) */}
        <ReceiptLine size="sm" label={v.taxName} value={<Num value={shown.tax} display={minus(ch.tax)} />} sub={stepSentences(shown.tax).join(" ") || undefined} />
      </CatchesSaid>
    </div>
  );
  const leftName = <span className="text-base font-semibold whitespace-nowrap">{c.receipt.left}</span>;
  const steadyLine = steady && <p className="text-xs text-muted-foreground">{`${steady}.`}</p>;
  const total = <Num value={shown.left} display={fmt.nisWhole(ch.left)} />;
  // one form for the receipt's large figures: where one is a billion or more, its others of a hundred million or more are short too
  const shortFigures = shortRow(r.paidIn, r.added, r.account, r.waiting, r.fund, ...r.accountLines, r.remainder, ch.inflation, ch.tax, ch.left);
  if (ticket)
    return (
      <ShortRow when={shortFigures}>
      <CatchesSaid catches={lineCatches.catches}>
      <ReceiptTicket
        ref={ref}
        label={c.receipt.title}
        top={top}
        start={
          <TicketPart label={c.receipt.parts.account} swatch="bg-chart-by-account" name={<MixedName className={mine ? "text-entered" : undefined}>{short}</MixedName>} aside={<AccountRefs view={view} bundle={bundle} pick={pick} />}>
            {accountOwn}
          </TicketPart>
        }
        middle={
          <>
            {lines}
            <ReceiptRule kind="double" />
            <div className="flex flex-col items-center gap-1 text-center">
              {leftName}
              <span className="text-total font-semibold text-primary tabular-nums whitespace-nowrap">{total}</span>
              {steadyLine}
            </div>
          </>
        }
        end={
          <TicketPart label={c.receipt.parts.fund} swatch="bg-chart-by-fund" name={fundName} aside={fund && <FundRefs fund={fund} />}>
            {fundOwn}
          </TicketPart>
        }
      />
      </CatchesSaid>
      </ShortRow>
    );
  return (
    <ShortRow when={shortFigures}>
    <ReceiptPaper label={c.receipt.title}>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">{top}</div>
      <CatchesSaid catches={lineCatches.catches}>
        {lines}
        <ReceiptRule kind="double" />
        <div className="flex flex-col gap-0.5 pb-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            {leftName}
            <span className="text-figure font-semibold text-primary tabular-nums whitespace-nowrap">{total}</span>
          </div>
          {steadyLine}
        </div>
      </CatchesSaid>
    </ReceiptPaper>
    </ShortRow>
  );
}

/**
 * What the fund's charges leave out, said on them (`SiteValue.leftOut`): what its cost leaves out of the tax inside it (`fundCostLeftOut`).
 * What a house's price leaves out for a fund bought abroad, the charges of others it passes on (D66), is no catch on the account's charges:
 * it is the same for every fund bought abroad and too small to change which pair comes out ahead.
 */
export function fundLeftOutOf(view: InvestView, bundle: IndicesBundle, pick: Pick): LeftOut | undefined {
  const fund = allFunds(view).find((f) => f.rec.id === pick.fund);
  return fund ? (fundCostLeftOut(fund.rec, indexSeenBy(view.index, fund.rec, bundle), rulesRate(bundle)) ?? undefined) : undefined;
}

/** Each pair's receipt figures (`receiptFigures`), kept per priced pair, which is itself kept per plan (`pairCostsKept`). */
const keptFigures = new WeakMap<Costs, Map<string, ReturnType<typeof figuresOf>>>();

/**
 * The figures of a pair's receipt, as its lines show them: the chain in the shekels of the horizon, the account's own lines, the tax and
 * what is left. Worked out once for a priced pair and kept, by the tax's name, the day and what the fund's part leaves out (by its id), so the lists
 * under the receipt read the receipt's own figures.
 */
export function receiptFigures(pc: Costs, taxName: string, today: string, fundLeftOut?: LeftOut): ReturnType<typeof figuresOf> {
  let byKey = keptFigures.get(pc);
  if (!byKey) keptFigures.set(pc, (byKey = new Map()));
  const key = [taxName, today, fundLeftOut?.id ?? ""].join("\n");
  const kept = byKey.get(key);
  if (kept) return kept;
  const made = figuresOf(pc, taxName, today, fundLeftOut);
  byKey.set(key, made);
  return made;
}

function figuresOf(pc: Costs, taxName: string, today: string, fundLeftOut: LeftOut | undefined) {
  const ch = receiptChain(pc);
  const nom = (x: SiteValue, label: string) => nominalOf(pc, x, label, today);
  const accountLines = accountLinesOf(pc, ch.nominal, today).map((l) => ({ l, name: accountLineName(l), value: nom(l.cost, accountLineName(l)) }));
  return {
    paidIn: pc.paidInNominal,
    added: addedOf(pc, today),
    account: nom(accountSum(pc, c.pair.who.account, today), c.receipt.parts.account),
    accountLines,
    waiting: pc.waiting && ch.nominal.waiting !== 0 ? nom(pc.waiting, c.pair.waiting) : null,
    fund: { ...nom(pc.fund, c.receipt.parts.fund), ...(fundLeftOut ? { leftOut: fundLeftOut } : {}) },
    inflation: inflationOf(pc, ch, taxName, today),
    tax: taxOf(pc),
    left: leftOf(pc, today),
  };
}

/**
 * Where each catch of a receipt's figures is said (design.md, "Say a catch only where it earns it"), each once, on the line it concerns:
 * - `fund`: the fund's charges' catches, said on its line ("הקרן גובה"), which every other line leaves out (a run's flag about the fund's
 *   own cost, the treaty its tax inside rests on, rides on every difference of runs);
 * - `linesShared`: what two or more of the account's own lines carry and the account's charges' own figure carries too, said once on the
 *   charges, which its lines leave out; a catch the charges' figure does not carry (a caveat, what a line leaves out, a doubt: no figure
 *   worked out from others carries them) stays on each line;
 * - `lineOwn`: what one account line carries alone, said on that line, which the account's charges leave out;
 * - `account`: the account's charges' own (`catchesOf` the sum), on paper said on its line in the middle, which its sheet leaves out;
 * - `parts`: everything the account's and the fund's parts say, which the ticket's middle lines leave out, the parts standing beside them;
 * - `all`: every catch the receipt says, in either layout, which the lists under it leave out.
 */
export function receiptSays(shown: ReturnType<typeof receiptFigures>, place: CatchPlace) {
  const at = (v: SiteValue | null) => (v ? catchesOf(place.onPage(v), place) : []);
  const fund = at(shown.fund);
  const lines = shown.accountLines.map((x) => withoutParts(at(x.value), fund));
  const charges = at(shown.account);
  const linesShared = partsAlsoIn(repeatedCatches(lines).catches, charges);
  const lineOwn = withoutParts(lines.flat(), linesShared);
  const account = withoutParts(charges, fund);
  const waiting = withoutParts(at(shown.waiting), fund);
  const parts = [...fund, ...account, ...lineOwn, ...waiting];
  const middle = [shown.paidIn, shown.added, shown.inflation, shown.tax, shown.left].flatMap((x) => withoutParts(at(x), parts));
  return { fund, linesShared, lineOwn, account, parts, all: [...parts, ...middle] };
}

/**
 * The receipt's stub at the screen's foot (below 1280 px, where the receipt stands above the lists): the pair's account and fund by their
 * names in the lists (`fundName`, the fund list's), and what is left as the receipt shows it, on the same plan and pick; a tap leads back to the
 * receipt (`target`).
 */
export function PairStub({ view, bundle, plan, pick, fundName, target, area }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly plan: WorkbenchInputs; readonly pick: Pick; readonly fundName: string; readonly target: RefObject<HTMLElement | null>; readonly area: RefObject<HTMLElement | null> }): ReactElement | null {
  const pc = pairCostsKept({ bundle, index: view.index, plan, fundId: pick.fund, providerId: pick.house });
  if (!pc) return null;
  const short = providerName(view, pick.house)?.short ?? pick.house;
  return (
    <ReceiptStub
      names={
        <>
          <MixedName>{short}</MixedName> + <MixedName>{fundName}</MixedName>
        </>
      }
      label={c.receipt.left}
      figure={fmt.nisWhole(receiptAmounts(pc).left)}
      go={c.receipt.toReceipt}
      target={target}
      area={area}
    />
  );
}
