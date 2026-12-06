// What enters the deal (method §10.6, `builder`). "על מה העסקה" (`SetupStrip`): a deal with no kind yet chooses one in full; once it has one,
// a line over its fees, as it is seldom changed, says its kind with the way to change it, in the provident family its company and track,
// and at its end the button that fills a new deal from a price list, with the price list it was filled from under the line.
// "העמלות בעסקה" (`FeesColumn`): its fees, grouped by what each is charged on under the summary's group headings, a group shown only while
// the deal has a fee in it, each fee in its block (fee-block.tsx). A fee just taken away leaves the page's undo line (`UndoLine`) in its
// place, in the block's room for a moment before it closes up to the line; another kind that takes fees away leaves it under the kind. After the groups, one quiet line offers the
// fees the deal could add: the kind's usual ones it lacks first, then the rarer ones and a fee of the person's own; a fee added lands in
// its group, open, and takes the focus in its first box. A block under the pointer or the focus marks the fee in the summary. A fee's
// duplicate and bin stand after its name (on a closed card under a resting fine pointer, on an open one always), and a press on its card
// moved carries it to another place in its group; a duplicate stands right after its fee.
import { useRef, useState, type ReactNode, type ReactElement } from "react";
import type { ProductId } from "@finance-tool/schema";
import { feeDeal as copy } from "../../copy";
import type { Builder } from "../../lib/fee-deal/rows";
import type { DealKind } from "../../lib/fee-deal/kinds";
import { newFee, pricesOn, type Fee, type FeeDeal } from "../../lib/fee-deal/model";
import { offerFor } from "../../lib/fee-deal/offers/offer";
import { groupKey, groupOn, type DealRead } from "../../lib/fee-deal/deal-read";
import { templateSource, type LeftOut } from "../../lib/fee-deal/templates";
import type { LeftOutView } from "../../lib/left-out";
import type { UndoWhat } from "../../lib/fee-deal/undo";
import { FEE_KIND_IDS, holdsFunds, type FeeKindId } from "../../lib/fee-deal/shapes";
import { useIsoLayoutEffect } from "../../lib/hooks";
import { Copy } from "lucide-react";
import { AddLine, Button, ChoiceChips, DropZone, FeePalette, GroupHead, KnobButton, RemoveButton, Section, Step, StepStrip, focusPartEdit, useCanDrag, useLiftFrom, type AddItem, type PaletteItem } from "../kit";
import { liftDrop, liftId, liftedOf, liftTakes } from "../../lib/fee-deal/lifted";
import { keepPicks } from "../../lib/fee-deal/cases";
import { partFieldId } from "./figures";
import { bringIntoView } from "./in-view";
import { useFeeMark } from "./links";
import { FeeBlockView, type AskOf, type BlockActions, type FeeSlot, type OpenHere } from "./fee-block";
import { TemplateNote } from "./picker";
import { CopyFee } from "./copy-fee";
import { UndoLine } from "./undo-line";
import { feeColour, feeName } from "./words";
import type { HouseAverages } from "../../lib/house-averages";
import type { Refusal } from "./use-deal-document";
import { defined } from "@finance-tool/schema";

const b = copy.builder;

/** The page's undo line, where it stands among the fees: in the place of a fee taken away, in that fee's group. */
export interface FeeUndoLine {
  readonly what: Extract<UndoWhat, { readonly kind: "remove" }>;
  /** The fee taken away, whose group the line stands in. */
  readonly fee: Fee;
  /** What happened, in words: the live region says the same. */
  readonly words: string;
  readonly onUndo: () => void;
  readonly onHold: (held: boolean) => void;
  /** Whether the line takes the focus as it appears (`UndoLine`). */
  readonly take: () => boolean;
}

/** The page's undo line of another kind of product that took fees away: it stands under the kind. */
export type KindUndoLine = Omit<FeeUndoLine, "what" | "fee">;

/** The deal's fees in the order they stand on the page (`groupsOf`): a fee taken away hands the toolbox to the one under it there. */
export const shownFeeOrder = (fees: readonly Fee[], groupOf: (fee: Fee) => string): readonly string[] => groupsOf(fees, groupOf, null).flatMap(([, items]) => items.flatMap((it) => (it === "line" ? [] : [it.fee.id])));

