// A fund's row in the index page's fund list (D103, D104): one line, the fund's name and one figure, how much less (or more) it leaves than
// the pair in the receipt. The name is in the entered ink with its pencil where the person typed the fund, and carries words only to tell
// two funds of one name apart, never its tax labels: a fund's labels and facts are in the receipt's fund part. Where the account gives the
// fund no price, why stands in the figure's place. The pair page's fund list (lists.tsx), the list of an index with no fund (no-fund.tsx)
// and the fund panel's preview of the row (custom-entries.tsx) draw their rows from these pieces.
import type { ReactNode, ReactElement } from "react";
import { invest as c } from "../../copy";
import { fmt } from "../../lib/format";
import { shortFundName } from "../../lib/fund-name";
import { tieShareOf, type FundWay, type InvestView } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { differenceOf, type SiteValue } from "../../lib/value";
import { Num, Term, type SheetPart } from "../provenance";
import { MixedName, cx, figureFit } from "../kit";
import { optionClass, reasonText } from "./parts";
import { bestFor, inTieSet, labelsOf, noPriceLine, NoFundWords, tieFundCount, tieFunds, whyNoFundAt } from "./pair";
import type { Cross, Pick } from "../../lib/pair-pick";
import { pillName } from "./title";

/** A fund's name in the lists: without the index's own name where the fund's name holds it (lib/fund-name); the receipt has it whole. */
export const listName = (view: InvestView, name: string): string => shortFundName(name, [pillName(view.index.name), ...(view.index.exposure?.names.he ?? []), ...(view.index.exposure?.names.en ?? []), ...(view.index.custom ? [view.index.custom.name] : [])]);

/** The word on the chosen row, in place of its figure: the receipt's pair's (`invest.shownPair`), in the side's colour. */
export const chosenWord = (chosen: boolean, tone: string): ReactElement => <span className={cx("text-sm font-semibold whitespace-nowrap", tone)}>{c.shownPair(chosen).row}</span>;

/** A row's figure: a word and the amount, the amount's cell as wide on every row, so the amounts stand in one column; a size down as a
 * typed plan's digits grow (`figureFit`). */
export const figureCell = (word: ReactNode, amount: ReactNode, v: number) => (
  <span className="flex items-baseline justify-end gap-1.5 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
    {word && <span>{word}</span>}
    <span className={cx("min-w-[4.75rem] text-start text-sm text-foreground", figureFit(v))}>{amount}</span>
  </span>
);

/** Why no account prices a fund: a few words, its reason's (`whyCode`) else the general ones, and the full reason they open, else that it cannot be priced. */
export function fundWhy(f: { readonly reason?: FundWay["reason"]; readonly option: FundWay["option"] }): { readonly word: string; readonly parts: readonly SheetPart[] } {
  const word = f.reason ? (c.lists.funds.whyCode[f.reason.code] ?? c.lists.funds.why.other) : c.lists.funds.why.other;
  return { word, parts: [{ text: f.reason ? reasonText(f.reason, optionClass[f.option]) : c.funds.cannot }] };
}

/** `fundWhy`'s words, which open the full reason. */
export function FundWhyWord({ f }: { readonly f: FundWay }): ReactElement {
  const { word, parts } = fundWhy(f);
  return (
    <Term id={[]} name={word} parts={parts}>
      {word}
    </Term>
  );
}

/**
 * How a row draws a fund's name: one the site collected, or one the person typed, in the entered ink with its mark beside it (the pencil);
 * `unnamed`, a fund being typed with no name yet: the name field's words in its place, muted, with its mark.
 */
export type FundInk = { readonly kind: "listed" } | { readonly kind: "typed"; readonly mark: ReactNode } | { readonly kind: "unnamed"; readonly mark: ReactNode };

/** A fund's name in its row, bolder on the chosen row; `sub`: the words that tell it apart from a fund of the same name, and a tie's word. */
export function FundRowName({ name, sub, selected, ink }: { readonly name: string; readonly sub?: string; readonly selected: boolean; readonly ink: FundInk }): ReactElement {
  const shown = (
    <span className={cx("min-w-0 text-sm [overflow-wrap:anywhere]", selected ? "font-semibold" : "font-medium", ink.kind === "typed" ? "text-entered" : ink.kind === "unnamed" && "text-muted-foreground")}>
      <MixedName>{name}</MixedName>
      {sub && <span className="text-xs font-normal text-muted-foreground"> · {sub}</span>}
    </span>
  );
  return ink.kind !== "listed" ? (
    <span className="flex min-w-0 items-center gap-1">
      {shown}
      {ink.mark}
    </span>
  ) : (
    shown
  );
}

