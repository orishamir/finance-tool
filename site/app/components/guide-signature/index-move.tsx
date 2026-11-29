// The index guide's one chart (method F-134): the reader builds a small index, each row a name, a weight and a change, as shares or as
// goods (as the consumer price index weighs them); each row's part of the index's change is a bar from the middle line, a rise to the
// right and a fall to the left (kit `DiffBar`); under the rows, the index's change in percent, in points and its value after, from a
// starting value. The rows start at the method's worked examples, round numbers and not real data, which the card says.
import { useState } from "react";
import { indexMove } from "@finance-tool/engine";
import { buttons, ideaGuide } from "../../copy";
import { fmt } from "../../lib/format";
import { computed, type SiteValue } from "../../lib/value";
import { Button, Card, DiffBar, NumberField, percentCheck, SegmentedControl, Stat, StatRow, TextField } from "../kit";
import { IconReset } from "../icons";
import { Num } from "../provenance";
import { ToolBoundary } from "../tool-boundary";
import { SigQuestion } from "./kit";

const copy = ideaGuide.indexMove;

type Kind = "shares" | "goods";

/** The rows each kind starts at: method F-134's worked examples (weight and change, in percent), in the order of copy's names. */
const EXAMPLES: Record<Kind, readonly { weight: number; change: number }[]> = {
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
  id: string;
  name: string;
  weight: number;
  change: number;
}

const rowsOf = (kind: Kind): Row[] => EXAMPLES[kind].map((r, i) => ({ id: `${kind}-${i}`, name: copy.names[kind][i] ?? "", ...r }));

/** The share of the bar's half that the largest part fills, at least half a percent, so a small change never fills the bar alone. */
const UNIT_FLOOR = 0.5;

const weightCheck = percentCheck({ min: 0, max: 100 });
const changeCheck = percentCheck({ min: -100, max: 1000 });
const startCheck = (n: number) => (n > 0 ? null : copy.startError);

/** A row's part, the bar's label: the sign always, two decimals, as the result above it is written. */
const partText = (a: number) => fmt.signedPct(a, 2);

export function IndexMoveCard({ today }: { today: string }) {
  const [kind, setKind] = useState<Kind>("shares");
  const [rows, setRows] = useState<Row[]>(() => rowsOf("shares"));
  const [start, setStart] = useState(START);
  const reset = () => {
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

function IndexMove({ kind, rows, start, today, onKind, onRow, onStart, onReset }: { kind: Kind; rows: Row[]; start: number; today: string; onKind: (k: Kind) => void; onRow: (id: string, patch: Partial<Omit<Row, "id">>) => void; onStart: (n: number) => void; onReset: () => void }) {
  const move = indexMove(
    rows.map((r) => ({ weightPct: r.weight, changePct: r.change })),
    start,
  );
  const unit = Math.max(UNIT_FLOOR, ...move.contributions.map(Math.abs));
  const changed = start !== START || rows.some((r, i) => r.weight !== EXAMPLES[kind][i]?.weight || r.change !== EXAMPLES[kind][i]?.change || r.name !== copy.names[kind][i]);
  const result = (value: number, unitName: SiteValue["unit"], about: string) => computed(value, unitName, "F-134", {}, { today, about });
  // the weights the reader typed are taken as shares of their sum where it is not 100 (F-134), which the line under the result says
  const whole = Math.abs(move.weightSum - 100) < 1e-9;
  return (
    <>
      <SigQuestion question={copy.question} />
      <p className="text-sm text-muted-foreground max-w-measure">{copy.lead}</p>
      <SegmentedControl label={copy.kind.label} fit long options={[{ value: "shares", label: copy.kind.shares }, { value: "goods", label: copy.kind.goods }]} value={kind} onChange={onKind} />
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 text-xs text-muted-foreground">
          <span>{copy.heads.name}</span>
          <span>{copy.heads.weight}</span>
          <span>{copy.heads.change}</span>
        </div>
        {rows.map((r, i) => {
          const a = move.contributions[i] ?? 0;
          return (
            <div key={r.id} className="flex flex-col gap-1.5 border-t border-border pt-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-2">
                <TextField label={copy.fields.name} labelHidden dir="auto" value={r.name} onChange={(name) => onRow(r.id, { name })} />
                <NumberField label={`${copy.fields.weight} ${r.name}`} unit="pct" compact fit value={r.weight} start={null} isEntered={false} validate={weightCheck} onCommit={(weight) => onRow(r.id, { weight })} onReset={() => undefined} />
                <NumberField label={`${copy.fields.change} ${r.name}`} unit="pct" compact fit signed value={r.change} start={null} isEntered={false} validate={changeCheck} onCommit={(change) => onRow(r.id, { change })} onReset={() => undefined} />
              </div>
              <div className="flex items-center gap-2 min-h-6">
                {/* the bar's unit is hundredths of a percent, so a part that shows as "0.00%" draws no bar, and every other part draws one */}
                <DiffBar d={a * 100} unit={unit * 100} />
                <span className="w-16 shrink-0 text-end text-xs tabular-nums">
                  <bdi dir="ltr">{partText(a)}</bdi>
                </span>
              </div>
            </div>
          );
        })}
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
        {!whole && (
          <>
            {copy.weightSum.before}
            <bdi dir="ltr">{fmt.number(move.weightSum)}</bdi>
            {copy.weightSum.after}{" "}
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
