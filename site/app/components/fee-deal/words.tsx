// The fee page's shared words and marks: a fee's name and its one colour, a price written out around its figures, and a price's standing
// against its cap (F-113) as a tag and as a sentence. Every column of the page writes these through here, so a fee reads the same in each.
import type { ReactNode, ReactElement } from "react";
import type { DealSide } from "@finance-tool/engine";
import { dealCases, feeDeal as copy, guideBlocks } from "../../copy";
import type { BanSaid, CapLine } from "../../lib/fee-deal/kinds";
import type { MonthKey } from "../../lib/fee-deal/model";
import { unreadReason, type FeeRef, type PriceView, type StandingView } from "../../lib/fee-deal/deal-read";
import type { LawRow } from "../../lib/fee-deal/reading";
import type { UnpricedSaid } from "../../lib/fee-deal/case-words";
import type { FeeKindId } from "../../lib/fee-deal/shapes";
import { amountWords, computedSum, fmt, formatValue, typedSum, wholeSum } from "../../lib/format";
import { ruleFigure, type SiteValue } from "../../lib/value";
import { Button, GapNote, HelpMark, Swatch, Tag, When, cx, useReadOnly } from "../kit";
import { Num, Ruled, useProvenanceData } from "../provenance";
import { assertNever, defined } from "@finance-tool/schema";

/**
 * A fee's name: the person's own for a fee of their own, the guide's for a base the records list, else the page's; and after it the house
 * of another price list than the deal's it was filled from (`house`, `DealRead.copied`): "עמלת קנייה ומכירה · בנק לאומי".
 */
export function feeName(kind: FeeKindId, own?: string, house?: string): string {
  const base = guideBlocks.fees[kind] as { readonly name?: string } | undefined;
  const name = kind === "own" && own !== undefined && own !== "" ? own : (base?.name ?? copy.names[kind] ?? kind);
  return house !== undefined && house !== "" ? `${name}${dealCases.copyFee.houseSep}${house}` : name;
}

/** A sum as plain words, isolated left to right inside Hebrew and never wrapped apart (`amountWords`), as its unit writes it (a whole sum without cents, "100 $"). */
export const sumText = (v: SiteValue): string => amountWords(formatValue(v.value, v.unit));

/**
 * A fee's name, with its stretch of sizes where it is one step of a fee read across sizes (F-115): "המרת מטבע, עד 100 ₪", "המרת מטבע, מעל
 * 100 ₪", so two steps of one fee never read alike.
 */
export const refName = (r: FeeRef): string => {
  const name = feeName(r.kind, r.name, r.house);
  const s = r.step;
  if (!s) return name;
  return `${name}${s.from ? `${copy.cases.step.from}${sumText(s.from)}` : ""}${s.to ? `${copy.cases.step.to}${sumText(s.to)}` : ""}`;
};

/** What a price charged on each action is per ("לכל פעולה"), by the fee's kind. */
export const perActionWord = (kind: FeeKindId): string => copy.price.perAction[kind] ?? defined(copy.price.perAction.default, "copy.price.perAction.default is set here");

/**
 * Each fee's one colour on the whole page (theme.css, the `--fee-*` roles): a `bg-*` for its swatch, a `fill-*` and a `stroke-*` for its
 * band on a curve, a `border-*` for its parts on a lane. Written out whole, so the stylesheet keeps every class.
 */
