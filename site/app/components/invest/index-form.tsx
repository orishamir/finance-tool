// The form of an index the person adds or edits (D44, method F-92 (a), F-133 (c)): its name, and its gross total return in each of the
// last four calendar years, as its provider's factsheet prints them, in the currency of that table. Every fund on it is measured against
// those years. Beside them, what a fund on it still needs of the index. The same panel as a fund's: a dialog on a computer, a sheet on a
// phone, whose foot holds the save and opens that list.
import { useState, type ReactElement } from "react";
import { assertNever } from "@finance-tool/schema";
import { invest as root } from "../../copy";
import { NAME_MAX } from "../../lib/custom-entries";
import { indexDraftOf, parseIndex, type IndexDraft, type IndexError } from "../../lib/index-draft";
import { providerOf, type IndexProvider } from "../../lib/index-provider";
import { YEARS_CURRENCIES, PERIOD_RETURN_MAX, RETURN_MIN, type YearsCurrency } from "../../lib/index-years";
import { matchKnownIndex, type CustomIndex } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { todayLocal } from "../../lib/today";
import { Button, ChoiceChips, HeldMark, HelpMark, MixedName, NeedBar, NeedList, NumberField, OutLinkButton, Step, TextField, percentCheck, type NeedItem } from "../kit";

const c = root.indexForm;

/** What the form reads of the page's data: the known indices a typed name may be. */
export type IndexFormData = Pick<IndicesBundle, "exposures">;

/** A return in one year: no index loses more than all of it (index-years.ts `RETURN_MIN`). */
const returnCheck = percentCheck({ min: RETURN_MIN, max: PERIOD_RETURN_MAX });

/** The known index a new index's typed name is, with or without a leading "מדד"; null on an edit, or a name the site does not know. */
function knownOf(name: string, saved: CustomIndex | null, data: IndexFormData | null): ReturnType<typeof matchKnownIndex> {
  const typed = name.trim();
  if (saved || !data || typed === "") return null;
  return matchKnownIndex(data, typed) ?? matchKnownIndex(data, `${root.title.indexWord} ${typed}`);
}

/** A web search for the index's gross factsheet, in its provider's words, which the step's button opens in a new tab. */
const searchUrl = (name: string, provider: IndexProvider): string => `https://www.google.com/search?q=${encodeURIComponent(`"${name.trim()}" ${c.searchWords[provider]}`)}`;

/** A heading with its "?" held to its last word. */
const helped = (words: string, help: { readonly about: string; readonly text: string }): ReactElement => <HeldMark words={words} mark={<HelpMark about={help.about} text={help.text} />} />;

/** What the list beside the form says: the index's years, given or still to give. */
function needsOf(missing: readonly IndexError[]): readonly NeedItem[] {
  const lacks = missing.includes("years-none") || missing.includes("currency-none");
  return [{ id: "years", text: c.reach.years, state: lacks ? "fill" : "done", ...(lacks ? { note: c.reach.yearsMissing } : {}) }];
}

/**
 * The form. `index` null adds a new index: its save goes to the index's page, and with "save and add a fund" opens a fund's panel on it.
 * With an index it edits that one, whose id stays (it is in the address), and says the change reaches every fund on it (`fundsOn`). The
 * save is held until the parse gives an index (`parseIndex`), the list beside the form saying what it still needs; a name another added
 * index has is said under the name.
 */
