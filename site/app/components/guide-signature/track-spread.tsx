// The track guide's one chart (method F-135): for a chosen product and track name, a dot per track of that name across the companies at its
// stock share (F-87) in the latest month of the regulator's data (kit `DotStrip`). The title says how far apart they are; over the scale
// stands what the regulator's list sets for the name: the limits of its stock share as dashed lines, with their figures from the rule
// records, or what it sets instead where it sets none.
import { Fragment, useState, type ReactElement } from "react";
import { assertNever } from "@finance-tool/schema";
import { ideaGuide } from "../../copy";
import { fmt } from "../../lib/format";
import type { SiteValue } from "../../lib/value";
import { isSpreadName, NAME_RULES, SPREAD_NAMES, SPREAD_PRODUCTS, spreadView, type SpreadName, type SpreadProduct, type TrackSpreadData } from "../../lib/track-spread";
import { Card, ChoiceChips, DotStrip, SegmentedControl, type StripRule } from "../kit";
import { Num, Ruled } from "../provenance";

const copy = ideaGuide.trackSpread;

/** A share as the chart writes it in its title, beside a dot and in its reading line: up to one decimal, a ".0" dropped (`21.9%`, `101%`). */
const shareText = (v: number): string => fmt.unsignedPct(v, { upTo: 1 }, { isolate: false });
/** The scale's end and its marks, in percent of the money in the track. */
const MAX = 125;
const TICKS = [0, 25, 50, 75, 100, 125] as const;

/** What the list sets for a name, as the chart draws it (`NAME_RULES`): its words, with the figures of its rule's record in them. */
function ruleOf(name: SpreadName, figure: (ruleId: string, key: string) => SiteValue): StripRule {
  const r = NAME_RULES[name];
  const w: { readonly before: string; readonly to?: string; readonly stated?: string; readonly after?: string } = copy.rules[name];
  const said = (values: readonly SiteValue[]) => ({
    text: [w.before, ...values.flatMap((v, i) => [...(i > 0 && w.to !== undefined && w.to !== "" ? [w.to] : []), fmt.pct(Number(v.value))]), ...(w.after !== undefined && w.after !== "" ? [w.after] : [])].join(" "),
    words: (
      <>
        {w.before}
        {values.map((v, i) => (
          <Fragment key={i}>
            {i > 0 && w.to !== undefined && w.to !== "" ? ` ${w.to}` : ""} <Num value={v} />
          </Fragment>
        ))}
        {w.after !== undefined && w.after !== "" ? ` ${w.after}` : ""}
      </>
    ),
  });
  switch (r.kind) {
    case "range": {
      const [from, to] = [figure(r.rule, r.from), figure(r.rule, r.to)];
      const help = (
        <>
          {copy.above100.before} <Ruled id={r.help}>{copy.above100.stated}</Ruled>
          {copy.above100.after} <bdi>{copy.above100.hundred}</bdi>.
        </>
      );
      return { kind: "band", from: Number(from.value), to: Number(to.value), ...said([from, to]), help };
    }
    case "cap": {
      const to = figure(r.rule, r.to);
      return { kind: "band", from: 0, to: Number(to.value), ...said([to]) };
    }
    case "floor":
      return { kind: "note", ...said([figure(r.rule, r.min)]) };
    case "none":
      return {
        kind: "note",
        text: [w.before, w.stated, w.after].filter(Boolean).join(" "),
        words: (
          <>
            {w.before} <Ruled id={r.rule}>{w.stated}</Ruled> {w.after}
          </>
        ),
      };
    default:
      return assertNever(r);
  }
}

export function TrackSpreadCard({ data, today, figure }: { readonly data: TrackSpreadData; readonly today: string; readonly figure: (ruleId: string, key: string) => SiteValue }): ReactElement | null {
  const [productId, setProductId] = useState<SpreadProduct>(SPREAD_PRODUCTS[0]);
  const [chosenName, setChosenName] = useState<SpreadName>(SPREAD_NAMES[0]);
  const [picked, setPicked] = useState<string | null>(null);
  const product = data.products.find((p) => p.id === productId) ?? data.products[0];
  if (!product) return null;
  const names = SPREAD_NAMES.filter((n) => (product.names[n]?.length ?? 0) > 0);
  // a name the product does not have falls back to the first it has
  const name = names.includes(chosenName) ? chosenName : names[0];
  const view = name ? spreadView(product, name, today) : null;
  if (!name || !view) return null;
  const pick = (p: SpreadProduct): void => {
    setProductId(p);
    setPicked(null);
  };
  const shown = view.tracks.find((t) => t.id === picked) ?? null;
  return (
    <Card data-wide className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-balance">
        ״{copy.names[name]}״ {copy.products[product.id].plural}: <Num value={view.lowShare} prefix={copy.title.from} display={shareText(view.low.value)} /> {copy.title.to} <Num value={view.highShare} display={shareText(view.high.value)} /> {copy.title.after}
      </h2>
      <p className="text-sm text-muted-foreground">
        {view.oneEach ? (
          <>
            {copy.each.before} <Num value={view.count} /> {copy.each.after}
          </>
        ) : (
          <>
            {copy.some.before} <Num value={view.count} /> {copy.some.tracks} <Num value={view.companies} /> {copy.some.after}
          </>
        )}
      </p>
      <div className="flex flex-col gap-2">
        <SegmentedControl label={copy.productLabel} fit options={SPREAD_PRODUCTS.filter((p) => data.products.some((x) => x.id === p)).map((p) => ({ value: p, label: copy.products[p].label }))} value={product.id} onChange={pick} />
        <ChoiceChips
          ariaLabel={copy.nameLabel}
          wrap
          ids={names}
          labels={copy.names}
          value={name}
          onChange={(n) => {
            if (isSpreadName(n)) setChosenName(n);
            setPicked(null);
          }}
        />
      </div>
      <DotStrip
        key={`${product.id}|${name}`}
        dots={view.tracks.map((t) => ({ id: t.id, value: t.value, name: t.company, shown: shareText(t.value) }))}
        max={MAX}
        ticks={TICKS}
        tick={(v) => fmt.pct(v)}
        axis={copy.axis}
        rule={ruleOf(name, figure)}
        picked={picked}
        onPick={setPicked}
        reading={
          shown ? (
            <>
              <span className="font-semibold text-foreground">{shown.name}</span>: <Num value={shown.share} display={shareText(shown.value)} /> {copy.reading.after}
            </>
          ) : (
            copy.noneYet
          )
        }
      />
    </Card>
  );
}
