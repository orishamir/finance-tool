// The index page's two linked lists. Nobody chooses an account or a fund alone: the outcome belongs to the pair. So an account is a stretch
// of what can be left, from what is left with its dearest fund to what is left with its cheapest (lib/stretch), and a fund is a spot
// inside the chosen account's stretch. Every priced pair makes the stretch, and on an index with both kinds only funds of the chosen fund's
// kind (a hedged fund is another holding, D28). The account list: every account, by what is left with its cheapest fund (the column's head says so), each with
// a small copy of the ruler with its own stretch on it; after them one that prices only the other kind, then those that price no fund on
// the index, with why. The fund list: the funds the chosen account prices, in each kind by what they leave there, each by how much less (or
// more) it leaves than the pair in the receipt; the funds it gives no price stay a tap away, in a fold under the list, with why. Each row is one line: a name and one figure. From 1280 px the two lists stand
// either side of a ruler (`StretchChart`), the chosen account's stretch a band on it, every fund a spot in the band joined to its row; below
// that they stand one under the other, and each fund row carries a small copy of the chosen account's stretch with its own spot. What a
// row said beyond this (its standing-order and phone-only prices, a fund's labels and gap from the index) is in the receipt's account
// and fund parts, as labels and short facts under each name: the price list with the day it was collected, a fund typed by hand marked
// as the person's, and a fund's kind, number, document, yield and manager. The page shows no star on the cheapest account, no
// house's full name as a link, no deal's basis, no note that a fund is the same as one bought another way, and no choice of a customer
// group: every house is priced at its general price (D43, D103). What
// holds for the chosen fund alone (no unit price, no spread) is said at the foot of the receipt's fund part, or below 1280 px under the fund
// list's title. A ranked house with a price list carries a
// file icon beside its name that opens its terms (deal-account.tsx, `TermsPopup`): its price list read-only on the plan, with what its
// price leaves out, a standing order's price the figure leaves out first (D41, D56, D106). The person's own deal carries its pencil
// instead; one that still misses a figure says which, on a line under its row. Before any pick the pair is the page's own and is named by
// where it is shown, the receipt (`invest.shownPair`).
import { useMemo, type ReactNode, type RefObject } from "react";
import { invest as c } from "../../copy";
import { isCustomFund } from "../../lib/custom-entries";
import { fmt, joinLead } from "../../lib/format";
import { joinNames } from "../../lib/scope";
import { kindOf, leftWithCost, type FundWay, type InvestView, type Reason, type WayPrice, allFunds } from "../../lib/invest";
import { startsDeal, type IndicesBundle, type WorkbenchInputs } from "../../lib/providers";
import { priced, scaleOf, stretchOf, type Scale, type Stretch } from "../../lib/stretch";
import type { SiteValue } from "../../lib/value";
import { catchesOf, CatchesSaid, ListCatchLines, listCatches, Num, useCatchPlace, type ListLine, type ListRowRef } from "../provenance";
import { AlsoChanged, Button, Disclosure, LabelRow, MixedName, PickList, StackedLists, StretchBar, StretchChart, Tag, cx, type FoldOrder, type ListedRow, type PickRow, type StretchSpot, type StretchTone } from "../kit";
import { AddEntryButton, FundEditMark } from "./custom-entries";
import { AddDealButton, DealEditMark, DealMissing, DeletedLine, NotMovedLines, TermsMark, useDealAccounts, type DealTarget, type DeletedDeal } from "./deal-account";
import { dealIdOf, isDealProviderId } from "../../lib/deal-account/bundle";
import { feeNameOf } from "../../lib/fee-deal/part-words";
import { chosenWord, crossCell, figureCell, fundSubOf, FundRowName, gapCell, gapToPick, listName, noPriceCell, NoPriceWord } from "./fund-row";
import { crossesWith, crossOf, kindRank, kindsShown, pickKeyOf, pricedOrderAt, type Cross, type Pick } from "../../lib/pair-pick";
import { providerName } from "./sections";
import { ANCHOR, FundFoot, fundFootOf, leftOutOf, receiptFigures, receiptSays, verdictOf } from "./receipt";
import { listChipsOf, pairVerdict, pickHalf, whyNoFundAt, NoFundWords, type Moved, type OnPick, type WhyNone } from "./pair";

