// The stairs (drawing A of 8dd1f013:research/specs/2026-11-01-indices-general/stairs.html): from one account and one fund, which
// single change leaves more at the end and by how much, taken one step at a time. The last tab of the page's "לפני שמחליטים", reading the
// same view: the start is the person's pick; every figure is the engine's (`buildInvest` for the rows, `pairCosts` for the stairs shown
// only), every difference a computation of F-91. The selection logic is `lib/stairs.ts`; the chart and the rows are the kit's.
import { memo, useMemo, useState, type ReactNode, type ReactElement } from "react";
import { invest as c } from "../../copy";
import { fmt } from "../../lib/format";
import { fundLabels, isHedgeLabel } from "../../lib/labels";
import { pairCosts, rulesRate, type FundWay, type InvestView, type ProviderInfo, type WayPrice, allFunds } from "../../lib/invest";
import type { IndicesBundle, WorkbenchInputs } from "../../lib/providers";
import { LANES, byGain, chainOf, gridOf, middleStart, rowsAt, unitOf, yScale, type Lane, type Pos, type Row, type Stair, type Taken } from "../../lib/stairs";
import { computed, differenceOf, restated, type SiteValue } from "../../lib/value";
import { receiptAmounts, type ReceiptAmounts } from "../../lib/receipt";
import { Num, type SheetPart } from "../provenance";
import { Button, MixedName, LongestCase, PanelHead, useHeldHeight, DiffFigure, DiffHead, DiffRow, GreyLine, LabelRow, STAIRS_SLOTS, STAIR_SWATCH, StairsChart, stairsSlots, StairsSteps, StairsTable, cx, type StairColumn, type StairHue, type StairStep } from "../kit";
import { LONGEST_AMOUNT, LONGEST_LEFT, NoFundWords, whole, whyNoFundAt } from "./pair";
import { ProviderLink, providerName } from "./sections";
import { defined } from "@finance-tool/schema";

const NONE: Taken[] = [];
const hueOf = (lane: Lane | null): StairHue => lane ?? "start";

/** The parts of F-91 a stair shows, in the table's order: the account's fees, what the cash waiting for a whole unit did (F-109), the fund's part and the state's. */
const PARTS = ["account", "waiting", "fund", "tax"] as const;
type Part = 0 | 1 | 2 | 3;

/** One stair with the costs it takes, as the stairs show them. */
interface Level {
  readonly stair: Stair;
  readonly fundName: string;
  readonly house: ProviderInfo;
  readonly left: SiteValue;
  /** The account's fees (F-91), as the receipt writes them. */
  readonly account: SiteValue;
  /** In whole units, what the cash waiting for a unit did against the fund (F-109): not a fee, so apart from `account`; null where the house buys by amount, where it is 0. */
  readonly waiting: SiteValue | null;
  /** The fund's and the state's parts (F-91); null where the way's cost could not be split by who takes it (`pairCosts` gave none): the cell says so, never a 0. */
  readonly fund: SiteValue | null;
  readonly tax: SiteValue | null;
  /** The four parts in whole shekels as the pair's receipt writes them (`receiptAmounts`), adding up to what the index added less what is
   *  left; null where the way's cost could not be split. */
  readonly whole: readonly [number, number, number, number] | null;
  /** The four parts less the stair before's, each the difference of the two whole figures, so a row adds up from the start's figure to the
   *  result's and a column to minus the difference in what is left (F-91); null for the start, and where this stair or the one before has no
   *  split. */
  dParts: readonly [number, number, number, number] | null;
}

/** A level's own part as the table writes it: its receipt's whole shekels, so the differences beside it add up to it; the figure's own
 *  rounding where the pair has no split. */
const wholeShown = (l: Level, k: Part): ((n: number) => string) => (n) => fmt.nisWhole(l.whole ? l.whole[k] : n);

/** A pair's four parts in whole shekels, in `PARTS` order, as its receipt writes them. */
const wholeOf = (r: ReceiptAmounts): readonly [number, number, number, number] => [r.account, r.waiting, r.fund, r.tax];

