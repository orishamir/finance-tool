// The person's own fund on the index page (D44): the quiet button under the lists, the panel it opens, and what a fund's row says. Typing
// stays in the panel: nothing on the page changes until the person saves (guidelines/design.md, "little movement"). The panel asks where
// the fund is bought and where it is registered, the fund and its fees, and what it does; on an index the person added, a line at its top
// says what the index holds and lacks and opens the index's form over the panel. Beside the questions, the fund's row as the fund list will
// draw it once saved (fund-row.tsx), and what the calculation still needs, with what the site reads of the fund that the panel doesn't
// already say as labels under it, since the row carries none.
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { invest as root } from "../../copy";
import { assertNever, type FundRecord } from "@finance-tool/schema";
import { addedIndexCurrency, answered, asksCountry, feesTyped, boughtInAt, BUY_ABROAD, isIncomplete, BUY_IN_ISRAEL, countryChoicesAt, COUNTRIES, customFundGaps, draftKind, draftPriceUnit, lastGapYear, fundDraftOf, fundErrors, fundFromDraft, EMPTY_GAP_ROW, gapFormOf, gapProblemOf, grossAsked, indexReadsGross, gapFormsFor, GAP_MAX, GAP_ROW_FIRST_YEAR, GAP_ROWS_MAX, gapRowsDistinct, INDEX_VERSIONS, NAME_MAX, PERIOD_RETURN_MAX, PERIOD_YEARS_MAX, PERIOD_YEARS_MIN, registeredOf, taxesInFeeAt, tradedOnExchange, newFundId, PAYOUTS, PER_YEAR, recordOfFund, TRACKINGS, withCustomEntries, type BuyAt, type CustomFund, type EntryError, type IncompleteFund, type SavedFund, type CountryAnswer, type FundDraft, type FundPayout, type DraftGapRow, type FundTracking, type GapForm, type IndexVersion, type PerYear } from "../../lib/custom-entries";
import { DIVIDEND_TAX_COUNTS, dividendTaxChip, dividendTaxLabel, fundLabels, netReadingWhy, rangeOfIndex, type ScopedRules, versionReadDearer, type DividendTaxLabelId, type DividendTaxSaid, type Label, type RuleLabelId } from "../../lib/labels";
import { placeBearsNothing, type FundCountry, type RateOf } from "@finance-tool/engine";
import { indexLacks, type IndexFacts, type IndexLacks } from "../../lib/index-region";
import { addedIndexAs, addedIndexGroups, bearsNothingIn, optionOfFund, optionsOf, rulesRate, viewWithFund, type CustomIndex, type IndexRef, allFunds } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { isoToday } from "../../lib/state";
import { priced } from "../../lib/stretch";
import { useFundWayRun, type Asked } from "../../lib/invest-run";
import type { WayAnswer } from "../../lib/invest-work";
import { Ruled } from "../provenance";
import { Sheet } from "../Sheet";
import { Actions, useDraft, isInvalid, EditorsContext, useEditors, type Editing, type Editors, type PanelWorld } from "./editors";
import { fundKindName, IndexPanel, indexPlace, type IndexFormData } from "./index-form";
import { chosenWord, crossCell, fundSubOf, FundRowName, FundWhyWord, gapCell, gapToPick, listName, noPriceCell, NoPriceWord } from "./fund-row";
import { pairAfter, pickKeyOf } from "../../lib/pair-pick";
import { providerName } from "./sections";
import { aboveZeroCheck, AddLine, Button, ChoiceChips, HeldMark, HelpMark, LabelReasons, MixedName, NameList, NeedBar, NeedList, NumberField, percentCheck, PickList, RemoveButton, SelectField, Step, TextField, TextLink, When, type ChipLook, type NeedItem, type NeedState } from "../kit";
import { boxText, collectedOf, draftWithChosenCountry, draftWithChosenPlace, draftWithNumber, numberFromBox, numberNoteOf, prefixOf } from "../../lib/fund-number";
import { fundOnIndexPath } from "../../lib/site-paths";

const c = root.customEntries;

/** What the panels read of the data: the index form's (`IndexFormData`), and the funds collected, beside which F-92 (d) compares a fund's gap. */
type PanelData = IndexFormData & Pick<IndicesBundle, "funds">;

