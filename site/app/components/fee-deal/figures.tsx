// One figure of a fee's price, typed where it stands in the case open in place.
import { useRef, type ReactNode, type ReactElement } from "react";
import { feeDeal as copy, numbers, values as valuesCopy } from "../../copy";
import { editPrice } from "../../lib/fee-deal/edits/stage";
import { setFigure, figureOf, withFigure } from "../../lib/fee-deal/edits/price";
import { type Side } from "../../lib/fee-deal/model";
import type { Figure } from "../../lib/fee-deal/offers/figures";
import { pricesOn, SUM_MAX, type Fee, type Num } from "../../lib/fee-deal/model";
import type { CitedPlace } from "../../lib/sources";
import type { SiteValue } from "../../lib/value";
import { fromKey } from "../../lib/fee-deal/band-layout";
import type { FigureFroms } from "../../lib/fee-deal/case-words";
import { FigureField, percentCheck } from "../kit";
import { defined } from "@finance-tool/schema";

/** A sum above the largest a deal keeps is refused as it is typed: reading the deal back would drop it (model.ts). */
const amountCheck = (n: number): string | null => (n < 0 ? valuesCopy.errors.negative : n > SUM_MAX ? copy.panel.tooLarge : null);
const rateCheck = percentCheck();

/** The regulator's data a track's figures are from (data/cma): its datasets on the government's data site. */
const CMA_DATA = /^https:\/\/data\.gov\.il\/(he\/)?datasets?\/cma\//;

/**
 * Where a figure of a deal is from, in words with no full stop: a house's price list by the house's name (the figure's `own`, which a
 * house's template sets), with the document's page where the source names one; the regulator's data for a track's figure; "הזנתם" for
 * the person's own; else nothing.
 */
function fromWords(value: SiteValue): ReactNode {
  const f = copy.figureFrom;
  if (value.state === "entered") return numbers.legend.entered;
  if (value.state !== "sourced") return undefined;
  if (value.own !== undefined && value.own !== "") {
    const page = (value.source as CitedPlace).page;
    return (
      <>
        {f.list}
        {value.own}
        {page !== null && page !== undefined && page !== 0 && !Number.isNaN(page) ? (
          <>
            {f.page}
            <bdi dir="ltr">{page}</bdi>
          </>
        ) : null}
      </>
    );
  }
  return CMA_DATA.test(value.source.url) ? f.cma : undefined;
}

/**
 * Where a sourced figure of a deal is from, for the note its box opens, one sentence (`fromWords`); else nothing, and the note holds the
 * source's link alone.
 */
export function figureFrom(value: SiteValue | null): ReactNode {
  if (value?.state !== "sourced") return undefined;
  const words = fromWords(value);
  return words ? <>{words}.</> : undefined;
}

/**
 * Where each case a cell covers holds one of its figures from, where they hold it from more than one place (`FigureFroms`): the cases
 * from one place together, each named by what tells it apart (`named`), then where they hold it from ("באינטרנט ובאפליקציה: מהתעריפון של
 * …, עמ׳ 3 · בסניף: הזנתם."), for the note the figure's box opens.
 */
export function FromEach({ froms, named }: { readonly froms: FigureFroms; readonly named: (caseId: string) => string }): ReactElement {
  const groups: { readonly key: string; readonly cases: string[]; readonly value: SiteValue }[] = [];
  for (const f of froms) {
    const key = fromKey(f.value);
    const g = groups.find((x) => x.key === key);
    if (g) g.cases.push(f.case);
    else groups.push({ key, cases: [f.case], value: f.value });
  }
  return (
    <>
      {groups.map((g, k) => (
        <span key={g.key}>
          {k > 0 && copy.figureFrom.each}
          {g.cases.map(named).join(", ")}
          {copy.figureFrom.at}
          {fromWords(g.value) ?? numbers.legend.sourced}
        </span>
      ))}
      .
    </>
  );
}