const COLOUR: Readonly<Record<FeeKindId, { readonly bg: string; readonly fill: string; readonly stroke: string; readonly border: string }>> = {
  trade: { bg: "bg-fee-trade", fill: "fill-fee-trade", stroke: "stroke-fee-trade", border: "border-fee-trade" },
  spread: { bg: "bg-fee-spread", fill: "fill-fee-spread", stroke: "stroke-fee-spread", border: "border-fee-spread" },
  creation_redemption: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  load: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  redemption_deduction: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  fx: { bg: "bg-fee-fx", fill: "fill-fee-fx", stroke: "stroke-fee-fx", border: "border-fee-fx" },
  fx_spread: { bg: "bg-fee-spread", fill: "fill-fee-spread", stroke: "stroke-fee-spread", border: "border-fee-spread" },
  deposit: { bg: "bg-fee-deposit", fill: "fill-fee-deposit", stroke: "stroke-fee-deposit", border: "border-fee-deposit" },
  distribution_handling: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  corporate_event: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  transfer_out: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  exit: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  balance: { bg: "bg-fee-balance", fill: "fill-fee-balance", stroke: "stroke-fee-balance", border: "border-fee-balance" },
  custody: { bg: "bg-fee-custody", fill: "fill-fee-custody", stroke: "stroke-fee-custody", border: "border-fee-custody" },
  variable_management: { bg: "bg-fee-manager", fill: "fill-fee-manager", stroke: "stroke-fee-manager", border: "border-fee-manager" },
  trustee: { bg: "bg-fee-manager", fill: "fill-fee-manager", stroke: "stroke-fee-manager", border: "border-fee-manager" },
  direct_expenses: { bg: "bg-fee-direct", fill: "fill-fee-direct", stroke: "stroke-fee-direct", border: "border-fee-direct" },
  fund_management: { bg: "bg-fee-fund", fill: "fill-fee-fund", stroke: "stroke-fee-fund", border: "border-fee-fund" },
  fixed_period: { bg: "bg-fee-fixed", fill: "fill-fee-fixed", stroke: "stroke-fee-fixed", border: "border-fee-fixed" },
  current_account: { bg: "bg-fee-account", fill: "fill-fee-account", stroke: "stroke-fee-account", border: "border-fee-account" },
  insurance_premium: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
  own: { bg: "bg-fee-other", fill: "fill-fee-other", stroke: "stroke-fee-other", border: "border-fee-other" },
};

/**
 * Each fee's mark beside its name in the builder: one emoji of its own, no two fees alike (founder, 2026-11-19: "not everything needs an
 * emoji", and none that conflict). Only a fee's name takes one; its parts, groups and heads do not.
 */
export const FEE_MARK: Readonly<Record<FeeKindId, string>> = {
  trade: "🛒",
  spread: "📏",
  creation_redemption: "🔄",
  load: "📥",
  redemption_deduction: "✂️",
  fx: "💱",
  fx_spread: "💹",
  deposit: "💰",
  distribution_handling: "📬",
  corporate_event: "🏢",
  transfer_out: "📤",
  exit: "🚪",
  balance: "🧮",
  custody: "🗄️",
  variable_management: "📊",
  trustee: "🛡️",
  direct_expenses: "🧾",
  fund_management: "🧺",
  fixed_period: "📅",
  current_account: "🏦",
  insurance_premium: "☂️",
  own: "✏️",
};

/** The colour of a fee copied from another house's price list (`DealRead.copied`): its own, so it never shares a dot with the deal's fee of its kind. */
const COPIED = { bg: "bg-fee-copy", fill: "fill-fee-copy", stroke: "stroke-fee-copy", border: "border-fee-copy" };

/** A fee's colour: its kind's, or a copied fee's own where it is filled from another house's list (`copied`, a `FeeRef`'s `house`). */
export const feeColour = (kind: FeeKindId, copied?: string | boolean) => (copied ? COPIED : COLOUR[kind]);

/** A fee's swatch and name, the swatch never alone; `before` and `after`: words held to the name, after the swatch ("מתחילים ", ": "). */
export function FeeName({ fee, className, before, after }: { readonly fee: FeeRef; readonly className?: string; readonly before?: string; readonly after?: string }): ReactElement {
  return (
    <span className={cx("inline-flex items-center gap-2 min-w-0", className)}>
      <Swatch shape="box" className={cx("shrink-0", feeColour(fee.kind, fee.house).bg)} />
      <span className="min-w-0">
        {before}
        {refName(fee)}
        {after}
      </span>
    </span>
  );
}

