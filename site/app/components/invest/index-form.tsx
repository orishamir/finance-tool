// The form of an index the person adds or edits (D44, method F-107, F-133 (e)): its name, where its companies are (a region, one country
// whose rates the site has read, Israel, or another place), its dividend yield, as the index's factsheet gives it, and who publishes it. Beside them, what the tax inside
// a fund on it comes to by the fund's country, worked out as it is typed (`addedIndexReach`), and what the index leaves not counted. The same panel as a
// fund's: a dialog on a computer, a sheet on a phone, whose foot holds the save and opens that list.
import { useRef, useState } from "react";
import { assertNever, type ValueObject } from "@finance-tool/schema";
import { invest as root } from "../../copy";
import { placeCountries, type FundCountry } from "@finance-tool/engine";
import { asksYield, INDEX_REGIONS, indexLacks, ONE_COUNTRIES, PUBLISHER_ANSWERS, typedDividendTax, type BearsNothing, type IndexFacts, type IndexPlace, type IndexRegion, type OneCountry, type PublisherAnswer } from "../../lib/index-region";
import { indexReadsGross, NAME_MAX } from "../../lib/custom-entries";
import { addedIndexReach, bearsNothingIn, customIdOf, matchKnownIndex, type AddedReach, type CustomIndex } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { fmt } from "../../lib/format";
import { todayLocal } from "../../lib/today";
import { entered, insideTaxPct, type SiteValue } from "../../lib/value";
import { Num } from "../provenance";
import { isInvalid } from "./editors";
import { Button, ChoiceChips, HeldMark, HelpMark, MixedName, NeedBar, NeedList, NumberField, Step, TextField, percentCheck, type NeedItem, type NeedState } from "../kit";

const c = root.indexForm;

/** What the form reads of the page's data: the known indices a typed name may be, and the rules its preview reads the tax rates from. */
export type IndexFormData = Pick<IndicesBundle, "exposures" | "rules" | "today">;

const pctCheck = percentCheck();

/** Where an added index's companies are, in short, for the line atop a fund's panel; null where it is not said. */
export function indexPlace(facts: IndexFacts): string | null {
  const w = root.customEntries.indexLine;
  if (facts.region === undefined) return null;
  if (facts.region === "country") return facts.country ? w.inCountry(c.countries[facts.country]) : null;
  return w.places[facts.region];
}

/**
 * The facts the form would save: the place, the yield and the publisher as given, a yield unchanged keeping the date it was typed on; "one
 * country" only with its country, and the yield and the publisher only where the place has a rule the yield feeds (`asksYield`), since the
 * publisher's deduction is a rate on that yield (F-133 (e)).
 */
function factsOf(saved: IndexFacts | null, draft: Pick<IndexDraft, "region" | "country" | "yieldPct" | "publisher">, today: string, bearsNothing: BearsNothing): IndexFacts {
  const { region, country, yieldPct, publisher } = draft;
  const place: IndexPlace | null = region === "country" ? (country ? { region, country } : null) : region ? { region } : null;
  const asked = asksYield(place ?? {}, bearsNothing);
  const keptYield = saved?.dividendYield && saved.dividendYield.value === yieldPct ? saved.dividendYield : null;
  const dividendYield: ValueObject | null = yieldPct === null || !asked ? null : (keptYield ?? entered(yieldPct, "pct_per_year", today, root.customEntries.fields.indexYield));
  return { ...place, ...(dividendYield ? { dividendYield } : {}), ...(publisher && asked ? { publisher } : {}) };
}

/**
 * Whether a place bears nothing, from the rules once they are there; before, none is read so and the yield is asked, which a place that
 * bears nothing ignores once they come (`typedDividendTax`).
 */
const bearsNothingOf = (data: IndexFormData | null): BearsNothing => (data ? bearsNothingIn(data) : () => false);