export function IndexPanel({ headId, index, customs, data, fundsOn, writable, onSave, onCancel, onKnown }: {
  readonly headId: string;
  readonly index: CustomIndex | null;
  readonly customs: readonly CustomIndex[];
  readonly data: IndexFormData | null;
  readonly fundsOn: number;
  readonly writable: boolean;
  /** The index as saved; `addFund`: the person asked to add a fund on it next. */
  readonly onSave: (i: CustomIndex, addFund: boolean) => void;
  readonly onCancel: () => void;
  /** A new index whose name is one the site knows: its page instead (the form adds nothing). */
  readonly onKnown?: (id: string) => void;
}): ReactElement {
  const [today] = useState(todayLocal);
  const [draft, setDraft] = useState<IndexDraft>(() => indexDraftOf(index, today));
  const parsed = parseIndex(draft, { saved: index, customs, today });
  const missing = parsed.kind === "missing" ? parsed.missing : [];
  const known = knownOf(draft.name, index, data);
  // whose factsheet the name is, for where the years step says to look
  const provider = providerOf(draft.name);

  const save = (addFund: boolean): void => {
    if (known) return onKnown?.(known.id);
    switch (parsed.kind) {
      case "complete":
        return onSave(parsed.index, addFund);
      case "missing":
        return;
      default:
        return assertNever(parsed);
    }
  };
  const held = parsed.kind !== "complete" && !known;
  const setYear = (year: number, gross: number | null): void => setDraft({ ...draft, years: draft.years.map((y) => (y.year === year ? { ...y, gross } : y)) });

  const side = (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{c.reach.title}</p>
        <NeedList items={needsOf(missing)} />
      </div>
      {!held && <p className="text-sm">{c.status.ready}</p>}
    </>
  );
  const actions = (saveIn: "here" | "bar") => (
    <div className="flex flex-col gap-2 pt-1">
      {!writable && <p className="text-xs text-caution-foreground">{root.customEntries.noStorage}</p>}
      {index && fundsOn > 0 && <p className="text-sm text-muted-foreground">{c.appliesTo(fundsOn)}</p>}
      {saveIn === "here" && (
        <Button variant="primary" disabled={held} onClick={() => save(!index)}>
          {index ? c.save : c.saveAndFund}
        </Button>
      )}
      {!index && (
        <Button variant="outline" disabled={held} onClick={() => save(false)}>
          {c.saveOnly}
        </Button>
      )}
      <Button variant="quiet" wide onClick={onCancel}>
        {c.cancel}
      </Button>
    </div>
  );

  return (
    <div className="@container/fund flex flex-col gap-5">
      <h2 id={headId} className="text-lg font-semibold">
        {index ? (
          <>
            {c.titleEdit} <MixedName>{index.name}</MixedName> <HelpMark about={c.sub.about} text={c.sub.text} />
          </>
        ) : (
          helped(c.titleNew, c.sub)
        )}
      </h2>
      <div className="grid gap-6 border-t border-border pt-4 @4xl/fund:grid-cols-[minmax(0,1fr)_22rem] @4xl/fund:gap-8">
        <div className="flex flex-col gap-4 min-w-0">
          <Step n={1} done={draft.name.trim() !== ""} title={helped(c.steps.name, c.nameHint)}>
            <TextField label={c.name} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} maxLength={NAME_MAX} dir="auto" autoFocus={!index} error={missing.includes("name-taken") ? c.errors["name-taken"] : null} />
            {known && (
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                {c.known(known.name)}
                <Button variant="quiet" size="sm" onClick={() => onKnown?.(known.id)}>
                  {c.knownGo(known.name)}
                </Button>
              </p>
            )}
          </Step>
          <Step n={2} done={!missing.includes("years-none") && !missing.includes("currency-none")} title={helped(c.steps.years, c.yearsWhere)}>
            <p className="text-sm text-muted-foreground">{c.where[provider]}</p>
            {draft.name.trim() !== "" && <OutLinkButton href={searchUrl(draft.name, provider)}>
                {/* one run of words: the button lays each child out as its own box, which would drop the space before the name */}
                <span>
                  {c.search.before} <span className="whitespace-nowrap"><MixedName>{draft.name.trim()}</MixedName></span>
                  {c.search.after[provider]}
                </span>
              </OutLinkButton>}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{c.currency}</span>
              <ChoiceChips ids={YEARS_CURRENCIES} labels={c.currencyNames} value={draft.currency} onChange={(currency: YearsCurrency) => setDraft({ ...draft, currency })} ariaLabel={c.currency} wrap />
            </div>
            {/* two by two, four in a row where each field and its ± have room (a column of 42 rem); each cell may shrink below its box's own width */}
            <div className="@container">
              <div className="grid grid-cols-2 gap-x-3 gap-y-3 @2xl:grid-cols-4">
                {draft.years.map((y) => (
                  <div key={y.year} className="min-w-0">
                    <NumberField label={String(y.year)} unit="pct" value={y.gross} isEntered={y.gross !== null} validate={returnCheck} onCommit={(n) => setYear(y.year, n)} onReset={() => setYear(y.year, null)} signed optional />
                  </div>
                ))}
              </div>
            </div>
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
        <NeedBar status={held ? c.statusShort.missing : c.statusShort.ready} listLabel={c.reach.short} list={<div className="flex flex-col gap-4">{side}</div>} action={<Button variant="primary" disabled={held} onClick={() => save(!index)}>{index ? c.save : c.saveAndFund}</Button>} />
      </div>
    </div>
  );
}