/**
 * How the page shows a figure: one the site works out in whole units of its currency (`computedSum`); a rate a price list prints or the
 * person typed with every decimal it has ("0.0875%", `fmt.pctPrinted`), never rounded; a sum the person typed as they typed it
 * (`typedSum`); any other figure as its unit's rules say (a price list's sum whole where it is whole, "8 $", `fmt.usd`).
 */
export const sumDisplay = (v: SiteValue): ((n: number) => string | undefined) | undefined =>
  v.state === "computed" ? (n) => computedSum(n, v.unit) : v.unit.startsWith("pct") ? fmt.pctPrinted : v.state === "entered" ? (n) => typedSum(n, v.unit) : undefined;

/** A figure on the page: a sum as `sumDisplay` shows it. */
export const Fig = ({ value, prefix, className }: { readonly value: SiteValue; readonly prefix?: string; readonly className?: string }): ReactElement => <Num value={value} prefix={prefix} display={sumDisplay(value)} {...(className !== undefined && className !== "" ? { className } : {})} />;

/** How the page shows the sum a flat price holds up to: whole, as the price list prints it ("50 $"), else as any sum (`sumDisplay`). */
export const upToDisplay = (v: SiteValue) => (n: number): string | undefined => wholeSum(v.unit)(n) ?? sumDisplay(v)?.(n);

/** A figure with a lead held to it on one line (", מינימום 15 ₪"), and the period it is printed per where it has one (", מינימום 40 ₪ בחודש"). */
const Bound = ({ lead, value, per }: { readonly lead: string; readonly value: SiteValue; readonly per?: string }) => (
  <>
    , <Fig value={value} prefix={lead} />
    {per && <> {per}</>}
  </>
);

/**
 * A price in words around its figures: "0.25% מהפעולה, מינימום 15 ₪, מקסימום 25% מהפעולה", "0.005 $ לכל יחידה", "0.4% בשנה ממה
 * שמוחזק", "10 ₪ בחודש", "חינם". A flat price for a small action comes first: "2.85 $ לכל המרה עד 50 $. מעל זה 0.133% מההמרה, …". A
 * share of nothing whose minimum and maximum are one sum is that sum on each action ("11 $ לכל פעולה"), as the price lists print it. Every
 * figure reads as the fee's card shows it (`Fig`): a rate with every decimal the price list prints or the person typed ("0.0875%").
 * `saved`: the product saves (its fees are charged from what has built up), so a share of what is held reads "ממה שנצבר". A fee charged
 * inside a fund says so in place of what it is a share of. `ofSaid`: the words around the price say already what a share of what is held
 * is of (a lane under "אחוזים ממה שמוחזק"), so the price leaves it out ("0.1% בשנה").
 */
