// One part of a price in the case open in place (method §10.6): its body, a small component looked up by the part's id (`BODIES`), around
// the boxes of its figures (`PriceFigure`); and a part the toolbox added that still asks for what it needs (a figure, a month, a fee),
// asking for it by what it asks (`PendingEdit`, the part registry's `ask`). Each is drawn the same way as the landing copy of the part a
// held or carried toolbox card would put there (`landing`, the kit's `Landing`), out of reach, before it is there.
import { useEffect, useState, type ComponentType, type ReactNode, type ReactElement } from "react";
import { dealCases, feeDeal as copy } from "../../copy";
import type { LinePart, OpenPart, OpenPending, PartField } from "../../lib/fee-deal/panel";
import { withDiscountOnMin, withMonths, withOffset, withThirdForm, withThirdWho } from "../../lib/fee-deal/edits/price";
import { type Side } from "../../lib/fee-deal/model";
import { hasCases, MONTHS, pricedOf, type Fee, type FeeDeal, type MonthKey, type Months, type Price, type Stage, type ThirdPrice } from "../../lib/fee-deal/model";
import { charged, onAction, ON_ACTION_FORMS } from "../../lib/fee-deal/offers/capabilities";
import { PARTS, setPart, type PartId, type PendingPart } from "../../lib/fee-deal/offers/parts";
import { partAt, samePlace, stillWaits, type Waiting } from "../../lib/fee-deal/places";
import type { PartGiven } from "../../lib/fee-deal/edits/cells";
import type { PendingWords } from "../../lib/fee-deal/part-words";
import { FEE_KIND_IDS, type FeeKindId } from "../../lib/fee-deal/shapes";
import { FigureField, InlineSelect, PartEdit, Switch, TextField, focusPartEdit, type Landing, type PartLift, type PartMark, type Settled } from "../kit";
import { partFieldId, partPlaceId, signText } from "./figures";
import { bringIntoView } from "./in-view";
import { IdRef } from "../provenance";
import { Fig, feeName, perActionWord } from "./words";
import { defined } from "@finance-tool/schema";

const cp = copy.cases.parts;

/** The icon before a part's first word: a minimum's, a maximum's (a percent maximum's too), a link's. */
export const PART_MARK: Partial<Readonly<Record<PartId, PartMark>>> = { min: "min", max: "max", cap: "max", maxPerSecurity: "max", offset: "link", refund: "link" };

/**
 * Where a pending part stands: its fee, its case (null for a slim fee), and the part waiting at the place it was added at, with that
 * place's prices as they were (places.ts `Waiting`: a price, or a side's prices for the month a price changes from).
 */
export interface Pending extends Waiting {
  readonly fee: string;
  readonly case: string | null;
}

/**
 * The pending part once `next` is set over `now`: `now` itself where `next` is the same part in the same place among the same prices (a
 * second tap or drop of its card), so the part already drawn stays the one drawn, and its box, which took the focus once, takes it no more.
 */
export const pendingAfter = (now: Pending | null, next: Pending | null): Pending | null =>
  now && next && now.fee === next.fee && now.case === next.case && now.part === next.part && samePlace(now.place, next.place) && now.seen === next.seen ? now : next;

/**
 * Whether pending part `p` still waits in deal `deal`: its fee and its case are there, and it still waits at its place (`stillWaits`).
 * A change that leaves it no place (its side's prices changed, its side or its price gone, a price that can no longer hold it) drops it;
 * any other change leaves it waiting.
 */
export function pendingStands(deal: FeeDeal, p: Pending): boolean {
  const fee = deal.fees.find((f) => f.id === p.fee);
  if (!fee || hasCases(fee) !== (p.case !== null) || (hasCases(fee) && !fee.cases.some((c) => c.id === p.case))) return false;
  return stillWaits(fee.kind, pricedOf(fee, p.case ?? undefined), p);
}

/** Whether the pending part `now` is drawn for the first time, so its box takes the focus: it is not the one `shown` was, whose box had it. */
export const pendingFresh = (now: Pending | null, shown: Pending | null): boolean => now !== null && now !== shown;

/** A word of a part trimmed of the spaces it carries to stand in a sentence. */
export const bare = (s: string | undefined): string | undefined => s?.trim();

/** Words said fainter beside a part's boxes. */
const quiet = (t: ReactNode) => (t ? <span className="text-muted-foreground">{t}</span> : null);

const monthOptions = (words: Readonly<Record<number, string>>) => MONTHS.map((m) => ({ id: String(m), name: defined(words[m], "m is inside words") }));

