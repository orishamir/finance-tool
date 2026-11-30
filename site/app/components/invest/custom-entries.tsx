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
import { addedIndexCurrency, asksCountry, boughtInAt, boughtInSaid, BUY_ABROAD, BUY_IN_ISRAEL, countryChoicesAt, COUNTRIES, customFundGaps, draftKind, draftPriceUnit, draftWithPlace, fundDraftOf, fundErrors, fundFromDraft, NAME_MAX, registeredOf, taxesInFeeAt, tradedOnExchange, newFundId, PAYOUTS, PER_YEAR, recordOfFund, TRACKINGS, withCustomEntries, type BuyAt, type CustomFund, type EntryError, type CountryAnswer, type FundDraft, type FundPayout, type FundTracking, type PerYear } from "../../lib/custom-entries";
import { DIVIDEND_TAX_COUNTS, dividendTaxChip, dividendTaxLabel, fundLabels, type DividendTaxLabelId, type Label, type RuleLabelId } from "../../lib/labels";
import type { RateOf } from "@finance-tool/engine";
import { indexLacks, type IndexLacks } from "../../lib/index-region";
import { addedIndexAs, bearsNothingIn, optionOfFund, optionsOf, rulesRate, typedGapList, viewWithFund, type CustomIndex, type FundWay, type IndexRef, type InvestView, allFunds } from "../../lib/invest";
import { isoToday } from "../../lib/state";
import { priced } from "../../lib/stretch";
import { useFundWayRun, type Asked } from "../../lib/invest-run";
import { Ruled } from "../provenance";
import { Sheet } from "../Sheet";
import { Actions, useDraft, isInvalid, EditorsContext, useEditors, type Editing, type Editors, type PagePair, type PanelWorld } from "./editors";
import { IndexPanel, indexPlace, type IndexFormData } from "./index-form";
import { chosenWord, crossCell, fundSubOf, FundRowName, FundWhyWord, gapCell, gapToPick, listName, noPriceCell, NoPriceWord } from "./fund-row";
import { crossesWith, crossOf, kindsShown, pickKeyOf, pickOfHeadline, pricedOrderAt, type Pick } from "../../lib/pair-pick";
import { providerName } from "./sections";
import { aboveZeroCheck, Button, ChoiceChips, LabelRow, MixedName, NeedBar, NeedList, NumberField, percentCheck, PickList, Step, TextField, type ChipLook, type NeedItem, type NeedState } from "../kit";

const c = root.customEntries;