export function PriceWords({ price, kind, saved, insideFund, ofSaid, discount }: { readonly price: PriceView; readonly kind: FeeKindId; readonly saved?: boolean; readonly insideFund?: boolean; readonly ofSaid?: boolean; readonly discount?: boolean }): ReactElement {
  const p = copy.price;
  const f = price.figures;
  const of = p.of[kind] ?? p.of.default;
  let body: ReactNode;
  switch (price.form) {
    case "free":
      // a free price a template filled opens its record's source, as a sourced figure does
      body = price.free ? <Fig value={price.free} /> : p.free;
      break;
    case "action":
    case "perUnit": {
      const fixed = price.form === "action" && f.rate?.value === 0 && f.min && f.max && f.min.value === f.max.value;
      body = (
        <>
          {f.flat && f.upTo && (
            <>
              <Fig value={f.flat} /> {perActionWord(kind)}
              {p.flat.upTo}
              <Num value={f.upTo} display={upToDisplay(f.upTo)} />
              {p.flat.above}
            </>
          )}
          {fixed === true ? (
            <>
              <Fig value={f.min} /> {perActionWord(kind)}
            </>
          ) : (
            <>
              {price.form === "action" ? (
                <>
                  <Fig value={defined(f.rate, "f.rate is set here")} /> {of}
                </>
              ) : (
                <>
                  <Fig value={defined(f.amount, "f.amount is set here")} /> {p.perUnit}
                </>
              )}
              {f.min && <Bound lead={p.min} value={f.min} />}
              {f.max && <Bound lead={p.max} value={f.max} />}
            </>
          )}
          {/* the percent maximum and what it is a share of are one bound's phrase, never broken inside ("מקסימום 2% מהפעולה") */}
          {f.cap && (
            <>
              ,{" "}
              <span className="whitespace-nowrap">
                <Fig value={f.cap} prefix={p.max} /> {of}
              </span>
            </>
          )}
        </>
      );
      break;
    }
    case "held":
      body = (
        <>
          <Fig value={defined(f.rate, "f.rate is set here")} /> {p.per[defined(price.per, "price.per is set here")]}
          {ofSaid === true ? "" : ` ${insideFund === true ? p.insideFund : saved === true ? p.heldSaved : p.held}`}
          {price.every !== price.per && <>, {p.charged[defined(price.every, "price.every is set here")]}</>}
          {f.min && <Bound lead={p.min} value={f.min} {...(price.boundsEvery ? { per: p.per[price.boundsEvery] } : {})} />}
          {f.max && <Bound lead={p.max} value={f.max} {...(price.boundsEvery ? { per: p.per[price.boundsEvery] } : {})} />}
        </>
      );
      break;
    case "sum":
      body = (
        <>
          <Fig value={defined(f.amount, "f.amount is set here")} /> {p.per[defined(price.every, "price.every is set here")]}
        </>
      );
      break;
    case "perAction":
      body = (
        <>
          <Fig value={defined(f.amount, "f.amount is set here")} /> {perActionWord(kind)}
          {/* a percent maximum over the sum, said as a share's is ("11 $ לכל פעולה, מקסימום 2% מהפעולה") */}
          {f.cap && (
            <>
              ,{" "}
              <span className="whitespace-nowrap">
                <Fig value={f.cap} prefix={p.max} /> {of}
              </span>
            </>
          )}
        </>
      );
      break;
    case "perDollar":
      body = f.amount ? (
        <>
          <Fig value={f.amount} /> {copy.cases.parts.perDollar.tail}
        </>
      ) : null;
      break;
    default:
      assertNever(price.form);
  }
  // where the price is said whole, apart from its parts (a change between two periods), its discount goes with it: the price it changed
  // from or to is the price after the discount (F-116), so "0.1% ← 0.1%" never stands for a discounted price that rose
  const off = discount && f.discount && price.parts?.discount;
  return (
    <span>
      {body}
      {off && (
        <>
          , <Fig value={f.discount} prefix={copy.cases.parts.discount.lead} />
          {copy.cases.parts.discount.tail}
          {price.parts.discount.alsoMin ? copy.cases.parts.discount.alsoMin : ""}
        </>
      )}
    </span>
  );
}

/**
 * A cap that holds only in a case the deal does not state (F-113): a tag that the price was not checked and why, in a few words, and a
 * "?" that opens the caveat's words with the cap's rules.
 */
function CaveatTag({ caveat }: { readonly caveat: NonNullable<StandingView["caveat"]> }): ReactElement {
  return (
    <span className="inline-flex items-center gap-1">
      <Tag tone="outline" shape="roomy">
        {copy.standing.caveatTag[caveat.id]}
      </Tag>
      <HelpMark about={copy.standing.caveatAbout} text={copy.standing.caveat[caveat.id]} rules={caveat.rules} />
    </span>
  );
}

/** The tag of a price's standing against its cap; none where nothing is judged. Never colour alone: the tag is its words. */
export function StandingTag({ standing }: { readonly standing: StandingView }): ReactElement | null {
  const s = standing.standing;
  if (!s.judged) return standing.caveat ? <CaveatTag caveat={standing.caveat} /> : null;
  const tone = s.standing === "above" ? "blocked" : s.standing === "at" ? "neutral" : "outline";
  return (
    <Tag tone={tone} shape="roomy">
      {copy.standing.tag[s.standing]}
    </Tag>
  );
}

