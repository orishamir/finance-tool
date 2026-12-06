// A company's product on its page (components/company/template.tsx): its size (on a phone the dates of its figures too), then the track
// browser's list over one company and one product in its shorter form (the designer's mock), whose heads carry the dates, the caps and the
// notes from md (a phone has them under the list; a deposit fee's cap with no column to stand over is the line over the list's), and links to the product in every company and to its guide. No kind filter (a company has one or two tracks of a kind) and no
// search (at most about twenty tracks of a product). The order is in the address (`?sort=`), read once the page is in the browser, as on
// the tracks page.
import { startTransition, useEffect, useMemo, useState, type ReactNode, type ReactElement } from "react";
import { guidePath, trackBrowserPath } from "../../lib/site-paths";
import { company as companyCopy, trackBrowser as t } from "../../copy";
import { useAddressParams } from "../../lib/hooks";
import { useAddressSort } from "../../lib/list-sort";
import { CHILD_SAVINGS, HELP_TERMS, SORT_IDS, buildProductView, defaultSort, feeRangeOf, sortInForce, sortTracks, sortableIn, trackProductIds, tracksPhrase, type SortId, type TbData, type TbGroup } from "../../lib/track-browser";
import { GoLink, HelpMark, SelectField, useFlip } from "../kit";
import { Num } from "../provenance";
import { fmt } from "../../lib/format";
import { CapLead, childFeeHelp, CompanySize, TrackList, type ProductCaps } from "./list";
import { defined } from "@finance-tool/schema";

/** As on the tracks page: the first rows at once, the rest the moment after. */
const FIRST_ROWS = 12;