/**
 * The words that tell a fund from another the list would show under one name: the labels that differ between them (where it trades, its
 * kind), else its number; never its tax labels. Null for a fund whose name is its own. `funds`: every fund in the list.
 */
function apartOf(view: InvestView, bundle: IndicesBundle, funds: readonly FundWay[]): (f: FundWay) => string | null {
  const byName = new Map<string, readonly FundWay[]>();
  for (const f of funds) byName.set(listName(view, f.name), [...(byName.get(listName(view, f.name)) ?? []), f]);
  return (f) => {
    const same = byName.get(listName(view, f.name)) ?? [f];
    if (same.length < 2) return null;
    const texts = (x: FundWay) => labelsOf(view, x, bundle).filter((l) => l.family !== "tax").map((l) => l.text);
    const mine = texts(f);
    const differs = mine.filter((t) => !same.every((x) => texts(x).includes(t)));
    return differs.length > 0 ? differs.join(" · ") : `${c.pair.colNumber} ${f.number}`;
  };
}

/**
 * The words beside a fund's name in its row (`FundRowName`'s `sub`): what tells it from a fund of the same name (`apartOf`), and, before any
 * pick, that it is one of the funds tied for the cheapest pair (F-80, P-01), where the page's own pair is among them. `funds`: every fund in
 * the list.
 */
export function fundSubOf(view: InvestView, bundle: IndicesBundle, funds: readonly FundWay[], pick: Pick, chosen: boolean): (f: FundWay) => string {
  const apart = apartOf(view, bundle, funds);
  const best = bestFor(view, pick);
  const theta = tieShareOf(bundle);
  const tied = !chosen && tieFundCount(view, best, theta) > 1 && inTieSet(view, best, pick, theta) ? new Set(tieFunds(view, best, theta)) : new Set<string>();
  return (f) => [apart(f), tied.has(f.rec.id) ? c.pair.tiedWord : null].filter(Boolean).join(" · ");
}

/** The pair in the receipt as a difference names it, and what it leaves there. */
export interface PickSide {
  readonly key: string;
  readonly value: SiteValue;
}

/**
 * What a fund leaves against the pair in the receipt, the two as the list writes them (method §13): its word and its order come from it, and a
 * doubt on either (the site's cautious reading of an open tax index) is the difference's (`differenceOf`).
 */
export const gapToPick = (name: string, value: SiteValue, pick: PickSide, today: string, about: string): SiteValue => differenceOf([c.pair.input(name, c.pair.colLeft), value], [pick.key, pick.value], "F-65", { today, about });

/** A priced row's figure: its difference from the pair in the receipt, signed, + or −, not in words. */
export function gapCell(gap: SiteValue): ReactElement {
  const n = typeof gap.value === "number" ? gap.value : 0;
  return figureCell(null, <Num animate value={gap} display={(v) => (Math.abs(v) < 0.5 ? c.lists.funds.same : fmt.signedNisWhole(v))} />, n);
}

/** A row of the other kind's figure: its difference over the dollar's range, in place of one amount; what the range is, the head of those rows says. */
export function crossCell(x: Cross): ReactElement {
  return (
    <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
      {c.kinds.between} <Num animate value={x.lo} display={fmt.signedNisWhole} /> {c.kinds.and}
      <Num animate value={x.hi} display={fmt.signedNisWhole} />
    </span>
  );
}

/** In a row's figure's place, why it has none: a few words that open the full reason. */
export const noPriceCell = (word: ReactNode): ReactElement => <span className="text-xs text-muted-foreground whitespace-nowrap">{word}</span>;

/**
 * Why the account gives a fund no price, in a few words that open the full reason and its source: the fund's own reason where no account
 * prices it, else the account's, as an account's row says it. `short`: the account's short name.
 */
export function NoPriceWord({ f, bundle, house, short }: { readonly f: FundWay; readonly bundle: IndicesBundle; readonly house: string; readonly short: string }): ReactElement {
  const at = f.byHouse[house];
  if (!at && f.reason) return <FundWhyWord f={f} />;
  const told = whyNoFundAt(bundle, house, [f]);
  const code = at && "reason" in at ? at.reason.code : undefined;
  const word = told.state === "other" && code ? (c.lists.funds.whyCode[code] ?? c.lists.funds.why.other) : c.lists.funds.why[told.state];
  return (
    <NoFundWords told={told} name={noPriceLine(bundle, house, f, short)}>
      {word}
    </NoFundWords>
  );
}
