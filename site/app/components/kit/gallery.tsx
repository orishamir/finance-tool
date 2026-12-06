// The gallery at /kit: every component of the kit in its states, with its name beside it. A page for builders and for reviewing the look
// in one place; not in the menu, not in the search, noindex. Every number on it is a labelled example.
import { useId, useRef, useState, type ReactNode, type ReactElement } from "react";
import { useSearchParams } from "react-router";
import { brands, companyFocus, computedInputs, dealCases as caseWords, feeDeal as dealWords, guideBlocks, formulaKeys, formulaNames, help as helpWords, invest as investWords, kit as copy, provenance as provenanceWords, rulesFront, trackBrowser } from "../../copy";
import type { SiteValue } from "../../lib/value";
import { asField, computed, differenceOf, entered } from "../../lib/value";
import { digitsFor, headText, keyOfLine, withValues, type FormulaWorking } from "../../lib/working";
import { CalendarCheck, CalendarDays, Copy, Lock, Plus, X, Zap } from "lucide-react";
import { IconAlert, IconCheck, IconClose, IconCoins, IconCopy, IconExternal, IconLock, IconPencil } from "../icons";
import { CatchesSaid, IdRef, LeadTail, ListCatchMark, MarkHead, Num, ProvenanceProvider, ReadingTag, RuleTitleList, RuleTitleRow, Ruled, StaleSaid, StrengthLabel, Term, useViewCatches } from "../provenance";
import { IconDrillIn } from "../icons";
import { allLabels, label } from "../../lib/labels";
import type { TaxIndexStatement } from "@finance-tool/engine";
import { depositLabels } from "../../lib/deposit-kind";
import { fmt, joinLead } from "../../lib/format";
import { sourceHref } from "../../lib/sources";
import { PileBar, PileYears } from "./pile-story";
import { MixedName, NameLine } from "./name";
import { AlsoChanged } from "./also-changed";
import { MonthPicker } from "./month-picker";
import { AbroadNote, type AbroadPlace } from "./abroad-note";
import { BinIcon } from "./remove-button";
import { Sheet } from "../Sheet";
import { ActionMenu, ConfirmAsk, DropBin, EditInPlace, Grip, KindChip, KnobButton, SpanKnob, DropZone, RemoveButton, AskValues, AddSlot, CaseGrid, CaseGroup, ChangeDivider, WhenRule, CaseRow, CaseSlot, CaseTable, ConditionBand, EveryCaseParts, FeePalette, OpenCase, SharedLine, type CaseWord, FeeBlock, SlimFee, KindDot, PartChip, PartEdit, type PartKind, type PartMark, ReadForBand, Toolbox, type ToolGroup, RangeMenu, Switch, OnOffSwitch, ThingMenu, TickMenu, TrackMenu, ValueMenuSheet, FormulaBlock, HoldTallest, useSwapGlide, AskField, DidYouKnow, FilterChip, LongestCase, YearLabels, tickFade, useFadingTicks, useFlip, useGlidingNumbers, useGlidingSeries, valueOn, useChartPick, pickDim, AxisLabels, yearTicksIn, Button, Callout, EmptyState, Card, ChartLegend, CostStack, FeeFigure, FeeWordsNote, FundFeesHead, FundFeesPhoneHelp, PanelHead, TabCards, PickList, FixedTable, EmptyFigure, PairBars, StepBars, YearBars, NameList, ChartReadout, ChartTable, ChipList, ChoiceChips, ChoicePair, ChooseRow, OpenRow, GoRow, GoLink, TextLink, PageHead, SearchField, aboveZeroCheck, ageCheck, amountCheck, nonNegativeCheck, percentCheck, yearsCheck, SideNav, SidePage, SharedFacts, FigureLines, CompareTable, TableCols, PHONE_GONE, LabelIcon, LabelReasons, LabelRow, LabelSheetHost, ProductFigures, ProductIdLink, ProductPhoneRow, ProductTable, RowArrow, PageTabs, TabStrip, GroupHead, ListRow, RowGroup, RowList, InlineSelect, SortHead, SortNote, ExposureCell, FeeNum, HelpMark, HeldMark, OutLinkButton, SourcedTag, ShareNum, TrackFeeLines, TrackLabels, type SortState, Disclosure, FoldGroup, PhoneFold, GainBars, GapNote, DotLine, DoubtNote, PrintedQuotes, PrintedText, InputSlot, KeyValue, KeyValueList, LaneLabel, LinkButton, Marker, MarkerMark, NoteList, ProseList, FactList, PointList, LinkCards, CheckField, FieldGroup, TextField, PasteField, NumberField, PercentField, KnobStrip, ChangeChart, MenuPicker, ShareBar, ReceiptPaper, ReceiptLine, ReceiptRule, ReceiptStub, ReceiptTicket, TicketPart, PartFacts, StretchBar, StretchChart, StackedLists, TwoLists, StairsChart, StairsTable, StairsSteps, DiffBar, DiffRow, DiffHead, DiffFigure, GreyLine, LeftOutFold, LeftOutLine, ReadOnly, RangeField, Section, SegmentedControl, SelectField, Sentence, PickCard, SourceLine, Stat, StatRow, StatTile, StepTag, Swatch, Tag, ValueBar, Tpl, cx, useWidth, keepTitleWhole, ClaimList, DocLink, TariffDate, When, gershayim, GroupPriceRows, AmountRange, AnchorSpread, PeriodBars, DotStrip, MeterBar, FigureField, MonthField, Step, StepStrip, NeedBar, NeedList, AddLine, ShareChart, ShareStack, AmountLanes, RangeFields, PeriodTrack, PERIOD_WIDE, TypedPlain, type CostPart, type GroupEntry, ProductPhoneFold, HouseAverageLine, HouseAverageTerm, type Landing, DateSpanText } from "./index";
import { groupPriceValue, type AdvertisingEntry, type RuleRecord, defined } from "@finance-tool/schema";
import { linearScale, steppedScale } from "./slider-scale";
import { RegionMap, regionSwatch, regionTones, regionWash, type RegionArea, type RegionGuide, type RegionPoint } from "./region-map";
import { sameView } from "./region-view";
import { accountMap, mapWindow, type LeftAt, type WindowMap } from "../../lib/account-map";

/** A fee's name that is a glossary term, for the HelpMark with words. */
const custodyName = (guideBlocks.fees.custody as { readonly name: string }).name;
const g = copy.gallery;
/** LeftOutLine's demo: one thing that can change a price, with its reason and document (no real address: the kit's own page), and two listed. */
const leftOutSample = {
  changes: [{ head: g.sample.leftOut.what, lines: [{ text: g.sample.leftOut.why, doc: { href: "#", title: g.sample.leftOut.doc } }] }],
  others: [...g.sample.leftOut.others],
};

/** Samples: a sourced, a stale, a computed and an entered number, all clearly examples. */
function samples(today: string) {
  const sourced: SiteValue = { value: 1000, unit: "nis", source: { url: "local", title: g.sampleSource, publisher: "האתר", strength: "primary" }, checked: today, effective_from: today, effective_to: null, update_rule: "provider-set", state: "sourced", about: g.sampleAbout };
  const stale: SiteValue = { ...sourced, value: 2000, stale: { since: today, cadence: "monthly" } };
  const rate: SiteValue = { ...sourced, value: 5, unit: "pct_per_year" };
  const comp = computed(1500, "nis", "F-08", { [g.sampleAbout]: sourced }, { today, about: g.sampleAbout });
  const comp2 = computed(1100, "nis", "F-08", { [g.sampleAbout]: sourced }, { today, about: g.sampleAbout });
  const ent = entered(3000, "nis", today, g.sampleAbout);
  // an empty value no rule covers (source strength open): the figure says it is an open question, with the lock
  const open: SiteValue = { ...sourced, value: null, unit: "text", source: { ...sourced.source, strength: "open" }, notes: "sample" };
  return { sourced, stale, rate, comp, comp2, ent, open };
}

/** A sourced fact a SourcedTag opens: the sample's words, with the gallery's sample source. */
function phoneSample(today: string): SiteValue {
  const { sourced } = samples(today);
  return { ...sourced, value: investWords.pair.phoneTag, unit: "text", effective_from: null, about: investWords.pair.phoneAbout("IBI"), lead: investWords.pair.phoneLead(g.sampleSource) };
}

/** An average a house charged, for HouseAverageLine's demo: the sample's source, a range over the bands (IBI's record of 01.01.2026 to 30.06.2026). */
function averageSample(today: string, lo: number, hi: number, fee: "trade" | "custody") {
  const { rate } = samples(today);
  const unit = fee === "trade" ? "pct_of_trade" : "pct_per_year";
  return { column: fee === "trade" ? ({ fee, securities: "il_shares_bonds" } as const) : ({ fee, securities: "il" } as const), lo: { ...rate, value: lo, unit }, hi: { ...rate, value: hi, unit } } as const;
}

/** One component: its name (beside it, left to right), when to use it, and its states. */
// the made-up curves the chart demos draw: a fee with a 20 ₪ minimum and 0.2% above it, and a year of a 0.25% share with 120 ₪ fixed
const ACTION_RANGE = { lo: 1000, hi: 1_000_000 };
const actionShare = (a: number): number => (Math.max(20, 0.002 * a) / a) * 100;
const logSamples = (lo: number, hi: number, n: number, cuts: readonly number[] = []) => [...Array.from({ length: n + 1 }, (_, i) => lo * (hi / lo) ** (i / n)), ...cuts].filter((a) => a >= lo && a <= hi).toSorted((x, y) => x - y);

function ActionShareDemo(): ReactElement {
  const [at, setAt] = useState(10_000);
  const points = logSamples(ACTION_RANGE.lo, ACTION_RANGE.hi, 200, [10_000]).map((a) => ({ at: a, share: actionShare(a) }));
  const s = g.sample.amount;
  return (
    <ShareChart
      range={ACTION_RANGE}
      points={points}
      top={actionShare(10_000) * 6}
      over={s.over(fmt.pct(actionShare(1000)), fmt.number(1000))}
      zones={[
        { from: 1000, to: 10_000, label: s.zones.min },
        { from: 10_000, to: 1_000_000, label: s.zones.rate },
      ]}
      marks={[{ id: "m", at: 10_000, label: fmt.nisWhole(10_000) }]}
      point={{ at, tag: `${fmt.nisWhole(at)} · ${fmt.pct(actionShare(at))}` }}
      onPoint={(a) => setAt(Math.round(a))}
      spoken={s.point}
      xTitle={s.x}
    />
  );
}

function HeldShareDemo(): ReactElement {
  const [range, setRange] = useState({ lo: 10_000, hi: 2_000_000 });
  const [strong, setStrong] = useState<string | null>(null);
  const points = logSamples(range.lo, range.hi, 200).map((a) => ({ at: a, share: 0.25 + (120 / a) * 100, layers: [0.25, (120 / a) * 100] }));
  const s = g.sample.amount;
  return (
    <ShareChart
      range={range}
      points={points}
      top={Math.max(...points.map((p) => p.share)) * 1.06}
      layers={[
        { id: "a", fill: "fill-fee-custody", group: "share" },
        { id: "b", fill: "fill-fee-account", group: "fixed" },
      ]}
      groups={[
        { id: "share", label: s.groups.share },
        { id: "fixed", label: s.groups.fixed },
      ]}
      strong={strong}
      onStrong={setStrong}
      marks={[{ id: "x", at: 48_000, label: fmt.nisWhole(48_000), sub: s.crossSub, note: [...s.note] }]}
      tip={(a) => <span>{s.tip(fmt.nisWhole(a))}</span>}
      onRange={(lo, hi) => setRange({ lo: Math.max(1000, lo), hi: Math.max(hi, lo * 2) })}
      xTitle={s.x}
    />
  );
}

function LanesDemo({ start = 30_000 }: { readonly start?: number }): ReactElement {
  const [at, setAt] = useState(start);
  return <SampleLanes at={at} onAt={setAt} />;
}

function SampleLanes({ at, onAt }: { readonly at: number; readonly onAt: (a: number) => void }): ReactElement {
  const s = g.sample.amount;
  return (
    <AmountLanes
      title={s.lanes}
      range={ACTION_RANGE}
      groups={[
        { id: "share", label: s.laneGroups.share },
        { id: "fixed", label: s.laneGroups.fixed },
      ]}
      lanes={[
        {
          id: "a",
          name: s.a,
          swatch: "bg-fee-trade",
          group: "share",
          parts: [
            { id: "min", from: 0, to: 10_000, label: s.parts.min },
            { id: "rate", from: 10_000, to: 900_000, label: s.parts.rate },
            { id: "max", from: 900_000, to: null, label: s.parts.max },
          ],
        },
        { id: "b", name: s.b, swatch: "bg-fee-custody", group: "share", parts: [{ id: "held", from: 0, to: null, label: s.parts.held, short: s.parts.short }], per: s.parts.per, help: <HelpMark about={s.help.about} text={s.help.text} /> },
        { id: "c", name: s.b, swatch: "bg-fee-account", group: "fixed", parts: null, price: s.price },
      ]}
      at={at}
      entered
      onPart={(_, p) => onAt(Math.sqrt(Math.max(p.from, 1000) * (p.to ?? 1_000_000)))}
    />
  );
}

/**
 * One fee with a lane and a layer in each group (`of`): a sum up to 100,000 and a share above it, the reader's amount at the step's top,
 * where only the sum's part is lit; the pointer over any of its lanes or layers sets all of them apart.
 */
function SplitDemo(): ReactElement {
  const [strong, setStrong] = useState<string | null>(null);
  const s = g.sample.amount;
  const range = { lo: 10_000, hi: 1_000_000 };
  const points = logSamples(range.lo, range.hi, 200, [100_000]).map((a) => {
    const layers = [a > 100_000 ? 0.25 : 0, a > 100_000 ? 0 : (120 / a) * 100, (60 / a) * 100];
    return { at: a, share: layers.reduce((x, y) => x + y, 0), layers };
  });
  const groups = [
    { id: "share", label: s.groups.share },
    { id: "fixed", label: s.groups.fixed },
  ];
  return (
    <ShareStack range={range} at={100_000}>
      <ShareChart
        range={range}
        points={points}
        top={Math.max(...points.map((p) => p.share)) * 1.06}
        layers={[
          { id: "a:share", of: "a", fill: "fill-fee-custody", edge: "stroke-fee-custody", group: "share" },
          { id: "a:fixed", of: "a", fill: "fill-fee-custody", edge: "stroke-fee-custody", group: "fixed" },
          { id: "b", fill: "fill-fee-account", edge: "stroke-fee-account", group: "fixed" },
        ]}
        groups={groups}
        strong={strong}
        onStrong={setStrong}
        xTitle={s.x}
      />
      <AmountLanes
        title={s.lanes}
        range={range}
        groups={[
          { id: "share", label: s.laneGroups.share },
          { id: "fixed", label: s.laneGroups.fixed },
        ]}
        lanes={[
          { id: "a:share", of: "a", name: s.a, swatch: "bg-fee-custody", edge: "border-fee-custody", group: "share", parts: [{ id: "rate", from: 100_000, to: null, label: s.parts.held, short: s.parts.short }] },
          { id: "a:fixed", of: "a", name: s.a, swatch: "bg-fee-custody", edge: "border-fee-custody", group: "fixed", parts: [{ id: "sum", from: 0, to: 100_000, label: s.price }] },
          { id: "b", name: s.b, swatch: "bg-fee-account", group: "fixed", parts: null, price: s.price },
        ]}
        at={100_000}
        strong={strong}
        back
        onLane={setStrong}
      />
    </ShareStack>
  );
}

function StackDemo(): ReactElement {
  const [at, setAt] = useState(4_000);
  const points = logSamples(ACTION_RANGE.lo, ACTION_RANGE.hi, 200, [10_000]).map((a) => ({ at: a, share: actionShare(a) }));
  const s = g.sample.amount;
  return (
    <ShareStack range={ACTION_RANGE} at={at} entered>
      <ShareChart
        range={ACTION_RANGE}
        points={points}
        top={actionShare(10_000) * 6}
        marks={[{ id: "m", at: 10_000, label: fmt.nisWhole(10_000) }]}
        point={{ at, tag: `${fmt.nisWhole(at)} · ${fmt.pct(actionShare(at))}` }}
        onPoint={(a) => setAt(Math.round(a))}
        spoken={s.point}
        xTitle={s.x}
      />
      <SampleLanes at={at} onAt={setAt} />
    </ShareStack>
  );
}

/** The sliders' sample scales: whole years, a percent in halves, and a money scale whose steps grow along the track. */
const YEARS_SCALE = linearScale({ min: 1, max: 40, step: 1 });
const PCT_SCALE = linearScale({ min: 0, max: 12, step: 0.5 });
const MONEY_SCALE = steppedScale(0, [
  { to: 20_000, step: 1_000 },
  { to: 100_000, step: 5_000 },
  { to: 500_000, step: 25_000 },
]);

function RangeDemo(): ReactElement {
  const [range, setRange] = useState({ lo: 10_000, hi: 3_000_000 });
  const moved = range.lo !== 10_000 || range.hi !== 3_000_000;
  return <RangeFields lo={range.lo} hi={range.hi} moved={moved} onRange={(lo, hi) => setRange({ lo, hi: Math.max(hi, lo * 2) })} onReset={() => setRange({ lo: 10_000, hi: 3_000_000 })} words={g.sample.amount.range} />;
}

function Demo({ name, use, children }: { readonly name: string; readonly use: string; readonly children: ReactNode }): ReactElement {
  return (
    <Card as="article" className="flex flex-col gap-4" aria-label={name}>
      <header className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between md:gap-4">
        <code dir="ltr" className="text-base font-semibold text-start w-fit">
          {name}
        </code>
        <p className="text-sm text-muted-foreground max-w-measure">
          {g.use}: {use}
        </p>
      </header>
      <div className="flex flex-col gap-5">{children}</div>
    </Card>
  );
}

/** One state of a component, with its caption. */
function State({ label, children, wide }: { readonly label: string; readonly children: ReactNode; readonly wide?: boolean }): ReactElement {
  return (
    <div className={cx("flex flex-col gap-1.5 min-w-0", wide && "w-full")}>
      {/* a caption is a note in English, with the Hebrew it shows inside it: left to right when it starts with a Latin letter, said here
          so the layout check's direction check takes it as meant */}
      <bdi dir={/^[A-Za-z]/.test(label) ? "ltr" : "auto"} className="text-xs text-muted-foreground">
        {label}
      </bdi>
      {children}
    </div>
  );
}

const Grid = ({ children }: { readonly children: ReactNode }): ReactElement => <div className="grid gap-5 md:grid-cols-2">{children}</div>;

// ---------------------------------------------------------------- the demos

function Basics(): ReactElement {
  return (
    <>
      <Demo name="Button, LinkButton" use={g.uses.Button}>
        <State label="primary / secondary / quiet / destructive / icon / labelled">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">{g.sample.hello}</Button>
            <Button>{g.sample.hello}</Button>
            <Button variant="quiet">{g.sample.hello}</Button>
            <Button variant="destructive">{g.sample.hello}</Button>
            <Button variant="icon" aria-label={g.sample.hello}>
              <IconLock />
            </Button>
            <Button variant="labelled" gap="sm">
              <IconLock />
              {g.sample.hello}
            </Button>
            <Button disabled>{g.states.disabled}</Button>
            <LinkButton to="/kit">{g.sample.sentenceLink}</LinkButton>
          </div>
        </State>
        <State label="held off (disabled), each face beside the same face that acts: the filled and bordered faces at half strength, the text faces in the muted ink">
          <div className="grid grid-cols-2 gap-2 justify-items-start">
            {(["primary", "secondary", "outline", "framed", "danger", "quiet", "add", "destructive", "inline"] as const).map((v) => (
              <div key={v} className="contents">
                <Button variant={v}>{g.sample.hello}</Button>
                <Button variant={v} disabled>
                  {g.states.disabled}
                </Button>
              </div>
            ))}
          </div>
        </State>
        <State label="quiet flush / destructive flush: no side padding, the words line up with the line above">
          <div className="flex flex-col items-start">
            <p className="text-sm text-muted-foreground">{g.sample.lead}</p>
            <Button variant="quiet" flush>
              {g.sample.hello}
            </Button>
            <Button variant="destructive" flush>
              {g.sample.hello}
            </Button>
          </div>
        </State>
        <State label="add: the quiet action under a list that adds to it, a plus before its words, at the column's start with its words on the line above's edge">
          <div className="flex flex-col">
            <p className="text-sm text-muted-foreground">{g.sample.lead}</p>
            <Button variant="add">{g.sample.hello}</Button>
          </div>
        </State>
        <State label="framed: the bordered face in the action colour, a card's one action (/deal's link to the index page); danger: filled in the danger colour, the delete of ConfirmAsk beside an outline cancel; inline bold: a sentence's one action, underlined only under the pointer">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="framed">{g.sample.hello}</Button>
            <LinkButton variant="framed" to="/kit">{g.sample.sentenceLink}</LinkButton>
            <Button variant="danger">{g.sample.hello}</Button>
            <p className="text-sm text-muted-foreground">
              {g.sample.lead}{" "}
              <Button variant="inline" bold>
                {g.sample.hello}
              </Button>
            </p>
          </div>
        </State>
        <State label="outline: a bordered button on the card's surface, the face MenuPicker has, beside one in a bar">
          <div className="flex flex-wrap items-center gap-2">
            <MenuPicker name={dealWords.end.dealsName} items={[]} value={null} placeholder={dealWords.end.deals} />
            <Button variant="outline">
              <IconCopy size={18} /> {dealWords.end.link}
            </Button>
          </div>
        </State>
        <State label="ghost: the bin's face (RemoveButton), an icon alone, 36 px round with a 44 px tap area, muted, the danger colour only under the pointer or the focus">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" aria-label={dealWords.panel.remove}>
              <BinIcon />
            </Button>
          </div>
        </State>
        <State label={'quiet size="sm" flush: a text action inside a line of small text, at the line\'s height with a 44 px tap area'}>
          <p className="text-xs text-muted-foreground">
            {g.sample.lead} ·{" "}
            <Button variant="quiet" size="sm" flush className="align-baseline">
              {g.sample.hello}
            </Button>
          </p>
        </State>
        <State label={'icon size="sm": 36 px, round, muted ink, a 44 px tap area (a sheet\'s back and close, over its content)'}>
          <div className="flex items-center gap-3">
            <Button variant="icon" size="sm" aria-label={g.sample.hello} className="bg-popover/90">
              <IconClose size={20} />
            </Button>
          </div>
        </State>
        <State label={'icon size="mark": 20 px, muted ink, a 44 px tap area both ways (an action beside a name in a list\'s row, the row keeping its height)'}>
          <span className="flex items-center gap-1 text-sm font-medium text-entered">
            {g.sample.hello}
            <Button variant="icon" size="mark" aria-label={g.sample.hello}>
              <IconPencil size={14} />
            </Button>
          </span>
        </State>
        <State label={'inline: an action inside a sentence, around a name that wraps with it; a 44 px tap layer that takes no height'}>
          <p className="max-w-64 text-sm">
            {g.sample.lead}{" "}
            <Button variant="inline" onClick={() => undefined}>
              {g.sample.longTag}
            </Button>
            .
          </p>
        </State>
        <State label={'quiet flush size="compact": a text action among chips, 44 px on a phone, 28 px with a 44 px tap area from lg'}>
          <p className="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
            <span>{g.sample.lead}</span>
            <Button variant="quiet" flush size="compact" className="text-start">
              {g.sample.option[0]}
            </Button>
            <Button variant="quiet" flush size="compact" className="text-start">
              {g.sample.option[1]}
            </Button>
          </p>
        </State>
        <State label={'quiet flush gap="sm": 6 px between an icon and the words; a disabled text action reads muted'}>
          <div className="flex flex-col items-start">
            <Button variant="quiet" flush gap="sm">
              <IconClose size={18} />
              {g.sample.hello}
            </Button>
            <Button variant="quiet" flush disabled>
              {g.states.disabled}
            </Button>
          </div>
        </State>
        <State label="PasteField: a page's text pasted in, small and muted, what was read of it under it">
          <PasteField label={g.sample.paste} value={g.sample.pasted} onChange={() => undefined} hint={g.sample.pasteRead} />
        </State>
        <State label="OutLinkButton: a page of another site, in a new tab, its words ending in ↗ (the typed fund's number opening its page on justETF)">
          <OutLinkButton href="https://www.justetf.com/en/etf-profile.html?isin=IE00B4L5Y983">{g.sample.outLink}</OutLinkButton>
        </State>
        <State label="LinkButton, long words in a narrow place: the button grows">
          <div className="max-w-64">
            <LinkButton to="/kit">{g.sample.longTag}</LinkButton>
          </div>
        </State>
      </Demo>
      <Demo name="Tag" use={g.uses.Tag}>
        <div className="flex flex-wrap items-center gap-2">
          {(["neutral", "parameter", "entered", "caution", "blocked", "positive"] as const).map((tone) => (
            <Tag key={tone} tone={tone}>
              {tone}
            </Tag>
          ))}
          <Tag tone="blocked" icon={<IconLock size={14} />}>
            {g.states.withIcon}
          </Tag>
        </div>
        <State label={`wrap, ${g.states.long}`}>
          <div className="max-w-60 flex flex-wrap items-center gap-2">
            <Tag wrap>{g.sample.longTag}</Tag>
          </div>
        </State>
        <State label='shape="roomy" (primary and outline are roomy by default; primary with the check, as on a chosen fee) / size="sm"'>
          <div className="flex flex-wrap items-center gap-2">
            <Tag shape="roomy">neutral</Tag>
            <Tag tone="primary" icon={<IconCheck size={14} className="shrink-0" />}>primary</Tag>
            <Tag tone="outline">outline</Tag>
            <Tag tone="primary" size="sm">
              {g.sample.chip[0]}
            </Tag>
            <Tag shape="roomy" size="sm">
              {g.sample.chip[1]}
            </Tag>
          </div>
        </State>
      </Demo>
      <Demo name="Callout" use={g.uses.Callout}>
        <Grid>
          <Callout tone="caution">{g.sample.body}</Callout>
          <Callout tone="blocked" title={g.sample.title}>
            {g.sample.body}
          </Callout>
          <Callout tone="info">{g.sample.body}</Callout>
          <Callout tone="upcoming" title="עומד להשתנות" tag={<When iso="2027-07-01" lead="מ־" />}>
            {g.sample.body}
          </Callout>
        </Grid>
      </Demo>
      <Demo name="EmptyState" use={g.uses.EmptyState}>
        <Grid>
          <State label="the action moves the focus to the field that fills the block">
            <EmptyState icon={<IconCoins />} title={investWords.empty.title} action={{ label: `${investWords.empty.action} ${g.sample.field}`, onClick: () => document.getElementById("kit-empty-field")?.focus() }}>
              {investWords.empty.body}
            </EmptyState>
          </State>
          <State label="the field">
            <NumberField label={g.sample.field} unit="nis" value={0} isEntered={false} validate={() => null} onCommit={() => undefined} onReset={() => undefined} inputId="kit-empty-field" />
          </State>
          <State label="inPanel: in a tab's body in place of its headline and chart (the fee page's action whose fees are not worked out yet)" wide>
            <EmptyState inPanel title={dealWords.unpriced.tab(defined(dealWords.read.action.tabs["trade:all"], "trade:all is inside dealWords.read.action.tabs"), false)} action={{ label: defined(dealWords.unpriced.enter.unit, "dealWords.unpriced.enter.unit is set here"), onClick: () => undefined }}>
              {dealWords.unpriced.feeLine(`${joinLead(dealWords.unpriced.feeIn, g.sample.cases.trade)}${g.sample.cases.trade}`, defined(dealWords.unpriced.missing.unit, "dealWords.unpriced.missing.unit is set here"), null)}
            </EmptyState>
          </State>
        </Grid>
      </Demo>
      <Demo name="Card, pad" use={g.uses.Card}>
        <Grid>
          {(["default", "snug", "aside", "tight"] as const).map((pad) => (
            <State key={pad} label={`pad="${pad}"`}>
              <Card pad={pad}>{g.sample.body}</Card>
            </State>
          ))}
        </Grid>
      </Demo>
      <Demo name="PageHead" use={g.uses.PageHead}>
        <State label="tabs, crumb, title with marks, lede, and what follows the lede" wide>
          <PageHead
            tabs={<PageTabs ariaLabel={trackBrowser.tabs.aria} current="a" tabs={[{ key: "a", label: trackBrowser.tabs.byCompany, href: "#kit" }, { key: "b", label: trackBrowser.tabs.byProduct, href: "#kit" }]} />}
            crumb={<TextLink look="line" to="/kit">{g.sample.option[0]}</TextLink>}
            title={g.sample.title}
            marks={<Tag tone="parameter">{g.sample.chip[0]}</Tag>}
            lede={g.sample.lead}
          >
            <p className="text-sm">{g.sample.body}</p>
          </PageHead>
        </State>
        <State label="aside: a field beside the title, under it where the line has no room; rule: a hairline under the head" wide>
          <PageHead title={g.sample.title} aside={<AskDemo />} lede={g.sample.lead} rule />
        </State>
      </Demo>
      <Demo name="Section" use={g.uses.Section}>
        <Grid>
          <State label='level="page", id, lead, action'>
            <Section id="kit-section-demo" title={g.sample.title} lead={g.sample.lead} action={<Button variant="quiet">{g.sample.hello}</Button>}>
              <p>{g.sample.body}</p>
            </Section>
          </State>
          <State label='level="card" / "form"'>
            <div className="flex flex-col gap-4">
              <Section level="card" as="div" title={g.sample.title}>
                <p>{g.sample.body}</p>
              </Section>
              <Section level="form" as="div" title={g.sample.title}>
                <p>{g.sample.body}</p>
              </Section>
            </div>
          </State>
          <State label='headingId, under: lines that belong to the heading, 4 px under it; gap="snug" / "tight" between the parts'>
            <div className="flex flex-col gap-4">
              <Section as="div" headingId="kit-section-heading" title={g.sample.title} under={<p className="text-sm text-muted-foreground">{g.sample.sectionUnder}</p>} action={<Button variant="quiet">{g.sample.hello}</Button>}>
                <p>{g.sample.body}</p>
              </Section>
              <Section level="card" as="div" gap="snug" title={g.sample.title}>
                <p>{g.sample.body}</p>
              </Section>
              <Section level="card" as="div" gap="tight" title={g.sample.title}>
                <p>{g.sample.body}</p>
              </Section>
            </div>
          </State>
          <State label='level="kick": the small name over a column of a tool, its parts with their own headings under it'>
            <Section level="kick" as="div" title={dealWords.builder.title}>
              <Section level="card" as="div" heading="h3" title={g.sample.title}>
                <p>{g.sample.body}</p>
              </Section>
            </Section>
          </State>
        </Grid>
      </Demo>
    </>
  );
}

function Folds(): ReactElement {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState(true);
  return (
    <>
      <Demo name="FilterChip" use={g.uses.FilterChip}>
        <Grid>
          <State label={g.states.closed}>
            <FilterChip on={false} count={42} onClick={() => undefined}>{g.sample.foldLabel}</FilterChip>
          </State>
          <State label={g.states.open}>
            <FilterChip on count={7} onClick={() => undefined}>{g.sample.foldLabel}</FilterChip>
          </State>
          <State label="0">
            <FilterChip on={false} count={0} onClick={() => undefined}>{g.sample.foldLabel}</FilterChip>
          </State>
        </Grid>
      </Demo>
      <Demo name="AskField" use={g.uses.AskField}>
        <AskDemo />
      </Demo>
      <Demo name="SearchField" use={g.uses.SearchField}>
        <SearchDemo />
      </Demo>
      <Demo name="DidYouKnow" use={g.uses.DidYouKnow}>
        <div className="max-w-xs">
          <DidYouKnow
            title={g.sample.foldLabel}
            more={g.sample.foldHide}
            orderKey="demo"
            items={["1", "2", "3", "4"].map((id) => ({ id, body: `${g.sample.foldLabel} ${id}`, source: g.sample.foldHide, action: id }))}
          />
        </div>
      </Demo>
      <Demo name="Disclosure" use={g.uses.Disclosure}>
        <Grid>
          <State label={`${g.states.closed}, label and openLabel`}>
            <Disclosure label={g.sample.foldLabel} openLabel={g.sample.foldHide} summaryClassName="text-sm">
              <p className="pt-2">{g.sample.body}</p>
            </Disclosure>
          </State>
          <State label={g.states.open}>
            <Disclosure label={g.sample.foldLabel} openLabel={g.sample.foldHide} defaultOpen summaryClassName="text-sm">
              <p className="pt-2">{g.sample.body}</p>
            </Disclosure>
          </State>
          <State label={g.states.nested} wide>
            <Disclosure label={g.sample.outer} openLabel={g.sample.outer} defaultOpen className="border border-border rounded-md px-4">
              <div className="pb-3">
                <Disclosure label={g.sample.foldLabel} openLabel={g.sample.foldHide} summaryClassName="text-sm">
                  <p className="pt-2">{g.sample.inner}</p>
                </Disclosure>
              </div>
            </Disclosure>
          </State>
          <State label="spread, as heading (as=h3), size=field, controlled">
            <Disclosure spread as="h3" size="field" labelClassName="text-lg font-semibold" label={g.sample.title} open={open} onOpenChange={setOpen}>
              <p className="pt-1">{g.sample.body}</p>
            </Disclosure>
          </State>
          <State label='look="link": the label in the link colour, the chevron close after it'>
            <p className="text-sm">{g.sample.body}</p>
            <Disclosure look="link" label={g.sample.foldLabel} openLabel={g.sample.foldHide} summaryClassName="text-sm">
              <p className="pt-1 text-sm">{g.sample.inner}</p>
            </Disclosure>
          </State>
          <State label="plain (a footnote fold)">
            <Disclosure plain label={g.sample.foldLabel}>
              <p className="mt-1 text-sm">{g.sample.body}</p>
            </Disclosure>
          </State>
        </Grid>
      </Demo>
      <Demo name="FoldGroup" use={g.uses.FoldGroup}>
        <Grid>
          <State label={g.states.closed}>
            <FoldGroup title={g.sample.group} count={3}>
              <p className="pb-2">{g.sample.body}</p>
            </FoldGroup>
          </State>
          <State label={g.states.open}>
            <FoldGroup title={g.sample.group} count={3} level={4} defaultOpen>
              <p className="pb-2">{g.sample.body}</p>
            </FoldGroup>
          </State>
          <State label={`variant=section, ${g.states.open}, controlled, id`}>
            <FoldGroup variant="section" id="kit-fold-topic" title={g.sample.topic} count={12} open={topic} onOpenChange={setTopic}>
              <p className="pt-1">{g.sample.body}</p>
            </FoldGroup>
          </State>
          <State label={`variant=section, ${g.states.closed}`}>
            <FoldGroup variant="section" title={g.sample.topic} count={1250}>
              <p className="pt-1">{g.sample.body}</p>
            </FoldGroup>
          </State>
        </Grid>
      </Demo>
      <Demo name="PhoneFold" use={g.uses.PhoneFold}>
        <State label="below md: one line says what is chosen and opens the controls; from md the controls stand open and the line is gone (narrow the window to see it fold)" wide>
          <PhoneFold summary={g.sample.phoneFold.summary} more={g.sample.phoneFold.more} less={g.sample.phoneFold.less}>
            <PhoneFoldChips />
          </PhoneFold>
        </State>
      </Demo>
    </>
  );
}