export function CompanyTracks({ data, product, defaults, caps, foot }: { readonly data: TbData; /** The product shown, chosen by the page (the company template's side list). */ readonly product: string; /** The tracks a new member joins. */ readonly defaults: readonly number[]; /** The product's legal caps (its record's `fee_caps`): from md each is the caption over its fee's head. */ readonly caps: ProductCaps | null; /** The line under the list on a phone, whose rows have no heads (the caps); told whether the line above the list
   *  already says the deposit fee's cap, so the foot leaves it out. */ readonly foot: (depositCapAbove: boolean) => ReactNode }): ReactElement | null {
  const view = useMemo(() => buildProductView(data, product) ?? null, [data, product]);
  const { hydrated } = useAddressParams();
  const { chosen: sortSet, set: setSort, press } = useAddressSort(SORT_IDS, defaultSort);
  // a column sorts where it orders the product's tracks
  const sortable = useMemo(() => new Set<SortId>(view ? sortableIn(view, "company") : []), [view]);
  const sort = sortInForce(sortSet, sortable);
  const groups = useMemo<readonly TbGroup[]>(
    () =>
      (view ? [view] : []).map((v) => {
        const list = sortTracks(v.tracks, sort, "company");
        return { key: `p:${v.id}`, by: "company", title: v.name, tracks: list, total: v.tracks.length, assets: v.companies[0]?.assets ?? null, fees: feeRangeOf(list, data.today) };
      }),
    [view, sort, data.today],
  );
  const [grown, setGrown] = useState<string | null>(null);
  const limit = grown === product ? Infinity : FIRST_ROWS;
  useEffect(() => {
    if (grown !== product) startTransition(() => setGrown(product));
  }, [grown, product]);
  // another order: the rows slide to their new places
  const list = useFlip<HTMLDivElement>(hydrated ? `${product}|${sort.id}|${sort.dir}` : null);
  const pressHead = (id: SortId): void => press(id, sort, list.current);
  const feeYear = data.feeYear && typeof data.feeYear.value === "string" ? data.feeYear.value : null;
  if (!view) return null;

  // the tracks' deposit fee: a column only where they differ in it, else said once over the table (the designer's mock)
  const deposits = new Set(view.tracks.map((x) => `${String(x.deposit.value)}`));
  const oneDeposit = deposits.size === 1 ? defined(view.tracks[0], "view.tracks has a first item").deposit : null;
  const depositFigure = oneDeposit && typeof oneDeposit.value === "number" ? oneDeposit : null;
  // with no deposit column there is no caption to hold the deposit fee's cap: the line over the list says it, at every width
  const capAbove = oneDeposit && caps?.deposit ? caps.deposit : null;
  // a child-savings fee is not the fund's price (CS OQ9): said first behind the phone's "?", in the caution role
  const childHelp = view.id === CHILD_SAVINGS ? childFeeHelp(caps?.from) : null;
  // the phone's "?" holds what the heads and their "?" say from md: the fees' year, the figures' date, the direct expenses the fee column
  // leaves out (PF-10, with its card) and what the past yield is
  const phoneLead = [childHelp?.text, feeYear !== null && feeYear !== "" ? t.feeAverage(feeYear, view.dataset === "pensia-net") : null, t.dates(fmt.period(data.reportPeriod)), `${companyCopy.fees.direct.stated} ${companyCopy.fees.direct.after}`, t.pastNote].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-4">
      {/* the product's size, 8 px under the part's heading, whose section leaves 16; on a phone, whose rows have no heads, a "?" after it
          says the fees' year and the figures' date and opens the cards the heads' "?" open from md, caution on child savings (CS OQ9) */}
      <div className="flex flex-col gap-1 -mt-2">
        <p>
          <CompanySize
            count={tracksPhrase(view.tracks.length)}
            assets={view.companies[0]?.assets ?? null}
            mark={
              <span className="md:hidden">
                <HelpMark term={[HELP_TERMS.fee, HELP_TERMS.direct, HELP_TERMS.exposure, HELP_TERMS.assets]} about={t.pageHelp.about} lead={phoneLead} rules={[...(childHelp?.rules ?? []), "PF-10"]} tone={childHelp ? "caution" : undefined} />
              </span>
            }
          />
        </p>
        {/* a deposit fee every track shares has no column: said once over the table, with its cap, at every width */}
        {(depositFigure || capAbove) && (
          <p className="text-sm text-muted-foreground">
            {depositFigure ? (
              <>
                {t.depositOnce} <Num value={depositFigure} />
                {capAbove && (
                  <>
                    {"; "}
                    <CapLead from={caps?.from} /> <Num value={capAbove} />
                  </>
                )}
                .
              </>
            ) : (
              capAbove && (
                <>
                  <CapLead from={caps?.from} /> <Num value={capAbove} /> {companyCopy.fees.capDeposits}.
                </>
              )
            )}
          </p>
        )}
      </div>
      <SelectField
        className="md:hidden"
        wide
        label={t.controls.sort}
        options={SORT_IDS.filter((id) => sortable.has(id)).map((id) => ({ id, name: t.sorts[id].label }))}
        value={sort.id}
        onChange={(v) => v && setSort({ id: v as SortId, dir: 1 })}
      />
      <div ref={list} className="scroll-mt-14 lg:scroll-mt-16 flex flex-col gap-3">
        <TrackList view={view} groups={groups} by="company" sort={sort} sortable={sortable} onSort={pressHead} feeYear={feeYear} period={data.reportPeriod} limit={limit} fixed defaults={defaults} compact={oneDeposit ? "no-deposit" : "with-deposit"} caps={caps} childAge={view.id === CHILD_SAVINGS ? caps?.from : null} />
        {/* on a phone, whose rows have no heads, under the list: the fee's caps; from md they are the captions over the fee heads */}
        <div className="md:hidden flex flex-col gap-3">
          {foot(Boolean(capAbove))}
        </div>
      </div>
      {!view.noPage && (
        <p className="flex flex-wrap gap-x-6">
          {/* a self-directed (IRA) fund has a guide but no tracks page: the tracks page lists it under its regulator type */}
          {trackProductIds.includes(view.id) && <GoLink to={trackBrowserPath(view.id)}>{t.inAll(view.name)}</GoLink>}
          <GoLink to={guidePath(view.id)}>
            {t.count.whatIs} {view.name}
          </GoLink>
        </p>
      )}
    </div>
  );
}
