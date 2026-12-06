// The index guide's one chart (method F-134): the reader builds a small index, each row a name, a weight and a change, as shares or as
// goods (as the consumer price index weighs them); each row's part of the index's change is a bar from the middle line, a rise to the
// right and a fall to the left (kit `DiffBar`); under the rows, the index's change in percent, in points and its value after, from a
// starting value. The rows start at the method's worked examples, round numbers and not real data, which the card says.
import { useState, type ReactElement } from "react";
import { indexMove } from "@finance-tool/engine";
import { buttons, ideaGuide } from "../../copy";
import { fmt } from "../../lib/format";
import { computed, type SiteValue } from "../../lib/value";
import { Button, Card, DiffBar, NumberField, percentCheck, SegmentedControl, Stat, StatRow, TextField } from "../kit";
import { IconReset } from "../icons";
import { Num, Ruled } from "../provenance";
import { ToolBoundary } from "../tool-boundary";
import { SigQuestion } from "./kit";

const copy = ideaGuide.indexMove;

type Kind = "shares" | "goods";

/** The rows each kind starts at: method F-134's worked examples (weight and change, in percent), in the order of copy's names. */
const EXAMPLES: Readonly<Record<Kind, readonly { readonly weight: number; readonly change: number }[]>> = {
  shares: [
    { weight: 40, change: 3 },
    { weight: 30, change: -2 },
    { weight: 20, change: 5 },
    { weight: 10, change: -10 },
  ],
  goods: [
    { weight: 40, change: 3 },
    { weight: 30, change: 2 },
    { weight: 20, change: -1 },
    { weight: 10, change: 5 },
  ],
};
/** The index's starting value in the method's worked example. */
const START = 1000;

interface Row {
  readonly id: string;
  readonly name: string;
  readonly weight: number;
  readonly change: number;
}

const rowsOf = (kind: Kind): readonly Row[] => EXAMPLES[kind].map((r, i) => ({ id: `${kind}-${i}`, name: copy.names[kind][i] ?? "", ...r }));

/** The share of the bar's half that the largest part fills, at least half a percent, so a small change never fills the bar alone. */
const UNIT_FLOOR = 0.5;

const weightCheck = percentCheck({ min: 0, max: 100 });
const changeCheck = percentCheck({ min: -100, max: 1000 });
const startCheck = (n: number) => (n > 0 ? null : copy.startError);

/** A row's part, the bar's label: the sign always, two decimals, as the result above it is written. */
const partText = (a: number): string => fmt.signedPct(a, 2);

export function IndexMoveCard({ today }: { readonly today: string }): ReactElement {
  const [kind, setKind] = useState<Kind>("shares");
  const [rows, setRows] = useState<readonly Row[]>(() => rowsOf("shares"));
  const [start, setStart] = useState(START);
  const reset = (): void => {
    setRows(rowsOf(kind));
    setStart(START);
  };
  return (
    <Card data-wide className="flex flex-col gap-4">
      <ToolBoundary resetKey={JSON.stringify({ kind, rows, start })} onReset={reset} head={<SigQuestion question={copy.question} />}>
        <IndexMove
          kind={kind}
          rows={rows}
          start={start}
          today={today}
          onKind={(k) => {
            setKind(k);
            setRows(rowsOf(k));
          }}
          onRow={(id, patch) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)))}
          onStart={setStart}
          onReset={reset}
        />
      </ToolBoundary>
    </Card>
  );
}