function Choices(): ReactElement {
  const [seg, setSeg] = useState<"a" | "b" | "c">("a");
  const [chip, setChip] = useState<string | null>("0");
  const [own, setOwn] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  const labels = Object.fromEntries(g.sample.chip.map((c, i) => [String(i), c]));
  return (
    <>
      <Demo name="SegmentedControl" use={g.uses.SegmentedControl}>
        <State label={g.states.interactive}>
          <SegmentedControl label={g.sample.title} options={g.sample.option.map((o, i) => ({ value: defined((["a", "b", "c"] as const)[i], "i is inside ([a, b, c] as const)"), label: o }))} value={seg} onChange={setSeg} />
        </State>
        <State label="fit, in a 220 px column: as wide as its options, their words never wrap; a disabled option is faint">
          <div className="w-[220px]">
            <SegmentedControl fit label={g.sample.title} options={[{ value: "a", label: defined(dealWords.panel.currencies.ILS, "dealWords.panel.currencies.ILS is set here") }, { value: "b", label: defined(dealWords.panel.currencies.USD, "dealWords.panel.currencies.USD is set here") }]} value="a" onChange={() => undefined} />
          </div>
        </State>
        <State label="long, in a 260 px column: options of several words wrap inside it, never past it (a fee's third thing, the currency)">
          <div className="w-[260px]">
            <SegmentedControl fit long label={g.sample.title} options={[{ value: "a", label: defined(dealWords.cases.values.currency.USD, "dealWords.cases.values.currency.US... is set here") }, { value: "b", label: `${defined(dealWords.cases.values.currency.EUR, "dealWords.cases.values.currency.EU... is set here")}, ${defined(dealWords.cases.values.currency.other, "dealWords.cases.values.currency.ot... is set here")}` }]} value="a" onChange={() => undefined} />
          </div>
        </State>
        <State label="a disabled option among three (a period with nothing to draw)">
          <SegmentedControl fit label={g.sample.title} options={[{ value: "a", label: dealWords.read.periods.today }, { value: "b", label: g.sample.option[1], disabled: true }, { value: "c", label: g.sample.option[2] }]} value="c" onChange={() => undefined} />
        </State>
      </Demo>
      <Demo name="PickCard" use={g.uses.PickCard}>
        <State label={g.states.interactive}>
          <div className="flex flex-col gap-3 md:flex-row">
            {[0, 1].map((k) => (
              <PickCard key={k} label={g.sample.pickCard} chosen={pick === k} onPick={() => setPick(k)} className="md:flex-1 p-3 flex flex-col gap-1">
                <span className={pick === k ? "text-sm text-primary" : "text-sm text-muted-foreground"}>{g.sample.option[k]}</span>
                <span className="text-2xl font-bold">{fmt.nisWhole(1000 + 40 * k)}</span>
                <a href="#kit-pick-card" className="text-link text-sm w-fit hover:underline">{g.sample.pickCardLink}</a>
              </PickCard>
            ))}
          </div>
        </State>
        <State label={'pad="snug": Card\'s padding (p-4 md:p-5), for an option in a list of options'}>
          <PickCard label={g.sample.pickCard} onPick={() => {}} pad="snug" className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{g.sample.option[2]}</span>
            <span className="text-2xl font-bold">{fmt.nisWhole(1080)}</span>
          </PickCard>
        </State>
      </Demo>
      <Demo name="ChoiceChips" use={g.uses.ChoiceChips}>
        <State label={`wrap, ${g.states.interactive}`}>
          <ChoiceChips ids={["0", "1", "2", "3"]} labels={labels} value={chip} onChange={setChip} ariaLabel={g.sample.title} wrap />
        </State>
        <State label={`quiet: a thin edge and no fill, 36 px under a computer's pointer (a form of many questions), ${g.states.interactive}`}>
          <ChoiceChips ids={["0", "1", "2", "3"]} labels={labels} value={chip} onChange={setChip} ariaLabel={g.sample.title} wrap quiet />
        </State>
        <State label={`counts, line, ${g.states.interactive}`}>
          <ChoiceChips ids={["0", "1", "2", "3"]} labels={labels} value={chip} onChange={setChip} ariaLabel={g.sample.title} line counts={{ "0": 32, "1": 15, "2": 12, "3": 1 }} bleed="" />
        </State>
        <State label="missing: a choice that found nothing, a dashed outline and muted words, still chosen like any other">
          <ChoiceChips ids={["0", "1", "2"]} labels={labels} value={chip} onChange={setChip} ariaLabel={g.sample.title} wrap look={{ "2": "missing" }} />
        </State>
        <State label="unsure and closed: the answer &quot;not sure&quot; dashed; one that cannot hold here struck through, not chosen, its reason beside the row">
          <ChoiceChips ids={["0", "1", "2", "3"]} labels={labels} value={chip === "0" ? "1" : chip} onChange={setChip} ariaLabel={g.sample.title} wrap look={{ "0": "closed", "3": "unsure" }} />
        </State>
        <State label="counts, one that would show nothing: dimmed in place">
          <ChoiceChips ids={["0", "1", "2"]} labels={labels} value="0" onChange={() => {}} ariaLabel={g.sample.title} wrap counts={{ "0": 32, "1": 15, "2": 0 }} />
        </State>
        <State label={`other, ${g.states.interactive}`}>
          <ChoiceChips ids={["0", "1", "2"]} labels={labels} value={own} onChange={(id) => setOwn((k) => (k === id ? null : id))} ariaLabel={g.sample.title} wrap other={{ label: g.sample.other, open: own === "other", onToggle: () => setOwn((k) => (k === "other" ? null : "other")) }} />
          {own === "other" && <NumberField label={g.sample.otherField} unit="months" value={null} isEntered={false} validate={() => null} onCommit={() => {}} onReset={() => {}} optional inputMode="numeric" />}
        </State>
      </Demo>
      <Demo name="ChoicePair, ChoiceTray" use={g.uses.ChoicePair}>
        <State label={`the hint, then a row of choices, ${g.states.interactive}`} wide>
          <ChoiceTrayDemo />
        </State>
      </Demo>
    </>
  );
}

function Chips(): ReactElement {
  const w = g.sample.list;
  const words = { confirm: w.confirm, confirmYes: w.yes, confirmNo: w.no, rename: w.rename, remove: w.remove, renameField: w.renameField };
  const [names, setNames] = useState<Readonly<Record<string, string>>>({});
  const [order, setOrder] = useState(["a", "b", "c"]);
  const [on, setOn] = useState<string | null>("b");
  const [added, setAdded] = useState(false);
  const label = (id: string): string => names[id] ?? defined(w.items[["a", "b", "c"].indexOf(id)], "a, b, c].indexOf(id) is inside w.items[");
  const sites = [{ id: "x", label: w.items[0], href: "/kit" }, { id: "y", label: w.items[1], href: "/kit" }, { id: "z", label: w.longItem, href: "/kit" }];
  return (
    <>
      <Demo name="ChipList" use={g.uses.ChipList}>
        <State label="items (links), no editing">
          <ChipList heading={w.heading} note={w.note} items={sites} value="y" words={words} />
        </State>
        <State label={`editable chosen item (pencil, bin), ${g.states.interactive}, ${g.states.draggable}`}>
          <ChipList
            heading={w.heading}
            items={order.map((id) => ({ id, label: label(id), editable: true, movable: true }))}
            value={on}
            words={words}
            onSelect={setOn}
            onRename={(id, name) => setNames((n) => ({ ...n, [id]: name || label(id) }))}
            onDelete={(id) => setOrder((o) => o.filter((x) => x !== id))}
            onMove={(id, to) => setOrder((o) => { const r = o.filter((x) => x !== id); r.splice(to, 0, id); return r; })}
            add={{ label: w.add, onClick: () => setOrder((o) => (o.length < 5 ? [...o, `n${o.length}`] : o)) }}
            footer={<p className="text-sm text-muted-foreground">{w.foot}</p>}
          />
        </State>
        <State label="headingHidden, links in a card that shows its own title (the first page's guide door)">
          {/* p-5! wins over the card's own default padding (p-4 md:p-6) */}
          <Card className="p-5! flex flex-col gap-3">
            <span className="text-lg font-semibold">{w.heading}</span>
            <ChipList heading={w.heading} headingHidden items={sites} value={null} footer={<p className="text-sm text-muted-foreground">{w.foot}</p>} />
          </Card>
        </State>
        <State label="add chip alone, expanded">
          <ChipList heading={w.heading} items={[]} value={null} words={words} add={{ label: w.add, onClick: () => setAdded((v) => !v), expanded: added }} />
        </State>
      </Demo>
      <Demo name="MenuPicker" use={g.uses.MenuPicker}>
        <State label={`in a heading, items you added (pencil, bin), the add row last, ${g.states.interactive}`} wide>
          <h3 className="text-2xl font-semibold leading-relaxed">
            {g.sample.title}{" "}
            <MenuPicker
              name={w.heading}
              placeholder={w.heading}
              items={[...sites.slice(0, 2).map((x) => ({ ...x, href: undefined })), ...order.map((id) => ({ id, label: label(id), editable: true }))]}
              value={on}
              words={words}
              onSelect={setOn}
              onRename={(id, name) => setNames((n) => ({ ...n, [id]: name || label(id) }))}
              onDelete={(id) => setOrder((o) => o.filter((x) => x !== id))}
              add={{ label: w.add, onClick: () => setOrder((o) => (o.length < 5 ? [...o, `n${o.length}`] : o)) }}
            />
          </h3>
        </State>
        <State label="nothing chosen yet: the placeholder">
          <MenuPicker name={w.heading} placeholder={w.heading} items={sites} value={null} />
        </State>
        <State label="buttonLabel: the button names the list and its count; the chosen item is marked in the list, and an item is deleted after a question">
          <MenuPicker name={w.heading} placeholder={w.heading} buttonLabel={g.sample.menuFace} items={order.map((id) => ({ id, label: label(id), editable: true }))} value={on} words={words} onSelect={setOn} onDelete={(id) => setOrder((o) => o.filter((x) => x !== id))} add={{ label: w.add, onClick: () => setOrder((o) => (o.length < 5 ? [...o, `n${o.length}`] : o)) }} />
        </State>
      </Demo>
    </>
  );
}

/**
 * FormulaBlock's working states, built as a figure's sheet builds them (lib/working.ts): a stock share with its values put in, a company's
 * assets as a sum written out in a line that runs past a phone's width, and the lines of a difference and of a sum. Made-up figures.
 */
function WorkedStates({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  const millions = (value: number): SiteValue => ({ ...s.sourced, value, unit: "nis_millions" });
  const exposure = computedInputs.names.stock_market_exposure ?? "stock_market_exposure";
  const assets = computedInputs.names.total_assets ?? "total_assets";
  const share = { [exposure]: millions(1325.38), [assets]: millions(1332.41) };
  const shareWorking = { kind: "formula", entry: "F-87", line: 0, symbols: { [exposure]: "E", [assets]: "A" } } as const;
  const shareValue = computed((1325.38 / 1332.41) * 100, "pct", "F-87", share, { today, working: shareWorking });
  const tracks = Object.fromEntries(g.sample.working.tracks.map((name, i) => [name, millions(1234.56 * (i + 1))]));
  const tracksWorking = { kind: "formula", entry: "F-99", line: 0, symbols: {}, terms: "A_i" } as const;
  const tracksValue = computed(Object.values(tracks).reduce((t, v) => t + (v.value as number), 0), "nis_millions", "F-99", tracks, { today, working: tracksWorking });
  const worked = (value: SiteValue, working: FormulaWorking, tex: string): ReactElement => {
    const inputs = (value.computed_from?.inputs ?? {}) as Readonly<Record<string, SiteValue>>;
    const head = headText(value, false);
    return (
      <FormulaBlock
        variant="worked"
        label={formulaNames[working.entry]}
        tex={tex}
        values={withValues(tex, working, inputs, digitsFor(head))}
        result={head}
        rows={keyOfLine(tex, formulaKeys[working.entry]?.symbols ?? [], working, inputs).map((r) => ({ tex: r.tex, words: r.words, inputs: r.inputs.map((x) => ({ key: x.key, name: x.key, value: <Num value={x.input} /> })) }))}
        where={provenanceWords.formulaSheet.where}
      />
    );
  };
  const left: SiteValue = { ...s.comp, value: 102_345 };
  const paid: SiteValue = { ...s.ent, value: 70_000 };
  const gain: SiteValue = { ...s.comp, value: 32_345 };
  const receipt = (lines: readonly [string, SiteValue, "minus" | "plus" | null][], result: string) => (
    <FormulaBlock variant="receipt" label={provenanceWords.computed.working} lines={lines.map(([name, v, sign]) => ({ key: name, sign, name, value: <Num value={v} /> }))} result={result} />
  );
  return (
    <>
      <State label="worked: one figure's line in symbols, the same line with its values put in, and the figure as its head shows it; the key gives each symbol its words and the figure's own input, which opens its sheet (a provident track's stock share)">
        {worked(shareValue, shareWorking, String.raw`s = \frac{E}{A} \times 100`)}
      </State>
      <State label="worked, a sum written out: the line with its values runs past a phone's width and scrolls inside its box, its edge fading where more of it lies; a symbol several inputs stand for lists each by its name (a company's assets in a product)">
        {worked(tracksValue, tracksWorking, String.raw`S = \sum_i A_i`)}
      </State>
      <State label="receipt of a difference: the two figures as the page writes them, a minus at the start of the line it takes away, then = and the result">
        {receipt([[investWords.receipt.left, left, null], [investWords.receipt.paidInToday, paid, "minus"]], headText(gain, false))}
      </State>
      <State label="receipt of a sum: each part as the page writes it, a plus at the start of each line after the first, then = and the total">
        {receipt([[investWords.receipt.paidInToday, paid, null], [investWords.receipt.gain, gain, "plus"]], headText(left, false))}
      </State>
    </>
  );
}

/**
 * CatchMark's states: calculated figures, plain in the ink around them, with a mark only where they carry a catch, by its kind for the
 * reader, each a filled circle (a "?" stays outlined): the grey "*" of an assumption, the amber "~" of something uncertain (the site's
 * reading, what is not known, or a weak source), the grey clock of a date, and one mark for a figure of two kinds; each held to the figure's last digit in a narrow column; a difference of figures in
 * sight carries none; a figure whose source's terms require a line beside it, drawn as a sourced one; a column whose figures share a flag,
 * said in its head; a view whose figures share a flag, said once after its title; and the chips that head the parts of a catch's sheet.
 */
function CatchStates({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  const weakInput: SiteValue = { ...s.sourced, value: 400, source: { ...s.sourced.source, strength: "institution" } };
  const doubted = computed(1500, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, labels: [{ code: "cautious", ruleId: "TXF-04", notKnown: "documents" }] });
  const weak = computed(1900, "nis", "F-08", { [g.sampleAbout]: weakInput }, { today, about: g.sampleAbout });
  const flagged = computed(2100, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, flags: ["G-14"] });
  const carried = differenceOf([g.sample.barA, flagged], [g.sample.barB, s.sourced], "F-08", { today, about: g.sample.diff });
  const caveated = computed(1700, "nis", "F-21", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, caveat: { id: "F-21", ...g.sample.caveat } });
  const obliged: SiteValue = { ...computed(3.62, "nis", "F-84", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout }), obligation: g.sample.obligation };
  const column = [1, 2, 3].map((i) => computed(100 * i, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, flags: i === 3 ? ["G-14", "TXS-18"] : ["G-14"] }));
  const assumed = computed(1300, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, flags: ["TXS-18"] });
  const read = computed(1400, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, labels: [{ code: "reading", ruleId: "TXF-08" }] });
  const dated = computed(1600, "nis", "F-08", { [g.sampleAbout]: s.stale }, { today, about: g.sampleAbout });
  const twoKinds = computed(1800, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, flags: ["G-14", "TXS-18"] });
  return (
    <Grid>
      <State label="no catch: plain digits in the ink around them, nothing to tap">
        <p className="text-sm">{g.sample.sentenceBefore} <Num value={s.comp} /> {g.sample.sentenceAfter}</p>
      </State>
      <State label="an assumption the figure rests on (an engine flag of that kind, a caveat): the grey '*'">
        <p className="text-sm">
          <Num value={assumed} /> · <Num value={caveated} />
        </p>
      </State>
      <State label="something uncertain: the site's reading, a doubt (its cautious reading), what is not known (a flag of that kind), a weak source (a company's document out of its context): the amber '~'">
        <p className="text-sm">
          <Num value={read} /> · <Num value={doubted} /> · <Num value={flagged} /> · <Num value={weak} />
        </p>
      </State>
      <State label="a date: what it rests on is older than its cadence: the grey clock">
        <p className="text-sm"><Num value={dated} /></p>
      </State>
      <State label="catches of two kinds on one figure: one mark, the uncertain '~' over the '*'; the sheet says each under its chip">
        <p className="text-sm"><Num value={twoKinds} /></p>
      </State>
      <State label="KindChip: the chip that heads each part of a catch's sheet, a pill in its mark's fill with the kind's glyph and its words; a weak source's chip is its strength's word; a date's chip is the date, after 'not updated since' for a figure that may have changed (the '~') or 'from' for a date it changes on (the clock)">
        <span className="flex flex-wrap gap-2">
          <KindChip kind="assumption" />
          <KindChip kind="reading" />
          <KindChip kind="not-known" />
          <KindChip kind="institution" />
          <KindChip kind="secondary" />
          <KindChip kind="stale" date={{ iso: today, lead: `${provenanceWords.stale.before} ` }} />
          <KindChip kind="date" date={{ iso: today, lead: helpWords.aheadFrom }} />
        </span>
      </State>
      <State label="a narrow column: the mark stays on the line of the figure's last digit">
        <p className="w-20 text-sm">{g.sample.sentenceBefore} <Num value={doubted} /></p>
      </State>
      <State label="figure size: the same mark beside a headline figure">
        <span className="figure"><Num value={weak} size="figure" /></span>
      </State>
      <State label="a difference of figures in sight: no mark, since its catches are its inputs', said where they stand">
        <p className="text-sm"><Num value={carried} /></p>
      </State>
      <State label="a caveat, an assumption the value rests on: a catch of its own, its sentence in the sheet">
        <p className="text-sm"><Num value={caveated} /></p>
      </State>
      <State label="a line the source's terms require (obligation): drawn as a sourced figure, its sheet shows its sources and that line">
        <p className="text-sm"><Num value={obliged} /></p>
      </State>
      <State label="a column whose every figure carries one flag: the mark once in its head, the cells keep only what is theirs" wide>
        <ChartTable
          rowHead={g.sample.yearWord}
          columns={[{ id: "f", head: g.sample.column, figures: { name: g.sample.column, values: column } }]}
          rows={column.map((v, i) => ({ key: i, head: i + 1, cells: [<Num key="f" size="cell" value={v} />] }))}
        />
      </State>
      <State label="a view whose two figures share a flag: one mark after its title says it, naming what they are; a flag one figure carries stays on it" wide>
        <ViewCatchState today={today} />
      </State>
    </Grid>
  );
}

/** A view of three figures: two share a flag, said once after the view's title; the first also carries a flag of its own, the third another. */
function ViewCatchState({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  const at = (n: number, flags: readonly string[]) => computed(n, "nis", "F-08", { [g.sampleAbout]: s.sourced }, { today, about: g.sampleAbout, flags });
  const [a, b, c] = [at(100, ["G-14", "TXS-18"]), at(200, ["G-14"]), at(300, ["G-27"])];
  const said = useViewCatches()([a, b, c]);
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="font-semibold">
        <HeldMark words={g.sample.column} mark={<ListCatchMark said={said} name={g.sample.column} scope="list" />} />
      </p>
      <CatchesSaid catches={said.catches}>
        <p>
          <Num value={a} /> · <Num value={b} /> · <Num value={c} />
        </p>
      </CatchesSaid>
    </div>
  );
}

/** The gallery's page carries no rule records and no glossary rows: the demos of a rule's title (a titled chip, a title row, the words a
 *  rule states) get one sample record of their own, and one sample term to stand beside them. */
function SampleRules({ today, children }: { readonly today: string; readonly children: ReactNode }): ReactElement {
  const rules: Readonly<Record<string, RuleRecord>> = { "TXS-05": { id: "TXS-05", title: "Capital gains tax withheld at source", title_he: "ניכוי מס רווח הון במקור", scope: "general", strength: "primary", dimensions: [], likely_to_change: "no", il_finance_file: "tax-securities-israeli.md", figures: {}, checked: today } };
  const r = g.sample.ruled;
  const terms = { [r.besideTerm]: { he: r.besideTerm, explanation: r.termExplanation, variants: [], ruleIds: [], source: null, where: [], wrapperIds: [], exposureIds: [], guideIds: [] } };
  // marked, so the layout check's rule step leaves these phrases out: their cards show this sample record, not the rule's file
  return (
    <ProvenanceProvider data={{ rules, terms, dimensions: {}, today }}>
      <div data-sample-rules className="contents">
        {children}
      </div>
    </ProvenanceProvider>
  );
}