/**
 * A line of the reach: its words and state as the list draws them, with what stands behind its "?" where it has one (`help`, the mark's
 * subject `about`, and the rules it rests on), held to its last word; and where it shows the tax as a fund's run carries it (one figure, or
 * a range's high end), that figure drawn between the words before it and after it (`figure`), so its sources and open questions show as
 * that figure's mark, named by the line's fund kind (`name`).
 */
interface ReachLine {
  id: string;
  text: string;
  state: NeedState;
  note?: string;
  help?: { about: string; text: string; rules?: readonly string[] };
  figure?: { lead: string; value: SiteValue; tail: string; name: string };
}

/** The name of a kind of fund on the index, by the countries it is registered in: a US one alone, as one that pays out (F-107, TXF-50). */
export function fundKindName(funds: readonly FundCountry[]): string {
  const w = c.reach;
  if (!funds.includes("us")) return w.held(funds.map((x) => w.places[x as Exclude<FundCountry, "us">]));
  if (funds.length > 1) throw new Error("F-107: a US fund stands alone in the index form's reach, as one that pays out");
  return w.heldUs;
}

/**
 * A fund-country group's line in the reach, one short line: one figure, as the run carries it (`insideTaxFigure`), with its sources and
 * open questions, a 0 among them; a 0 with nothing open, plain (a country that withholds nothing from the fund, an index that pays no
 * dividend), or, where its countries' tax falls on the fund's distribution to the holder, with that behind its "?"; or a region's two ends, ranked by the high end, which is the run's figure with its "~", and why behind its "?", which opens
 * the rules the group's rows read.
 */
function heldLine(g: AddedReach): ReachLine {
  const w = c.reach;
  const id = `held-${g.funds.join("-")}`;
  const name = fundKindName(g.funds);
  const pct = (x: number) => fmt.pctNonZero(insideTaxPct(x));
  if (g.low === g.high) {
    const lead = `${name}: `;
    const tail = ` ${w.perYear}`;
    const text = `${lead}${pct(g.low)}${tail}`;
    if (g.figure) return { id, text, state: "done", figure: { lead, value: g.figure, tail, name } };
    // a 0 with nothing open and no figure: drawn without a mark, or with why where its countries' tax falls on the distribution
    if (!g.atDistribution) return { id, text, state: "done" };
    return { id, text, state: "done", help: { about: name, text: w.atDistributionWhy(g.atDistribution.countries.map((x) => c.countries[x])), rules: g.atDistribution.rules } };
  }
  if (!g.refused || !g.figure) throw new Error(`F-107: ${g.funds.join(", ")}'s two ends are not a region's`);
  const why = w.rangeWhy({ country: c.countries[g.least.country], rate: g.least.rate > 0 ? fmt.pctPrinted(g.least.rate * 100) : null }, { country: c.countries[g.most.country], rate: fmt.pctPrinted(g.most.rate * 100) }, g.refused);
  const lead = `${name}: ${w.rangeFrom(pct(g.low))}`;
  return { id, text: `${lead}${pct(g.high)}${w.rangeTail}`, state: "done", figure: { lead, value: g.figure, tail: w.rangeTail, name }, help: { about: name, text: why, rules: g.rules } };
}

/** A line of the reach as the list draws it: its figure with that figure's mark, and its "?" held to its last word. */
function needOf({ help, figure, ...x }: ReachLine): NeedItem {
  const mark = help ? <HelpMark about={help.about} text={help.text} {...(help.rules ? { rules: help.rules } : {})} /> : null;
  if (!figure) return mark ? { ...x, text: <HeldMark words={x.text} mark={mark} /> } : x;
  return {
    ...x,
    text: (
      <>
        {figure.lead}
        <Num value={figure.value} name={figure.name} />
        {mark ? <HeldMark words={figure.tail} mark={mark} /> : figure.tail}
      </>
    ),
  };
}

/** Where the tax inside the index's funds stands, in full and short. */
type Standing = keyof typeof c.status;