/**
 * What in a fee takes the focus once drawn: its card (a fee put back by the undo), its first box (a fee just added, a price put in another
 * form), or a part just added to its open case (`part`, the part's place as `partPlaceId` names it), at its first box or choice, else the part
 * itself (`focusPartEdit`).
 */
export type FeeFocus = { readonly fee: string; readonly on: "card" | "box" } | { readonly fee: string; readonly on: "part"; readonly part: string };


export function SetupStrip({ deal, kinds, offered, onPickTrack, onTemplates, filled, kindLine, onKind }: {
  readonly deal: FeeDeal;
  readonly kinds: readonly DealKind[];
  /** The products the picker offers (`productOffered`); a saved deal of another still opens with its own. */
  readonly offered: readonly DealKind[];
  /** Opens the track picker from the button tapped, where the deal's kind has tracks (the provident family); null elsewhere. */
  readonly onPickTrack: ((from: HTMLElement) => void) | null;
  /** Opens the price lists' picker from the button tapped, whose choice fills a new deal, where the deal's kind has price lists; null elsewhere. */
  readonly onTemplates: ((from: HTMLElement) => void) | null;
  /** What the template the deal was filled from left out, and what a house's record says its price leaves out (D106); null where no template filled it. */
  readonly filled: { readonly left: readonly LeftOut[]; readonly leftOut: LeftOutView | null; readonly averages?: HouseAverages } | null;
  /** The undo line of another kind just chosen that took fees away; null where none stands. */
  readonly kindLine: KindUndoLine | null;
  /** Another kind chosen for the deal. */
  readonly onKind: (kind: ProductId) => void;
}): ReactElement {
  const kind = kinds.find((k) => k.id === deal.kind) ?? null;
  // a choice opened in the strip belongs to the deal it was opened in (kept by its id): another deal opens with it closed. The strip is not
  // remounted for it, so the track button the picker opened from keeps the focus it gets back.
  const [pickingIn, setPickingIn] = useState<string | null>(null);
  const picking = pickingIn === deal.id;
  const setPicking = (open: boolean): void => setPickingIn(open ? deal.id : null);
  const root = useRef<HTMLDivElement>(null);
  // a kind just chosen hands the focus to the next step's control on the strip (the track's, else the price lists'), where the chips it was
  // chosen in leave; a kind with neither (a current account, a deposit, a makam) hands it to the next thing on the page, the fees' add line
  const kindChosen = useRef(false);
  useIsoLayoutEffect(() => {
    if (!kindChosen.current) return;
    kindChosen.current = false;
    // the undo line of a kind that took fees away has the focus already
    if (!kindLine) (root.current?.querySelector<HTMLElement>("[data-next-step]") ?? document.querySelector<HTMLElement>("[data-fees-add] button"))?.focus();
  }, [deal.kind]);
  const track = deal.template && templateSource(deal.template.id) === "track" ? deal.template : null;
  const house = deal.template && templateSource(deal.template.id) === "house" ? deal.template : null;
  const kindChips = (
    <ChoiceChips
      wrap
      bleed=""
      ids={offered.map((k) => k.id)}
      labels={Object.fromEntries(offered.map((k) => [k.id, k.name]))}
      value={deal.kind}
      ariaLabel={b.kindsAria}
      onChange={(id: ProductId) => {
        kindChosen.current = true;
        onKind(id);
        setPicking(false);
      }}
    />
  );
  // a deal with no kind yet: the first step in full, its kinds to choose from
  if (!kind)
    return (
      <Section title={b.title} level="kick" heading="h2">
        <div ref={root} className="flex flex-col gap-4">
          <Step n={1} title={b.kind}>
            {kindChips}
          </Step>
        </div>
      </Section>
    );
  const template = track ?? house;
  return (
    <div ref={root}>
      <StepStrip
        heading={b.title}
        steps={[
          {
            id: "kind",
            title: b.kind,
            value: kind.name,
            action: (
              <Button variant="quiet" size="sm" flush onClick={() => setPicking(!picking)} aria-expanded={picking}>
                {picking ? b.close : b.kindChange}
              </Button>
            ),
          },
          ...(onTemplates
            ? [
                {
                  id: "house",
                  title: b.house,
                  value: house ? house.name : b.houseNone,
                  action: (
                    <Button variant="quiet" size="sm" flush data-next-step="" onClick={(e) => onTemplates(e.currentTarget)}>
                      {house ? b.houseOther : b.housePick}
                    </Button>
                  ),
                },
              ]
            : []),
          ...(!holdsFunds(kind.id) && onPickTrack
            ? [
                {
                  id: "track",
                  title: b.track,
                  value: track ? track.name : b.trackNone,
                  action: (
                    <Button variant="quiet" size="sm" flush data-next-step="" onClick={(e) => onPickTrack(e.currentTarget)}>
                      {b.trackPick}
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      >
        {picking && kindChips}
        {kindLine && (
          <UndoLine key={`undo:product:${String(deal.kind)}`} as="div" onUndo={kindLine.onUndo} onHold={kindLine.onHold} take={kindLine.take} refocusOnUndo refocus={() => root.current?.querySelector<HTMLElement>("button")}>
            {kindLine.words}
          </UndoLine>
        )}
        {template && filled && <TemplateNote template={template} left={filled.left} leftOut={house ? filled.leftOut : null} {...(house && filled.averages ? { averages: filled.averages } : {})} />}
      </StepStrip>
    </div>
  );
}

/**
 * The order the fees' groups stand in: the actions a deal is mostly about (a purchase or sale, a conversion, a deposit, a payout), what is
 * held, the account, a transfer out, any other action, cover, and what is not said.
 */
const GROUP_ORDER = ["action:trade", "action:conversion", "action:deposit", "action:distribution", "held", "heldSaved", "account", "action:transfer_out", "action:none", "cover", "unsaid"];
const groupRank = (key: string): number => {
  const k = GROUP_ORDER.indexOf(key);
  return k < 0 ? GROUP_ORDER.length : k;
};

/**
 * A fee's group among the cards: the heading key of what it is charged on (F-111, `groupOn`), by its first price that is not free, so a
 * fee free for a while stands where it will be charged; what is held reads "what has built up" in a product that saves.
 */
export function feeGroup(read: Pick<DealRead, "engine">, fee: Fee, saved: boolean): string {
  const stages = pricesOn(fee, "buy");
  const stage = stages.find((s) => s.price.form !== "free") ?? defined(stages[0], "stages has a first item");
  const on = groupOn(read, { id: fee.id, kind: fee.kind, stages }, stage.price);
  return on.on === "held" && saved ? "heldSaved" : groupKey(on);
}

/**
 * The page's undo line of a change to one fee's cases or prices (a case, a thing, a price taken away): it stands under the fee's block.
 * A price made free by its charge's bin (`inCase`) leaves it in the open case, under its parts, where the change was made, while that case is open
 * (`caseId`, none for a fee whose price changes by nothing). A thing taken away (`thing`, its place) gives the focus back, on "ביטול", to
 * its place in the band's head (its chip where the fee is open, else its bin), else to the open case, brought into view.
 */
export type CaseUndoLine = KindUndoLine & { readonly feeId: string; readonly inCase?: { readonly caseId: string | null }; readonly thing?: number };

/**
 * The fees in their groups, each group with its fees in one order by the fee's kind (`FEE_KIND_IDS`: a trade before its conversion),
 * whatever order a template filled them in, and fees of one kind in the deal's order; by their ranks where the person moved one (a fee's
 * card moved by its grip, `Rank`: the page's order, never the reading's); the line of a fee taken away (`line`) stands in that
 * fee's group, where its block was. The groups stand in `GROUP_ORDER`.
 */
type Item = { readonly fee: Fee; readonly i: number } | "line";
function groupsOf(fees: readonly Fee[], groupOf: (fee: Fee) => string, line: FeeUndoLine | null): [string, readonly Item[]][] {
  const ranked = fees.some((f) => f.rank !== undefined);
  const before = (a: { readonly fee: Fee; readonly i: number }, b2: { readonly fee: Fee; readonly i: number }): number =>
    (ranked ? (a.fee.rank ?? Infinity) - (b2.fee.rank ?? Infinity) : FEE_KIND_IDS.indexOf(a.fee.kind) - FEE_KIND_IDS.indexOf(b2.fee.kind)) || a.i - b2.i;
  const byGroup = new Map<string, Item[]>();
  fees
    .map((fee, i) => ({ fee, i }))
    .toSorted(before)
    .forEach((it) => {
      const key = groupOf(it.fee);
      byGroup.set(key, [...(byGroup.get(key) ?? []), it]);
    });
  if (line) {
    const key = groupOf(line.fee);
    const items = byGroup.get(key) ?? [];
    const at = items.findIndex((it) => it !== "line" && before(it, { fee: line.fee, i: line.what.at }) >= 0);
    items.splice(at < 0 ? items.length : at, 0, "line");
    byGroup.set(key, items);
  }
  return [...byGroup].toSorted(([a], [b2]) => groupRank(a) - groupRank(b2));
}

/** The item a fee of the palette is dragged as, and the fee kind a dragged item names (null: no fee of the palette). */
export const paletteDrag = (kind: FeeKindId): string => `fee:${kind}`;
const draggedFee = (item: string): FeeKindId | null => (item.startsWith("fee:") ? (item.slice(4) as FeeKindId) : null);

/**
 * The fees the deal can still take, as the palette shows them: the kind's usual ones it lacks, then the rarer ones and a fee of the
 * person's own, each with the heading of what it is charged on (`feeGroup`, of the fee as the deal would add it, in the first form its
 * product is offered it in).
 */
export function paletteItems(view: Builder, read: Pick<DealRead, "engine">, product: DealKind | null, saves: boolean): readonly PaletteItem[] {
  const item = (kind: FeeKindId, rare: boolean): PaletteItem => ({
    id: kind,
    dot: feeColour(kind).bg,
    name: feeName(kind),
    line: copy.on[feeGroup(read, newFee(kind, undefined, offerFor(product, kind).usual ?? undefined), saves)] ?? "",
    rare,
    drag: paletteDrag(kind),
  });
  return [...view.suggestions.usual.map((k) => item(k, false)), ...view.suggestions.rarer.map((k) => item(k, true))];
}

/** How the palette copies a fee from another house's price list (`CopyFee`); none where the deal's kind has no price lists. */
export type CopyHands = Parameters<typeof CopyFee>[0];

/** The palette (`paletteItems`): its heading, how a fee is added, and a card per fee; a tap adds the fee; at its end, "מתעריפון אחר". */
export function Palette({ items, onAdd, heading, copy: copyHands }: { readonly items: readonly PaletteItem[]; readonly onAdd: (kind: FeeKindId) => void; readonly heading?: "h2" | "h3"; readonly copy?: CopyHands | null }): ReactElement {
  const drag = useCanDrag();
  return <FeePalette title={b.palette} hint={drag ? b.paletteHint : b.paletteHintTap} items={items} heading={heading} onAdd={(id) => onAdd(id as FeeKindId)} {...(copyHands ? { more: <CopyFee {...copyHands} /> } : {})} />;
}

export function FeesColumn({
  deal,
  view,
  groupOf,
  open,
  line,
  caseLine,
  focus,
  onFocused,
  onDeal,
  onAdd,
  actions,
  ask,
  refusal,
  adding,
  onDuplicate,
  headOf,
  untitled = false,
}: {
  readonly deal: FeeDeal;
  readonly view: Builder;
  /** Each fee's group (`feeGroup`). */
  readonly groupOf: (fee: Fee) => string;
  readonly open: OpenHere;
  /** The undo line of a fee just taken away; null where none stands. */
  readonly line: FeeUndoLine | null;
  /** The undo line of a change to one fee's cases or prices; null where none stands. */
  readonly caseLine: CaseUndoLine | null;
  /** What takes the focus once drawn, and what to call once it has. */
  readonly focus: FeeFocus | null;
  readonly onFocused: () => void;
  readonly onDeal: (deal: FeeDeal) => void;
  readonly onAdd: (kind: FeeKindId) => void;
  /** What a fee's block hands to the page. */
  readonly actions: BlockActions;
  /** The thing to change by whose question stands in the open fee's block, in place, where its band will stand; null where none is asked. */
  readonly ask: AskOf;
  /** A change just refused because it would pass a limit: said under its fee's block, or by the fees' add line where it names no fee. */
  readonly refusal?: Refusal | null;
  /**
   * How the fees the deal can still take show after the fees: the palette (`palette`, where the page has no column for it), the quiet add
   * line (`line`, while a fee is open in a page whose column holds the palette otherwise), or nothing (the column shows the palette).
   */
  readonly adding: { readonly palette: readonly PaletteItem[]; readonly copy?: CopyHands | null } | "line" | null;
  /** A fee duplicated beside itself; null for a fee the page does not duplicate (a kind that stands alone). */
  readonly onDuplicate?: (fee: Fee) => (() => void) | null;
  /** What the host adds to a fee's head (the indices page: what the plan charges for it, or why nothing); /deal adds nothing. */
  readonly headOf?: (fee: Fee) => FeeSlot | undefined;
  /** No heading over the fees, where the host's own head says what they are (the indices page's popup); its name stays for the ear. */
  readonly untitled?: boolean;
}): ReactElement {
  // each block's height as last drawn, the room the line a removed fee leaves holds for a moment
  const root = useRef<HTMLDivElement>(null);
  const addAt = useRef<HTMLDivElement>(null);
  const heights = useRef(new Map<string, number>());
  // where the top of a fee pressed away by its bin was in the window, for its undo line to stand there as it appears (`UndoLine.standAt`);
  // read once, by the line drawn in the same pass
  const pressedAway = useRef<{ readonly fee: string; readonly top: number } | null>(null);
  const blockActions: BlockActions = {
    ...actions,
    onRemoveFee: (feeId) => {
      const top = blockOf(feeId)?.getBoundingClientRect().top;
      pressedAway.current = top === undefined ? null : { fee: feeId, top };
      actions.onRemoveFee(feeId);
    },
  };
  const blockOf = (feeId: string) => root.current?.querySelector<HTMLElement>(`li[data-fee="${CSS.escape(feeId)}"]`);
  useIsoLayoutEffect(() => {
    pressedAway.current = null;
    for (const li of root.current?.querySelectorAll<HTMLElement>("li[data-fee]") ?? []) heights.current.set(defined(li.dataset.fee, "li.dataset.fee is set here"), li.getBoundingClientRect().height);
    if (!focus) return;
    const li = blockOf(focus.fee);
    // a part just added: its first box or choice, else the part itself (never its bin, which a second Enter would press); the open case's
    // first box where it is not drawn
    const added = focus.on === "part" ? focusPartEdit(partFieldId(focus.fee, focus.part)) : null;
    if (added) {
      bringIntoView(added.closest("[data-case-parts]") ?? added.closest("[data-lift]") ?? li);
    } else if (focus.on !== "card") {
      // the fee's first box (the open case's price, in a fee with cases), brought above a phone's pinned sheet with the parts around it,
      // so an undo line under them is in view too
      const box = li?.querySelector<HTMLInputElement>("input[data-figure]");
      box?.focus({ preventScroll: true });
      box?.select();
      bringIntoView(box?.closest("[data-case-parts]") ?? box?.closest("[data-lift]") ?? li);
    } else feeFocus(li)?.focus({ preventScroll: true });
    onFocused();
  }, [deal.fees, open.fee, focus]);
  const onFee = (f: Fee): void => onDeal({ ...deal, fees: deal.fees.map((x) => (x.id === f.id ? f : x)) });
  const rows = new Map(view.rows.map((r) => [r.fee, r]));
  // every chip alike: the usual fees come first, which is their only mark
  const adds: readonly AddItem[] = [...view.suggestions.usual, ...view.suggestions.rarer].map((k) => ({ id: k, label: feeName(k) }));

  const groups = groupsOf(deal.fees, groupOf, line);
  // the fees as they stand on the page, so the line of a fee taken away hands the focus, when it goes, to the fee now in its place, else
  // the one before it, else the add line
  const shown = groups.flatMap(([, items]) => items);
  const shownIds = shown.flatMap((it) => (it === "line" ? [] : [it.fee.id]));
  // a fee's card moves within its group: lifted by a press on its own card onto another card of the group (`FeeItem`); alone in its group
  // it lifts nothing
  const feeLift = (fee: Fee, group: string, count: number): FeeLift => ({ item: liftId({ k: "fee", fee: fee.id, group }), name: feeName(fee.kind, fee.name, rows.get(fee.id)?.house), fixed: count < 2 });
  /** A fee's actions after its name: its duplicate, where the page duplicates it, and its bin, which takes it away with the undo line. */
  const tools = (fee: Fee): ReactElement => {
    const dup = onDuplicate?.(fee) ?? null;
    return (
      <>
        {dup && <KnobButton icon={Copy} label={copy.cases.feeCorner.duplicate} tabIndex={0} onClick={dup} />}
        <RemoveButton knob label={copy.panel.remove} tabIndex={0} onRemove={() => blockActions.onRemoveFee(fee.id)} />
      </>
    );
  };
  const feeZone = (fee: Fee, group: string, el: ReactNode) => (
    <DropZone
      accepts={(it) => {
        const l = liftedOf(it);
        return !!l && l.k === "fee" && liftTakes(deal, l, { k: "fee", fee: fee.id, group }, shownIds);
      }}
      onDrop={(it) => {
        const l = liftedOf(it);
        const r = l && liftDrop(deal, l, { k: "fee", fee: fee.id, group }, { shown: shownIds });
        if (r) onDeal(r.deal);
      }}
    >
      {el}
    </DropZone>
  );
  const lineAt = shown.indexOf("line");
  const near = (k: number): string | null => {
    const it = shown[k];
    return it && it !== "line" ? it.fee.id : null;
  };
  const afterRemoved = () => {
    const id = near(lineAt + 1) ?? near(lineAt - 1);
    return (id !== null && id !== "" ? feeFocus(blockOf(id)) : null) ?? addAt.current?.querySelector("button");
  };
  const undoLine = (l: FeeUndoLine) => (
    <UndoLine
      key={`undo:${l.what.kind}:${l.what.feeId}`}
      onUndo={l.onUndo}
      onHold={l.onHold}
      take={l.take}
      refocus={afterRemoved}
      height={heights.current.get(l.what.feeId)}
      standAt={pressedAway.current?.fee === l.what.feeId ? pressedAway.current.top : undefined}
    >
      {l.words}
    </UndoLine>
  );

  // where the focus goes from a case's or a thing's undo line: a thing put back, its place's first control (else the open case); else the
  // fee's first row
  const backTo = (cl: CaseUndoLine): HTMLElement | null => {
    const li = blockOf(cl.feeId);
    const el = (cl.thing !== undefined ? (li?.querySelector<HTMLElement>(`[data-thing-place="${cl.thing}"] button`) ?? li?.querySelector<HTMLElement>("[data-open-case] button")) : null) ?? feeFocus(li);
    bringIntoView(el);
    return el;
  };
  // the undo line of a price made free by its charge's bin, in the open case it was made in
  const formLine = (fee: Fee): ReactElement | null => {
    const cl = caseLine?.feeId === fee.id && caseLine.inCase && caseLine.inCase.caseId === open.case && open.fee === fee.id ? caseLine : null;
    return cl ? (
      <UndoLine key={`undo:form:${cl.feeId}`} as="div" onUndo={cl.onUndo} onHold={cl.onHold} take={cl.take} refocusOnUndo refocus={() => blockOf(cl.feeId)?.querySelector<HTMLElement>("[data-case-parts] input[data-figure]")}>
        {cl.words}
      </UndoLine>
    ) : null;
  };

  const body = (
      <DropZone accepts={(it) => draggedFee(it) !== null} onDrop={(it) => onAdd(defined(draggedFee(it), "draggedFee gives a value for these arguments"))}>
      <div ref={root} className="flex flex-col gap-6">
        {groups.map(([key, items]) => {
          const fees = items.filter((it): it is { readonly fee: Fee; readonly i: number } => it !== "line");
          return (
          <div key={key} className="flex flex-col gap-3">
            <GroupHead as="h3">
              {copy.on[key]}
            </GroupHead>
            <ul className="flex flex-col gap-3">
              {items.flatMap((it) => {
                if (it === "line") return [undoLine(defined(line, "line is set here"))];
                // a form's line stands in its open case (`formLine`), and nowhere while that case is closed
                const cl = caseLine?.feeId === it.fee.id && !caseLine.inCase ? caseLine : null;
                const li = (
                  <FeeItem key={it.fee.id} id={it.fee.id} lift={feeLift(it.fee, key, fees.length)}>
                    {feeZone(it.fee, key, <FeeBlockView fee={it.fee} row={rows.get(it.fee.id)} deal={deal} open={open} ask={ask} formLine={formLine(it.fee)} actions={blockActions} onFee={onFee} onSplit={(f) => onDeal(keepPicks(deal, { ...deal, fees: deal.fees.map((x) => (x.id === f.id ? f : x)) }))} tools={tools(it.fee)} head={headOf?.(it.fee)} />)}
                    {refusal?.feeId === it.fee.id && <RefusalLine refusal={refusal} />}
                    {cl && (
                      <UndoLine key={`undo:case:${cl.feeId}`} as="div" className="mt-2" onUndo={cl.onUndo} onHold={cl.onHold} take={cl.take} refocusOnUndo refocus={() => backTo(cl)}>
                        {cl.words}
                      </UndoLine>
                    )}
                  </FeeItem>
                );
                return [li];
              })}
            </ul>
          </div>
          );
        })}
        {refusal && refusal.feeId === null && <RefusalLine refusal={refusal} />}
        <div ref={addAt} data-fees-add="" className="contents">
          {adding === "line" && <AddLine lead={b.add} items={adds} onAdd={(id) => onAdd(id as FeeKindId)} />}
          {adding && adding !== "line" && <Palette items={adding.palette} onAdd={onAdd} heading="h3" copy={adding.copy ?? null} />}
        </div>
      </div>
      </DropZone>
  );
  return untitled ? (
    <section aria-label={b.fees}>{body}</section>
  ) : (
    <Section title={b.fees} heading="h2">
      {body}
    </Section>
  );
}

/** Why a change was refused (lib/fee-deal/limits.ts), where it was made, brought into view as it appears; the live region says it too. */
function RefusalLine({ refusal }: { readonly refusal: Refusal }): ReactElement {
  const line = useRef<HTMLParagraphElement>(null);
  useIsoLayoutEffect(() => bringIntoView(line.current), [refusal]);
  return (
    <p ref={line} data-refusal="" className="come-in mt-2 text-sm">
      {refusal.words}
    </p>
  );
}

/** How a fee's card is lifted from its own surface (`useLiftFrom`): what it carries, the name the bin says, and `fixed`, alone in its group. */
interface FeeLift {
  readonly item: string;
  readonly name: string;
  readonly fixed: boolean;
}

/** One fee among the column's: under the pointer or the focus it marks its fee in the summary; a press on its card moved lifts it (`lift`). */
function FeeItem({ id, lift, children }: { readonly id: string; readonly lift: FeeLift; readonly children: ReactNode }): ReactElement {
  const { handlers } = useFeeMark(id);
  const li = useRef<HTMLLIElement>(null);
  useLiftFrom(() => li.current, lift.item, lift.name, lift.fixed);
  return (
    <li ref={li} data-fee={id} data-figures="" data-liftable="" data-lift-body="" className="come-in" {...handlers}>
      {children}
    </li>
  );
}

/** What takes the focus for a fee: its slim line's button, else its first case's row, else its first box. */
const feeFocus = (li: HTMLElement | null | undefined): HTMLElement | null => li?.querySelector<HTMLElement>("[data-pick-card], input") ?? null;