export interface ListsProps {
  view: InvestView;
  bundle: IndicesBundle;
  /** The plan the lists are priced on (it settles after a slider rests). */
  plan: WorkbenchInputs;
  /** The plan as the sliders stand: the headline follows it at once, as the receipt does. */
  livePlan: WorkbenchInputs;
  today: string;
  pick: Pick;
  /** The person picked this pair (it is in the address); else it is the page's own. */
  chosen: boolean;
  onPick: OnPick;
  /** The tap before changed the other half too: the chosen row of the list tapped says so, with the way back. */
  moved: Moved | null;
  /** From 1280 px: the lists stand either side of the ruler, under the receipt's ticket (`above`), whose total the ruler's point joins. */
  ruler?: boolean;
  above?: RefObject<HTMLElement | null>;
}

/**
 * A list's figure column named at its end; the items' column has no name, since the side's title above already says what they are. Under it,
 * a line for each catch more than half the rows carry (`listCatches`), each saying where it holds (`accountsWhere`) and what the catch says
 * first; a catch that sets some rows apart is on each of those rows, never on the head.
 */
export function Head({ figure, lead, lines = [] }: { figure: string; lead?: ReactNode; lines?: readonly ListLine[] }) {
  // `lead`: a heading on the head's own row, at its start, level with the figure's name
  return (
    <>
      <span className={cx("col-span-full flex gap-3", lead ? "items-center justify-between" : "items-end justify-end")}>
        {lead}
        <span className="text-end whitespace-nowrap">{figure}</span>
      </span>
      <ListCatchLines lines={lines} name={figure} where={accountsWhere} />
    </>
  );
}

/**
 * Where a list line holds in an account list (`ListCatchLines`), never naming the chosen account, which the receipt speaks for, and never
 * covering it where it does not carry the catch (`outside`: "בשאר החשבונות"): every account; every account of one kind of house or of some
 * kinds, and no other ("בבנקים"), where the chosen one is of none of them or carries it; those kinds but up to three of their accounts
 * ("בבנקים חוץ מיהב"); every account but up to three, by name; up to three
 * accounts, by name; else most accounts, whose names its sheet says. `lead`: the same at the head of its sheet, the names where the line
 * gives none.
 */
export function accountsWhere(line: ListLine): { words: string; lead: string } {
  const { holds, except, outside } = line;
  const said = (words: string) => ({ words, lead: `${words}.` });
  if (except.length === 0) return said(outside ? c.lists.accounts.lineOthers : c.lists.accounts.lineAll);
  const kinds = [...new Set(holds.map((r) => r.group ?? ""))];
  const kindWords = kinds.map((k) => c.lists.accounts.lineIn[k]);
  const kindFits = kinds.every((k) => k && except.every((r) => r.group !== k) && outside?.group !== k);
  if (kindFits && kindWords.every((w): w is string => !!w)) return said(joinNames(kindWords));
  const names = (rows: readonly ListRowRef[]) => joinNames(rows.map((r) => r.name));
  // the kinds it holds for, but up to three of their accounts, by name ("בבנקים חוץ מיהב")
  const inKinds = except.filter((r) => kinds.includes(r.group ?? ""));
  const [firstIn0] = inKinds;
  const otherKind = [...except, ...(outside ? [outside] : [])].some((r) => !kinds.includes(r.group ?? ""));
  if (firstIn0 && otherKind && inKinds.length <= 3 && kinds.every((k) => k && outside?.group !== k) && kindWords.every((w): w is string => !!w))
    return said(`${joinNames(kindWords)} ${c.lists.accounts.lineInExcept} ${joinLead("מ־", firstIn0.name)}${names(inKinds)}`);
  const [firstOut] = except;
  if (firstOut && except.length <= 3) return said(`${outside ? c.lists.accounts.lineOthersExcept : c.lists.accounts.lineExcept} ${joinLead("מ־", firstOut.name)}${names(except)}`);
  const [firstIn] = holds;
  const at = firstIn ? `${joinLead(c.lists.accounts.lineAt, firstIn.name)}${names(holds)}` : "";
  if (firstIn && holds.length <= 3) return said(at);
  return { words: c.lists.accounts.lineMost, lead: `${at}.` };
}

/** A side's heading: its title with its colour and count. */
export function SideHead({ swatch, title, count }: { swatch: string; title: string; count: number }) {
  return (
    <h3 className="flex items-center gap-2 text-lg font-semibold">
      <span aria-hidden="true" className={cx("inline-block size-[0.6875rem] shrink-0 rounded-[3px]", swatch)} />
      {title}
      <Tag className="tabular-nums">{count}</Tag>
    </h3>
  );
}