/**
 * Where a part's body stands, and what it can do there: the fee, its case and the price (price `k` on `side`, ending at `until`, among
 * `stages`), the deal (an offset names its fees), a field's spoken name (`label`), an edit of the price (`edit`) or of the fee (`onFee`),
 * a figure's box (`box`), and the price's currency chooser, which the part it stands beside draws (`OpenPart.chooser`).
 */
export interface PartPlace {
  readonly fee: Fee;
  readonly caseId?: string;
  readonly side: Side;
  readonly k: number;
  readonly until?: MonthKey;
  readonly stages: readonly Stage[];
  readonly price: Price;
  readonly deal: FeeDeal;
  readonly label: (field: string) => string;
  readonly edit: (fn: (p: Price) => Price) => void;
  readonly onFee: (f: Fee) => void;
  /** A figure's box; `unit` replaces its sign in the box (the price's currency chooser, beside the number as a sign is). */
  readonly box: (part: PartId, f: PartField, opts?: { readonly optional?: boolean; readonly unit?: ReactNode }) => ReactNode;
  readonly chooser: ReactNode;
}

interface BodyProps {
  readonly part: OpenPart;
  readonly at: PartPlace;
}

/**
 * A price's figure, a share's or a sum's, with the currency chooser where it stands beside it (a sum's in its box, after the number, as
 * its sign would be; a share's after the box, for the price's sums), and the words after it.
 */
const MainBody = ({ part, at }: BodyProps) => (
  <>
    {at.box(part.id, defined(part.fields[0], "part.fields has a first item"), part.chooser && defined(part.fields[0], "part.fields has a first item").bare && at.chooser ? { unit: at.chooser } : {})}
    {part.chooser && !defined(part.fields[0], "part.fields has a first item").bare && at.chooser}
    {quiet(bare(part.words.tail))}
    {part.words.questions?.map((q) => <IdRef key={q} id={q} />)}
  </>
);

/** A share of what is held: its rate, the months it is for, and how often it is charged. */
function HeldBody({ part, at }: BodyProps): ReactElement | null {
  const price = at.price;
  if (price.form !== "held") return null;
  return (
    <>
      {at.box(part.id, defined(part.fields[0], "part.fields has a first item"))}
      <InlineSelect chip label={at.label(copy.panel.per)} options={monthOptions(copy.panel.perOptions)} value={String(price.per)} onChange={(v) => v && at.edit((x) => withMonths(x, "per", Number(v) as Months))} />
      <InlineSelect label={copy.panel.every} options={monthOptions(copy.panel.everyOptions)} value={String(price.every)} onChange={(v) => v && at.edit((x) => withMonths(x, "every", Number(v) as Months))} />
    </>
  );
}

/** A sum per period: its sum and its period. */
function SumBody({ part, at }: BodyProps): ReactElement | null {
  const price = at.price;
  if (price.form !== "sum") return null;
  return (
    <>
      {at.box(part.id, defined(part.fields[0], "part.fields has a first item"))}
      <InlineSelect chip label={at.label(copy.panel.sumEvery)} options={monthOptions(copy.panel.sumEveryOptions)} value={String(price.every)} onChange={(v) => v && at.edit((x) => withMonths(x, "every", Number(v) as Months))} />
    </>
  );
}

/** A discount: its share, and whether it is off the minimum too (F-116). */
function DiscountBody({ part, at }: BodyProps): ReactElement {
  const price = at.price;
  return (
    <>
      {at.box(part.id, defined(part.fields[0], "part.fields has a first item"))}
      {quiet(bare(cp.discount.tail))}
      {onAction(price) && price.discount && <Switch label={cp.discountOnMin} checked={Boolean(price.discount.alsoMin)} onChange={(on) => at.edit((x) => withDiscountOnMin(x, on))} />}
    </>
  );
}

/** A third party's fee (F-117): whose it is, its figure's form or none, and its figures. */
function ThirdBody({ part, at }: BodyProps): ReactElement | null {
  const price = at.price;
  if (!onAction(price) || !price.third) return null;
  return (
    <>
      <TextField inline labelHidden label={at.label(cp.thirdWho)} placeholder={cp.thirdWho} value={price.third.who ?? ""} onChange={(v) => at.edit((x) => withThirdWho(x, v))} />
      <InlineSelect
        chip
        label={at.label(cp.thirdForm)}
        options={[{ id: "none", name: cp.thirdNone }, ...ON_ACTION_FORMS.map((f) => ({ id: f, name: defined(copy.panel.forms[f], "f is inside copy.panel.forms") }))]}
        value={price.third.price?.form ?? "none"}
        onChange={(v) => v && at.edit((x) => withThirdForm(x, v === "none" ? null : (v as ThirdPrice["form"])))}
      />
      {part.fields.map((f) => (
        <span key={f.figure} className="inline-flex items-center gap-2">
          {f.figure !== "third" && quiet(f.figure === "thirdMin" ? copy.panel.min : copy.panel.max)}
          {at.box(part.id, f, { optional: f.figure !== "third" })}
        </span>
      ))}
    </>
  );
}

