// "לפני שמחליטים", under the two lists of the index page: questions about the receipt's pair, a card each with its answer as a live figure,
// and one panel open under them. When another account is cheaper (F-131, a map over today's amount and the monthly deposit), what moves
// the result most (F-89, F-90), hedged or not (F-95, wherever the index has funds of both kinds and the section has its figures) and the
// stairs. Each answer reads the same computation as its panel, lifted here so a closed panel's card still answers; each waits until the
// plan has rested. The map is worked out in a worker of its own and takes longest: the section stands without it, its card in place and
// blank until it comes. An answer is plain words (a card is a tab, and a tab holds no control): the same figure in the open panel opens its
// sheet. The open card stays open while the plan or the pair changes.
import { useId, useState, type ReactNode, type ReactElement } from "react";
import { invest as c } from "../../copy";
import { fmt } from "../../lib/format";
import type { InvestView } from "../../lib/invest";
import type { IndicesBundle, WorkbenchInputs } from "../../lib/providers";
import { Card, MixedName, TabCards, type TabCard } from "../kit";
import { AccountMapPanel, mapCard, MapWaitingPanel, NoMapPanel, useAccountMap } from "./account-map";
import { changesAt, PlanChanges, shareWord, usePlanChanges } from "./knobs";
import { DollarSection, dollarSwing, useDollarCase, type DollarCase } from "./dollar";
import { StairsSection, useStairs } from "./stairs";
import { pairVerdict } from "./pair";
import type { Pick } from "../../lib/pair-pick";
import { defined } from "@finance-tool/schema";

type Share = { readonly min: number; readonly max: number; readonly step: number; readonly start: number };

/** A whole-shekel amount in a card's plain words, isolated so it keeps its order inside Hebrew. */
const amount = (n: number): string => `\u2066${fmt.nisWhole(n)}\u2069`;
type Key = "map" | "sens" | "hedge" | "stairs";

/**
 * The map's card and panel: the map of the fund and plan it was worked out for, while the next one is worked out; where no account is ranked
 * with the fund, why; and before the first map comes, the card in its place with its question and no answer yet, and the panel kept for it.
 */
export function mapTab(mapRun: ReturnType<typeof useAccountMap>, view: InvestView, pick: Pick): (TabCard & { readonly key: "map"; readonly panel: () => ReactNode }) | null {
  if (mapRun === null) return null;
  if (mapRun === "waiting") return { key: "map", question: c.before.map.question, answer: "\u00a0", note: "\u00a0", panel: () => <MapWaitingPanel /> };
  const { answer, on, held } = mapRun;
  return { ...mapCard(answer, view, pick.house, held), key: "map", panel: () => (answer.kind === "map" ? <AccountMapPanel view={view} bundle={on.bundle} house={pick.house} map={answer.map} on={on} /> : <NoMapPanel />) };
}

/** The hedged-or-not card: what the plan's pair of one kind leaves more than the other's; where the plan has no such figure (no pair of
 *  each kind to price), the section's lead figure, how far the dollar moved in one year, so the card never stands blank. */
export function hedgeCard(d: DollarCase): TabCard {
  if (d.more) return { key: "hedge", question: c.before.hedge.question, answer: `${amount(d.more.value as number)} ${d.uMore >= 0 ? c.before.hedge.moreUnhedged : c.before.hedge.moreHedged}`, note: c.dollar.planSteady };
  const swing = dollarSwing(d);
  return { key: "hedge", question: c.before.hedge.question, answer: `${swing.lo} ${c.dollar.to} ${swing.hi}`, note: c.dollar.cancelsNote(swing.from, swing.to) };
}