/** A line under a row (what a deal still misses, a tap's way back), across the row. */
const underRow = (node: ReactNode) => <span className="col-span-full pt-0.5 pb-1">{node}</span>;

/** An account's name in a list: in the entered ink where it is the person's, bolder on the chosen row, and its mark beside it (`children`). */
export function AccountName({ view, p, selected, children }: { view: InvestView; p: InvestView["providers"][number]; selected: boolean; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className={cx("min-w-0 text-sm", selected ? "font-semibold" : "font-medium", (p.id === view.yourBroker || p.custom) && "text-entered")}>{p.short}</span>
      {children}
    </span>
  );
}

/** Beside a ranked account's name: the person's own deal's pencil that edits it; a house's file icon that opens its terms, where its latest
 *  price list fills a deal (`startsDeal`), what its price leaves out among them (D106). */
export function AccountMark({ bundle, p }: { bundle: IndicesBundle; p: InvestView["providers"][number] }) {
  if (p.custom) return <DealEditMark id={p.id} />;
  return bundle.snapshots.some((s) => s.id === p.id && startsDeal(s)) ? <TermsMark id={p.id} house={p.short} /> : null;
}

/**
 * The accounts the list prices no fund at, in its order: one that prices a fund of another kind first, then by why as the row's words say
 * it ("not possible there", `notSold`, after the rest), then by name.
 */
export function unpricedOrder<T>(houses: readonly T[], of: (h: T) => { pricesAny: boolean; notSold: boolean; short: string }): T[] {
  return [...houses].sort((x, y) => {
    const a = of(x), b = of(y);
    return Number(!a.pricesAny) - Number(!b.pricesAny) || Number(a.notSold) - Number(b.notSold) || a.short.localeCompare(b.short, "he");
  });
}

/**
 * The row of an account the list ranks no fund at: muted, why in the pair page's words, which open the rule the record names or the
 * record's own reasons with their documents (D104, D105), the words in the reason's own order, so they never differ from the card they
 * open. The person's deal waiting for a price (D1, `reason`'s "deal-unpriced") names the fee it waits for under it, in a dashed card, in
 * place of a reason to tap, and a tap on it, as on its "להשלים", opens the deal on that fee. `pick`: what a tap on any other row does;
 * null where nothing can be chosen with it. `tail`: the list's further columns, empty on this row.
 */
export function unpricedAccountRow({ view, p, told, reason, pick, openDeal, tail }: {
  view: InvestView;
  p: InvestView["providers"][number];
  told: WhyNone;
  reason: Reason | null | undefined;
  pick: (() => void) | null;
  openDeal: ((t: DealTarget) => void) | undefined;
  tail?: ReactNode;
}): PickRow {
  const waits = isDealProviderId(p.id) && reason?.code === "deal-unpriced" ? reason.missing : null;
  const waitingId = waits ? dealIdOf(p.id) : null;
  return {
    key: p.id,
    selected: false,
    muted: true,
    ...(waits ? { dashed: true } : {}),
    ...(!pick && !waitingId ? { disabled: true } : {}),
    onSelect: waitingId && waits ? () => openDeal?.({ dealId: waitingId, fee: waits.fee }) : (pick ?? (() => undefined)),
    cells: (
      <>
        <AccountName view={view} p={p} selected={false}>
          {p.custom && <DealEditMark id={p.id} complete missing={waits} />}
        </AccountName>
        {waits ? (
          <span aria-hidden="true" />
        ) : (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            <NoFundWords told={told} name={c.pair.noPriceAt.other(p.short)}>
              {c.pair.noFund[told.state]}
            </NoFundWords>
          </span>
        )}
        {tail}
        {waitingId && waits && underRow(<DealMissing id={p.id} missing={waits} />)}
      </>
    ),
  };
}

/** A deal just deleted from the popup is said where its row stood: over the row now at its place, or after the `ranked` rows. */
export function withDeletedLine<R extends ListedRow>(rows: readonly R[], deleted: DeletedDeal | null | undefined, ranked: number): (R | PickRow)[] {
  const out: (R | PickRow)[] = [...rows];
  if (!deleted) return out;
  const at = Math.min(deleted.at ?? ranked, out.length);
  const line = <DeletedLine name={deleted.name} />;
  if (at < out.length) out[at] = { ...out[at]!, heading: line };
  else out.push({ key: "deleted-deal", selected: false, disabled: true, onSelect: () => undefined, cells: <span className="col-span-full">{line}</span> });
  return out;
}

