// The form of an index the person adds or edits (D44, method F-107): its name, its dividend yield and the share of each country in it, as
// the index's factsheet gives them. Beside them, what the tax inside a fund on it comes to by the fund's country, worked out as it is typed
// (`addedIndexReach`), and what is not counted. The same panel as a fund's: a dialog on a computer, a sheet on a phone, whose foot holds the
// save and opens that list. "מדינות אחרות" is what the shares leave of 100%, computed, never typed.
import { Fragment, useRef, useState } from "react";
import { INSIDE_TAX_ROWS, isCompanyCountry, type FundCountry } from "@finance-tool/engine";
import { assertNever, type ValueObject } from "@finance-tool/schema";
import { invest as root } from "../../copy";
import { countryErrors, INDEX_COUNTRIES, indexLacks, isIndexCountry, otherShare, rowsKept, type CountryError, type CountryRow, type CountryShare, type IndexCountry, type IndexFacts } from "../../lib/index-facts";
import { NAME_MAX, typedDividendTax, unreadShare } from "../../lib/custom-entries";
import { addedIndexReach, customIdOf, matchKnownIndex, type CustomIndex } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { fmt } from "../../lib/format";
import { todayLocal } from "../../lib/today";
import { entered } from "../../lib/value";
import { isInvalid } from "./editors";
import { aboveZeroCheck, Button, HeldMark, HelpMark, InlineSelect, NeedBar, NeedList, NumberField, RemoveButton, Step, TextField, percentCheck, type NeedItem } from "../kit";

const c = root.indexForm;
const names = root.indexCountries;

/** What the form reads of the page's data: the known indices a typed name may be, and the rules its preview reads the tax rates from. */
export type IndexFormData = Pick<IndicesBundle, "exposures" | "rules" | "today">;

/** A row of the country table as it is typed, with a key that stays with it as rows come and go. */
type Row = CountryRow & { key: number };

const pctCheck = percentCheck();
/** A country's share: above 0, at most 100. */
const shareCheck = (n: number) => aboveZeroCheck(n) ?? pctCheck(n);

/** Where the share of an index not read is, in words: each country typed and not read, then its other countries ("בשוודיה ובמדינות אחרות"). */
export function unreadWhere(u: { countries: readonly IndexCountry[]; others: boolean }): string {
  return root.customEntries.listWords([...u.countries.map((x) => c.reach.inCountry(names[x])), ...(u.others ? [c.reach.inOthers] : [])]);
}

/** What an added index holds, in short: its biggest two countries and how many more; null where it has none. */
export function indexHolds(facts: IndexFacts): string | null {
  const countries = [...(facts.countries ?? [])].sort((a, b) => Number(b.share.value) - Number(a.share.value));
  if (countries.length === 0) return null;
  return root.customEntries.indexLine.holds(
    countries.slice(0, 2).map((x) => names[x.country]),
    Math.max(0, countries.length - 2),
  );
}

/**
 * The facts the form would save: the yield and each country's share as typed, a value unchanged keeping the date it was typed on; rows
 * with no country or no share left out, and the table left out while its shares exceed 100%.
 */
function factsOf(saved: IndexFacts | null, yieldPct: number | null, rows: readonly CountryRow[], today: string): IndexFacts {
  const keptYield = saved?.dividendYield && saved.dividendYield.value === yieldPct ? saved.dividendYield : null;
  const dividendYield: ValueObject | null = yieldPct === null ? null : (keptYield ?? entered(yieldPct, "pct_per_year", today, root.customEntries.fields.indexYield));
  const valid = countryErrors(rows).length === 0;
  const countries: CountryShare[] = valid
    ? rowsKept(rows).map((r) => {
        const was = saved?.countries?.find((x) => x.country === r.country && x.share.value === r.share);
        return { country: r.country, share: was?.share ?? entered(r.share, "pct", today, root.customEntries.fields.countryShare(names[r.country])) };
      })
    : [];
  return { ...(countries.length ? { countries } : {}), ...(dividendYield ? { dividendYield } : {}) };
}

/** The countries whose cell holds a fund's claim open for any of these fund countries (F-107's table), among those the index holds. */
function openCountries(funds: readonly FundCountry[], facts: IndexFacts): string[] {
  return (facts.countries ?? []).flatMap(({ country }) => {
    if (!isCompanyCountry(country)) return [];
    return funds.some((f) => INSIDE_TAX_ROWS[f].cells[country].question !== undefined) ? [names[country]] : [];
  });
}

/** Where the tax inside the index's funds stands, in full and short. */
type Standing = keyof typeof c.status;

/**
 * What a fund on the index can be counted for, as the form stands (method F-107): what the index still lacks, to fill here; the tax inside a
 * fund by its country, at two ends or one; the share in countries not read; and a US fund that keeps its income, never counted (TXF-50).
 */
