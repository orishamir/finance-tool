// A fund's row in the index page's fund list (D103, D104): one line, the fund's name and one figure, how much less (or more) it leaves than
// the pair in the receipt. The name is in the entered ink with its pencil where the person typed the fund, and carries words only to tell
// two funds of one name apart, never its tax labels: a fund's labels and facts are in the receipt's fund part. Where the account gives the
// fund no price, why stands in the figure's place. The pair page's fund list (lists.tsx), the list of an index with no fund (no-fund.tsx)
// and the fund panel's preview of the row (custom-entries.tsx) draw their rows from these pieces.
import type { ReactNode } from "react";
import { invest as c } from "../../copy";
import { fmt } from "../../lib/format";
import { shortFundName } from "../../lib/fund-name";
import { dollarBound, hasKinds, kindOf, pairValueFigure, tieShareOf, type FundWay, type IndexRef, type InvestView, type WayPrice } from "../../lib/invest";
import type { IndicesBundle, WorkbenchInputs } from "../../lib/providers";
import { priced } from "../../lib/stretch";
import { differenceOf, type SiteValue } from "../../lib/value";
import { Num, Term, type SheetPart } from "../provenance";
import { HelpMark, MixedName, cx, figureFit } from "../kit";
import { optionClass, reasonText } from "./parts";
import { bestFor, inTieSet, labelsOf, noPriceLine, NoFundWords, tieFundCount, tieFunds, whyNoFundAt, type Pick } from "./pair";
import { pillName } from "./title";

/** A fund's name in the lists: without the index's own name where the fund's name holds it (lib/fund-name); the receipt has it whole. */
export const listName = (view: InvestView, name: string) => shortFundName(name, [pillName(view.index.name), ...(view.index.exposure?.names.he ?? []), ...(view.index.exposure?.names.en ?? []), ...(view.index.custom ? [view.index.custom.name] : [])]);

/** The word on the chosen row, in place of its figure: the receipt's pair's (`invest.shownPair`), in the side's colour. */
export const chosenWord = (chosen: boolean, tone: string) => <span className={cx("text-sm font-semibold whitespace-nowrap", tone)}>{c.shownPair(chosen).row}</span>;

/** A row's figure: a word and the amount, the amount's cell as wide on every row, so the amounts stand in one column; a size down as a
 * typed plan's digits grow (`figureFit`). */
export const figureCell = (word: ReactNode, amount: ReactNode, v: number) => (
  <span className="flex items-baseline justify-end gap-1.5 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
    {word && <span>{word}</span>}
    <span className={cx("min-w-[4.75rem] text-start text-sm text-foreground", figureFit(v))}>{amount}</span>
  </span>
);

/** Why no account prices a fund: a few words, its reason's (`whyCode`) else the general ones, and the full reason they open, else that it cannot be priced. */
export function fundWhy(f: { reason?: FundWay["reason"]; option: FundWay["option"] }): { word: string; parts: SheetPart[] } {
  const word = f.reason ? (c.lists.funds.whyCode[f.reason.code] ?? c.lists.funds.why.other) : c.lists.funds.why.other;
  return { word, parts: [{ text: f.reason ? reasonText(f.reason, optionClass[f.option]) : c.funds.cannot }] };
}