/**
 * What a fund on the index can be counted for, as the form stands (method F-107): what the index still lacks, to fill here; the tax inside a
 * fund by its country, at two ends or one; where no rule reaches its place, why. Only what follows from the index: what follows from a
 * fund's own answers (a US fund that keeps its income, TXF-50) is said on that fund's checklist.
 */
export function reachOf(data: Pick<IndicesBundle, "rules" | "today">, facts: IndexFacts): { items: ReachLine[]; standing: Standing } {
  const w = c.reach;
  const items: ReachLine[] = [];
  const bearsNothing = bearsNothingIn(data);
  const lacks = indexLacks(facts, bearsNothing);
  if (lacks === "place" || lacks === "both") items.push({ id: "need-place", text: w.needPlace, state: "fill", note: w.needNote });
  if (lacks === "yield" || lacks === "both") items.push({ id: "need-yield", text: w.needYield, state: "fill", note: w.needNote });
  const t = typedDividendTax(facts, bearsNothing);
  if (t === "israel" || t === "other-place") items.push({ id: "none", text: w.none, state: "left-out", help: { about: w.none, text: w.noneWhy[t === "israel" ? "israel" : "other"] } });
  // a place whose every rate is 0: no fund on it bears the tax, whatever the yield (TXF-53), but a US fund that does not pay out, taxed in
  // the US on what it keeps (TXF-50)
  if (t === "untaxed" && facts.region !== undefined) items.push({ id: "untaxed", text: w.untaxed, state: "done", help: { about: w.untaxed, text: w.untaxedWhy(untaxedNames(facts)), rules: ["TXF-53", "TXF-50"] } });
  const groups = t === "untaxed" ? [] : (addedIndexReach(data, facts) ?? []);
  items.push(...groups.map(heldLine));
  const standing: Standing = lacks !== null ? "missing" : t === "untaxed" ? "counted" : groups.length === 0 ? "notCounted" : groups.some((g) => g.low !== g.high) ? "range" : "counted";
  return { items, standing };
}

/** The countries of a place that bears nothing, by name. */
function untaxedNames(place: IndexPlace): string[] {
  switch (place.region) {
    case "country":
      return [c.countries[place.country]];
    case "us":
    case "europe":
    case "world":
      return placeCountries({ region: place.region }).map((x) => c.countries[x]);
    case "israel":
    case "other":
      throw new Error(`no rule reaches ${place.region}, so it cannot bear nothing`);
    default:
      return assertNever(place);
  }
}

type FormError = "name-empty" | "name-taken" | "no-country";

/** The form as typed. */
export interface IndexDraft {
  name: string;
  region: IndexRegion | null;
  country: OneCountry | null;
  yieldPct: number | null;
  publisher: PublisherAnswer | null;
}

/** The known index a new index's typed name is, with or without a leading "מדד"; null on an edit, or a name the site does not know. */
function knownOf(name: string, saved: CustomIndex | null, data: Pick<IndicesBundle, "exposures"> | null) {
  const typed = name.trim();
  if (saved || !data || !typed) return null;
  return matchKnownIndex(data, typed) ?? matchKnownIndex(data, `${root.title.indexWord} ${typed}`);
}

/**
 * What a save of the form does: on a new index whose name the site knows, go to that index's page; with a name missing or taken, or "one
 * country" with none chosen, say so; else the index to save. An edit keeps the index's id (it is in the address) and the day it was added.
 */