/**
 * What one price's standing says, after the price: below the cap, its share ("שהם 57% מהתקרה"); at it, that it is the most that may be
 * charged; above it, that the law allows less and the typed price stays; not judged, why. `binds` says whom a cap binds where it binds
 * some providers only. A cap with a caveat says nothing per price: its tag and "?" say it once (`CaveatTag`), or the cap's line where the law
 * sets no figure (`CapCaveat`).
 */
/** Whether a price's standing says more than the full stop that ends its line (`StandingWords`). */
const standingSays = (standing: StandingView): boolean => {
  const s = standing.standing;
  if (s.judged) return (s.standing === "below" && Boolean(standing.share)) || s.standing === "at" || s.standing === "above";
  return s.why === "binds" || s.why === "other-form" || s.why === "not-sourced";
};

function StandingWords({ standing, binds }: { readonly standing: StandingView; readonly binds?: string }): ReactElement {
  const s = standing.standing;
  const w = copy.standing;
  if (s.judged) {
    if (s.standing === "below" && standing.share)
      return (
        <>
          {w.share.before}
          <Num value={standing.share} display={fmt.share} />
          {w.share.after}
        </>
      );
    if (s.standing === "at") return <>. {w.at}</>;
    if (s.standing === "above") return <>. {standing.share ? w.above : w.banned}</>;
    return <>.</>;
  }
  if (s.why === "binds") return <>. {binds !== undefined && binds !== "" ? w.binds[binds] : ""}{w.bindsUnjudged}</>;
  if (s.why === "other-form") return <>. {w.otherForm}</>;
  if (s.why === "not-sourced") return <>. {w.notSourced}</>;
  return <>.</>;
}

/** What a cap the law sets no figure for, holding only in a case the deal does not state, says after "לא נמצאה תקרה בחוק" (F-113); none without one. */
function CapCaveat({ caveat }: { readonly caveat?: NonNullable<StandingView["caveat"]>["id"] | undefined }): ReactElement | null {
  return caveat ? <>. {copy.standing.caveat[caveat]}</> : null;
}


/**
 * That a bank may not charge a fee here, read as nothing charged (the rule table's `ban`), with the rules that ban it: as the rules' words,
 * or as the site's reading of them (`reading`); that a new bank is outside those rules for its first five years (BANK-51, among each ban's rules); and, where the
 * rules leave one, the distribution fee a bank may still charge on the units (MF-71). What a fee's card, its line in what the reading leaves out and the law
 * card say in place of "no price".
 */
export function BannedWords({ ban, fee }: { readonly ban: BanSaid; readonly fee?: string }): ReactElement {
  const w = copy.cases.ban;
  const said = ban.reading ? w.reading : w.law;
  // the ban's rules are one list (the rule table's `cite`), so the words that state the ban open them all
  return (
    <>
      {said.before}{" "}
      <Ruled id={ban.rules} {...(fee !== undefined && fee !== "" ? { name: copy.standing.bannedRules(fee) } : {})}>
        {said.stated}
      </Ruled>
      {said.after} {w.newBank}
      {ban.distribution && (
        <>
          {" "}
          <DistributionWords />
        </>
      )}
    </>
  );
}

/** The distribution fee a bank may still charge on money-market units where the fund's manager has no agreement with it, around MF-71's figure; nothing where the page holds no MF-71. */
function DistributionWords(): ReactElement | null {
  const data = useProvenanceData();
  const rule = data?.rules["MF-71"];
  const cap = data && rule ? ruleFigure(rule, "distribution_fee_max_without_agreement", data.today) : null;
  if (!cap) return null;
  const w = copy.cases.ban.distribution;
  return (
    <>
      {w.before} <Num value={cap} /> {w.after}
    </>
  );
}

