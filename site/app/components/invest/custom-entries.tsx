// The person's own fund on the index page (D44): the quiet button under the lists, the panel it opens, and what a fund's row says. Typing
// stays in the panel: nothing on the page changes until the person saves (guidelines/design.md, "little movement"). The panel asks the
// fund's number, which opens its page and limits the answers drawn; for a fund registered abroad, its justETF page pasted, which fills the
// answers; then the fund. On an index the person added, the person is most often on the fund's justETF page already: the panel opens on
// pasting it, which fills the number too, with a way to type the number for a fund without one; what the paste found that may be a mistake
// is said above the fields (paste-findings.ts). A line at its top names the index's years and opens the index's form over the panel, and
// the fund is measured by its own years against them. Beside the questions, the fund's row as the fund list will
// draw it once saved (fund-row.tsx), and what the calculation still needs, with what the site reads of the fund that the panel doesn't
// already say as labels under it, since the row carries none.
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { IconCheck } from "../icons";
import { invest as root } from "../../copy";
import { assertNever, type FundRecord } from "@finance-tool/schema";
import { addedIndexCurrency, missingOf, waitingFunds, yearsLack, type FundWait, asksCountry, blockOf, feesTyped, boughtInAt, BUY_ABROAD, BUY_IN_ISRAEL, customFundGaps, draftKind, draftPriceUnit, lastGapYear, fundDraftOf, fundOfAnswers, EMPTY_GAP_ROW, gapFormOf, gapProblemOf, gapFormsFor, GAP_MAX, GAP_ROW_FIRST_YEAR, GAP_ROWS_MAX, gapRowsDistinct, INDEX_VERSIONS, NAME_MAX, PERIOD_YEARS_MAX, PERIOD_YEARS_MIN, parseFund, registeredOf, taxesInFeeAt, tradedOnExchange, newFundId, PAYOUTS, PER_YEAR, recordOfFund, TRACKINGS, unitPriceWhere, withCustomEntries, type BuyAt, type CustomFund, type EntryError, type FundBlock, type FundContext, type MeasureOn, type SavedFund, type CountryAnswer, type FundDraft, type FundPayout, type DraftGapRow, type FundTracking, type GapForm, type IndexVersion } from "../../lib/custom-entries";
import { DIVIDEND_TAX_COUNTS, dividendTaxChip, dividendTaxLabel, fundLabels, netReadingWhy, type ScopedRules, versionReadDearer, type DividendTaxLabelId, type DividendTaxSaid, type Label, type RuleLabelId } from "../../lib/labels";
import type { RateOf } from "@finance-tool/engine";
import { FUND_YEARS_CURRENCIES, PERIOD_RETURN_MAX, RETURN_MIN, type FundYearsCurrency, type IndexYears } from "../../lib/index-years";
import { addedIndexAs, optionOfFund, optionsOf, refOfExposure, rulesRate, viewWithFund, type CustomIndex, type IndexRef, allFunds } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { isoToday } from "../../lib/state";
import { readClipboard } from "../../lib/edge";
import { priced } from "../../lib/stretch";
import { useFundWayRun, type Asked } from "../../lib/invest-run";
import type { WayAnswer } from "../../lib/invest-work";
import { Ruled } from "../provenance";
import { Sheet } from "../Sheet";
import { Actions, useDraft, isInvalid, EditorsContext, useEditors, type Editing, type Editors, type PanelWorld } from "./editors";
import { IndexPanel, type IndexFormData } from "./index-form";
import { chosenWord, crossCell, fundSubOf, FundRowName, FundWhyWord, gapCell, gapToPick, listName, noPriceCell, NoPriceWord } from "./fund-row";
import { pairAfter, pickKeyOf } from "../../lib/pair-pick";
import { providerName } from "./sections";
import { aboveZeroCheck, AddLine, Button, Callout, Card, ChoiceChips, DocLink, HeldMark, HelpMark, LabelReasons, MixedName, NameList, NeedBar, NeedList, NumberField, OutLinkButton, PasteField, percentCheck, PickList, RemoveButton, SelectField, Step, TextField, TextLink, When, type NeedItem, type NeedState } from "../kit";
import { boxText, buyChoices, collectedOf, countryChoices, draftWithChosenCountry, draftWithChosenPlace, draftWithNumber, numberFromBox, numberNoteOf, prefixOf } from "../../lib/fund-number";
import { justEtfUrl, rowAt, readFundNumber, taseNumberOf, taseUrl, whereUrl, type FundNumber, type FundPlace, type Where } from "../../lib/fund-id";
import { readPastedPage } from "../../lib/justetf-paste";
import { confirmKeyOf, NO_PASTE, pasteFindings, pasteOnto, replaceWithRefused, saveGateOf, yearGapCutoffOf, yearsFromPage, type PasteContext, type PasteFinding, type PasteState, type SaveGate } from "../../lib/paste-findings";
import { keysReach } from "../sheet-stack";
import { fmt } from "../../lib/format";
import { fundOnIndexPath } from "../../lib/site-paths";

const c = root.customEntries;

/** What the panels read of the data: the index form's (`IndexFormData`), the funds collected, beside which F-92 (d) compares a fund's gap, and the rules a fund's labels read their rates from. */
type PanelData = IndexFormData & Pick<IndicesBundle, "funds" | "rules" | "today" | "p12">;