export function reachOf(data: Pick<IndicesBundle, "rules" | "today">, facts: IndexFacts): { items: NeedItem[]; standing: Standing } {
  const w = c.reach;
  const items: NeedItem[] = [];
  const lacks = indexLacks(facts);
  if (lacks === "yield" || lacks === "both") items.push({ id: "need-yield", text: w.needYield, state: "fill", note: w.needNote });
  if (lacks === "countries" || lacks === "both") items.push({ id: "need-countries", text: w.needCountries, state: "fill", note: w.needNote });
  const groups = addedIndexReach(data, facts) ?? [];
  for (const g of groups) {
    const held = w.held(g.countries.map((x) => w.places[x]));
    const two = g.low !== g.high;
    items.push(
      two
        ? { id: `held-${g.countries.join("-")}`, text: held, state: "range", note: w.range(fmt.pctNonZero(g.low * 100), fmt.pctNonZero(g.high * 100), openCountries(g.countries, facts)) }
        : { id: `held-${g.countries.join("-")}`, text: `${held}: ${w.figure(fmt.pctNonZero(g.low * 100))}`, state: "done" },
    );
  }
  const u = lacks === null ? unreadShare(facts) : null;
  if (u && u.share > 0) items.push({ id: "unread", text: w.unread(fmt.share(u.share)), state: "left-out", note: w.unreadNote(unreadWhere(u)) });
  items.push({ id: "us-keeps", text: w.usKeeps, state: "left-out", note: w.usKeepsNote });
  const t = typedDividendTax(facts);
  const partly = !!u && u.share > 0;
  const standing: Standing =
    lacks !== null ? "missing" : t === "israel" || t === "unread" || groups.length === 0 ? "unread" : groups.some((g) => g.low !== g.high) ? (partly ? "rangeUnread" : "range") : partly ? "countedUnread" : "counted";
  return { items, standing };
}

/** The rows a saved index opens with: its countries as saved, else one empty row, so the table shows. */
const rowsOf = (facts: IndexFacts | null): Row[] => {
  const saved = facts?.countries ?? [];
  return saved.length ? saved.map((x, key) => ({ key, country: x.country, share: typeof x.share.value === "number" ? x.share.value : null })) : [{ key: 0, country: null, share: null }];
};

type FormError = "name-empty" | "name-taken" | CountryError;

/** The form as typed. */
export interface IndexDraft {
  name: string;
  yieldPct: number | null;
  rows: readonly CountryRow[];
}

/** The known index a new index's typed name is, with or without a leading "מדד"; null on an edit, or a name the site does not know. */
function knownOf(draft: IndexDraft, saved: CustomIndex | null, data: Pick<IndicesBundle, "exposures"> | null) {
  const typed = draft.name.trim();
  if (saved || !data || !typed) return null;
  return matchKnownIndex(data, typed) ?? matchKnownIndex(data, `${root.title.indexWord} ${typed}`);
}

/**
 * What a save of the form does: on a new index whose name the site knows, go to that index's page; with a name missing or taken, or the
 * country table wrong, say so; else the index to save. An edit keeps the index's id (it is in the address) and the day it was added.
 */