/** The id of a part's box, or of the part itself (`partPlaceId`), in a fee, which the page gives the focus to (a fee just added, a part just added). */
export const partFieldId = (feeId: string, part: string): string => `part-${feeId}-${part}`;

/** A part's place in a fee's open case: the side and the price it stands on, and the part. Its boxes add their figure to it. */
export const partPlaceId = (side: Side, k: number, part: string): string => `${side}${k}-${part}`;

/** A field's sign as its box draws it: a percent, or a currency's sign. */
export const signText = (sign: "pct" | string): string => (sign === "pct" ? "%" : sign);

/**
 * The figure `figure` of price `k` on `side` of a fee's case (`caseId`; a slim fee's own price where none), in its box (`value`, null while
 * not given). A bound or a percent maximum (`optional`) may be emptied, which takes it away; not given, it is an empty box with a dash.
 * Any other figure not given (a part just added) is an empty dashed box with its unit; a given one may not be emptied: a box left empty
 * puts it back, so a price never loses its figure by a slip (the reading says a price with a figure missing as missing). `unit` replaces the sign in the
 * box (a choice of currency). The arrows step a percent by a hundredth, a sum per unit by a thousandth and any other sum by one. The box
 * accepts its unit's sign typed with the number, and Escape puts the figure back as it stood when the box took the focus, its source with
 * it. Its state is the figure's (entered, or sourced from a template, where a press on it says where it is from); what it commits becomes
 * the person's.
 */
export function PriceFigure({
  fee,
  side,
  k,
  caseId,
  figure,
  value,
  sign,
  unit,
  label,
  words,
  optional,
  id,
  from,
  onFee,
  onRevert,
}: {
  readonly fee: Fee;
  readonly side: Side;
  readonly k: number;
  readonly caseId?: string;
  readonly figure: Figure;
  readonly value: SiteValue | null;
  readonly sign: "pct" | string;
  readonly unit?: ReactNode;
  /** The spoken name: the fee and the figure. */
  readonly label: string;
  readonly words?: ReactNode;
  readonly optional?: boolean;
  readonly id?: string;
  /** Where the figure is from, in place of its own source's words (a figure a cell's cases hold from different places, `FromEach`). */
  readonly from?: ReactNode;
  readonly onFee: (fee: Fee) => void;
  /** What Esc does in place of putting this price's figure back as it stood when the box took the focus (a figure edited for several cases). */
  readonly onRevert?: () => void;
}): ReactElement {
  // the figure as it stood when the box took the focus
  const atFocus = useRef<Num | undefined>(undefined);
  const price = () => defined(pricesOn(fee, side, caseId)[k], "k is inside pricesOn(fee, side, caseId)").price;
  const set = (n: number | null): void => onFee(editPrice(fee, side, k, (p) => withFigure(p, figure, n), caseId));
  const pct = sign === "pct";
  // a price per unit is a rate's figure: a comma typed in it is a decimal point ("0,005")
  const perUnit = figure === "amount" && price().form === "perUnit";
  return (
    <FigureField
      value={value}
      label={label}
      from={from ?? figureFrom(value)}
      unit={unit ?? signText(sign)}
      sign={signText(sign)}
      onFocus={() => (atFocus.current = figureOf(price(), figure))}
      onRevert={onRevert ?? (() => onFee(editPrice(fee, side, k, (p) => setFigure(p, figure, atFocus.current), caseId)))}
      words={words}
      tight
      {...(optional === true ? { placeholder: copy.panel.empty } : {})}
      onCommit={(n) => set(n)}
      {...(optional === true ? { onClear: () => set(null) } : {})}
      {...(pct || perUnit ? { kind: "rate" as const } : {})}
      step={pct ? 0.01 : perUnit ? 0.001 : 1}
      {...(id !== undefined && id !== "" ? { id } : {})}
      validate={pct ? rateCheck : amountCheck}
    />
  );
}