/** Holds what is being edited and the one panel; the rows and buttons below it reach it through the context. */
export function CustomEntriesHost({ index, funds, customs, data, writable, onSaveFund, onSaveIndex, onRemoveFund, world, children }: {
  /** What a fund's preview prices on; null while the page has no comparison. */
  readonly world: PanelWorld | null;
  readonly index: IndexRef | null;
  /** Every fund the person saved, those that lack an answer among them (`IncompleteFund`). */
  readonly funds: readonly SavedFund[];
  /** The indices the person added, for the index form's check that a name is not taken. */
  readonly customs: readonly CustomIndex[];
  /** What the index form reads: the known indices a name may be, and the rules its preview reads the tax rates from; null before the data arrives. */
  readonly data: PanelData | null;
  readonly writable: boolean;
  readonly onSaveFund: (f: CustomFund) => void;
  /** An index the person added, as its form saves it. */
  readonly onSaveIndex: (i: CustomIndex) => void;
  readonly onRemoveFund: (id: string) => void;
  readonly children: ReactNode;
}): ReactElement {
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
    if (!(saved !== null && saved !== "")) return;
    const frame = requestAnimationFrame(() => {
      [...document.querySelectorAll<HTMLElement>("[data-pick-key]")].find((x) => x.dataset.pickKey === saved)?.scrollIntoView({ block: "center", behavior: "instant" });
      setSaved(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [saved]);
  const close = (): void => setEditing(null);
  const indexId = index?.id ?? null;
  const api = useMemo<Editors>(
    () => ({ addFund: () => setEditing({ kind: "fund", id: null }), addFundOn: (on: string) => setEditing({ kind: "fund", id: null, on }), edit: setEditing, editIndex: () => setIndexOpen(true), funds, waiting: indexId === null ? [] : waitingFunds(funds, customs, indexId), world }),
    [funds, customs, indexId, world],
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
            saved={funds}
            customs={customs}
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
      <Sheet open={indexOpen && Boolean(custom)} onClose={() => setIndexOpen(false)} kind="window" pc="center" height={100} labelledBy={indexHead} focusAfter={() => document.getElementById(indexEdit)} className={indexOpen && custom ? "sheet-fund" : undefined}>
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
export function AddEntryButton({ primary = false, none }: { readonly primary?: boolean; /** No fund stands in the lists above it: a fund, not "another". */ readonly none: boolean }): ReactElement | null {
  const e = useEditors();
  if (!e) return null;
  const word = none ? c.addFirstFund : c.addFund;
  return primary ? (
    <Button variant="primary" className="self-start" onClick={e.addFund}>
      + {word}
    </Button>
  ) : (
    <>
      {/* the funds on the index the person saved that no list draws (`waitingFunds`), by why they wait, each opening its panel */}
      {WAITS.map(({ kind, lead }) => {
        const funds = e.waiting.filter((x) => x.why.kind === kind).map((x) => x.fund);
        return funds.length > 0 ? (
          <p key={kind}>
            <NameList lead={lead} items={funds.map((f) => ({ name: f.name, id: f.id, onOpen: () => e.edit({ kind: "fund", id: f.id }) }))} />
          </p>
        ) : null;
      })}
      <Button variant="add" onClick={e.addFund}>
        {word}
      </Button>
    </>
  );
}

/** The lists of funds that wait, in the order they are drawn, each with its lead. */
const WAITS: readonly { readonly kind: FundWait["kind"]; readonly lead: string }[] = [
  { kind: "incomplete", lead: c.incomplete.lead },
  { kind: "index-changed", lead: c.indexChanged.lead },
];

/**
 * Beside a typed fund's name in the lists: the pencil that opens its panel, as a deal's (`DealEditMark`). With the name's
 * entered ink it says the fund is the person's own; what was typed is in the panel and in the sheets of the figures it prices. Outside the
 * host (a test of a list alone) it is not drawn.
 */
export function FundEditMark({ id }: { readonly id: string }): ReactElement | null {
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
/** A return over a period, or in a year: no fund loses more than all of it. */
const periodReturnCheck = percentCheck({ min: RETURN_MIN, max: PERIOD_RETURN_MAX });
/** A period's length, at least a year (F-92 (a) takes full years only). */
const periodYearsCheck = (n: number) => (n < PERIOD_YEARS_MIN || n > PERIOD_YEARS_MAX ? c.periodYearsError : null);
const UNSURE = "unsure";

/**
 * The index as the draft sees it, as `indexSeenBy` on the page: an added index read in the foreign currency the fund is bought in.
 */
function seenBy(d: FundDraft, index: IndexRef): IndexRef {
  if (!index.custom) return index;
  return addedIndexAs(index, addedIndexCurrency({ boughtIn: d.buyAt ? boughtInAt(d.buyAt) : null }));
}

/** The id of the fund a draft would save, in the panel's preview: a typed fund's, never a saved one's. */
const PREVIEW_ID = "custom-fund-preview";

/**
 * What a fund on the index is measured by (`MeasureOn`): on an index the person added, its years against the index's (null where the index
 * holds none yet); on a collected index, the answers its documents give.
 */
const measureOn = (index: IndexRef): MeasureOn => (index.custom ? { kind: "years", index: index.custom.years } : { kind: "answers" });

/** The years of the index the person added a fund is on; none on a collected index. */
const yearsOn = (index: IndexRef): IndexYears | null => index.custom?.years ?? null;

/** The fund a draft would save, with a stand-in name until one is typed. None before its answers are given (`fundOfAnswers`). */
function draftFund(d: FundDraft, index: IndexRef, today: string): CustomFund | null {
  const named = { ...d, name: d.name.trim() || c.fields.fundName, hedged: d.hedged ?? false };
  return fundOfAnswers(named, { id: PREVIEW_ID, indexId: index.id, on: measureOn(index), today, before: null });
}

/** The record a draft would save, as the page would read it: the labels and the checklist come from it, never from words of their own. None before its answers are given. */
function draftRecord(d: FundDraft, index: IndexRef, today: string): FundRecord | null {
  const f = draftFund(d, index, today);
  return f ? recordOfFund(f, index.exposure?.currency ?? null) : null;
}

/**
 * Every label the fund gets, as the page will show it, each with the answer that gave it (`reasonOf`) where that answer is not the label
 * itself, under the checklist. The tax inside the fund is left out, since its checklist item says it (`needsOf`); a hedge not chosen yet
 * says nothing of the currency.
 */
function readLabels(d: FundDraft, rec: FundRecord | null, seen: IndexRef, rate: RateOf, rules: ScopedRules): readonly LabelReason[] {
  if (!rec) return [];
  const read = fundLabels(rec, seen, optionOfFund(rec, seen.exposure ?? undefined), rate, rules).filter((l) => !Object.hasOwn(DIVIDEND_TAX_COUNTS, l.id));
  return (d.hedged === null ? read.filter((l) => !HEDGE_LABELS.has(l.id)) : read).map((l) => ({ label: l, reason: reasonOf(l) }));
}
const HEDGE_LABELS: ReadonlySet<Label["id"]> = new Set<RuleLabelId>(["currency", "currency-many", "currency-foreign", "currency-bought", "tax-currency"]);
type LabelReason = { readonly label: Label; readonly reason: string | null };

/**
 * Which answer gave a typed fund a label, in the words of the panel's question (copy `labelBecause`), for every label but the tax inside the
 * fund, which its checklist item says (`readLabels`). `answer`: the label names the answer itself, chosen just above it in the form (what
 * the fund does with dividends, the currency hedge, how it follows its index), so it shows with no reason beside it. Null: a label no answer
 * of the panel gives, which the panel never shows: a broker's (`brokerLabels`), one read from a fund's own documents (a ruling, a stated tax
 * index, an index version read from its printed returns), a listing's currency apart from its index's (pair.tsx).
 */
type Because = Exclude<keyof typeof c.labelBecause, "other">;
type FundLabelId = Exclude<RuleLabelId, DividendTaxLabelId> | "tax-index-currency" | "tax-index-cpi";
const REASON_OF: Readonly<Record<FundLabelId, Because | "answer" | null>> = {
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
const asksHedge = (index: IndexRef): boolean => !index.israeli;

/**
 * What the calculation needs, each item with its state: the answers a save asks for, missing until given; and, from the record the draft
 * saves once they are, the reasons the page gives a fund no price (`customFundGaps`) and the label of the tax inside the fund
 * (`dividendTaxLabel`): what that label says is not counted, the checklist says too. On a collected index, how the fund follows it and its
 * gap, whose version answered "not sure" reads the gap at the net version, which stands in where it charges more (`gapNeed`). On an index
 * the person added, its years against the index's, which hold the tax inside it (F-133 (c)); where the index holds no years yet, they are
 * to fill in its form first.
 */
function needsOf(d: FundDraft, rec: FundRecord | null, index: IndexRef, seen: IndexRef, rate: RateOf, rules: ScopedRules, today: string): readonly Need[] {
  const w = c.needs;
  const gaps = rec ? customFundGaps(rec, optionOfFund(rec, seen.exposure ?? undefined)) : [];
  const item = (id: keyof typeof w.items, state: NeedState, note?: ReactNode, without?: string): Need => ({ id, text: w.items[id], state, ...(note ? { note } : {}), ...(without !== undefined && without !== "" ? { without } : {}) });
  const given = (on: boolean): NeedState => (on ? "done" : "missing");
  const out: Need[] = [item("place", given(d.buyAt !== null))];
  out.push(item("fee", given(feesTyped(d))));
  // a fund bought on an exchange is bought in whole units, and has no price until its unit price is entered (F-109)
  if (d.buyAt && tradedOnExchange(d.buyAt)) out.push(item("unitPrice", given(d.unitPrice !== null), d.unitPrice ? undefined : w.unitPriceNotEntered));
  out.push(item("payout", given(d.payout !== null)));
  if (d.payout === "distributing") out.push(item("yield", given(d.yield !== null && d.perYear !== null)));
  // a distributing fund of a country whose tax on a distribution the site has no row for has no price (F-20)
  if (!index.israeli && asksCountry(d.buyAt)) out.push(item("country", given(d.country !== null && !gaps.includes("domicile-unknown"))));
  const on = measureOn(index);
  switch (on.kind) {
    case "answers": {
      out.push(item("tracking", given(d.tracking !== null)));
      if (asksHedge(index)) out.push(item("hedge", given(d.hedged !== null)));
      out.push(gapNeed(rec, gaps, !!rec && versionReadDearer(rec, seen, rate)));
      // the spread on each trade (A-08) is not asked: no fund on the site counts one, which the funds list says once (founder, 2026-12-05)
      // counted is done; counted on the site's reading stands in, the reading said under it; counted at two ends is a range, the cautious
      // end said under it; part or none is left out
      const tax = rec ? dividendTaxLabel(rec, seen, rate) : null;
      const taxRules = rec ? dividendTaxChip(rec, seen, rate, rules)?.rests.rules : undefined;
      if (tax && rec) out.push({ ...item("dividendTax", DIVIDEND_TAX_STATE[DIVIDEND_TAX_COUNTS[tax]], taxNote(tax, rec), DIVIDEND_TAX_COUNTS[tax] === "part" ? w.without.dividendTaxPart : w.without.dividendTax), ...(taxRules ? { rules: taxRules } : {}) });
      return out;
    }
    case "years": {
      if (asksHedge(index)) out.push(item("hedge", given(d.hedged !== null)));
      // the index's years come first, in its form
      if (!on.index) out.push({ ...item("years", "fill", w.yearsNeedIndex), short: c.indexLine.lacks });
      else {
        // the item says which of its answers is missing: years pasted from a page that doesn't name their currency look filled in
        const lack = yearsLack(d, on.index, today);
        out.push(item("years", given(lack.length === 0), lack.length > 0 ? `${c.listWords(lack.map((x) => w.yearsLack[x]))}.` : undefined));
      }
      // the tax inside the fund is in its years against the index's gross years (F-133 (c)), whatever its country and way of following
      if (rec) out.push(item("dividendTax", "done", w.dividendTaxInYears));
      return out;
    }
    default:
      return assertNever(on);
  }
}

/**
 * The checklist's note under the tax inside the fund, by what the page says of it: a label whose words turn on more than its id says it the
 * same way, the site's reading by why it reads it (`netReadingWhy`).
 */
function taxNote(tax: DividendTaxSaid, rec: FundRecord): string | undefined {
  return tax === "tax-fund-dividend-net-reading" ? c.needs.dividendTaxReading[netReadingWhy(rec)] : c.needs.dividendTax[tax];
}

/**
 * The gap to the index (A-07, F-92): entered against the version said, done; entered with the version not said, read at the net version,
 * the cautious end, which stands in (F-92 (d)) where that reading charges more than the gross one would (`dearer`), and is done where the
 * two charge alike; not entered, not counted (D56), and a hedged fund, whose cost is mostly its gap, has no price then (F-92 (c)).
 */
function gapNeed(rec: FundRecord | null, gaps: readonly string[], dearer: boolean): Need {
  const w = c.needs;
  const item = (state: NeedState, note?: string, without?: string): Need => ({ id: "gap", text: w.items.gap, state, ...(note !== undefined && note !== "" ? { note } : {}), ...(without !== undefined && without !== "" ? { without } : {}) });
  if (gaps.includes("no-hedge-entered")) return item("missing", w.gap);
  const entered = rec?.entered_tracking;
  if (!entered?.gap) return item("left-out", w.gapNotEntered, w.without.gap);
  return entered.benchmark === "unstated" && dearer ? item("stand-in", w.gapVersion) : item("done");
}

/**
 * A foreign fund's yearly fee's "?": where the figure is printed, and, for a country that charges the fund itself a tax that figure already
 * holds, a sentence saying so, with the tax's rule among the mark's rules (F-20, `taxesInFeeAt`).
 */
function feeWhere(country: CountryAnswer | null): { readonly where: Where; readonly rules: readonly string[] } {
  const taxes = country ? taxesInFeeAt(country) : [];
  const said = taxes.map((t) => { const w = c.feeHolds[t.tax]; return `${w.before} ${w.stated}${w.after}`; });
  return { where: { ...c.where.yearly, text: [c.where.yearly.text, ...said].join(" ") }, rules: taxes.map((t) => t.rule) };
}

/** The checklist with each note that states a rule opening that rule and its source (`Ruled`), as the fund's label for it does. */
export const withRuledNotes = (needs: readonly Need[]): readonly Need[] => needs.map((x) => (x.rules && x.note ? { ...x, note: <Ruled id={x.rules}>{x.note}</Ruled> } : x));

/**
 * The question of the form each checklist item is given in, by the end of its id (`Question`'s, or the fees' box): the tax inside the fund
 * turns on how the fund follows its index.
 */
const QUESTION_OF: Partial<Readonly<Record<string, string>>> = { place: "buy", fee: "fee", unitPrice: "unit-price", payout: "payout", yield: "yield", country: "country", tracking: "tracking", hedge: "hedge", gap: "gap", years: "years", dividendTax: "tracking" };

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
function goToQuestion(id: string): void {
  const at = document.getElementById(id);
  const answers = at?.tagName === "P" ? at.nextElementSibling : at;
  // an empty box first, then any box before any button: a field's "?" stands before its box, and the box is what is to fill
  const boxes = [...(answers?.querySelectorAll<HTMLInputElement>("input") ?? [])];
  const control = boxes.find((x) => x.value === "") ?? answers?.querySelector<HTMLElement>("input, select") ?? answers?.querySelector<HTMLElement>("button");
  control?.focus({ preventScroll: true });
  control?.scrollIntoView({ block: "center" });
}

/**
 * After a save is held: the first thing the form says is wrong, in the order it is drawn, focused and brought into view. A box whose
 * message it shows itself (`aria-invalid`), or a missing answer's message (`MissingLine`), which names the question it belongs to.
 */
function goToFirstMissing(form: HTMLElement | null): boolean {
  const first = form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-missing]');
  if (!first) return false;
  const question = first.dataset["missing"];
  if (question === undefined) {
    first.focus({ preventScroll: true });
    first.scrollIntoView({ block: "center" });
  } else goToQuestion(question);
  return true;
}

/** What a held save asks of a question, under it, naming the question (`goToFirstMissing`). */
function MissingLine({ text, question }: { readonly text: string; readonly question: string }): ReactElement {
  return (
    <p className="text-xs text-destructive" data-missing={question}>
      {text}
    </p>
  );
}

/** The checklist with the way to its question on each item not done that the form asks, by the panel's id (`ids`). */
export function withQuestionWay(needs: readonly Need[], ids: string): readonly Need[] {
  return needs.map((x) => {
    const q = QUESTION_OF[x.id];
    return q !== undefined && q !== "" && x.state !== "done" && x.state !== "fill" ? { ...x, go: () => goToQuestion(`${ids}-${q}`) } : x;
  });
}

/** The checklist with the way to the index's form on each item to fill, which is filled there. */
function withIndexWay(needs: readonly Need[], onEditIndex: () => void): readonly Need[] {
  return needs.map((x) => (x.state === "fill" ? { ...x, action: <Button variant="quiet" size="sm" onClick={onEditIndex}>{c.needs.fillIndex}</Button> } : x));
}

/** The checklist's state of the dividend tax inside the fund, by how much of it its label says the run counts (`DIVIDEND_TAX_COUNTS`). */
const DIVIDEND_TAX_STATE = { counted: "done", reading: "stand-in", range: "range", part: "left-out", "not-counted": "left-out" } as const satisfies Readonly<Record<(typeof DIVIDEND_TAX_COUNTS)[DividendTaxLabelId], NeedState>>;

/**
 * A checklist item, with the words the status names it by where a price leaves it out (`without`), in a phone's bar where it is to fill
 * (`short`), and the rules its note states (`rules`).
 */
type Need = NeedItem & { readonly without?: string; readonly short?: string; readonly rules?: readonly string[] };

/** What a price without the items left out, or still to fill, leaves out, in the checklist's order, for the status's words. */
const withoutOf = (needs: readonly Need[]): readonly string[] => needs.flatMap((x) => ((x.state === "left-out" || x.state === "fill") && x.without !== undefined && x.without !== "" ? [x.without] : []));

/**
 * What the panel shows beside the questions, from the draft as it stands, read off the index as the fund would see it and the record it
 * would save: the checklist, the labels under it and where the calculation stands; `data` gives the rule files' rates the tax inside the
 * fund rests on (F-107).
 */
export function panelStateOf(draft: FundDraft, index: IndexRef, today: string, data: PanelData): { readonly labels: readonly LabelReason[]; readonly needs: readonly Need[]; readonly status: PanelStatus; readonly without: readonly string[] } {
  const seen = seenBy(draft, index);
  const rec = draftRecord(draft, index, today);
  const rate = rulesRate(data);
  const needs = needsOf(draft, rec, index, seen, rate, data.rules, today);
  const without = withoutOf(needs);
  return { labels: readLabels(draft, rec, seen, rate, data.rules), needs, status: statusOf(draft, index, today, needs), without };
}

/**
 * Where the calculation stands: the fund can't be added at all (`blockOf`); an answer a save asks for still missing (`placed`) holds the
 * save; a missing item leaves the fund with no price; else its price leaves out what is not counted, where anything is (`withoutOf`), or
 * nothing.
 */
type PanelStatus = "blocked" | "required" | "left-out" | "missing" | "complete";
const statusOf = (d: FundDraft, index: IndexRef, today: string, needs: readonly Need[]): PanelStatus =>
  blockOf(d, measureOn(index), today) ? "blocked" : !placed(d, index, today) ? "required" : needs.some((x) => x.state === "missing") ? "missing" : withoutOf(needs).length > 0 ? "left-out" : "complete";

/** The status in words, in full beside the checklist and short in a phone's bar: what a price leaves out, by name. */
export function statusWords(status: PanelStatus, without: readonly string[], needs: readonly Need[]): { readonly full: string; readonly short: string } {
  switch (status) {
    case "blocked":
      return { full: c.status.blocked, short: c.statusShort.blocked };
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
type PreviewRow = { readonly name: string; readonly typed: boolean } & (
  | { readonly kind: "priced"; readonly sub: string; readonly figure: ReactNode }
  | { readonly kind: "chosen"; readonly sub: string; readonly chosen: boolean }
  | { readonly kind: "no-price"; readonly sub: string; readonly why: ReactNode }
  | { readonly kind: "none"; readonly why: string | null }
);

/** Whether the answers the record needs are given (`fundOfAnswers`), and on any index but an Israeli one the hedge. */
const placed = (d: FundDraft, index: IndexRef, today: string): boolean => draftFund(d, index, today) !== null && !(asksHedge(index) && d.hedged === null);

/** The row of a draft the page will draw no row for, with the page's words for why where it says them. */
const noRow = (d: FundDraft, why: string | null): PreviewRow => ({ kind: "none", name: d.name.trim() || c.fields.fundName, typed: Boolean(d.name.trim()), why });

/**
 * The row while the draft can't be priced against the page: the page shows no view yet, or still another index's; a plan that puts in
 * nothing, which has no lists (the page's words for it); or a draft a save would refuse. Null where it can be.
 */
function unpricedRow(d: FundDraft, index: IndexRef, world: PanelWorld | null, today: string): PreviewRow | null {
  if (!world || world.index.id !== index.id) return noRow(d, null);
  if (world.pair.kind === "nothing") return noRow(d, root.empty.title);
  return placed(d, index, today) ? null : noRow(d, null);
}

/** What the preview asks the page's worker (`useFundWayRun`), with the draft and the page's world it is asked on, which come back with the answer. */
type PreviewAsked = Asked<"way"> & { readonly draft: FundDraft; readonly world: PanelWorld };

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
  const named = { name: typed ? listName(view, typed) : c.fields.fundName, typed: Boolean(typed) };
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
      return row.why !== null && row.why !== "" ? noPriceCell(row.why) : <span />;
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
  readonly draft: FundDraft;
  readonly index: IndexRef;
  readonly world: PanelWorld | null;
  /** The saved fund the panel edits; null for a new one. */
  readonly editing: string | null;
  /** The device's day, which the save stamps on what was typed (`parseFund`); the list dates its differences on the data's day, the world's. */
  readonly today: string;
}) {
  const fund = useMemo(() => (placed(draft, index, today) ? draftFund(draft, index, today) : null), [draft, index, today]);
  const asked = useMemo((): PreviewAsked | null => {
    if (!world || !fund || world.index.id !== index.id || world.pair.kind === "nothing") return null;
    const address = world.pair.kind === "address" ? world.pair.address : null;
    return { bundle: world.bundle, ask: { index: world.index, plan: world.plan, yourBroker: world.view.yourBroker, fund, customs: world.customs, editing, address, today: world.today }, draft, world };
  }, [world, fund, index.id, editing, draft]);
  const run = useFundWayRun(asked);
  const answered = useMemo(() => run && answeredRow(run.asked, run.answer), [run]);
  const row = unpricedRow(draft, index, world, today) ?? answered ?? noRow(draft, null);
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
function FundPanel({ headId, indexEditId, data, index, fund, start, others, saved, customs, writable, onSave, onCancel, onRemove, onEditIndex }: { readonly headId: string; readonly indexEditId: string; readonly data: PanelData; readonly index: IndexRef; readonly fund: SavedFund | null; readonly start: Editing["start"]; readonly others: readonly SavedFund[]; /** Every fund saved, on any index, and the indices the person added: a paste's findings name a fund saved with the same ISIN, and its index. */ readonly saved: readonly SavedFund[]; readonly customs: readonly CustomIndex[]; readonly writable: boolean; readonly onSave: (f: CustomFund, again: { readonly buyAt: BuyAt; readonly country: CountryAnswer } | null) => void; readonly onCancel: () => void; readonly onRemove: (id: string) => void; readonly onEditIndex: () => void }): ReactElement {
  const [today] = useState(isoToday);
  const { draft, now, set, setMany } = useDraft<FundDraft>(() => fundDraftOf(fund, { start: start ?? { buyAt: null, country: index.israeli ? "IL" : null }, israeliIndex: index.israeli, years: yearsOn(index) }));
  const [errors, setErrors] = useState<readonly EntryError[]>([]);
  // the last held save, a new one each time, so the focus goes to what holds it once its messages are drawn
  const [heldSave, setHeldSave] = useState<{ readonly missing: readonly EntryError[] } | null>(null);
  const form = useRef<HTMLDivElement>(null);
  const editors = useEditors();
  const world = editors?.world ?? null;
  const previewDraft = useDeferredValue(draft);
  const state = panelStateOf(draft, index, today, data);
  const { labels, status, without } = state;
  const ids = useId();
  useEffect(() => {
    // a gap's rows naming a year twice say so in its rows, under no question: the way goes to the gap's question then
    if (heldSave !== null && !goToFirstMissing(form.current) && heldSave.missing.includes("gap")) goToQuestion(`${ids}-gap`);
  }, [heldSave, ids]);
  const needs = withQuestionWay(withIndexWay(withRuledNotes(state.needs), onEditIndex), ids);
  const on = measureOn(index);
  const block = blockOf(draft, on, today);
  const ctxOf = (id: string): FundContext => ({ others, id, indexId: fund?.indexId ?? index.id, on, asksHedge: asksHedge(index), today: isoToday(), before: fund });
  // the justETF page pasted: on an index the person added the panel opens on it; on a collected one it follows a number of a fund registered
  // abroad, which justETF lists
  const read = readFundNumber(draft.number);
  const pasteFirst = index.custom !== null;
  const pasteAsked = pasteFirst || (read.kind === "isin" && read.country !== "IL");
  const [pasted, setPasted] = useState<PasteState>(NO_PASTE);
  const [pasteText, setPasteText] = useState("");
  // the browser refused to read the clipboard: the box to paste into by hand shows
  const [refused, setRefused] = useState(false);
  // on an index the person added, the number's field shows once a paste fills it, the fund saved has one, or the person asks for it, and
  // stays: emptying it to type another keeps it
  const [numberOpen, setNumberOpen] = useState(() => draft.number !== "");
  const numberShown = !pasteFirst || numberOpen;
  const pasteCtx: PasteContext = {
    index: index.custom ? { name: index.custom.name, years: index.custom.years } : null,
    indexId: fund?.indexId ?? index.id,
    id: fund?.id ?? null,
    funds: saved,
    indexNames: Object.fromEntries([...data.exposures.map((e): readonly [string, string] => [e.id, refOfExposure(e).name]), ...customs.map((x): readonly [string, string] => [x.id, x.name])]),
    cutoff: yearGapCutoffOf(data.p12),
  };
  const findings = pasteFindings(draft, pasted, pasteCtx);
  // the person's word that the fund is the right one, given on the page, the index and the years as they stand: another of any asks again
  const confirmOn = { name: index.name, years: index.custom?.years ?? null };
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const gate = saveGateOf(findings, confirmed === confirmKeyOf(draft, pasted, confirmOn));
  // the save that waits for that word, and which of the two saves it was
  const [asking, setAsking] = useState<{ readonly again: boolean } | null>(null);
  const confirmId = useId();
  const numberId = useId();
  useEffect(() => {
    if (asking === null) return;
    const yes = document.getElementById(confirmId);
    yes?.focus({ preventScroll: true });
    yes?.scrollIntoView({ block: "center" });
  }, [asking, confirmId]);
  const paste = (text: string): void => {
    setPasteText(text);
    setAsking(null);
    // an emptied box takes nothing back: what the page filled stays, and so do its findings
    if (text.trim() === "") return;
    const d = now.current;
    const r = pasteOnto(d, pasted, readPastedPage(text), yearsOn(index), !index.israeli && asksCountry(d.buyAt));
    setMany(r.draft);
    setPasted(r.state);
    if (r.draft.number !== "") setNumberOpen(true);
  };
  // the person switches to the fund of the page refused
  const replaceWithPage = (): void => {
    const d = now.current;
    const r = replaceWithRefused(d, pasted, yearsOn(index), !index.israeli && asksCountry(d.buyAt));
    setMany(r.draft);
    setPasted(r.state);
    setNumberOpen(true);
  };
  // the listener below reads the latest `paste`, which closes over the panel as it is now
  const pasteNow = useRef(paste);
  useEffect(() => {
    pasteNow.current = paste;
  });
  // Ctrl+V anywhere in the panel pastes the page, with no permission asked; a paste into a field (the name, a fee) stays that field's
  useEffect(() => {
    if (!pasteAsked) return undefined;
    const onPaste = (e: ClipboardEvent): void => {
      // only where the panel is the top layer: not under the index's form or a rule's sheet opened over it
      if (!keysReach(form.current)) return;
      const into = e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest("input, textarea, select") !== null);
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (into || text.trim() === "") return;
      e.preventDefault();
      pasteNow.current(text);
    };
    document.addEventListener("paste", onPaste);
    return (): void => document.removeEventListener("paste", onPaste);
  }, [pasteAsked]);
  const openNumber = (): void => {
    setNumberOpen(true);
    requestAnimationFrame(() => document.getElementById(numberId)?.querySelector("input")?.focus());
  };
  // what the last held save asked for, while the draft still lacks it: an answer given since says nothing more
  const stillMissing = missingOf(draft, ctxOf(fund?.id ?? ""));
  const shownErrors = errors.filter((e) => stillMissing.includes(e));
  /** A save, `again` the one that starts another fund; `confirmedNow`, the person just confirmed the fund (`gate`). */
  const save = (again: boolean, confirmedNow: boolean): void => {
    const d = now.current;
    const parsed = parseFund(d, ctxOf(fund?.id ?? newFundId()));
    switch (parsed.kind) {
      case "blocked":
        return;
      case "missing":
        setErrors(parsed.missing);
        setHeldSave({ missing: parsed.missing });
        // the number's message is under its field, which shows for it
        if (parsed.missing.includes("number-none")) setNumberOpen(true);
        return;
      case "complete": {
        setErrors([]);
        if (isInvalid(form.current)) {
          setHeldSave({ missing: [] });
          return;
        }
        const g = saveGateOf(pasteFindings(d, pasted, pasteCtx), confirmedNow || confirmed === confirmKeyOf(d, pasted, confirmOn));
        switch (g.kind) {
          case "held":
            return;
          case "confirm":
            setAsking({ again });
            return;
          case "go":
            return onSave(parsed.fund, again && d.buyAt !== null && d.country !== null ? { buyAt: d.buyAt, country: d.country } : null);
          default:
            return assertNever(g);
        }
      }
      default:
        return assertNever(parsed);
    }
  };
  const confirmSave = (): void => {
    if (asking === null) return;
    setConfirmed(confirmKeyOf(now.current, pasted, confirmOn));
    setAsking(null);
    save(asking.again, true);
  };
  // a fund already on the index holds the save as a block does, said in the findings with the way to it
  const held = block !== null || gateHolds(gate);
  const words = statusWords(gateHolds(gate) ? "blocked" : status, without, needs);
  const actions = (saveIn: "here" | "bar"): ReactElement => <Actions entry={Boolean(fund)} name={fund?.name ?? ""} writable={writable} saveIn={saveIn} held={held} onSave={() => save(false, false)} again={{ label: c.saveAnother, onClick: () => save(true, false) }} onCancel={onCancel} onRemove={() => fund && onRemove(fund.id)} />;
  const pasteStep = pasteAsked ? (
    <PasteStep
      n={pasteFirst ? 1 : 2}
      pasted={pasted}
      refused={refused}
      text={pasteText}
      onButton={() => void readClipboard().then((r) => (r.ok ? paste(r.value) : setRefused(true)))}
      onText={paste}
      findings={<PasteFindings findings={findings} onOpen={(id) => editors?.edit({ kind: "fund", id })} onReplace={replaceWithPage} asking={asking !== null && gateAsks(gate)} confirmId={confirmId} onConfirm={confirmSave} />}
      numberWay={numberShown ? null : <NumberWay onOpen={openNumber} />}
      first={pasteFirst}
    />
  ) : null;
  const side = (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">{c.preview}</p>
        <FundPreview draft={previewDraft} index={index} world={world} editing={fund?.id ?? null} today={today} />
      </div>
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">{c.needs.title}</p>
        <NeedList items={needs} />
        <LabelReasons items={labels} still />
      </div>
      <p className="border-t border-border pt-4 text-sm">{words.full}</p>
    </>
  );
  return (
    <div ref={form} className="@container/fund flex flex-col gap-5">
      <h2 id={headId} className="text-lg font-semibold">
        <HeldMark words={fund ? c.fundEdit(fund.name) : c.fundTitle(index.name)} mark={<HelpMark about={c.fundSub.about} text={c.fundSub.text} />} />
      </h2>
      <div className="grid gap-6 border-t border-border pt-4 @4xl/fund:grid-cols-[minmax(0,1fr)_22rem] @4xl/fund:gap-8">
        <div className="flex flex-col gap-4 min-w-0">
          {index.custom && <IndexLine index={index.custom} editId={indexEditId} onEdit={onEditIndex} />}
          <FundQuestions ids={ids} draft={draft} set={set} setMany={setMany} index={index} block={block} errors={shownErrors} today={today} priceOn={unitPriceDate(fund, draft, today)} site={{ funds: data.funds, exposures: data.exposures, leave: onCancel }} paste={{ step: pasteStep, first: pasteFirst, yearsFromPage: yearsFromPage(draft, pasted) }} number={{ shown: numberShown, id: numberId }} />
          <div className="@4xl/fund:hidden">{actions("bar")}</div>
        </div>
        <aside className="hidden @4xl/fund:flex flex-col gap-4 self-start sticky top-0 min-w-0">
          {/* what the form makes, apart from the questions: the row, what the calculation needs and where the save stands */}
          <Card pad="aside" className="flex flex-col gap-4">{side}</Card>
          {actions("here")}
        </aside>
      </div>
      {/* `contents`: the bar's box is the panel's, so it sticks to the foot of what scrolls */}
      <div className="contents @4xl/fund:hidden">
        <NeedBar status={words.short} listLabel={c.needs.title} list={<div className="flex flex-col gap-4">{side}</div>} action={<Button variant="primary" disabled={held} onClick={() => save(false, false)}>{c.save}</Button>} />
      </div>
    </div>
  );
}

/**
 * At the top of a fund's panel on an index the person added: the index, its four years and the currency of their table, or, in the caution
 * role, that they are missing, since the person can give them, and the way to its form.
 */
function IndexLine({ index, editId, onEdit }: { readonly index: CustomIndex; readonly editId: string; readonly onEdit: () => void }): ReactElement {
  const w = c.indexLine;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border bg-card px-3 py-2 text-sm">
      <span className="text-muted-foreground">{w.head}</span>
      <span className="font-semibold min-w-0 text-entered">
        <MixedName>{index.name}</MixedName>
      </span>
      {index.years ? <span className="min-w-0">{w.years(c.yearsCurrency[index.years.currency])}</span> : <span className="min-w-0 text-caution-foreground">{w.lacks}</span>}
      <Button id={editId} variant="quiet" size="sm" className="ms-auto" onClick={onEdit}>
        {w.edit}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- the page pasted

/** Whether the paste's findings hold the save: a fund with the same ISIN is on the index (`SaveGate`). */
function gateHolds(g: SaveGate): boolean {
  switch (g.kind) {
    case "held":
      return true;
    case "go":
    case "confirm":
      return false;
    default:
      return assertNever(g);
  }
}

/** Whether the paste's findings wait for the person to confirm the fund before a save (`SaveGate`). */
function gateAsks(g: SaveGate): boolean {
  switch (g.kind) {
    case "confirm":
      return true;
    case "go":
    case "held":
      return false;
    default:
      return assertNever(g);
  }
}

/**
 * The step that pastes the fund's justETF page: the button that reads what the person copied, how to copy it, the box to paste into where
 * the browser refuses the clipboard, how many answers it filled, and what it found (`PasteFindings`), above the fund's fields; on an index
 * the person added, `first`, with the way to type the fund's number under it (`numberWay`) until the number shows. One-off: only this panel
 * reads a fund's page.
 */
function PasteStep({ n, first, pasted, refused, text, onButton, onText, findings, numberWay }: { readonly n: number; readonly first: boolean; readonly pasted: PasteState; readonly refused: boolean; readonly text: string; readonly onButton: () => void; readonly onText: (text: string) => void; readonly findings: ReactNode; readonly numberWay: ReactNode }): ReactElement {
  const read = pastedRead(pasted.last);
  return (
    <Step n={n} done={read !== null && read > 0} title={asked(c.steps.paste, c.pasteWhere)}>
      <div className="flex flex-col gap-2 max-w-md">
        <Button variant="framed" onClick={onButton} {...(first ? { "data-autofocus": "" } : {})}>
          {c.pasteButton}
        </Button>
        <p className="text-sm text-muted-foreground">{c.pasteHow}</p>
      </div>
      {refused && <PasteField label={c.steps.paste} value={text} onChange={onText} hint={c.pasteRefused} />}
      {read !== null && <p className={read > 0 ? "text-sm text-primary" : "text-sm text-caution-foreground"}>{read > 0 ? c.pasteRead(read) : c.pasteNone}</p>}
      {findings}
      {numberWay}
    </Step>
  );
}

/** How many answers the last page filled; none where none was pasted, or it was refused. */
function pastedRead(p: PasteState["last"]): number | null {
  if (p === null) return null;
  switch (p.kind) {
    case "filled":
      return p.read;
    case "refused":
      return null;
    default:
      return assertNever(p);
  }
}

/** Under the paste step on an index the person added: a fund with no page on justETF is typed by its number, whose field this opens. */
function NumberWay({ onOpen }: { readonly onOpen: () => void }): ReactElement {
  return (
    <p className="text-sm text-muted-foreground">
      {c.numberWay.lead}{" "}
      <Button variant="inline" onClick={onOpen}>
        {c.numberWay.open}
      </Button>
    </p>
  );
}

/**
 * What a paste found (`PasteFinding`), in the order found, each in the page's words: a stop or a doubt in a callout of its tone, a match or
 * a fact in a quiet line; then, while a save waits for it (`asking`), the question whose yes saves. One-off: only a paste finds these.
 */
function PasteFindings({ findings, onOpen, onReplace, asking, confirmId, onConfirm }: { readonly findings: readonly PasteFinding[]; /** Opens a saved fund's panel. */ readonly onOpen: (id: string) => void; /** Switches the form to the refused page's fund. */ readonly onReplace: () => void; readonly asking: boolean; readonly confirmId: string; readonly onConfirm: () => void }): ReactElement | null {
  const w = c.findings;
  const askId = useId();
  if (findings.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 min-w-0">
      {/* the findings come in a fixed order and never move: a place among them is a stable key */}
      {findings.map((f, i) => (
        <div key={`${f.kind}-${i}`} className="contents">
          {findingView(f, onOpen, onReplace)}
        </div>
      ))}
      {asking && (
        // the focus comes to the question, not its yes: an Enter held on the save never confirms what the person has not read
        <Card id={confirmId} pad="tight" tabIndex={-1} role="group" aria-labelledby={`${askId}-q`} aria-describedby={`${askId}-t`} className="flex flex-col gap-2">
          <p id={`${askId}-q`} className="font-medium">
            {w.confirm.question}
          </p>
          <p id={`${askId}-t`} className="text-sm text-muted-foreground">
            {w.confirm.text}
          </p>
          <Button variant="primary" className="self-start" aria-describedby={`${askId}-q ${askId}-t`} onClick={onConfirm}>
            {w.confirm.yes}
          </Button>
        </Card>
      )}
    </div>
  );
}

/** One finding as the panel draws it. */
function findingView(f: PasteFinding, onOpen: (id: string) => void, onReplace: () => void): ReactElement {
  const w = c.findings;
  const replace = (
    <Button variant="inline" onClick={onReplace}>
      {w.replace}
    </Button>
  );
  switch (f.kind) {
    case "other-fund":
      return (
        <Callout tone="caution" title={w.otherFund.title}>
          <span className="wrap-anywhere">{w.otherFund.text(f.name, f.isin, f.own, f.ownName)}</span> {replace}
        </Callout>
      );
    case "israeli-number":
      return (
        <Callout tone="caution" title={w.otherFund.title}>
          <span className="wrap-anywhere">{w.israeliNumber(f.name, f.isin, c.countryPlain[f.country] ?? f.country, f.own)}</span> {replace}
        </Callout>
      );
    case "added-here-elsewhere":
      return <p className="text-sm text-muted-foreground">{w.addedHereElsewhere(f.fund.name)}</p>;
    case "index-unread":
      return <p className="text-sm text-muted-foreground">{w.indexUnread(f.own)}</p>;
    case "added-here":
      return (
        <Callout tone="blocked" title={w.addedHere.title}>
          {w.addedHere.text(f.fund.name)}{" "}
          <Button variant="inline" onClick={() => onOpen(f.fund.id)}>
            {w.addedHere.open}
          </Button>
        </Callout>
      );
    case "index-same":
      return (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <IconCheck size={16} className="shrink-0 text-positive" />
          <span className="min-w-0">{w.indexSame(f.page)}</span>
        </p>
      );
    case "index-differs":
      return (
        <Callout tone="caution" title={w.indexDiffers.title}>
          {w.indexDiffers.text(f.page, f.own)}
        </Callout>
      );
    case "years-far":
      return (
        <Callout tone="caution" title={w.yearsFar.title}>
          <span className="flex flex-col gap-1">
            {f.years.map((y) => (
              <span key={y.year}>{w.yearsFar.year(y.year, fmt.pctPrinted(y.fund), fmt.pctPrinted(y.index))}</span>
            ))}
            <span>{w.yearsFar.why}</span>
          </span>
        </Callout>
      );
    case "added-elsewhere":
      return <p className="text-sm text-muted-foreground">{w.addedElsewhere(f.fund.name, f.index)}</p>;
    default:
      return assertNever(f);
  }
}

// ---------------------------------------------------------------- the questions

/** What a fund's number may name: the collected funds and their indices, and the panel's close, which the way to such a fund takes first. */
type NumberSite = { readonly funds: readonly FundRecord[]; readonly exposures: IndicesBundle["exposures"]; readonly leave: () => void };

/**
 * Under the fund's number: what it says against the country chosen (`numberNoteOf`), an ISIN of another country with the tap that chooses
 * its, or a text that is no ISIN; and a collected fund it names, on any index, with the way to it there. One-off: only a typed fund's
 * number is read against the funds the site collected.
 */
function NumberLines({ draft, asksCountry: asks, onSwitch, site }: { readonly draft: FundDraft; readonly asksCountry: boolean; readonly onSwitch: (c: CountryAnswer) => void; readonly site: NumberSite }): ReactElement | null {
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
const whereMark = (where: Where, rules?: readonly string[]): ReactElement => <HelpMark about={where.about} text={where.text} {...(rules ? { rules } : {})} />;
const asked = (words: string, where: Where, rules?: readonly string[]): ReactElement => <HeldMark words={words} mark={whereMark(where, rules)} quietTerm />;

/** The fund a question's link is for: its number, read, and where it is bought and registered, which decide an Israeli fund's page. */
type WhereAt = { readonly read: FundNumber; readonly place: FundPlace };

/**
 * After a question's "?", on its own line: this fund's page where the "?" names one, when its number and answers give that page
 * (`whereUrl`), else nothing; its words name the site it opens. Inline, so it takes no row of its own; the number's box keeps the buttons
 * that open the fund's pages. One-off: a kit `DocLink` in its inline look, with this form's words.
 */
function WhereLink({ where, at }: { readonly where: Where; readonly at: WhereAt }): ReactElement | null {
  const link = whereUrl(where.pages, at.read, at.place);
  if (link === null) return null;
  // the page opens at the row the answer is in (`rowAt`), its words a text fragment built by DocLink's `sourceHref`
  const row = rowAt(link, where.rows);
  return (
    <>
      {" "}
      {/* the dot goes with the link, so a narrow line breaks before it, not between them */}
      <span className="text-sm font-normal whitespace-nowrap">
        {"· "}
        <DocLink source={{ url: link.href, ...(row === null ? {} : { fragment: { start: row } }) }} look="inline">
          {c.whereLink[link.site]}
        </DocLink>
      </span>
    </>
  );
}

/** A question asked with its "?" and, after it, this fund's page the "?" names (`WhereLink`). */
const askedAt = (words: string, where: Where, at: WhereAt, rules?: readonly string[]): ReactElement => (
  <>
    {asked(words, where, rules)}
    <WhereLink where={where} at={at} />
  </>
);

/** A field's "?" and, after it, this fund's page the "?" names (`WhereLink`). */
const markAt = (where: Where, at: WhereAt, rules?: readonly string[]): ReactElement => (
  <>
    {whereMark(where, rules)}
    <WhereLink where={where} at={at} />
  </>
);

function Question({ id, text, aside, children, after }: { readonly id: string; readonly text: ReactNode; readonly aside?: ReactNode; readonly children: ReactNode; readonly after?: ReactNode }): ReactElement {
  return (
    // beside its answers where the form's box gives the room (app.css, `fundq`)
    <div data-q-row className="flex flex-col gap-2 min-w-0">
      <p id={id} className="q-label text-sm font-medium">
        {text}
        {aside && <span className="font-normal text-muted-foreground"> · {aside}</span>}
      </p>
      {children}
      {after}
    </div>
  );
}

/**
 * Why a fund can't be added (`FundBlock`), in words, under the question it follows from: the blocked tone, a stop and not a doubt (caution is
 * for doubt). `pasted`: the years came from a justETF page, whose currency is fixed on the page and pasted again.
 */
function BlockLine({ block, kind, pasted }: { readonly block: FundBlock | null; readonly kind: FundBlock["kind"]; readonly pasted: boolean }): ReactElement | null {
  if (block?.kind !== kind) return null;
  return <Callout tone="blocked">{blockText(block, pasted)}</Callout>;
}

/** A block's words: the launch year of a young fund, the two currencies of years typed in another one, and how to fix them where pasted. */
function blockText(block: FundBlock, pasted: boolean): string {
  const w = c.blocked;
  switch (block.kind) {
    case "young":
      return w.young(block.launched);
    case "currency-differs":
      return (pasted ? c.currencyDiffersPasted : w["currency-differs"])(c.yearsCurrency[block.fund], c.yearsCurrency[block.index]);
    case "hedged":
    case "other-payout":
    case "years-beyond":
      return w[block.kind];
    default:
      return assertNever(block);
  }
}

/**
 * The typed fund's questions in order, each with its "?": its number, which opens its page and limits the answers drawn (`buyChoices`,
 * `countryChoices`); for a fund registered abroad, its justETF page pasted (`PasteStep`), which fills the answers it prints; then the
 * fund. On an index the person added the page pasted comes first, and the number is the fund's first field, shown once it is filled or
 * asked for (`number.shown`). On a collected index, how it follows the index and its gap; on an index the person added, its return in each
 * of the index's years. One-off: the questions are this form's own; each field is a kit field.
 */
function FundQuestions({ ids, draft, set, setMany, index, block, errors, today, priceOn, site, paste, number }: { /** The panel's id, which each question's id starts with (`withQuestionWay`). */ readonly ids: string; readonly draft: FundDraft; readonly set: SetDraft; readonly setMany: (p: Partial<FundDraft>) => void; readonly index: IndexRef; /** Why the fund can't be added, where it can't (`blockOf`). */ readonly block: FundBlock | null; readonly errors: readonly EntryError[]; readonly today: string; /** The day the unit price was entered (`unitPriceDate`); null where none is. */ readonly priceOn: string | null; /** The collected funds and indices a number typed may name (`collectedOf`), and the panel's close, which the way to such a fund takes first. */ readonly site: NumberSite;
  /** The paste's step, none where it is not offered; whether it comes first (an index the person added); whether a page filled the years (`yearsFromPage`). */
  readonly paste: { readonly step: ReactNode; readonly first: boolean; readonly yearsFromPage: boolean };
  /** Whether the number's field shows, and the id of its box, which the way to it focuses. */
  readonly number: { readonly shown: boolean; readonly id: string };
}): ReactElement {
  const w = c.fields;
  const read = readFundNumber(draft.number);
  const taseNumber = taseNumberOf(read);
  const at: WhereAt = { read, place: draft };
  // an Israeli fund has its fixed and variable fees and the trustee's; a foreign one its one yearly charge, and one whose kind is not known
  // yet, before its country is answered, one fee, named as neither
  const registered = registeredOf(draftKind(draft));
  const priceUnit = draftPriceUnit(draft);
  const choosePlace = (buyAt: BuyAt, country: CountryAnswer | null, chose: "buyAt" | "country"): void => setMany(draftWithChosenPlace(draft, { buyAt, country }, chose));
  const chooseCountry = (v: CountryAnswer) => (draft.buyAt ? choosePlace(draft.buyAt, v, "country") : setMany(draftWithChosenCountry(draft, v)));
  // no "0" in an empty field: an empty fee is not typed yet, not a fee of zero, and a save asks for it
  const feeMissing = errors.includes("fee-none") ? c.errors["fee-none"] : null;
  const percent = (k: "fixed" | "variable" | "trustee", label: string, mark?: ReactNode): ReactElement => (
    <div data-q-field="rate">
      <NumberField label={label} mark={mark} unit="pct_per_year" value={draft[k]} isEntered={draft[k] !== null} validate={pctCheck} onCommit={(n) => set(k, n)} onReset={() => set(k, null)} externalError={draft[k] === null ? feeMissing : null} optional />
    </div>
  );
  const held = (e: EntryError, question: string) => errors.includes(e) && <MissingLine text={c.errors[e]} question={question} />;
  const onlyIsrael = index.israeli || !asksCountry(draft.buyAt);
  const prefix = onlyIsrael ? null : prefixOf(draft);
  const filled = (on: boolean, words: string) => on && <p className="text-xs text-muted-foreground">{words}</p>;
  // only the answers the number and the place leave possible are drawn
  const countryIds = countryChoices(draft.buyAt, read);
  const buyIds = buyChoices(read);
  const israelBuy = BUY_IN_ISRAEL.filter((a) => buyIds.includes(a));
  const abroadBuy = optionsOf(index.israeli).includes("abroad") ? BUY_ABROAD.filter((a) => buyIds.includes(a)) : [];
  const on = measureOn(index);
  const fee = feeWhere(draft.country);
  const numberDone = read.kind === "isin" || read.kind === "tase";
  const fundDone = draft.name.trim() !== "" && feesTyped(draft) && draft.payout !== null && draft.buyAt !== null && draft.country !== null && (!asksHedge(index) || draft.hedged !== null);
  // the number's box, its message, what it says of the fund and the pages it opens; on a collected index the first step, typed first
  const numberField = (labelHidden: boolean) => (
    <div id={number.id} className={labelHidden ? "flex flex-col gap-3 max-w-md" : "flex flex-col gap-3"} {...(labelHidden ? {} : { "data-q-field": "" })}>
      <TextField
        label={labelHidden ? w.number : asked(w.number, c.numberWhere, ["ETF-133", "ETF-134"])}
        labelHidden={labelHidden}
        value={boxText(draft.number, prefix)}
        onChange={(v) => setMany(draftWithNumber(draft, numberFromBox(v, prefix), !onlyIsrael))}
        maxLength={20}
        dir="ltr"
        prefix={prefix}
        autoFocus={!paste.first}
        error={errors.includes("number-none") && !numberDone ? c.errors["number-none"] : null}
        hint={<NumberLines draft={draft} asksCountry={!onlyIsrael} onSwitch={chooseCountry} site={site} />}
      />
      {/* an Israeli ISIN holds the fund's Tel Aviv number (`taseNumberOf`), and justETF lists no Israeli fund: it opens the Tel Aviv page */}
      {read.kind === "isin" && taseNumber === null && <OutLinkButton href={justEtfUrl(read.isin)}>{c.openJustEtf}</OutLinkButton>}
      {taseNumber !== null && <OutLinkButton href={taseUrl(taseNumber, draft)}>{c.openTase}</OutLinkButton>}
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      {paste.first ? (
        paste.step
      ) : (
        <>
          <Step n={1} done={numberDone} title={asked(c.steps.number, c.numberWhere, ["ETF-133", "ETF-134"])}>
            {numberField(true)}
          </Step>
          {paste.step}
        </>
      )}
      <Step n={paste.step === null ? 2 : paste.first ? 2 : 3} done={fundDone} title={c.steps.fund}>
        {/* the questions in three cards: what the fund is and costs, what kind of fund it is and where it is bought, and how it is measured;
            in each, the questions further apart than a question's words and its answers */}
        <div className="flex flex-col gap-4">
          <Card pad="snug" className="@container/fundq flex flex-col gap-6">
            {paste.first && number.shown && numberField(false)}
            <div data-q-field>
              <TextField label={w.fundName} value={draft.name} onChange={(v) => set("name", v)} maxLength={NAME_MAX} dir="auto" error={errors.includes("name-empty") ? c.errors["name-empty"] : errors.includes("name-taken") ? c.errors["name-taken"] : null} />
            </div>
            <div id={`${ids}-fee`} className="flex flex-col gap-6">
              {registered === "abroad" ? (
                percent("fixed", w.yearly, markAt(fee.where, at, fee.rules))
              ) : registered === "not-known" ? (
                percent("fixed", w.fee, markAt(fee.where, at, fee.rules))
              ) : (
                <>
                  {percent("fixed", w.fixed, markAt(c.where.israeliFees, at, ["ETF-14"]))}
                  {percent("variable", w.variable)}
                  {percent("trustee", w.trustee)}
                </>
              )}
            </div>
          </Card>
          <Card pad="snug" className="@container/fundq flex flex-col gap-6">
            {asksHedge(index) && (
              <Question id={`${ids}-hedge`} text={askedAt(c.ask.hedged, c.where.hedged, at, ["ETF-10", "ETF-12", "ETF-109"])} after={<>{held("hedged-none", `${ids}-hedge`)}<BlockLine block={block} kind="hedged" pasted={false} /></>}>
                <ChoiceChips quiet ids={HEDGE} labels={c.hedgedNames} value={draft.hedged === null ? null : draft.hedged ? "yes" : "no"} onChange={(v) => set("hedged", v === "yes")} ariaLabel={c.ask.hedged} wrap />
              </Question>
            )}
            <Question
              id={`${ids}-payout`}
              text={askedAt(c.ask.payout, c.where.payout, at, ["TXS-10", "TXF-10"])}
              after={
                <>
                  {held("payout-none", `${ids}-payout`)}
                  {draft.payout === "distributing" && (
                    // what a distributing fund asks, set in under its answer
                    <div id={`${ids}-yield`} className="mt-2 flex flex-col gap-4 border-s-2 border-border ps-4">
                      <div className="max-w-xs">
                        <NumberField label={w.yield} mark={whereMark(c.where.yield)} unit="pct_per_year" value={draft.yield} isEntered={draft.yield !== null} validate={pctCheck} onCommit={(n) => set("yield", n)} onReset={() => set("yield", null)} externalError={draft.yield === null && errors.includes("yield-none") ? c.errors["yield-none"] : null} optional />
                      </div>
                      <div id={`${ids}-per-year`} className="flex flex-col gap-2">
                        <span className="text-sm font-medium">{asked(w.perYear, c.where.perYear)}</span>
                        <ChoiceChips quiet ids={PER_YEAR_IDS} labels={c.perYearNames} value={draft.perYear === null ? null : String(draft.perYear)} onChange={(v) => set("perYear", PER_YEAR.find((n) => String(n) === v) ?? null)} ariaLabel={w.perYear} wrap />
                        {draft.perYear === null && held("per-year-none", `${ids}-per-year`)}
                      </div>
                    </div>
                  )}
                </>
              }
            >
              <ChoiceChips quiet ids={PAYOUTS} labels={c.payoutNames} value={draft.payout} onChange={(v: FundPayout) => set("payout", v)} ariaLabel={c.ask.payout} wrap />
            </Question>
            {onlyIsrael ? (
              <Question id={`${ids}-country`} text={c.ask.country}>
                <p className="text-xs text-muted-foreground">{index.israeli ? c.countryWhy.israeliIndex : c.countryWhy.manager}</p>
              </Question>
            ) : (
              <Question
                id={`${ids}-country`}
                text={askedAt(c.ask.country, c.where.country, at, ["TXF-53", "TXF-54", "ETF-133"])}
                after={
                  <>
                    {filled(draft.fromNumber.country, c.numberFilled.country)}
                    {held("country-none", `${ids}-country`)}
                    <BlockLine block={block} kind="other-payout" pasted={false} />
                  </>
                }
              >
                <ChoiceChips quiet ids={countryIds} labels={c.countryNames} value={draft.country} onChange={chooseCountry} ariaLabel={c.ask.country} wrap />
              </Question>
            )}
            <Question id={`${ids}-buy`} text={askedAt(c.ask.buyAt, c.where.buyAt, at, ["MF-11", "ETF-130"])} after={held("place-none", `${ids}-buy`)}>
              <div className="@container">
                <div className="grid gap-x-4 gap-y-2 @xl:grid-cols-[auto_minmax(0,1fr)] @xl:items-center">
                  {israelBuy.length > 0 && (
                    <>
                      <span className="text-sm text-muted-foreground">{c.buyGroups.israel}</span>
                      <ChoiceChips quiet ids={israelBuy} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => choosePlace(at, draft.country, "buyAt")} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.israel}`} wrap />
                    </>
                  )}
                  {abroadBuy.length > 0 && (
                    <>
                      <span className="text-sm text-muted-foreground">{c.buyGroups.abroad}</span>
                      <ChoiceChips quiet ids={abroadBuy} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => choosePlace(at, draft.country, "buyAt")} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.abroad}`} wrap />
                    </>
                  )}
                </div>
              </div>
            </Question>
            {priceUnit && (
              <div id={`${ids}-unit-price`} data-q-field="rate">
                <NumberField label={priceUnit === "agorot" ? w.unitPriceAgorot : w.unitPrice} unit={priceUnit} value={draft.unitPrice?.value ?? null} isEntered={draft.unitPrice !== null} validate={aboveZeroCheck} onCommit={(n) => set("unitPrice", { value: n, unit: priceUnit })} onReset={() => set("unitPrice", null)} mark={markAt(unitPriceWhere(priceUnit), at, ["ETF-92"])} hint={priceOn !== null && priceOn !== "" ? <When iso={priceOn} lead={w.unitPriceOn} /> : undefined} optional agorot />
              </div>
            )}
          </Card>
          <Card pad="snug" className="@container/fundq flex flex-col gap-6">
            {on.kind === "answers" ? (
              <>
                <Question id={`${ids}-tracking`} text={askedAt(c.ask.tracking, c.where.tracking, at, ["ETF-11", "ETF-53", "TXF-53"])} after={held("tracking-none", `${ids}-tracking`)}>
                  <ChoiceChips quiet ids={TRACKINGS} labels={c.trackingNames} value={draft.tracking} onChange={(v: FundTracking) => set("tracking", v)} ariaLabel={c.ask.tracking} wrap />
                </Question>
                <IndexVersionQuestion id={`${ids}-index-version`} draft={draft} set={set} />
                <GapQuestion id={`${ids}-gap`} draft={draft} set={set} today={today} held={errors.includes("gap")} />
              </>
            ) : (
              <YearsQuestion id={`${ids}-years`} draft={draft} set={set} at={at} index={on.index} block={block} errors={errors} pasted={paste.yearsFromPage} />
            )}
          </Card>
        </div>
      </Step>
    </div>
  );
}

/** The payments a year, as the chips' ids. */
const PER_YEAR_IDS = PER_YEAR.map(String);

/**
 * F-92 (a), F-133 (c): the fund's return in each of its index's years, a fixed row a year, the latest first, as justETF's "Returns" table
 * prints them; a return may be below zero. Under them, where the years work out to no gap (`years-beyond`), and, once a save was held for
 * them, that each is needed. One-off: only this question types a fund's years against an index's, in kit number fields.
 */
function YearsQuestion({ id, draft, set, at, index, block, errors, pasted }: { readonly id: string; readonly draft: FundDraft; readonly set: SetDraft; /** The fund, which opens its page under the question. */ readonly at: WhereAt; readonly index: IndexYears | null; readonly block: FundBlock | null; readonly errors: readonly EntryError[]; /** A justETF page filled the form. */ readonly pasted: boolean }): ReactElement {
  const w = c.fields;
  const valueIn = (year: number): number | null => draft.years.find((y) => y.year === year)?.fund ?? null;
  const setYear = (row: { readonly year: FundDraft["years"][number]["year"] }, fund: number | null): void => set("years", draft.years.some((y) => y.year === row.year) ? draft.years.map((y) => (y.year === row.year ? { ...y, fund } : y)) : [...draft.years, { year: row.year, fund }]);
  return (
    <Question id={id} text={askedAt(c.ask.years, c.where.years, at, ["ETF-08"])} after={<>{errors.includes("years-none") && <MissingLine text={c.errors["years-none"]} question={`${id}-grid`} />}<BlockLine block={block} kind="currency-differs" pasted={pasted} /><BlockLine block={block} kind="years-beyond" pasted={false} /></>}>
      {/* the question's three parts, further apart than each part's words and its box */}
      <div className="flex flex-col gap-5">
        {index && (
          <div className="flex flex-col gap-1.5">
            <TextField className="max-w-56" label={<HeldMark words={c.launched} mark={whereMark(c.launchedWhere)} />} value={draft.launched} onChange={(v) => set("launched", v)} maxLength={4} error={errors.includes("launched-none") ? c.errors["launched-none"] : null} />
            <BlockLine block={block} kind="young" pasted={false} />
          </div>
        )}
        {index && (
          <div id={`${id}-currency`} className="flex flex-col gap-2">
            <span className="text-sm font-medium">{c.yearsCurrencyAsk}</span>
            <ChoiceChips quiet ids={FUND_YEARS_CURRENCIES} labels={c.yearsCurrency} value={draft.yearsCurrency} onChange={(v: FundYearsCurrency) => set("yearsCurrency", v)} ariaLabel={c.yearsCurrencyAsk} wrap />
            {errors.includes("years-currency-none") && <MissingLine text={c.errors["years-currency-none"]} question={`${id}-currency`} />}
          </div>
        )}
        {index ? (
          <div id={`${id}-grid`} className="grid grid-cols-[auto_auto] items-center justify-start gap-x-6 gap-y-2">
            <span className="text-xs text-muted-foreground">{w.yearsYear}</span>
            <span className="text-xs text-muted-foreground">{w.yearsFund}</span>
            {index.rows.map((r) => (
              <div key={r.year} className="contents">
                <span className="text-sm tabular-nums">{r.year}</span>
                <NumberField label={w.yearFund(r.year)} compact unit="pct" value={valueIn(r.year)} isEntered={valueIn(r.year) !== null} validate={periodReturnCheck} onCommit={(n) => setYear(r, n)} onReset={() => setYear(r, null)} signed optional />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-caution-foreground">{c.needs.yearsNeedIndex}</p>
        )}
      </div>
    </Question>
  );
}

/**
 * F-133 (a), F-92 (d): how the index the fund measures itself against counts dividends, asked on its own, since a swap fund's deduction
 * reads it with no gap typed; not answered and "not sure" are one answer, which the record holds as unstated, and a gap against it runs at
 * the net reading. Its words name no index provider, so they open only general rules (D30): what the fund tracks is set by its policy
 * (ETF-10), and a net version deducts at a rate its provider sets (ETF-53). One-off: a question only a typed fund asks, a kit
 * `ChoiceChips` with its own answers.
 */
function IndexVersionQuestion({ id, draft, set }: { readonly id: string; readonly draft: FundDraft; readonly set: SetDraft }): ReactElement {
  return (
    <Question id={id} text={asked(c.ask.indexVersion, c.where.indexVersion, ["ETF-10", "ETF-53"])}>
      <ChoiceChips quiet ids={INDEX_VERSIONS} labels={c.indexVersionNames} value={draft.indexVersion ?? UNSURE} onChange={(v) => set("indexVersion", v as IndexVersion)} ariaLabel={c.ask.indexVersion} look={{ [UNSURE]: "unsure" }} wrap />
    </Question>
  );
}

/**
 * F-92 (a): the fund's gap to its index, as its own document prints it: the tracking difference itself, the fund's and its index's returns
 * over one period, or the two returns year by year; a hedged fund's from its returns against the plain index only (`gapFormsFor`). Asked on
 * a collected index; a fund on an index the person added gives its years instead (`YearsQuestion`). What holds a save shows under it
 * (`gapProblemOf`): returns beyond the site's bound and a year named twice as they are typed, and returns typed in part once a save was held
 * for them (`held`), since a row is typed one box at a time. One-off: the gap's three forms are this question's own, each built from kit
 * fields.
 */
function GapQuestion({ id, draft, set, today, held }: { readonly id: string; readonly draft: FundDraft; readonly set: SetDraft; readonly today: string; readonly held: boolean }): ReactElement {
  const w = c.fields;
  const r = draft.gapReturns;
  const setReturn = (k: keyof FundDraft["gapReturns"], v: number | null): void => set("gapReturns", { ...r, [k]: v });
  const form = gapFormOf(draft);
  const problem = gapProblemOf(draft, today);
  return (
    <Question id={id} text={draft.hedged === true ? asked(c.gapFormAsk, c.gapWhereHedged, ["ETF-75"]) : asked(c.gapFormAsk, c.gapWhere, ["ETF-08", "ETF-09"])}>
      <div className="flex flex-col gap-3">
        <ChoiceChips quiet ids={gapFormsFor(draft.hedged)} labels={c.gapFormNames} value={form} onChange={(v) => set("gapForm", v as GapForm)} ariaLabel={c.gapFormAsk} wrap />
        {form === "difference" && (
          <div className="max-w-sm">
            <NumberField label={w.gap} unit="pct_per_year" value={draft.gap} isEntered={draft.gap !== null} validate={gapCheck} onCommit={(n) => set("gap", n)} onReset={() => set("gap", null)} hint={c.gapHint} signed optional />
          </div>
        )}
        {form === "returns" && (
          <div className="@container">
            <div className="grid gap-4 @xl:grid-cols-3">
              <NumberField label={w.gapFund} unit="pct" value={r.fund} isEntered={r.fund !== null} validate={periodReturnCheck} onCommit={(n) => setReturn("fund", n)} onReset={() => setReturn("fund", null)} signed optional />
              <NumberField label={w.gapIndex} unit="pct" value={r.index} isEntered={r.index !== null} validate={periodReturnCheck} onCommit={(n) => setReturn("index", n)} onReset={() => setReturn("index", null)} signed optional />
              <NumberField label={w.gapYears} unit="years" value={r.years} isEntered={r.years !== null} validate={periodYearsCheck} onCommit={(n) => setReturn("years", n)} onReset={() => setReturn("years", null)} inputMode="decimal" optional />
            </div>
          </div>
        )}
        {form === "years" && <GapRows rows={draft.gapRows} onChange={(rows) => set("gapRows", rows)} today={today} />}
        {problem === "beyond" && <MissingLine text={c.gapBeyond} question={id} />}
        {problem === "partial" && held && form !== "difference" && <MissingLine text={c.gapPartial[form]} question={id} />}
      </div>
    </Question>
  );
}

/** `keys` with new keys after it, none taken, up to `count`. */
function withKeys(keys: readonly number[], count: number): readonly number[] {
  const out = [...keys];
  while (out.length < count) out.push(Math.max(-1, ...out) + 1);
  return out;
}

/**
 * F-92 (a)'s years as the fund's own table prints them: a row each, the year and the fund's and its index's return that year. One-off:
 * only this question types a table of years, in kit number fields with the kit's `AddLine`.
 */
function GapRows({ rows, onChange, today }: { readonly rows: readonly DraftGapRow[]; readonly onChange: (rows: readonly DraftGapRow[]) => void; readonly today: string }): ReactElement {
  const w = c.fields;
  // the calendar years a fund's table can print, the latest first: from `GAP_ROW_FIRST_YEAR` to the one before this one
  const last = lastGapYear(today);
  const years = Array.from({ length: last - GAP_ROW_FIRST_YEAR + 1 }, (_, i) => String(last - i)).map((y) => ({ id: y, name: y }));
  const setRow = (k: number, row: DraftGapRow): void => onChange(rows.map((x, i) => (i === k ? row : x)));
  // each row's own key, kept while rows above it are removed, so a row's fields keep what is typed in them; rows read in from outside
  // with another count take keys again, while rendering (React's way to adjust state to new props)
  const [keys, setKeys] = useState<readonly number[]>(() => rows.map((_, i) => i));
  if (keys.length !== rows.length) setKeys(withKeys(keys.slice(0, rows.length), rows.length));
  const add = (): void => {
    setKeys(withKeys(keys, rows.length + 1));
    onChange([...rows, EMPTY_GAP_ROW]);
  };
  const remove = (k: number): void => {
    setKeys(keys.filter((_, i) => i !== k));
    onChange(rows.filter((_, i) => i !== k));
  };
  const twice = !gapRowsDistinct(rows);
  return (
    <div className="@container flex flex-col gap-2">
      {rows.map((row, k) => (
        <div key={keys[k] ?? `new-${k}`} className="grid items-end gap-x-3 gap-y-2 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <SelectField label={w.gapRowYear} options={years} value={row.year === null ? null : String(row.year)} onChange={(y) => setRow(k, { ...row, year: y === null ? null : Number(y) })} none={c.gapRowYearNone} wide />
          <NumberField label={w.gapRowFundShort} unit="pct" value={row.fund} isEntered={row.fund !== null} validate={periodReturnCheck} onCommit={(n) => setRow(k, { ...row, fund: n })} onReset={() => setRow(k, { ...row, fund: null })} signed optional />
          <NumberField label={w.gapRowIndexShort} unit="pct" value={row.index} isEntered={row.index !== null} validate={periodReturnCheck} onCommit={(n) => setRow(k, { ...row, index: n })} onReset={() => setRow(k, { ...row, index: null })} signed optional />
          {rows.length > 1 ? <RemoveButton label={c.gapRowRemove} tabIndex={0} onRemove={() => remove(k)} /> : <span />}
        </div>
      ))}
      {twice && <p className="text-xs text-destructive">{c.gapRowsTwice}</p>}
      {rows.length < GAP_ROWS_MAX && <AddLine lead={c.gapRowsLead} items={[{ id: "row", label: c.gapRowAdd, usual: true }]} onAdd={add} />}
    </div>
  );
}

const HEDGE = ["no", "yes"] as const;