/** `fundWhy`'s words, which open the full reason. */
export function FundWhyWord({ f }: { f: FundWay }) {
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
export type FundInk = { kind: "listed" } | { kind: "typed"; mark: ReactNode } | { kind: "unnamed"; mark: ReactNode };

/** A fund's name in its row, bolder on the chosen row; `sub`: the words that tell it apart from a fund of the same name, and a tie's word. */
export function FundRowName({ name, sub, selected, ink }: { name: string; sub?: string; selected: boolean; ink: FundInk }) {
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
export function apartOf(view: InvestView, bundle: IndicesBundle, funds: readonly FundWay[]): (f: FundWay) => string | null {
  const byName = new Map<string, FundWay[]>();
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

/** Whether the list shows the two kinds apart: an index with a priced fund of each (`hasKinds`) and the dollar's range to set them against. */
export const kindsShown = (view: InvestView, bundle: IndicesBundle): boolean => hasKinds(view) && !!bundle.dollarRange;

/** The funds an account prices, in the list's order: where it shows the two kinds, the unhedged first; in each, by what they leave there. */
export function pricedOrderAt(funds: readonly FundWay[], house: string, kinds: boolean): FundWay[] {
  const rank = (f: FundWay) => (kinds && kindOf(f.rec) === "hedged" ? 1 : 0);
  return funds.filter((f) => priced(f.byHouse[house])).sort((a, b) => rank(a) - rank(b) || (b.byHouse[house] as WayPrice).valueN - (a.byHouse[house] as WayPrice).valueN);
}

/**
 * Whether a fund's row shows its difference over the dollar's range (F-94, `crossOf`) against the pair whose fund is `pickFund` at `house`:
 * where the list shows the two kinds, a fund of the other kind the account prices. A fund in a foreign currency other than its index's
 * (`currencyMismatch`) would move with that currency, not the dollar: it is left out, and a pair whose fund is one gives no range.
 */
export const crossesWith = (kinds: boolean, pickFund: FundWay, house: string) => (f: FundWay): boolean =>
  kinds && !pickFund.currencyMismatch && kindOf(f.rec) !== kindOf(pickFund.rec) && !f.currencyMismatch && priced(f.byHouse[house]);

/** The pair in the receipt as a difference names it, and what it leaves there. */
export interface PickSide {
  key: string;
  value: SiteValue;
}

/** The pair in the receipt's name in a difference's inputs: the receipt's words for it (`invest.shownPair`) and its fund. */
export const pickKeyOf = (chosen: boolean, fundName: string) => c.pair.input(`${c.shownPair(chosen).name}, ${fundName}`, c.pair.colLeft);

/**
 * What a fund leaves against the pair in the receipt, the two as the list writes them (method §13): its word and its order come from it, and a
 * doubt on either (the site's cautious reading of an open tax index) is the difference's (`differenceOf`).
 */
export const gapToPick = (name: string, value: SiteValue, pick: PickSide, today: string, about: string): SiteValue => differenceOf([c.pair.input(name, c.pair.colLeft), value], [pick.key, pick.value], "F-65", { today, about });

/** A priced row's figure: its difference from the pair in the receipt, signed, + or −, not in words. */
export function gapCell(gap: SiteValue) {
  const n = typeof gap.value === "number" ? gap.value : 0;
  return figureCell(null, <Num animate value={gap} display={(v) => (Math.round(v) === 0 ? c.lists.funds.same : fmt.signedNisWhole(v))} />, n);
}

/** A fund of the other kind against the pair in the receipt, over the dollar's range (F-94): each end's difference, and the two figures its sheet opens. */
export interface Cross {
  atLo: number;
  atHi: number;
  lo: SiteValue;
  hi: SiteValue;
}

/**
 * A fund of the other kind against the pair in the receipt: its difference runs over the dollar's range (F-94), from the dollar's fall to its
 * rise; each difference is the fund's pair less the receipt's at the same end of P-02's range. Null where the page runs no dollar range or
 * the receipt's pair has no value at its ends.
 */
export function crossOf(a: { bundle: IndicesBundle; index: IndexRef; plan: WorkbenchInputs; pick: Pick; pickName: string; pickKey: string; today: string; about: string }): ((f: { id: string; name: string }) => Cross | null) | null {
  const range = a.bundle.dollarRange;
  if (!range) return null;
  const bound = { lo: dollarBound(a.bundle, "lo"), hi: dollarBound(a.bundle, "hi") };
  const at = (f: { id: string; name: string }, end: "lo" | "hi") => pairValueFigure({ bundle: a.bundle, index: a.index, plan: a.plan, fundId: f.id, providerId: a.pick.house, fxChange: range[end], about: f.name, dollarChange: bound[end] });
  const pLo = at({ id: a.pick.fund, name: a.pickName }, "lo"), pHi = at({ id: a.pick.fund, name: a.pickName }, "hi");
  if (!pLo || !pHi) return null;
  const gap = (v: SiteValue, name: string, p: SiteValue) => differenceOf([c.pair.input(name, c.pair.colLeft), v], [a.pickKey, p], "F-94", { today: a.today, about: a.about, round: Math.round });
  return (f) => {
    const lo = at(f, "lo"), hi = at(f, "hi");
    return lo && hi ? { atLo: (lo.value as number) - (pLo.value as number), atHi: (hi.value as number) - (pHi.value as number), lo: gap(lo, f.name, pLo), hi: gap(hi, f.name, pHi) } : null;
  };
}

/** A row of the other kind's figure: its difference over the dollar's range, in place of one amount; `why`: on the first such row, a "?" that says what the range is. */
export function crossCell(x: Cross, why: { about: string; range: { lo: number; hi: number } } | null) {
  return (
    <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
      {c.kinds.between} <Num animate value={x.lo} display={fmt.signedNisWhole} /> {c.kinds.and}
      <Num animate value={x.hi} display={fmt.signedNisWhole} />
      {why && (
        <>
          {" "}
          <HelpMark about={why.about} text={`${c.kinds.crossWhy(`${Math.abs(why.range.lo)}%`, `${why.range.hi}%`)}.`} />
        </>
      )}
    </span>
  );
}

/** In a row's figure's place, why it has none: a few words that open the full reason. */
export const noPriceCell = (word: ReactNode) => <span className="text-xs text-muted-foreground whitespace-nowrap">{word}</span>;

/**
 * Why the account gives a fund no price, in a few words that open the full reason and its source: the fund's own reason where no account
 * prices it, else the account's, as an account's row says it. `short`: the account's short name.
 */
export function NoPriceWord({ f, bundle, house, short }: { f: FundWay; bundle: IndicesBundle; house: string; short: string }) {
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