/** Holds what is being edited and the one panel; the rows and buttons below it reach it through the context. */
export function CustomEntriesHost({ index, funds, customs, data, writable, onSaveFund, onSaveIndex, onRemoveFund, world, children }: {
  /** What a fund's preview prices on; null while the page has no comparison. */
  world: PanelWorld | null;
  index: IndexRef | null;
  /** Every fund the person saved, those that lack an answer among them (`IncompleteFund`). */
  funds: readonly SavedFund[];
  /** The indices the person added, for the index form's check that a name is not taken. */
  customs: readonly CustomIndex[];
  /** What the index form reads: the known indices a name may be, and the rules its preview reads the tax rates from; null before the data arrives. */
  data: PanelData | null;
  writable: boolean;
  onSaveFund: (f: CustomFund) => void;
  /** An index the person added, as its form saves it. */
  onSaveIndex: (i: CustomIndex) => void;
  onRemoveFund: (id: string) => void;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  // the index's form, over the fund's panel where it was opened from there, which it returns to
  const [indexOpen, setIndexOpen] = useState(false);
  const indexHead = useId();
  // the way to the index's form atop a fund's panel: the focus returns to it as the form closes, though the checklist's way to the form,
  // which opened it, goes once the form fills what was missing
  const indexEdit = useId();
  // a new panel for each fund "save and add another" opens, so it starts fresh
  const [round, setRound] = useState(0);
  const headId = useId();
  // the row just saved may stand far above the button: it is brought into view, once
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (!saved) return;
    const frame = requestAnimationFrame(() => {
      [...document.querySelectorAll<HTMLElement>("[data-pick-key]")].find((x) => x.dataset.pickKey === saved)?.scrollIntoView({ block: "center", behavior: "instant" });
      setSaved(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [saved]);
  const close = () => setEditing(null);
  const indexId = index?.id ?? null;
  const api = useMemo<Editors>(
    () => ({ addFund: () => setEditing({ kind: "fund", id: null }), addFundOn: (on: string) => setEditing({ kind: "fund", id: null, on }), edit: setEditing, editIndex: () => setIndexOpen(true), funds, incomplete: funds.filter((f): f is IncompleteFund => isIncomplete(f) && f.indexId === indexId), world }),
    [funds, indexId, world],
  );
  // a fund to be added on an index just saved opens once the page stands on that index
  const fundOpen = !!editing && !!index && !!data && (editing.on === undefined || editing.on === index.id);
  const custom = index?.custom ?? null;
  return (
    <EditorsContext.Provider value={api}>
      {children}
      {/* the fund's panel and the index's form are windows the person works in: a rule opened from one, or the index's form from the fund's
          panel, opens over it, the panel dimmed behind (sheet-stack.ts) */}
      <Sheet open={fundOpen} onClose={close} kind="window" pc="center" height={100} labelledBy={headId} className={fundOpen ? "sheet-fund" : undefined}>
        {editing && index && data && fundOpen && (
          <FundPanel
            key={`${editing.id ?? "new"}-${round}`}
            headId={headId}
            indexEditId={indexEdit}
            data={data}
            index={index}
            fund={funds.find((f) => f.id === editing.id) ?? null}
            start={editing.start}
            others={funds.filter((f) => f.indexId === index.id)}
            writable={writable}
            onCancel={close}
            onEditIndex={() => setIndexOpen(true)}
            onSave={(f, again) => {
              onSaveFund(f);
              if (again) {
                setRound((r) => r + 1);
                setEditing({ kind: "fund", id: null, start: again });
                return;
              }
              setSaved(f.id);
              close();
            }}
            onRemove={(id) => {
              onRemoveFund(id);
              close();
            }}
          />
        )}
      </Sheet>
      <Sheet open={indexOpen && !!custom} onClose={() => setIndexOpen(false)} kind="window" pc="center" height={100} labelledBy={indexHead} focusAfter={() => document.getElementById(indexEdit)} className={indexOpen && custom ? "sheet-fund" : undefined}>
        {indexOpen && custom && (
          <IndexPanel
            headId={indexHead}
            index={custom}
            customs={customs}
            data={data}
            fundsOn={funds.filter((f) => f.indexId === custom.id).length}
            writable={writable}
            onCancel={() => setIndexOpen(false)}
            onSave={(i) => {
              onSaveIndex(i);
              setIndexOpen(false);
            }}
          />
        )}
      </Sheet>
    </EditorsContext.Provider>
  );
}

// ---------------------------------------------------------------- the buttons and the rows

/**
 * The button that adds a fund: the kit's `add` under a list, or with `primary` the one thing a page with no fund asks for (a custom index).
 * Outside the host (a test of a list alone) it is not drawn.
 */
export function AddEntryButton({ primary = false, none }: { primary?: boolean; /** No fund stands in the lists above it: a fund, not "another". */ none: boolean }) {
  const e = useEditors();
  if (!e) return null;
  const word = none ? c.addFirstFund : c.addFund;
  return primary ? (
    <Button variant="primary" className="self-start" onClick={e.addFund}>
      + {word}
    </Button>
  ) : (
    <>
      {/* the funds on the index the person saved that lack an answer a save now asks for (`IncompleteFund`), which no list draws, each opening its panel */}
      {e.incomplete.length > 0 && (
        <p>
          <NameList lead={c.incomplete.lead} items={e.incomplete.map((f) => ({ name: f.name, id: f.id, onOpen: () => e.edit({ kind: "fund", id: f.id }) }))} />
        </p>
      )}
      <Button variant="add" onClick={e.addFund}>
        {word}
      </Button>
    </>
  );
}

/**
 * Beside a typed fund's name in the lists: the pencil that opens its panel, as a deal's (`DealEditMark`). With the name's
 * entered ink it says the fund is the person's own; what was typed is in the panel and in the sheets of the figures it prices. Outside the
 * host (a test of a list alone) it is not drawn.
 */
export function FundEditMark({ id }: { id: string }) {
  const e = useEditors();
  if (!e) return null;
  return (
    <Button variant="icon" size="mark" aria-label={c.editFund} onClick={() => e.edit({ kind: "fund", id })}>
      <Pencil size={14} aria-hidden />
    </Button>
  );
}

// ---------------------------------------------------------------- the panel

const pctCheck = percentCheck();
/** A tracking difference: below zero where the fund did worse than its index (F-92 (a)). */
const gapCheck = percentCheck({ min: -GAP_MAX, max: GAP_MAX });
/** A return over a period: no fund loses more than all of it. */
const periodReturnCheck = percentCheck({ min: -100, max: PERIOD_RETURN_MAX });
/** A period's length, at least a year (F-92 (a) takes full years only). */
const periodYearsCheck = (n: number) => (n < PERIOD_YEARS_MIN || n > PERIOD_YEARS_MAX ? c.periodYearsError : null);
const UNSURE = "unsure";

/**
 * The index as the draft sees it, as `indexSeenBy` on the page: an added index the person said is in shekels read as Israeli, and one
 * bought in a foreign currency read in it.
 */
function seenBy(d: FundDraft, index: IndexRef): IndexRef {
  if (!index.custom) return index;
  return addedIndexAs(index, addedIndexCurrency({ shekelIndex: d.shekelIndex, boughtIn: d.buyAt ? boughtInAt(d.buyAt) : null }));
}

/** The id of the fund a draft would save, in the panel's preview: a typed fund's, never a saved one's. */
const PREVIEW_ID = "custom-fund-preview";

/** The fund a draft would save, with a stand-in name until one is typed. None before its five answers are given (`answered`). */
function draftFund(d: FundDraft, index: IndexRef, today: string): CustomFund | null {
  const named = { ...d, name: d.name.trim() || c.fields.fundName, hedged: d.hedged ?? false };
  return answered(named) ? fundFromDraft(named, PREVIEW_ID, index.id, today) : null;
}

/** The record a draft would save, as the page would read it: the labels and the checklist come from it, never from words of their own. None before its five answers are given. */
function draftRecord(d: FundDraft, index: IndexRef, today: string): FundRecord | null {
  const f = draftFund(d, index, today);
  return f ? recordOfFund(f, index.exposure?.currency ?? null) : null;
}

/**
 * Every label the fund gets, as the page will show it, each with the answer that gave it (`reasonOf`) where that answer is not the label
 * itself, under the checklist. The tax inside the fund is left out, since its checklist item says it (`needsOf`); a hedge not chosen yet
 * says nothing of the currency.
 */
function readLabels(d: FundDraft, rec: FundRecord | null, seen: IndexRef, rate: RateOf, rules: ScopedRules): LabelReason[] {
  if (!rec) return [];
  const read = fundLabels(rec, seen, optionOfFund(rec, seen.exposure ?? undefined), rate, rules).filter((l) => !Object.hasOwn(DIVIDEND_TAX_COUNTS, l.id));
  return (d.hedged === null ? read.filter((l) => !HEDGE_LABELS.has(l.id)) : read).map((l) => ({ label: l, reason: reasonOf(l) }));
}
const HEDGE_LABELS: ReadonlySet<Label["id"]> = new Set<RuleLabelId>(["currency", "currency-many", "currency-foreign", "currency-bought", "tax-currency"]);
type LabelReason = { label: Label; reason: string | null };

/**
 * Which answer gave a typed fund a label, in the words of the panel's question (copy `labelBecause`), for every label but the tax inside the
 * fund, which its checklist item says (`readLabels`). `answer`: the label names the answer itself, chosen just above it in the form (what
 * the fund does with dividends, the currency hedge, how it follows its index), so it shows with no reason beside it. Null: a label no answer
 * of the panel gives, which the panel never shows: a broker's (`brokerLabels`), one read from a fund's own documents (a ruling, a stated tax
 * index, an index version read from its printed returns), a listing's currency apart from its index's (pair.tsx).
 */
type Because = Exclude<keyof typeof c.labelBecause, "other">;
type FundLabelId = Exclude<RuleLabelId, DividendTaxLabelId> | "tax-index-currency" | "tax-index-cpi";
const REASON_OF: Record<FundLabelId, Because | "answer" | null> = {
  "held-il": "place", "held-tase-foreign": "place", "held-abroad": "place", "trade-etf": "place", "trade-tracking": "place",
  "follow-physical": "answer", "follow-swap": "answer", "follow-futures": "answer", "follow-mixed": "answer", "index-version-read": null,
  "pays-accumulating": "answer", "pays-distributing": "answer", "tax-distribution": "payout",
  hedged: "answer", "hedged-many": "answer", "hedged-into": "answer", currency: "answer", "currency-many": "answer", "currency-foreign": "answer", "currency-bought": "boughtIn", "currency-follows-index": null, "currency-own": null,
  "tax-currency": "israeliOnForeign", "tax-currency-unknown": "israeliOnForeign", "ask-estate": "us", "ask-w8": "usDistributing",
  "tax-on-sale-ruling": null, "tax-index-currency": null, "tax-index-cpi": null, "ask-self-report": null, "ask-tax-service": null, "risk-unsupervised": null,
};
const isFundLabel = (id: Label["id"]): id is FundLabelId => Object.hasOwn(REASON_OF, id);
/** The answer that gave a label (`REASON_OF`): none beside a label that is the answer itself; one no answer gives is said by the answers together. */
function reasonOf(l: Label): string | null {
  const r = isFundLabel(l.id) ? REASON_OF[l.id] : null;
  return r === "answer" ? null : c.labelBecause[r ?? "other"];
}

/** Whether the panel asks what the fund does with the currency: on any index but an Israeli one, as the page reads it. */
const asksHedge = (index: IndexRef) => !index.israeli;

/**
 * What the calculation needs, each item with its state: the five answers a save asks for, missing until given (`answered`); and, from the
 * record the draft saves once they are, the reasons the page gives a fund no price (`customFundGaps`) and the label of the tax inside the
 * fund (`dividendTaxLabel`): what that label says is not counted, the checklist says too, and what an added index lacks is to fill, in its
 * form. The version of a gap entered answered "not sure" reads the gap at the net version, which stands in where it charges more
 * (`gapNeed`).
 */
function needsOf(d: FundDraft, rec: FundRecord | null, index: IndexRef, seen: IndexRef, rate: RateOf, rules: ScopedRules): Need[] {
  const w = c.needs;
  const gaps = rec ? customFundGaps(rec, optionOfFund(rec, seen.exposure ?? undefined)) : [];
  const item = (id: keyof typeof w.items, state: NeedState, note?: ReactNode, without?: string): Need => ({ id, text: w.items[id], state, ...(note ? { note } : {}), ...(without ? { without } : {}) });
  const tax = rec ? dividendTaxLabel(rec, seen, rate) : null;
  // the rules its label rests on, which its note opens (`withRuledNotes`)
  const taxRules = rec ? dividendTaxChip(rec, seen, rate, rules)?.rests.rules : undefined;
  const given = (on: boolean): NeedState => (on ? "done" : "missing");
  const out: Need[] = [item("place", given(!!d.buyAt))];
  out.push(item("fee", given(feesTyped(d))));
  // a fund bought on an exchange is bought in whole units, and has no price until its unit price is entered (F-109)
  if (d.buyAt && tradedOnExchange(d.buyAt)) out.push(item("unitPrice", given(!!d.unitPrice), d.unitPrice ? undefined : w.unitPriceNotEntered));
  out.push(item("payout", given(!!d.payout)));
  if (d.payout === "distributing") out.push(item("yield", given(d.yield !== null && d.perYear !== null)));
  // a distributing fund of a country whose tax on a distribution the site has no row for has no price (F-20)
  if (!index.israeli && asksCountry(d.buyAt)) out.push(item("country", given(!!d.country && !gaps.includes("domicile-unknown"))));
  out.push(item("tracking", given(!!d.tracking)));
  if (asksHedge(index)) out.push(item("hedge", given(d.hedged !== null)));
  out.push(gapNeed(rec, gaps, !!rec && versionReadDearer(rec, seen, rate)));
  // the spread on each trade (A-08) is not asked: no fund on the site counts one, which the funds list says once (founder, 2026-12-05)
  // counted is done; counted on the site's reading stands in, the reading said under it; counted at two ends is a range, the cautious
  // end said under it; part or none is left out. Two ends that only the added index's region opens (`rangeOfIndex`: its countries' shares
  // not known) are the index form's line for the fund's kind, said there once: done, its note saying it follows the index
  const byIndex = rec ? rangeOfIndex(rec, seen, rate) : null;
  if (byIndex) out.push(item("dividendTax", "done", byIndexNote(byIndex, seen, rate)));
  else if (tax && rec) {
    // what an added index lacks, which the label of what it lacks says (`ofNeed`)
    const lacks = seen.custom ? indexLacks(seen.custom, (p) => placeBearsNothing(p, rate)) : null;
    out.push({ ...item("dividendTax", DIVIDEND_TAX_STATE[DIVIDEND_TAX_COUNTS[tax]], taxNote(tax, rec, lacks), DIVIDEND_TAX_COUNTS[tax] === "part" ? w.without.dividendTaxPart : w.without.dividendTax), ...(DIVIDEND_TAX_COUNTS[tax] === "fill" && lacks ? { short: c.statusShort.fill[lacks] } : {}), ...(taxRules ? { rules: taxRules } : {}) });
  }
  return out;
}

/**
 * The checklist's note under the tax inside the fund, by what the page says of it: a label whose words turn on more than its id says it the
 * same way, the site's reading by why it reads it (`netReadingWhy`) and what an added index lacks by what (`lacks`).
 */
function taxNote(tax: DividendTaxSaid, rec: FundRecord, lacks: IndexLacks): string | undefined {
  switch (tax) {
    case "tax-fund-dividend-net-reading":
      return c.needs.dividendTaxReading[netReadingWhy(rec)];
    case "tax-fund-dividend-need-index":
      if (!lacks) throw new Error(`the label ${tax} says what an added index lacks, and the fund ${rec.id}'s index lacks nothing its form can give`);
      return c.needs.dividendTaxNeed[lacks];
    case "in-gap":
    case "tax-fund-dividend":
    case "tax-fund-dividend-claim-open":
    case "tax-fund-dividend-il-fund":
    case "tax-fund-dividend-israel":
    case "tax-fund-dividend-left-out":
    case "tax-fund-dividend-net":
    case "tax-fund-dividend-net-entered":
    case "tax-fund-dividend-part":
    case "tax-fund-dividend-place":
    case "tax-fund-dividend-range":
    case "tax-fund-dividend-swap":
    case "tax-fund-dividend-way":
    case "tax-fund-dividend-us-fund":
    case "tax-fund-dividend-us-keeps":
      return c.needs.dividendTax[tax];
    default:
      return assertNever(tax);
  }
}

/**
 * The gap to the index (A-07, F-92): entered against the version said, done; entered with the version not said, read at the net version,
 * the cautious end, which stands in (F-92 (d)) where that reading charges more than the gross one would (`dearer`), and is done where the
 * two charge alike; not entered, not counted (D56), and a hedged fund, whose cost is mostly its gap, has no price then (F-92 (c)).
 */
function gapNeed(rec: FundRecord | null, gaps: readonly string[], dearer: boolean): Need {
  const w = c.needs;
  const item = (state: NeedState, note?: string, without?: string): Need => ({ id: "gap", text: w.items.gap, state, ...(note ? { note } : {}), ...(without ? { without } : {}) });
  if (gaps.includes("no-hedge-entered")) return item("missing", w.gap);
  const entered = rec?.entered_tracking;
  if (!entered?.gap) return item("left-out", w.gapNotEntered, w.without.gap);
  return entered.benchmark === "unstated" && dearer ? item("stand-in", w.gapVersion) : item("done");
}

/**
 * Under a foreign fund's yearly fee, for a country that charges the fund itself a tax that figure already holds, a sentence saying so,
 * opening the tax's rule (F-20, `taxesInFeeAt`); where the figure is printed, its "?" says.
 */
function FeeHint({ country }: { country: CountryAnswer }) {
  const taxes = taxesInFeeAt(country);
  if (taxes.length === 0) return null;
  return (
    <>
      {taxes.map((t) => {
        const w = c.feeHolds[t.tax];
        return (
          <span key={t.tax}>
            {" "}
            {w.before} <Ruled id={t.rule}>{w.stated}</Ruled>
            {w.after}
          </span>
        );
      })}
    </>
  );
}

/** The checklist with each note that states a rule opening that rule and its source (`Ruled`), as the fund's label for it does. */
export const withRuledNotes = (needs: readonly Need[]): Need[] => needs.map((x) => (x.rules && x.note ? { ...x, note: <Ruled id={x.rules}>{x.note}</Ruled> } : x));

/**
 * The question of the form each checklist item is given in, by the end of its id (`Question`'s, or the fees' box): the tax inside the fund
 * turns on how the fund follows its index.
 */
const QUESTION_OF: Partial<Record<string, string>> = { place: "buy", fee: "fee", unitPrice: "unit-price", payout: "payout", yield: "yield", country: "country", tracking: "tracking", hedge: "hedge", gap: "gap", dividendTax: "tracking" };

/**
 * The day a draft's unit price was entered: the saved fund's, where the draft keeps its price (`fundFromDraft` keeps its date then), else
 * today, the day a save will stamp; null where none is typed.
 */
export function unitPriceDate(fund: SavedFund | null, d: FundDraft, today: string): string | null {
  if (!d.unitPrice) return null;
  const saved = fund?.unitPrice;
  return saved && saved.unit === d.unitPrice.unit && saved.value === d.unitPrice.value ? saved.checked : today;
}

/**
 * Where a question's answers start: the first box after its words (a `Question`'s line holds its "?" first), or in the block itself (a
 * field's "?" stands before its box), else its first button, focused and brought to the middle of what scrolls, clear of a phone's bar at
 * its foot (`NeedBar`).
 */
function goToQuestion(id: string) {
  const at = document.getElementById(id);
  const answers = at?.tagName === "P" ? at.nextElementSibling : at;
  // a box before any button: a field's "?" stands before its box, and the box is what is to fill
  const control = answers?.querySelector<HTMLElement>("input, select") ?? answers?.querySelector<HTMLElement>("button");
  control?.focus({ preventScroll: true });
  control?.scrollIntoView({ block: "center" });
}

/** The checklist with the way to its question on each item not done that the form asks, by the panel's id (`ids`). */
export function withQuestionWay(needs: readonly Need[], ids: string): Need[] {
  return needs.map((x) => {
    const q = QUESTION_OF[x.id];
    return q && x.state !== "done" && x.state !== "fill" ? { ...x, go: () => goToQuestion(`${ids}-${q}`) } : x;
  });
}

/** The checklist with the way to the index's form on each item to fill, which is filled there. */
export function withIndexWay(needs: readonly Need[], onEditIndex: () => void): Need[] {
  return needs.map((x) => (x.state === "fill" ? { ...x, action: <Button variant="quiet" size="sm" onClick={onEditIndex}>{c.needs.fillIndex}</Button> } : x));
}

/**
 * The dividend tax's note where its range is the added index's: that it follows the index; behind its "?", why, the line of the index's form
 * that shows it, named as the form names it, with every fund country that line stands for (`addedIndexGroups`), and the rules the fund's row
 * reads over the index's countries.
 */
function byIndexNote({ fund, rules }: { fund: FundCountry; rules: readonly string[] }, index: IndexRef, rate: RateOf) {
  const w = c.needs.dividendTaxByIndex;
  const line = (index.custom ? addedIndexGroups(rate, index.custom) : null)?.find((g) => g.funds.includes(fund));
  if (!line) throw new Error(`F-107: the range of ${fund}'s fund on ${index.id} is the index's, and its form draws no line for it`);
  return <HeldMark words={w.text} mark={<HelpMark about={c.needs.items.dividendTax} text={w.explain(fundKindName(line.funds))} rules={rules} />} />;
}

/** The checklist's state of the dividend tax inside the fund, by how much of it its label says the run counts (`DIVIDEND_TAX_COUNTS`). */
const DIVIDEND_TAX_STATE = { counted: "done", reading: "stand-in", range: "range", part: "left-out", fill: "fill", "not-counted": "left-out" } as const satisfies Record<(typeof DIVIDEND_TAX_COUNTS)[DividendTaxLabelId], NeedState>;

/**
 * A checklist item, with the words the status names it by where a price leaves it out (`without`), in a phone's bar where it is to fill
 * (`short`), and the rules its note states (`rules`).
 */
type Need = NeedItem & { without?: string; short?: string; rules?: readonly string[] };

/** What a price without the items left out, or still to fill, leaves out, in the checklist's order, for the status's words. */
const withoutOf = (needs: readonly Need[]): string[] => needs.flatMap((x) => ((x.state === "left-out" || x.state === "fill") && x.without ? [x.without] : []));

/**
 * What the panel shows beside the questions, from the draft as it stands, read off the index as the fund would see it and the record it
 * would save: the checklist, the labels under it and where the calculation stands; `data` gives the rule files' rates the tax inside the
 * fund rests on (F-107).
 */
export function panelStateOf(draft: FundDraft, index: IndexRef, today: string, data: PanelData): { labels: LabelReason[]; needs: Need[]; status: PanelStatus; without: string[] } {
  const seen = seenBy(draft, index);
  const rec = draftRecord(draft, index, today);
  const rate = rulesRate(data);
  const needs = needsOf(draft, rec, index, seen, rate, data.rules);
  const without = withoutOf(needs);
  return { labels: readLabels(draft, rec, seen, rate, data.rules), needs, status: statusOf(draft, index, needs), without };
}

/**
 * Where the calculation stands: an answer a save asks for still missing (`placed`) holds the save; a missing item leaves the fund with no
 * price; else its price leaves out what is not counted, where anything is (`withoutOf`), or nothing.
 */
type PanelStatus = "required" | "left-out" | "missing" | "complete";
const statusOf = (d: FundDraft, index: IndexRef, needs: readonly Need[]): PanelStatus =>
  !placed(d, index) ? "required" : needs.some((x) => x.state === "missing") ? "missing" : withoutOf(needs).length > 0 ? "left-out" : "complete";

/** The status in words, in full beside the checklist and short in a phone's bar: what a price leaves out, by name. */
export function statusWords(status: PanelStatus, without: readonly string[], needs: readonly Need[]): { full: string; short: string } {
  switch (status) {
    case "required":
      return { full: c.status.required, short: c.statusShort.required };
    case "missing":
      return { full: c.status.missing, short: c.statusShort.missing };
    case "complete":
      return { full: c.status.complete, short: c.statusShort.complete };
    case "left-out":
      return { full: c.status.leftOut(c.listWords([...without])), short: needs.find((x) => x.state === "fill")?.short ?? (needs.some((x) => x.id === "dividendTax" && x.state === "left-out") ? c.statusShort.dividendTax : c.statusShort.notEntered) };
    default:
      return assertNever(status);
  }
}

/** The pencil a typed fund's row carries, in the panel's preview a mark only: the panel it would open is the one open. */
const PREVIEW_PENCIL = (
  <span className="inline-flex size-5 shrink-0 items-center justify-center text-muted-foreground">
    <Pencil size={14} aria-hidden />
  </span>
);

/**
 * The preview row as the fund list will draw the fund once it is saved (lists.tsx, no-fund.tsx), with its name and whether one was typed.
 * `priced`: its figure against the pair in the receipt, one amount, or for a fund of the other kind a difference over the dollar's range;
 * `chosen`: the fund is that pair, its word in its figure's place; `no-price`: why the account gives it none; `none`: the page will draw no
 * row for it, with the page's words for why where it says them. `sub`: the words beside its name (`fundSubOf`).
 */
type PreviewRow = { name: string; typed: boolean } & (
  | { kind: "priced"; sub: string; figure: ReactNode }
  | { kind: "chosen"; sub: string; chosen: boolean }
  | { kind: "no-price"; sub: string; why: ReactNode }
  | { kind: "none"; why: string | null }
);

/** Whether the answers a save needs (`fundErrors`) are given: the five (`answered`), and on any index but an Israeli one the hedge. */
const placed = (d: FundDraft, index: IndexRef): boolean => answered(d) && !(asksHedge(index) && d.hedged === null);

/** The row of a draft the page will draw no row for, with the page's words for why where it says them. */
const noRow = (d: FundDraft, why: string | null): PreviewRow => ({ kind: "none", name: d.name.trim() || c.fields.fundName, typed: !!d.name.trim(), why });

/**
 * The row while the draft can't be priced against the page: the page shows no view yet, or still another index's; a plan that puts in
 * nothing, which has no lists (the page's words for it); or a draft a save would refuse. Null where it can be.
 */
function unpricedRow(d: FundDraft, index: IndexRef, world: PanelWorld | null): PreviewRow | null {
  if (!world || world.index.id !== index.id) return noRow(d, null);
  if (world.pair.kind === "nothing") return noRow(d, root.empty.title);
  return placed(d, index) ? null : noRow(d, null);
}

/** What the preview asks the page's worker (`useFundWayRun`), with the draft and the page's world it is asked on, which come back with the answer. */
type PreviewAsked = Asked<"way"> & { draft: FundDraft; world: PanelWorld };

/**
 * The row the fund list will draw for the fund a draft would save, from the worker's answer and the request it answers, never another
 * draft's. The fund, priced at every account as the page prices it, is put in the page's view (`viewWithFund`) in place of the fund edited,
 * so the pair after saving (`pairAfter`), the words beside its name and its figure are read from that view as the list reads them, against
 * what the receipt will show then, on the list's day; a difference over the dollar's range comes worked out with the answer.
 */
function answeredRow({ draft: d, world, ask }: PreviewAsked, answer: WayAnswer | null): PreviewRow {
  // the fund's kind is not one the index has
  if (!answer) return noRow(d, null);
  const { way, cross } = answer;
  const bundle = withCustomEntries(world.bundle, [ask.fund], world.customs);
  const view = viewWithFund({ bundle, index: world.index, plan: world.plan }, world.view, way, ask.editing);
  // an option the page can't run (no rate to run it on) takes no fund: the list will draw no row for it
  const funds = allFunds(view);
  if (!funds.includes(way)) return noRow(d, null);
  const typed = d.name.trim();
  const named = { name: typed ? listName(view, typed) : c.fields.fundName, typed: !!typed };
  const pair = pairAfter(ask.address, view, way, ask.editing);
  // no fund has a price: the list of an index with no fund, where it says why (no-fund.tsx)
  if (!pair) return { kind: "no-price", ...named, sub: "", why: <FundWhyWord f={way} /> };
  const { pick, chosen } = pair;
  const sub = fundSubOf(view, bundle, funds, pick, chosen)(way);
  if (pick.fund === way.rec.id) return { kind: "chosen", ...named, sub, chosen };
  const at = way.byHouse[pick.house];
  if (!priced(at)) return { kind: "no-price", ...named, sub, why: <NoPriceWord f={way} bundle={bundle} house={pick.house} short={providerName(view, pick.house)?.short ?? pick.house} /> };
  const pickFund = funds.find((x) => x.rec.id === pick.fund);
  const pickPrice = pickFund?.byHouse[pick.house];
  if (!pickFund || !priced(pickPrice)) throw new Error(`the pair ${pick.fund} at ${pick.house} has no price in the view it was read from`);
  const about = root.shownPair(chosen).diffAbout;
  // a fund of the other kind: its difference over the dollar's range (F-94), what the range is said at the head of those rows, as the list puts it
  const range = bundle.dollarRange;
  if (cross && range) return { kind: "priced", ...named, sub, figure: crossCell(cross.x) };
  return { kind: "priced", ...named, sub, figure: gapCell(gapToPick(way.name, at.value, { key: pickKeyOf(chosen, pickFund.name), value: pickPrice.value }, world.today, about)) };
}

/** A preview row's figure, or in its place the chosen word or why it has none, as the list draws it. */
function previewFigure(row: PreviewRow): ReactNode {
  switch (row.kind) {
    case "priced":
      return row.figure;
    case "chosen":
      return chosenWord(row.chosen, "text-chart-by-fund");
    case "no-price":
      return noPriceCell(row.why);
    case "none":
      return row.why ? noPriceCell(row.why) : <span />;
    default:
      return assertNever(row);
  }
}

/**
 * The fund's row as the fund list will draw it (fund-row.tsx): its name in the entered ink with its pencil, and its one figure or why it has
 * none. Drawn from the deferred draft, the fund priced in the page's worker (`answeredRow`), so a keystroke in the form never waits for it;
 * until the answer for the draft comes, the row of the last answer stays.
 */
export const FundPreview = memo(function FundPreview({ draft, index, world, editing, today }: {
  draft: FundDraft;
  index: IndexRef;
  world: PanelWorld | null;
  /** The saved fund the panel edits; null for a new one. */
  editing: string | null;
  /** The device's day, which the save stamps on what was typed (`fundFromDraft`); the list dates its differences on the data's day, the world's. */
  today: string;
}) {
  const fund = useMemo(() => (placed(draft, index) ? draftFund(draft, index, today) : null), [draft, index, today]);
  const asked = useMemo((): PreviewAsked | null => {
    if (!world || !fund || world.index.id !== index.id || world.pair.kind === "nothing") return null;
    const address = world.pair.kind === "address" ? world.pair.address : null;
    return { bundle: world.bundle, ask: { index: world.index, plan: world.plan, yourBroker: world.view.yourBroker, fund, customs: world.customs, editing, address, today: world.today }, draft, world };
  }, [world, fund, index.id, editing, draft]);
  const run = useFundWayRun(asked);
  const answered = useMemo(() => run && answeredRow(run.asked, run.answer), [run]);
  const row = unpricedRow(draft, index, world) ?? answered ?? noRow(draft, null);
  return (
    <PickList
      look="read"
      label={c.preview}
      columns="minmax(0,1fr) auto"
      rows={[
        {
          key: PREVIEW_ID,
          muted: row.kind === "no-price",
          cells: (
            <>
              <FundRowName name={row.name} sub={row.kind === "none" ? "" : row.sub} selected={row.kind === "chosen"} ink={{ kind: row.typed ? "typed" : "unnamed", mark: PREVIEW_PENCIL }} />
              {previewFigure(row)}
            </>
          ),
        },
      ]}
    />
  );
});

/** The typed-fund panel: its questions, checklist and labels beside each other. One-off: the only form that types a fund, built from kit pieces. */
function FundPanel({ headId, indexEditId, data, index, fund, start, others, writable, onSave, onCancel, onRemove, onEditIndex }: { headId: string; indexEditId: string; data: PanelData; index: IndexRef; fund: SavedFund | null; start: Editing["start"]; others: readonly SavedFund[]; writable: boolean; onSave: (f: CustomFund, again: { buyAt: BuyAt; country: CountryAnswer } | null) => void; onCancel: () => void; onRemove: (id: string) => void; onEditIndex: () => void }) {
  const [today] = useState(isoToday);
  const { draft, now, set, setMany } = useDraft<FundDraft>(() => fundDraftOf(fund, start ?? { buyAt: null, country: index.israeli ? "IL" : null }, index.israeli));
  const [errors, setErrors] = useState<EntryError[]>([]);
  const form = useRef<HTMLDivElement>(null);
  const world = useEditors()?.world ?? null;
  const previewDraft = useDeferredValue(draft);
  const state = panelStateOf(draft, index, today, data);
  const { labels, status, without } = state;
  const ids = useId();
  const needs = withQuestionWay(withIndexWay(withRuledNotes(state.needs), onEditIndex), ids);
  const words = statusWords(status, without, needs);
  const save = (again: boolean) => {
    const d = now.current;
    // a gap with a problem holds the save as a wrong field does, and the way goes to it, so nothing typed there drops out unseen
    const gap = gapProblemOf(d, today, index.custom);
    const e: EntryError[] = [...fundErrors(d, others, fund?.id ?? null), ...(gap ? ["gap" as const] : [])];
    setErrors(e);
    if (gap) goToQuestion(`${ids}-gap`);
    if (e.length > 0 || isInvalid(form.current) || !answered(d)) return;
    const f = fundFromDraft(d, fund?.id ?? newFundId(), fund?.indexId ?? index.id, isoToday(), fund, index.custom);
    onSave(f, again ? { buyAt: d.buyAt, country: d.country } : null);
  };
  const actions = (saveIn: "here" | "bar") => <Actions entry={!!fund} name={fund?.name ?? ""} writable={writable} saveIn={saveIn} onSave={() => save(false)} again={{ label: c.saveAnother, onClick: () => save(true) }} onCancel={onCancel} onRemove={() => fund && onRemove(fund.id)} />;
  const side = (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{c.preview}</p>
        <FundPreview draft={previewDraft} index={index} world={world} editing={fund?.id ?? null} today={today} />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{c.needs.title}</p>
        <NeedList items={needs} />
        <LabelReasons items={labels} still />
      </div>
      <p className="text-sm">{words.full}</p>
    </>
  );
  return (
    <div ref={form} className="@container/fund flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">
          {fund ? c.fundEdit(fund.name) : c.fundTitle(index.name)}
        </h2>
        <p className="text-sm text-muted-foreground">{c.fundSub}</p>
      </div>
      <div className="grid gap-6 border-t border-border pt-4 @4xl/fund:grid-cols-[minmax(0,1fr)_22rem] @4xl/fund:gap-8">
        <div className="flex flex-col gap-4 min-w-0">
          {index.custom && <IndexLine index={index.custom} lacks={indexLacks(index.custom, bearsNothingIn(data))} editId={indexEditId} onEdit={onEditIndex} />}
          <FundQuestions ids={ids} draft={draft} set={set} setMany={setMany} index={index} errors={errors} today={today} priceOn={unitPriceDate(fund, draft, today)} site={{ funds: data.funds, exposures: data.exposures, leave: onCancel }} />
          <div className="@4xl/fund:hidden">{actions("bar")}</div>
        </div>
        <aside className="hidden @4xl/fund:flex flex-col gap-5 self-start sticky top-0 min-w-0">
          {side}
          {actions("here")}
        </aside>
      </div>
      {/* `contents`: the bar's box is the panel's, so it sticks to the foot of what scrolls */}
      <div className="contents @4xl/fund:hidden">
        <NeedBar status={words.short} listLabel={c.needs.title} list={<div className="flex flex-col gap-4">{side}</div>} action={<Button variant="primary" onClick={() => save(false)}>{c.save}</Button>} />
      </div>
    </div>
  );
}

/**
 * At the top of a fund's panel on an index the person added: the index, where its companies are, what it lacks for the tax inside the
 * fund, in the caution role since the person can give it, and the way to its form.
 */
function IndexLine({ index, lacks, editId, onEdit }: { index: CustomIndex; lacks: IndexLacks; editId: string; onEdit: () => void }) {
  const w = c.indexLine;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border bg-card px-3 py-2 text-sm">
      <span className="text-muted-foreground">{w.head}</span>
      <span className="font-semibold min-w-0 text-entered">
        <MixedName>{index.name}</MixedName>
      </span>
      {indexPlace(index) && <span className="min-w-0">{indexPlace(index)}</span>}
      {lacks && (
        <span className="min-w-0 text-caution-foreground">
          <span aria-hidden="true">· </span>
          {w.lacks[lacks]}
        </span>
      )}
      <Button id={editId} variant="quiet" size="sm" className="ms-auto" onClick={onEdit}>
        {w.edit}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- the questions

/** What a fund's number may name: the collected funds and their indices, and the panel's close, which the way to such a fund takes first. */
type NumberSite = { funds: readonly FundRecord[]; exposures: IndicesBundle["exposures"]; leave: () => void };

/**
 * Under the fund's number: what it says against the country chosen (`numberNoteOf`), an ISIN of another country with the tap that chooses
 * its, or a text that is no ISIN; and a collected fund it names, on any index, with the way to it there. One-off: only a typed fund's
 * number is read against the funds the site collected.
 */
function NumberLines({ draft, asksCountry: asks, onSwitch, site }: { draft: FundDraft; asksCountry: boolean; onSwitch: (c: CountryAnswer) => void; site: NumberSite }) {
  const note = numberNoteOf(draft, asks);
  const found = collectedOf(draft.number, site.funds);
  const foundIndex = found ? site.exposures.find((e) => e.id === found.exposure_id) : undefined;
  if (!note && !(found && foundIndex)) return null;
  const w = c.numberNote;
  return (
    <span className="flex flex-col gap-1">
      {note?.kind === "not-isin" && (
        <span className="text-caution-foreground">
          {w.notIsin.before} <Ruled id="ETF-134">{w.notIsin.stated}</Ruled>
          {w.notIsin.after}
        </span>
      )}
      {note?.kind === "other-country" && (
        <span className="text-caution-foreground">
          {w.otherCountry(note.letters, c.countryPlain[note.isin] ?? note.isin, c.countryPlain[note.chosen] ?? note.chosen)}
          {note.switchTo && (
            <>
              {" "}
              <Button variant="inline" onClick={() => note.switchTo && onSwitch(note.switchTo)}>
                {w.switchTo(c.countryPlain[note.switchTo] ?? note.switchTo)}
              </Button>
            </>
          )}
        </span>
      )}
      {found && foundIndex && (
        <span>
          {c.onSite.lead} <MixedName>{found.names.he[0] ?? found.names.en[0] ?? found.id}</MixedName>
          {c.onSite.index(foundIndex.names.he[0] ?? foundIndex.id)}{" "}
          <TextLink to={fundOnIndexPath(found.exposure_id, found.id)} onClick={site.leave}>
            {c.onSite.go}
          </TextLink>
        </span>
      )}
    </span>
  );
}

type SetDraft = <K extends keyof FundDraft>(k: K, v: FundDraft[K]) => void;

/** A question's "?": what the answer changes and where to find it (`copy.where`), kept on one line with the question's last word. */
const whereMark = (where: { about: string; text: string }, rules?: readonly string[]) => <HelpMark about={where.about} text={where.text} {...(rules ? { rules } : {})} />;
const asked = (words: string, where: { about: string; text: string }, rules?: readonly string[]) => <HeldMark words={words} mark={whereMark(where, rules)} />;

function Question({ id, text, aside, children, after }: { id: string; text: ReactNode; aside?: ReactNode; children: ReactNode; after?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <p id={id} className="text-sm font-medium">
        {text}
        {aside && <span className="font-normal text-muted-foreground"> · {aside}</span>}
      </p>
      {children}
      {after}
    </div>
  );
}

/** The typed fund's questions in order, each with its "?". One-off: the questions are this form's own; each field is a kit field. */
function FundQuestions({ ids, draft, set, setMany, index, errors, today, priceOn, site }: { /** The panel's id, which each question's id starts with (`withQuestionWay`). */ ids: string; draft: FundDraft; set: SetDraft; setMany: (p: Partial<FundDraft>) => void; index: IndexRef; errors: EntryError[]; today: string; /** The day the unit price was entered (`unitPriceDate`); null where none is. */ priceOn: string | null; /** The collected funds and indices a number typed may name (`collectedOf`), and the panel's close, which the way to such a fund takes first. */ site: NumberSite }) {
  const w = c.fields;
  // an Israeli fund has its fixed and variable fees and the trustee's; a foreign one its one yearly charge, and one whose kind is not known
  // yet, before its country is answered, one fee, named as neither
  const registered = registeredOf(draftKind(draft));
  const priceUnit = draftPriceUnit(draft);
  const choosePlace = (buyAt: BuyAt, country: CountryAnswer | null, chose: "buyAt" | "country") => setMany(draftWithChosenPlace(draft, { buyAt, country }, chose));
  const chooseCountry = (v: CountryAnswer) => (draft.buyAt ? choosePlace(draft.buyAt, v, "country") : setMany(draftWithChosenCountry(draft, v)));
  // no "0" in an empty field: an empty fee is not typed yet, not a fee of zero, and a save asks for it
  const feeMissing = errors.includes("fee-none") ? c.errors["fee-none"] : null;
  const percent = (k: "fixed" | "variable" | "trustee", label: string, hint?: ReactNode, mark?: ReactNode) => <NumberField label={label} mark={mark} unit="pct_per_year" value={draft[k]} isEntered={draft[k] !== null} validate={pctCheck} onCommit={(n) => set(k, n)} onReset={() => set(k, null)} hint={hint} externalError={draft[k] === null ? feeMissing : null} optional />;
  const held = (e: EntryError) => errors.includes(e) && <p className="text-xs text-destructive">{c.errors[e]}</p>;
  const choices = countryChoicesAt(draft.buyAt);
  const onlyIsrael = index.israeli || !asksCountry(draft.buyAt);
  const prefix = onlyIsrael ? null : prefixOf(draft);
  const filled = (on: boolean, words: string) => on && <p className="text-xs text-muted-foreground">{words}</p>;
  const countryIds = COUNTRIES.filter((x) => choices.open.includes(x) || choices.closed.includes(x));
  const countryLook: Partial<Record<string, ChipLook>> = Object.fromEntries(choices.closed.map((x) => [x, "closed" as const]));
  const step1 = !!draft.buyAt && !!draft.country;
  const step2 = !!draft.name.trim() && feesTyped(draft);
  const step3 = draft.payout !== null && draft.tracking !== null && (!asksHedge(index) || draft.hedged !== null);
  return (
    <div className="flex flex-col gap-4">
      <Step n={1} done={step1} title={c.steps.place}>
        <Question id={`${ids}-buy`} text={asked(c.ask.buyAt, c.where.buyAt, ["MF-11", "ETF-130"])} after={held("place-none")}>
          <div className="@container">
            <div className="grid gap-x-4 gap-y-2 @xl:grid-cols-[auto_minmax(0,1fr)] @xl:items-center">
              <span className="text-sm text-muted-foreground">{c.buyGroups.israel}</span>
              <ChoiceChips ids={BUY_IN_ISRAEL} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => choosePlace(at, draft.country, "buyAt")} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.israel}`} wrap />
              {optionsOf(index.israeli).includes("abroad") && (
                <>
                  <span className="text-sm text-muted-foreground">{c.buyGroups.abroad}</span>
                  <ChoiceChips ids={BUY_ABROAD} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => choosePlace(at, draft.country, "buyAt")} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.abroad}`} wrap />
                </>
              )}
            </div>
          </div>
        </Question>
        {onlyIsrael ? (
          <Question id={`${ids}-country`} text={c.ask.country}>
            <p className="text-xs text-muted-foreground">{index.israeli ? c.countryWhy.israeliIndex : c.countryWhy.manager}</p>
          </Question>
        ) : (
          <Question
            id={`${ids}-country`}
            text={asked(c.ask.country, c.where.country, ["TXF-53", "TXF-54", "ETF-133"])}
            after={
              <>
                {choices.closed.includes("IL") && <p className="text-xs text-muted-foreground">{c.countryWhy.abroad}</p>}
                {filled(draft.fromNumber.country, c.numberFilled.country)}
                {held("country-none")}
              </>
            }
          >
            <ChoiceChips ids={countryIds} labels={c.countryNames} value={draft.country} onChange={chooseCountry} ariaLabel={c.ask.country} look={countryLook} wrap />
          </Question>
        )}
      </Step>
      <Step n={2} done={step2} title={c.steps.fund}>
        <div className="@container">
          <div className="grid gap-4 @xl:grid-cols-2">
            <TextField label={w.fundName} value={draft.name} onChange={(v) => set("name", v)} maxLength={NAME_MAX} dir="auto" error={errors.includes("name-empty") ? c.errors["name-empty"] : errors.includes("name-taken") ? c.errors["name-taken"] : null} />
            <TextField
              label={w.number}
              value={boxText(draft.number, prefix)}
              onChange={(v) => setMany(draftWithNumber(draft, numberFromBox(v, prefix), !onlyIsrael))}
              maxLength={20}
              dir="ltr"
              prefix={prefix}
              hint={<NumberLines draft={draft} asksCountry={!onlyIsrael} onSwitch={chooseCountry} site={site} />}
            />
            <div id={`${ids}-fee`} className="contents">
              {registered === "abroad" ? (
                percent("fixed", w.yearly, draft.country && <FeeHint country={draft.country} />, whereMark(c.where.yearly))
              ) : registered === "not-known" ? (
                percent("fixed", w.fee, undefined, whereMark(c.where.yearly))
              ) : (
                <>
                  {percent("fixed", w.fixed, undefined, whereMark(c.where.israeliFees, ["ETF-14"]))}
                  {percent("variable", w.variable)}
                  {percent("trustee", w.trustee)}
                </>
              )}
            </div>
            {priceUnit && (
              <div id={`${ids}-unit-price`} className="contents">
                <NumberField label={priceUnit === "agorot" ? w.unitPriceAgorot : w.unitPrice} unit={priceUnit} value={draft.unitPrice?.value ?? null} isEntered={draft.unitPrice !== null} validate={aboveZeroCheck} onCommit={(n) => set("unitPrice", { value: n, unit: priceUnit })} onReset={() => set("unitPrice", null)} mark={whereMark(c.where.unitPrice, ["ETF-92"])} hint={priceOn ? <When iso={priceOn} lead={w.unitPriceOn} /> : undefined} optional agorot />
              </div>
            )}
          </div>
        </div>
      </Step>
      <Step n={3} done={step3} title={c.steps.traits} value={c.stepNotes.traits}>
        <Question
          id={`${ids}-payout`}
          text={asked(c.ask.payout, c.where.payout, ["TXS-10", "TXF-10"])}
          after={
            <>
            {held("payout-none")}
            {draft.payout === "distributing" && (
              <div id={`${ids}-yield`} className="flex flex-col gap-3">
                <NumberField label={w.yield} mark={whereMark(c.where.yield)} unit="pct_per_year" value={draft.yield} isEntered={draft.yield !== null} validate={pctCheck} onCommit={(n) => set("yield", n)} onReset={() => set("yield", null)} optional />
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm">{asked(w.perYear, c.where.perYear)}</span>
                  <ChoiceChips ids={PER_YEAR.map(String)} labels={c.perYearNames} value={draft.perYear === null ? null : String(draft.perYear)} onChange={(v) => set("perYear", Number(v) as PerYear)} ariaLabel={w.perYear} wrap />
                </div>
              </div>
            )}
            </>
          }
        >
          <ChoiceChips ids={PAYOUTS} labels={c.payoutNames} value={draft.payout} onChange={(v: FundPayout) => set("payout", v)} ariaLabel={c.ask.payout} wrap />
        </Question>
        <Question id={`${ids}-tracking`} text={asked(c.ask.tracking, c.where.tracking, ["ETF-11", "ETF-53", "TXF-53"])} after={held("tracking-none")}>
          <ChoiceChips ids={TRACKINGS} labels={c.trackingNames} value={draft.tracking} onChange={(v: FundTracking) => set("tracking", v)} ariaLabel={c.ask.tracking} wrap />
        </Question>
        <IndexVersionQuestion id={`${ids}-index-version`} draft={draft} set={set} />
        <GapQuestion id={`${ids}-gap`} draft={draft} set={set} today={today} held={errors.includes("gap")} index={index.custom} />
        {asksHedge(index) && (
          <Question id={`${ids}-hedge`} text={asked(c.ask.hedged, c.where.hedged, ["ETF-10", "ETF-12", "ETF-109"])} after={held("hedged-none")}>
            <ChoiceChips
              ids={index.custom ? HEDGE_ON_CUSTOM : HEDGE}
              labels={c.hedgedNames}
              value={draft.hedged === null ? null : draft.hedged ? "yes" : draft.shekelIndex ? "shekel" : "no"}
              onChange={(v) => setMany({ hedged: v === "yes", shekelIndex: v === "shekel" })}
              ariaLabel={c.ask.hedged}
              wrap
            />
          </Question>
        )}
      </Step>
    </div>
  );
}