/** A price for a limited time: the month it ends. */

/** A minimum or a maximum: its sum, which may be emptied, with the currency chooser where it stands beside it. */
const BoundBody = ({ part, at }: BodyProps) => (
  <>
    {at.box(part.id, defined(part.fields[0], "part.fields has a first item"), { optional: true, ...(part.chooser && at.chooser ? { unit: at.chooser } : {}) })}
    {quiet(bare(part.words.tail))}
  </>
);

/** A percent maximum: its percent, which may be emptied. */
const CapBody = ({ part, at }: BodyProps) => (
  <>
    {at.box(part.id, defined(part.fields[0], "part.fields has a first item"), { optional: true })}
    {quiet(bare(part.words.tail))}
  </>
);

/** A flat price for a small action: its price, and the sum it holds up to. */
const FlatBody = ({ part, at }: BodyProps) => (
  <>
    {at.box(part.id, defined(part.fields[0], "part.fields has a first item"))}
    {quiet(bare(perActionWord(at.fee.kind)))}
    {quiet(copy.panel.upTo[at.fee.kind] ?? copy.panel.upTo.default)}
    {at.box(part.id, defined(part.fields[1], "1 is inside part.fields"))}
  </>
);

/** An offset: the fee it is offset against, said around its choice. */
function OffsetBody({ at }: BodyProps): ReactElement | null {
  const price = at.price;
  if (!charged(price) || !price.offset) return null;
  return (
    <>
      <OffsetChoice deal={at.deal} fee={at.fee} value={price.offset.kind} label={at.label(cp.offset)} onChange={(kind) => at.edit((x) => withOffset(x, kind))} />
      {quiet(bare(cp.offsetOf.tail))}
    </>
  );
}

/** A refund: its sum. */
const RefundBody = ({ part, at }: BodyProps): ReactElement => <>{at.box(part.id, defined(part.fields[0], "part.fields has a first item"))}</>;

/** A free price: a template's is its sourced value, which opens its record's source; the person's is said by its lead alone. */
const FreeBody = ({ part }: BodyProps) => (part.words.figure ? <Fig value={part.words.figure} /> : null);

/** A part said in words alone (a note, a sale priced apart), with what it says fainter. */
const QuietBody = ({ part }: BodyProps): ReactElement => <>{part.words.quiet !== undefined && part.words.quiet !== "" ? quiet(bare(part.words.quiet)) : null}</>;

/** Each part's body, and the words it leads with where they are not its words' own (an offset's: its choice of fee is said around it). */
const BODIES: Readonly<Record<LinePart, { readonly Body: ComponentType<BodyProps>; readonly lead?: string }>> = {
  share: { Body: MainBody },
  perUnit: { Body: MainBody },
  perAction: { Body: MainBody },
  perDollar: { Body: MainBody },
  held: { Body: HeldBody },
  sum: { Body: SumBody },
  free: { Body: FreeBody },
  discount: { Body: DiscountBody },
  third: { Body: ThirdBody },
  min: { Body: BoundBody },
  max: { Body: BoundBody },
  cap: { Body: CapBody },
  flat: { Body: FlatBody },
  maxPerSecurity: { Body: CapBody },
  offset: { Body: OffsetBody, lead: cp.offsetOf.lead },
  refund: { Body: RefundBody },
  unfilled: { Body: QuietBody },
  unfilledClerk: { Body: QuietBody },
  unfilledClerkAbroad: { Body: QuietBody },
  capRead: { Body: QuietBody },
  partial: { Body: QuietBody },
  inTrade: { Body: QuietBody },
  sale: { Body: QuietBody },
};

/**
 * One part of the open case's price in edit: its icon and lead, its body, and its bin (`onRemove`; a charge's makes the price free; none
 * for a free price); carried from its own surface as `lift`, where it can be. With `landing`, the landing copy of the part a toolbox card
 * would put on the price (`at`: the price as the card's tap leaves it), its bin kept for its room.
 */