/** AbroadNote: three made-up countries, the note opening on the second; the third has nothing like the page's product. */
function AbroadDemo({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  const w = g.sample.abroad;
  const facts = [<Num key="a" value={s.sourced} />, <Num key="b" value={{ ...s.sourced, value: w.said, unit: "text" }} display={w.said} />, <Num key="c" value={s.rate} />];
  const source = { publishers: [w.publisher], href: "#" };
  const places: readonly AbroadPlace[] = [
    { id: "a", name: defined(w.places.a, "w.places.a is set here"), product: "ABC", title: w.title, body: w.body, source, facts, checked: today },
    { id: "b", name: defined(w.places.b, "w.places.b is set here"), product: "XYZ", title: w.titleB, body: w.body, source, facts, checked: today },
    { id: "c", name: defined(w.places.c, "w.places.c is set here"), body: w.none, checked: today },
  ];
  return (
    <Demo name="AbroadNote" use={g.uses.AbroadNote}>
      <State label={`opens on b, the closest match; c found nothing like it, ${g.states.interactive}`} wide>
        <AbroadNote places={places} start="b" heads={w.heads} />
      </State>
    </Demo>
  );
}

function Words({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  return (
    <>
      <AbroadDemo today={today} />
      <Demo name="IdRef" use={g.uses.IdRef}>
        <Grid>
          <State label="rule: its title, where the chip names the rule itself (a figure's sheet's rules, the rule a run stopped on); opens its card"><SampleRules today={today}><div><IdRef id="TXS-05" /></div></SampleRules></State>
          <State label="rule the page does not hold: 'חוק או כלל', and its card says so"><div><IdRef id="TXS-05" /></div></State>
          <State label="parameter: its name, goes to its card on /parameters"><div><IdRef id="P-01" /></div></State>
          <State label="open question: opens the question sheet"><div><IdRef id="TX2 OQ6" /></div></State>
          <State label="ends a sentence: the full stop is passed as end and stays on the chip's line, with no gap before it (guard 20)"><p className="w-56">{g.sample.chipSentence} <IdRef id="TX2 OQ6" end="." /></p></State>
        </Grid>
      </Demo>
      <Demo name="StrengthLabel, ReadingTag" use={g.uses.StrengthLabel}>
        <Grid>
          <State label="primary: plain"><div><StrengthLabel strength="primary" /></div></State>
          <State label="institution: caution"><div><StrengthLabel strength="institution" /></div></State>
          <State label="secondary: caution, only a leftover still listed in unofficial-leftovers.json (nothing new unofficial is cited)"><div><StrengthLabel strength="secondary" /></div></State>
          <State label="open: blocked, with a lock"><div><StrengthLabel strength="open" /></div></State>
          <State label="entered: blue"><div><StrengthLabel strength="entered" /></div></State>
          <State label="ReadingTag: the engine's reading label, never secondary"><div><ReadingTag /></div></State>
          <State label="ReadingTag held, not shown: its place kept empty on a line that is always there (a card that may come to rest on a reading)"><div className="flex items-center gap-2 text-xs text-muted-foreground"><span>אינפלציה 2%</span><ReadingTag held shown={false} /></div></State>
          <State label="ReadingTag held, shown: the same box, so nothing moves"><div className="flex items-center gap-2 text-xs text-muted-foreground"><span>אינפלציה −1%</span><ReadingTag held /></div></State>
        </Grid>
      </Demo>
      <Demo name="MixedName" use={g.uses.MixedName}>
        <Grid>
          <State label="a Hebrew name that starts with Latin letters"><div>הקרן <MixedName>MTF סל (4D) S&P 500</MixedName>, בחשבון</div></State>
          <State label="a Latin name keeps its own direction"><div>הקרן <MixedName>iShares Core S&P 500 UCITS ETF</MixedName>, בחשבון</div></State>
          <State label="NameLine: a name on a line of its own, cut at its end in reading order (the brand always shows)"><div className="w-48 text-sm"><NameLine className="truncate">iShares Core S&P 500 UCITS ETF USD (Accumulating)</NameLine><NameLine className="line-clamp-2">ילין לפידות מחקה (4D) S&P 500</NameLine></div></State>
          <State label="keepTitleWhole: a document's title in a narrow line; the Latin run stays on one line and the quoted name keeps its order"><p className="w-56 text-xs text-link">{keepTitleWhole(g.sample.docTitle)}</p></State>
          <State label='gershayim: an abbreviation stored with a plain double quote (אג"ח, מק"מ) is drawn with the Hebrew gershayim, as a glossary card, the search and the not-covered list show it (copy 10.4)'><p>{gershayim('אג"ח · מק"מ · חש"ב')}</p></State>
        </Grid>
      </Demo>
      <Demo name="AlsoChanged" use={g.uses.AlsoChanged}>
        <Grid>
          <State label="in a line of a row (the account list)"><div className="text-xs"><AlsoChanged what={investWords.pair.movedFund} back={investWords.pair.moveBackTo("פסגות")} onBack={() => undefined} /></div></State>
          <State label="stacked at the end of a narrow cell (the fund list)"><div className="text-xs"><AlsoChanged stack what={investWords.pair.movedHouse("IBKR")} back={investWords.pair.moveBackTo("IBI")} onBack={() => undefined} /></div></State>
        </Grid>
      </Demo>
      <Demo name="Ruled" use={g.uses.Ruled}>
        <SampleRules today={today}>
          <Grid>
            <State label="one rule: the words that state it open its card; the full stop follows the words directly"><p className="w-56">{g.sample.ruled.before} <Ruled id="TXS-05">{g.sample.ruled.words}</Ruled>.</p></State>
            <State label="several rules on one phrase: open the list of their titles, under name"><p className="w-56"><Ruled id={["TXS-05", "TXS-06", "TXS-09"]} name={g.sample.ruled.severalName}>{g.sample.ruled.several}</Ruled> {g.sample.ruled.severalAfter}.</p></State>
            <State label="a one-letter prefix stays outside the link, on one line with it"><p className="w-56">{g.sample.ruled.prefixBefore} <Ruled id="TXS-05" prefix="ב">{g.sample.ruled.prefixWords}</Ruled>.</p></State>
            <State label={`beside a sourced figure and a glossary term: solid grey for a figure and for words a rule states, dotted grey for a term; teal under the pointer, on focus and while the sheet is open, ${g.states.interactive}`}><p className="w-56">{g.sample.ruled.beside} <Num value={s.sourced} /> {g.sample.ruled.besideMid} <Term id={g.sample.ruled.besideTerm}>{g.sample.ruled.besideTerm}</Term> {g.sample.ruled.besideAfter} <Ruled id="TXS-05">{g.sample.ruled.besideWords}</Ruled>.</p></State>
            <State label="a glossary term and a sourced figure inside the words a rule states: a press on either opens its own sheet, on the rule's words around them the rule's card; by keys alike"><p className="w-56" data-nested-marks>{g.sample.ruled.before} <Ruled id="TXS-05">{g.sample.ruled.nestedWords} <Term id={g.sample.ruled.besideTerm}>{g.sample.ruled.besideTerm}</Term> {g.sample.ruled.nestedMid} <Num value={s.sourced} /></Ruled>.</p></State>
            <State label="no ids: the words, plain"><p className="w-56">{g.sample.ruled.before} <Ruled id={[]}>{g.sample.ruled.words}</Ruled>.</p></State>
          </Grid>
        </SampleRules>
      </Demo>
      <Demo name="RuleTitleRow, RuleTitleList" use={g.uses.RuleTitleRow}>
        <Grid>
          <State label="a row that is the rule itself: its title is the link and opens its card; no code (the list several rules' words open, a company page's terms)">
            <SampleRules today={today}>
              <ul className="flex flex-col border-y border-border"><li><RuleTitleRow id="TXS-05" /></li></ul>
            </SampleRules>
          </State>
          <State label="a rule the page does not hold: 'חוק או כלל', still opening its card">
            <ul className="flex flex-col border-y border-border"><li><RuleTitleRow id="TXS-05" /></li></ul>
          </State>
          <State label="RuleTitleList: the rules under a text whose words cannot open them (a '?' sheet, a glossary card, a checklist row's 'מאיפה זה'), one row each; no chip, no count">
            <SampleRules today={today}>
              <div className="flex flex-col gap-2"><p className="text-sm text-muted-foreground">{g.sample.helpText.text}</p><RuleTitleList ids={["TXS-05", "TXS-06"]} /></div>
            </SampleRules>
          </State>
          <State label="no ids: renders nothing"><div><RuleTitleList ids={[]} /></div></State>
        </Grid>
      </Demo>
      <Demo name="Sentence, Tpl" use={g.uses.Sentence}>
        <Grid>
          <State label={`${g.states.sourced} / ${g.states.computed} / ${g.states.entered}`}>
            <Sentence size="sm" measure>
              {g.sample.sentenceBefore} <Num value={s.sourced} display="8" /> {g.sample.sentenceMid} <Num value={s.comp} /> {g.sample.sentenceAfter} <TextLink to="/kit">{g.sample.sentenceLink}</TextLink>, <Num value={s.ent} />.
            </Sentence>
          </State>
          <State label={`${g.states.stale}, tone=muted`}>
            <Sentence size="sm" tone="muted" t="{a} · {b}" vars={{ a: <Num value={s.stale} />, b: <Num value={s.rate} /> }} />
          </State>
          <State label="An empty value whose rule is open (source strength open): the open question and its lock, never null or unknown">
            <Sentence size="sm" t="{a} · {b}" vars={{ a: <Num value={s.open} />, b: <Num value={s.rate} /> }} />
          </State>
          <State label="doubt: the record itself doubts the figure (SiteValue.doubt): an amber tint and the caution icon, wherever it shows; its sheet says the doubt">
            <Sentence size="sm" t="{a} · {b}" vars={{ a: <Num value={{ ...s.rate, doubt: g.sample.doubt }} />, b: <Num value={s.rate} /> }} />
          </State>
          <State label="In an upcoming callout: the figure that starts later leaves out its mark, since the box says it (the sheet still says when)">
            <Callout tone="upcoming" title="עומד להשתנות">
              <Sentence size="sm" t="{a} · {b}" vars={{ a: <Num value={{ ...s.rate, effective_from: "2099-01-01" }} />, b: <Num value={s.rate} /> }} />
            </Callout>
          </State>
          <State label="StaleSaid: under a notice that already says the source is old, the figure leaves out its clock (the sheet still says it)">
            <StaleSaid>
              <Sentence size="sm" tone="muted" t="{a} · {b}" vars={{ a: <Num value={s.stale} />, b: <Num value={s.rate} /> }} />
            </StaleSaid>
          </State>
          <State label="Tpl">
            <Tpl t="{a} · {b}" vars={{ a: <Num value={s.sourced} display="8" />, b: <Num value={s.comp} /> }} />
          </State>
          <State label="a shekel figure of a billion or more: its short form on a phone, so a fixed column never cuts it (figureFit)">
            <Tpl t="{a} · {b}" vars={{ a: <Num value={{ ...s.comp, value: 2_345_678_901 }} />, b: <Num value={{ ...s.comp, value: 1_234_567_890_123 }} /> }} />
          </State>
        </Grid>
      </Demo>
      <Demo name="LongestCase" use={g.uses.LongestCase}>
        <Grid>
          <State label={g.states.entered}>
            <LongestCase cases={[<Sentence key="long" size="sm">{g.uses.LongestCase}</Sentence>]}>
              <Sentence size="sm">{g.sample.sentenceBefore}</Sentence>
            </LongestCase>
          </State>
        </Grid>
      </Demo>
      <Demo name="HoldTallest" use={g.uses.HoldTallest}>
        <Grid>
          <State label="three cases measured once; the block holds the tallest">
            <div className="w-64 border border-dashed border-border">
              <HoldTallest id="demo" cases={() => [1, 2, 3].map((n) => <Sentence key={n} size="sm">{Array.from({ length: n }, () => g.sample.sentenceBefore).join(" ")}</Sentence>)}>
                <Sentence size="sm">{g.sample.sentenceBefore}</Sentence>
              </HoldTallest>
            </div>
          </State>
        </Grid>
      </Demo>
      <Demo name="InputSlot" use={g.uses.InputSlot}>
        <Grid>
          <State label={`${g.states.entered}, ${g.states.filled}, chars=10`}>
            <Sentence size="sm" measure>
              {g.sample.sentenceBefore} <InputSlot>
                <Num value={asField(s.ent)} />
              </InputSlot>{" "}
              {g.sample.sentenceMid} <InputSlot>
                <Num value={asField(s.sourced)} display="8" />
              </InputSlot>
              .
            </Sentence>
          </State>
        </Grid>
      </Demo>
      <Demo name="Stat, StatRow" use={g.uses.Stat}>
        <State label="StatRow cols=3">
          <StatRow cols={3}>
            <Stat label={g.sample.statLabels[0]} tone="value" note={g.sample.note}>
              <Num value={s.comp} />
            </Stat>
            <Stat label={g.sample.statLabels[1]} tone="alt">
              <Num value={s.comp2} />
            </Stat>
            <Stat label={g.sample.statLabels[2]}>
              <Num value={s.stale} />
            </Stat>
          </StatRow>
        </State>
      </Demo>
      <Demo name="StatTile" use={g.uses.StatTile}>
        <State label="StatRow cols=tiles: three in a row from lg, one under another below" wide>
          <StatRow cols="tiles">
            <StatTile label={g.sample.statLabels[0]} note={g.sample.note}>
              <Num value={s.comp} />
            </StatTile>
            <StatTile label={g.sample.statLabels[1]} note={g.sample.note}>
              <Num value={s.comp2} />
            </StatTile>
            <StatTile label={g.sample.statLabels[2]} note={g.sample.note}>
              <Num value={s.stale} />
            </StatTile>
          </StatRow>
        </State>
      </Demo>
      <Demo name="KeyValue, KeyValueList" use={g.uses.KeyValue}>
        <Grid>
          <State label="KeyValue">
            <dl className="flex flex-col">
              <KeyValue label={g.sample.kv[0]}>
                <Num value={s.rate} size="cell" />
              </KeyValue>
              <KeyValue label={g.sample.kv[1]} size="base">
                <Num value={s.rate} size="cell" />
              </KeyValue>
              <KeyValue label={g.sample.kv[2]}>
                <Num value={s.sourced} size="cell" display="12" />
              </KeyValue>
            </dl>
          </State>
          <State label="KeyValueList">
            <KeyValueList items={g.sample.cards.map((c) => ({ ...c, value: <Num value={s.sourced} />, tag: <Tag tone="positive">{g.states.sourced}</Tag> }))} />
          </State>
          <State label="KeyValueList rows">
            <KeyValueList rows items={g.sample.cards.map((c) => ({ ...c, value: <Num value={s.sourced} /> }))} />
          </State>
          <State label="KeyValueList plain wide: a 14 rem label column, for labels that run to a phrase">
            <Card className="flex flex-col gap-3">
              <KeyValueList plain wide items={[{ id: "long", label: g.sample.longTag, value: <Num value={s.sourced} /> }, ...g.sample.cards.slice(0, 1).map((c) => ({ ...c, value: <Num value={s.sourced} /> }))]} />
            </Card>
          </State>
          <State label="KeyValueList plain: the same rows between hairlines, inside a card that holds more">
            <Card className="flex flex-col gap-3">
              <p className="font-semibold">{g.sample.title}</p>
              <KeyValueList plain items={g.sample.cards.map((c) => ({ ...c, value: <Num value={s.sourced} />, tag: c.id === g.sample.cards[0].id ? <Tag tone="positive">{g.states.sourced}</Tag> : undefined }))} />
            </Card>
          </State>
        </Grid>
      </Demo>
      <Demo name="NameList" use={g.uses.NameList}>
        <Grid>
          <State label="size=sm, two links">
            <p>
              <NameList lead={g.sample.companyLead} items={g.sample.companies.slice(0, 2).map((name) => ({ name, href: "/kit" }))} />
            </p>
          </State>
          <State label="size=xs, one link">
            <NameList size="xs" lead={g.sample.companyLead} items={[{ name: g.sample.companies[2], href: "/kit" }]} />
          </State>
          <State label="size=sm, buttons">
            <p>
              <NameList lead={g.sample.fundsLead} items={g.sample.funds.map((name) => ({ name, id: name, onOpen: () => {} }))} />
            </p>
          </State>
        </Grid>
      </Demo>
      <Demo name="NoteList" use={g.uses.NoteList}>
        <State label="NoteList" wide>
          <NoteList items={[...g.sample.notes]} />
        </State>
      </Demo>
      <Demo name="ProseList" use={g.uses.ProseList}>
        <State label="ProseList" wide>
          <ProseList items={[...g.sample.notes]} />
        </State>
      </Demo>
      <Demo name="FactList" use={g.uses.FactList}>
        <State label="three facts: side by side where the box has room, one under the other where it has not" wide>
          <FactList items={g.sample.facts.map((f, i) => ({ id: String(i), lead: f.lead, body: f.body }))} />
        </State>
      </Demo>
      <Demo name="PointList" use={g.uses.PointList}>
        <Grid>
          <State label="points: in no order, each a title and its sentences">
            <PointList items={g.sample.facts.slice(0, 2).map((f, i) => ({ id: String(i), title: f.lead, body: f.body }))} />
          </State>
          <State label="steps: moments in order, each with its number">
            <PointList variant="steps" items={g.sample.facts.map((f, i) => ({ id: String(i), title: f.lead, body: f.body }))} />
          </State>
        </Grid>
        <State label="pairs: many short points, two side by side where the box is 34rem wide, the last odd one across both" wide>
          <PointList variant="pairs" items={g.sample.facts.map((f, i) => ({ id: String(i), title: f.lead, body: f.body }))} />
        </State>
      </Demo>
      <Demo name="DotStrip" use={g.uses.DotStrip}>
        <Grid>
          <State label="a rule with limits: dashed lines at 75 and 120, its words beside them ending on a ?, two dots close enough to share a lane (made-up shares)">
            <DotStripDemo values={[96.2, 99.1, 99.5, 100.1, 100.3, 97.1]} rule="band" />
          </State>
          <State label="a rule with no limits: its words across the top, the two named ends far apart (made-up shares)">
            <DotStripDemo values={[38.1, 45.4, 52.0, 58.3, 68.8, 99.5]} rule="note" />
          </State>
        </Grid>
        <State label="at a phone's width (242 px, the chart's box at 320): a rule's words on more than one line, the names row under them (made-up shares)">
          <div className="max-w-[242px]">
            <DotStripDemo values={[0.3, 4.1, 9.8, 14.6, 22.4]} rule="long-note" />
          </div>
        </State>
      </Demo>
      <Demo name="DotLine" use={g.uses.DotLine}>
        <State label="what a calculation runs on: whose numbers they are, the figures and an action at the end, joined by dots; an empty part leaves no dot" wide>
          <DotLine items={[g.sample.dotLine.site, g.sample.dotLine.ret, false, g.sample.dotLine.today]} />
        </State>
      </Demo>
      <Demo name="SourceLine, GapNote" use={g.uses.SourceLine}>
        <State label="SourceLine">
          <SourceLine lead={g.sample.sourceLead} items={[...g.sample.sourceItems]} />
        </State>
        <State label="GapNote">
          <GapNote reason={g.sample.reason} />
        </State>
        <State label="GapNote with its mark, among a card's own lines (a fee left out for a price not given)">
          <GapNote mark label={dealWords.unpriced.label.f} reason={dealWords.unpriced.noPrice(null)} />
        </State>
      </Demo>
      <Demo name="PrintedText, PrintedQuotes, DoubtNote" use={g.uses.PrintedText}>
        <State label="PrintedText: a record's own Hebrew with its figures isolated" wide>
          <p className="text-sm max-w-measure">
            <PrintedText text={g.sample.printed} />
          </p>
        </State>
        <State label="PrintedQuotes: a document's terms quoted word for word in a muted box, one quote a line" wide>
          <PrintedQuotes quotes={[g.sample.printed, g.sample.doubt]} />
        </State>
        <State label="DoubtNote: a record's doubt beside its figure" wide>
          <DoubtNote text={g.sample.doubt} className="text-sm" />
        </State>
      </Demo>
    </>
  );
}

function Fields({ today }: { readonly today: string }): ReactElement {
  const [a, setA] = useState<number | null>(1000);
  const [b, setB] = useState<number | null>(3000);
  const [c, setC] = useState<number | null>(1000);
  const [signedValue, setSignedValue] = useState<number | null>(-2);
  const [years, setYears] = useState<number | null>(10);
  const [years2, setYears2] = useState<number | null>(25);
  const [pct, setPct] = useState<number | null>(5);
  const [pct2, setPct2] = useState<number | null>(2);
  const [money, setMoney] = useState<number | null>(10_000);
  const [money2, setMoney2] = useState<number | null>(750);
  const [quietAge, setQuietAge] = useState<number | null>(null);
  const [share, setShare] = useState(20);
  const [pick, setPick] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [ticked, setTicked] = useState(true);
  return (
    <>
      <Demo name="NumberField" use={g.uses.NumberField}>
        <div className="field-row grid gap-5 md:grid-cols-2">
          <State label={g.states.empty}>
            <NumberField label={g.sample.field} unit="nis" value={null} isEntered={false} validate={() => null} onCommit={() => undefined} onReset={() => undefined} placeholder="0" />
          </State>
          <State label={`${g.states.filled}, ${g.states.interactive}`}>
            <NumberField label={g.sample.field} unit="nis" value={a} start={1000} isEntered={a !== 1000} validate={(n) => (n < 0 ? g.sample.error : null)} onCommit={(n) => setA(n)} onReset={() => setA(1000)} hint={g.sample.hint} />
          </State>
          <State label={`${g.states.changed}, ${g.states.interactive}`}>
            <NumberField label={g.sample.field} unit="nis" value={b} start={1000} isEntered={b !== 1000} validate={(n) => (n < 0 ? g.sample.error : null)} onCommit={(n) => setB(n)} onReset={() => setB(1000)} />
          </State>
          <State label={g.states.error}>
            <NumberField label={g.sample.field} unit="nis" value={-5} isEntered validate={() => g.sample.error} onCommit={() => undefined} onReset={() => undefined} externalError={g.sample.error} />
          </State>
          <State label={g.states.disabled}>
            <NumberField label={g.sample.field} unit="nis" value={null} isEntered={false} validate={() => null} onCommit={() => undefined} onReset={() => undefined} disabled />
          </State>
          <State label={`validate={amountCheck(1,000,000,000)}, groupAsTyped, ${g.states.interactive}`}>
            <NumberField label={g.sample.field} unit="nis" value={c} start={1000} isEntered={c !== 1000} validate={amountCheck(1_000_000_000)} groupAsTyped onCommit={(n) => setC(n)} onReset={() => setC(1000)} />
          </State>
          <State label={`signed, compact fit, unit="pct": a number that may be below zero, its ± beside the box, ${g.states.interactive}`}>
            <NumberField label={g.sample.field} unit="pct" value={signedValue} start={-2} isEntered={signedValue !== -2} validate={percentCheck({ min: -100, max: 1000 })} signed compact fit onCommit={(n) => setSignedValue(n)} onReset={() => setSignedValue(-2)} />
          </State>
          <State label={`outsideText="2.5" (an address's amount the field refuses), ${g.states.error}`}>
            <NumberField label={g.sample.field} unit="nis" value={null} start={null} optional isEntered validate={nonNegativeCheck} outsideText="2.5" onCommit={() => undefined} onReset={() => undefined} />
          </State>
          <State label="the checks' one message each: nonNegativeCheck(-1), aboveZeroCheck(0), amountCheck(1,000,000,000)(2,000,000,000), yearsCheck({ min: 1, max: 40 })(41), yearsCheck(…)(2.5), ageCheck({ min: 0, max: 120 })(30.5), percentCheck()(101)">
            <p className="flex flex-col gap-1 text-xs text-destructive">
              <span>{nonNegativeCheck(-1)}</span>
              <span>{aboveZeroCheck(0)}</span>
              <span>{amountCheck(1_000_000_000)(2_000_000_000)}</span>
              <span>{yearsCheck({ min: 1, max: 40 })(41)}</span>
              <span>{yearsCheck({ min: 1, max: 40 })(2.5)}</span>
              <span>{ageCheck({ min: 0, max: 120 })(30.5)}</span>
              <span>{percentCheck()(101)}</span>
            </p>
          </State>
        </div>
      </Demo>
      <Demo name="RangeField" use={g.uses.RangeField}>
        <Grid>
          <State label={`${g.states.filled}, ${g.states.interactive}, ${g.states.draggable}`}>
            <RangeField label={g.sample.range} unit="years" unitInLabel value={years} start={10} scale={YEARS_SCALE} isEntered={years !== 10} validate={yearsCheck({ min: 1, max: 40 })} onCommit={(n) => setYears(n)} onReset={() => setYears(10)} inputMode="numeric" />
          </State>
          <State label={`${g.states.changed}, ${g.states.interactive}`}>
            <RangeField label={g.sample.range} unit="years" unitInLabel value={years2} start={10} scale={YEARS_SCALE} isEntered={years2 !== 10} validate={yearsCheck({ min: 1, max: 40 })} onCommit={(n) => setYears2(n)} onReset={() => setYears2(10)} inputMode="numeric" />
          </State>
          <State label={`${g.sample.moneySteps}, ${g.states.interactive}, ${g.states.draggable}`}>
            <RangeField label={g.sample.money} unit="nis" value={money} start={10_000} scale={MONEY_SCALE} isEntered={money !== 10_000} validate={nonNegativeCheck} onCommit={(n) => setMoney(n)} onReset={() => setMoney(10_000)} />
          </State>
          <State label={`${g.states.changed}: ${g.sample.offStep}`}>
            <RangeField label={g.sample.money} unit="nis" value={money2} start={10_000} scale={MONEY_SCALE} isEntered={money2 !== 10_000} validate={nonNegativeCheck} onCommit={(n) => setMoney2(n)} onReset={() => setMoney2(10_000)} />
          </State>
          <State label={g.states.disabled}>
            <RangeField label={g.sample.range} unit="years" unitInLabel value={null} scale={YEARS_SCALE} isEntered={false} validate={() => null} onCommit={() => undefined} onReset={() => undefined} disabled />
          </State>
        </Grid>
      </Demo>
      <Demo name="KnobStrip" use={g.uses.KnobStrip}>
        <State label={`${g.states.interactive}, ${g.states.draggable}`} wide>
          <KnobStrip
            knobs={[
              { id: "years", label: g.sample.range, unit: "years", unitInLabel: true, value: years, start: 10, scale: YEARS_SCALE, isEntered: years !== 10, validate: (n) => (n < 1 || n > 40 ? g.sample.error : null), onCommit: (n) => setYears(n), onReset: () => setYears(10), inputMode: "numeric" },
              { id: "pct", label: g.sample.percent, unit: "pct_per_year", value: pct, start: 5, scale: PCT_SCALE, isEntered: pct !== 5, validate: () => null, onCommit: (n) => setPct(n), onReset: () => setPct(5) },
            ]}
          />
        </State>
        <State label={'layout="tiles": a tap on a tile opens its slider over the page; two then three in a narrow box; a caption under a number'}>
          <div className="max-w-sm">
            <KnobStrip
              layout="tiles"
              knobs={[
                { id: "money", label: g.sample.money, unit: "nis", value: money, start: 10_000, scale: MONEY_SCALE, isEntered: money !== 10_000, validate: nonNegativeCheck, onCommit: (n) => setMoney(n), onReset: () => setMoney(10_000), caption: g.sample.hint },
                { id: "money2", label: g.sample.money, unit: "nis", value: money2, start: 10_000, scale: MONEY_SCALE, isEntered: money2 !== 10_000, validate: nonNegativeCheck, onCommit: (n) => setMoney2(n), onReset: () => setMoney2(10_000) },
                { id: "years", label: g.sample.range, unit: "years", unitInLabel: true, value: years, start: 10, scale: YEARS_SCALE, isEntered: years !== 10, validate: (n) => (n < 1 || n > 40 ? g.sample.error : null), onCommit: (n) => setYears(n), onReset: () => setYears(10), inputMode: "numeric" },
                { id: "pct", label: g.sample.percent, unit: "pct_per_year", value: pct, start: 5, scale: PCT_SCALE, isEntered: pct !== 5, validate: () => null, onCommit: (n) => setPct(n), onReset: () => setPct(5) },
                { id: "pct2", label: g.sample.percent, unit: "pct_per_year", value: pct2, start: 2, scale: PCT_SCALE, isEntered: pct2 !== 2, validate: () => null, onCommit: (n) => setPct2(n), onReset: () => setPct2(2) },
              ]}
            />
          </div>
        </State>
        <State label={'quiet knobs with a head: small words in the heading\'s line, the same popup; an empty one is a blank'}>
          <div className="max-w-xl">
            <KnobStrip
              layout="tiles"
              head={<span className="text-lg font-semibold">{g.sample.range}</span>}
              quietLead={<span>{g.sample.percent}:</span>}
              knobs={[
                { id: "quiet-age", quiet: true, label: g.sample.range, unit: "years", unitInLabel: true, value: quietAge, start: null, optional: true, scale: YEARS_SCALE, isEntered: quietAge !== null, validate: () => null, onCommit: (n) => setQuietAge(n), onReset: () => setQuietAge(null), inputMode: "numeric" },
                { id: "money", label: g.sample.money, unit: "nis", value: money, start: 10_000, scale: MONEY_SCALE, isEntered: money !== 10_000, validate: nonNegativeCheck, onCommit: (n) => setMoney(n), onReset: () => setMoney(10_000) },
                { id: "pct", label: g.sample.percent, unit: "pct_per_year", value: pct, start: 5, scale: PCT_SCALE, isEntered: pct !== 5, validate: () => null, onCommit: (n) => setPct(n), onReset: () => setPct(5) },
              ]}
            />
          </div>
        </State>
      </Demo>
      <Demo name="ChangeChart" use={g.uses.ChangeChart}>
        <State label={`${g.states.interactive}, ${g.states.draggable}`} wide>
          <ChangeChart
            lines={[
              { id: "a", label: g.sample.range, stroke: "stroke-chart-lever-2", fill: "fill-chart-lever-2", ys: Array.from({ length: 21 }, (_, i) => 1000 * Math.pow(1.07, 5 + i * 0.5)) },
              { id: "b", label: g.sample.percent, stroke: "stroke-chart-lever-4", fill: "fill-chart-lever-4", ys: Array.from({ length: 21 }, (_, i) => 1500 + 40 * i) },
            ]}
            shares={Array.from({ length: 21 }, (_, i) => -50 + 5 * i)}
            at={share}
            onAt={setShare}
            choices={[-20, 20]}
            shareWord={(s) => `${s}%`}
            planWord="0"
            xTitle={g.sample.range}
            yTitle="₪"
            yFormat={(v) => fmt.decimals(v, 0, { isolate: false })}
            choicesLabel={g.sample.range}
            head={{ number: g.sample.range, diff: g.sample.percent, left: g.sample.range }}
            rowsLabel={g.sample.range}
            rows={[
              { id: "a", swatch: "bg-chart-lever-2", name: g.sample.range, from: fmt.nisWhole(1200), to: fmt.nisWhole(1440), diff: fmt.nisWhole(240), size: 240, left: fmt.nisWhole(5440) },
              { id: "b", swatch: "bg-chart-lever-4", name: g.sample.percent, from: fmt.nisWhole(400), to: fmt.nisWhole(480), diff: fmt.nisWhole(80), size: 80, left: fmt.nisWhole(5280) },
            ]}
          />
        </State>
      </Demo>
      <Demo name="RegionMap" use={g.uses.RegionMap}>
        <State label={g.states.interactive} wide>
          <RegionDemo today={today} />
        </State>
      </Demo>
      <Demo name="PileYears, PileBar" use={g.uses.PileBar}>
        <State label={g.states.interactive} wide>
          <PileYears
            years={[null, { own: 7200, extra: 21600, gain: 3100, fees: 300, tax: 4900, net: 27000 }, { own: 10800, extra: 32400, gain: 6200, fees: 600, tax: 0, net: 49400 }, { own: 14400, extra: 43200, gain: 11800, fees: 1000, tax: 5000, taxFromSalary: 4000, net: 64400 }]}
            year={2}
            onYear={() => undefined}
            lockYear={3}
            compare={3}
            axis={g.sample.rowB}
            note={g.sample.rowA}
            amount={(net, picked) => fmt.decimals(net / 1000, picked ? 1 : 0, { isolate: false })}
            before={g.sample.rowA}
            after={g.sample.rowB}
            label={g.sample.rowA}
            valueText="2"
          />
          <PileBar
            slice={{ own: 10800, extra: 32400, gain: 6200, fees: 1300, tax: 2500, taxFromSalary: 1900, net: 46900 }}
            names={{ own: g.sample.rowA, extra: g.sample.rowB, gain: g.sample.rowA, loss: g.sample.rowB, fees: g.sample.rowB, salary: g.sample.rowA, tax: g.sample.rowB }}
            number={(part, compact) => ({ own: "10,800", extra: "+32,400", gain: "+7,500", loss: "", fees: "−1,300", salary: "−1,900", tax: "−600" })[part] + (compact ? "" : " ₪")}
            left={{ words: g.sample.rowA, number: "46,900 ₪" }}
            label={g.sample.rowA}
          />
        </State>
      </Demo>
      <Demo name="StairsChart, StairsTable, StairsSteps" use={g.uses.StairsChart}>
        <State label={g.states.interactive} wide>
          <StairsChart
            columns={[
              { id: "0", level: 79273, from: 79273, top: "79,273 ₪", hue: "start", loses: false, taken: true, current: true, label: g.sample.rowA },
              { id: "1", level: 84148, from: 79273, top: "+4,875 ₪", hue: "account", loses: false, taken: false, current: false, label: g.sample.rowB },
              { id: "2", level: 82000, from: 84148, top: "−2,148 ₪", hue: "kind", loses: true, taken: false, current: false, label: g.sample.rowB },
              { id: "3", level: 86492, from: 82000, top: "+4,492 ₪", hue: "fund", loses: false, taken: false, current: false, label: g.sample.rowB },
            ]}
            fold={0}
            axis={{ lo: 70000, hi: 90000 }}
            ceiling={{ level: 86955, lines: [g.sample.rowA, "86,955 ₪", g.sample.rowB] }}
            result={{ level: 86492, total: "86,492 ₪", words: [g.sample.rowB] }}
            now={g.sample.stairsNow}
            label={g.sample.rowA}
            onGo={() => undefined}
          />
          <StairsTable slots={5} rows={[{ id: "a", head: g.sample.rowA, cells: ["1", "2", "3", "4", "5"] }]} />
          <StairsSteps steps={[{ id: "a", hue: "account", loses: false, head: g.sample.rowA, delta: "+4,875 ₪", parts: g.sample.rowB, next: true, label: g.sample.rowA }]} onGo={() => undefined} />
        </State>
      </Demo>
      <Demo name="DiffRow, DiffHead, DiffFigure, GreyLine" use={g.uses.DiffRow}>
        <State label={g.states.interactive} wide>
          <DiffHead name={g.sample.rowA} left={g.sample.rowB} versus={g.sample.diff} less="פחות" more="יותר" money="כסף" />
          <DiffRow name={g.sample.rowA} left="84,148 ₪" d={4875} unit={4875} label={g.sample.rowA} onTake={() => undefined} diff={<DiffFigure d={4875} words={{ more: "עוד", fewer: "פחות", same: "אותו סכום" }} figure="4,875 ₪" />} />
          <DiffRow name={g.sample.rowB} left="77,749 ₪" d={-1524} unit={4875} turn label={g.sample.rowB} onTake={() => undefined} diff={<DiffFigure d={-1524} words={{ more: "עוד", fewer: "פחות", same: "אותו סכום" }} figure="1,524 ₪" />} />
          <DiffRow name={g.sample.rowA} left="61,931 ₪" d={-17342} unit={4875} label={g.sample.rowA} onTake={() => undefined} diff={<DiffFigure d={-17342} words={{ more: "עוד", fewer: "פחות", same: "אותו סכום" }} figure="17,342 ₪" />} />
          <GreyLine why={g.sample.note}>{g.sample.rowA}</GreyLine>
        </State>
        <State label="DiffBar alone, with its figure (children) at the bar's outer end, on the bar's side of the middle line">
          <div className="flex flex-col gap-1">
            {([[4875, "+4,875 ₪"], [-1524, "−1,524 ₪"], [0, "0 ₪"]] as const).map(([d, figure]) => (
              <div key={d} className="flex min-h-6">
                <DiffBar d={d} unit={4875}>
                  <bdi dir="ltr">{figure}</bdi>
                </DiffBar>
              </div>
            ))}
          </div>
        </State>
      </Demo>
      <Demo name="LeftOutLine, LeftOutFold" use={g.uses.LeftOutLine}>
        <State label={`the line, its words opening the sheet; ${g.states.interactive}`}>
          <LeftOutLine view={leftOutSample} house={g.sample.leftOut.house} />
          <LeftOutLine view={{ changes: [], others: leftOutSample.others }} house={g.sample.leftOut.house} />
        </State>
        <State label="the fold in a house's terms: folded, in the caution colour where something can change the price; opened, each such thing with its reason and document, then the rest folded again" wide>
          <div className="flex max-w-3xl flex-col gap-3">
            <LeftOutFold view={leftOutSample} />
            <LeftOutFold view={{ changes: [...leftOutSample.changes, ...leftOutSample.changes.map((ch) => ({ ...ch, head: g.sample.leftOut.what2 }))], others: leftOutSample.others }} defaultOpen />
            <LeftOutFold view={{ changes: [], others: leftOutSample.others }} defaultOpen />
          </div>
        </State>
      </Demo>
      <Demo name="PercentField" use={g.uses.PercentField}>
        <Grid>
          <State label={`range 0 to 50, ${g.states.interactive}`}>
            <PercentField label={g.sample.percent} value={pct} start={5} range={{ min: 0, max: 50 }} isEntered={pct !== 5} onCommit={(n) => setPct(n)} onReset={() => setPct(5)} />
          </State>
          <State label={g.states.error}>
            <PercentField label={g.sample.percent} value={120} range={{ min: 0, max: 50 }} isEntered onCommit={() => undefined} onReset={() => undefined} externalError="הזינו אחוז בין 0 ל־50." />
          </State>
        </Grid>
      </Demo>
      <Demo name="TextField" use={g.uses.TextField}>
        <Grid>
          <State label={`${g.states.empty}, ${g.states.interactive}`}>
            <TextField label={g.sample.text.label} value={typed} onChange={setTyped} hint={g.sample.hint} />
          </State>
          <State label={g.states.error}>
            <TextField label={g.sample.text.label} value="" onChange={() => undefined} error={g.sample.error} />
          </State>
          <State label={`prefix: fixed letters before what is typed, an identifier left to right (a fund's ISIN after its country is chosen), ${g.states.interactive}`}>
            <TextField label={g.sample.text.isin} value={typed} onChange={setTyped} dir="ltr" prefix="IE" />
          </State>
          <State label={`inline: a name typed in place in a line of other facts, ${g.states.interactive}`}>
            <TextField inline label={dealWords.bar.label} value={typed} onChange={setTyped} placeholder={dealWords.bar.namePlaceholder(null)} />
          </State>
          <State label={`inline with an icon in its box: a pencil says the name is typed in place, ${g.states.interactive}`}>
            <TextField inline label={dealWords.bar.label} value={typed} onChange={setTyped} placeholder={dealWords.bar.namePlaceholder(null)} icon={<IconPencil size={16} />} />
          </State>
          <State label={`labelHidden: the box stands where the name it holds is the heading (a fee of the person's own), its label spoken only, ${g.states.interactive}`}>
            <TextField inline grow labelHidden label={dealWords.panel.ownName} value={typed} onChange={setTyped} placeholder={dealWords.names.own} icon={<IconPencil size={16} />} />
          </State>
        </Grid>
      </Demo>
      <Demo name="CheckField" use={g.uses.CheckField}>
        <Grid>
          <State label={g.states.interactive}>
            <CheckField label={g.sample.text.check} checked={ticked} onChange={setTicked} />
          </State>
        </Grid>
      </Demo>
      <Demo name="FieldGroup" use={g.uses.FieldGroup}>
        <Grid>
          <State label={g.states.filled}>
            <FieldGroup title={g.sample.text.group}>
              <NumberField label={g.sample.field} unit="nis" value={null} isEntered={false} validate={() => null} onCommit={() => undefined} onReset={() => undefined} optional placeholder="0" />
            </FieldGroup>
          </State>
        </Grid>
      </Demo>
      <Demo name="SelectField" use={g.uses.SelectField}>
        <Grid>
          <State label={`${g.states.empty}, ${g.states.interactive}`}>
            <SelectField label={g.sample.select.label} none={g.sample.select.none} value={pick} options={[...g.sample.select.options]} onChange={setPick} help={g.sample.select.help} />
          </State>
          <State label={g.states.filled}>
            <SelectField label={g.sample.select.label} value="b" options={[...g.sample.select.options]} onChange={() => undefined} />
          </State>
          <State label={g.states.wide}>
            <SelectField wide label={g.sample.select.label} value="b" options={[...g.sample.select.options]} onChange={() => undefined} />
          </State>
        </Grid>
      </Demo>
    </>
  );
}

function SearchDemo(): ReactElement {
  const [value, setValue] = useState("");
  return (
    <Grid>
      <State label={`${g.states.interactive}: label above, × while it holds words`}>
        <SearchField label={g.sample.text.label} value={value} onChange={setValue} clearLabel={g.sample.foldHide} className="md:w-72" />
      </State>
      <State label="labelHidden, its own words (no value)">
        <SearchField label={g.sample.text.label} labelHidden placeholder={g.sample.text.label} onChange={() => undefined} />
      </State>
    </Grid>
  );
}

function AskDemo(): ReactElement {
  const [value, setValue] = useState("");
  return <AskField value={value} onChange={setValue} label={g.sample.foldLabel} placeholder={g.sample.foldLabel} clearLabel={g.sample.foldHide} />;
}

function MarkerDemo({ today }: { readonly today: string }): ReactElement {
  const [box, width] = useWidth();
  const [v, setV] = useState(8);
  const HEIGHT = 96;
  const left = 12;
  const w = Math.max(100, width - 24);
  const x = left + (v / 20) * w;
  const s = samples(today);
  return (
    <>
      <Demo name="Marker, MarkerMark, LaneLabel" use={g.uses.Marker}>
        <State label={`${g.states.interactive}, ${g.states.draggable}`} wide>
          <div ref={box} className="relative w-full" dir="ltr" style={{ height: HEIGHT }}>
            <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={g.sample.markerName} className="block select-none">
              <line x1={left} x2={left + w} y1={HEIGHT - 24} y2={HEIGHT - 24} className="stroke-chart-axis" strokeWidth="1" />
              <rect x={left} y={HEIGHT - 52} width={w / 2} height={22} rx="3" className="fill-muted" />
              <rect x={left + w / 2} y={HEIGHT - 52} width={w / 2} height={22} rx="3" className="fill-chart-value" fillOpacity="0.5" />
              <MarkerMark x={x} y1={10} y2={HEIGHT - 24} />
              <text x={left} y={HEIGHT - 6} className="text-xs fill-chart-text">
                0
              </text>
              <text x={left + w} y={HEIGHT - 6} textAnchor="end" className="text-xs fill-chart-text">
                20
              </text>
            </svg>
            <LaneLabel from={left} to={left + w / 2} top={HEIGHT - 52} markerX={x}>
              {g.sample.laneA}
            </LaneLabel>
            <LaneLabel from={left + w / 2} to={left + w} top={HEIGHT - 52} markerX={x} prefer="end">
              {g.sample.laneB}
            </LaneLabel>
            <Marker min={0} max={20} step={1} value={v} onChange={setV} label={g.sample.markerName} valueText={String(v)} left={left} top={0} width={w} height={HEIGHT} />
          </div>
        </State>
      </Demo>
      <Demo name="StepTag" use={g.uses.StepTag}>
        <State label="step 1 to 4" wide>
          <div className="flex flex-wrap gap-2">
            {([<Zap key="1" aria-hidden="true" />, <CalendarCheck key="2" aria-hidden="true" />, <CalendarDays key="3" aria-hidden="true" />, <Lock key="4" aria-hidden="true" />] as readonly ReactNode[]).map((icon, i) => (
              <StepTag key={i} step={(i + 1) as 1 | 2 | 3 | 4} icon={icon}>
                {g.sample.steps[i]}
              </StepTag>
            ))}
          </div>
        </State>
      </Demo>
      <Demo name="TableCols" use={g.uses.TableCols}>
        <State label="4rem, then two columns that share the rest" wide>
          <table className="tbl text-sm">
            <TableCols widths={["4rem", "auto", "auto"]} />
            <tbody>
              <tr>
                <th scope="row">1</th>
                <td>1,500.00 ₪</td>
                <td>1,100.00 ₪</td>
              </tr>
            </tbody>
          </table>
        </State>
        <State label="PHONE_GONE: the middle column leaves the table on a phone, its <col> and its cells" wide>
          <table className="tbl text-sm">
            <TableCols widths={["4rem", { pc: "auto", phone: "0" }, "auto"]} />
            <tbody>
              <tr>
                <th scope="row">1</th>
                <td className={PHONE_GONE}>1,500.00 ₪</td>
                <td>1,100.00 ₪</td>
              </tr>
            </tbody>
          </table>
        </State>
      </Demo>
      <Demo name="CompareTable, ValueBar" use={g.uses.CompareTable}>
        <State label="three rows, the page's option tinted, a zero and a range" wide>
          <CompareTable
            columns={[g.sample.compare.product, g.sample.compare.when, g.sample.compare.rate]}
            rows={[
              { key: "a", head: g.sample.compare.a, cells: [<StepTag key="w" step={1} icon={<Zap aria-hidden="true" />}>{g.sample.steps[0]}</StepTag>, <ValueBar key="r" value={<Num value={{ ...s.rate, value: 0 }} />} frac={0} />] },
              { key: "b", head: g.sample.compare.b, highlight: true, cells: [<StepTag key="w" step={2} icon={<CalendarCheck aria-hidden="true" />}>{g.sample.steps[1]}</StepTag>, <ValueBar key="r" value={<Num value={s.rate} />} frac={5 / 6} note={g.sample.compare.mine} />] },
              { key: "c", head: g.sample.compare.c, cells: [<StepTag key="w" step={4} icon={<Lock aria-hidden="true" />}>{g.sample.steps[3]}</StepTag>, <ValueBar key="r" value={<Num value={{ ...s.rate, value: 4 }} />} frac={4 / 6} lo={2 / 6} note={g.sample.compare.range} />] },
            ]}
          />
        </State>
      </Demo>
      <Demo name="GainBars" use={g.uses.GainBars}>
        <State label={g.states.computed} wide>
          <div className="max-w-md">
            <GainBars
              bars={[
                { key: "a", label: g.sample.barA, value: s.comp, tone: "value" },
                { key: "b", label: g.sample.barB, value: s.comp2, tone: "alt" },
              ]}
              diff={computed(400, "nis", "F-08", {}, { today, about: g.sample.diff })}
              diffLabel={g.sample.diffLine}
            />
          </div>
        </State>
        <State label={g.states.sameShown} wide>
          <div className="max-w-md">
            {/* two amounts that are written the same: no bracket, and the line says so */}
            <GainBars
              bars={[
                { key: "a", label: g.sample.barA, value: { ...s.comp, value: 10_767.6 }, tone: "value" },
                { key: "b", label: g.sample.barB, value: { ...s.comp, value: 10_767.9 }, tone: "alt" },
              ]}
              diff={computed(0, "nis", "F-08", {}, { today, about: g.sample.diff })}
              diffLabel={g.sample.diffSame}
            />
          </div>
        </State>
      </Demo>
    </>
  );
}

/** A read day as `DateSpanText` draws it in the gallery: its ISO day, and the day after its lead. */
const isoDay = (d: string): string => d;
const readDay = (iso: string, lead: string): ReactElement => <When iso={iso} lead={lead} />;

function ChartParts({ today }: { readonly today: string }): ReactElement {
  const s = samples(today);
  return (
    <Demo name="ChartLegend, Swatch, ChartReadout, ChartTable, AxisLabels, yearTicksIn" use={g.uses.ChartLegend}>
      <State label="ChartLegend, every Swatch shape" wide>
        <ChartLegend
          items={[
            { id: "a", swatch: <Swatch shape="line" className="bg-chart-value" />, label: <bdi>{g.sample.seriesA}</bdi> },
            { id: "b", swatch: <Swatch shape="box" className="bg-chart-fee" />, label: <bdi>{g.sample.fee}</bdi> },
            { id: "c", swatch: <Swatch shape="entered-line" className="stroke-chart-entered" />, label: <bdi>{g.sample.seriesC}</bdi> },
            { id: "d", swatch: <Swatch shape="rule" className="border-chart-baseline" />, label: g.sample.today },
            { id: "e", swatch: <Swatch shape="dotted-line" className="stroke-chart-baseline" />, label: g.sample.baselineDots },
            { id: "note", label: g.sample.note },
          ]}
        />
      </State>
      <State label="ChartLegend, an item with after: a few weak words and a help mark after the item, outside its pick, for what the series rests on" wide>
        <ChartLegend items={[{ id: "a", swatch: <Swatch shape="line" className="bg-chart-value" />, label: <bdi>{g.sample.seriesA}</bdi> }, { id: "b", swatch: <Swatch shape="line" className="bg-chart-alt" />, label: g.sample.helpText.head, after: <span>· {g.sample.legendAfter} <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} /></span> }]} />
      </State>
      <State label="ChartLegend with pick: a mouse previews a series, a click or a tap keeps it" wide>
        <LegendPickDemo />
      </State>
      <State label="ChartReadout" wide>
        <ChartReadout
          title={`${g.sample.yearWord} 10`}
          rows={[
            { id: "a", swatch: <Swatch shape="line" className="bg-chart-value" />, label: <bdi>{g.sample.seriesA}</bdi>, value: <Num value={s.comp} /> },
            { id: "b", swatch: <Swatch shape="box" className="bg-chart-fee" />, label: <bdi>{g.sample.fee}</bdi>, value: <Num value={s.comp2} /> },
            { id: "c", label: g.sample.note, value: <Num value={s.ent} /> },
          ]}
        />
      </State>
      <State label="AxisLabels: the value axis at the plot's start edge, above its gridlines, with a halo; yearTicksIn(0, 25): whole-year steps from today" wide>
        <AxisDemo from={0} to={25} />
      </State>
      <State label="yearTicksIn(7, 23): a zoomed view keeps whole-year steps between its ends" wide>
        <AxisDemo from={7} to={23} />
      </State>
      <State label="ChartTable, scroll=cue" wide>
        <ChartTable
          rowHead={g.sample.yearWord}
          columns={[
            { id: "a", head: <bdi>{g.sample.seriesA}</bdi> },
            { id: "b", head: <bdi>{g.sample.seriesB}</bdi> },
          ]}
          rows={[0, 5, 10].map((y) => ({ key: y, head: y, cells: [<Num key="a" size="cell" value={s.comp} />, <Num key="b" size="cell" value={s.comp2} />] }))}
        />
      </State>
    </Demo>
  );
}

/** An SVG chart's axis parts on a rising line: the value axis's labels and the year ticks between two years. */
function AxisDemo({ from, to }: { readonly from: number; readonly to: number }): ReactElement {
  const [ref, w] = useWidth(320);
  const still = (value: number) => ({ value, phase: "still" as const });
  const ticks = [0, 50_000, 100_000, 150_000].map(still);
  const years = yearTicksIn(from, to).map(still);
  const x = (year: number): number => 8 + ((year - from) / (to - from)) * (w - 16);
  const y = (v: number): number => 120 - (v / 150_000) * 100;
  return (
    <div ref={ref} className="w-full max-w-md">
      <svg width={w} height={146} aria-hidden="true" className="block">
        {ticks.map((t) => (
          <line key={t.value} x1={0} x2={w} y1={y(t.value)} y2={y(t.value)} className={t.value === 0 ? "stroke-chart-axis" : "stroke-chart-grid"} strokeWidth="1" />
        ))}
        <path d={`M${x(from)} ${y(10_000)}L${x(to)} ${y(140_000)}`} fill="none" className="stroke-chart-value" strokeWidth={2} />
        <AxisLabels ticks={ticks} y={y} />
        <YearLabels ticks={years} x={x} y={140} left={0} right={w} />
      </svg>
    </div>
  );
}

/** The table of the track browser's kind in the gallery: two groups with headings and heads that sort the rows by their figure. */
function SortableTable({ row }: { readonly row: (key: string, name: string, n: string, rate: number, withLabels: boolean) => { readonly key: string; readonly cells: readonly ReactNode[]; readonly phone: ReactNode } }): ReactElement {
  const p = g.sample.products;
  const [sort, setSort] = useState<SortState>("ascending");
  const press = (): void => setSort((x) => (x === "ascending" ? "descending" : "ascending"));
  const rates: readonly [string, string, string, number][] = [["a", p.a, "1148808", 0.35], ["b", p.b, "1209444", 0.1], ["c", p.c, "1148162", 0.8]];
  const ordered = [...rates].toSorted((x, y) => (sort === "ascending" ? x[3] - y[3] : y[3] - x[3]));
  const glide = useFlip<HTMLDivElement>(sort);
  return (
    <div ref={glide}>
    <ProductTable
      stickyHead
      foldable
      columns={[
        { id: "name", head: p.name },
        { id: "number", head: p.number, width: 7.5 },
        { id: "link", head: p.link, width: 6 },
        { id: "figure", head: <SortHead label={p.figure} state={sort} onPress={press} />, width: 10, sort },
      ]}
      groups={[
        { key: "g1", heading: { title: p.a, line: p.number }, rows: ordered.slice(0, 2).map(([k, n, id, r]) => row(k, n, id, r, false)) },
        // a heading that is a link, as a company's is on the track lists: a press on it opens the link, not the fold
        { key: "g2", heading: { title: <TextLink tone="plain" to="/kit">{p.b}</TextLink>, line: p.number }, rows: ordered.slice(2).map(([k, n, id, r]) => row(k, n, id, r, false)) },
      ]}
    />
    </div>
  );
}

/** A group whose fold the page holds (`fold`), folded at first, and a press that opens it and lights a row (`rowOf`, `lit`), as the deposits
 * page does when a grid cell leads to a row inside the folded group. */
function PageFoldTable({ row }: { readonly row: (key: string, name: string, n: string, rate: number, withLabels: boolean) => { readonly key: string; readonly cells: readonly ReactNode[]; readonly phone: ReactNode } }): ReactElement {
  const p = g.sample.products;
  const [open, setOpen] = useState(false);
  const [lit, setLit] = useState(false);
  const go = (): void => {
    setOpen(true);
    setLit(true);
    setTimeout(() => setLit(false), 1800);
  };
  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" onClick={go}>
        {p.c}
      </Button>
      <ProductTable
        foldable
        columns={[
          { id: "name", head: p.name },
          { id: "number", head: p.number, width: 7.5 },
          { id: "link", head: p.link, width: 6 },
          { id: "figure", head: p.figure, width: 10 },
        ]}
        groups={[
          { key: "g1", rows: [row("a", p.a, "1148808", 0.35, false)] },
          { key: "g2", heading: { title: p.b }, fold: { open, onToggle: () => setOpen((x) => !x) }, rows: open ? [{ ...row("c", p.c, "1148162", 0.8, false), rowOf: "c", lit }] : [] },
        ]}
      />
    </div>
  );
}