/** The status line's jump to the top pair: one element for the line and its unseen cases, which must wrap as it does. */
function JumpLink({ children, onClick }: { readonly children: ReactNode; readonly onClick?: () => void }): ReactElement {
  return (
    <Button variant="inline" onClick={onClick} tabIndex={onClick ? undefined : -1}>
      {children}
    </Button>
  );
}

/** The stairs from the start, with what the person did on them: read whether or not their panel is open (its tab's answer is what the steps
 * add up to), and kept while another tab is open. Null where there are no stairs to draw. */
export function useStairs({ view, bundle, plan, startHouse, startFund, example }: { readonly view: InvestView | null; readonly bundle: IndicesBundle; readonly plan: WorkbenchInputs; readonly startHouse: string | null; readonly startFund: string | null; /** Nothing is picked: the start is the page's example, never called "now". */ readonly example: boolean }) {
  const today = bundle.today;
  const t = c.stairs;
  const g = useMemo(() => (view ? gridOf(view, bundle.snapshots) : null), [view, bundle.snapshots]);
  const ways = useMemo(() => new Map<string, FundWay>(view ? allFunds(view).map((f) => [f.rec.id, f]) : []), [view]);
  const base: Pos | null = useMemo(() => (!g ? null : startHouse !== null && startHouse !== "" && startFund !== null && startFund !== "" && g.cell(startHouse, startFund) ? { a: startHouse, f: startFund } : middleStart(g)), [g, startHouse, startFund]);
  const baseKey = base && view ? `${view.index.id}|${base.a}|${base.f}` : "";
  // what the person did on these stairs: it ends when the start (their pick) or the index changes
  const [done, setDone] = useState<{ readonly key: string; readonly start: Pos | null; readonly taken: Taken[] }>({ key: "", start: null, taken: [] });
  const current = useMemo(() => (done.key === baseKey ? done : { key: baseKey, start: null, taken: NONE }), [done, baseKey]);
  const start = current.start ?? base;
  // where the person stands is the page's example until they take a step or jump: it is not called "now"
  const atExample = example && current.start === null && current.taken.length === 0;
  const chain = useMemo(() => (g && start ? (chainOf(g, { start, taken: current.taken }) ?? (base && base !== start ? chainOf(g, { start: base, taken: [] }) : null)) : null), [g, start, current.taken, base]);
  const nameOfFund = (id: string): string => ways.get(id)?.name ?? id;
  const house = (id: string) => providerName(view!, id)!;

  // the stairs on screen are the only pairs priced for their costs
  const chainKey = chain ? chain.chain.map((s) => `${s.pos.a}|${s.pos.f}`).join(",") : "";
  const levels: readonly Level[] = useMemo(() => {
    if (!chain || !view) return [];
    const out: Level[] = [];
    chain.chain.forEach((stair, i) => {
      const p = ways.get(stair.pos.f)?.byHouse[stair.pos.a];
      if (!p || !("valueN" in p)) return;
      const pc = pairCosts({ bundle, index: view.index, plan, fundId: stair.pos.f, providerId: stair.pos.a });
      const fundName = nameOfFund(stair.pos.f);
      const level: Level = {
        stair,
        fundName,
        house: house(stair.pos.a),
        left: p.value,
        account: { ...p.cost, about: `${t.table.accountCost}: ${fundName}, ${house(stair.pos.a).short}` },
        waiting: pc?.waiting ?? null,
        fund: pc?.fund ?? null,
        tax: pc?.tax ?? null,
        whole: pc ? wholeOf(receiptAmounts(pc)) : null,
        dParts: null,
      };
      const prev = out[i - 1];
      if (prev?.whole && level.whole) {
        // the difference of the figures as each pair's receipt writes them: the start's figure and these differences add up to the result's
        const [now, before] = [level.whole, prev.whole];
        level.dParts = [now[0] - before[0], now[1] - before[1], now[2] - before[2], now[3] - before[3]];
      }
      out.push(level);
    });
    return out;
  }, [chainKey, bundle, view?.index, plan, ways, today]);

  // one object while nothing it holds changes (a slider's move before the plan rests), so the panel (`memo`) is not drawn again
  return useMemo(() => {
    if (!view || !g || !chain || levels.length === 0 || levels.length !== chain.chain.length) return null;
    // what the steps add up to, from the start to the last: the chart's title and the tab's answer (charts.md: a finding, not the topic)
    const first = defined(levels[0], "levels has a first item");
    const end = defined(levels[levels.length - 1], "levels has a last item");
    const climb = differenceOf([`${t.about.left}: ${end.fundName}, ${end.house.short}`, end.left], [`${t.about.left}: ${first.fundName}, ${first.house.short}`, first.left], "F-91", { today, about: t.panelTitle.about, round: Math.round });
    return { g, ways, base, baseKey, current, setDone, atExample, example, chain, levels, climb };
  }, [view, g, chain, levels, ways, base, baseKey, current, atExample, example, today, t]);
}
export type Stairs = NonNullable<ReturnType<typeof useStairs>>;