/**
 * F-133 (a), F-92 (d): how the index the fund measures itself against counts dividends, asked on its own, since a swap fund's deduction
 * reads it with no gap typed; not answered and "not sure" are one answer, which the record holds as unstated, and a gap against it runs at
 * the net reading. Its words name no index provider, so they open only general rules (D30): what the fund tracks is set by its policy
 * (ETF-10), and a net version deducts at a rate its provider sets (ETF-53). One-off: a question only a typed fund asks, a kit
 * `ChoiceChips` with its own answers.
 */
function IndexVersionQuestion({ id, draft, set }: { id: string; draft: FundDraft; set: SetDraft }) {
  return (
    <Question id={id} text={asked(c.ask.indexVersion, c.where.indexVersion, ["ETF-10", "ETF-53"])}>
      <ChoiceChips ids={INDEX_VERSIONS} labels={c.indexVersionNames} value={draft.indexVersion ?? UNSURE} onChange={(v) => set("indexVersion", v as IndexVersion)} ariaLabel={c.ask.indexVersion} look={{ [UNSURE]: "unsure" }} wrap />
    </Question>
  );
}

/**
 * F-92 (a): the fund's gap to its index, as its own document prints it: the tracking difference itself, the fund's and its index's returns
 * over one period, or the two returns year by year; a hedged fund's from its returns against the plain index only (`gapFormsFor`). On an
 * index the person added with a region (`indexReadsGross`), returns against the net version also ask the index's gross return over the same
 * years (F-133 (f), `grossAsked`, the one predicate the save and its check read too), with a "?" on what it is and where to find it, and the
 * gap's own "?" says the returns are the way to it. What holds a save shows under it (`gapProblemOf`): returns beyond the site's bound, a
 * year named twice, a gross return below the net one and a deduction beyond the site's bound as they are typed, returns typed in part, and a
 * gross return in some years only, once a save was held for them
 * (`held`), since a row is typed one box at a time. One-off: the gap's three forms are this question's own, each built from kit fields.
 */