export function PartLine({ part, at, onRemove, lift, landing }: { readonly part: OpenPart; readonly at: PartPlace; readonly onRemove: (() => void) | undefined; readonly lift?: PartLift; readonly landing?: Landing }): ReactElement {
  const { Body, lead } = BODIES[part.id];
  return (
    <PartEdit {...(landing ? { landing } : { id: partFieldId(at.fee.id, partPlaceId(at.side, at.k, part.id)) })} kind={part.kind} mark={PART_MARK[part.id]} lead={bare(lead ?? part.words.lead)} onRemove={onRemove} removeLabel={at.label(dealCases.removePart)} {...(lift ? { lift } : {})}>
      <Body part={part} at={at} />
    </PartEdit>
  );
}

/** The fee an offset is against: the deal's other fees, else every fee the site names (the reading states it, as method §10.6 says under "What the page states and does not compute"; it reads no figure of it). */
function OffsetChoice({ deal, fee, value, label, onChange }: { readonly deal: FeeDeal; readonly fee: Fee; readonly value: FeeKindId | null; readonly label: string; readonly onChange: (kind: FeeKindId) => void }): ReactElement {
  const others = [...new Set(deal.fees.filter((f) => f.id !== fee.id).map((f) => f.kind))];
  const kinds = others.length ? others : FEE_KIND_IDS.filter((k) => k !== "own");
  return <InlineSelect chip label={label} all={value === null ? copy.cases.parts.offsetPick : undefined} options={kinds.map((k) => ({ id: k, name: feeName(k) }))} value={value} onChange={(v) => v && onChange(v as FeeKindId)} />;
}

/**
 * What a part the toolbox added, still asking for what it needs, hands to the page: `onDone`, given or dropped; `fresh`, whether it is
 * drawn for the first time, so its box takes the focus, and `onShown` once it has been. One left waiting while its fee changed by
 * something, drawn again when the fee is back to one price, is not fresh and leaves the focus where it is.
 */
export interface PendingHands {
  readonly onDone: () => void;
  readonly fresh: () => boolean;
  readonly onShown: () => void;
}

/**
 * A part the toolbox added that asks, where it will stand, for what it needs (`pending`, as the panel gives it: what it asks, the price it
 * goes on, its words, its box's spoken name and sign): an offset its fee, a bound or a percent maximum its figure,
 * whose box takes the focus as it first appears (`hands.fresh`).
 */
export function PendingEdit({ fee, caseId, pending, deal, name, onFee, hands }: { readonly fee: Fee; readonly caseId?: string; readonly pending: OpenPending; readonly deal: FeeDeal; readonly name: string; readonly onFee: (f: Fee) => void; readonly hands: PendingHands }): ReactElement {
  const onDone = hands.onDone;
  const { part, figure } = pending;
  const asksFigure = figure !== undefined;
  // the part asks where it stands: drawn for the first time, its box takes the focus, above a phone's pinned sheet
  const [fresh] = useState(hands.fresh);
  useEffect(() => {
    hands.onShown();
    if (!fresh || !asksFigure) return;
    const box = document.getElementById(partFieldId(fee.id, `${part}-pending`));
    box?.focus({ preventScroll: true });
    bringIntoView(box?.closest("[data-lift]"));
  }, []);
  // the part given by Enter: its box is drawn anew as the part it now is, and the focus goes on to it (given by the focus leaving, the
  // focus stays where it went)
  const done = (next: Fee, box?: string): void => {
    onFee(next);
    onDone();
    if (box !== undefined && box !== "")
      requestAnimationFrame(() => {
        const el = document.getElementById(partFieldId(fee.id, box)) as HTMLInputElement | null;
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });
  };
  return <PendingLine fee={fee} {...(caseId !== undefined && caseId !== "" ? { caseId } : {})} pending={pending} deal={deal} name={name} onGive={done} onDrop={onDone} />;
}

/** The landing copy of a part a held or carried toolbox card would leave asking for what it needs here (`PendingEdit`, before it is there). */
export function PendingLanding({ fee, caseId, pending, deal, name, landing }: { readonly fee: Fee; readonly caseId?: string; readonly pending: OpenPending; readonly deal: FeeDeal; readonly name: string; readonly landing: Landing }): ReactElement {
  return <PendingLine fee={fee} {...(caseId !== undefined && caseId !== "" ? { caseId } : {})} pending={pending} deal={deal} name={name} onGive={() => undefined} onDrop={() => undefined} landing={landing} />;
}

/**
 * A pending part's line, where it asks (`PendingEdit`) or as its landing copy (`landing`, its box with no id of its own): its lead, its
 * empty box or its choice of fee, and its bin. What is given hands on the fee with the part in it, and the box the focus goes on to
 * (`onGive`, given by Enter on a price); its bin drops it (`onDrop`).
 */