/** Three groups of a made-up house: the first two share a price (one sub-row, two ends), the third names funds. */
function sampleGroups(): readonly GroupEntry[] {
  const w = g.sample.groups;
  const source = { url: "#kit", title: w.doc, page: 2, quote: w.quote };
  const entry = (x: { readonly name: string; readonly who: string; readonly whoShort: string; readonly ends: string; readonly endsShort: string }, kind: GroupEntry["kind"], cheaper: string, fund: boolean): GroupEntry => ({
    kind,
    name_he: x.name,
    who_he: x.who,
    who_source: source,
    ends_printed: false,
    ends_he: x.ends,
    // a value, as a binding document's price carries (an entry with none is advertising)
    prices: [{ fee: fund ? "trade_israel" : "custody_israel", price_he: w.price, value: groupPriceValue.parse({ rate_pct: 0.05, per: fund ? "trade" : "quarter" }), holdings_he: fund ? w.holdingsFunds : w.holdings, names_fund: fund, source }],
    who_short_he: x.whoShort,
    cheaper_he: cheaper,
    ends_short_he: x.endsShort,
  });
  return [entry(w.a, "young", w.cheaperA, false), entry(w.b, "student", w.cheaperA, false), entry(w.c, "other", w.cheaperB, true)];
}

/** One claim of each verdict, all made up. */
function sampleClaims(today: string): readonly AdvertisingEntry[] {
  const w = g.sample.claim;
  const seen = { url: "#kit", title: w.ad, seen: today };
  const doc = (kind: AdvertisingEntry["binding_source"]["kind"], title: string) => ({ kind, url: "#kit", title, dated: today, dated_from: "printed" as const, checked: today });
  return [
    { fee: "custody", verdict: "contradicted", claim_he: w.claim, claim_source: seen, binding_he: w.binding, binding_source: doc("price_list", w.doc) },
    { fee: "account", verdict: "offer", claim_he: w.claim, claim_source: seen, binding_he: w.binding, binding_source: doc("promotion_terms", w.terms) },
    { fee: "trade", verdict: "not_found", claim_he: w.claim, claim_source: seen, binding_source: doc("price_list", w.doc) },
  ];
}

/** Two short lists either side of a ruler: an account is a stretch of it, a fund a spot in the chosen account's stretch (made-up figures). */
function StretchDemo(): ReactElement {
  const p = g.sample.products;
  const w = g.sample.stretch;
  const scale = { lo: 60_000, hi: 90_000 };
  const accounts = { a: { best: 86_492, worst: 80_000 }, b: { best: 84_824, worst: 70_000 }, c: { best: 83_141, worst: 62_000 } } as const;
  const fundsAt: Record<string, Readonly<Record<string, number>>> = { a: { d: 86_492, e: 85_130, f: 80_000 }, b: { d: 84_824, e: 78_000, f: 70_000 }, c: { d: 83_141, e: 74_000, f: 62_000 } };
  const names: Readonly<Record<string, string>> = { a: p.a, b: p.b, c: p.c, d: p.c, e: p.a, f: p.b };
  const [a, setA] = useState<keyof typeof accounts>("a");
  const [f, setF] = useState("d");
  const ticket = useRef<HTMLDivElement>(null);
  const at = defined(fundsAt[a], "a is inside fundsAt");
  const nis = (v: number): string => fmt.nisWhole(v);
  const accountRows = (Object.keys(accounts) as readonly (keyof typeof accounts)[]).map((k) => ({
    key: k,
    selected: k === a,
    onSelect: () => setA(k),
    cells: (
      <>
        <span className="text-sm font-medium">{names[k]}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{k === a ? w.chosen : `${w.upTo} ${nis(accounts[k].best)}`}</span>
        <StretchBar scale={scale} best={accounts[k].best} worst={accounts[k].worst} />
      </>
    ),
  }));
  const fundRows = Object.keys(at).map((k) => ({
    key: k,
    selected: k === f,
    onSelect: () => setF(k),
    cells: (
      <>
        <span data-spot-dot="" aria-hidden="true" className={cx("size-[7px] rounded-full ring-[1.5px] ring-inset ring-chart-by-fund", k === f && "bg-chart-by-fund")} />
        <span className="text-sm font-medium">{names[k]}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{k === f ? w.chosen : `${w.less} ${nis(defined(at[f], "f is inside at") - defined(at[k], "k is inside at"))}`}</span>
      </>
    ),
  }));
  return (
    <div className="flex flex-col gap-5">
      <div ref={ticket} className="mx-auto rounded-xl bg-popover px-5 py-3 text-center text-figure font-semibold text-primary tabular-nums">{nis(defined(at[f], "f is inside at"))}</div>
      <StretchChart
        startHead={<p className="text-sm font-semibold">{w.accounts}</p>}
        startList={<PickList look="line" tone="account" anchor="demo-accounts" label={w.accounts} columns="minmax(0,1fr) auto auto" rows={accountRows} />}
        endHead={<p className="text-sm font-semibold">{w.funds}</p>}
        endList={<PickList look="line" tone="fund" anchor="demo-funds" label={w.funds} columns="auto minmax(0,1fr) auto" rows={fundRows} />}
        startAnchor="demo-accounts"
        endAnchor="demo-funds"
        scale={scale}
        band={accounts[a]}
        point={defined(at[f], "f is inside at")}
        spots={at}
        chosenStart={a}
        chosenEnd={f}
        above={ticket}
        tick={fmt.compactNisAxis}
        watch={`${a}|${f}`}
      />
    </div>
  );
}

/** The same two sides with nothing between them (an index with no fund to place on a ruler): the lists as wide as beside the ruler. */
function TwoListsDemo({ stacked = false }: { readonly stacked?: boolean }): ReactElement {
  const p = g.sample.products;
  const w = g.sample.stretch;
  // nothing to choose without a fund: the line look's rows, read only
  const accountRows = (["a", "b", "c"] as const).map((k, i) => ({
    key: k,
    cells: (
      <>
        <span className="text-sm font-medium">{p[k]}</span>
        <span className="text-sm tabular-nums">{fmt.nisWhole(4_210 + 1_380 * i)}</span>
      </>
    ),
  }));
  const sides = {
    startHead: <p className="text-sm font-semibold">{w.accounts}</p>,
    startList: <PickList look="read" label={w.accounts} columns="minmax(0,1fr) auto" rows={accountRows} />,
    endHead: <p className="text-sm font-semibold">{w.funds}</p>,
    endList: <p className="text-sm text-muted-foreground">{w.none}</p>,
  };
  return stacked ? <StackedLists {...sides} /> : <TwoLists {...sides} />;
}

/** The receipt as a ticket across a wide column: the account's part, the middle that adds up to the total, the fund's part. */
function TicketDemo(): ReactElement {
  const r = g.sample.receipt;
  return (
    <ReceiptTicket
      label={r.title}
      top={
        <>
          <span>{r.title}</span>
          <span>{g.sample.stretch.years}</span>
        </>
      }
      start={
        <TicketPart label={g.sample.tile.account} swatch="bg-chart-by-account" name={g.sample.tile.name}>
          <PartFacts labels={[<Tag key="t">{r.factTag}</Tag>]} details={[<DocLink key="d" look="inline" href="/kit">{r.factLink}</DocLink>]} />
          <ReceiptLine size="sm" edge="border-chart-by-account" label={r.accountLine} value="−1,200 ₪" parts={<ReceiptLine size="sm" label={r.accountLine} value="−1,200 ₪" sub={r.rate} />} />
        </TicketPart>
      }
      middle={
        <>
          <div className="flex flex-col gap-2.5 text-sm">
            <ReceiptLine size="sm" label={r.paid} value="100,000 ₪" />
            <ReceiptLine size="sm" label={r.added} value="+40,000 ₪" />
            <ReceiptLine size="sm" swatch="bg-chart-by-account" label={g.sample.tile.name} value="−1,200 ₪" />
            <ReceiptLine size="sm" swatch="bg-chart-by-fund" label={r.fund} value="−300 ₪" />
            <ReceiptLine size="sm" label={r.inflation} value="−20,000 ₪" />
            <ReceiptLine size="sm" label={r.tax} value="−9,000 ₪" />
          </div>
          <ReceiptRule kind="double" />
          <div className="flex flex-col items-center text-center">
            <span className="text-base font-semibold whitespace-nowrap">
              {r.left}
              <HelpMark tone="caution" about={r.left} text={r.catch} className="ms-1" />
            </span>
            <span className="text-total font-semibold text-primary tabular-nums">109,500 ₪</span>
          </div>
        </>
      }
      end={
        <TicketPart label={g.sample.tile.fund} swatch="bg-chart-by-fund" name={r.fund}>
          <ReceiptLine size="sm" edge="border-chart-by-fund" label={r.fundFee} value="−300 ₪" parts={<ReceiptLine size="sm" label={r.fundFee} value="0.2%" />} />
        </TicketPart>
      }
    />
  );
}

/** The receipt's stub, drawn in place; a tap scrolls to the receipt above it. */
function StubDemo(): ReactElement {
  const r = g.sample.receipt;
  const target = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  return (
    <div ref={area} className="flex max-w-sm flex-col gap-4">
      <div ref={target} tabIndex={-1} className="outline-none">
        <ReceiptPaper label={r.title}>
          <ReceiptLine label={r.left} value="129,500 ₪" strong />
        </ReceiptPaper>
      </div>
      <ReceiptStub inline names={r.stubNames} label={r.left} figure="129,500 ₪" go={investWords.receipt.toReceipt} target={target} area={area} />
    </div>
  );
}