/** Holds what is being edited and the one panel; the rows and buttons below it reach it through the context. */
export function CustomEntriesHost({ index, funds, customs, data, writable, onSaveFund, onSaveIndex, onRemoveFund, world, children }: {
  /** What a fund's preview prices on; null while the page has no comparison. */
  world: PanelWorld | null;
  index: IndexRef | null;
  funds: readonly CustomFund[];
  /** The indices the person added, for the index form's check that a name is not taken. */
  customs: readonly CustomIndex[];
  /** What the index form reads: the known indices a name may be, and the rules its preview reads the tax rates from; null before the data arrives. */
  data: IndexFormData | null;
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
  const api = useMemo<Editors>(() => ({ addFund: () => setEditing({ kind: "fund", id: null }), addFundOn: (on: string) => setEditing({ kind: "fund", id: null, on }), edit: setEditing, editIndex: () => setIndexOpen(true), funds, world }), [funds, world]);
  // a fund to be added on an index just saved opens once the page stands on that index
  const fundOpen = !!editing && !!index && !!data && (editing.on === undefined || editing.on === index.id);
  const custom = index?.custom ?? null;
  return (
    <EditorsContext.Provider value={api}>
      {children}
      <Sheet open={fundOpen} onClose={close} pc="center" height={100} labelledBy={headId} className={fundOpen ? "sheet-fund" : undefined}>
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
      <Sheet open={indexOpen && !!custom} onClose={() => setIndexOpen(false)} pc="center" height={100} labelledBy={indexHead} focusAfter={() => document.getElementById(indexEdit)} className={indexOpen && custom ? "sheet-fund" : undefined}>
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
    <Button variant="add" onClick={e.addFund}>
      {word}
    </Button>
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

/** The fund a draft would save, with a stand-in name until one is typed. None before the first question is answered. */
function draftFund(d: FundDraft, index: IndexRef, today: string): CustomFund | null {
  if (!d.buyAt) return null;
  return fundFromDraft({ ...d, buyAt: d.buyAt, name: d.name.trim() || c.fields.fundName, hedged: d.hedged ?? false }, PREVIEW_ID, index.id, today, index.exposure?.currency ?? null);
}

/** The record a draft would save, as the page would read it: the labels and the checklist come from it, never from words of their own. None before the first question is answered. */
function draftRecord(d: FundDraft, index: IndexRef, today: string): FundRecord | null {
  const f = draftFund(d, index, today);
  return f ? recordOfFund(f, index.exposure?.currency ?? null) : null;
}

/**
 * What the site reads of the fund that the panel doesn't already say, as labels under the checklist: the currency it moves with, the tax on
 * that currency's move and on what it pays out, its tax statement or ruling, and what to ask about the US estate tax and the W-8 form. Left
 * out are the labels that restate an answer the chips beside them show (`ANSWERED`: where it is held and traded, how it follows its index,
 * what it does with dividends, its hedge) and the tax inside the fund, which its checklist item says (`needsOf`); a hedge not chosen yet
 * says nothing of the currency.
 */
function readLabels(d: FundDraft, rec: FundRecord | null, seen: IndexRef, rate: RateOf): Label[] {
  if (!rec) return [];
  const read = fundLabels(rec, seen, optionOfFund(rec, seen.exposure ?? undefined), typedGapList(rec, seen), rate).filter((l) => !ANSWERED.has(l.id) && !Object.hasOwn(DIVIDEND_TAX_COUNTS, l.id));
  return d.hedged === null ? read.filter((l) => !HEDGE_LABELS.has(l.id)) : read;
}
/** The fund's labels that say an answer of the panel's again: how it follows its index, what it does with dividends, its hedge. */
const ANSWERED: ReadonlySet<Label["id"]> = new Set<RuleLabelId>(["follow-physical", "follow-swap", "follow-futures", "follow-mixed", "pays-accumulating", "pays-distributing", "hedged", "hedged-many"]);
const HEDGE_LABELS: ReadonlySet<Label["id"]> = new Set<RuleLabelId>(["currency", "currency-many", "currency-foreign", "currency-bought", "tax-currency"]);

/** Whether the panel asks what the fund does with the currency: on any index but an Israeli one, as the page reads it. */
const asksHedge = (index: IndexRef) => !index.israeli;

/**
 * What the calculation needs, each item with its state, from the record the draft saves (`customFundGaps`, the reasons the page gives a
 * fund no price) and from the label of the tax inside the fund (`dividendTaxLabel`): what that label says is not counted, the checklist
 * says too, and what an added index lacks is to fill, in its form. A question answered "not sure" is never done: where the fund is still
 * priced it says what stands in, and where the answer changes nothing the item is left out.
 */
function needsOf(d: FundDraft, rec: FundRecord | null, index: IndexRef, seen: IndexRef, rate: RateOf): Need[] {
  const w = c.needs;
  const gaps = rec ? customFundGaps(rec) : [];
  const item = (id: keyof typeof w.items, state: NeedState, note?: string, without?: string): Need => ({ id, text: w.items[id], state, ...(note ? { note } : {}), ...(without ? { without } : {}) });
  const tax = rec ? dividendTaxLabel(rec, seen, typedGapList(rec, seen), rate) : null;
  // the rules its label rests on, which its note opens (`withRuledNotes`)
  const taxRules = rec ? dividendTaxChip(rec, seen, typedGapList(rec, seen), rate)?.rests.rules : undefined;
  // no exchange named: the fund is priced on the exchange that leaves the least (F-65)
  const anyExchange = rec?.exchange === "unknown";
  const out: Need[] = [!d.buyAt ? item("place", "missing") : boughtInSaid(d.buyAt) ? item("place", "done") : item("place", "stand-in", w.standIn.place(anyExchange))];
  out.push(item("fee", (rec ? gaps.includes("fee-unknown") : d.fixed === null) ? "missing" : "done"));
  out.push(item("payout", d.payout ? "done" : "missing"));
  if (d.payout === "distributing") out.push(item("yield", gaps.includes("need-yield") ? "missing" : "done"));
  if (!index.israeli && asksCountry(d.buyAt)) {
    const country = countryNeed(d, gaps, tax, anyExchange);
    if (country) out.push(item("country", country.state, country.note));
  }
  if (asksHedge(index)) out.push(item("hedge", d.hedged === null ? "missing" : "done"));
  // the gap to the index (A-07) and the spread on each trade (A-08) are not asked: zero in the run, so not counted, never done (D56); a
  // hedged fund's cost is mostly its gap, so without one it has no price (F-92 (c))
  out.push(d.hedged === true ? item("gap", "missing", w.gap) : item("gap", "left-out", w.notEntered, w.without.gap));
  if (d.buyAt && tradedOnExchange(d.buyAt)) out.push(item("spread", "left-out", w.notEntered, w.without.spread));
  // counted is done; counted on the site's reading stands in, the reading said under it; counted at two ends is a range, the cautious
  // end said under it; part or none is left out
  if (tax) out.push({ ...item("dividendTax", DIVIDEND_TAX_STATE[DIVIDEND_TAX_COUNTS[tax]], w.dividendTax[tax], DIVIDEND_TAX_COUNTS[tax] === "part" ? w.without.dividendTaxPart : w.without.dividendTax), ...(DIVIDEND_TAX_COUNTS[tax] === "fill" ? { short: c.statusShort.fill[tax] } : {}), ...(taxRules ? { rules: taxRules } : {}) });
  return out;
}

/**
 * Under a foreign fund's yearly fee: where its figure is printed, then, for a country that charges the fund itself a tax that figure already
 * holds, a sentence saying so, opening the tax's rule (F-20, `taxesInFeeAt`).
 */
function FeeHint({ country }: { country: CountryAnswer }) {
  return (
    <>
      {c.feeHint}
      {taxesInFeeAt(country).map((t) => {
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

/** The checklist with the way to the index's form on each item to fill, which is filled there. */
export function withIndexWay(needs: readonly Need[], onEditIndex: () => void): Need[] {
  return needs.map((x) => (x.state === "fill" ? { ...x, action: <Button variant="quiet" size="sm" onClick={onEditIndex}>{c.needs.fillIndex}</Button> } : x));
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

/** The country item: missing where the fund has no price without it; "not sure" with what stands in, or none where it changes nothing. */
function countryNeed(d: FundDraft, gaps: readonly string[], tax: DividendTaxLabelId | null, anyExchange: boolean): { state: NeedState; note?: string } | null {
  const w = c.needs;
  if (gaps.includes("tase-country-unknown")) return { state: "missing", note: w.taseCountry };
  if (gaps.includes("domicile-unknown")) return { state: "missing" };
  if (d.country !== "unsure") return { state: "done" };
  if (tax === "tax-fund-dividend-domicile") return { state: "stand-in", note: w.standIn.countryTax };
  return anyExchange ? { state: "stand-in", note: w.standIn.countryExchange } : null;
}

/**
 * What the panel shows beside the questions, from the draft as it stands, read off the index as the fund would see it and the record it
 * would save: the checklist, the labels under it and where the calculation stands; `rate` reads the rule files' rates the tax inside the
 * fund rests on (F-107).
 */
export function panelStateOf(draft: FundDraft, index: IndexRef, today: string, rate: RateOf): { labels: Label[]; needs: Need[]; status: PanelStatus; without: string[] } {
  const seen = seenBy(draft, index);
  const rec = draftRecord(draft, index, today);
  const needs = needsOf(draft, rec, index, seen, rate);
  const without = withoutOf(needs);
  return { labels: readLabels(draft, rec, seen, rate), needs, status: statusOf(needs), without };
}

/**
 * Where the calculation stands: a missing item leaves the fund with no price; else its price leaves out what is not counted, which is never
 * nothing, since the gap to the index is not asked (`needsOf`).
 */
type PanelStatus = "left-out" | "missing";
const statusOf = (needs: readonly NeedItem[]): PanelStatus => (needs.some((x) => x.state === "missing") ? "missing" : "left-out");

/** The status in words, in full beside the checklist and short in a phone's bar: what a price leaves out, by name. */
export function statusWords(status: PanelStatus, without: readonly string[], needs: readonly Need[]): { full: string; short: string } {
  switch (status) {
    case "missing":
      return { full: c.status.missing, short: c.statusShort.missing };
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
 * The preview row as the fund list will draw the fund once it is saved (lists.tsx, no-fund.tsx). `priced`: its figure against the pair in
 * the receipt, one amount, or for a fund of the other kind a difference over the dollar's range; `chosen`: the fund is that pair, its word in
 * its figure's place; `no-price`: why the account gives it none; `none`: the page will draw no row for it, with the page's words for why
 * where it says them. `sub`: the words beside its name (`fundSubOf`).
 */
type PreviewRow =
  | { kind: "priced"; name: string; sub: string; figure: ReactNode }
  | { kind: "chosen"; name: string; sub: string; chosen: boolean }
  | { kind: "no-price"; name: string; sub: string; why: ReactNode }
  | { kind: "none"; name: string; why: string | null };

/**
 * The pair the page will set in the receipt once the fund is saved (invest.tsx): the one the person picked, the fund edited standing in for
 * itself, unless that fund no longer has a price at the pick's account; else the headline of the view with the fund in it; null where no
 * fund has a price, which leaves the list of an index with no fund.
 */
function pairAfter(pair: Exclude<PagePair, { kind: "nothing" }>, view: InvestView, way: FundWay, editing: string | null): { pick: Pick; chosen: boolean } | null {
  if (pair.kind === "chosen") {
    const pick = pair.pick.fund === editing ? { house: pair.pick.house, fund: way.rec.id } : pair.pick;
    if (pick.fund !== way.rec.id || priced(way.byHouse[pick.house])) return { pick, chosen: true };
  }
  const head = pickOfHeadline(view);
  return head && { pick: head, chosen: false };
}

/** Whether the fund's place and hedge, which a save needs (`fundErrors`), are answered: where it is bought, and on any index but an Israeli one its hedge. */
const placed = (d: FundDraft, index: IndexRef): boolean => !!d.buyAt && !(asksHedge(index) && d.hedged === null);

/** The fund the draft would save priced at every account, as the page's worker answered it, with what it was asked on (`useFundWayRun`). */
type PricedDraft = { way: FundWay | null; asked: Asked<"way"> };

/**
 * The row the fund list will draw for the fund the draft would save. The fund, priced at every account as the page prices it (`pricedDraft`, from
 * the worker), is put in the page's view (`viewWithFund`) in place of the fund edited, so the pair after saving (`pairAfter`), the words
 * beside its name and its figure are read from that view as the list reads them, against what the receipt will show then, on the list's day.
 * An answer worked out on other data or another plan than the page's waits for the next.
 */
function previewOf(d: FundDraft, index: IndexRef, world: PanelWorld | null, editing: string | null, pricedDraft: PricedDraft | null): PreviewRow {
  const typed = d.name.trim();
  const none = (why: string | null): PreviewRow => ({ kind: "none", name: typed || c.fields.fundName, why });
  // the page shows no view yet, or still another index's: the row waits for it
  if (!world || world.index.id !== index.id) return none(null);
  // a plan that puts in nothing has no lists: the page's words for it
  if (world.pair.kind === "nothing") return none(root.empty.title);
  if (!placed(d, index)) return none(null);
  const on = pricedDraft?.asked;
  const way = on && on.bundle === world.bundle && on.ask.plan === world.plan && on.ask.index.id === world.index.id ? pricedDraft.way : null;
  if (!on || !way) return none(null);
  const bundle = withCustomEntries(world.bundle, [on.ask.fund], world.customs);
  const view = viewWithFund({ bundle, index: world.index, plan: world.plan }, world.view, way, editing);
  // an option the page can't run (no rate to run it on) takes no fund: the list will draw no row for it
  const funds = allFunds(view);
  if (!funds.includes(way)) return none(null);
  const name = typed ? listName(view, typed) : c.fields.fundName;
  const pair = pairAfter(world.pair, view, way, editing);
  // no fund has a price: the list of an index with no fund, where it says why (no-fund.tsx)
  if (!pair) return { kind: "no-price", name, sub: "", why: <FundWhyWord f={way} /> };
  const { pick, chosen } = pair;
  const sub = fundSubOf(view, bundle, funds, pick, chosen)(way);
  if (pick.fund === way.rec.id) return { kind: "chosen", name, sub, chosen };
  const at = way.byHouse[pick.house];
  if (!priced(at)) return { kind: "no-price", name, sub, why: <NoPriceWord f={way} bundle={bundle} house={pick.house} short={providerName(view, pick.house)?.short ?? pick.house} /> };
  const pickFund = funds.find((x) => x.rec.id === pick.fund);
  const pickAt = pickFund?.byHouse[pick.house];
  if (!pickFund || !priced(pickAt)) throw new Error(`the pair ${pick.fund} at ${pick.house} has no price in the view it was read from`);
  const about = root.shownPair(chosen).diffAbout;
  const key = pickKeyOf(chosen, pickFund.name);
  // a fund of the other kind: its difference over the dollar's range (F-94), the range's "?" on the first such row only, as the list puts it
  const kinds = kindsShown(view, bundle);
  const crosses = crossesWith(kinds, pickFund, pick.house);
  const crossAt = crosses(way) ? crossOf({ bundle, index: view.index, plan: world.plan, pick, pickName: pickFund.name, pickKey: key, today: world.today, about }) : null;
  const x = crossAt?.({ id: way.rec.id, name: way.name });
  const range = bundle.dollarRange;
  if (crossAt && x && range) {
    const first = pricedOrderAt(funds, pick.house, kinds).find((g) => g.rec.id !== pick.fund && crosses(g) && (g === way || !!crossAt({ id: g.rec.id, name: g.name })));
    return { kind: "priced", name, sub, figure: crossCell(x, first === way ? { about, range } : null) };
  }
  return { kind: "priced", name, sub, figure: gapCell(gapToPick(way.name, at.value, { key, value: pickAt.value }, world.today, about)) };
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
 * none (`previewOf`). Drawn from the deferred draft, the fund priced in the page's worker, so a keystroke in the form never waits for it.
 */
export const FundPreview = memo(function FundPreview({ draft, index, world, editing, today }: { draft: FundDraft; index: IndexRef; world: PanelWorld | null; /** The saved fund the panel edits; null for a new one. */ editing: string | null; today: string }) {
  const fund = useMemo(() => (placed(draft, index) ? draftFund(draft, index, today) : null), [draft, index, today]);
  const asked = useMemo(() => (world && fund && world.index.id === index.id && world.pair.kind !== "nothing" ? { bundle: world.bundle, ask: { index: world.index, plan: world.plan, fund, customs: world.customs } } : null), [world, fund, index.id]);
  const row = previewOf(draft, index, world, editing, useFundWayRun(asked));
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
              <FundRowName name={row.name} sub={row.kind === "none" ? "" : row.sub} selected={row.kind === "chosen"} ink={draft.name.trim() ? { kind: "typed", mark: PREVIEW_PENCIL } : { kind: "unnamed", mark: PREVIEW_PENCIL }} />
              {previewFigure(row)}
            </>
          ),
        },
      ]}
    />
  );
});

function FundPanel({ headId, indexEditId, data, index, fund, start, others, writable, onSave, onCancel, onRemove, onEditIndex }: { headId: string; indexEditId: string; data: IndexFormData; index: IndexRef; fund: CustomFund | null; start: Editing["start"]; others: readonly CustomFund[]; writable: boolean; onSave: (f: CustomFund, again: { buyAt: BuyAt; country: CountryAnswer } | null) => void; onCancel: () => void; onRemove: (id: string) => void; onEditIndex: () => void }) {
  const [today] = useState(isoToday);
  const { draft, now, set, setMany } = useDraft<FundDraft>(() => fundDraftOf(fund, start ?? { buyAt: null, country: index.israeli ? "IL" : "unsure" }, index.israeli));
  const [errors, setErrors] = useState<EntryError[]>([]);
  const form = useRef<HTMLDivElement>(null);
  const currencyOfIndex = index.exposure?.currency ?? null;
  const world = useEditors()?.world ?? null;
  const previewDraft = useDeferredValue(draft);
  const state = panelStateOf(draft, index, today, rulesRate(data));
  const { labels, status, without } = state;
  const needs = withIndexWay(withRuledNotes(state.needs), onEditIndex);
  const words = statusWords(status, without, needs);
  const save = (again: boolean) => {
    const d = now.current;
    const e = fundErrors(d, others, fund?.id ?? null);
    setErrors(e);
    if (e.length > 0 || isInvalid(form.current) || !d.buyAt) return;
    const f = fundFromDraft({ ...d, buyAt: d.buyAt }, fund?.id ?? newFundId(), fund?.indexId ?? index.id, isoToday(), currencyOfIndex, fund);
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
        {labels.length > 0 && <LabelRow labels={labels} still />}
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
          <FundQuestions draft={draft} set={set} setMany={setMany} index={index} currencyOfIndex={currencyOfIndex} errors={errors} />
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

type SetDraft = <K extends keyof FundDraft>(k: K, v: FundDraft[K]) => void;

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

function FundQuestions({ draft, set, setMany, index, currencyOfIndex, errors }: { draft: FundDraft; set: SetDraft; setMany: (p: Partial<FundDraft>) => void; index: IndexRef; currencyOfIndex: string | null; errors: EntryError[] }) {
  const ids = useId();
  const w = c.fields;
  // an Israeli fund has its fixed and variable fees and the trustee's; a foreign one its one yearly charge, and one whose kind is not known
  // yet one fee, named as neither
  const registered = registeredOf(draftKind(draft));
  const yearly = registered !== "israel";
  const priceUnit = draftPriceUnit(draft, currencyOfIndex);
  const setPlace = (buyAt: BuyAt, country: CountryAnswer) => setMany(draftWithPlace(draft, { buyAt, country }, currencyOfIndex));
  // no "0" in an empty field: an empty fee is not known, not a fee of zero
  const percent = (k: "fixed" | "variable" | "trustee", label: string, hint?: ReactNode) => <NumberField label={label} unit="pct_per_year" value={draft[k]} isEntered={draft[k] !== null} validate={pctCheck} onCommit={(n) => set(k, n)} onReset={() => set(k, null)} hint={hint} optional />;
  const choices = countryChoicesAt(draft.buyAt);
  const onlyIsrael = index.israeli || !asksCountry(draft.buyAt);
  const countryIds = COUNTRIES.filter((x) => choices.open.includes(x) || choices.closed.includes(x));
  const countryLook: Partial<Record<string, ChipLook>> = { unsure: "unsure", ...Object.fromEntries(choices.closed.map((x) => [x, "closed" as const])) };
  const countryLabels = choices.unsureIsOther ? { ...c.countryNames, unsure: c.countryOtherOrUnsure } : c.countryNames;
  const step1 = !!draft.buyAt;
  const step2 = !!draft.name.trim() && (yearly ? draft.fixed !== null : draft.fixed !== null && draft.variable !== null && draft.trustee !== null);
  const step3 = draft.payout !== null && (!asksHedge(index) || draft.hedged !== null);
  return (
    <div className="flex flex-col gap-4">
      <Step n={1} done={step1} title={c.steps.place}>
        <Question id={`${ids}-buy`} text={c.ask.buyAt} after={errors.includes("place-none") && <p className="text-xs text-destructive">{c.errors["place-none"]}</p>}>
          <div className="@container">
            <div className="grid gap-x-4 gap-y-2 @xl:grid-cols-[auto_minmax(0,1fr)] @xl:items-center">
              <span className="text-sm text-muted-foreground">{c.buyGroups.israel}</span>
              <ChoiceChips ids={BUY_IN_ISRAEL} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => setPlace(at, draft.country)} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.israel}`} wrap />
              {optionsOf(index.israeli).includes("abroad") && (
                <>
                  <span className="text-sm text-muted-foreground">{c.buyGroups.abroad}</span>
                  <ChoiceChips ids={BUY_ABROAD} labels={c.buyAtNames} value={draft.buyAt} onChange={(at) => setPlace(at, draft.country)} ariaLabel={`${c.ask.buyAt} ${c.buyGroups.abroad}`} look={{ abroad: "unsure" }} wrap />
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
          <Question id={`${ids}-country`} text={c.ask.country} aside={c.ask.countryWhere} after={choices.closed.includes("IL") && <p className="text-xs text-muted-foreground">{c.countryWhy.abroad}</p>}>
            <ChoiceChips ids={countryIds} labels={countryLabels} value={draft.country} onChange={(v) => (draft.buyAt ? setPlace(draft.buyAt, v) : set("country", v))} ariaLabel={c.ask.country} look={countryLook} wrap />
          </Question>
        )}
      </Step>
      <Step n={2} done={step2} title={c.steps.fund}>
        <div className="@container">
          <div className="grid gap-4 @xl:grid-cols-2">
            <TextField label={w.fundName} value={draft.name} onChange={(v) => set("name", v)} maxLength={NAME_MAX} dir="auto" error={errors.includes("name-empty") ? c.errors["name-empty"] : errors.includes("name-taken") ? c.errors["name-taken"] : null} />
            <TextField label={w.number} value={draft.number} onChange={(v) => set("number", v)} maxLength={20} dir="ltr" />
            {registered === "abroad" ? (
              percent("fixed", w.yearly, <FeeHint country={draft.country} />)
            ) : registered === "not-known" ? (
              percent("fixed", w.fee)
            ) : (
              <>
                {percent("fixed", w.fixed)}
                {percent("variable", w.variable)}
                {percent("trustee", w.trustee)}
              </>
            )}
            {priceUnit && <NumberField label={priceUnit === "agorot" ? w.unitPriceAgorot : w.unitPrice} unit={priceUnit} value={draft.unitPrice?.value ?? null} isEntered={draft.unitPrice !== null} validate={aboveZeroCheck} onCommit={(n) => set("unitPrice", { value: n, unit: priceUnit })} onReset={() => set("unitPrice", null)} hint={c.unitPriceHint} agorot optional />}
          </div>
        </div>
      </Step>
      <Step n={3} done={step3} title={c.steps.traits} value={c.stepNotes.traits}>
        <Question
          id={`${ids}-payout`}
          text={c.ask.payout}
          after={
            draft.payout === "distributing" && (
              <div className="flex flex-col gap-3">
                <NumberField label={w.yield} unit="pct_per_year" value={draft.yield} isEntered={draft.yield !== null} validate={pctCheck} onCommit={(n) => set("yield", n)} onReset={() => set("yield", null)} optional />
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm">{w.perYear}</span>
                  <ChoiceChips ids={PER_YEAR.map(String)} labels={c.perYearNames} value={draft.perYear === null ? null : String(draft.perYear)} onChange={(v) => set("perYear", Number(v) as PerYear)} ariaLabel={w.perYear} wrap />
                </div>
              </div>
            )
          }
        >
          <ChoiceChips ids={[...PAYOUTS, UNSURE]} labels={{ ...c.payoutNames, [UNSURE]: c.unsure }} value={draft.payout ?? UNSURE} onChange={(v) => set("payout", v === UNSURE ? null : (v as FundPayout))} ariaLabel={c.ask.payout} look={{ [UNSURE]: "unsure" }} wrap />
        </Question>
        <Question id={`${ids}-tracking`} text={c.ask.tracking}>
          <ChoiceChips ids={[...TRACKINGS, UNSURE]} labels={{ ...c.trackingNames, [UNSURE]: c.unsure }} value={draft.tracking ?? UNSURE} onChange={(v) => set("tracking", v === UNSURE ? null : (v as FundTracking))} ariaLabel={c.ask.tracking} look={{ [UNSURE]: "unsure" }} wrap />
        </Question>
        {asksHedge(index) && (
          <Question id={`${ids}-hedge`} text={c.ask.hedged} after={errors.includes("hedged-none") && <p className="text-xs text-destructive">{c.errors["hedged-none"]}</p>}>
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

const HEDGE = ["no", "yes"] as const;
/** On an index the person added, a third answer: the index is in shekels, so the fund moves with no foreign currency. */
const HEDGE_ON_CUSTOM = ["no", "yes", "shekel"] as const;