export const StairsSection = memo(function StairsSection({ view, bundle, s: st }: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly s: Stairs }) {
  const today = bundle.today;
  const t = c.stairs;
  const { g, ways, baseKey, current, setDone, atExample, example, chain, levels, climb } = st;
  // the panel holds the tallest height it has had on this index: another start drew fewer stairs, or shorter lists under them, and
  // everything below moved; the hold starts over on another index or screen width
  const held = useHeldHeight<HTMLDivElement>(`${view.index.id}:stairs`);

  const priceAt = (p: Pos): WayPrice | null => {
    const at = ways.get(p.f)?.byHouse[p.a];
    return at && "valueN" in at ? at : null;
  };
  const nameOfFund = (id: string): string => ways.get(id)?.name ?? id;
  const house = (id: string) => defined(providerName(view, id), "providerName gives a value for these arguments");

  const { ceiling } = chain;
  const rows = rowsAt(g, chain.at);
  const unit = unitOf(rows);
  const end = defined(levels[levels.length - 1], "levels has a last item");
  const here = defined(levels[chain.here], "chain.here is inside levels");
  const fold = Math.max(0, levels.length - STAIRS_SLOTS);
  const visible = levels.slice(fold);
  const scale = yScale(g, chain.chain, ceiling);
  const ceilingPrice = defined(priceAt(ceiling.pos), "priceAt gives a value for these arguments");
  const nameOfPos = (p: Pos): string => `${nameOfFund(p.f)}, ${house(p.a).short}`;

  const set = (next: Partial<{ start: Pos | null; readonly taken: Taken[] }>): void => setDone({ key: baseKey, start: current.start, taken: current.taken, ...next });
  const take = (r: { readonly lane: Lane; readonly to: Pos }): void => set({ taken: [...current.taken, { lane: r.lane, to: r.to }] });
  const goTo = (i: number): void => set({ taken: chain.chain.slice(1, i + 1).map((s) => ({ lane: defined(s.lane, "s.lane is set here"), to: s.pos })) });
  const reset = (): void => set({ taken: [] });
  const jump = (p: Pos): void => set({ start: p, taken: [] });

  // a stair's difference is the difference of what is left as the two levels write it, in whole shekels
  const shownDiff = (l: Level, prev: Level): number => Math.round(l.left.value as number) - Math.round(prev.left.value as number);
  // the size of a difference between two figures as the page writes them, in whole shekels as each stair's words, order and top label
  // read them (`shownDiff`): the larger less the smaller, so its sheet's working comes to it
  const sizeOf = (a: readonly [string, SiteValue], b: readonly [string, SiteValue], aFirst: boolean, about: string) => {
    const [x, y] = aFirst ? [a, b] : [b, a];
    return differenceOf([x[0], whole(x[1])], [y[0], whole(y[1])], "F-91", { today, about });
  };
  const diffOf = (l: Level, prev: Level) => differenceOf([`${t.about.left}: ${l.fundName}, ${l.house.short}`, whole(l.left)], [`${t.about.left}: ${prev.fundName}, ${prev.house.short}`, whole(prev.left)], "F-91", { today, about: t.about.versus });
  const partName = (k: Part) => defined([t.table.accountCost, t.table.waiting, t.table.fundCost, t.table.tax][k], "k is inside [t.table.accountCost, t.table.wait...");
  const partOf = (l: Level, prev: Level, k: Part) => {
    const name = partName(k);
    const about = `${t.about.cost}: ${name}`;
    // read only where both stairs have their split (`dParts`), so every part is a figure; a way by amount has no waiting cash, and its 0 is the only side
    const side = (x: Level) => (PARTS[k] === "waiting" ? x.waiting : x[PARTS[k]]);
    const label = (x: Level): string => `${name}: ${x.fundName}, ${x.house.short}`;
    // each side as its pair's receipt writes it (`Level.whole`), so the difference is the one the table shows
    const a = side(l), b = side(prev);
    if (a && b && l.whole && prev.whole) return differenceOf([label(l), restated(a, l.whole[k])], [label(prev), restated(b, prev.whole[k])], "F-91", { today, about });
    const inputs: [SiteValue, string][] = ([l, prev] as const).flatMap((x) => (side(x) ? [[defined(side(x), "side gives a value for these arguments"), label(x)] as [SiteValue, string]] : []));
    return computed(defined(l.dParts, "l.dParts is set here")[k], "nis", "F-91", Object.fromEntries(inputs.map(([v, n]) => [n, v])), { today, about });
  };

  // ---------------------------------------------------------------- the chart and what sits under it
  const columns: readonly StairColumn[] = visible.map((l, i) => {
    const s = l.stair;
    const prevLevel = levels[fold + i - 1];
    const first = i === 0;
    return {
      id: `${fold + i}|${s.pos.a}|${s.pos.f}`,
      level: s.v,
      from: first || !prevLevel ? s.v : prevLevel.stair.v,
      top: first || !prevLevel ? fmt.nisWhole(s.v) : fmt.signedNisWhole(shownDiff(l, prevLevel)),
      hue: hueOf(s.lane),
      loses: (s.d ?? 0) < 0,
      taken: s.taken,
      current: fold + i === chain.here,
      label: `${s.lane ? t.lanes[s.lane].word : t.startPoint}: ${l.fundName}, ${l.house.short}`,
    };
  });
  // the steps end at the most any priced pair leaves: the result column says so, and the dashed line needs no words beside it
  const atCeiling = Math.round(end.stair.v) >= Math.round(ceiling.v);
  const slots = stairsSlots(visible.length);
  const climbN = typeof climb.value === "number" ? climb.value : 0;
  const climbTitle =
    levels.length < 2 ? (
      t.panelTitle.none
    ) : climbN >= 0 ? (
      <>
        {t.panelTitle.lead(levels.length - 1)} {t.panelTitle.more} <Num value={climb} /> {t.panelTitle.tail}
      </>
    ) : (
      <>
        {t.panelTitle.lead(levels.length - 1)} <Num value={climb} display={(v) => fmt.nisWhole(Math.abs(v))} /> {t.panelTitle.less} {t.panelTitle.tail}
      </>
    );

  const laneWord = (s: Stair) => (s.lane ? t.lanes[s.lane].word : t.startPoint);
  const tone = (l: Level, k: Part) => {
    const parts = l.dParts;
    if (!parts) return "";
    const big = Math.max(...parts.map((x) => Math.abs(x)));
    return Math.abs(parts[k]) === big && Math.abs(parts[k]) >= 1 ? "font-bold" : parts[k] === 0 ? "text-muted-foreground" : "";
  };
  const costCell = (l: Level, i: number, k: Part): ReactElement => {
    const key = PARTS[k];
    const prev = levels[fold + i - 1];
    // the start shows its own costs; a stair whose split is missing (here or on the stair before) says so, never a difference against a 0
    const own = l[key];
    if (key === "waiting" && !prev && !own) return <span className="text-muted-foreground">—</span>;
    if (!prev) return own ? <Num value={own} display={wholeShown(l, k)} /> : <span className="text-muted-foreground">{t.table.notSplit}</span>;
    if (!l.dParts) return <span className="text-muted-foreground">{t.table.notSplit}</span>;
    return (
      <span className={tone(l, k)}>
        <Num value={partOf(l, prev, k)} display={fmt.signedNisWhole} />
      </span>
    );
  };
  const waits = levels.some((l) => l.waiting !== null);
  const rowsTable = [
    {
      id: "what",
      head: <span className="text-foreground">{t.table.step}</span>,
      cells: visible.map((l) => (
        <span key={l.stair.pos.f + l.stair.pos.a} className="inline-flex min-h-7 items-center justify-center gap-1.5 font-semibold">
          {l.stair.lane && <i className={cx("inline-block size-3 flex-none rounded-[2px]", STAIR_SWATCH[l.stair.lane])} />}
          {laneWord(l.stair)}
        </span>
      )),
    },
    {
      id: "fund",
      head: t.table.fund,
      cells: visible.map((l) => (
        <span key={l.stair.pos.f + l.stair.pos.a} className={cx("block min-h-[3lh]", l.stair.lane === "kind" || l.stair.lane === "fund" ? "font-semibold" : "text-muted-foreground")}>
          <MixedName>{l.fundName}</MixedName>
        </span>
      )),
    },
    {
      id: "account",
      head: t.table.account,
      cells: visible.map((l) => (
        <span key={l.stair.pos.f + l.stair.pos.a} className={cx("block min-h-[3lh]", l.stair.lane === "account" ? "font-semibold" : "text-muted-foreground")}>
          <ProviderLink short p={l.house} muted={l.stair.lane !== "account"} />
        </span>
      )),
    },
    { id: "ac", head: t.table.accountCost, cells: visible.map((l, i) => <span key={i}>{costCell(l, i, 0)}</span>), className: "border-t border-border" },
    // the waiting cash has a row only on stairs where some house buys in whole units (F-109)
    ...(waits ? [{ id: "wt", head: t.table.waiting, cells: visible.map((l, i) => <span key={i}>{costCell(l, i, 1)}</span>) }] : []),
    { id: "fc", head: t.table.fundCost, cells: visible.map((l, i) => <span key={i}>{costCell(l, i, 2)}</span>) },
    { id: "tx", head: t.table.tax, cells: visible.map((l, i) => <span key={i}>{costCell(l, i, 3)}</span>) },
    { id: "left", head: t.table.left, cells: visible.map((l, i) => <span key={i} className="block border-t border-border pt-1.5 text-base font-semibold"><Num value={l.left} /></span>) },
  ];
  // the result's column: where the steps end, with the pair's own costs, as the start shows its own
  const own = (v: SiteValue | null, k: Part) => (v ? <Num value={v} display={wholeShown(end, k)} /> : <span className="text-muted-foreground">{t.table.notSplit}</span>);
  const resultCells: Readonly<Record<string, ReactNode>> = {
    what: <span className="inline-flex min-h-7 items-center justify-center font-semibold">{t.result(levels.length - 1)}</span>,
    fund: <span className="block min-h-[3lh] text-muted-foreground"><MixedName>{end.fundName}</MixedName></span>,
    account: <span className="block min-h-[3lh] text-muted-foreground"><ProviderLink short p={end.house} muted /></span>,
    ac: own(end.account, 0),
    wt: end.waiting ? <Num value={end.waiting} display={wholeShown(end, 1)} /> : <span className="text-muted-foreground">—</span>,
    fc: own(end.fund, 2),
    tx: own(end.tax, 3),
    left: <span className="block border-t border-border pt-1.5 text-base font-semibold"><Num value={end.left} /></span>,
  };
  for (const row of rowsTable) row.cells = [...row.cells, ...Array(slots - 1 - row.cells.length).fill(null), <span key="r">{resultCells[row.id]}</span>];

  const steps: readonly StairStep[] = levels.map((l, i) => {
    const s = l.stair;
    const prev = levels[i - 1];
    const parts = prev && l.dParts ? ([0, 1, 2, 3] as const).filter((k) => defined(l.dParts, "l.dParts is set here")[k] !== 0).map((k, n) => <span key={k}>{n > 0 && " · "}{partName(k)} <Num value={partOf(l, prev, k)} display={fmt.signedNisWhole} /></span>) : null;
    const what = !s.lane ? `${t.stepStart} ${l.fundName}, ${l.house.short}` : `${t.lanes[s.lane].word}: ${s.lane === "account" ? l.house.short : l.fundName}`;
    return {
      id: `${s.pos.a}|${s.pos.f}|${i}`,
      hue: hueOf(s.lane),
      loses: (s.d ?? 0) < 0,
      head: <>{what}</>,
      delta: s.lane && prev ? <Num value={diffOf(l, prev)} display={fmt.signedNisWhole} /> : <Num value={l.left} />,
      parts: parts && parts.length ? <>{parts}</> : null,
      next: !s.taken,
      label: what,
    };
  });

  // ---------------------------------------------------------------- the rows under it
  const hedgedChip = (f: string) => {
    const fw = ways.get(f);
    return fw ? fundLabels(fw.rec, view.index, fw.option, rulesRate(bundle), bundle.rules).filter((l) => isHedgeLabel(l.id)) : [];
  };
  // the account lane's grey lines name the fund; laid out unseen with the longest name, so the held height covers any start
  const longestName = [...new Set(allFunds(view).map((f) => f.name))].toSorted((a, b) => b.length - a.length)[0] ?? "";
  const whyWords = (lane: Lane, why: "u" | "n" | "d", unseen: boolean) => (lane === "account" ? t.whyFund[why](unseen ? longestName : here.fundName) : t.why[why]);
  const titleOf = (r: Row) => (r.lane === "account" ? house(r.to.a).short : r.lane === "kind" ? t.kinds[defined(r.kind, "r.kind is set here")] ?? defined(r.kind, "r.kind is set here") : nameOfFund(r.to.f));
  // why each step on a grey line has no price, in the words of the pair page's rows (D105): its words open the rules the records name for
  // all of them, or each one's reason under its name with the document it rests on; names with the same reason and document share it
  const whyOfRows = (these: readonly Row[]): { readonly parts: readonly SheetPart[]; readonly rules: readonly string[] } => {
    const each = these.map((r) => {
      const w = ways.get(r.to.f);
      return { name: titleOf(r), told: whyNoFundAt(bundle, r.to.a, w ? [w] : []) };
    });
    const parts: SheetPart[] = [];
    for (const { name, told } of each) {
      const p = defined(told.parts[0], "told.parts has a first item");
      const same = parts.find((x) => x.text === p.text && x.doc?.href === p.doc?.href);
      if (same) same.head = `${String(same.head)}, ${name}`;
      else parts.push({ ...p, head: name });
    }
    const rules = each.every((x) => x.told.rules.length > 0) ? [...new Set(each.flatMap((x) => x.told.rules))] : [];
    return { parts, rules };
  };
  // `list`: the rows of a case laid out unseen (laneCases), with a turn on its second row, so the hold counts the turn's thicker line
  const laneBlock = (lane: Lane, list: readonly Row[] = rows, unseen = false): ReactElement => {
    const mine = list.filter((r) => r.lane === lane);
    const priced = mine.filter((r) => r.d != null).toSorted(byGain);
    const grey = mine.filter((r) => r.d == null);
    return (
      <div key={lane} className="flex flex-col">
        <h5 className="mb-1 flex items-center gap-2 text-base font-semibold">
          <i className={cx("inline-block size-3 flex-none rounded-[2px]", STAIR_SWATCH[lane])} />
          {t.lanes[lane].title}
        </h5>
        <DiffHead name={t.lanes[lane].head} left={t.rowHead.left} versus={atExample ? t.rowHead.versusExample : t.rowHead.versus} less={t.rowHead.less} more={t.rowHead.more} money={t.rowHead.money} />
        {priced.map((r, i) => {
          const price = defined(priceAt(r.to), "priceAt gives a value for these arguments");
          const sub = r.lane === "kind" ? <small className="text-xs font-normal text-muted-foreground"><MixedName>{nameOfFund(r.to.f)}</MixedName></small> : null;
          const chips = r.hedged ? hedgedChip(r.to.f) : [];
          const d = defined(r.d, "r.d is set here");
          const diffValue = sizeOf([`${t.about.left}: ${nameOfFund(r.to.f)}, ${house(r.to.a).short}`, price.value], [`${t.about.left}: ${here.fundName}, ${here.house.name}`, here.left], d >= 0, t.about.versus);
          return (
            <DiffRow
              key={r.key}
              name={<>{titleOf(r)}</>}
              sub={
                <>
                  {sub}
                  {chips.length > 0 && <LabelRow labels={chips} className="mt-0.5" />}
                </>
              }
              left={<Num value={price.value} />}
              d={d}
              unit={unit}
              turn={unseen ? i === 1 : i > 0 && priced[i - 1]!.d! >= 0 && d < 0}
              label={`${t.lanes[r.lane].word}: ${titleOf(r)}`}
              onTake={() => take(r)}
              diff={<DiffFigure d={d} words={{ more: t.more, fewer: t.fewer, same: t.same }} figure={<Num value={diffValue} />} />}
            />
          );
        })}
        {mine.length === 0 && <p className="border-t border-border px-1.5 py-1.5 text-xs text-muted-foreground">{t.noOtherFund}</p>}
        {(["u", "n", "d"] as const).map((why) => {
          const these = grey.filter((r) => r.why === why);
          if (these.length === 0) return null;
          const words = whyWords(lane, why, unseen);
          const told = whyOfRows(these);
          return (
            <GreyLine
              key={why}
              why={
                <NoFundWords told={told} name={words}>
                  {words}
                </NoFundWords>
              }
            >
              {these.map(titleOf).join(", ")}
            </GreyLine>
          );
        })}
      </div>
    );
  };
  // each list takes its own height, not the tallest any step could bring, which would leave up to 340 px blank under the lists; the card
  // still holds the tallest it has been (useHeldHeight)
  const heldLane = (lane: Lane): ReactElement => laneBlock(lane);

  // ---------------------------------------------------------------- what is true where the climb stopped
  const gap = Math.round(ceiling.v) - Math.round(end.stair.v);
  const status =
    gap <= 0 ? (
      <>{t.statusTop}</>
    ) : (
      <>
        {t.statusNone} <Num value={sizeOf([`${t.about.left}: ${nameOfPos(ceiling.pos)}`, ceilingPrice.value], [`${t.about.left}: ${end.fundName}, ${end.house.name}`, end.left], true, t.about.ceilingGap)} />
        {t.statusTogether}{" "}
        <JumpLink onClick={() => jump(ceiling.pos)}>
          {t.jump} {nameOfPos(ceiling.pos)}
        </JumpLink>
      </>
    );

  // the lines whose names and figures change with a pick or a plan, laid out unseen at their longest: every fund's name with the longest
  // account's, and the longest amount (fourth pass: 40 years at 12% put a long fund abroad in the status line, and the phone's
  // step card grew 38 px; a pick changed the heading's words and moved the card's inside 29 px)
  const longestHouse = view.providers.map((p) => p.short).toSorted((a, b) => b.length - a.length)[0] ?? "";
  const fundNames = [...new Set(allFunds(view).map((f) => f.name))];
  const sample = <Num value={computed(LONGEST_AMOUNT, "nis", "F-91", {}, { today, about: t.about.ceilingGap })} />;
  const sampleLeft = <Num value={computed(LONGEST_LEFT, "nis", "F-91", {}, { today, about: t.about.left })} />;
  const statusCases = [
    ...fundNames.map((n) => (
      <span key={`n${n}`}>
        {t.statusNone} {sample}
        {t.statusTogether}{" "}
        {/* the same button as the line's own: a button wraps as one box, and a span in its place held a line too few */}
        <JumpLink>
          {t.jump} {n}, {longestHouse}
        </JumpLink>
      </span>
    )),
    <span key="top">{t.statusTop}</span>,
  ];
  const ceilingCases = fundNames.map((n) => (
    <span key={n}>
      {t.ceilingLine} {sampleLeft}, {n}, {longestHouse}.
    </span>
  ));
  const hereCases = [t.hereExample, t.here].flatMap((lead) =>
    fundNames.map((n) => (
      <span key={lead + n} className="block text-lg font-semibold">
        {lead} <MixedName>{n}</MixedName>, {longestHouse}. {t.hereLeft} {sampleLeft}.
      </span>
    )),
  );

  return (
    <div ref={held} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* the headline is what the steps add up to, held at its longest so a step taken moves nothing under it */}
        <LongestCase className="min-w-0 flex-1" cases={[<PanelHead key="l" kicker={t.title}>{t.panelTitle.lead(STAIRS_SLOTS)} {t.panelTitle.more} {sample} {t.panelTitle.tail}</PanelHead>]}>
          <PanelHead kicker={t.title}>{climbTitle}</PanelHead>
        </LongestCase>
        <Button variant="quiet" onClick={reset} disabled={current.taken.length === 0} className="text-sm">
          {t.reset}
        </Button>
      </div>
        <p className="text-xs text-muted-foreground">{t.axisNote}</p>
        {/* one legend for the chart, above it, in the order of the steps (charts.md), naming only the kinds of step the chart draws */}
        <div className="flex flex-wrap gap-x-[18px] gap-y-1 text-xs text-muted-foreground">
          {visible.some((l) => !l.stair.lane) && (
            <span className="inline-flex items-center gap-1.5">
              <i className={cx("inline-block size-3 rounded-[2px]", STAIR_SWATCH.start)} />
              {t.startPoint}
            </span>
          )}
          {LANES.filter((lane) => visible.some((l) => l.stair.lane === lane)).map((l) => (
            <span key={l} className="inline-flex items-center gap-1.5">
              <i className={cx("inline-block size-3 rounded-[2px]", STAIR_SWATCH[l])} />
              {t.lanes[l].word}
            </span>
          ))}
          {visible.some((l) => !l.stair.taken) && (
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block size-3 rounded-[2px] border-[1.5px] border-muted-foreground" />
              {t.legendNext}
            </span>
          )}
        </div>
        <StairsChart
          columns={columns}
          fold={fold}
          axis={{ lo: scale.LO, hi: scale.HI }}
          ceiling={{ level: ceiling.v, lines: atCeiling ? [] : [t.ceiling, fmt.nisWhole(ceiling.v), nameOfFund(ceiling.pos.f), house(ceiling.pos.a).short] }}
          result={{ level: end.stair.v, total: fmt.nisWhole(end.stair.v), words: [atCeiling ? t.ceiling : t.resultEnd] }}
          now={atExample ? t.nowExample : t.now}
          label={t.chartLabel}
          onGo={goTo}
        />
        <div className="max-lg:hidden">
          <StairsTable rows={rowsTable} slots={slots} bare={atCeiling} />
        </div>
        <div className="lg:hidden">
          <StairsSteps steps={steps} onGo={goTo} />
          <LongestCase className="mt-2 text-sm" cases={ceilingCases}>
            <p>
              {t.ceilingLine} <Num value={ceilingPrice.value} />, {nameOfPos(ceiling.pos)}.
            </p>
          </LongestCase>
        </div>
        <LongestCase className="mt-1 text-sm" cases={statusCases}>
          <p>{status}</p>
        </LongestCase>
      {/* the lists of single changes from where the person stands */}
      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-5">
        <LongestCase cases={hereCases}>
          <h4 className="text-lg font-semibold">
            {atExample ? t.hereExample : t.here} <MixedName>{here.fundName}</MixedName>, <ProviderLink short p={here.house} />. {t.hereLeft} <Num value={here.left} />.
          </h4>
        </LongestCase>
        {/* the longer of the two sentences, so a pick moves nothing below it */}
        <LongestCase className="text-sm text-muted-foreground" cases={[<p key="e">{t.startExample}</p>, <p key="p">{t.startPicked}</p>]}>
          <p>{example ? t.startExample : t.startPicked}</p>
        </LongestCase>
        <p className="text-sm text-muted-foreground">{t.rowsHint}</p>
        <div className="grid items-start gap-x-9 gap-y-3 lg:grid-cols-2">
          {/* each lane held at its longest list on this index: on a phone they stand one under another, and a lane that grew moved the
              lanes and everything below it */}
          <div>{heldLane("account")}</div>
          <div className="flex flex-col gap-[22px]">
            {heldLane("kind")}
            {heldLane("fund")}
          </div>
        </div>
      </div>
    </div>
  );
});