function GapQuestion({ id, draft, set, today, held, index }: { id: string; draft: FundDraft; set: SetDraft; today: string; held: boolean; index: IndexFacts | null }) {
  const w = c.fields;
  const r = draft.gapReturns;
  const setReturn = (k: keyof FundDraft["gapReturns"], v: number | null) => set("gapReturns", { ...r, [k]: v });
  const form = gapFormOf(draft);
  const problem = gapProblemOf(draft, today, index);
  const gross = grossAsked(draft, index);
  const where = index && indexReadsGross(index) ? { about: c.gapWhere.about, text: `${c.gapWhere.text} ${c.gapGrossWay}` } : c.gapWhere;
  return (
    <Question id={id} text={draft.hedged === true ? asked(c.gapFormAsk, c.gapWhereHedged, ["ETF-75"]) : asked(c.gapFormAsk, where, ["ETF-08", "ETF-09"])}>
      <div className="flex flex-col gap-3">
        <ChoiceChips ids={gapFormsFor(draft.hedged)} labels={c.gapFormNames} value={form} onChange={(v) => set("gapForm", v as GapForm)} ariaLabel={c.gapFormAsk} wrap />
        {form === "difference" && <NumberField label={w.gap} unit="pct_per_year" value={draft.gap} isEntered={draft.gap !== null} validate={gapCheck} onCommit={(n) => set("gap", n)} onReset={() => set("gap", null)} hint={c.gapHint} signed optional />}
        {form === "returns" && (
          <div className="@container">
            <div className={gross ? "grid gap-4 @xl:grid-cols-2" : "grid gap-4 @xl:grid-cols-3"}>
              <NumberField label={w.gapFund} unit="pct" value={r.fund} isEntered={r.fund !== null} validate={periodReturnCheck} onCommit={(n) => setReturn("fund", n)} onReset={() => setReturn("fund", null)} signed optional />
              <NumberField label={w.gapIndex} unit="pct" value={r.index} isEntered={r.index !== null} validate={periodReturnCheck} onCommit={(n) => setReturn("index", n)} onReset={() => setReturn("index", null)} signed optional />
              <NumberField label={w.gapYears} unit="years" value={r.years} isEntered={r.years !== null} validate={periodYearsCheck} onCommit={(n) => setReturn("years", n)} onReset={() => setReturn("years", null)} inputMode="decimal" optional />
              {gross && <NumberField label={w.gapGross} mark={whereMark(c.where.gross, GROSS_RULES)} unit="pct" value={r.gross ?? null} isEntered={r.gross !== null && r.gross !== undefined} validate={periodReturnCheck} onCommit={(n) => setReturn("gross", n)} onReset={() => setReturn("gross", null)} signed optional />}
            </div>
          </div>
        )}
        {form === "years" && <GapRows rows={draft.gapRows} onChange={(rows) => set("gapRows", rows)} today={today} gross={gross} />}
        {problem === "beyond" && <p className="text-xs text-destructive">{c.gapBeyond}</p>}
        {problem === "gross-below" && <p className="text-xs text-destructive">{c.gapGrossBelow}</p>}
        {problem === "gross-beyond" && <p className="text-xs text-destructive">{c.gapGrossBeyond}</p>}
        {problem === "partial" && held && form !== "difference" && <p className="text-xs text-destructive">{c.gapPartial[form]}</p>}
        {problem === "gross-partial" && held && <p className="text-xs text-destructive">{c.gapGrossPartial}</p>}
      </div>
    </Question>
  );
}