export function BeforeDeciding({ view, bundle, plan, livePlan, share, pick, chosen, hedge, stairs }: {
  readonly view: InvestView;
  /** The data the pair is priced on, as the page's worker holds it (the sweep asks the worker on it). */
  readonly bundle: IndicesBundle;
  /** The plan as it last rested (the lists'), and as the sliders move (the receipt's). */
  readonly plan: WorkbenchInputs;
  readonly livePlan: WorkbenchInputs;
  readonly share: Share;
  /** The chosen pair; null where the page prices no pair. */
  readonly pick: Pick | null;
  /** The person picked this pair; else it is the page's own, and is never called theirs. */
  readonly chosen: boolean;
  /** Whether the index has funds of both kinds and the exchange rates the hedged panel needs. */
  readonly hedge: boolean;
  /** The stairs read the page's view and the person's own pick (or none: the page's example). */
  readonly stairs: { readonly view: InvestView; readonly bundle: IndicesBundle; readonly startHouse: string | null; readonly startFund: string | null };
}): ReactElement | null {
  const idBase = useId();
  const [open, setOpen] = useState<Key>("map");
  const [at, setAt] = useState(share.start);
  const today = bundle.today;
  const changes = usePlanChanges({ plan, share, bundle, view, pick });
  const mapRun = useAccountMap({ view, bundle, plan, pick });
  const dollar = useDollarCase(hedge ? view : null, bundle, plan, pick);
  const st = useStairs({ view: stairs.view, bundle: stairs.bundle, plan, startHouse: stairs.startHouse, startFund: stairs.startFund, example: stairs.startHouse === null });
  const verdict = pick ? pairVerdict(view, bundle, livePlan, pick, chosen) : null;
  const pc = verdict?.pc ?? null;
  // the section stands once the lists' worker has sent its first sweep, so that card's answer never comes in a moment after the rest; the
  // map's card stands in its place before its map comes
  if (!pick || !pc || !verdict || changes === "waiting") return null;

  const tabs: (TabCard & { readonly key: Key; readonly panel: () => ReactNode })[] = [];
  const map = mapTab(mapRun, view, pick);
  if (map) tabs.push(map);
  if (changes) {
    const { run, held } = changes;
    const rows = changesAt(run, at, share, today);
    const first = defined(rows[0], "rows has a first item");
    const d = first.diff;
    tabs.push({
      key: "sens",
      question: c.before.sens.question,
      answer: at === 0 || !d ? c.before.sens.none : c.plan.knobs.changes.nouns[first.l.id],
      note: at === 0 || !d ? `${c.plan.knobs.changes.planHead} ${amount(run.base.value as number)}` : `${shareWord(at)} ${(d.value as number) >= 0 ? c.before.sens.adds : c.before.sens.takes} ${amount(Math.abs(d.value as number))} ${c.before.sens.atEnd}`,
      held,
      panel: () => <PlanChanges run={run} at={at} onAt={setAt} share={share} today={today} />,
    });
  }
  // wherever the section has its figures (main's rule: an index with funds of both kinds, the dollar's range and a compared year of each)
  if (dollar) tabs.push({ ...hedgeCard(dollar), key: "hedge", panel: () => <DollarSection view={view} bundle={bundle} plan={plan} d={dollar} /> });
  if (st) {
    const steps = st.levels.length - 1;
    const climb = st.climb.value as number;
    const start = defined(st.levels[0], "st.levels has a first item");
    tabs.push({
      key: "stairs",
      question: c.before.stairs.question,
      answer: steps < 1 ? c.before.stairs.none : climb >= 0 ? `${c.before.stairs.more} ${amount(climb)} ${c.before.stairs.inSteps(steps)}` : `${amount(Math.abs(climb))} ${c.before.stairs.less} ${c.before.stairs.inSteps(steps)}`,
      note: (
        <>
          {st.atExample ? c.before.stairs.fromExample : c.before.stairs.from} <MixedName>{start.fundName}</MixedName>, {start.house.short}
        </>
      ),
      panel: () => <StairsSection view={stairs.view} bundle={stairs.bundle} s={st} />,
    });
  }
  // a tab that has gone (another index with funds of one kind) leaves the first open
  const shown = tabs.find((t) => t.key === open) ?? tabs[0];
  if (!shown) return null;
  return (
    // the shell's "back to the top" steps aside while the panels pass under it, as over the lists (`data-keep-clear`)
    <section aria-labelledby={`${idBase}-h`} className="flex flex-col gap-4" data-keep-clear>
      <h2 id={`${idBase}-h`} className="text-2xl font-semibold">
        {c.before.title}
      </h2>
      <TabCards tabs={tabs} current={shown.key} onChange={(k) => setOpen(k as Key)} ariaLabel={c.shownPair(chosen).tabs} openWord={c.before.openWord} idBase={idBase}>
        <Card pad="roomy">{shown.panel()}</Card>
      </TabCards>
    </section>
  );
}