export type IndexSave = { kind: "known"; id: string } | { kind: "wrong"; errors: FormError[] } | { kind: "save"; index: CustomIndex };
export function indexSaveOf(draft: IndexDraft, saved: CustomIndex | null, customs: readonly CustomIndex[], data: IndexFormData | null, today: string): IndexSave {
  const known = knownOf(draft.name, saved, data);
  if (known) return { kind: "known", id: known.id };
  const typed = draft.name.trim();
  // another index the person added already stands at the id this name makes
  const taken = !!typed && customs.some((x) => x.id === customIdOf(typed) && x.id !== saved?.id);
  const errors: FormError[] = [...(typed ? [] : ["name-empty" as const]), ...(taken ? ["name-taken" as const] : []), ...(draft.region === "country" && !draft.country ? ["no-country" as const] : [])];
  if (errors.length > 0) return { kind: "wrong", errors };
  const base: CustomIndex = saved ? { id: saved.id, name: typed, added: saved.added, ...(saved.currency ? { currency: saved.currency } : {}) } : { id: customIdOf(typed), name: typed, added: today };
  return { kind: "save", index: { ...base, ...factsOf(saved, draft, today, bearsNothingOf(data)) } };
}

/**
 * The form. `index` null adds a new index: its save goes to the index's page, and with "save and add a fund" opens a fund's panel on it.
 * With an index it edits that one, whose id stays (it is in the address), and says the change reaches every fund on it (`fundsOn`).
 */