/**
 * The rule the gross return's "?" rests on as a whole: a net version reinvests after a deduction its provider sets, so gross less net is
 * that deduction (ETF-53). Its sentence on MSCI's factsheet opens MSCI's own rule beside it, inside the text (copy `where.gross`, ETF-49).
 */
const GROSS_RULES = ["ETF-53"] as const;

/** `keys` with new keys after it, none taken, up to `count`. */
function withKeys(keys: readonly number[], count: number): readonly number[] {
  const out = [...keys];
  while (out.length < count) out.push(Math.max(-1, ...out) + 1);
  return out;
}

/**
 * F-92 (a)'s years as the fund's own table prints them: a row each, the year and the fund's and its index's return that year, and, where it
 * is asked (`gross`, F-133 (f)), the index's gross return that year, the "?" on the first row's. One-off: only this question types a table
 * of years, in kit number fields with the kit's `AddLine`.
 */
function GapRows({ rows, onChange, today, gross }: { rows: readonly DraftGapRow[]; onChange: (rows: readonly DraftGapRow[]) => void; today: string; gross: boolean }) {
  const w = c.fields;
  // the calendar years a fund's table can print, the latest first: from `GAP_ROW_FIRST_YEAR` to the one before this one
  const last = lastGapYear(today);
  const years = Array.from({ length: last - GAP_ROW_FIRST_YEAR + 1 }, (_, i) => String(last - i)).map((y) => ({ id: y, name: y }));
  const setRow = (k: number, row: DraftGapRow) => onChange(rows.map((x, i) => (i === k ? row : x)));
  // each row's own key, kept while rows above it are removed, so a row's fields keep what is typed in them; rows read in from outside
  // with another count take keys again, while rendering (React's way to adjust state to new props)
  const [keys, setKeys] = useState<readonly number[]>(() => rows.map((_, i) => i));
  if (keys.length !== rows.length) setKeys(withKeys(keys.slice(0, rows.length), rows.length));
  const add = () => {
    setKeys(withKeys(keys, rows.length + 1));
    onChange([...rows, EMPTY_GAP_ROW]);
  };
  const remove = (k: number) => {
    setKeys(keys.filter((_, i) => i !== k));
    onChange(rows.filter((_, i) => i !== k));
  };
  const twice = !gapRowsDistinct(rows);
  return (
    <div className="@container flex flex-col gap-2">
      {rows.map((row, k) => (
        <div key={keys[k] ?? `new-${k}`} className={gross ? "grid items-end gap-x-3 gap-y-2 grid-cols-2 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" : "grid items-end gap-x-3 gap-y-2 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"}>
          <SelectField label={w.gapRowYear} options={years} value={row.year === null ? null : String(row.year)} onChange={(y) => setRow(k, { ...row, year: y === null ? null : Number(y) })} none={c.gapRowYearNone} wide />
          <NumberField label={w.gapRowFundShort} unit="pct" value={row.fund} isEntered={row.fund !== null} validate={periodReturnCheck} onCommit={(n) => setRow(k, { ...row, fund: n })} onReset={() => setRow(k, { ...row, fund: null })} signed optional />
          <NumberField label={w.gapRowIndexShort} unit="pct" value={row.index} isEntered={row.index !== null} validate={periodReturnCheck} onCommit={(n) => setRow(k, { ...row, index: n })} onReset={() => setRow(k, { ...row, index: null })} signed optional />
          {gross && <NumberField label={w.gapRowGrossShort} {...(k === 0 ? { mark: whereMark(c.where.gross, GROSS_RULES) } : {})} unit="pct" value={row.gross ?? null} isEntered={row.gross !== null && row.gross !== undefined} validate={periodReturnCheck} onCommit={(n) => setRow(k, { ...row, gross: n })} onReset={() => setRow(k, { ...row, gross: null })} signed optional />}
          {rows.length > 1 ? <RemoveButton label={c.gapRowRemove} tabIndex={0} onRemove={() => remove(k)} /> : <span />}
        </div>
      ))}
      {twice && <p className="text-xs text-destructive">{c.gapRowsTwice}</p>}
      {rows.length < GAP_ROWS_MAX && <AddLine lead={c.gapRowsLead} items={[{ id: "row", label: c.gapRowAdd, usual: true }]} onAdd={add} />}
    </div>
  );
}

const HEDGE = ["no", "yes"] as const;
/** On an index the person added, a third answer: the index is in shekels, so the fund moves with no foreign currency. */
const HEDGE_ON_CUSTOM = ["no", "yes", "shekel"] as const;