function PendingLine({ fee, caseId, pending, deal, name, onGive, onDrop, landing }: { readonly fee: Fee; readonly caseId?: string; readonly pending: OpenPending; readonly deal: FeeDeal; readonly name: string; readonly onGive: (next: Fee, box?: string) => void; readonly onDrop: () => void; readonly landing?: Landing }): ReactElement {
  const { part, ask, place, words, field, sign, figure } = pending;
  const at = partAt(place, caseId);
  const label = copy.builder.fieldName(name, field);
  const tail = bare(words.tail);
  let body: ReactNode;
  if (ask === "fee") {
    body = (
      <>
        <OffsetChoice deal={deal} fee={fee} value={null} label={label} onChange={(kind) => onGive(setPart(fee, part, true, { ...at, against: kind }))} />
        <span className="text-muted-foreground">{tail}</span>
      </>
    );
  } else {
    body = <AmountBox {...(landing ? {} : { id: partFieldId(fee.id, `${part}-pending`) })} label={label} sign={sign} tail={tail} onCommit={(n, by) => onGive(setPart(fee, part, true, { ...at, value: n }), by === "enter" && place.on === "price" ? `${partPlaceId(place.side, place.k, part)}-${String(figure)}` : undefined)} />;
  }
  return (
    <PartEdit kind={PARTS[part].kind} mark={PART_MARK[part]} lead={bare(words.lead)} onRemove={onDrop} removeLabel={copy.builder.fieldName(name, dealCases.removePart)} asking={figure !== undefined} {...(landing ? { landing } : {})}>
      {body}
    </PartEdit>
  );
}

/**
 * The box a part that asks an amount is asked in: empty, its sign inside it (a percent, or the currency its sums are kept in), the words
 * after it. The amount is given whole when the box is left or Enter is pressed (`settles`, and `by` says which), as giving it puts the
 * part in its place; Escape, or a box left empty, gives nothing.
 */
function AmountBox({ id, label, sign, tail, onCommit }: { readonly id?: string; readonly label: string; readonly sign: string | undefined; readonly tail: string | undefined; readonly onCommit: (n: number, by: Settled) => void }): ReactElement {
  const shown = signText(sign ?? "pct");
  return <FigureField value={null} label={label} unit={shown} sign={shown} tight settles {...(id !== undefined && id !== "" ? { id } : {})} words={<span className="text-muted-foreground">{tail}</span>} onCommit={(n, by) => onCommit(n, by ?? "left")} />;
}

/**
 * A part that asks for something, added from the toolbox to several cases at once (every case of a fee, or a grid row's): asked once for
 * them all, where they stand, as the open case asks it for one case (`PendingEdit`), in the words, box name and sign every one of them
 * asks it with (`askAcross`): an amount in its box, which takes the focus as it appears, or the fee an offset is against. What is given
 * (`onGive`: by Enter or by leaving the box, `by`; a fee once chosen) puts the part in each of them; its bin drops it (`onDrop`). Nothing
 * is put in before the person has given it whole.
 */
export function AskOnce({ fee, deal, part, words, name, onGive, onDrop }: { readonly fee: Fee; readonly deal: FeeDeal; readonly part: PendingPart; readonly words: PendingWords; readonly name: string; readonly onGive: (given: PartGiven, by: Settled) => void; readonly onDrop: () => void }): ReactElement {
  // its box's id, which the page looks for; the part's own, which takes the focus into its box or its choice
  const box = partFieldId(fee.id, `${part}-across`);
  const id = `${box}-part`;
  const label = copy.builder.fieldName(name, words.field);
  const tail = bare(words.words.tail);
  useEffect(() => {
    const at = focusPartEdit(id);
    bringIntoView(at?.closest("[data-lift]") ?? at);
  }, []);
  const body =
    PARTS[part].ask === "fee" ? (
      <>
        <OffsetChoice deal={deal} fee={fee} value={null} label={label} onChange={(kind) => onGive({ against: kind }, "left")} />
        <span className="text-muted-foreground">{tail}</span>
      </>
    ) : (
      <AmountBox id={box} label={label} sign={words.sign} tail={tail} onCommit={(n, by) => onGive({ value: n }, by)} />
    );
  return (
    <PartEdit id={id} kind={PARTS[part].kind} mark={PART_MARK[part]} lead={bare(words.words.lead)} onRemove={onDrop} removeLabel={copy.builder.fieldName(name, dealCases.removePart)} asking={PARTS[part].ask !== "fee"}>
      {body}
    </PartEdit>
  );
}