export type IndexSave = { kind: "known"; id: string } | { kind: "wrong"; errors: FormError[] } | { kind: "save"; index: CustomIndex };
export function indexSaveOf(draft: IndexDraft, saved: CustomIndex | null, customs: readonly CustomIndex[], data: Pick<IndicesBundle, "exposures"> | null, today: string): IndexSave {
  const known = knownOf(draft, saved, data);
  if (known) return { kind: "known", id: known.id };
  const typed = draft.name.trim();
  // another index the person added already stands at the id this name makes
  const taken = !!typed && customs.some((x) => x.id === customIdOf(typed) && x.id !== saved?.id);
  const errors: FormError[] = [...(typed ? [] : ["name-empty" as const]), ...(taken ? ["name-taken" as const] : []), ...countryErrors(draft.rows)];
  if (errors.length > 0) return { kind: "wrong", errors };
  const base: CustomIndex = saved ? { id: saved.id, name: typed, added: saved.added, ...(saved.currency ? { currency: saved.currency } : {}) } : { id: customIdOf(typed), name: typed, added: today };
  return { kind: "save", index: { ...base, ...factsOf(saved, draft.yieldPct, draft.rows, today) } };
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
  const [yieldPct, setYieldPct] = useState<number | null>(typeof index?.dividendYield?.value === "number" ? index.dividendYield.value : null);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(index));
  const nextKey = useRef(rows.length);
  const [errors, setErrors] = useState<FormError[]>([]);
  const form = useRef<HTMLDivElement>(null);

  const facts = factsOf(index, yieldPct, rows, today);
  const reach = data ? reachOf(data, facts) : null;
  const tableErrors = countryErrors(rows);
  const known = knownOf({ name, yieldPct, rows }, index, data);
  const other = otherShare(facts.countries ?? []);

  const setRow = (key: number, patch: Partial<CountryRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => [...rs, { key: nextKey.current++, country: null, share: null }]);
  const removeRow = (key: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [{ key: nextKey.current++, country: null, share: null }]));

  const save = (addFund: boolean) => {
    const r = indexSaveOf({ name, yieldPct, rows }, index, customs, data, today);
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
  const side = reach && words && (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{c.reach.title}</p>
        <NeedList items={reach.items} />
      </div>
      <p className="text-sm">{words.full}</p>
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
  const errorText = (e: FormError) => <p className="text-xs text-destructive">{c.errors[e]}</p>;

  return (
    <div ref={form} className="@container/fund flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={headId} className="text-lg font-semibold">
          {index ? c.titleEdit(index.name) : c.titleNew}
        </h2>
        <p className="text-sm text-muted-foreground">{c.sub}</p>
      </div>
      <div className="grid gap-6 border-t border-border pt-4 @4xl/fund:grid-cols-[minmax(0,1fr)_22rem] @4xl/fund:gap-8">
        <div className="flex flex-col gap-4 min-w-0">
          <Step n={1} done={!!name.trim()} title={c.steps.name}>
            <TextField label={c.name} value={name} onChange={(v) => { setName(v); setErrors([]); }} maxLength={NAME_MAX} dir="auto" hint={!index ? c.nameHint : undefined} error={errors.includes("name-empty") ? c.errors["name-empty"] : errors.includes("name-taken") ? c.errors["name-taken"] : null} />
            {known && (
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                {c.known(known.name)}
                <Button variant="quiet" size="sm" onClick={() => onKnown?.(known.id)}>
                  {c.knownGo(known.name)}
                </Button>
              </p>
            )}
          </Step>
          <Step n={2} done={yieldPct !== null} title={c.steps.yield} value={c.stepNotes.yield}>
            <div className="max-w-xs">
              <NumberField label={c.yield} mark={<HelpMark about={c.yieldWhere.about} text={c.yieldWhere.text} />} unit="pct_per_year" value={yieldPct} isEntered={yieldPct !== null} validate={pctCheck} onCommit={setYieldPct} onReset={() => setYieldPct(null)} optional />
            </div>
          </Step>
          <Step n={3} done={!!facts.countries?.length} title={<HeldMark words={c.steps.countries} mark={<HelpMark about={c.countriesWhere.about} text={c.countriesWhere.text} />} />} value={c.stepNotes.countries}>
            <div className="@container">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 @md:grid-cols-[minmax(0,14rem)_auto_minmax(0,1fr)_auto]">
                {rows.map((r) => {
                  const chosen = new Set(rows.filter((x) => x.key !== r.key && x.country !== null).map((x) => x.country));
                  const options = INDEX_COUNTRIES.filter((x) => !chosen.has(x)).map((x) => ({ id: x, name: names[x] }));
                  const countryName = r.country ? names[r.country] : c.country;
                  const unread = r.country !== null && !isCompanyCountry(r.country);
                  return (
                    <Fragment key={r.key}>
                      <span className="min-w-0">
                        <InlineSelect label={c.country} all={c.countryPick} options={options} value={r.country} onChange={(v) => setRow(r.key, { country: isIndexCountry(v) ? v : null })} chip />
                      </span>
                      <NumberField label={c.share(countryName)} unit="pct" value={r.share} isEntered={r.share !== null} validate={shareCheck} onCommit={(n) => setRow(r.key, { share: n })} onReset={() => setRow(r.key, { share: null })} optional compact fit />
                      <span className="hidden @md:block text-xs text-caution-foreground min-w-0">{unread ? c.notResearched : null}</span>
                      <span className="flex items-center gap-1">
                        {unread && <span className="@md:hidden text-xs text-caution-foreground">{c.notResearched}</span>}
                        <RemoveButton label={c.removeCountry(countryName)} onRemove={() => removeRow(r.key)} tabIndex={0} />
                      </span>
                    </Fragment>
                  );
                })}
                <span className="text-sm text-muted-foreground min-w-0">{c.others}</span>
                <span className="text-sm text-muted-foreground tabular-nums text-end pe-3">
                  <bdi dir="ltr">{fmt.share(other)}</bdi>
                </span>
                <span className="text-xs text-muted-foreground">{other > 0 ? c.notResearchedMany : null}</span>
              </div>
            </div>
            {tableErrors.map((e) => (
              <span key={e}>{errorText(e)}</span>
            ))}
            <span className="self-start">
              <Button variant="add" onClick={addRow}>
                {c.addCountry}
              </Button>
            </span>
          </Step>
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