function Lists({ today, statements }: { readonly today: string; readonly statements: readonly TaxIndexStatement[] }): ReactElement {
  const s = samples(today);
  const p = g.sample.products;
  const labels = [label("follow-physical"), label("pays-accumulating"), label("currency", "USD")];
  const row = (key: string, name: string, n: string, rate: number, withLabels: boolean) => ({
    key,
    cells: [
      <span key="n" className="flex flex-col items-start gap-1.5">
        <span className="font-medium">{name}</span>
        {withLabels && <LabelRow labels={labels} />}
      </span>,
      <ProductIdLink key="i" id={n} href="#kit" label={n} />,
      <a key="l" href="#kit" className="text-link hover:underline inline-flex items-center gap-0.5">
        {p.go}
        <IconDrillIn size={16} />
      </a>,
      <ProductFigures key="f" items={[{ id: "a", figure: <Num value={{ ...s.rate, value: rate }} size="cell" />, word: p.figure }, { id: "b", figure: <Num value={{ ...s.rate, value: rate / 2 }} size="cell" />, word: p.figure }]} />,
    ],
    phone: (
      <ProductPhoneRow stacked>
        <span className="font-medium">{name}</span>
        <span className="text-sm text-muted-foreground">
          {p.number} <bdi dir="ltr" className="num-id">{n}</bdi>
        </span>
        {withLabels && <LabelRow labels={labels} />}
        <span className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
          <ProductFigures inline items={[{ id: "a", figure: <Num value={{ ...s.rate, value: rate }} />, word: p.figure }, { id: "b", figure: <Num value={{ ...s.rate, value: rate / 2 }} />, word: p.figure }]} />
        </span>
      </ProductPhoneRow>
    ),
  });
  return (
    <LabelSheetHost>
      <Demo name="FeeFigure, FeeWordsNote" use={g.uses.ProductTable}>
        <State label="a fee: its number, one the fund does not have, one not collected; the note says what the two words mean, and its words that state a rule open it (Ruled)" wide>
          <ProductFigures items={[{ id: "a", figure: <FeeFigure value={s.rate} />, word: p.figure }, { id: "b", figure: <FeeFigure value={null} absent />, word: p.figure }, { id: "c", figure: <FeeFigure value={null} />, word: p.figure }]} />
          <FeeWordsNote />
        </State>
      </Demo>
      <Demo name="ProductTable, ProductPhoneRow, ProductIdLink, ProductFigures" use={g.uses.ProductTable}>
        <State label="three products: one alone, two under a banner; the number, link and figure columns fit" wide>
          <ProductTable
            columns={[
              { id: "name", head: p.name },
              { id: "number", head: p.number, width: 7.5 },
              { id: "link", head: p.link, width: 6 },
              { id: "figure", head: p.figure, width: 8 },
            ]}
            groups={[
              { key: "a", rows: [row("a", p.a, "1148808", 0.35, true)] },
              { key: "bc", banner: p.banner, rows: [row("b", p.b, "1209444", 0.1, false), row("c", p.c, "1148162", 0.8, false)] },
            ]}
          />
        </State>
        <State label="a product on two terms under one name (lines): the figure column takes a line for each, the other cells span them once; in the last row a line's cell takes the room of the cells after it (spans), as a fee's flat price for a small order does on a company's card" wide>
          <ProductTable
            columns={[
              { id: "name", head: p.name },
              { id: "number", head: p.number, width: 7.5 },
              { id: "link", head: p.link, width: 6 },
              { id: "figure", head: p.figure, width: 8 },
            ]}
            groups={[
              {
                key: "lines",
                rows: [
                  {
                    ...row("d", p.a, "1148808", 0.35, false),
                    lines: { columns: ["figure"], rows: [0.35, 0.2].map((r) => ({ key: String(r), cells: [<ProductFigures key="f" items={[{ id: "a", figure: <Num value={{ ...s.rate, value: r }} size="cell" />, word: p.figure }]} />] })) },
                  },
                  row("e", p.b, "1209444", 0.1, false),
                  (() => {
                    const r = row("f", p.c, "1148162", 0.8, false);
                    return { ...r, lines: { columns: ["number", "link", "figure"], rows: [{ key: "a", cells: r.cells.slice(1) }, { key: "b", cells: [<ProductFigures key="f" items={[{ id: "a", figure: <Num value={{ ...s.rate, value: 0.4 }} size="cell" />, word: p.figure }]} />, null, null], spans: [3] }] } };
                  })(),
                ],
              },
            ]}
          />
        </State>
      </Demo>
      <Demo name="ProductTable (headings, folding, sortable heads, sticky head)" use={g.uses.ProductTableGroups}>
        <State label="groups with a heading (a title, then a line of figures); a press on a heading's strip or its chevron folds the group; the heads sort the table and set aria-sort; the head row sticks under the site's header while the table fits its card; a sort slides each row to its new place (useFlip)" wide>
          <SortableTable row={row} />
        </State>
        <State label="a group whose fold the page holds (fold: open, onToggle), folded at first; the button opens it and lights its row for a moment (rowOf marks the row data-row-of for a page that scrolls to it, lit lights it; an outline under reduced motion), as the deposits page does from its grid" wide>
          <PageFoldTable row={row} />
        </State>
      </Demo>
      <Demo name="ProductPhoneFold" use={g.uses.ProductPhoneFold}>
        <State label="two products on a phone, each one line (its name, one figure with its word, a chevron); a tap on the line opens the rest of the row in place, growing, and a tap on the figure opens its source instead" wide>
          <Card pad="none" className="overflow-hidden flex flex-col max-w-sm">
            {([["a", p.a, "1148808", 0.35], ["b", p.c, "1148162", 0.8]] as const).map(([k, name, n, rate]) => (
              <ProductPhoneFold key={k} name={name} figure={<ProductFigures inline items={[{ id: "a", figure: <Num value={{ ...s.rate, value: rate }} />, word: p.figure }]} />} label={name}>
                <span className="text-sm text-muted-foreground">
                  {p.number} <bdi dir="ltr" className="num-id">{n}</bdi>
                </span>
                <LabelRow labels={labels} />
                <a href="#kit" className="self-start text-link hover:underline inline-flex items-center min-h-target text-sm">
                  {p.go}
                </a>
              </ProductPhoneFold>
            ))}
          </Card>
        </State>
      </Demo>
      <Demo name="GroupPriceRows" use={g.uses.GroupPrices}>
        <State label={'on the house\'s own page: the same rows, each group\'s name under its short words, which open its full words (who, until when and on what conditions, each with its document), a line of where the words stand, and with headHelp what "names no fund" means as the "?" beside "מה זול יותר" instead of a note under the rows'} wide>
          <GroupPriceRows entries={sampleGroups()} sources headHelp />
        </State>
      </Demo>
      <Demo name="DocLink" use={g.uses.DocLink}>
        <State label="a document's name, and a PDF opened at its page (sourceHref)" wide>
          <DocLink href={sourceHref({ url: "https://example.com/tariff.pdf", page: 2 })} className="text-sm">
            {g.sample.claim.doc}
          </DocLink>
        </State>
        <State label="source: the cited place, its address built by sourceHref inside the link" wide>
          <DocLink source={{ url: "https://example.com/tariff.pdf", page: 3 }} className="text-sm">
            {g.sample.claim.doc}
          </DocLink>
        </State>
        <State label='look="compact": links side by side in a table cell, 44 px each on a phone, 28 px with a 44 px tap area from lg' wide>
          <span className="flex flex-col lg:flex-row lg:flex-wrap lg:gap-x-2 text-sm">
            {[3, 7, 12].map((p) => (
              <DocLink key={p} look="compact" href={sourceHref({ url: "https://example.com/tariff.pdf", page: p })} className="whitespace-nowrap">
                {g.sample.option[0]} {p}
              </DocLink>
            ))}
          </span>
        </State>
        <State label='look="inline": inside a line of text, with no height of its own, so the line keeps its height' wide>
          <Sentence size="sm" tone="muted">
            <DocLink look="inline" href={sourceHref({ url: "https://example.com/tariff.pdf", page: 2 })}>
              {g.sample.claim.doc}
            </DocLink>
            {", "}
            {g.sample.lead}
          </Sentence>
        </State>
        <State label="a web page opened at the quoted words, by text fragment (sourceHref)" wide>
          <DocLink href={sourceHref({ url: "https://example.com/tariff/", fragment: { start: "דמי משמרת", end: "גבייה רבעונית 0.03%" } })} className="text-sm">
            {g.sample.claim.doc}
          </DocLink>
        </State>
      </Demo>
      <Demo name="TariffDate" use={g.uses.TariffDate}>
        <State label="one date for the whole; a date per part, the part the site reads; a printed version" wide>
          <p className="text-sm text-muted-foreground flex flex-col gap-1">
            <span><TariffDate dated={{ kind: "published", date: "2026-10-01" }} /></span>
            <span><TariffDate dated={{ kind: "part", part: g.sample.tariffPart, date: "2024-04-02" }} /></span>
            <span><TariffDate dated={{ kind: "version", version: "04/2026" }} /></span>
            <span><TariffDate dated={{ kind: "published", date: "2025-11" }} /></span>
          </p>
        </State>
        <State label="a misprinted date, and nothing printed: the day the site checked follows, unless the line already says when it was collected" wide>
          <p className="text-sm text-muted-foreground flex flex-col gap-1">
            <span><TariffDate dated={{ kind: "misprinted", part: g.sample.tariffPart, printed: "06/02/20217", checked: today }} /></span>
            <span><TariffDate dated={{ kind: "none", checked: today }} /></span>
            <span><TariffDate dated={{ kind: "none", checked: today }} checked={false} /></span>
          </p>
        </State>
        <State label="under a heading that already names the price list (titled): the word is not said twice" wide>
          <p className="text-sm text-muted-foreground flex flex-col gap-1">
            <span><TariffDate dated={{ kind: "published", date: "2026-10-01" }} titled /></span>
            <span><TariffDate dated={{ kind: "version", version: "04/2026" }} titled /></span>
          </p>
        </State>
      </Demo>
      <Demo name="When" use={g.uses.When}>
        <State label="a day, isolated left to right, after a maqaf lead that keeps its maqaf" wide>
          <p className="text-sm text-muted-foreground">
            <When iso="2026-10-22" lead={g.sample.whenLead} />
          </p>
        </State>
        <State label="a month a document prints alone, said in words: the lead's letter is written on the month" wide>
          <p className="text-sm text-muted-foreground">
            <When iso="2025-11" lead={g.sample.whenLead} />
          </p>
        </State>
      </Demo>
      <Demo name="DateSpanText" use={g.uses.DateSpanText}>
        <State label="records of one day: the date once" wide>
          <p className="text-sm text-muted-foreground">
            <DateSpanText span={{ from: "2026-11-09", to: "2026-11-09" }} day={isoDay} words={g.sample.spanWords} renderDate={readDay} />
          </p>
        </State>
        <State label="records of several days: the oldest and the newest" wide>
          <p className="text-sm text-muted-foreground">
            <DateSpanText span={{ from: "2026-10-23", to: "2026-11-14" }} day={isoDay} words={g.sample.spanWords} renderDate={readDay} />
          </p>
        </State>
      </Demo>
      <Demo name="ClaimCheck, ClaimList" use={g.uses.ClaimCheck}>
        <State label="the binding document says otherwise; a promotion's terms make it conditional; no binding document says it" wide>
          <ClaimList entries={sampleClaims(today)} />
        </State>
      </Demo>
      <Demo name="RowArrow" use={g.uses.RowArrow}>
        <State label="a row that opens a page of the site ends in the arrow, in the link's colour" wide>
          <a href="#kit" className="flex items-center justify-between gap-3 min-h-14 px-2 border-b border-border hover:bg-accent/40">
            <span className="font-medium">{p.a}</span>
            <RowArrow />
          </a>
        </State>
      </Demo>
      <Demo name="SortHead" use={g.uses.SortHead}>
        <State label="active small to large, active large to small, and not active: the arrow has a fixed slot and the bold width is held, so a press moves nothing" wide>
          <div className="flex flex-wrap gap-6">
            <SortHead label={p.name} state="ascending" onPress={() => {}} />
            <SortHead label={p.name} state="descending" onPress={() => {}} />
            <SortHead label={p.name} state="none" onPress={() => {}} />
          </div>
        </State>
        <State label="with a short muted second line under the label (a column's year), sorting and not: the same 44 px">
          <div className="flex flex-wrap gap-6">
            <SortHead label={p.figure} note={p.note} state="none" onPress={() => {}} />
            <SortNote label={p.figure} note={p.note} />
          </div>
        </State>
        <State label={'SortNote with mark: a "?" beside the label on its first line and the note under both, so a note wider than its label never pushes the mark past the column'}>
          <SortNote label={p.figure} note={p.note} mark={<HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />} />
        </State>
        <State label={'with a "?" beside it: the head is raised, so a press on its arrow sorts and never opens the mark, whose 44 px area reaches over the head\'s end'}>
          <span className="inline-flex items-start gap-1">
            <SortHead label={p.figure} note={p.note} state="ascending" onPress={() => {}} raised />
            <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />
          </span>
        </State>
      </Demo>
      <Demo name="SourcedTag" use={g.uses.SourcedTag}>
        <Grid>
          <State label="beside a house's name in a row's line of tags (the account list): a tap opens its source">
            <span className="flex flex-col leading-tight font-semibold">
              IBI
              <span className="flex flex-wrap gap-x-2 min-h-5 text-xs font-normal text-muted-foreground">
                <SourcedTag value={phoneSample(today)}>{investWords.pair.phoneTag}</SourcedTag>
              </span>
            </span>
          </State>
          <State label="among a receipt part's labels, under the account's name (PartFacts)">
            <span className="flex flex-col gap-1.5">
              <span className="text-2xl font-semibold">IBI</span>
              <PartFacts labels={[<Tag key="standing">{investWords.pair.standingTag}</Tag>, <SourcedTag key="phone" value={phoneSample(today)}>{investWords.pair.phoneTag}</SourcedTag>]} details={[]} />
            </span>
          </State>
        </Grid>
      </Demo>
      <Demo name="HouseAverageLine" use={g.uses.HouseAverageLine}>
        <Grid>
          <State label="under a price-list line (the company page): one column, its range over the portfolio bands">
            <HouseAverageLine averages={[averageSample(today, 0.0451, 0.0955, "trade")]} house="IBI" />
          </State>
          <State label="two columns, each by its short name; a small average keeps the digits that make it more than 0% (IBI's custody, 0.0012% to 0.0673% a year)">
            <HouseAverageLine averages={[averageSample(today, 0.0451, 0.0955, "trade"), averageSample(today, 0.0012, 0.0673, "custody")]} house="IBI" />
          </State>
          <State label="customers: under a fee of a deal (the indices page's popup), led by the house's customers">
            <HouseAverageLine customers averages={[averageSample(today, 0.0451, 0.0955, "trade")]} house="IBI" />
          </State>
        </Grid>
      </Demo>
      <Demo name="HouseAverageTerm" use={g.uses.HouseAverageTerm}>
        <State label="beside a whole price list (the fee page), on the line of what the price leaves out: a tap opens each column's figures, the period and the calculator">
          <p className="text-sm text-muted-foreground">
            <HouseAverageTerm averages={[averageSample(today, 0.0451, 0.0955, "trade"), averageSample(today, 0.0012, 0.0673, "custody")]} house="IBI" from="2026-01-01" to="2026-06-30" page={{ url: "#" }} />
          </p>
        </State>
      </Demo>
      <Demo name="HelpMark, FundFeesHead, FundFeesPhoneHelp" use={g.uses.HelpMark}>
        <State label="beside a column head: a 16 px mark in a 44 px target; a tap opens the term's card">
          <span className="inline-flex items-center gap-1 text-sm font-medium">
            {trackBrowser.columns.assets.replace("{period}", "09.2026")}
            <HelpMark term="יתרת נכסים לסוף תקופה" about={trackBrowser.help.assets} />
          </span>
        </State>
        <State label="with no term: a short text of its own, under what it explains (a column's longer explanation)">
          <span className="inline-flex items-center gap-1 text-sm font-medium">
            {g.sample.helpText.head}
            <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />
          </span>
        </State>
        <State label={'HeldMark with quietTerm: a form\'s question, the English term its page prints in quiet ink and held whole with the "?"'}>
          <p className="max-w-xs text-sm font-medium">
            <HeldMark words={investWords.customEntries.ask.hedged} mark={<HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />} quietTerm />
          </p>
        </State>
        <State label="rules: the text ends with the chip of the rules behind it (a sentence moved from beside a table keeps its rules)">
          <span className="inline-flex items-center gap-1 text-sm font-medium">
            {g.sample.helpText.head}
            <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} rules={["TXS-05", "TXS-06"]} />
          </span>
        </State>
        <State label="tone caution: the mark in the caution role, where what it opens holds a catch about the figures under it (a child-savings fee head)">
          <span className="inline-flex items-center gap-1 text-sm font-medium">
            {g.sample.helpText.head}
            <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} tone="caution" />
          </span>
        </State>
        <State label="words: a quiet text action of its words before the mark, at the end of a panel's heading; its spoken name starts with them">
          <span className="flex items-center gap-3">
            <span className="text-lg font-semibold">{custodyName}</span>
            <HelpMark term={custodyName} about={custodyName} words={dealWords.panel.whatIs} className="ms-auto" />
          </span>
        </State>
        <State label="a column of several figures (a fund's three fees): one mark opens one sheet with each term's card, under the column's name and a line; the phone, with no heads, has one line over the list">
          <span className="text-sm font-medium">
            <FundFeesHead />
          </span>
          <FundFeesPhoneHelp />
        </State>
      </Demo>
      <Demo name="CatchMark, KindChip" use={g.uses.CatchMark}>
        <CatchStates today={today} />
      </Demo>
      <Demo name="FormulaBlock, Tex" use={g.uses.Formula}>
        <State label="one formula and its key (the stock share of a provident track): the math left to right, the key's symbols on the start side">
          <FormulaBlock lines={[{ tex: String.raw`s = \frac{E}{A} \times 100` }]} symbols={defined(formulaKeys["F-87"], "F-87 is inside formulaKeys").symbols} where={provenanceWords.formulaSheet.where} />
        </State>
        <State label="several formulas in one entry, each under its name (the dollar against the shekel)">
          <FormulaBlock
            lines={[String.raw`r_t = \frac{\text{ILS}_t}{\text{USD}_t}`, String.raw`\frac{r_{\text{Dec}(y)}}{r_{\text{Dec}(y-1)}} - 1`, String.raw`\left(\frac{r_{t+12H}}{r_t}\right)^{1/H} - 1`].map((tex, i) => ({ tex, label: defined(formulaKeys["F-93"], "F-93 is inside formulaKeys").lines?.[i] }))}
            symbols={defined(formulaKeys["F-93"], "F-93 is inside formulaKeys").symbols}
            where={provenanceWords.formulaSheet.where}
          />
        </State>
        <WorkedStates today={today} />
      </Demo>
      <Demo name="LeadTail, MarkHead" use={g.uses.MarkHold}>
        <State label="in a narrow box: the mark after a text wraps with the text's last word, the mark before it with its first word; never alone on a line">
          <span className="block w-40 text-sm">
            <LeadTail lead={brands.funds.columns.fees}>
              <IconExternal size={14} className="inline-block align-text-bottom ms-1" />
            </LeadTail>
          </span>
          <span className="block w-40 text-sm">
            <MarkHead mark={<IconAlert size={14} className="text-caution inline-block align-[-2px] me-1" />} text={brands.funds.collected} />
          </span>
        </State>
      </Demo>
      <Demo name="PageTabs" use={g.uses.PageTabs}>
        <State label="two views of one subject, each a page of its own; the current one is underlined and marked" wide>
          <PageTabs
            ariaLabel={trackBrowser.tabs.aria}
            current="b"
            tabs={[
              { key: "a", label: trackBrowser.tabs.byCompany, href: "#kit" },
              { key: "b", label: trackBrowser.tabs.byProduct, href: "#kit" },
            ]}
          />
        </State>
      </Demo>
      <Demo name="TabCards, PanelHead" use={g.uses.TabCards}>
        <State label={`${g.states.interactive}; the panel's head with a switch at the end of its small line (end)`} wide>
          <TabCardsDemo />
        </State>
      </Demo>
      <Demo name="TabStrip" use={g.uses.TabStrip}>
        <State label="tabs inside a page, each with how many rows it holds; the arrow keys move between them, and a narrow screen scrolls the strip" wide>
          <TabStripDemo />
        </State>
      </Demo>
      <Demo name="InlineSelect" use={g.uses.InlineSelect}>
        <State label="a choice in a line of other controls: the label and the chosen name, no field box; a press, ArrowDown or a letter opens the kit's own list (a check on the chosen option, the lit one tinted), Escape closes it" wide>
          <InlineSelectDemo />
        </State>
        <State label="labelHidden, no all: beside a figure whose words already say what it chooses (a rate's period); the label is for a screen reader" wide>
          <InlineSelectHiddenDemo />
        </State>
        <State label="chip: one of a row of facts each chosen in place, a soft-filled chip with a muted chevron, as wide as its longest option whichever is chosen; nothing chosen yet shows `all` in the muted ink" wide>
          <InlineSelectChipDemo />
        </State>
      </Demo>
      <Demo name="GroupHead, ListRow, RowList" use={g.uses.ListRow}>
        <State label="rows in one box: a plain row, the chosen one, one with chips and a muted line" wide>
          <ListRowDemo />
        </State>
        <State label="GroupHead nowrap: in a 140 px column the name stays on one line; the hairline gives way, then the count moves under the name">
          <div className="flex flex-col gap-3 w-[140px]">
            {(["houses", "managers"] as const).map((k) => (
              <GroupHead key={k} nowrap count={<bdi dir="rtl">{companyFocus.of("8", "13")}</bdi>}>
                {companyFocus.groups[k]}
              </GroupHead>
            ))}
          </div>
        </State>
      </Demo>
      <Demo name="ChooseRow" use={g.uses.ChooseRow}>
        <State label="a chosen row, a plain one and a dimmed one, each with its arrow" wide>
          <ChooseRowDemo />
        </State>
      </Demo>
      <Demo name="SideNav, SidePage" use={g.uses.SideNav}>
        <State label="the list beside the content from 1024 px at every width, whatever the content needs (a table wider than the room scrolls in its own card), one item chosen with its parts under it, items under group labels; under 1024 px, one line that opens the list" wide>
          <SideNavDemo today={today} />
        </State>
      </Demo>
      <Demo name="OpenRow" use={g.uses.OpenRow}>
        <State label="rows that open a product: a count, a fact under its label, a date; between hairlines" wide>
          <RowList plain className="max-w-3xl">
            <OpenRow title={g.sample.option[0]} end={`16 ${companyFocus.units.tracks.many}`} fact={{ label: g.sampleAbout, value: <Num value={s.sourced} /> }} date={g.sampleSource} to="/kit" label={g.sample.option[0] ?? ""} />
            <OpenRow title={g.sample.option[1]} end={`4 ${companyFocus.units.tracks.many}`} fact={{ label: g.sampleAbout, value: g.sampleSource, words: true }} to="/kit" label={g.sample.option[1] ?? ""} />
          </RowList>
        </State>
      </Demo>
      <Demo name="GoRow" use={g.uses.GoRow}>
        <State label="rows that open another page in a narrow column: a name, a line with a figure that opens its source, the arrow">
          <RowList className="max-w-sm">
            <GoRow title={g.sample.option[0]} line={<>{g.sampleAbout}: <Num value={s.sourced} /></>} to="/kit" label={g.sample.option[0] ?? ""} />
            <GoRow title={g.sample.option[1]} line={g.sampleSource} to="/kit" label={g.sample.option[1] ?? ""} />
          </RowList>
        </State>
      </Demo>
      <Demo name="GoLink" use={g.uses.GoLink}>
        <State label="a link that sends the reader on, at the end of a part">
          <GoLink to="/kit">{g.sample.option[0]}</GoLink>
        </State>
      </Demo>
      <Demo name="LinkCards" use={g.uses.LinkCards}>
        <State label="three pages, each card the link; a long line wraps inside its card" wide>
          <LinkCards items={g.sample.pageCards.map((c, i) => ({ id: String(i), to: "/kit", title: c.title, line: c.line }))} />
        </State>
      </Demo>
      <Demo name="TextLink" use={g.uses.TextLink}>
        <State label='look="inline": inside running text'>
          <p className="max-w-measure">
            {g.sample.lead} <TextLink to="/kit">{g.sample.sentenceLink}</TextLink>.
          </p>
        </State>
        <State label='look="line": a link on a line of its own, a 44 px target as wide as its words'>
          <TextLink look="line" to="/kit" className="text-sm">
            {g.sample.option[0]}
          </TextLink>
        </State>
        <State label='tone="muted": in the muted ink of its line (a breadcrumb); tone="plain": a name in the text colour that opens its page'>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              <TextLink tone="muted" to="/kit">
                {g.sample.option[0]}
              </TextLink>
              {" › "}
              {g.sample.option[1]}
            </p>
            <TextLink tone="plain" to="/kit" className="font-medium">
              {g.sample.title}
            </TextLink>
          </div>
        </State>
      </Demo>
      <Demo name="SharedFacts, FigureLines" use={g.uses.SharedFacts}>
        <State label="what every row shares, said once over a table" wide>
          <SharedFacts title={g.sample.option[0]} items={[0, 1, 2].map((i) => ({ key: String(i), text: g.sample.option[i] }))} className="max-w-xl" />
        </State>
        <State label={'plain, its last line on a phone only (an item\'s className "md:hidden": what a head\'s "?" says from md, on a phone with no heads)'} wide>
          <SharedFacts plain title={g.sample.option[0]} items={[0, 1, 2].map((i) => ({ key: String(i), text: g.sample.option[i], ...(i === 2 ? { className: "md:hidden" } : {}) }))} className="max-w-xl" />
        </State>
        <State label="small figures one under the other, one set aside by a choice and dimmed in place">
          <FigureLines items={[0, 1, 2].map((i) => ({ id: String(i), label: g.sample.option[i], figure: <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" />, dim: i === 2 }))} />
        </State>
      </Demo>
      <Demo name="ProductTable: band, dim, detail (RowFoldButton)" use={g.uses.ProductTableBand}>
        <State label="a caption over two columns, one column dimmed by a choice" wide>
          <ProductTable
            columns={[{ id: "a", head: g.sample.option[0] }, { id: "b", head: g.sample.option[1], band: g.sampleSource, width: 8 }, { id: "c", head: g.sample.option[2], band: g.sampleSource, width: 8, dim: true }]}
            groups={[{ key: "x", rows: [0, 1].map((i) => ({ key: String(i), cells: [g.sample.option[i], <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" />, <Num value={{ ...s.rate, value: 2 + i / 10 }} size="cell" />], phone: <ProductPhoneRow>{g.sample.option[i]}</ProductPhoneRow> })) }]}
          />
        </State>
        <State label={'bandHead: a caption that holds a "?" beside its words (or a figure that opens its source), over the columns of its band'} wide>
          <ProductTable
            columns={[{ id: "a", head: g.sample.option[0] }, { id: "b", head: g.sample.option[1], band: g.sampleSource, bandHead: <span className="inline-flex items-center gap-1">{g.sampleSource}<HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} /></span>, width: 8 }, { id: "c", head: g.sample.option[2], band: g.sampleSource, width: 8 }]}
            groups={[{ key: "x", rows: [0, 1].map((i) => ({ key: String(i), cells: [g.sample.option[i], <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" />, <Num value={{ ...s.rate, value: 2 + i / 10 }} size="cell" />], phone: <ProductPhoneRow>{g.sample.option[i]}</ProductPhoneRow> })) }]}
          />
        </State>
        <State label="wrap: a fitted column whose words break onto a second line; tight: a narrow column of an arrow, 4 px at its sides" wide>
          <ProductTable
            columns={[{ id: "a", head: g.sample.option[0] }, { id: "b", head: g.sample.option[1], width: 8, wrap: true }, { id: "go", head: <span className="sr-only">{g.sample.option[2]}</span>, width: 3, tight: true }]}
            groups={[{ key: "x", rows: [0, 1].map((i) => ({ key: String(i), cells: [g.sample.option[i], g.sample.longTag, <RowArrow />], phone: <ProductPhoneRow>{g.sample.option[i]}</ProductPhoneRow> })) }]}
          />
        </State>
        <State label="ProductPhoneRow stacked, then stacked roomy: its lines 4 px apart, then 8 px apart (a deposit's name over its rates at each amount)">
          <Card pad="none" className="overflow-hidden flex flex-col max-w-sm">
            {[false, true].map((roomy) => (
              <ProductPhoneRow key={String(roomy)} stacked roomy={roomy}>
                <span className="font-medium">{g.sample.option[roomy ? 1 : 0]}</span>
                <FigureLines items={[0, 1].map((i) => ({ id: String(i), label: g.sample.option[i], figure: <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" /> }))} />
              </ProductPhoneRow>
            ))}
          </Card>
        </State>
        <State label="a row's details folded under it, its button marked by what they hold (a note, a doubt)" wide>
          <ProductTable
            columns={[{ id: "a", head: g.sample.option[0] }, { id: "b", head: g.sample.option[1], width: 8 }]}
            groups={[{ key: "x", rows: [0, 1].map((i) => ({ key: String(i), cells: [g.sample.option[i], <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" />], phone: <ProductPhoneRow>{g.sample.option[i]}</ProductPhoneRow>, ...(i === 0 ? { detail: { body: <DoubtNote text={g.sample.option[2]} />, label: g.sample.option[i], marks: [{ key: "doubt", icon: <IconAlert size={16} className="text-caution" />, label: g.sample.option[2] }] } } : {}) })) }]}
          />
        </State>
        <State label={'over: one head over two columns under the caption row (its words, a weak note on its line and a "?"), each column\'s own head under it, its header read whole by a screen reader ("שיעור, אפשרות שנייה"); the other heads take both lines'} wide>
          <ProductTable
            columns={[{ id: "a", head: g.sample.option[0] }, ...[1, 2].map((i) => ({ id: String(i), head: g.sample.option[i], band: g.sampleSource, over: { key: "o", head: <SortNote beside label={p.figure} note={p.note} mark={<HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />} />, spoken: p.figure }, width: 6 }))]}
            groups={[{ key: "x", rows: [0, 1].map((i) => ({ key: String(i), cells: [g.sample.option[i], <Num value={{ ...s.rate, value: 1 + i / 10 }} size="cell" />, <Num value={{ ...s.rate, value: 2 + i / 10 }} size="cell" />], phone: <ProductPhoneRow>{g.sample.option[i]}</ProductPhoneRow> })) }]}
          />
        </State>
        <State label="a table wider than its card scrolls sideways inside it: its first column stays at the start edge on the card's surface, with a line at its end once scrolled; least sets a shared column's least width" wide>
          <WideTable today={today} />
        </State>
        <State label={'dense: 8 px at each side of a cell between columns, 12 at the table\'s outer edges, so the "?" in the last head keeps its 44 px inside the card'} wide>
          <WideTable today={today} dense />
        </State>
      </Demo>
      <Demo name="FeeNum, TrackFeeLines, ExposureCell, ShareNum, TrackLabels" use={g.uses.TrackCells}>
        <State label="the cells of a track: both fee averages, a fee the product does not have, an empty one, the exposure, a bar of each share beside its word and figure, the labels" wide>
          <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
            <TrackFeeLines fee={s.rate} deposit={{ ...s.rate, value: 0.3 }} size="cell" />
            <FeeNum value={{ ...s.rate, value: null }} size="cell" />
            <ExposureCell size="cell" value={{ stock: { ...s.comp, value: 49, unit: "pct" }, currency: { ...s.comp, value: 21, unit: "pct" } }} />
            <ShareNum value={{ ...s.comp, value: 49, unit: "pct" }} />
            <TrackLabels isDefault track={{ inception: "2025-06-01", reportPeriod: "2026-09" }} />
          </div>
        </State>
        <State label="the labels of a track whose joining the readings leave open: the caution tag and the question's chip">
          <TrackLabels track={{ inception: "2001-01-01", reportPeriod: "2026-09", joiningOpen: "CAT OQ36" }} />
        </State>
      </Demo>
      <Demo name="AnchorSpread, AmountRange" use={g.uses.DepositWords}>
        <State label={'a variable rate\'s anchor and spread: look="under" a rate, "after" it on its line, "words" in a sentence; the amounts a deposit takes, each form, and a bound the bank\'s table prints as not included'} wide>
          <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
            <span className="flex flex-col">
              <Num value={s.rate} size="cell" />
              <AnchorSpread variable anchor="prime" spread={{ ...s.sourced, value: -1.5, unit: "pct_per_year" }} />
            </span>
            <span>
              <Num value={s.rate} size="cell" /> <AnchorSpread variable anchor="prime" spread={{ ...s.sourced, value: 0.25, unit: "pct_per_year" }} look="after" />
            </span>
            <span className="flex flex-col gap-1 text-sm">
              <AmountRange min={s.sourced} max={{ ...s.sourced, value: 50000 }} />
              <AmountRange min={s.sourced} max={null} />
              <AmountRange min={s.sourced} max={{ ...s.sourced, value: null }} />
              <AmountRange min={{ ...s.sourced, value: 0 }} max={{ ...s.sourced, value: 50000 }} />
              <AmountRange min={{ ...s.sourced, value: 0 }} max={null} />
              <AmountRange min={s.sourced} max={{ ...s.sourced, value: 50000 }} edges={{ max_edge: "excluded" }} />
              <AmountRange min={s.sourced} max={null} edges={{ min_edge: "excluded" }} />
            </span>
          </div>
        </State>
      </Demo>
      <Demo name="ShareBar" use={g.uses.ShareBar}>
        <State label="every part in the key above the bar, in the bar's order, with its share" wide>
          <ShareBar label={g.sample.receipt.bar} parts={[{ id: "x", name: g.sample.cost.tax, share: 83, className: "bg-chart-tax" }, { id: "a", name: g.sample.tile.account, share: 15, className: "bg-chart-by-account" }, { id: "u", name: g.sample.tile.fund, share: 2, className: "bg-chart-by-fund" }]} />
        </State>
        <State label="narrow, and a part that took under half a percent: it stays in the key with its words, and is not drawn">
          <div className="w-60">
            <ShareBar label={g.sample.receipt.bar} parts={[{ id: "x", name: g.sample.cost.tax, share: 70, className: "bg-chart-tax" }, { id: "a", name: g.sample.tile.account, share: 30, className: "bg-chart-by-account" }, { id: "u", name: g.sample.tile.fund, share: 0, className: "bg-chart-by-fund", words: g.sample.receipt.underOne }]} />
          </div>
        </State>
      </Demo>
      <Demo name="ReceiptPaper, ReceiptLine, ReceiptRule, ReceiptTicket, TicketPart, PartFacts, ReceiptStub" use={g.uses.Receipt}>
        <State label="the lines top to bottom and one total under the double rule; a line's own lines behind a tap on its name (opens), in a sheet, its amount keeping its own tap; a caution ? beside the total for the catch it rests on">
          <ReceiptPaper className="max-w-sm" label={g.sample.receipt.title}>
            <div className="flex flex-col gap-2.5 text-sm">
              <ReceiptLine size="sm" label={g.sample.receipt.paid} value="100,000 ₪" />
              <ReceiptLine size="sm" label={g.sample.receipt.added} value="+40,000 ₪" />
              <ReceiptLine size="sm" label={g.sample.receipt.account} value="−1,200 ₪" opens={{ title: g.sample.receipt.account, body: <ReceiptLine size="sm" label={g.sample.receipt.accountLine} value="−1,200 ₪" sub={g.sample.receipt.rate} /> }} />
              <ReceiptLine size="sm" label={g.sample.receipt.fund} value="−300 ₪" opens={{ title: g.sample.receipt.fund, body: <ReceiptLine size="sm" label={g.sample.receipt.fundFee} value="0.2%" /> }} />
              <ReceiptLine size="sm" label={g.sample.receipt.tax} value="−9,000 ₪" />
              <ReceiptLine size="sm" label={g.sample.receipt.inflation} value="−20,000 ₪" />
            </div>
            <ReceiptRule kind="double" />
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold whitespace-nowrap">
                {g.sample.receipt.left}
                <HelpMark tone="caution" about={g.sample.receipt.left} text={g.sample.receipt.catch} className="ms-1" />
              </span>
              <span className="text-figure font-semibold text-primary tabular-nums">109,500 ₪</span>
            </div>
          </ReceiptPaper>
        </State>
        <State label="a line's parts shown under it, behind an edge in its colour (the ticket's side parts)">
          <ReceiptPaper className="max-w-sm" label={g.sample.receipt.title}>
            <ReceiptLine size="sm" edge="border-chart-by-account" label={g.sample.receipt.account} value="−1,200 ₪" parts={<ReceiptLine size="sm" label={g.sample.receipt.accountLine} value="−1,200 ₪" sub={g.sample.receipt.rate} />} />
          </ReceiptPaper>
        </State>
        <State label="a part's facts under its name, as in the sheet a part's name opens below 1280 px (PartFacts): a row of labels, then a quiet row of a document's link and short facts; an empty item is left out, so a fact that does not hold takes no room">
          <ReceiptPaper className="max-w-sm" label={g.sample.receipt.title}>
            <span className="text-lg font-semibold">{g.sample.tile.name}</span>
            <PartFacts
              labels={[<Tag key="t">{g.sample.receipt.factTag}</Tag>, null, <SourcedTag key="phone" value={phoneSample(today)}>{investWords.pair.phoneTag}</SourcedTag>]}
              details={[<DocLink key="d" look="inline" href="/kit">{g.sample.receipt.factLink}</DocLink>, false, <span key="f">{g.sample.receipt.factLine}</span>]}
            />
          </ReceiptPaper>
        </State>
        <State label="the ticket (ReceiptTicket): the same lines across a wide column, the account's part and the fund's, each with its facts under its name (PartFacts: a row of labels, a quiet row of links) and its own lines, either side of the lines that add up to the total, notches where the middle's dashed edges meet the ticket's; it stands only from 1280 px, and the gallery shows it only there" wide>
          <div className="max-xl:hidden">
            <TicketDemo />
          </div>
        </State>
        <State label="the stub (ReceiptStub), drawn in place here: on the page it is pinned to the screen's foot while the receipt is above the screen, and a tap leads back up to it">
          <StubDemo />
        </State>
      </Demo>
      <Demo name="CostStack" use={g.uses.CostStack}>
        <State label="two costs one above the other on one scale, amounts inside the wide parts" wide>
          <div className="flex flex-col gap-2">
            <CostStack label="7,171" scale={7200} parts={[{ id: "t", value: 1699, className: "bg-chart-cost-trade", inside: "1,699" }, { id: "c", value: 1888, className: "bg-chart-cost-custody", inside: "1,888" }, { id: "f", value: 189, className: "bg-chart-cost-fixed" }, { id: "u", value: 150, className: "bg-chart-cost-fund" }, { id: "x", value: 1745, className: "bg-chart-tax", inside: "1,745" }]} />
            <CostStack label="3,050" scale={7200} parts={[{ id: "t", value: 300, className: "bg-chart-cost-trade", inside: "300" }, { id: "c", value: 200, className: "bg-chart-cost-custody" }, { id: "u", value: 150, className: "bg-chart-cost-fund" }, { id: "x", value: 2400, className: "bg-chart-tax", inside: "2,400" }]} />
          </div>
        </State>
        <State label="every part at once, in its order: the remainder, trade, custody, the account's fee, currency conversion, the fund's fees, tax; seven hues validated together, every pair, none blue, violet, red, amber or green" wide>
          {/* every cost hue at once: a palette sample, which the chart check's four-colour count leaves alone (data-palette) */}
          <div data-palette="">
          <CostStack label="7,000" scale={7200} parts={[{ id: "r", value: 1000, className: "bg-chart-cost-other", inside: "1,000" }, { id: "t", value: 1000, className: "bg-chart-cost-trade", inside: "1,000" }, { id: "c", value: 1000, className: "bg-chart-cost-custody", inside: "1,000" }, { id: "f", value: 1000, className: "bg-chart-cost-fixed", inside: "1,000" }, { id: "e", value: 1000, className: "bg-chart-cost-fx", inside: "1,000" }, { id: "u", value: 1000, className: "bg-chart-cost-fund", inside: "1,000" }, { id: "x", value: 1000, className: "bg-chart-tax", inside: "1,000" }]} />
          </div>
        </State>
        <State label="a case like the TA-125 pair bar: the remainder, the account's fees on each other, comes first among the account's parts, away from the fund's, and holds 2 ₪ in a sliver too thin to see, so its amount is written under the bar in its colour, as is any amount too narrow for its part; pointing at a part opens the box of the whole bar; the amounts written add up to the total beside it, 7,323, the account's parts to the account's own figure written elsewhere on the page, 1,050 (groups), and the rounding goes only to parts whose amounts are written" wide>
          <div className="grid grid-cols-[minmax(0,1fr)_5rem] items-start gap-x-3 pt-24">
            <CostStack
              label="7,323"
              total={7323}
              groups={{ account: 1050 }}
              scale={8300}
              parts={[
                { id: "r", value: 2.4, className: "bg-chart-cost-other", inside: true, name: g.sample.cost.remainder, about: g.sample.cost.remainderAbout, source: g.sample.cost.fromComputed, group: "account" },
                { id: "c", value: 693.4, className: "bg-chart-cost-custody", inside: true, name: g.sample.cost.custody, source: g.sample.cost.fromList, group: "account" },
                { id: "t", value: 354.3, className: "bg-chart-cost-trade", inside: true, name: g.sample.cost.trade, source: g.sample.cost.fromList, group: "account" },
                { id: "u", value: 719.3, className: "bg-chart-cost-fund", inside: true, name: g.sample.cost.fund, source: g.sample.cost.fromComputed },
                { id: "x", value: 5553.9, className: "bg-chart-tax", inside: true, name: g.sample.cost.tax, source: g.sample.cost.fromComputed },
              ]}
            />
            <span className="text-end font-semibold tabular-nums">{fmt.nisWhole(7323)}</span>
          </div>
        </State>
        <State label="pointing or tapping a part shows its name, amount, share and where its price comes from; changing the prices makes every part and figure glide, and a part that falls to zero shrinks to nothing in its place" wide>
          <CostStackDemo />
        </State>
        <State label="list rows (sm), the last past the scale: drawn to the edge with a break" wide>
          <div className="flex flex-col gap-2">
            <CostStack size="sm" label="500" scale={10000} parts={[{ id: "t", value: 300, className: "bg-chart-cost-trade" }, { id: "c", value: 200, className: "bg-chart-cost-custody" }]} />
            <CostStack size="sm" label="9,620" scale={10000} parts={[{ id: "t", value: 4300, className: "bg-chart-cost-trade" }, { id: "c", value: 4800, className: "bg-chart-cost-custody" }, { id: "f", value: 520, className: "bg-chart-cost-fixed" }]} />
            <CostStack size="sm" label="25,126" scale={10000} parts={[{ id: "t", value: 7500, className: "bg-chart-cost-trade" }, { id: "c", value: 7500, className: "bg-chart-cost-custody" }, { id: "f", value: 10126, className: "bg-chart-cost-fixed" }]} />
          </div>
        </State>
      </Demo>
      <Demo name="PeriodBars" use={g.uses.PeriodBars}>
        <State label="five periods (the page shows eight across a phone's whole width), the year chosen, the week with no figure" wide>
          <PeriodBarsDemo />
        </State>
      </Demo>
      <Demo name="MeterBar" use={g.uses.MeterBar}>
        <State label="a track's exposure: a share from 0 to 100% in its measure's colour, stocks 49%, currency 21%, above 100% drawn full, 0 empty; one length in every row" wide>
          <div className="flex flex-col gap-3 max-w-16">
            <MeterBar share={0.49} tone="stocks" />
            <MeterBar share={0.21} tone="currency" />
            <MeterBar share={1.087} tone="stocks" />
            <MeterBar share={0} tone="currency" />
          </div>
        </State>
      </Demo>
      <DealDemos today={today} />
      <CaseDemos today={today} />
      <Demo name="PickList" use={g.uses.PickList}>
        <State label="three rows, the second chosen, the third muted" wide>
          <PickList
            label={p.name}
            columns="minmax(0,1fr) auto"
            head={
              <>
                <span>{p.name}</span>
                <span>{p.figure}</span>
              </>
            }
            rows={[
              { key: "a", selected: false, onSelect: () => {}, cells: <><span>{p.a}</span><span className="tabular-nums">78,943</span></> },
              { key: "b", selected: true, onSelect: () => {}, cells: <><span>{p.b}</span><span className="tabular-nums">76,322</span></> },
              { key: "c", selected: false, muted: true, onSelect: () => {}, cells: <><span>{p.c}</span><span className="text-sm">—</span></> },
            ]}
          />
        </State>
        <State label="dashed: a row of the person's own waiting for something before it can rank (the indices page's deal with a fee not priced yet), in a dashed card" wide>
          <PickList
            label={p.name}
            columns="minmax(0,1fr) auto"
            rows={[
              { key: "a", selected: true, onSelect: () => {}, cells: <><span>{p.a}</span><span className="tabular-nums">78,943</span></> },
              { key: "d", selected: false, muted: true, dashed: true, onSelect: () => {}, cells: <><span>{p.c}</span><span /></> },
            ]}
          />
        </State>
      </Demo>
      <Demo name="StretchChart, TwoLists, StackedLists, StretchBar, PickList (line, read)" use={g.uses.Stretch}>
        <State label="two lists of one-line rows either side of a ruler: the chosen account's row opens onto its stretch, a band on the ruler; the band opens onto the funds, a line from each fund's spot to its row; the chosen pair a point joined straight up to the total above. A pick in either list moves them; it stands only from 1280 px, and the gallery shows it only there" wide>
          <div className="max-xl:hidden">
            <StretchDemo />
          </div>
        </State>
        <State label="TwoLists: the same two sides with nothing between them, each list as wide as beside the ruler, the rows read only (an index with no fund to place on it, where nothing is chosen)" wide>
          <div className="max-xl:hidden">
            <TwoListsDemo />
          </div>
        </State>
        <State label="StackedLists: the same two sides one under the other, below 1280 px">
          <TwoListsDemo stacked />
        </State>
        <State label="the small ruler beside a row: an account's stretch on the list's one scale, and a fund's spot in it">
          <div className="flex items-center gap-4">
            <StretchBar scale={{ lo: 60_000, hi: 90_000 }} best={86_492} worst={80_000} />
            <StretchBar scale={{ lo: 60_000, hi: 90_000 }} best={84_824} worst={62_000} className="h-8" spot={70_000} />
            <StretchBar scale={{ lo: 60_000, hi: 90_000 }} best={84_824} worst={62_000} className="h-8" spot={[66_000, 78_000]} />
          </div>
        </State>
      </Demo>
      <Demo name="PickList (groups)" use={g.uses.PickList}>
        <State label="a heading above the first row of each group: a group, never a row to choose" wide>
          <PickList
            label={p.name}
            columns="minmax(0,1fr) auto"
            rows={[
              { key: "a", heading: p.a, selected: true, onSelect: () => {}, cells: <><span>{p.b}</span><span className="tabular-nums">89,212</span></> },
              { key: "b", selected: false, onSelect: () => {}, cells: <><span>{p.c}</span><span className="tabular-nums">−1,133</span></> },
              { key: "c", heading: p.b, selected: false, onSelect: () => {}, cells: <><span>{p.a}</span><span className="tabular-nums">−9,461</span></> },
            ]}
          />
        </State>
      </Demo>
      <Demo name="PairBars" use={g.uses.PairBars}>
        <State label="two series each year, from zero, a figure on each bar" wide>
          <PairBars label={p.figure} format={(v) => fmt.signedNumber(v, { upTo: 1 }, { isolate: false })} fillA="fill-chart-kind-unhedged" fillB="fill-chart-kind-hedged" nameA={p.a} nameB={p.b} items={[{ year: 2022, a: -7.8, b: -21.8 }, { year: 2023, a: 30.1, b: 23.6 }, { year: 2024, a: 24.8, b: 21.9 }, { year: 2025, a: 2.4, b: 15.3 }]} />
        </State>
      </Demo>
      <Demo name="StepBars" use={g.uses.StepBars}>
        <State label="three steps of one story from zero, left to right, the last set apart in the neutral grey; long names wrap under their bars" wide>
          <StepBars bars={[100, 60, 84].map((v, i) => ({ id: String(i), name: g.sample.stepBars.names[i] ?? "", value: v, figure: fmt.nisWhole(v), tone: i === 2 ? "aside" : "value" }))} />
        </State>
      </Demo>
      <Demo name="FixedTable" use={g.uses.FixedTable}>
        <State label="a fixed width per column, a closing row, the second column hidden on a phone" wide>
          <FixedTable rowHead={p.a} columns={[{ id: "a", head: p.b }, { id: "b", head: p.c, hideOnPhone: true }, { id: "c", head: p.figure }]} rows={[{ key: "1", head: "2022", cells: ["+13.4%", "−18.5%", "−21.8%"] }, { key: "2", head: "2025", cells: ["−12.5%", "+17.4%", "+15.3%"] }, { key: "3", head: p.a, cells: ["+2.7%", "+49.3%", "+35.9%"], strong: true }]} />
        </State>
        <State label="measure: a table of words inside guide prose, no wider than the text (38 rem)" wide>
          <FixedTable measure rowHead={p.a} columns={[{ id: "a", head: p.b }, { id: "b", head: p.c }]} rows={[{ key: "1", head: p.figure, cells: [p.b, p.c] }]} />
        </State>
      </Demo>
      <Demo name="useGlidingSeries, useGlidingRows, useGlidingNumbers, useFadingTicks, ticksOn, YearLabels, valueOn, useFlip, useBox, CountingFigures" use={g.uses.Glide}>
        <State label="choose another horizon or rate: the line, the axis and its labels glide from wherever they stand" wide>
          <GlideDemo />
        </State>
        <State label="useFlip: rows slide to their new places">
          <FlipDemo />
        </State>
        <State label="useSwapGlide: a switch that replaces what lies below it dims on the tap and fades in where the new content lands (D62)">
          <SwapGlideDemo />
        </State>
      </Demo>
      <Demo name="useYearZoom, ZoomBar, ZoomBrush, ChartTip" use={g.uses.YearZoom}>
        <State label="a longer range: pointing at or tapping a year reads it; on a computer a drag zooms, ctrl with the wheel too, and a double click returns" wide>
          <YearBars label={p.figure} tickStep={10} format={(v) => fmt.signedNumber(v, 0, { isolate: false })} items={Array.from({ length: 16 }, (_, n) => ({ year: 2010 + n, value: ((n * 7) % 23) - 11 }))} />
        </State>
      </Demo>
      <Demo name="YearBars" use={g.uses.YearBars}>
        <State label="the dollar against the shekel each year, from zero; bright years set apart in the second" wide>
          <YearBars label={p.figure} tickStep={10} format={(v) => fmt.signedNumber(v, { upTo: 1 }, { isolate: false })} items={[[2021, -3.4], [2022, 13.4], [2023, 2.8], [2024, 0.8], [2025, -12.5]].map(([year, value]) => ({ year: defined(year, "year is set here"), value: defined(value, "value is set here") }))} />
        </State>
                </Demo>
      <Demo name="PickList (phone)" use={g.uses.PickList}>
        <State label="phoneColumns: the figure on a second line below md; phoneLimit 1: on a phone the rows after the first fold behind a button (the chosen row stays)" wide>
          <PickList
            label={p.name}
            columns="minmax(0,1fr) 8rem auto"
            phoneColumns="minmax(0,1fr) auto"
            phoneLimit={1}
            more={(n) => `+${n}`}
            rows={["a", "b", "c", "d"].map((k, i) => ({
              key: k,
              selected: i === 2,
              onSelect: () => {},
              cells: (
                <>
                  <span>{[p.a, p.b, p.c, p.a][i]}</span>
                  <span className="text-sm text-muted-foreground max-md:row-start-2 max-md:col-start-2">{p.figure}</span>
                  <span className="tabular-nums">{["78,943", "76,322", "71,647", "59,242"][i]}</span>
                </>
              ),
            }))}
          />
        </State>
      </Demo>
      <Demo name="LabelChip, LabelRow, LabelSheetHost, LabelIcon" use={g.uses.LabelChip}>
        <State label="a row of three labels; a tap opens the page's one sheet" wide>
          <LabelRow labels={labels} />
        </State>
        <State label="still: drawn only, not a button: a preview of a row that is not on the page yet" wide>
          <LabelRow labels={labels} still />
        </State>
        <State label="LabelReasons: each label with the line saying why the thing has it (a typed fund's labels, by the answer that gave each); the first with none, a label that is the answer itself" wide>
          <LabelReasons items={labels.map((l, i) => ({ label: l, reason: i === 0 ? null : g.sample.labelReason }))} still />
        </State>
        <State label="a bank deposit's kinds (lib/deposit-kind.ts): grey, with no family colour; a tap opens the meaning and the bank's table" wide>
          <LabelRow labels={depositLabels(["campaign", "closed_system", "interest_during_term", "best_of"], new Set(["BANK-21"]), { url: "https://www.discountbank.co.il/", title: g.sample.depositTable })} />
        </State>
        <State label="every label, in its family's colour (allLabels): each icon says what its label is about, and labels about different things never share one; a statement label is made from a real fund's statement, whose annex its sheet opens" wide>
          <span data-testid="all-labels">
            <LabelRow labels={allLabels(statements)} />
          </span>
        </State>
        <State label="LabelIcon alone, size 18 (the sheet's heading)">
          <span className="inline-flex gap-2">
            {labels.map((l) => (
              <LabelIcon key={l.id} name={l.icon} size={18} />
            ))}
          </span>
        </State>
      </Demo>
    </LabelSheetHost>
  );
}

export function KitGallery({ today, statements }: { readonly today: string; /** Real fund statements, one for each statement label, that the gallery shows those labels by (`statementExamples`). */ readonly statements: readonly TaxIndexStatement[] }): ReactElement {
  return (
    <div className="flex flex-col gap-section">
      <PageHead title={g.title} lede={g.lede}>
        <Callout tone="caution">{g.banner}</Callout>
      </PageHead>
      <div className="flex flex-col gap-6">
        <Basics />
        <Folds />
        <Choices />
        <Chips />
        <Words today={today} />
        <Fields today={today} />
        <MarkerDemo today={today} />
        <ChartParts today={today} />
        <Lists today={today} statements={statements} />
      </div>
    </div>
  );
}

function LegendPickDemo(): ReactElement {
  const pick = useChartPick();
  const dim = (id: string): string => pickDim(pick.active, id);
  return (
    <div className="flex flex-col gap-2">
      <ChartLegend
        pick={pick}
        items={[
          { id: "a", swatch: <Swatch shape="box" className="bg-chart-value" />, label: <bdi>{g.sample.seriesA}</bdi> },
          { id: "b", swatch: <Swatch shape="box" className="bg-chart-fee" />, label: <bdi>{g.sample.fee}</bdi> },
        ]}
      />
      <div className="flex h-7 gap-px">
        <span className={cx("flex-[2] rounded-s-sm bg-chart-value", dim("a"))} />
        <span className={cx("flex-1 rounded-e-sm bg-chart-fee", dim("b"))} />
      </div>
    </div>
  );
}

function SwapGlideDemo(): ReactElement {
  const [n, setN] = useState(2);
  const swap = useSwapGlide<HTMLDivElement>(String(n), String(n));
  return (
    <div className="flex flex-col gap-2 items-start">
      <Button variant="quiet" onClick={() => swap.begin(() => setN((x) => (x === 2 ? 5 : 2)))}>
        switch
      </Button>
      <div ref={swap.ref} className="flex flex-col gap-1 w-40">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="bg-card border border-border rounded-sm px-2 tabular-nums">
            {i + 1}
          </span>
        ))}
      </div>
    </div>
  );
}

function FlipDemo(): ReactElement {
  const [rows, setRows] = useState([1, 2, 3, 4, 5]);
  const ref = useFlip(rows.join());
  return (
    <div className="flex flex-col gap-2 items-start">
      <Button variant="quiet" onClick={() => setRows((r) => [...r].reverse())}>
        reverse
      </Button>
      <ol ref={ref} className="flex flex-col gap-1 w-40">
        {rows.map((n) => (
          <li key={n} data-flip={n} className="bg-card border border-border rounded-sm px-2 tabular-nums">
            {n}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The cost bar of an account at three sets of prices: the list's, a group's (the custody exempt: that part shrinks to nothing) and the person's. */
function CostStackDemo(): ReactElement {
  const [state, setState] = useState("list");
  const c = g.sample.cost;
  const by: Record<string, readonly [number, number, number, number]> = { list: [1699, 1888, 189, 120], group: [1699, 0, 189, 40], yours: [300, 200, 0, 20] };
  const from: Readonly<Record<string, string>> = { list: c.fromList, group: c.fromGroup, yours: c.fromYours };
  const [trade, custody, fixed, both] = defined(by[state], "state is inside by");
  const parts: readonly CostPart[] = [
    { id: "r", value: both, className: "bg-chart-cost-other", inside: true, name: c.remainder, about: c.remainderAbout, source: c.fromComputed },
    { id: "t", value: trade, className: "bg-chart-cost-trade", inside: true, name: c.trade, source: defined(from[state], "state is inside from") },
    { id: "c", value: custody, className: "bg-chart-cost-custody", inside: true, name: c.custody, source: defined(from[state], "state is inside from") },
    { id: "f", value: fixed, className: "bg-chart-cost-fixed", inside: true, name: c.fixed, source: defined(from[state], "state is inside from") },
  ];
  return (
    <div className="flex flex-col gap-3">
      <ChoiceChips ids={["list", "group", "yours"]} labels={c.states} value={state} onChange={setState} ariaLabel={c.stateLabel} wrap />
      <div className="pt-12">
        <CostStack label={fmt.nisWhole(trade + custody + fixed + both)} scale={4000} parts={parts} />
      </div>
    </div>
  );
}

function GlideDemo(): ReactElement {
  const [years, setYears] = useState("10");
  const [rate, setRate] = useState("5");
  const n = Number(years);
  const goal = Array.from({ length: n + 1 }, (_, year) => ({ year, v: 100 * Math.pow(1 + Number(rate) / 100, year) }));
  const top = Math.ceil(defined(goal[n], "n is inside goal").v / 100) * 100;
  const shown = useGlidingSeries({ a: goal }).a ?? goal;
  const [end, ceil] = useGlidingNumbers([n, top]) as readonly [number, number];
  const ticks = useFadingTicks(Array.from({ length: top / 100 + 1 }, (_, i) => i * 100));
  const yearTicks = useFadingTicks(Array.from({ length: Math.floor(n / 5) + 1 }, (_, i) => i * 5));
  // drawn at its own width, so its 13 px year labels stay 13 px on a phone (a 320 px viewBox shrank them to 10 px at 254 px)
  const [ref, w] = useWidth(320);
  const x = (year: number): number => 8 + (year / end) * (w - 16);
  const y = (v: number): number => 130 - (v / ceil) * 120;
  const path = shown.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)} ${y(p.v).toFixed(1)}`).join("");
  const opts = (xs: readonly string[]) => Object.fromEntries(xs.map((v) => [v, v]));
  return (
    <div className="flex flex-col gap-2">
      <ChoiceChips ids={["5", "10", "20", "30"]} labels={opts(["5", "10", "20", "30"])} value={years} onChange={setYears} ariaLabel={g.sample.yearWord} wrap />
      <ChoiceChips ids={["2", "5", "9"]} labels={opts(["2", "5", "9"])} value={rate} onChange={setRate} ariaLabel={g.sample.seriesA} wrap />
      <div ref={ref} className="w-full max-w-md">
      <svg width={w} height={156} aria-hidden="true" className="block">
        <clipPath id="glide-demo">
          <rect x={8} y={0} width={w - 16} height={156} />
        </clipPath>
        {ticks.map((t) => (
          <line key={t.value} x1={8} x2={w - 8} y1={y(t.value)} y2={y(t.value)} className={cx("stroke-chart-grid", tickFade(t))} />
        ))}
        <path d={path} fill="none" clipPath="url(#glide-demo)" className="stroke-chart-value" strokeWidth={2} />
        <circle cx={x(Math.min(end, n))} cy={y(valueOn(shown, Math.min(end, n)))} r={3} className="fill-chart-value" />
        <YearLabels ticks={yearTicks} x={x} y={150} left={8} right={w - 8} />
      </svg>
      </div>
    </div>
  );
}

function PhoneFoldChips(): ReactElement {
  const chips = g.sample.phoneFold.chips;
  const [on, setOn] = useState<string>(chips[0]);
  return <ChoiceChips wrap ids={chips} labels={Object.fromEntries(chips.map((c) => [c, c]))} value={on} onChange={setOn} counts={Object.fromEntries(chips.map((c, i) => [c, i + 2]))} ariaLabel={g.sample.phoneFold.summary} />;
}

function TabCardsDemo(): ReactElement {
  const t = g.sample.tabCards;
  const [on, setOn] = useState("0");
  return (
    <TabCards idBase="kit-tab-cards" ariaLabel={t.label} openWord={t.open} current={on} onChange={setOn} tabs={t.questions.map((q, i) => ({ key: String(i), question: q, answer: defined(t.answers[i], "i is inside t.answers"), note: t.note }))}>
      <Card pad="roomy" className="flex flex-col gap-3">
        <PanelHead kicker={t.kicker} end={<SegmentedControl fit label={t.label} options={g.sample.option.slice(0, 2).map((o, i) => ({ value: String(i), label: o }))} value={on === "1" ? "1" : "0"} onChange={setOn} />}>
          {t.head}
        </PanelHead>
        <p>{t.body}</p>
      </Card>
    </TabCards>
  );
}

function TabStripDemo(): ReactElement {
  const [on, setOn] = useState("state");
  const shelves = rulesFront.shelves;
  return <TabStrip idBase="kit-tabs" ariaLabel={rulesFront.questions} current={on} onChange={setOn} tabs={Object.keys(shelves).map((k, i) => ({ key: k, label: defined(shelves[k], "k is inside shelves").name, count: 12 - i * 2 }))} />;
}

function ListRowDemo(): ReactElement {
  const [on, setOn] = useState(1);
  const shelves = Object.values(rulesFront.shelves);
  return (
    <div className="flex flex-col gap-2 max-w-xl">
    <GroupHead count="3">{rulesFront.questions}</GroupHead>
    <RowList>
      {shelves.slice(0, 3).map((sh, i) => (
        <ListRow
          key={sh.name}
          title={sh.name}
          lead={sh.line}
          end={<bdi dir="ltr">{`KIT-0${i + 1}`}</bdi>}
          chips={i === 2 ? <Tag tone="neutral">{g.sample.foldLabel}</Tag> : undefined}
          meta={i > 0 ? g.sampleSource : undefined}
          selected={on === i}
          onSelect={() => setOn(i)}
        />
      ))}
      {/* a name that is not chosen itself, over its own rows, each with a quiet line that stays on a phone */}
      <RowGroup title={defined(shelves[3], "3 is inside shelves").name}>
        {shelves.slice(4, 6).map((sh, i) => (
          <ListRow key={sh.name} sub title={sh.name} line={sh.line} selected={on === 3 + i} onSelect={() => setOn(3 + i)} />
        ))}
      </RowGroup>
    </RowList>
    </div>
  );
}

function ChoiceTrayDemo(): ReactElement {
  const [kind, setKind] = useState<string>("all");
  const [item, setItem] = useState<string | null>(null);
  const kinds: Readonly<Record<string, string>> = { all: companyFocus.types.all, savings: companyFocus.types.savings, funds: companyFocus.types.funds };
  const items: Readonly<Record<string, string>> = { a: g.sample.option[0], b: g.sample.option[1], c: g.sample.option[2] };
  return (
    <div className="max-w-xl">
      <ChoicePair
        parent={{ label: companyFocus.typeLabel, ids: ["all", "savings", "funds"], labels: kinds, value: kind, counts: { all: 32, savings: 15, funds: 9 }, onChange: (k) => (setKind(k), setItem(null)) }}
        child={{ label: companyFocus.productLabel, ids: kind === "all" ? [] : ["a", "b", "c"], labels: items, value: item, onChange: (id) => setItem((x) => (x === id ? null : id)), hint: companyFocus.trayHint }}
      />
    </div>
  );
}

function ChooseRowDemo(): ReactElement {
  const [on, setOn] = useState<number | null>(0);
  return (
    <RowList className="max-w-xl">
      {[0, 1, 2].map((i) => (
        <ChooseRow key={i} title={g.sample.option[i]} end={`${i + 3} ${companyFocus.units.tracks.many}`} line={g.sampleSource} chosen={on === i} dim={on !== null && on !== i && i === 2} onChoose={() => setOn((x) => (x === i ? null : i))} label={g.sample.option[i] ?? ""} link={{ to: "/kit", label: g.sample.option[i] ?? "" }} />
      ))}
    </RowList>
  );
}

/** A table wider than the room it is given, which scrolls sideways inside its card with its first column in place. */
function WideTable({ today, dense }: { readonly today: string; /** The dense table: narrower columns, the last head with a "?". */ readonly dense?: boolean }): ReactElement {
  const s = samples(today);
  const p = g.sample.products;
  const figures = ["f1", "f2", "f3", "f4", "f5", "f6"];
  const head = (k: number) => (dense === true && k === figures.length - 1 ? <span className="inline-flex items-start gap-1">{`${p.figure} ${k + 1}`}<HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} /></span> : `${p.figure} ${k + 1}`);
  return (
    <div className={dense === true ? undefined : "max-w-xl"}>
      <ProductTable
        dense={dense}
        columns={[{ id: "name", head: p.name, least: 8 }, ...figures.map((id, k) => ({ id, head: head(k), width: dense === true ? 5 : 7 }))]}
        groups={[{ key: "x", rows: [p.a, p.b, p.c].map((name, i) => ({ key: String(i), cells: [<TextLink tone="plain" to="/kit" className="font-medium">{name}</TextLink>, ...figures.map((id, k) => <Num key={id} value={{ ...s.rate, value: 0.1 * (i + k + 1) }} size="cell" />)], phone: <ProductPhoneRow>{name}</ProductPhoneRow> })) }]}
      />
    </div>
  );
}

/** The demo's items are addresses of this page (`?side=`), as a company page's are `?product=`. */
function SideNavDemo({ today }: { readonly today: string }): ReactElement {
  const [params] = useSearchParams();
  const on = params.get("side") ?? "";
  const to = (id: string) => (id ? `/kit?side=${id}` : "/kit");
  const groups = [
    { key: "", items: [{ id: "", label: g.sample.option[0], to: to("") }] },
    { key: "a", label: companyFocus.types.savings, items: [1, 2].map((i) => ({ id: String(i), label: g.sample.option[i], count: i * 7, to: to(String(i)), ...(i === 1 ? { parts: [{ id: "kit-part-a", label: g.sample.option[0] }, { id: "kit-part-b", label: g.sample.option[2] }] } : {}) })) },
  ];
  return (
    <SidePage chosen={on} summary={g.sample.option[Number(on) || 0]} more={g.sample.phoneFold.more} less={g.sample.phoneFold.less} nav={(close) => <SideNav groups={groups} current={on} ariaLabel={g.sample.option[0] ?? ""} onPick={close} />}>
      <Card>{g.sampleSource}</Card>
      <WideTable today={today} />
    </SidePage>
  );
}

function InlineSelectDemo(): ReactElement {
  const [on, setOn] = useState<string | null>(null);
  return <InlineSelect label={rulesFront.claim.question} all={rulesFront.claim.all} value={on} onChange={setOn} options={Object.entries(rulesFront.shelves).map(([id, sh]) => ({ id, name: sh.name }))} />;
}

function InlineSelectHiddenDemo(): ReactElement {
  const [per, setPer] = useState<string | null>("12");
  return <InlineSelect label={dealWords.panel.per} labelHidden value={per} onChange={setPer} options={Object.entries(dealWords.panel.perOptions).map(([id, name]) => ({ id, name }))} />;
}

function InlineSelectCurrency(): ReactElement {
  const [c, setC] = useState<string | null>("ILS");
  return <InlineSelect label={dealWords.panel.currency} labelHidden options={Object.entries(dealWords.panel.signs).map(([id, name]) => ({ id, name }))} value={c} onChange={setC} />;
}

function InlineSelectChipDemo(): ReactElement {
  const [currency, setCurrency] = useState<string | null>("USD");
  const [per, setPer] = useState<string | null>(null);
  const p = dealWords.panel;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <InlineSelect chip label={p.currency} options={Object.entries(p.signs).map(([id, name]) => ({ id, name }))} value={currency} onChange={setCurrency} />
      <InlineSelect chip label={p.per} all={p.per} options={Object.entries(p.perOptions).map(([id, name]) => ({ id, name }))} value={per} onChange={setPer} />
    </div>
  );
}

/** The pieces the fee page built for a deal and lent the kit: a figure and a month typed in place, a price against its cap, a step, and
 *  the line that adds. */
function DealDemos({ today }: { readonly today: string }): ReactElement {
  const { rate, ent } = samples(today);
  const typedRate = entered(0.25, "pct_of_trade", today, g.sampleAbout);
  const [mine, setMine] = useState<SiteValue>(typedRate);
  const [bound, setBound] = useState<SiteValue | null>(null);
  const [month, setMonth] = useState<string | null>("2027-03");
  const [added, setAdded] = useState<readonly string[]>([]);
  const items = [
    { id: "a", label: g.sample.phoneFold.chips[0], usual: true },
    { id: "b", label: g.sample.phoneFold.chips[1], usual: true },
    { id: "c", label: g.sample.phoneFold.chips[2] },
  ].filter((i) => !added.includes(i.id));
  return (
    <>
      <Demo name="FigureField" use={g.uses.FigureField}>
        <Grid>
          <State label={`entered: typed by the person, the entered ink and edge on the card's fill, no highlight behind it, ${g.states.interactive}`}>
            <FigureField value={mine} label={g.sample.percent} unit="%" words={dealWords.price.perAction.default} onCommit={(n) => setMine(entered(n, "pct_of_trade", today, g.sampleAbout))} validate={percentCheck()} />
          </State>
          <State label={`sourced: filled from a price list and left as it was, the grey line under the digits; a press on the box opens a note under it of where it is from, with the link to its source, ${g.states.interactive}`}>
            <FigureField value={rate} label={g.sample.percent} from={g.sample.from} unit="%" words={dealWords.price.per[12]} onCommit={() => undefined} />
          </State>
          <State label={`optional and not given: a dashed box; emptying a given one clears it, ${g.states.interactive}`}>
            <FigureField value={bound} label={g.sample.field} unit="₪" words={dealWords.builder.minWord} onCommit={(n) => setBound(entered(n, "nis_per_trade", today, g.sampleAbout))} onClear={() => setBound(null)} validate={nonNegativeCheck} />
          </State>
          <State label={g.states.error}>
            <FigureField value={ent} label={g.sample.field} unit="₪" onCommit={() => undefined} validate={() => g.sample.error} />
          </State>
          <State label={`inside: the words in the box after the unit, a row of a list, ${g.states.interactive}`}>
            <FigureField value={mine} label={g.sample.percent} unit="%" words={dealWords.price.perAction.default} inside onCommit={(n) => setMine(entered(n, "pct_of_trade", today, g.sampleAbout))} validate={percentCheck()} />
          </State>
          <State label="the unit a choice of its own (a bound's currency), an InlineSelect with its label hidden; not given, a dash in the dashed box">
            <FigureField value={null} label={g.sample.field} unit={<InlineSelectCurrency />} placeholder={dealWords.panel.empty} onCommit={() => undefined} onClear={() => undefined} />
          </State>
          <State label="EmptyFigure: a price's figure not given, at rest in its cell, which says what is missing under it (CaseRow's missing)" wide>
            <CaseRow when={[{ text: g.sample.cases.channels.web }]} label={g.sample.cases.open(g.sample.cases.channels.web)} onOpen={() => undefined} missing={dealWords.unpriced.line(defined(dealWords.unpriced.missing.unit, "dealWords.unpriced.missing.unit is set here"))}>
              <span>
                <EmptyFigure sign="₪" /> {dealWords.cases.parts.perUnit}
              </span>
            </CaseRow>
          </State>
        </Grid>
      </Demo>
      <Demo name="MonthField, MonthPicker" use={g.uses.MonthField}>
        <Grid>
          <State label={`a month given, the picker closed, ${g.states.interactive}: press the box, or type 3.2028 and leave it`}>
            <MonthField value={month} label={g.sample.field} onCommit={setMonth} onClear={() => setMonth(null)} />
          </State>
          <State label={g.states.empty}>
            <MonthField value={null} label={g.sample.field} onCommit={() => undefined} />
          </State>
          <State label={`the picker open with the box's month chosen; today's month, in its own year, has a quiet edge, ${g.states.interactive}`}>
            <MonthPicker label={g.sample.field} chosen={month} onPick={setMonth} />
          </State>
          <State label={`the picker open with an earliest and a latest month: the months outside them struck through, ${g.states.interactive}`}>
            <MonthPicker label={g.sample.field} chosen={month} bounds={{ earliest: "2027-02", latest: "2027-09" }} onPick={setMonth} />
          </State>
          <State label={`lead: words in the box before the month, a price that holds until it, ${g.states.interactive}`}>
            <MonthField value={month} lead={`${dealWords.price.free} ${dealWords.standing.until.trim()}`} label={g.sample.field} onCommit={setMonth} />
          </State>
        </Grid>
      </Demo>
      <Demo name="TypedPlain" use={g.uses.TypedPlain}>
        <Grid>
          <State label="the same entered figure: in its box, and as plain words in a summary beside the boxes">
            <span className="flex flex-col gap-2">
              <span>
                <Num value={typedRate} /> {dealWords.price.perAction.default}
              </span>
              <TypedPlain as="span">
                <Num value={typedRate} /> {dealWords.price.perAction.default}
              </TypedPlain>
            </span>
          </State>
        </Grid>
      </Demo>
      <Demo name="Step" use={g.uses.Step}>
        <div className="flex max-w-md flex-col gap-4">
          <Step n={1} done title={dealWords.builder.kind} value={g.sample.title} action={<Button variant="quiet" size="sm">{dealWords.builder.kindChange}</Button>} />
          <Step n={2} title={dealWords.builder.track} value={dealWords.builder.trackNone} />
          <Step n={3} title={dealWords.builder.fees}>
            <p className="text-sm text-muted-foreground">{g.sample.body}</p>
          </Step>
        </div>
      </Demo>
      <Demo name="NeedList" use={g.uses.NeedList}>
        <div className="flex max-w-sm flex-col gap-4">
          <NeedList items={[{ id: "a", text: g.sample.chip[0], state: "done" }, { id: "n", text: g.sample.needDoneNote, state: "done", note: g.sample.needDoneNoteText }, { id: "r", text: g.sample.needRange, state: "range", note: g.sample.body }, { id: "b", text: g.sample.chip[1], state: "missing", go: () => undefined }, { id: "f", text: g.sample.needFill, state: "fill", note: g.sample.body, action: <Button variant="quiet" size="sm">{g.sample.needFillGo}</Button> }, { id: "c", text: g.sample.chip[2], state: "left-out", note: g.sample.body }, { id: "d", text: g.sample.chip[3], state: "stand-in", note: g.sample.body }]} />
        </div>
      </Demo>
      <Demo name="NeedBar" use={g.uses.NeedBar}>
        <State label="the foot of a form on a phone; its button opens the list over the line" wide>
          <div className="max-w-sm">
            <NeedBar status={g.sample.title} listLabel={g.sample.other} list={<NeedList items={[{ id: "a", text: g.sample.chip[0], state: "done" }, { id: "b", text: g.sample.chip[1], state: "missing" }]} />} action={<Button variant="primary">{g.sample.title}</Button>} />
          </div>
        </State>
      </Demo>
      <Demo name="StepStrip" use={g.uses.StepStrip}>
        <State label='three steps made, and a line about what was chosen under it, in a low card (pad="strip")' wide>
          <Card pad="strip" className="max-w-3xl">
            <StepStrip
              heading={dealWords.builder.title}
              steps={[
                { id: "kind", title: dealWords.builder.kind, value: g.sample.title, action: <Button variant="quiet" size="sm" flush>{dealWords.builder.kindChange}</Button> },
                { id: "house", title: dealWords.builder.house, value: dealWords.builder.houseNone, action: <Button variant="quiet" size="sm" flush>{dealWords.builder.housePick}</Button> },
                { id: "track", title: dealWords.builder.track, value: dealWords.builder.trackNone, action: <Button variant="quiet" size="sm" flush>{dealWords.builder.trackPick}</Button> },
              ]}
            >
              <p className="text-sm text-muted-foreground">{g.sample.body}</p>
            </StepStrip>
          </Card>
        </State>
      </Demo>
      <Demo name="ShareChart" use={g.uses.ShareChart}>
        <State label={`one line: a minimum up to 10,000 and a share above it, the zones over it, the curve leaving the axis's top; ${g.states.interactive}: drag the point, or the arrow keys on it`} wide>
          <Card className="max-w-3xl">
            <ActionShareDemo />
          </Card>
        </State>
        <State label={`layers: a share at the bottom and a fixed sum above it, the crossover marked with a note; ${g.states.interactive}: point at it, drag across it to zoom`} wide>
          <Card className="max-w-3xl">
            <HeldShareDemo />
          </Card>
        </State>
      </Demo>
      <Demo name="ShareStack" use={g.uses.ShareStack}>
        <State label={`a chart with its point and its lanes on one axis, the point's line unbroken from the plot's top through the last lane; ${g.states.interactive}: drag the point, or tap a part`} wide>
          <Card className="max-w-3xl">
            <StackDemo />
          </Card>
        </State>
      </Demo>
      <Demo name="AmountLanes" use={g.uses.AmountLanes}>
        <State label={`a lane with three parts, the last too narrow for its words, a quiet lane, the reader's amount at 30,000; ${g.states.interactive}: tap a part`} wide>
          <Card className="max-w-3xl">
            <LanesDemo />
          </Card>
        </State>
        <State label={`one fee with a lane and a layer in each group (of), the reader's amount at its step's top, 100,000, where only the lower step's part is lit; ${g.states.interactive}: point at any of its lanes or layers to set them all apart`} wide>
          <Card className="max-w-3xl">
            <SplitDemo />
          </Card>
        </State>
      </Demo>
      <Demo name="RangeFields" use={g.uses.RangeFields}>
        <State label={`the range a chart opened at, and the reader's own with its reset; ${g.states.interactive}`} wide>
          <RangeDemo />
        </State>
      </Demo>
      <Demo name="PeriodTrack" use={g.uses.PeriodTrack}>
        <State label="two periods, the first today's and the second with a change; three periods, the second today's" wide>
          <div className="flex max-w-xl flex-col gap-4">
            <PeriodTrack weights={[1, PERIOD_WIDE]} current={0} />
            <PeriodTrack weights={[1, PERIOD_WIDE, PERIOD_WIDE]} current={1} />
          </div>
        </State>
      </Demo>
      <Demo name="AddLine" use={g.uses.AddLine}>
        <State label={`two usual things and a rarer one; a chip adds its thing, ${g.states.interactive}`} wide>
          <div className="flex max-w-md flex-col gap-2">
            <AddLine lead={dealWords.builder.add} items={items} onAdd={(id) => setAdded((a) => [...a, id])} />
            {added.length > 0 && (
              <Button variant="quiet" flush size="sm" className="self-start" onClick={() => setAdded([])}>
                {g.sample.hello}
              </Button>
            )}
          </div>
        </State>
      </Demo>
    </>
  );
}

function DotStripDemo({ values, rule }: { readonly values: readonly number[]; readonly rule: "band" | "note" | "long-note" }): ReactElement {
  const d = g.sample.dotStrip;
  const [picked, setPicked] = useState<string | null>(null);
  const share = (v: number): string => fmt.unsignedPct(v, 1, { isolate: false });
  const dots = values.map((v, i) => ({ id: String(i), value: v, name: d.names[i] ?? "", shown: share(v) }));
  const shown = dots.find((x) => x.id === picked);
  const note = rule === "long-note" ? d.longNote : d.note;
  return (
    <DotStrip
      dots={dots}
      max={125}
      ticks={[0, 25, 50, 75, 100, 125]}
      tick={(v) => fmt.pct(v)}
      axis={d.axis}
      rule={rule === "band" ? { kind: "band", from: 75, to: 120, words: d.band, text: d.band, help: d.help } : { kind: "note", words: note, text: note }}
      picked={picked}
      onPick={setPicked}
      reading={shown ? <>{shown.name}: <bdi>{shown.shown}</bdi> {d.after}</> : d.none}
    />
  );
}

function PeriodBarsDemo(): ReactElement {
  const [value, setValue] = useState("y1");
  const rates: readonly (number | null)[] = [null, 0.35, 2.25, 2.2, 3.15, 3.25, 3.5, 2.55];
  const names = g.sample.periods;
  const shown = [1, 2, 4, 5, 6];
  return (
    <PeriodBars
      value={value}
      onChange={setValue}
      empty={g.sample.periodNone}
      label={g.sample.periodLabel}
      chosenWord={g.sample.periodChosen}
      bars={shown.map((i) => {
        const n = defined(names[i], "i is inside names");
        const rate = i === 1 ? null : defined(rates[i], "i is inside rates");
        return { id: defined(["day", "week", "m1", "m3", "m6", "y1", "y2", "y3"][i], "i is inside [day, week, m1, m3, m6, y1, y2, y3..."), label: n, short: g.sample.periodsShort[i], tiny: g.sample.periodsTiny[i], value: rate, figure: rate === null ? undefined : fmt.number(rate), unit: "%", note: rate === null ? g.sample.periodGap : g.sample.periodNote, spoken: n };
      })}
    />
  );
}

// ---------------------------------------------------------------- a fee's cases and parts
// The entries for a fee's cases and parts (ConditionBand, PartChip, SlimFee, Toolbox, AskValues, the value menus, ReadForBand),
// with a made-up deal's words and figures: a trade fee that changes by what is bought and the track, a conversion by its size and the
// channel, and three fees with one price. Every figure is a labelled example from the gallery's sample source.

const sc = g.sample.cases;

type Unit = SiteValue["unit"];
/** A sample figure from a price list: sourced, from the gallery's sample source. */
function listed(value: number, unit: Unit, today: string): SiteValue {
  return { value, unit, source: { url: "local", title: g.sampleSource, publisher: g.sampleSource, strength: "primary" }, checked: today, effective_from: today, effective_to: null, update_rule: "provider-set", state: "sourced", about: g.sampleAbout };
}

/** One part of a sample case: its kind and icon, its first word, its figure with the figure's sign, and the words after it. */
interface Part {
  readonly id: string;
  readonly kind: Exclude<PartKind, "when">;
  readonly mark?: PartMark;
  readonly lead?: string;
  readonly n?: number;
  readonly unit?: Unit;
  readonly sign?: string;
  readonly words?: string;
  readonly text?: string;
}

interface Case {
  readonly id: string;
  readonly when: readonly CaseWord[];
  readonly slots: readonly { readonly text: string; readonly range?: boolean; readonly menu: "what" | "track" | "range" }[];
  readonly mine?: boolean;
  readonly parts: readonly Part[];
}

const pct: Pick<Part, "unit" | "sign"> = { unit: "pct_of_trade", sign: "%" };
const nis: Pick<Part, "unit" | "sign"> = { unit: "nis_per_trade", sign: "₪" };
const usd: Pick<Part, "unit" | "sign"> = { unit: "usd_per_trade", sign: "$" };
const perAction = defined(dealWords.price.perAction.default, "dealWords.price.perAction.default is set here");
const unexecuted: Part = { id: "unexecuted", kind: "rule", text: sc.unexecuted };

const TRADE: readonly Case[] = [
  { id: "ta", when: [{ text: sc.what.ta }, { text: sc.anyTrack, any: true }], slots: [{ text: sc.what.ta, menu: "what" }, { text: sc.anyTrack, menu: "track" }], parts: [{ id: "rate", kind: "charge", n: 0.4, ...pct, words: perAction }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: 10, ...nis, words: sc.toAction }] },
  { id: "mutual", when: [{ text: sc.what.mutual }, { text: sc.anyTrack, any: true }], slots: [{ text: sc.what.mutual, menu: "what" }, { text: sc.anyTrack, menu: "track" }], parts: [{ id: "sum", kind: "charge", n: 16, ...nis, words: perAction }] },
  {
    id: "us1",
    when: [{ text: sc.what.us }, { text: sc.tracks[0], mine: true }],
    slots: [{ text: sc.what.us, menu: "what" }, { text: sc.tracks[0], menu: "track" }],
    mine: true,
    parts: [{ id: "unit", kind: "charge", n: 0.03, unit: "usd_per_share", sign: "$", words: dealWords.price.perUnit }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: 8, ...usd, words: sc.toAction }, { id: "cap", kind: "bound", mark: "max", lead: dealWords.builder.maxWord, n: 2, ...pct, words: sc.capWords }, unexecuted],
  },
];
/** The tracks that are not the person's: cases like any other. */
const OTHER_TRACKS: readonly Case[] = [1, 2].map((k) => ({
  id: `us${k + 1}`,
  when: [{ text: sc.what.us }, { text: defined(sc.tracks[k], "k is inside sc.tracks") }],
  slots: [{ text: sc.what.us, menu: "what" }, { text: defined(sc.tracks[k], "k is inside sc.tracks"), menu: "track" }],
  parts: [{ id: "unit", kind: "charge", n: k === 1 ? 0.02 : 0.01, unit: "usd_per_share", sign: "$", words: dealWords.price.perUnit }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: k === 1 ? 5 : 3, ...usd, words: sc.toAction }],
}));
const LAST: Case = {
  id: "notUs",
  when: [{ text: sc.what.notUs }, { text: sc.anyTrack, any: true }],
  slots: [{ text: sc.what.notUs, menu: "what" }, { text: sc.anyTrack, menu: "track" }],
  parts: [{ id: "rate", kind: "charge", n: 0.4, ...pct, words: perAction }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: 35, words: sc.inActionCurrency }, { id: "third", kind: "charge", lead: sc.andAlso, text: sc.thirdParty, words: sc.noSum }, unexecuted],
};

/** A sample part at rest: its figure through `Num`, bare, its sign beside it. */
function Rest({ part, today }: { readonly part: Part; readonly today: string }): ReactElement {
  return (
    <PartChip kind={part.kind} mark={part.mark} lead={part.lead} figure={part.n !== undefined ? <Num value={listed(part.n, part.unit ?? "count", today)} display={fmt.number} /> : undefined} unit={part.sign} words={part.words}>
      {part.text}
    </PartChip>
  );
}

/** A sample part in edit: its figure in its box (sourced until it is typed over), the words after it. */
function Edit({ part, today, onRemove }: { readonly part: Part; readonly today: string; readonly onRemove: () => void }): ReactElement {
  const [typed, setTyped] = useState<number | null>(null);
  const value = part.n === undefined ? null : typed !== null ? entered(typed, part.unit ?? "count", today, g.sampleAbout) : listed(part.n, part.unit ?? "count", today);
  return (
    <PartEdit kind={part.kind} mark={part.mark} lead={part.lead} onRemove={onRemove}>
      {value && <FigureField value={value} label={part.lead ?? g.sample.field} from={g.sample.from} unit={part.sign} sign={part.sign} tight onCommit={setTyped} />}
      {part.text && <span>{part.text}</span>}
      {part.words && <span className="text-muted-foreground">{part.words}</span>}
    </PartEdit>
  );
}

type Menu = { readonly kind: "what" | "track" | "range" | "thing"; readonly at: HTMLElement } | null;

/** The value menus as they open from a slot, with the sample's values; `thing`, what a thing of the band's head opens. */
function MenuBody({ kind }: { readonly kind: "what" | "track" | "range" | "thing" }): ReactElement {
  const [ticked, setTicked] = useState<readonly string[]>(["us"]);
  const [name, setName] = useState<string>(sc.tracks[0]);
  const [mine, setMine] = useState(true);
  const [side, setSide] = useState<"upTo" | "over">("over");
  const [top, setTop] = useState<SiteValue>(entered(100, "usd", "2026-01-01", g.sampleAbout));
  if (kind === "what")
    return (
      <TickMenu
        title={sc.tickTitle}
        options={Object.entries(sc.what)
          .filter(([id]) => id !== "notUs")
          .map(([id, label]) => ({ id, label }))}
        ticked={ticked}
        onToggle={(id) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]))}
        other={{ onClick: () => undefined }}
      />
    );
  if (kind === "track") return <TrackMenu name={name} onName={setName} mine={mine} onMine={setMine} />;
  if (kind === "thing") return <ThingMenu title={sc.thingTitle} values={[...sc.tracks.map((text) => ({ text })), { text: sc.anyTrack, any: true }]} stop={sc.thingStop} onStop={() => undefined} after={sc.thingAfter} />;
  return (
    <RangeMenu
      title={sc.rangeTitle}
      side={side}
      onSide={setSide}
      figure={<FigureField value={top} label={sc.things.size} sign="$" wide unit={<InlineSelect chip label={sc.things.size} options={Object.entries(dealWords.panel.signs).map(([id, name]) => ({ id, name }))} value="USD" onChange={() => undefined} />} onCommit={(n) => setTop(entered(n, "usd", "2026-01-01", g.sampleAbout))} />}
      before={
        <>
          {sc.upTo} <bdi dir="ltr">100 $</bdi>
        </>
      }
    />
  );
}

/** The trade fee of the picture, live, every case shown: a tap on a row opens its case, a slot opens its menu, a part's bin removes it. */
function TradeFee({ today }: { readonly today: string }): ReactElement {
  const [open, setOpen] = useState("us1");
  const [gone, setGone] = useState<readonly string[]>([]);
  const [menu, setMenu] = useState<Menu>(null);
  const row = (c: Case): ReactElement => {
    const parts = c.parts.filter((p) => !gone.includes(`${c.id}:${p.id}`));
    if (c.id === open)
      return (
        <OpenCase
          key={c.id}
          slots={c.slots.map((sl) => (
            <CaseSlot key={sl.text} range={sl.range} open={menu?.at.textContent === sl.text} onOpen={(at) => setMenu({ kind: sl.menu, at })}>
              {sl.text}
            </CaseSlot>
          ))}
          mine={c.mine}
          onCopy={() => undefined}
          onRemove={() => undefined}
        >
          {parts.map((p) => (
            <Edit key={p.id} part={p} today={today} onRemove={() => setGone((x) => [...x, `${c.id}:${p.id}`])} />
          ))}
        </OpenCase>
      );
    return (
      <CaseRow key={c.id} when={c.when} label={sc.open(c.slots.map((sl) => sl.text).join(", "))} onOpen={() => setOpen(c.id)}>
        {parts.map((p) => (
          <Rest key={p.id} part={p} today={today} />
        ))}
      </CaseRow>
    );
  };
  return (
    <>
      <FeeBlock dot="bg-fee-trade" name={sc.trade} open tools={<RemoveButton knob label={dealWords.panel.remove} onRemove={() => undefined} />}>
        <ConditionBand
          things={[
            { id: "what", name: sc.things.what },
            { id: "track", name: sc.things.track },
          ]}
          onThing={(_id, at) => setMenu({ kind: "thing", at })}
          openThing={menu?.kind === "thing" ? "track" : null}
        >
          {TRADE.map(row)}
          {OTHER_TRACKS.map(row)}
          {row(LAST)}
        </ConditionBand>
      </FeeBlock>
      <ValueMenuSheet open={menu !== null} onClose={() => setMenu(null)} anchor={menu?.at ?? null} label={menu?.kind === "thing" ? sc.thingOpen : sc.menuOpen}>
        {menu && <MenuBody kind={menu.kind} />}
      </ValueMenuSheet>
    </>
  );
}

/** The conversion that changes by its size and the channel, at rest, its things editable in the head. */
function Conversion({ today }: { readonly today: string }): ReactElement {
  const usdFx: Pick<Part, "unit" | "sign"> = { unit: "usd", sign: "$" };
  const upTo = (n: number): CaseWord => ({ text: <>{sc.upTo} <bdi dir="ltr">{fmt.number(n)} $</bdi></>, range: true });
  const over = (n: number): CaseWord => ({ text: <>{sc.over} <bdi dir="ltr">{fmt.number(n)} $</bdi></>, range: true });
  const said = (side: string, n: number, channel: string): string => sc.open(`${side} ${fmt.number(n)} $, ${channel}`);
  const cases: { readonly id: string; readonly when: readonly CaseWord[]; readonly say: string; readonly parts: readonly Part[] }[] = [
    { id: "a", when: [upTo(10), { text: sc.anyChannel, any: true }], say: said(sc.upTo, 10, sc.anyChannel), parts: [{ id: "free", kind: "charge", text: dealWords.price.free }] },
    { id: "b", when: [upTo(100), { text: sc.anyChannel, any: true }], say: said(sc.upTo, 100, sc.anyChannel), parts: [{ id: "off", kind: "off", lead: sc.discount, n: 50, ...pct, words: sc.ofPrice }] },
    {
      id: "c",
      when: [over(100), { text: sc.channels.branch }],
      say: said(sc.over, 100, sc.channels.branch),
      parts: [{ id: "rate", kind: "charge", n: 0.19, ...pct, words: dealWords.price.perAction.fx }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: 6.8, ...usdFx, words: sc.toConversion }, { id: "max", kind: "bound", mark: "max", lead: dealWords.builder.maxWord, n: 1075, ...usdFx, words: sc.toConversion }],
    },
  ];
  return (
    <FeeBlock dot="bg-fee-fx" name={sc.fx}>
      <ConditionBand things={[{ id: "size", name: sc.things.size }, { id: "channel", name: sc.things.channel }]} onThing={() => undefined}>
        {cases.map((c) => (
          <CaseRow key={c.id} when={c.when} label={c.say} onOpen={() => undefined}>
            {c.parts.map((p) => (
              <Rest key={p.id} part={p} today={today} />
            ))}
          </CaseRow>
        ))}
      </ConditionBand>
    </FeeBlock>
  );
}

/** The three fees with one price; a tap opens one in place. */
function SlimFees({ today }: { readonly today: string }): ReactElement {
  const [open, setOpen] = useState<string | null>(null);
  const fees: { readonly id: string; readonly dot: string; readonly name: string; readonly parts: readonly Part[] }[] = [
    { id: "fx", dot: "bg-fee-fx", name: sc.fx, parts: [{ id: "rate", kind: "charge", n: 0.1, ...pct, words: dealWords.price.perAction.fx }] },
    { id: "custody", dot: "bg-fee-custody", name: sc.custody, parts: [{ id: "rate", kind: "charge", n: 0.6, unit: "pct_of_balance_per_period", sign: "%", words: dealWords.price.per[3] }, { id: "min", kind: "bound", mark: "min", lead: dealWords.builder.minWord, n: 40, unit: "nis_per_month", sign: "₪", words: dealWords.price.per[1] }] },
    { id: "fixed", dot: "bg-fee-fixed", name: sc.fixed, parts: [{ id: "sum", kind: "charge", n: 99, unit: "nis_per_month", sign: "₪", words: dealWords.price.per[1] }] },
  ];
  return (
    <div className="flex flex-col gap-2">
      {fees.map((f) => (
        <SlimFee key={f.id} dot={f.dot} name={f.name} label={sc.openFee(f.name)} open={open === f.id} onOpen={() => setOpen(f.id)}>
          {f.parts.map((p) => (open === f.id ? <Edit key={p.id} part={p} today={today} onRemove={() => undefined} /> : <Rest key={p.id} part={p} today={today} />))}
        </SlimFee>
      ))}
    </div>
  );
}

/** The toolbox's groups for a case of a trade fee; `used` are the parts the case has. */
function toolGroups(used: readonly string[], full = false): readonly ToolGroup[] {
  const u = (id: string): boolean => used.includes(id);
  const rows = dealWords.cases.byRows;
  // the things a price changes by in two rows: what is bought and where, a size or an amount
  const sizes = new Set(["action", "portfolio", "volume", "count"]);
  return [
    {
      id: "charge",
      kind: "charge",
      name: sc.groups.charge,
      parts: [
        { id: "pct", label: `% ${perAction}`, used: u("pct") },
        { id: "unit", label: `$ ${dealWords.price.perUnit}`, used: u("unit") },
        { id: "sum", label: `$ ${perAction}`, used: u("sum") },
        { id: "third", label: sc.thirdPartyPart, used: u("third") },
        { id: "free", label: dealWords.panel.forms.free ?? "", used: false },
      ],
    },
    {
      id: "off",
      kind: "off",
      name: sc.groups.off,
      parts: [
        { id: "discount", label: `${sc.discount.trim()} % ${defined(sc.ofPrice.split(",")[0], "sc.ofPrice.split(,) has a first item")}`, used: u("discount") },
        { id: "offset", label: sc.offset, used: u("offset") },
        { id: "refund", label: `${sc.refund.trim()} $`, used: u("refund") },
      ],
    },
    {
      id: "bound",
      kind: "bound",
      name: sc.groups.bound,
      parts: [
        { id: "min", label: dealWords.builder.minWord, used: u("min") },
        { id: "max", label: dealWords.builder.maxWord, used: u("max") },
        { id: "cap", label: `${dealWords.builder.maxWord} % ${sc.capWords}`, used: u("cap") },
      ],
    },
    {
      id: "when",
      kind: "when",
      name: sc.groups.when,
      parts: [
        ...Object.entries(sc.whenParts).map(([id, label]) => ({ id, label, used: u(id), off: full && !u(id), row: sizes.has(id) ? rows.size : rows.what, ...(u(id) ? { removeLabel: dealWords.cases.thingMenu.stop.replace("{thing}", label) } : {}) })),
        { id: "sale", label: sc.saleApart, used: u("sale"), row: rows.what },
      ],
      lines: [{ id: "until", label: dealWords.cases.dateLine, icon: <CalendarDays size={16} strokeWidth={1.75} /> }],
      offWhy: sc.fourth,
    },
    { id: "rule", kind: "rule", name: sc.groups.rule, parts: [{ id: "unexecuted", label: sc.unexecuted, used: u("unexecuted") }, { id: "partial", label: sc.partial, used: u("partial") }] },
  ];
}

/** The charges among the gallery's toolbox cards: each goes only on a price that charges nothing. */
const CHARGES = new Set(["pct", "unit", "sum"]);
/** The gallery's sample parts a price that charges keeps beside its charge, which "חינם" takes away with it. */
const KEPT_BESIDE = new Set(["third", "discount", "offset", "refund", "min", "max", "cap", "unexecuted", "partial"]);

/**
 * The toolbox on several cases at once: every case charges a share, has a maximum and keeps its sums in shekels or dollars, so the other
 * charges, the sale priced apart and the date line are set in each case alone, and a minimum would ask two currencies; each group says why.
 */
function severalGroups(): readonly ToolGroup[] {
  const off = dealWords.cases.casesOff;
  return toolGroups(["pct", "max", "what", "channel"]).map((gr) => {
    if (gr.kind === "charge") return { ...gr, parts: gr.parts.map((p) => ((CHARGES.has(p.id) || p.id === "free") && !(p.used === true) ? { ...p, off: true } : p)), offWhy: off.perCase };
    if (gr.kind === "bound") return { ...gr, parts: gr.parts.map((p) => (p.id === "min" ? { ...p, off: true } : p)), offWhy: off.currencies };
    if (gr.kind === "when")
      return { ...gr, parts: gr.parts.map((p) => (p.id === "sale" ? { ...p, off: true } : p)), lines: gr.lines?.map((l) => ({ ...l, off: true })), offWhy: off.perCase };
    return gr;
  });
}

/** The line that names the open case the gallery's toolbox adds to. */
const caseLine = { lead: caseWords.toolbox.target, target: sc.target };

/**
 * A tap adds a part (its card takes the ✓); a tap on "הערוץ" asks for the channels first; a tap on a thing with its ✓ takes it away. The
 * case charges per unit, so the other charges are off, the group saying why; "חינם", the one card that replaces, makes the price free, its
 * charge and its parts gone, and is then off itself while the charges are back on.
 */
function ToolboxDemo(): ReactElement {
  const [used, setUsed] = useState(["unit", "min", "cap", "what", "track", "unexecuted"]);
  const [asking, setAsking] = useState(false);
  const [channels, setChannels] = useState(["branch", "web"]);
  const ask = asking && <AskValuesDemo chosen={channels} onToggle={(id) => setChannels((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))} onDone={(add) => (setAsking(false), add && setUsed((u) => [...u, "channel"]))} />;
  const charging = [...CHARGES].some((id) => used.includes(id));
  const groups = toolGroups(used).map((gr) => {
    if (gr.kind !== "charge") return gr;
    if (charging) return { ...gr, parts: gr.parts.map((p) => (CHARGES.has(p.id) && !(p.used === true) ? { ...p, off: true } : p)), offWhy: dealWords.cases.charging };
    return { ...gr, parts: gr.parts.map((p) => (p.id === "free" ? { ...p, off: true } : p)), offWhy: dealWords.cases.allFree };
  });
  return (
    <div className="flex max-w-lg flex-col gap-4">
      {ask}
      <Toolbox addTo={caseLine} groups={groups} onAdd={(group, part) => (group === "when" && part === "channel" ? setAsking(true) : part === "free" ? setUsed((u) => u.filter((x) => !CHARGES.has(x) && !KEPT_BESIDE.has(x))) : setUsed((u) => [...u, part]))} onRemove={(_group, part) => setUsed((u) => u.filter((x) => x !== part))} />
    </div>
  );
}

/**
 * A card held while its place is picked: a slim trade fee whose price changes in January 2027, both prices taking "הנחה % מהמחיר", so a
 * tap on it holds it, the line under the toolbox's head saying so; each price then shows the discount's landing copy where it would stand,
 * after the price, as the same part with its box empty; a tap on one adds the discount there, and "ביטול", or the card again, lets it go.
 * Once one price has it, a tap adds it to the other at once; once both have it, the card has its ✓.
 */
function HoldDemo({ today }: { readonly today: string }): ReactElement {
  const [held, setHeld] = useState(false);
  const [on, setOn] = useState<readonly number[]>([]);
  const [rates, setRates] = useState<Readonly<Record<number, number>>>({});
  const w = dealWords.cases.place;
  const c = dealWords.panel.change;
  const [card] = defined(toolGroups([]).find((gr) => gr.kind === "off"), "the find over toolGroups([]) matches an item").parts;
  const label = String(defined(card, "card is set here").label);
  const january = fmt.date("2027-01");
  const prices = [
    { part: { id: "rate0", kind: "charge" as const, n: 0.05, ...pct, words: perAction }, place: `${w.price} ${w.until}${fmt.date("2026-12")}` },
    { part: { id: "rate1", kind: "charge" as const, n: 0.1, ...pct, words: perAction }, place: `${w.price} ${joinLead(w.from, january)}${january}` },
  ];
  const free = prices.map((_, k) => k).filter((k) => !on.includes(k));
  const add = (k: number): void => {
    setOn((o) => [...o, k]);
    setHeld(false);
  };
  const tap = () => (free.length === 1 ? add(defined(free[0], "free has a first item")) : free.length > 1 && setHeld(!held));
  const groups = [{ ...defined(toolGroups([]).find((gr) => gr.kind === "off"), "the find over toolGroups([]) matches an item"), parts: [{ ...defined(card, "card is set here"), used: free.length === 0 }] }];
  // the discount on price `k`, its box empty until typed; the same part, faint and out of reach, as its landing copy
  const discount = (k: number, landing?: Landing) => (
    <PartEdit kind="off" lead={sc.discount.trim()} onRemove={() => setOn((o) => o.filter((j) => j !== k))} {...(landing ? { landing } : {})}>
      <FigureField value={rates[k] === undefined ? null : entered(rates[k], "pct_of_trade", today, g.sampleAbout)} label={sc.discount.trim()} unit="%" sign="%" tight onCommit={(n) => setRates((r) => ({ ...r, [k]: n }))} />
      <span className="text-muted-foreground">{defined(sc.ofPrice.split(",")[0], "sc.ofPrice.split(,) has a first item")}</span>
    </PartEdit>
  );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <SlimFee dot="bg-fee-trade" name={sc.trade} label={sc.openFee(sc.trade)} open onOpen={() => undefined}>
        {prices.map((x, k) => (
          <div key={x.part.id} className="flex w-full flex-col gap-2">
            {k > 0 && <ChangeDivider lead={c.from} month={<MonthField value="2027-01" label={c.month} tight onCommit={() => undefined} />} removeLabel={c.remove} onRemove={() => undefined} />}
            <div className="flex min-w-0 flex-col gap-2">
              <Edit part={x.part} today={today} onRemove={() => undefined} />
              {on.includes(k) ? discount(k) : held && discount(k, { label: dealWords.cases.addHere.replace("{card}", label).replace("{place}", x.place), onAdd: () => add(k) })}
            </div>
          </div>
        ))}
      </SlimFee>
      <Toolbox addTo={null} held={held ? { part: defined(card, "card is set here").id, words: dealWords.cases.hold.price.replace("{card}", label), onCancel: () => setHeld(false) } : null} groups={groups} onAdd={tap} />
    </div>
  );
}

/** Parts dragged from the toolbox onto a case: the first case takes a part it has not got, the second takes none, so it shows nothing. */
function DragDemo({ today }: { readonly today: string }): ReactElement {
  const [used, setUsed] = useState(["unit", "min"]);
  const add = (part: string): void => setUsed((u) => [...u, part]);
  const zone = (c: Case, takes: boolean) => (
    <DropZone key={c.id} accepts={(it) => takes && !used.includes(it)} onDrop={add}>
      <CaseRow when={c.when} label={sc.open(c.slots.map((sl) => sl.text).join(", "))}>
        {c.parts.map((p) => (
          <Rest key={p.id} part={p} today={today} />
        ))}
      </CaseRow>
    </DropZone>
  );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Toolbox addTo={caseLine} groups={toolGroups(used).filter((gr) => gr.kind === "charge" || gr.kind === "bound")} onAdd={(_group, part) => add(part)} />
      <FeeBlock dot="bg-fee-trade" name={sc.trade}>
        <ConditionBand things={[{ id: "what", name: sc.things.what }]} onThing={() => undefined}>
          <div className="px-3 pt-1">
            <SharedLine lead={dealWords.cases.onceLead.replace("{any}", defined(dealWords.cases.any.what, "dealWords.cases.any.what is set here"))}>
              <span>
                {dealWords.cases.parts.min}
                {fig(20, "nis_per_trade", today)} {sc.toAction}
              </span>
            </SharedLine>
          </div>
          {zone(defined(TRADE[0], "TRADE has a first item"), true)}
          {zone(defined(TRADE[1], "1 is inside TRADE"), false)}
        </ConditionBand>
      </FeeBlock>
    </div>
  );
}

function AskValuesDemo({ chosen, onToggle, onDone }: { readonly chosen: readonly string[]; readonly onToggle: (id: string) => void; readonly onDone: (add: boolean) => void }): ReactElement {
  return (
    <AskValues
      question={sc.ask}
      options={(["branch", "phone", "web"] as const).map((id) => ({ id, label: sc.channels[id] }))}
      chosen={chosen}
      onToggle={onToggle}
      other={{ label: sc.channels.other, onClick: () => undefined }}
      note={sc.askNote}
      onAdd={() => onDone(true)}
      onCancel={() => onDone(false)}
    />
  );
}

/** A frame as wide as a phone, for the pieces drawn as a phone shows them. */
function PhoneFrame({ children }: { readonly children: ReactNode }): ReactElement {
  return <div className="w-full max-w-[390px] overflow-hidden rounded-lg border border-border">{children}</div>;
}

/** A sample figure in the cases' tables: a price list's, sourced. */
/** A sample figure written whole, its unit with it as the page writes it ("0.15%", "20 ₪"): a rate with every decimal it has. */
const fig = (n: number, unit: Unit, today: string): ReactElement => <Num value={listed(n, unit, today)} {...(unit.startsWith("pct") ? { display: fmt.pctPrinted } : {})} />;
/**
 * Custody by what is held: each case a tile, its whole price in its cell a part a line, the maximum both hold once over the band with "+
 * חלק לכל המקרים" after it, the condition heading the band; a value
 * no case names, a tile whose bare plus adds its case; the bare "+" after the tiles.
 */
function CustodyTable({ today }: { readonly today: string }): ReactElement {
  const [open, setOpen] = useState<string | null>(null);
  const cols = [
    { id: "ta", head: sc.heldValues.ta, rate: 0.15 },
    { id: "abroad", head: sc.heldValues.abroad, rate: 0.2 },
  ];
  const unnamed = { id: "makam", head: sc.what.makam, label: sc.what.makam, onOpen: () => undefined, empty: { label: dealWords.cases.addSlot.case, spoken: `${dealWords.cases.emptyPlace}${sc.what.makam}`, onAdd: () => undefined } };
  const price = (rate: number) => (
    <span className="basis-full">
      <KindDot kind="charge" />
      {fig(rate, "pct_of_balance_per_period", today)} {dealWords.price.per[3]}
    </span>
  );
  // the maximum both cases hold alike stands apart, over the band, once
  const max = (
    <span>
      <KindDot kind="bound" />
      {dealWords.cases.parts.max}
      {fig(10000, "nis", today)} {sc.perCharge}
    </span>
  );
  return (
    <FeeBlock dot="bg-fee-custody" name={sc.custody}>
      <EveryCaseParts
        label={dealWords.cases.everyCase.parts}
        cells={[{ id: "max", content: max, onRemove: () => undefined, removeLabel: dealWords.cases.lifted.binCell.replace("{where}", `${String(dealWords.cases.rowHeads.max)} · ${dealWords.cases.everyCase.where}`) }]}
        add={{ label: dealWords.cases.rowAdd.allCases, spoken: dealWords.cases.lifted.menu.addAllCases, onAdd: () => undefined }}
      />
      <ConditionBand things={[{ id: "held", name: sc.things.held }]} onThing={() => undefined}>
      <div className="px-3">
      <CaseTable
        columns={[...cols.map((c) => ({ id: c.id, head: c.head, label: sc.open(c.head), onOpen: () => setOpen(c.id), open: open === c.id })), unnamed]}
        rows={[{ id: "price", cells: cols.map((c, k) => ({ from: k, span: 1, onOpen: () => setOpen(c.id), content: price(c.rate) })) }]}
        add={{ label: dealWords.cases.addKnob.case, onAdd: () => undefined }}
        insert={() => ({ label: dealWords.cases.addKnob.case, spoken: dealWords.cases.addKnob.between.replace("{add}", defined(dealWords.cases.addKnob.value.held, "dealWords.cases.addKnob.value.held is set here")).replace("{a}", sc.heldValues.ta).replace("{b}", sc.heldValues.abroad), onAdd: () => undefined })}
      />
      </div>
      </ConditionBand>
    </FeeBlock>
  );
}

/** The question before a delete, opened by its button. */
function ConfirmAskDemo(): ReactElement {
  const [open, setOpen] = useState(false);
  const d = g.sample.list;
  return (
    <div className="flex max-w-md flex-col items-start gap-2">
      <Button variant="outline" aria-expanded={open} onClick={() => setOpen(true)}>
        {d.remove}
      </Button>
      <ConfirmAsk open={open} question={d.confirm} body={d.confirmBody} yes={d.yes} no={d.no} onYes={() => setOpen(false)} onNo={() => setOpen(false)} />
    </div>
  );
}

/**
 * Custody by the size of the portfolio, as a ladder: three steps meeting at their tops, the figures plain at rest and each top typed in
 * place while a case is open; "+ מדרגה" at the end.
 */
function LadderTable({ today, marks }: { readonly today: string; /** A host's mark on each step, by its place. */ readonly marks?: readonly string[] }): ReactElement {
  const [tops, setTops] = useState([100_000, 500_000]);
  const [open, setOpen] = useState<number | null>(null);
  const rates = [0.2, 0.15, 0.1];
  const value = (k: number) => entered(defined(tops[k], "k is inside tops"), "nis", today, g.sampleAbout);
  // at rest a step's figures are drawn as a cell's; while a case is open, the step's own top is a box typed in place, with its sign
  const top = (k: number): ReactElement =>
    open === null ? (
      <span className="whitespace-nowrap">
        <Num value={value(k)} />
      </span>
    ) : (
      <span data-lift="" className="inline-block">
        <FigureField value={value(k)} label={dealWords.cases.stepTop} unit="₪" sign="₪" tight onCommit={(n) => setTops((t) => t.map((x, j) => (j === k ? n : x)))} />
      </span>
    );
  // each head on one line where its column has the room, else wrapped inside it: "עד" with the step before's top, and the step's own top
  const line = "flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1";
  const heads = [
    <div className={line}>
      <span className="whitespace-nowrap">{dealWords.cases.upTo}</span>
      {top(0)}
    </div>,
    <div className={line}>
      <span className="whitespace-nowrap">
        {open === null ? <Num value={value(0)} display={(n) => fmt.number(n)} /> : <bdi dir="ltr">{fmt.number(defined(tops[0], "tops has a first item"))}</bdi>}
        {dealWords.cases.stepBetween}
      </span>
      {top(1)}
    </div>,
    <div className={line}>
      <span className="whitespace-nowrap">{dealWords.cases.over.trim()}</span>
      {open === null ? <span className="whitespace-nowrap"><Num value={value(1)} /></span> : <bdi dir="ltr" className="whitespace-nowrap">{fmt.nisWhole(defined(tops[1], "1 is inside tops"))}</bdi>}
    </div>,
  ];


  return (
    <FeeBlock dot="bg-fee-custody" name={sc.custody}>
      <ConditionBand things={[{ id: "size", name: sc.things.portfolio }]} onThing={() => undefined}>
      <div className="px-3">
      <CaseTable
        ladder
        columns={heads.map((h, k) => ({ id: String(k), head: h, label: sc.open(String(k + 1)), onOpen: () => setOpen((o) => (o === k ? null : k)), open: open === k, ...(marks?.[k] ? { mark: marks[k] } : {}) }))}
        rows={[{ id: "price", cells: rates.map((r, k) => ({ from: k, span: 1, onOpen: () => setOpen((o) => (o === k ? null : k)), content: <span>{fig(r, "pct_of_balance_per_period", today)} {dealWords.price.per[12]}</span> })) }]}
        add={{ label: dealWords.cases.addKnob.step, onAdd: () => undefined }}
      />
      </div>
      </ConditionBand>
    </FeeBlock>
  );
}

/**
 * The trade fee by what is bought and the channel, as a grid: under the first row's cells, its maximum and minimum as part cells over
 * both channels ("בכל ערוץ"); abroad spanning its row; a place no case holds.
 */
function TradeGrid({ today, three }: { readonly today: string; readonly three?: boolean }): ReactElement {
  const [open, setOpen] = useState<string | null>("ta-d");
  const [track, setTrack] = useState("1");
  const cell = (id: string, rate: number, more?: ReactNode) => ({ onOpen: () => setOpen(id), open: open === id, content: <span>{fig(rate, "pct_of_trade", today)} {perAction}{more}</span> });
  return (
    <FeeBlock dot="bg-fee-trade" name={sc.trade}>
      <ConditionBand things={[{ id: "what", name: sc.things.what }, { id: "channel", name: sc.things.channel }, ...(three === true ? [{ id: "track", name: sc.things.track }] : [])]} onThing={() => undefined}>
      <div className="px-3">
      <CaseGrid
        corner={{ across: sc.things.channel, down: sc.things.what }}
        above={three && <SegmentedControl fit label={sc.things.track} options={sc.tracks.slice(0, 2).map((t, k) => ({ value: String(k + 1), label: t }))} value={track} onChange={setTrack} />}
        columns={[
          { id: "web", head: sc.channels.web },
          { id: "branch", head: sc.channels.branch },
        ]}
        rows={[
          {
            id: "ta",
            head: sc.what.ta,
            cells: [{ from: 0, span: 1, ...cell("ta-d", track === "1" ? 0.5 : 0.45) }, { from: 1, span: 1, ...cell("ta-b", 0.55) }],
            lines: [
              { id: "min", cells: [{ from: 0, span: 2, onOpen: () => setOpen("ta-d"), whole: sc.anyChannel, content: <span>{dealWords.cases.parts.min}{fig(20, "nis_per_trade", today)} {sc.toAction}</span> }] },
              { id: "max", cells: [{ from: 0, span: 2, onOpen: () => setOpen("ta-d"), whole: sc.anyChannel, content: <span>{dealWords.cases.parts.max}{fig(20000, "nis_per_trade", today)} {sc.toAction}</span> }] },
            ],
          },
          { id: "makam", head: sc.what.makam, cells: [{ from: 0, span: 1, ...cell("mk-d", 0.09) }, { from: 1, span: 1, empty: { label: dealWords.cases.addSlot.case, spoken: `${dealWords.cases.emptyPlace}${sc.what.makam} · ${sc.channels.branch}`, onAdd: () => undefined } }] },
          { id: "abroad", head: sc.heldValues.abroad, cells: [{ from: 0, span: 2, ...cell("ab", 0.6), across: sc.anyChannel }] },
        ]}
        addRow={{ label: defined(dealWords.cases.addKnob.value.what, "dealWords.cases.addKnob.value.what is set here"), onAdd: () => undefined }}
        addColumn={{ label: defined(dealWords.cases.addKnob.value.channel, "dealWords.cases.addKnob.value.chan... is set here"), onAdd: () => undefined }}
      />
      </div>
      </ConditionBand>
    </FeeBlock>
  );
}

/** The same grid read as rows, as a phone shows it: a group per value of what is bought, its channels as rows. */
function TradeGroups({ today }: { readonly today: string }): ReactElement {
  const part = (rate: number): ReactElement => <PartChip kind="charge" figure={fig(rate, "pct_of_trade", today)} words={perAction} />;
  return (
    <FeeBlock dot="bg-fee-trade" name={sc.trade}>
      <ConditionBand things={[{ id: "what", name: sc.things.what }, { id: "channel", name: sc.things.channel }]} onThing={() => undefined}>
        <CaseGroup head={sc.what.ta} shared={<span>{dealWords.cases.parts.max}{fig(20000, "nis_per_trade", today)} {sc.toAction}</span>}>
          {/* the toolbox adding to this group's cases at once: each drawn open */}
          <CaseRow when={[{ text: sc.channels.web }]} label={sc.open(sc.channels.web)} onOpen={() => undefined} open>{part(0.5)}</CaseRow>
          <CaseRow when={[{ text: sc.channels.branch }]} label={sc.open(sc.channels.branch)} onOpen={() => undefined} open>{part(0.55)}</CaseRow>
        </CaseGroup>
        <CaseGroup head={sc.heldValues.abroad}>
          <CaseRow when={[{ text: sc.anyChannel, any: true }]} label={sc.open(sc.anyChannel)} onOpen={() => undefined}>{part(0.6)}</CaseRow>
        </CaseGroup>
        <div className="flex flex-col gap-1 px-3 pt-1 pb-1">
          <AddSlot add={{ label: sc.things.what, onAdd: () => undefined }} />
          <AddSlot add={{ label: sc.things.channel, onAdd: () => undefined }} />
        </div>
      </ConditionBand>
    </FeeBlock>
  );
}

/**
 * A fee open whose price changes with time: free, then from a month a sum, the divider between them. Its bin takes the change away, and
 * the divider then stands as the toolbox's line "+ התאריך" draws it, its month box empty: a month typed or picked splits the price again.
 */
function ChangeDemo({ today }: { readonly today: string }): ReactElement {
  const [month, setMonth] = useState<string | null>("2027-01");
  const c = dealWords.panel.change;
  return (
    <SlimFee dot="bg-fee-fixed" name={sc.fixed} label={sc.openFee(sc.fixed)} open onOpen={() => undefined}>
      <PartEdit kind="charge">
        <span>{dealWords.price.free}</span>
      </PartEdit>
      <ChangeDivider key={month ?? "asking"} lead={c.from} month={<MonthField value={month} label={c.month} tight waits onCommit={setMonth} />} removeLabel={c.remove} onRemove={() => setMonth(null)} />
      {month && <Edit part={{ id: "sum", kind: "charge", n: 20, unit: "nis_per_month", sign: "₪", words: dealWords.price.per[1] }} today={today} onRemove={() => undefined} />}
    </SlimFee>
  );
}

/** The same price at rest in a table's cell: the free price, the line with the month the sum starts centred on it, the sum under it. */
function ChangeRestDemo({ today }: { readonly today: string }): ReactElement {
  const from = fmt.date("2027-01");
  return (
    <div className="flex w-44 flex-col gap-1 rounded-md bg-card p-3 text-sm">
      <span>{dealWords.price.free}</span>
      <WhenRule>{`${joinLead(dealWords.cases.parts.from, from)}${from}`}</WhenRule>
      <span>
        <Num value={listed(20, "nis_per_month", today)} display={fmt.number} /> ₪ {dealWords.price.per[1]}
      </span>
    </div>
  );
}

/**
 * A conversion's grid with what lifts and stretches: a grip on each column's head and each cell, a grab strip along a cell's edge toward a
 * place no case holds (its knob in the middle), the bin while something is lifted, a cell's own bin in its corner, a row's head and the
 * condition's head taking a cell for every case they cover, and a figure edited where it is read. One price above 10 $ and above 100 $ in
 * one cell, nothing up to 10 $ until it is stretched there.
 */
function LiftDemo({ today, channels = [sc.channels.web, sc.channels.branch] }: { readonly today: string; /** The rows' heads, one row each. */ readonly channels?: readonly string[] }): ReactElement {
  const steps = [sc.liftSteps.small, sc.liftSteps.mid, sc.liftSteps.big];
  const [cols, setCols] = useState([0, 1, 2]);
  // where each row's priced cell starts: at the second step, its first a place no case holds, or stretched over that place
  const [starts, setStarts] = useState(() => channels.map(() => 1));
  const [reach, setReach] = useState<{ readonly row: number; readonly from: number } | null>(null);
  const [rate, setRate] = useState(0.0875);
  const [gone, setGone] = useState<string | null>(null);
  // the rows are a sortable list: a row's head carried among them opens the gap where the pointer stands
  const [order, setOrder] = useState(() => channels.map((_, i) => i));
  const [menuAt, setMenuAt] = useState<HTMLElement | null>(null);
  const n = cols.length;
  const lw = dealWords.cases.lifted;
  const priced = (
    <EditInPlace label={`${lw.edit}${sc.liftRate}`} field={() => <FigureField value={entered(rate, "pct_of_trade", today, g.sampleAbout)} label={sc.liftRate} unit="%" sign="%" tight onCommit={setRate} />}>
      <Num value={entered(rate, "pct_of_trade", today, g.sampleAbout)} display={fmt.pctPrinted} />
    </EditInPlace>
  );
  return (
    <FeeBlock dot="bg-fee-fx" name={sc.fx}>
      {/* the condition's head takes a cell for every case: dropped there, each row's price covers its whole row */}
      <ConditionBand
        things={[{ id: "channel", name: sc.things.channel }, { id: "size", name: sc.things.size }]}
        onThing={() => undefined}
        zone={(h) => (
          <DropZone accepts={(it) => it.startsWith("kit:cell:")} onDrop={() => setStarts((x) => x.map(() => 0))}>
            {h}
          </DropZone>
        )}
        foot={
          <DropBin
            accepts={(it) => it.startsWith("kit:col:")}
            onDrop={(it) => {
              const k = Number(it.split(":")[2]);
              setGone(steps[cols[k]!]!);
              setCols((x) => x.filter((_, i) => i !== k));
            }}
          />
        }
      >
      <div className="px-3">
      <CaseGrid
        steps
        label={sc.fx}
        corner={{ across: sc.things.size, down: sc.things.channel }}
        columns={cols.map((c, k) => ({ id: String(c), head: defined(steps[c], "c is inside steps"), grip: <Grip item={`kit:col:${k}`} label={`${lw.grip.step}${String(steps[c])}`} /> }))}
        rows={order.map((j) => {
          const head = defined(channels[j], "j is inside channels");
          const from = Math.min(defined(starts[j], "j is inside starts"), n - 1);
          const emptied = defined(starts[j], "j is inside starts") >= n;
          const shown = reach && reach.row === j ? reach.from : from;
          const knob = (
            <SpanKnob
              edge="before"
              from={shown}
              to={n - 1}
              min={0}
              max={n - 1}
              label={lw.knob}
              valueText={lw.reach.replace("{k}", String(n - shown)).replace("{n}", String(n)).replace("{things}", defined(lw.things.actionSize, "lw.things.actionSize is set here"))}
              onReach={(a, _b, done) => {
                if (!done) return setReach({ row: j, from: a });
                setReach(null);
                setStarts((x) => x.map((v, i) => (i === j ? a : v)));
              }}
            />
          );
          const pricedCell = { from, span: n - from, content: <span>{priced} {sc.liftPer}</span>, knobs: knob, lit: !!reach && reach.row === j, grip: <Grip item={`kit:cell:${j}:1`} label={lw.grip.cell} />, ...(from === 0 ? { whole: sc.anySize } : {}), onRemove: () => setStarts((x) => x.map((v, i) => (i === j ? n : v))), removeLabel: lw.binCell.replace("{where}", head) };
          const item = `kit:row:${j}`;
          return {
            id: head,
            head,
            grip: <Grip item={item} label={`${lw.grip.row}${head}`} name={lw.name.row.replace("{name}", head)} />,
            liftItem: item,
            zone: (h: ReactNode) => (
              // a row lands among the rows (a sortable list); a cell drops on the head as a plain place, its price covering the whole row
              <DropZone
                sort={(it) => (it.startsWith("kit:row:") ? { list: "kit:rows", axis: "y" } : null)}
                accepts={(it) => (it.startsWith("kit:row:") && it !== item) || it.startsWith("kit:cell:")}
                onDrop={(it) => {
                  if (it.startsWith("kit:cell:")) return setStarts((x) => x.map((v, i) => (i === j ? 0 : v)));
                  setOrder((o) => { const from = o.indexOf(Number(it.split(":")[2])); const to = o.indexOf(j); const next = o.filter((_, i) => i !== from); next.splice(to, 0, defined(o[from], "from is inside o")); return next; });
                }}
              >
                {h}
              </DropZone>
            ),
            addPart: { label: dealWords.cases.rowAdd.strip, onAdd: () => undefined },
            // a row whose cell its corner's bin took away: every place empty
            cells: [...Array.from({ length: emptied ? n : from }, (_, k) => ({ from: k, span: 1, empty: { label: dealWords.cases.addSlot.case, onAdd: () => undefined }, lit: !!reach && reach.row === j && k >= reach.from, fill: <span>{priced}% {sc.liftPer}</span> })), ...(emptied ? [] : [pricedCell])],
          };
        })}
        addColumn={{ label: dealWords.cases.addKnob.step, onAdd: () => undefined }}
        addRow={{ label: defined(dealWords.cases.addKnob.value.channel, "dealWords.cases.addKnob.value.chan... is set here"), onAdd: () => undefined }}
      />
      </div>
      </ConditionBand>
      {/* a menu of actions from any control (the row strip's parts) */}
      <AddSlot add={{ label: dealWords.cases.rowAdd.strip, expanded: Boolean(menuAt), onAdd: (at) => setMenuAt((m) => (m ? null : at)) }} />
      {menuAt && <ActionMenu actions={["min", "max", "discount"].map((row) => ({ label: defined(dealWords.cases.rowHeads[row], "row is inside dealWords.cases.rowHeads"), onPick: () => undefined }))} back={{ current: menuAt }} onClose={() => setMenuAt(null)} />}
      {gone && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground" role="status">
          {lw.step.replace("{name}", gone)}
          <Button variant="quiet" onClick={() => (setCols([0, 1, 2]), setGone(null))}>
            {sc.undo}
          </Button>
        </p>
      )}
    </FeeBlock>
  );
}

/**
 * The lift demo in a sheet: what a carry draws (the picture, a knob's frame, a grip's menu) shows on the sheet's layer, over the page. Its
 * four rows stand in a sheet too short for them, so a row carried near the sheet's foot scrolls the sheet's body to the rows out of view;
 * over them, the fees a deal can still take, which a mouse can carry.
 */
function LiftSheetDemo({ today }: { readonly today: string }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{sc.liftInSheet}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} pc="center" className="sheet-kit-lift">
        {/* fees a mouse can carry, inside the sheet: words in a modal dialog take a selection where the page's do not */}
        {open && <PaletteDemo carried />}
        {open && <LiftDemo today={today} channels={[sc.channels.web, sc.channels.branch, sc.channels.phone, sc.channels.other]} />}
      </Sheet>
    </>
  );
}

/**
 * A window the person works in (`kind="window"`, as the deal editor's popup): a field, lines to scroll, a "?" whose sheet opens over the
 * window, which stays shown behind it, dimmed, and a label whose sheet, drawn inside the window as the editor's menus are, holds a rule
 * whose sheet takes the label sheet's place over the window.
 */
function WindowSheetDemo(): ReactElement {
  const [open, setOpen] = useState(false);
  const [sum, setSum] = useState(1000);
  const id = useId();
  const w = g.sample.window;
  const lines = (from: number) => Array.from({ length: 8 }, (_, i) => <p key={from + i}>{w.line}</p>);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{w.open}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} kind="window" pc="center" height={100} labelledBy={id} className="sheet-wide">
        <h2 id={id} className="text-lg font-semibold">
          {w.title}
        </h2>
        <NumberField label={g.sample.field} unit="nis" value={sum} start={1000} isEntered={sum !== 1000} validate={() => null} onCommit={setSum} onReset={() => setSum(1000)} />
        {lines(0)}
        <p>
          {g.sample.helpText.head} <HelpMark about={g.sample.helpText.head} text={g.sample.helpText.text} />
        </p>
        <LabelSheetHost>
          <LabelRow labels={[label("follow-physical")]} />
        </LabelSheetHost>
        {lines(8)}
      </Sheet>
    </>
  );
}

/** The fees a deal can still take, while none is open; `carried`, each can also be carried with a mouse (to nowhere on the kit page). */
function PaletteDemo({ carried = false }: { readonly carried?: boolean }): ReactElement {
  const [added, setAdded] = useState<readonly string[]>([]);
  const items = [
    { id: "fx", dot: "bg-fee-fx", name: sc.fx, line: defined(dealWords.on["action:conversion"], "action:conversion is inside dealWords.on") },
    { id: "custody", dot: "bg-fee-custody", name: sc.custody, line: defined(dealWords.on.held, "dealWords.on.held is set here") },
    { id: "fixed", dot: "bg-fee-fixed", name: sc.fixed, line: defined(dealWords.on.account, "dealWords.on.account is set here"), rare: true },
  ].filter((it) => !added.includes(it.id));
  return <FeePalette title={dealWords.builder.palette} hint={dealWords.builder.paletteHint} items={items.map((it) => ({ ...it, drag: carried ? `kit:fee:${it.id}` : null }))} onAdd={(id) => setAdded((a) => [...a, id])} />;
}

function CaseDemos({ today }: { readonly today: string }): ReactElement {
  const [channels, setChannels] = useState(["branch", "web"]);
  const [mine, setMine] = useState(true);
  const [counted, setCounted] = useState(true);
  const [what, setWhat] = useState("us");
  const [track, setTrack] = useState("1");
  return (
    <>
      <Demo name="PartChip, PartEdit, KindDot" use={g.uses.PartChip}>
        <State label="at rest, slim: a price, a minimum, a percent maximum, a third party's fee with no figure, a link, a note">
          <div className="flex flex-wrap gap-1.5">
            <Rest part={TRADE[0]!.parts[0]!} today={today} />
            <Rest part={TRADE[0]!.parts[1]!} today={today} />
            <Rest part={TRADE[2]!.parts[2]!} today={today} />
            <Rest part={defined(LAST.parts[2], "2 is inside LAST.parts")} today={today} />
            <PartChip kind="off" mark="link" lead={sc.offset} />
            <Rest part={unexecuted} today={today} />
          </div>
        </State>
        <State label="in a cell: each part after a dot of its kind's colour, what is charged, a bound, what comes off, a rule">
          <p className="text-sm">
            <KindDot kind="charge" />0.3% {perAction}
            <KindDot kind="bound" after />{dealWords.builder.minWord} 39 ₪
            <KindDot kind="off" after />{sc.discount} 10%
            <KindDot kind="rule" after />{sc.unexecuted}
          </p>
        </State>
        <State label={`in edit: the full width, the figure in its box, a bin at the end; on a phone the boxes wrap and the bin stays in the corner, ${g.states.interactive}`} wide>
          <div className="flex max-w-lg flex-col gap-2" data-figures>
            {defined(TRADE[2], "2 is inside TRADE").parts.map((p) => (
              <Edit key={p.id} part={p} today={today} onRemove={() => undefined} />
            ))}
          </div>
        </State>
        <State label={`in edit, carried from its own surface (a mouse's press moved a few pixels, a finger's long press; its box keeps its own press), with no grip, its bin beside it; dropped in a case's cell, the cell's knob then stretches it across the row; ${g.states.interactive}`} wide>
          <div className="flex max-w-lg flex-col gap-2" data-figures>
            <PartEdit kind="bound" mark="min" lead={dealWords.builder.minWord} onRemove={() => undefined} lift={{ item: "kit:part:min" }}>
              <FigureField value={null} label={dealWords.builder.minWord} unit="₪" sign="₪" tight onCommit={() => undefined} />
            </PartEdit>
            <PartEdit kind="charge" lead={dealWords.panel.forms.free} lift={{ item: "kit:part:free" }} />
          </div>
        </State>
        <State label={`the landing copy of a part a held toolbox card would put on a price, over the part as a tap puts it there: no fill, no kind's colour, its bin unseen with its room kept, a dashed outline and its contents faint; ${g.states.interactive}: the outline turns solid in the action colour and the contents rise under the pointer and on the keyboard's focus, as under a carried card (the last); a tap adds it`} wide>
          <div className="flex max-w-lg flex-col gap-2">
            {[{ label: dealWords.cases.addHere.replace("{card}", dealWords.builder.minWord).replace("{place}", dealWords.cases.place.price), onAdd: () => undefined }, null, { over: true }].map((landing, n) => (
              <PartEdit key={n} kind="bound" mark="min" lead={dealWords.builder.minWord} onRemove={() => undefined} {...(landing ? { landing } : {})}>
                <FigureField value={null} label={dealWords.builder.minWord} unit="₪" sign="₪" tight onCommit={() => undefined} />
              </PartEdit>
            ))}
          </div>
        </State>
        <State label={`a card held while its place is picked: a slim fee with two prices over time, with no first line in its toolbox; ${g.states.interactive}: a tap on the discount's card holds it and each price shows the discount's landing copy where it would stand; a tap on one adds the discount there`} wide>
          <HoldDemo today={today} />
        </State>
      </Demo>
      <Demo name="ConditionHead, ConditionBand, CaseRow, CaseGroup, CaseSlot, OpenCase" use={g.uses.ConditionBand}>
        <State label={`a fee that changes by what is bought and the track: the condition as words in a column, the person's track open in place, its copy and bin as icons in its head; the fee's bin beside its name; each thing a pill with its chevron, whose menu takes it away, no bin beside it; ${g.states.interactive}: a row opens its case, a slot its menu, a part's bin removes it, the fold opens the other tracks`} wide>
          <div className="max-w-xl">
            <TradeFee today={today} />
          </div>
        </State>
        <State label="the same band in a phone's width: the condition above the parts" wide>
          <PhoneFrame>
            <TradeFee today={today} />
          </PhoneFrame>
        </State>
        <State label="a range's cases, each with the range's icon; each thing in the head a menu chip with its chevron that opens its menu" wide>
          <div className="max-w-xl">
            <Conversion today={today} />
          </div>
        </State>
      </Demo>
      <Demo name="CaseTable, CaseGrid, EveryCaseParts, SharedLine, AddSlot" use={g.uses.CaseTable}>
        <State label={`one thing: each case a column tile, its head over a line and its whole price under it, a part a line; the maximum both cases hold alike once over the band, in a cell of its own, then the quiet "+ חלק לכל המקרים", which opens the toolbox on every case; what the price changes by heading the band; a value no case names, a tile whose bare plus adds its case; a bare "+" after the tiles; ${g.states.interactive}: a tile's head or cell opens its case, its whole tile outlined`} wide>
          <div className="max-w-2xl">
            <CustodyTable today={today} />
          </div>
        </State>
        <State label={`a range as a ladder: the steps ascending, the next step starting at each top; the heads' figures plain at rest, each top a box typed in place while a case is open; "+ מדרגה" at the end of the heads asks only for a boundary; ${g.states.interactive}: a tile opens its case`} wide>
          <div className="max-w-2xl">
            <LadderTable today={today} />
          </div>
        </State>
        <State label="a host's marks on cases (CaseMark; the indices page's popup, /deal passes none): across a tile's top edge, each step of the size with the years the plan spends in it, the years never overlapping, and on a case read as a row after its words; each case it marks outlined in a hairline of the action colour (MARKED) while it is not open" wide>
          <div className="flex max-w-2xl flex-col gap-3">
            <LadderTable today={today} marks={[investWords.dealAccount.planCase([{ from: 1, to: 5 }]), investWords.dealAccount.planCase([{ from: 6, to: 10 }])]} />
            <CaseRow when={[{ text: g.sample.cases.channels.web }]} label={g.sample.cases.open(g.sample.cases.channels.web)} onOpen={() => undefined} mark={investWords.dealAccount.planCase(null)}>
              <span className="text-sm">0.05%</span>
            </CaseRow>
          </div>
        </State>
        <State label={`two things: a grid, each case a tile, the column heads plain words over a line, the corner over the row heads naming both things split by a diagonal (the columns' thing above it, toward them; the rows' under it), a soft line between the row heads only; a row's common minimum and maximum as tiles under its tiles, abroad on any channel one tile over its row, a place no case holds as a bare plus; a bare "+" at the end of the column heads adds a column, one under the row heads a row; ${g.states.interactive}: a tile opens its case, outlined`} wide>
          <div className="max-w-2xl">
            <TradeGrid today={today} />
          </div>
        </State>
        <State label={`three things: the third a switch above the grid; ${g.states.interactive}`} wide>
          <div className="max-w-2xl">
            <TradeGrid today={today} three />
          </div>
        </State>
        <State label="the grid read as rows in a phone's width: a group per value of the first thing, its cases' rows naming the second alone" wide>
          <PhoneFrame>
            <TradeGroups today={today} />
          </PhoneFrame>
        </State>
      </Demo>
      <Demo name="ChangeDivider, WhenRule" use={g.uses.ChangeDivider}>
        <State label={`a price that changes with time, open: its prices in time order, the divider with the month the later starts and its bin; ${g.states.interactive}: the bin leaves the divider as the toolbox's "+ התאריך" draws it, its month box empty, and a month splits the price again`} wide>
          <div className="max-w-xl">
            <ChangeDemo today={today} />
          </div>
        </State>
        <State label={`the landing copy of the divider the toolbox's date line would add at the foot of a side's prices, over the divider as it then asks its month: faint, outlined, its bin's room kept; ${g.states.interactive}: solid and raised under the pointer and on focus, as under a carried card (the second)`} wide>
          <div className="flex max-w-xl flex-col gap-3">
            <ChangeDivider lead={dealWords.panel.change.from} month={<MonthField value={null} label={dealWords.panel.change.month} tight waits onCommit={() => undefined} />} removeLabel={dealWords.panel.change.remove} onRemove={() => undefined} landing={{ label: dealWords.cases.addHere.replace("{card}", dealWords.cases.dateHeld).replace("{place}", dealWords.cases.place.price), onAdd: () => undefined }} />
            <ChangeDivider lead={dealWords.panel.change.from} month={<MonthField value={null} label={dealWords.panel.change.month} tight waits onCommit={() => undefined} />} removeLabel={dealWords.panel.change.remove} onRemove={() => undefined} landing={{ over: true }} />
            <ChangeDivider lead={dealWords.panel.change.from} month={<MonthField value={null} label={dealWords.panel.change.month} tight waits onCommit={() => undefined} />} removeLabel={dealWords.panel.change.remove} onRemove={() => undefined} />
          </div>
        </State>
        <State label="the same price at rest in a table's cell: the line with the month centred on it, the earlier price above and the later under it">
          <ChangeRestDemo today={today} />
        </State>
      </Demo>
      <Demo name="FeePalette" use={g.uses.FeePalette}>
        <State label={`the fees a deal can still take, each with its line; ${g.states.interactive}: a tap adds one`}>
          <div className="max-w-sm">
            <PaletteDemo />
          </div>
        </State>
      </Demo>
      <Demo name="Sheet" use={g.uses.Sheet}>
        <State label={`a window the person works in (kind="window"), ${g.states.interactive}: the "?" in it opens its sheet over the window, which stays shown behind it, dimmed and inert, with its scroll and its field; Escape, Back or the X close the sheet alone, the focus back on the "?"; the label's sheet holds a rule whose sheet takes its place, the window still behind both`}>
          <WindowSheetDemo />
        </State>
      </Demo>
      <Demo name="ConfirmAsk" use={g.uses.ConfirmAsk}>
        <State label={`${g.states.interactive}: the delete asks; on a computer a card where it stands, on a phone a sheet from the foot`} wide>
          <ConfirmAskDemo />
        </State>
      </Demo>
      <Demo name="SlimFee, FeeBlock" use={g.uses.SlimFee}>
        <State label={`fees with one price, one line each; ${g.states.interactive}: a tap opens one in place`} wide>
          <div className="max-w-xl">
            <SlimFees today={today} />
          </div>
        </State>
        <State label="a host's slot on the head (the indices page's popup; /deal passes none): what the plan charges at the head's end, or the chip and why under the head, and a line after the cases" wide>
          <div className="flex max-w-xl flex-col gap-3">
            <FeeBlock dot="bg-fee-trade" name={sc.trade} head={{ end: <span className="inline-flex items-baseline gap-1.5 text-sm text-muted-foreground">{investWords.dealAccount.onPlan}<strong className="text-base font-bold text-foreground tabular-nums">{fmt.nisWhole(-60)}</strong></span>, foot: <p className="text-sm text-muted-foreground">{investWords.dealAccount.abroad.lacks(defined(dealWords.cases.values.what.us, "dealWords.cases.values.what.us is set here"))}</p> }}>
              <span aria-hidden className="h-10 rounded-md border border-dashed border-border" />
            </FeeBlock>
            <SlimFee dot="bg-fee-fx" name={sc.fx} label={sc.fx} onOpen={() => undefined} head={{ end: <Tag>{investWords.dealAccount.offPlan}</Tag>, under: <p>{investWords.dealAccount.off["shekel-fund"]}</p> }}>
              <span className="text-sm">0.5%</span>
            </SlimFee>
          </div>
        </State>
        <State label="read-only (ReadOnly, the indices page's terms view): the same cards and cases, with nothing that opens, adds, lifts or changes them" wide>
          <div className="flex max-w-xl flex-col gap-3">
            <ReadOnly>
              <Conversion today={today} />
              <SlimFees today={today} />
            </ReadOnly>
          </div>
        </State>
        <State label={`the fee's switch in its corner (the deal's editor, on every host): alone on /deal, after the plan's figure in the indices page's popup, stacked under the switch where the card is narrow; an off fee dimmed, its plan figure held unseen; ${g.states.interactive}`} wide>
          <div className="flex max-w-xl flex-col gap-3">
            <FeeBlock dot="bg-fee-trade" name={sc.trade} head={{ counted: { on: counted, onChange: setCounted } }}>
              <span aria-hidden className="h-10 rounded-md border border-dashed border-border" />
            </FeeBlock>
            <SlimFee dot="bg-fee-custody" name={sc.custody} label={sc.custody} onOpen={() => undefined} head={{ end: <span className="inline-flex items-baseline gap-1.5 text-sm text-muted-foreground">{investWords.dealAccount.onPlan}<strong className="text-base font-bold text-foreground tabular-nums">{fmt.nisWhole(-2384)}</strong></span>, counted: { on: true, onChange: () => undefined } }}>
              <span className="text-sm">0.1%</span>
            </SlimFee>
            <SlimFee dot="bg-fee-fx" name={sc.fx} label={sc.fx} onOpen={() => undefined} head={{ end: <span aria-hidden="true" className="invisible text-sm">{investWords.dealAccount.onPlan}</span>, counted: { on: false, onChange: () => undefined } }}>
              <span className="text-sm">0.5%</span>
            </SlimFee>
            <div className="max-w-72">
              <SlimFee dot="bg-fee-custody" name={sc.custody} label={sc.custody} onOpen={() => undefined} head={{ end: <span className="inline-flex items-baseline gap-1.5 text-sm text-muted-foreground"><strong className="text-base font-bold text-foreground tabular-nums">{fmt.nisWhole(-2384)}</strong></span>, counted: { on: true, onChange: () => undefined } }}>
                <span className="text-sm">0.1%</span>
              </SlimFee>
            </div>
          </div>
        </State>
      </Demo>
      <Demo name="OnOffSwitch" use={g.uses.OnOffSwitch}>
        <State label={`on and off, the state in a word; as wide either way; ${g.states.interactive}`}>
          <div className="flex flex-col">
            <OnOffSwitch on={counted} words={caseWords.counted} onChange={setCounted} />
            <OnOffSwitch on={false} words={caseWords.counted} onChange={() => undefined} />
          </div>
        </State>
      </Demo>
      <Demo name="Toolbox" use={g.uses.Toolbox}>
        <State label={`the column on a computer: the case already has the parts with a ✓; ${g.states.interactive}: a tap adds a part, "הערוץ" asks for the channels first, a thing with its ✓ is taken away by a tap, and "חינם", the one card that replaces, makes the price free (its charge and parts gone), after which it is off and the charges are on`} wide>
          <ToolboxDemo />
        </State>
        <State label="several cases at once: the line names them all; a form, a sale priced apart and the date line are off (set in each case alone), a minimum is off where the cases keep two currencies; each group says why" wide>
          <div className="max-w-lg">
            <Toolbox addTo={{ lead: dealWords.cases.addToAll }} groups={severalGroups()} onAdd={() => undefined} />
          </div>
        </State>
        <State label="a fee that changes by three things: the fourth is off, and the group says why" wide>
          <div className="max-w-lg">
            <Toolbox addTo={caseLine} groups={toolGroups(["unit", "what", "track", "channel"], true).filter((gr) => gr.kind === "when")} onAdd={() => undefined} />
          </div>
        </State>
        <State label={`the phone's short sheet, drawn where it stands (on the page it is pinned to the foot of the screen): one group at a time, the groups a row that scrolls and fades at its end; ${g.states.interactive}`} wide>
          <PhoneFrame>
            <Toolbox sheet addTo={caseLine} groups={toolGroups(["unit", "min", "cap", "what", "track", "unexecuted"])} onAdd={() => undefined} />
          </PhoneFrame>
        </State>
        <State label="the phone's sheet while a card is held: its handle and the line that says so alone, so the places above it stay in view; it opens again as it was once the card is let go" wide>
          <PhoneFrame>
            <Toolbox sheet addTo={caseLine} held={{ part: "discount", words: dealWords.cases.hold.price.replace("{card}", `${sc.discount.trim()} % ${defined(sc.ofPrice.split(",")[0], "sc.ofPrice.split(,) has a first item")}`), onCancel: () => undefined }} groups={toolGroups(["unit"])} onAdd={() => undefined} />
          </PhoneFrame>
        </State>
      </Demo>
      <Demo name="RemoveButton" use={g.uses.RemoveButton}>
        <State label={`a bin alone, its words spoken and its tooltip; 44 px square on a phone, ${g.states.interactive}`}>
          <RemoveButton label={dealWords.panel.remove} onRemove={() => undefined} />
        </State>
        <State label="knob: a cell's own bin, drawn like its stretch knob; on the page it shows only while its cell is under a fine pointer">
          <span className="[&_[data-cell-bin]]:pointer-events-auto [&_[data-cell-bin]]:opacity-100">
            <RemoveButton knob cell label={dealWords.cases.lifted.binCell.replace("{where}", defined(dealWords.cases.rowHeads.max, "dealWords.cases.rowHeads.max is set here"))} onRemove={() => undefined} />
          </span>
        </State>
      </Demo>
      <Demo name="KnobButton" use={g.uses.KnobButton}>
        <State label={`the plus that adds (wide: a 44 px press both ways), the ✕ at a part line's end, a closed fee card's bin and duplicate; expanded while its question is open; ${g.states.interactive}`}>
          <div className="flex items-center gap-6">
            <KnobButton icon={Plus} label={dealWords.cases.addKnob.case} wide onClick={() => undefined} />
            <KnobButton icon={Plus} label={dealWords.cases.addKnob.step} wide expanded onClick={() => undefined} />
            <KnobButton icon={X} label={dealWords.cases.partOff.replace("{part}", defined(dealWords.cases.rowHeads.max, "dealWords.cases.rowHeads.max is set here"))} onClick={() => undefined} />
            <RemoveButton knob label={dealWords.panel.remove} onRemove={() => undefined} />
            <KnobButton icon={Copy} label={dealWords.cases.feeCorner.duplicate} onClick={() => undefined} />
          </div>
        </State>
      </Demo>
      <Demo name="Grip, DropBin, SpanKnob, EditInPlace" use={g.uses.Lift}>
        <State label={`${g.states.interactive}: a step's grip lifts it (a long press on a phone) and the bin shows under the grid; a knob stretches the cell over the next step or back (the arrow keys too), and on the page over a neighbour that holds its own price too, writing the cell's price over it with one undo; a tap on the figure edits it in place; the cells walk by the arrow keys, Home, End and Tab; a cell dropped on its row's head covers the whole row, on the condition's head every row; the bin in a cell's corner, under a fine pointer, takes its row's price away`} wide>
          <div className="max-w-2xl">
            <LiftDemo today={today} />
          </div>
        </State>
        <State label={`the same in a sheet, ${g.states.interactive}: the carried picture, a knob's frame and a grip's menu are drawn on the sheet's layer, over it; a row carried to the sheet's foot scrolls its body`}>
          <LiftSheetDemo today={today} />
        </State>
      </Demo>
      <Demo name="DropZone, useDragSource" use={g.uses.DropZone}>
        <State label={`on a computer, ${g.states.interactive}: drag a part from the toolbox; the first case is outlined and takes it, the second shows nothing`} wide>
          <DragDemo today={today} />
        </State>
      </Demo>
      <Demo name="AskValues" use={g.uses.AskValues}>
        <State label={`adding "by channel" to a fee with two cases, ${g.states.interactive}`} wide>
          <div className="max-w-lg">
            <AskValuesDemo chosen={channels} onToggle={(id) => setChannels((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))} onDone={() => undefined} />
          </div>
        </State>
      </Demo>
      <Demo name="TickMenu, TrackMenu, RangeMenu, ThingMenu, Switch, ValueMenuSheet" use={g.uses.ValueMenus}>
        <State label={`drawn in place; on the page each opens in ValueMenuSheet from its slot, ThingMenu from a thing of a fee's head, the fee open or not (the band above opens them), ${g.states.interactive}`} wide>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {(["what", "track", "range", "thing"] as const).map((k) => (
              <Card key={k} pad="tight" className="min-w-0 bg-popover">
                <MenuBody kind={k} />
              </Card>
            ))}
          </div>
        </State>
        <State label="Switch alone: on and off">
          <div className="flex flex-col">
            <Switch label={caseWords.menus.myTrack} checked={mine} onChange={setMine} />
            <Switch label={caseWords.menus.myTrack} checked={false} onChange={() => undefined} />
          </div>
        </State>
      </Demo>
      <Demo name="ReadForBand" use={g.uses.ReadForBand}>
        <State label={`the reading's first row, a pick for each thing the deal's fees change by, ${g.states.interactive}`} wide>
          <ReadForBand
            picks={[
              { name: sc.whatPicks, items: Object.entries(sc.what).map(([id, label]) => ({ id, label })), value: what, onSelect: setWhat },
              { name: sc.trackPicks, items: sc.tracks.map((label, k) => ({ id: String(k + 1), label })), value: track, onSelect: setTrack },
            ]}
            note={sc.readNote}
          />
        </State>
      </Demo>
    </>
  );
}


/**
 * The region map's demo: three made-up options whose costs are lines, each leaving today's amount and 100 times the monthly deposit less its
 * cost. A leads at the point, C in a stretch up each of the point's lines, and B past it, clearly first in the far corner within the axes
 * fitted to the point; along the bottom edge, with no monthly deposit, A and then C.
 */
const REGION_COSTS: Readonly<Record<string, (a: number, m: number) => number>> = { a: (a, m) => 0.08 * a + 4 * m, b: (a, m) => 2500 + 0.016 * a + 0.8 * m, c: (a, m) => 1200 + 0.04 * a + 2 * m };
const regionLeft: LeftAt = (a, m, ids) => new Map((ids ?? ["a", "b", "c"]).map((id) => [id, a + 100 * m - (REGION_COSTS[id]?.(a, m) ?? Infinity)]));
const REGION_ASK = { leftAt: regionLeft, order: ["a", "b", "c"], theta: 0.005, plan: { amount: 10_000, monthly: 200 }, reach: { amount: 500_000, monthly: 10_000 } };
const REGION_MAP = accountMap(REGION_ASK);

function RegionDemo({ today }: { readonly today: string }): ReactElement | null {
  const r = g.sample.regions;
  // a window the map is moved to, worked out here at once (on the index page, in the map's worker)
  const [moved, setMoved] = useState<WindowMap | null>(null);
  if (!REGION_MAP) return null;
  const map = REGION_MAP;
  const home = { x: [0, map.max.amount] as const, y: [0, map.max.monthly] as const };
  const shown = moved ?? { window: { amount: home.x, monthly: home.y }, bottom: map.bottom, accounts: map.accounts, field: map.field, edge: map.edge };
  const names: Readonly<Record<string, string>> = { a: r.a, b: r.b, c: r.c };
  // each option's colour by its place on the starting view, whichever a window shows
  const tones = regionTones(map.accounts.length);
  const toneOf = (id: string) => tones[map.accounts.indexOf(id)] ?? "other";
  const areas: readonly RegionArea[] = shown.accounts.map((id) => ({ id, name: names[id] ?? id, tone: toneOf(id) }));
  const best = (p: RegionPoint | null) => {
    const at = p ?? ([map.plan.amount, map.plan.monthly] as const);
    const left = [...regionLeft(at[0], at[1], null)].toSorted((x, y) => y[1] - x[1]);
    const tone = (id: string) => areas.find((x) => x.id === id)?.tone ?? "other";
    return { at, rows: left.slice(0, 2).map(([id, v], k) => ({ id, swatch: <Swatch shape="box" className={regionSwatch(tone(id))} />, label: names[id] ?? id, value: <Num value={entered(Math.round(v), "nis", today, g.sampleAbout)} display={fmt.nisWhole(v)} />, ...(k === 0 ? { wash: regionWash(tone(id)) } : {}) })) };
  };
  // a guide along each axis to its switch, else to its stretch's end nearer the point, as the index page's map draws them
  const guideOn = (axis: "amount" | "monthly"): readonly RegionGuide[] => {
    const sw = map.switches[axis];
    const st = map.stretches[axis];
    const at = sw ? sw.at : st ? (st.dir === "up" ? st.lo : st.hi) : null;
    if (at === null) return [];
    const text = sw ? fmt.nisRough(sw.at) : st ? r.between(fmt.nisRough(st.lo), fmt.nisRough(st.hi)) : "";
    return [{ axis: axis === "amount" ? "x" : "y", at, label: { text } }];
  };
  return (
    <RegionMap
      home={home}
      areas={areas}
      field={{ ...shown.field, window: { x: shown.window.amount, y: shown.window.monthly }, from: shown.bottom }}
      edge={shown.edge}
      edgeLabel={(id) => ({ text: id === null ? r.edgeSame : r.edge(names[id] ?? id) })}
      bandLabel={{ text: r.same, pair: r.samePair }}
      mark={{ at: [map.plan.amount, map.plan.monthly], label: { text: r.mark } }}
      guides={[...guideOn("amount"), ...guideOn("monthly")]}
      xTitle={r.x}
      yTitle={r.y}
      xTick={(v) => (v === 0 ? "0" : fmt.compactAxis(v))}
      yTick={(v) => (v === 0 ? "0" : fmt.compactAxis(v))}
      reading={(p) => {
        const b = best(p);
        return { head: r.point(fmt.nisWhole(b.at[0]), fmt.nisWhole(b.at[1])), rows: b.rows };
      }}
      move={{
        limits: { x: [0, map.limits.amount], y: [0, map.limits.monthly], least: { x: map.limits.least.amount, y: map.limits.least.monthly } },
        onView: (v) => setMoved(sameView(v, home) ? null : mapWindow({ ...REGION_ASK, window: { amount: v.x, monthly: v.y } })),
        homeLabel: r.home,
      }}
    />
  );
}