export function IndexPanel({ headId, index, customs, data, fundsOn, writable, onSave, onCancel, onKnown }: {
  headId: string;
  index: CustomIndex | null;
  customs: readonly CustomIndex[];
  data: IndexFormData | null;
  fundsOn: number;
  writable: boolean;
  /** The index as saved; `addFund`: the person asked to add a fund on it next. */
  onSave: (i: CustomIndex, addFund: boolean) => void;
  onCancel: () => void;
  /** A new index whose name is one the site knows: its page instead (the form adds nothing). */
  onKnown?: (id: string) => void;
}) {
  const [today] = useState(todayLocal);
  const [name, setName] = useState(index?.name ?? "");
  const [region, setRegion] = useState<IndexRegion | null>(index?.region ?? null);
  const [country, setCountry] = useState<OneCountry | null>(index?.region === "country" ? index.country : null);
  const [yieldPct, setYieldPct] = useState<number | null>(typeof index?.dividendYield?.value === "number" ? index.dividendYield.value : null);
  const [publisher, setPublisher] = useState<PublisherAnswer | null>(index?.publisher ?? null);
  const [errors, setErrors] = useState<FormError[]>([]);
  const form = useRef<HTMLDivElement>(null);

  const draft: IndexDraft = { name, region, country, yieldPct, publisher };
  const bearsNothing = bearsNothingOf(data);
  const facts = factsOf(index, draft, today, bearsNothing);
  const reach = data ? reachOf(data, facts) : null;
  const known = knownOf(name, index, data);
  const yieldAsked = asksYield(facts, bearsNothing);

  const save = (addFund: boolean) => {
    const r = indexSaveOf(draft, index, customs, data, today);
    switch (r.kind) {
      case "known":
        return onKnown?.(r.id);
      case "wrong":
        return setErrors(r.errors);
      case "save":
        setErrors([]);
        if (!isInvalid(form.current)) onSave(r.index, addFund);
        return;
      default:
        return assertNever(r);
    }
  };

  const words = reach ? c.status[reach.standing] : null;
  // where a US fund that keeps its income is counted depends on whether the index's publisher is said (F-133 (e)), and whether a gross
  // return can stand in for its deduction (F-133 (f))
  const said = publisher !== null && publisher !== "other";
  const full = words ? words.full({ said, readsGross: indexReadsGross(facts) }) : null;
  const side = reach && words && (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{c.reach.title}</p>
        <NeedList items={reach.items.map(needOf)} />
      </div>
      <p className="text-sm">{full}</p>
    </>
  );
  const actions = (saveIn: "here" | "bar") => (
    <div className="flex flex-col gap-2 pt-1">
      {!writable && <p className="text-xs text-caution-foreground">{root.customEntries.noStorage}</p>}
      {index && fundsOn > 0 && <p className="text-sm text-muted-foreground">{c.appliesTo(fundsOn)}</p>}
      {saveIn === "here" && (
        <Button variant="primary" onClick={() => save(!index)}>
          {index ? c.save : c.saveAndFund}
        </Button>
      )}
      {!index && (
        <Button variant="outline" onClick={() => save(false)}>
          {c.saveOnly}
        </Button>
      )}
      <Button variant="quiet" wide onClick={onCancel}>
        {c.cancel}
      </Button>
    </div>
  );

  return (
    <div ref={form} className="@container/fund flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">
          {index ? (
            <>
              {c.titleEdit} <MixedName>{index.name}</MixedName>
            </>
          ) : (
            c.titleNew
          )}
        </h2>
        <p className="text-sm text-muted-foreground">{c.sub}</p>
      </div>
      <div className="grid gap-6 border-t border-border pt-4 @4xl/fund:grid-cols-[minmax(0,1fr)_22rem] @4xl/fund:gap-8">
        <div className="flex flex-col gap-4 min-w-0">
          <Step n={1} done={!!name.trim()} title={c.steps.name}>
            <TextField label={c.name} value={name} onChange={(v) => { setName(v); setErrors([]); }} maxLength={NAME_MAX} dir="auto" autoFocus={!index} hint={!index ? c.nameHint : undefined} error={errors.includes("name-empty") ? c.errors["name-empty"] : errors.includes("name-taken") ? c.errors["name-taken"] : null} />
            {known && (
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                {c.known(known.name)}
                <Button variant="quiet" size="sm" onClick={() => onKnown?.(known.id)}>
                  {c.knownGo(known.name)}
                </Button>
              </p>
            )}
          </Step>
          <Step n={2} done={region !== null && (region !== "country" || country !== null)} title={c.steps.place} value={c.stepNotes.place}>
            <ChoiceChips ids={INDEX_REGIONS} labels={c.regionNames} value={region} onChange={(r) => { setRegion(r); setErrors([]); }} ariaLabel={c.steps.place} look={{ other: "unsure" }} wrap />
            {region === "country" && (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">{c.oneCountry}</p>
                <ChoiceChips ids={ONE_COUNTRIES} labels={c.countries} value={country} onChange={(x) => { setCountry(x); setErrors([]); }} ariaLabel={c.oneCountry} wrap />
                {errors.includes("no-country") && <p className="text-xs text-destructive">{c.errors["no-country"]}</p>}
              </div>
            )}
          </Step>
          {yieldAsked && (
            <Step n={3} done={yieldPct !== null} title={c.steps.yield} value={c.stepNotes.yield}>
              <div className="max-w-xs">
                <NumberField label={c.yield} mark={<HelpMark about={c.yieldWhere.about} text={c.yieldWhere.text} />} unit="pct_per_year" value={yieldPct} isEntered={yieldPct !== null} validate={pctCheck} onCommit={setYieldPct} onReset={() => setYieldPct(null)} optional />
              </div>
            </Step>
          )}
          {yieldAsked && (
            <Step n={4} done={publisher !== null} title={c.steps.publisher} value={c.stepNotes.publisher}>
              <ChoiceChips ids={PUBLISHER_ANSWERS} labels={c.publisherNames} value={publisher} onChange={setPublisher} ariaLabel={c.steps.publisher} look={{ other: "unsure" }} wrap />
            </Step>
          )}
          <div className="@4xl/fund:hidden">{actions("bar")}</div>
        </div>
        <aside className="hidden @4xl/fund:flex flex-col gap-5 self-start sticky top-0 min-w-0">
          {side}
          {actions("here")}
        </aside>
      </div>
      {/* `contents`: the bar's box is the panel's, so it sticks to the foot of what scrolls */}
      <div className="contents @4xl/fund:hidden">
        <NeedBar status={words?.short ?? ""} listLabel={c.reach.short} list={<div className="flex flex-col gap-4">{side}</div>} action={<Button variant="primary" onClick={() => save(!index)}>{index ? c.save : c.saveAndFund}</Button>} />
      </div>
    </div>
  );
}