function IndexMove({ kind, rows, start, today, onKind, onRow, onStart, onReset }: { readonly kind: Kind; readonly rows: readonly Row[]; readonly start: number; readonly today: string; readonly onKind: (k: Kind) => void; readonly onRow: (id: string, patch: Partial<Omit<Row, "id">>) => void; readonly onStart: (n: number) => void; readonly onReset: () => void }): ReactElement {
  const move = indexMove(
    rows.map((r) => ({ weightPct: r.weight, changePct: r.change })),
    start,
  );
  const unit = Math.max(UNIT_FLOOR, ...move.contributions.map(Math.abs));
  const changed = start !== START || rows.some((r, i) => r.weight !== EXAMPLES[kind][i]?.weight || r.change !== EXAMPLES[kind][i]?.change || r.name !== copy.names[kind][i]);
  const result = (value: number, unitName: SiteValue["unit"], about: string) => computed(value, unitName, "F-134", {}, { today, about });
  // the weights the reader typed are taken as shares of their sum where it is not 100 (F-134), which the line under the result says; where
  // they are all zero no part has a share, and the line asks for a weight instead
  const sum: "whole" | "shares" | "zero" = move.weightSum === 0 ? "zero" : Math.abs(move.weightSum - 100) < 1e-9 ? "whole" : "shares";
  return (
    <>
      <SigQuestion question={copy.question} />
      <p className="text-sm text-muted-foreground max-w-measure">{copy.lead}</p>
      <SegmentedControl label={copy.kind.label} fit long options={[{ value: "shares", label: copy.kind.shares }, { value: "goods", label: copy.kind.goods }]} value={kind} onChange={onKind} />
      {/* one grid for the heads and every row, each row a subgrid of it, so each head stands over its own column whatever the figures'
          widths; a field's cell is as wide as its box (w-min), so its error wraps under it instead of widening the column. In a narrow card
          the name and its head take their own line over the two boxes, which leave them no room beside them */}
      <div className="@container">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1.5">
          <span className="col-span-3 text-xs text-muted-foreground @sm:col-span-1">{copy.heads.name}</span>
          <span className="col-start-2 text-xs text-muted-foreground">{copy.heads.weight}</span>
          <span className="text-xs text-muted-foreground">{copy.heads.change}</span>
          {rows.map((r, i) => {
            const a = move.contributions[i] ?? 0;
            return (
              <div key={r.id} className="col-span-3 grid grid-cols-subgrid items-start gap-y-1.5 border-t border-border pt-2">
                <TextField label={copy.fields.name} labelHidden dir="auto" value={r.name} onChange={(name) => onRow(r.id, { name })} className="col-span-3 min-w-0 @sm:col-span-1" />
                <div className="col-start-2 w-min">
                  <NumberField label={`${copy.fields.weight} ${r.name}`} unit="pct" compact fit value={r.weight} start={null} isEntered={false} validate={weightCheck} onCommit={(weight) => onRow(r.id, { weight })} onReset={() => undefined} />
                </div>
                <div className="w-min">
                  <NumberField label={`${copy.fields.change} ${r.name}`} unit="pct" compact fit signed value={r.change} start={null} isEntered={false} validate={changeCheck} onCommit={(change) => onRow(r.id, { change })} onReset={() => undefined} />
                </div>
                <div className="col-span-3 flex min-h-6">
                  {/* the bar's unit is hundredths of a percent, so a part that shows as "0.00%" draws no bar, and every other part draws one;
                      its figure stands at the bar's outer end */}
                  <DiffBar d={a * 100} unit={unit * 100}>
                    <bdi dir="ltr">{partText(a)}</bdi>
                  </DiffBar>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="max-w-56">
        <NumberField label={copy.start} unit="index_points" value={start} start={START} isEntered={start !== START} validate={startCheck} onCommit={onStart} onReset={() => onStart(START)} />
      </div>
      <div className="border-t border-border pt-3">
        <StatRow cols={3}>
          <Stat label={copy.result.change}>
            <Num value={result(move.changePct, "pct", copy.about.change)} display={fmt.signedPct(move.changePct, 2)} />
          </Stat>
          <Stat label={copy.result.points}>
            <Num value={result(move.points, "index_points", copy.about.points)} display={fmt.signedNumber(move.points, 1)} />
          </Stat>
          <Stat label={copy.result.after}>
            <Num value={result(move.after, "index_points", copy.about.after)} display={fmt.decimals(move.after, 1)} />
          </Stat>
        </StatRow>
      </div>
      <p className="text-xs text-muted-foreground max-w-measure">
        {sum === "zero" && <>{copy.weightZero} </>}
        {sum === "shares" && (
          <>
            {copy.weightSum.before}
            <bdi dir="ltr">{fmt.number(move.weightSum)}</bdi>
            {copy.weightSum.after}{" "}
          </>
        )}
        {kind === "goods" && (
          <>
            {copy.goodsRule.before} <Ruled id="ETF-127">{copy.goodsRule.stated}</Ruled> {copy.goodsRule.after}{" "}
          </>
        )}
        {copy.example}
      </p>
      {changed && (
        <Button variant="quiet" className="-ms-2 self-start text-sm" onClick={onReset}>
          <IconReset size={16} /> {buttons.resetAll}
        </Button>
      )}
    </>
  );
}
