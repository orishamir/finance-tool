// The share guide's one chart (method F-137): a share bought at a round example price falls by the percent the reader sets on the slider;
// three bars from zero (kit `StepBars`) show the price paid, the price after the fall and the price after a rise of the same percent, the
// last in the neutral grey of what does not bring it back. The title says the rise the fall needs to return; under the bars, that rise as
// the card's figure, with the example in words, and a line that says the numbers are an example and why the same percent returns less.
import { useState } from "react";
import { fallAndRise } from "@finance-tool/engine";
import { ideaGuide } from "../../copy";
import { fmt } from "../../lib/format";
import { computed, type SiteValue } from "../../lib/value";
import { Card, RangeField, StatTile, StepBars, linearScale, percentCheck } from "../kit";
import { Num } from "../provenance";
import { ToolBoundary } from "../tool-boundary";
import { SigQuestion } from "./kit";

const copy = ideaGuide.fallRise;

/** The price paid in the method's worked example (F-137): a round example number, not a real share's. */
const START = 100;
/** The fall the chart opens at, and the slider's range: method F-137's, 5% to 95% in steps of 5%. */
const FALL = 50;
const RANGE = { min: 5, max: 95 };
const SCALE = linearScale({ ...RANGE, step: 5 });
const fallCheck = percentCheck(RANGE);

/** A percent as the card writes it: whole from 10%, one decimal under it (5.3%), so a small rise never reads as the fall itself. */
const pctText = (v: number) => fmt.unsignedPct(v, { upTo: v >= 10 ? 0 : 1 }, { isolate: false });

export function FallRiseCard({ today }: { today: string }) {
  const [fall, setFall] = useState(FALL);
  const reset = () => setFall(FALL);
  const run = fallAndRise(fall, START);
  return (
    <Card data-wide className="flex flex-col gap-4">
      <ToolBoundary resetKey={String(fall)} onReset={reset}>
        {run && <FallRise fall={fall} run={run} today={today} onFall={setFall} onReset={reset} />}
      </ToolBoundary>
    </Card>
  );
}

function FallRise({ fall, run, today, onFall, onReset }: { fall: number; run: NonNullable<ReturnType<typeof fallAndRise>>; today: string; onFall: (n: number) => void; onReset: () => void }) {
  const result = (value: number, unit: SiteValue["unit"], about: string) => computed(value, unit, "F-137", {}, { today, about });
  const start = result(START, "nis", copy.about.start);
  const after = result(run.after, "nis", copy.about.after);
  const back = result(run.sameRiseBack, "nis", copy.about.back);
  const need = result(run.neededRisePct, "pct", copy.about.need);
  const fallText = pctText(fall);
  return (
    <>
      <SigQuestion question={`${copy.title.before} ⁦${fallText}⁩${copy.title.middle} ⁦${pctText(run.neededRisePct)}⁩ ${copy.title.after}`} />
      <RangeField label={copy.fall} unit="pct" value={fall} start={FALL} isEntered={fall !== FALL} validate={fallCheck} onCommit={onFall} onReset={onReset} scale={SCALE} inputMode="decimal" />
      <StepBars
        bars={[
          { id: "start", name: copy.bars.start, value: START, figure: <Num value={start} />, tone: "value" },
          { id: "after", name: copy.bars.after, value: run.after, figure: <Num value={after} />, tone: "value" },
          { id: "back", name: copy.bars.back, value: run.sameRiseBack, figure: <Num value={back} />, tone: "aside" },
        ]}
      />
      <dl>
        <StatTile
          size="figure"
          label={copy.need}
          note={
            <p>
              {copy.tip.bought} <Num value={start} prefix={copy.tip.at} /> {copy.tip.fell} <FallFigure text={fallText} prefix={copy.tip.at} /> {copy.tip.worth} <Num value={after} />. {copy.tip.rise} <FallFigure text={fallText} /> {copy.tip.back} <Num value={back} prefix={copy.tip.to} />.
            </p>
          }
        >
          <Num value={need} display={pctText} />
        </StatTile>
      </dl>
      <p className="text-xs text-muted-foreground max-w-measure">{copy.example}</p>
    </>
  );
}

/** The fall the reader set, as the slider's box writes it, with a one-letter prefix held to it: a figure of the reader's own, so it opens nothing. */
function FallFigure({ text, prefix }: { text: string; prefix?: string }) {
  return (
    <span className="whitespace-nowrap">
      {prefix}
      <bdi dir="ltr">{text}</bdi>
    </span>
  );
}