/** The gender and number a word agreeing with a fee's name takes (`nameForms`); a fee of the person's own agrees with nothing, and takes the plain form. */
export const formOf = (f: Pick<FeeRef, "kind">) => (f.kind !== "own" && copy.nameForms[f.kind]?.g) || "m";

/**
 * A fee left out of the reading for a price not given (`UnpricedSaid`), as its card says it, with the alert's mark: "לא מחושבת: חסר מחיר
 * בניירות ערך בתל אביב, באינטרנט ובאפליקציה.", agreeing with the fee's name (`formOf`), then the way to the first case missing it ("למקרה
 * הזה"), or to the price of a fee whose price changes by nothing ("למחיר"), which `onOpen` opens.
 */
export function UnpricedNote({ fee, unpriced, onOpen }: { readonly fee: Pick<FeeRef, "kind">; readonly unpriced: UnpricedSaid; readonly onOpen: () => void }): ReactElement {
  const u = copy.unpriced;
  // read-only (the kit's `ReadOnly`): what is missing, with no way to give it
  const still = useReadOnly();
  return (
    <GapNote
      mark
      label={u.label[formOf(fee)]}
      reason={
        <>
          {u.noPrice(unpriced.where)}
          {!still && (
            <>
              {" "}
              <Button variant="inline" onClick={onOpen}>
                {unpriced.where !== null && unpriced.where !== "" ? u.toCase : u.toPrice}
              </Button>
            </>
          )}
        </>
      }
    />
  );
}

/** Why a fee is not read (`unreadReason`), as its card and its line in what the reading leaves out say it. `fee`: its name, heading the list the ban's words open. */
export function UnreadWords({ banned, noCurrency, notPrinted, unmatched, fee }: { readonly banned?: BanSaid | undefined; readonly noCurrency?: boolean; readonly notPrinted?: boolean; readonly unmatched?: boolean; readonly fee?: string }): ReactElement {
  const why = unreadReason({ banned, noCurrency, notPrinted, unmatched });
  if (why === "banned") return <BannedWords ban={defined(banned, "banned is set here")} {...(fee !== undefined && fee !== "" ? { fee } : {})} />;
  return <>{why === "noCurrency" ? copy.cases.noCurrency : why === "notPrinted" ? copy.cases.notPrinted : why === "unmatched" ? copy.cases.unmatched : copy.builder.facts.noPrice}</>;
}

/**
 * The cap's line: its figure, that the law sets none (F-113) with its caveat, or that it bans the fee here; nothing where the kind has no
 * line for the fee. A figure's caveat is said by the tag beside the fee's name (`CaveatTag`). The figure, or the words "לא נמצאה תקרה בחוק", is the control: its sheet holds the cap's source and the rules that set it, so
 * the line carries no rules of its own; a ban's words open the ban's rules. `fee`: the fee's name, which the control's spoken name says with what
 * it opens.
 */
export function CapRules({ cap, fee }: { readonly cap: CapLine; readonly fee: string }): ReactElement | null {
  if (cap.state === "absent") return null;
  if (cap.state === "banned")
    return (
      <p className="text-xs text-muted-foreground">
        <BannedWords ban={cap.ban} fee={fee} />
      </p>
    );
  return (
    <p className="text-xs text-muted-foreground">
      {cap.state === "none" ? (
        <Num value={cap.value} display={copy.standing.tag.none} name={copy.standing.noCapRules(fee)} />
      ) : (
        <>
          {copy.standing.capLine}
          <CapFigure value={cap.value} name={copy.standing.capRules(fee)} />
        </>
      )}
      {/* a cap with a figure says its caveat by the tag beside the fee's name (`CaveatTag`) */}
      {cap.state === "none" && <CapCaveat caveat={cap.caveat} />}
    </p>
  );
}

/**
 * Each price of a fee in the reading against its cap, a line each: the side where a sale is priced apart, and where a side has several
 * prices, "now" for the one in the reading's first month (`first`) and its month for each later one; then the price and its standing.
 */