/** Under the account list: the accounts typed before deals that are not in it, with why, and the way to enter terms of one's own. */
export function AccountsFoot() {
  return (
    <div className="flex flex-col gap-3">
      <NotMovedLines />
      <AddDealButton />
    </div>
  );
}

/**
 * "חזרה ל…" under a row: the pick goes back, and the line with its button goes with it; the focus goes to the list's chosen row, the pick
 * put back, once the page has drawn it (two frames: the address changes, then the list), unless something else has taken it meanwhile.
 */
function backAndFocus(button: HTMLElement, back: () => void) {
  const list = button.closest<HTMLElement>("[role=radiogroup]");
  back();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.isConnected) return;
      list?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    }),
  );
}

export function PairLists(props: ListsProps) {
  const { view, bundle, plan, livePlan, today, pick, chosen, onPick, moved, ruler = false, above } = props;
  const dealApi = useDealAccounts();
  const placeAt = useCatchPlace();
  const sp = c.shownPair(chosen);
  const funds = allFunds(view);
  const kinds = kindsShown(view, bundle);
  const range = bundle.dollarRange;
  const fund = funds.find((f) => f.rec.id === pick.fund);
  const pickName = fund?.name ?? pick.fund;
  const pickKey = pickKeyOf(chosen, pickName);
  const mine = fund ? kindOf(fund.rec) : "unhedged";
  // a row of the other kind: its difference from the pick runs over the dollar's range (`crossOf`, F-94; which rows, `crossesWith`)
  const cross = useMemo(() => {
    const out = new Map<string, Cross>();
    if (!fund) return out;
    const crosses = crossesWith(kinds, fund, pick.house);
    const at = crossOf({ bundle, index: view.index, plan, pick: { house: pick.house, fund: pick.fund }, pickName, pickKey, today, about: sp.diffAbout });
    if (!at) return out;
    for (const f of funds) {
      if (!crosses(f)) continue;
      const x = at({ id: f.rec.id, name: f.name });
      if (x) out.set(f.rec.id, x);
    }
    return out;
  }, [kinds, bundle, view, plan, pick.fund, pick.house, pickName, pickKey, today, sp.diffAbout]); // `funds` and `fund` are left out: they are the view's
  const house = providerName(view, pick.house);
  const selAt = fund?.byHouse[pick.house];
  if (!fund || !house || !priced(selAt)) return null;

  // ---------------------------------------------------------------- the stretches and the scale
  // on an index with both kinds, only the chosen fund's kind sets a stretch: a hedged fund is another holding (D28, `opensOn`)
  const kindFunds = kinds ? funds.filter((f) => kindOf(f.rec) === mine) : funds;
  const providers = view.providers;
  const stretches = new Map<string, Stretch | null>(providers.map((p) => [p.id, stretchOf(kindFunds, p.id)]));
  // the funds' stretch: the account the receipt prices
  const pickStretch = stretchOf(kindFunds, pick.house);
  const point = selAt.valueN;
  // the scale over every stretch; with none (no account ranks a fund of the kind), the values shown
  const scale: Scale = scaleOf([...stretches.values(), pickStretch].filter((s): s is Stretch => !!s)) ?? {
    lo: Math.min(point, ...kindFunds.flatMap((f) => providers.map((p) => f.byHouse[p.id]).filter(priced).map((a) => a.valueN))),
    hi: Math.max(point, ...kindFunds.flatMap((f) => providers.map((p) => f.byHouse[p.id]).filter(priced).map((a) => a.valueN))),
  };
  const short = house.short;
  const shortOf = (id: string) => providerName(view, id)?.short ?? id;

  // ---------------------------------------------------------------- the accounts
  const pricedHouses = providers.filter((p) => stretches.get(p.id)).sort((a, b) => stretches.get(b.id)!.best - stretches.get(a.id)!.best || a.short.localeCompare(b.short, "he"));
  const pricesAny = (id: string) => funds.some((f) => priced(f.byHouse[id]));
  // why a house prices no fund the list ranks: a house with no price for any fund on the index says it over every kind of fund on the index,
  // not only the chosen fund's kind ("instead of the ? just have the label be clickable for information and source", 2026-11-12)
  const toldAt = (p: (typeof providers)[number]) => (!pricesAny(p.id) && !p.custom ? whyNoFundAt(bundle, p.id, funds) : null) ?? whyNoFundAt(bundle, p.id, [fund]);
  // after the ranked accounts: one that prices only the other kind, then one that prices no fund on the index, each with why
  const unpricedHouses = unpricedOrder(
    providers.filter((p) => !stretches.get(p.id)).map((p) => ({ p, told: toldAt(p) })),
    ({ p, told }) => ({ pricesAny: pricesAny(p.id), notSold: told.state === "notSold", short: p.short }),
  );
  const movedHere = (half: "fund" | "house") =>
    moved?.back && moved.half === half
      ? underRow(
          <span className="block text-xs">
            <AlsoChanged stack what={half === "fund" ? c.pair.movedFund : c.pair.movedHouse(shortOf(moved.at.house))} back={c.pair.moveBackTo(shortOf(moved.prev.house))} onBack={(e) => moved.back && backAndFocus(e.currentTarget, moved.back)} />
          </span>,
        )
      : null;
  const accountRows: PickRow[] = [
    ...pricedHouses.map((p): PickRow => {
      const s = stretches.get(p.id)!;
      const selected = p.id === pick.house;
      const best = funds.find((f) => f.rec.id === s.bestFund)!.byHouse[p.id];
      return {
        key: p.id,
        selected,
        onSelect: () => pickHalf(view, pick, { house: p.id }, onPick),
        cells: (
          <>
            <AccountName view={view} p={p} selected={selected}>
              <AccountMark bundle={bundle} p={p} />
            </AccountName>
            {selected ? chosenWord(chosen, "text-chart-by-account") : figureCell(null, priced(best) && <Num animate value={leftWithCost(best)} name={c.lists.accounts.rowName(p.short, listName(view, funds.find((f) => f.rec.id === s.bestFund)?.name ?? s.bestFund))} />, s.best)}
            <StretchBar scale={scale} best={s.best} worst={s.worst} className="h-6 max-xl:h-8" />
            {selected && movedHere("fund")}
          </>
        ),
      };
    }),
    ...unpricedHouses.map(({ p, told }): PickRow => {
      // a house with no price for any fund on the index has nothing to show as a pair: its row stays, with the reason, and is never chosen;
      // one that prices only the other kind is picked with a fund it prices
      const none = !pricesAny(p.id);
      const at = fund.byHouse[p.id];
      return unpricedAccountRow({ view, p, told, reason: at && "reason" in at ? at.reason : undefined, pick: none ? null : () => pickHalf(view, pick, { house: p.id }, onPick), openDeal: dealApi?.open, tail: <span aria-hidden="true" className="w-[9px]" /> });
    }),
  ];
  // where the rows' catches are said (`listCatches`): what the receipt above says of the chosen pair is the chosen row's, said there and
  // not again over the lists; a catch more than half the rows carry is a line under the head saying where it holds, or nothing where the
  // receipt says it; one that sets some rows apart stays on each of them
  const verdict = pairVerdict(view, bundle, livePlan, pick, chosen);
  const receiptSaid = verdict.pc ? receiptSays(receiptFigures(verdict.pc, verdict.taxName, today, leftOutOf(view, bundle, pick)), placeAt(false)).all : [];
  const headLeft = ruler ? null : verdict.pc?.left;
  const place = placeAt(false);
  const rowCatches = (p: (typeof providers)[number]) => {
    if (p.id === pick.house) return receiptSaid;
    const s = stretches.get(p.id);
    const best = s ? funds.find((f) => f.rec.id === s.bestFund)?.byHouse[p.id] : undefined;
    return priced(best) ? catchesOf(place.onPage(leftWithCost(best)), place) : null;
  };
  const rowsSaid = listCatches([...pricedHouses.map((p) => ({ name: p.short, group: p.providerClass, catches: rowCatches(p), mark: p.id !== pick.house })), ...unpricedHouses.map(({ p }) => ({ name: p.short, group: p.providerClass, catches: null }))], receiptSaid);

  // ---------------------------------------------------------------- the funds
  // what a fund's name says beside it: what tells it from a fund of the same name, and before any pick whether it is one of the tied (`fundSubOf`)
  const subOf = fundSubOf(view, bundle, funds, pick, chosen);
  const rankOf = kindRank(kinds);
  // each kind: the funds by what is left (`HouseRow.entries`'s order)
  const pricedAt = (house: string) => pricedOrderAt(funds, house, kinds);
  const pricedFunds = pricedAt(pick.house);
  // every order the fund list can take, one per account: a phone's fold holds the tallest rows of any of them, so a pick of an account
  // moves nothing below the list
  // the row that opens a group: the hedged kind's first
  const groupStarts = (fs: FundWay[]) => new Set(fs.filter((f, i) => { const prev = fs[i - 1]; return kinds && kindOf(f.rec) === "hedged" && (!prev || kindOf(prev.rec) !== "hedged"); }).map((f) => f.rec.id));
  // the chosen account is the person's deal with no price for buying abroad (E): its funds bought abroad, priced at every other account, fold into one line that says so and opens the deal on its buy-and-sell block
  const abroadLacks = isDealProviderId(pick.house) ? (dealApi?.abroadLacks(pick.house) ?? null) : null;
  const abroadFolded = abroadLacks ? funds.filter((f) => f.option === "abroad" && !priced(f.byHouse[pick.house])) : [];
  // the funds an account gives no price stand in the list like the rest, grey, each kind's after its priced funds, with why in the
  // figure's place (founder, 2026-11-28: no fold of their own)
  const unpricedAt = (house: string) => funds.filter((f) => !priced(f.byHouse[house]) && !(house === pick.house && abroadFolded.includes(f)));
  const listAt = (house: string) => {
    const p = pricedAt(house);
    const u = unpricedAt(house);
    return [0, 1].flatMap((k) => [...p.filter((f) => rankOf(f) === k), ...u.filter((f) => rankOf(f) === k)]);
  };
  const orders: FoldOrder[] = [...new Set([...pricedHouses.map((p) => p.id), pick.house])].map((h) => {
    const fs = listAt(h);
    return { keys: fs.map((f) => f.rec.id), headings: groupStarts(fs), choosable: new Set(pricedAt(h).map((f) => f.rec.id)), keep: new Set(fs.filter((f) => isCustomFund(f.rec)).map((f) => f.rec.id)) };
  });
  const cur = view.index.exposure?.currency ?? "USD";
  const names = view.index.exposure?.other_currencies === true ? c.kinds.nameMany(c.currencies[cur] ?? cur) : c.kinds.name;
  // what the difference of a fund of the other kind runs over (F-94): a line at the head of those funds, the hedged group's, or, where the
  // pick is hedged and the other kind's funds come first with no head of their own, under the list's title
  const crossLine = range && cross.size > 0 ? c.kinds.crossLine(`${Math.abs(range.lo)}%`, `${range.hi}%`) : null;
  const crossesHedged = mine === "unhedged";
  const hedgedHeading = (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <span aria-hidden="true" className="inline-block size-2 rounded-full bg-chart-kind-hedged" />
        {names.hedged}
      </span>
      {crossesHedged && crossLine && <span className="text-xs text-muted-foreground">{crossLine}</span>}
    </span>
  );
  const listed = listAt(pick.house);
  const starts = groupStarts(listed);
  const headingOf = (id: string) => (starts.has(id) ? hedgedHeading : null);
  // a fund the person typed: its name in the entered ink and, beside it, the pencil that opens its panel, as a deal's row in the account list
  const fundName = (f: FundWay, selected: boolean) => (
    <FundRowName name={listName(view, f.name)} sub={subOf(f)} selected={selected} ink={isCustomFund(f.rec) ? { kind: "typed", mark: <FundEditMark id={f.rec.id} /> } : { kind: "listed" }} />
  );
  const pickSide = { key: pickKey, value: selAt.value };
  // each ranked fund's spot in the chosen account's stretch: its pair's value, or, for a fund of the other kind, where its difference from the
  // pair in the receipt runs over the dollar's range (a segment, held inside the scale's ends)
  const spots: Record<string, StretchSpot> = {};
  // a hedged fund's spot, line and dot in the hedged kind's colour (the dollar charts' and the group head's), on an index with both kinds
  const tones: Record<string, StretchTone> = {};
  for (const f of pricedFunds) {
    const x = cross.get(f.rec.id);
    spots[f.rec.id] = x ? [point + x.atLo, point + x.atHi] : (f.byHouse[pick.house] as WayPrice).valueN;
    if (kinds && kindOf(f.rec) === "hedged") tones[f.rec.id] = "hedged";
  }
  const dotTone = { fund: { ring: "ring-chart-by-fund", fill: "bg-chart-by-fund" }, hedged: { ring: "ring-chart-kind-hedged", fill: "bg-chart-kind-hedged" } } satisfies Record<StretchTone, { ring: string; fill: string }>;
  const pricedRow = (f: FundWay): PickRow => {
    const at = f.byHouse[pick.house] as WayPrice;
    const selected = f.rec.id === pick.fund;
    const x = cross.get(f.rec.id);
    const figure = selected
      ? chosenWord(chosen, "text-chart-by-fund")
      : x && range
        ? // what the range is, said at the head of those rows (`crossLine`)
          crossCell(x)
        : // its difference signed, + or −, not in words (founder, 2026-11-25)
          gapCell(gapToPick(f.name, at.value, pickSide, today, sp.diffAbout));
    const typed = isCustomFund(f.rec);
    return {
      key: f.rec.id,
      // the fold counts funds: the same fund in Tel Aviv and abroad is a row each and one fund
      countAs: f.rec.identifiers?.isin ?? f.rec.id,
      ...(typed ? { keep: true } : {}),
      ...(headingOf(f.rec.id) ? { heading: headingOf(f.rec.id) } : {}),
      selected,
      onSelect: () => pickHalf(view, pick, { fund: f.rec.id }, onPick),
      cells: (
        <>
          {ruler && (spots[f.rec.id] !== undefined ? <span data-spot-dot="" aria-hidden="true" className={cx("size-[7px] rounded-full ring-[1.5px] ring-inset", dotTone[tones[f.rec.id] ?? "fund"].ring, selected && dotTone[tones[f.rec.id] ?? "fund"].fill)} /> : <span aria-hidden="true" className="size-[7px]" />)}
          {fundName(f, selected)}
          {figure}
          {!ruler && <StretchBar scale={scale} best={pickStretch?.best ?? null} worst={pickStretch?.worst ?? null} {...(spots[f.rec.id] !== undefined ? { spot: spots[f.rec.id] } : {})} spotTone={tones[f.rec.id] ?? "fund"} className="h-8" />}
          {selected && movedHere("house")}
        </>
      ),
    };
  };
  // a fund the chosen account gives no price: grey, why in a few words in the figure's place (`NoPriceWord`)
  const greyRow = (f: FundWay): PickRow => ({
    key: f.rec.id,
    countAs: f.rec.identifiers?.isin ?? f.rec.id,
    ...(isCustomFund(f.rec) ? { keep: true } : {}),
    ...(headingOf(f.rec.id) ? { heading: headingOf(f.rec.id) } : {}),
    selected: false,
    muted: true,
    // a fund no account prices is shown and never chosen; one another account prices is chosen with that account
    disabled: !f.byHouse[pick.house] && !!f.reason,
    onSelect: () => pickHalf(view, pick, { fund: f.rec.id }, onPick),
    cells: (
      <>
        {ruler && <span aria-hidden="true" className="size-[7px]" />}
        {fundName(f, false)}
        {noPriceCell(<NoPriceWord f={f} bundle={bundle} house={pick.house} short={short} />)}
        {!ruler && <span aria-hidden="true" />}
      </>
    ),
  });
  const fundRows: PickRow[] = listed.map((f) => (priced(f.byHouse[pick.house]) ? pricedRow(f) : greyRow(f)));

  const dealId = isDealProviderId(pick.house) ? dealIdOf(pick.house) : null;
  const abroadLine =
    abroadLacks && abroadFolded.length > 0 && dealId ? (
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
          {abroadLacks.kind === "trade" ? c.dealAccount.abroad.fold : c.dealAccount.abroad.foldCase(feeNameOf(abroadLacks.kind, abroadLacks.name))}
          <Button variant="inline" bold onClick={() => dealApi!.open({ dealId, fee: abroadLacks.fee })}>
            {c.dealAccount.abroad.foldAdd}
          </Button>
        </p>
        <Disclosure label={c.dealAccount.abroad.foldCount(abroadFolded.length)} look="link" summaryClassName="text-sm">
          <ul className="flex flex-col gap-1 text-sm">
            {abroadFolded.map((f) => (
              <li key={f.rec.id}>{fundName(f, false)}</li>
            ))}
          </ul>
        </Disclosure>
      </div>
    ) : null;

  // ---------------------------------------------------------------- the two sides
  const columnsAcc = "minmax(0,1fr) auto auto";
  const columnsFund = ruler ? "auto minmax(0,1fr) auto" : "minmax(0,1fr) auto auto";
  const accountsHead = (
    <SideHead
      swatch="bg-chart-by-account"
      title={c.lists.accounts.title}
      count={providers.length}
    />
  );
  // below 1280 px the receipt's fund part is a sheet: what holds for the chosen fund stands under the fund list's title instead
  const fundsHead = (
    <div className="flex flex-col gap-1">
      <SideHead swatch="bg-chart-by-fund" title={c.lists.funds.title} count={funds.length} />
      {!ruler && <FundFoot lines={fundFootOf(view, fund)} />}
      {!crossesHedged && crossLine && <p className="text-xs text-muted-foreground">{crossLine}</p>}
    </div>
  );
  const accountsList = (
    <div>
      <CatchesSaid catches={rowsSaid.hidden}>
        <PickList
          look="line"
          tone="account"
          label={c.pair.listLabelAccounts}
          anchor={ANCHOR.accounts}
          columns={columnsAcc}
          head={<Head figure={c.lists.accounts.head} lines={rowsSaid.lines} />}
          rows={withDeletedLine(accountRows, dealApi?.deleted, pricedHouses.length)}
        />
      </CatchesSaid>
    </div>
  );
  const fundsList = (
    <div>
      <PickList
        look="line"
        tone="fund"
        label={c.pair.listLabelFunds}
        anchor={ANCHOR.funds}
        columns={columnsFund}
        phoneLimit={ruler ? undefined : 6}
        orders={orders}
        more={c.pair.moreFunds}
        rows={fundRows}
      />
    </div>
  );
  const fundsFoot = (
    <div className="flex flex-col gap-3">
      <LabelRow labels={listChipsOf(view, bundle)} lead={c.lists.funds.allCarry} />
      {abroadLine}
      <AddEntryButton none={funds.length === 0} />
    </div>
  );
  // what moves the rows: the picks, the plan the lists are sorted on, the index, the lists' sizes and the fold under the funds
  const watch = [view.index.id, pick.house, pick.fund, plan.amountNow, plan.monthly, plan.years, plan.grossReturn, plan.inflation, providers.length, funds.length, moved?.back ? 1 : 0].join("|");

  if (ruler)
    return (
      <StretchChart
        startHead={accountsHead}
        startList={accountsList}
        startFoot={<AccountsFoot />}
        endHead={fundsHead}
        endList={fundsList}
        endFoot={fundsFoot}
        startAnchor={ANCHOR.accounts}
        endAnchor={ANCHOR.funds}
        scale={scale}
        band={pickStretch ? { best: pickStretch.best, worst: pickStretch.worst } : null}
        point={point}
        spots={spots}
        tones={tones}
        chosenStart={pick.house}
        chosenEnd={pick.fund}
        {...(above ? { above } : {})}
        tick={fmt.compactNisAxis}
        watch={watch}
      />
    );
  // the receipt's stub is the way back up from the stacked lists; the line over them is the chosen pair's, which the receipt says
  return (
    <StackedLists
        top={<CatchesSaid catches={receiptSaid}><ListsHead view={view} bundle={bundle} livePlan={livePlan} pick={pick} chosen={chosen} left={headLeft} /></CatchesSaid>}
        startHead={accountsHead}
        startList={accountsList}
        startFoot={<AccountsFoot />}
        endHead={fundsHead}
        endList={fundsList}
        endFoot={fundsFoot}
      />
  );
}

/** Over the lists below 1280 px, where the receipt stands above them: what the page says of the chosen pair and what it leaves. */
function ListsHead({ view, bundle, livePlan, pick, chosen, left }: { view: InvestView; bundle: IndicesBundle; livePlan: WorkbenchInputs; pick: Pick; chosen: boolean; /** What the pair leaves, as the lists' catches count it. */ left: SiteValue | null | undefined }) {
  const v = pairVerdict(view, bundle, livePlan, pick, chosen);
  if (!v.pc || !left) return null;
  const { words } = verdictOf(v, chosen);
  const fund = allFunds(view).find((f) => f.rec.id === pick.fund);
  return (
    <div className="-mb-4 flex flex-col gap-1.5">
      <p className="text-xs font-medium text-primary">{c.lists.kicker}</p>
      <h2 className="text-xl font-semibold leading-snug">
        {words}: <MixedName>{v.nameOf(pick)}</MixedName>, <MixedName>{fund ? listName(view, fund.name) : pick.fund}</MixedName> · <Num value={left} />
      </h2>
    </div>
  );
}