function LawPrices({ row, saved, first }: { readonly row: LawRow; readonly saved: boolean; readonly first: MonthKey }): ReactElement {
  const binds = row.cap.state === "value" ? row.cap.binds : undefined;
  const many = (side: DealSide): boolean => row.prices.filter((x) => x.side === side).length > 1;
  return (
    <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
      {row.prices.map((x, k) => {
        const side = x.side === "all" ? "" : `${String(copy.sides[x.side])} `;
        const lead = !many(x.side) ? side : x.from === first ? `${side}${copy.standing.now}` : null;
        return (
          <li key={k}>
            {lead === null ? <When iso={x.from} lead={`${side}${copy.read.law.from}`} /> : lead}
            {lead === null && " "}
            <PriceWords price={x.price} kind={row.kind} saved={saved} />
            <StandingWords standing={x.standing} {...(binds ? { binds } : {})} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A fee against its cap (F-113), the block the law card draws for a fee with a cap: its name and the tag of its standing now (a later price's
 * standing is said with that price), or of its caveat where the cap holds only in a case the deal does not state, then `children` (its price or prices in words, and the cap's line where the place says it). It
 * reads the fee's law row of the reading, so the two never disagree. The standing is said in words only: no bar. Its container lays the
 * pieces out as a column. Nothing where the cap has no figure.
 */
function CapBlock({ row, name, tag, children }: { readonly row: LawRow; /** The fee's name as the place draws it (one that chooses the fee); its plain name otherwise. */ readonly name?: ReactNode; /** The standing's tag as the place draws it (one that leads to the law card); the plain tag otherwise. */ readonly tag?: ReactNode; readonly children?: ReactNode }): ReactElement | null {
  if (row.cap.state !== "value") return null;
  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        {name ?? <FeeName fee={row} className="font-medium" />}
        {tag !== undefined ? tag : row.now && <StandingTag standing={row.now} />}
      </span>
      {children}
    </>
  );
}

/**
 * A fee's law row whole, as the law card shows it: the block against its cap, each price from the reading's month on, and the cap's line.
 * A fee with one price on both sides whose standing says nothing more has its price on its name's line ("העברה החוצה · 0.25% מההעברה, …").
 * `name`: the fee's name as the place draws it, told whether words run on after it on its line (`inLine`).
 */
export function LawBlock({ row, saved, first, name }: { readonly row: LawRow; readonly saved: boolean; readonly first: MonthKey; readonly name?: (inLine: boolean) => ReactNode }): ReactElement {
  const one = row.prices.length === 1 && defined(row.prices[0], "row.prices has a first item").side === "all" && !standingSays(defined(row.prices[0], "row.prices has a first item").standing) ? defined(row.prices[0], "row.prices has a first item") : null;
  if (one)
    return (
      <CapBlock
        row={row}
        name={
          <span>
            {name ? name(true) : <FeeName fee={row} className="font-medium" />}
            <span className="text-sm text-muted-foreground">
              {copy.read.law.priceSep}
              <PriceWords price={one.price} kind={row.kind} saved={saved} />
            </span>
          </span>
        }
      >
        <CapRules cap={row.cap} fee={refName(row)} />
      </CapBlock>
    );
  return (
    <CapBlock row={row} name={name?.(false)}>
      <LawPrices row={row} saved={saved} first={first} />
      <CapRules cap={row.cap} fee={refName(row)} />
    </CapBlock>
  );
}

/** A cap's figure with its unit's words ("1.05% בשנה"), as the guide writes a cap. */
export function CapFigure({ value, name }: { readonly value: SiteValue; /** As `Num`'s. */ readonly name?: string }): ReactElement {
  const after = (guideBlocks.fees.unitAfter as Readonly<Record<string, string>>)[value.unit] ?? "";
  return (
    <>
      <Num value={value} name={name} />
      {after && ` ${after}`}
    </>
  );
}
