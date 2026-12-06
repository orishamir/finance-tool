// An index with no fund the page can price (a custom index): the receipt set aside, one request to add the fund in its place, and under it
// the two lists every index has (lists.tsx), with no ruler between them: without a fund nothing has a place on it. Nothing is chosen in
// either list, since without a fund no choice changes anything the page shows. The accounts stand by what each charges over the plan for
// the cheapest kind of fund at it (F-91 on F-63), each row saying which kind that is (once, in the list's head, where it is the same on
// every row), a standing order's price where the figure is priced on one and a purchase sold only by phone, as the receipt's account part
// says them on an index with a fund; the ones that price no kind stand after them with why. What a house's price leaves out, a standing
// order's price first, is in its terms, which the file icon beside its name opens (D106). The funds' side holds only the funds typed
// that cannot be priced, with why, then where to find a fund's fees. Once a fund is priced the page is the pair page.
import { writeClipboard } from "../../lib/edge";
import { useState, type ReactElement } from "react";
import { invest as c } from "../../copy";
import { isCustomFund } from "../../lib/custom-entries";
import { GROUP_OPTIONS, phoneOnlyValue, type BrokerCell, type FundWay, type HouseRow, type InvestView, type OptionId } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { IconCopy } from "../icons";
import { catchesOf, Num, useCatchPlace } from "../provenance";
import { Button, Card, DocLink, PickList, SourcedTag, StackedLists, Tag, TwoLists, type ListedRow } from "../kit";
import { whyNoKindAt, type WhyNone } from "./pair";
import { AccountMark, AccountName, AccountsFoot, AccountsList, SideHead, unpricedAccountRow, unpricedOrder, withDeletedLine } from "./lists";
import { figureCell, FundRowName, FundWhyWord, listName, noPriceCell } from "./fund-row";
import { AddEntryButton, FundEditMark } from "./custom-entries";
import { useDealAccounts } from "./deal-account";
import { ANCHOR } from "./receipt";
import { defined } from "@finance-tool/schema";

const n = c.noFund;

/** The funds the person typed on the index, which no account prices (a hedged one, D44). */
const typedOn = (view: InvestView): readonly FundWay[] => view.options.filter((o) => o.exists).flatMap((o) => o.funds);

/** The one thing the page asks for while it has no fund: the fund, so it can say what is left. */
export function NoFundCall({ view }: { readonly view: InvestView }): ReactElement {
  return (
    <Card pad="roomy" className="flex flex-col gap-2">
      <h3 className="font-semibold">{n.callTitle}</h3>
      <p className="text-sm text-muted-foreground max-w-measure">{n.callBody(view.index.name)}</p>
      <div className="pt-1">
        <AddEntryButton primary none={typedOn(view).length === 0} />
      </div>
    </Card>
  );
}

/** A house the page prices on the index: what its account charges for the cheapest kind of fund at it, and which kind that is. */
type PricedHouse = HouseRow & { readonly generic: BrokerCell & { readonly costN: number; readonly option: OptionId } };
const isPriced = (h: HouseRow): h is PricedHouse => h.generic?.costN !== undefined && h.generic.option !== undefined;

/** The priced accounts in the list's order: by what the account charges, then by name. */
const pricedOrder = (view: InvestView): readonly PricedHouse[] => view.houses.filter(isPriced).toSorted((a, b) => a.generic.costN - b.generic.costN || a.provider.short.localeCompare(b.provider.short, "he"));

/**
 * Why a house prices no kind of fund, over every kind its row stands for (its group's, all of them for the person's own account), in the
 * pair page's words, which open the rule the record names or each kind's reason with its document (D104, D105). A house abroad on an
 * Israeli index has no kind of its group: every kind the index has says why (Interactive Brokers' "no" on Tel Aviv).
 */
function whyNone(view: InvestView, bundle: IndicesBundle, h: HouseRow): WhyNone {
  const exist = view.options.filter((o) => o.exists);
  const mine = exist.filter((o) => h.provider.custom || (GROUP_OPTIONS[h.group] as readonly OptionId[]).includes(o.id));
  return whyNoKindAt(bundle, h.provider.id, (mine.length > 0 ? mine : exist).map((o) => ({ option: o.id, at: o.cells.find((x) => x.providerId === h.provider.id) })));
}

/**
 * Beside a priced account's name: the kind of fund its figure is for (`kind`, null where the list's head says it once), "מחיר להוראת קבע"
 * where the plan's monthly purchases are priced on the house's standing-order line (F-12, D41), and "בטלפון בלבד" where the house sells
 * that kind only by phone, which opens its words.
 */
function KindWords({ kind, standing, phone }: { readonly kind: OptionId | null; readonly standing: boolean; readonly phone: ReturnType<typeof phoneOnlyValue> }): ReactElement | null {
  if (!kind && !standing && !phone) return null;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {kind && <span className="text-xs text-muted-foreground whitespace-nowrap">{c.typeTags[kind]}</span>}
      {standing && <Tag>{c.pair.standingTag}</Tag>}
      {phone && <SourcedTag value={phone}>{c.pair.phoneTag}</SourcedTag>}
    </span>
  );
}

export function NoFundLists({ view, bundle, years, monthly, mayaHref, beside }: {
  readonly view: InvestView;
  readonly bundle: IndicesBundle;
  readonly years: number;
  /** The plan's monthly deposit: at 0 nothing is bought on a standing order. */
  readonly monthly: number;
  readonly mayaHref: string | null;
  /** From 1280 px: the two lists beside each other, as wide as beside the ruler of an index with a fund. */
  readonly beside: boolean;
}): ReactElement {
  const dealApi = useDealAccounts();
  const placeAt = useCatchPlace();
  const ok = pricedOrder(view);
  // then the ones that price no kind of fund, in the pair page's order
  const missing = unpricedOrder(
    view.houses.filter((h) => !isPriced(h)).map((h) => ({ h, told: whyNone(view, bundle, h) })),
    ({ h, told }) => ({ pricesAny: false, notSold: told.state === "notSold", short: h.provider.short }),
  );
  const snapOf = (id: string) => bundle.snapshots.find((s) => s.id === id);
  // a kind every priced account's figure is for is said once, in the list's head
  const kinds = [...new Set(ok.map((h) => h.generic.option))];
  const oneKind = kinds.length === 1 ? defined(kinds[0], "kinds has a first item") : null;

  // ---------------------------------------------------------------- the accounts
  const accountRows: readonly ListedRow[] = [
    ...ok.map((h): ListedRow => {
      const g = h.generic;
      return {
        key: h.provider.id,
        cells: (
          <>
            {/* the name keeps its line, and the words beside it go under it where the row has no room for them */}
            <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <AccountName view={view} p={h.provider} selected={false}>
                <AccountMark bundle={bundle} p={h.provider} />
              </AccountName>
              <KindWords kind={oneKind ? null : g.option} standing={Boolean(g.standing) && monthly > 0} phone={phoneOnlyValue(snapOf(h.provider.id), g.option, g.venue, h.provider.short)} />
            </span>
            {figureCell(null, g.cost && <Num animate value={g.cost} />, typeof g.cost?.value === "number" ? g.cost.value : g.costN)}
          </>
        ),
      };
    }),
    ...missing.map(({ h, told }) => unpricedAccountRow({ view, p: h.provider, told, reason: h.reason, pick: null, openDeal: dealApi?.open })),
  ];
  // each account's charge carries its own catches; one every charge carries alike is a line under the list's head (`AccountsList`)
  const place = placeAt(false);
  const accountCatches = [...ok.map((h) => (h.generic.cost ? catchesOf(place.onPage(h.generic.cost), place) : null)), ...missing.map(() => null)];

  // ---------------------------------------------------------------- the funds
  // a fund the person typed that prices nowhere keeps its row, with why
  const typed = typedOn(view);
  const fundRows: readonly ListedRow[] = typed.map((f) => {
    const mine = isCustomFund(f.rec);
    return {
      key: f.rec.id,
      countAs: f.rec.identifiers?.isin ?? f.rec.id,
      keep: true,
      muted: true,
      cells: (
        <>
          <FundRowName name={listName(view, f.name)} selected={false} ink={mine ? { kind: "typed", mark: <FundEditMark id={f.rec.id} /> } : { kind: "listed" }} />
          {noPriceCell(<FundWhyWord f={f} />)}
        </>
      ),
    };
  });

  // ---------------------------------------------------------------- the two sides
  const columns = "minmax(0,1fr) auto";
  const sides = {
    startHead: <SideHead swatch="bg-chart-by-account" title={c.lists.accounts.title} count={view.providers.length} />,
    startList: (
      <div>
        <AccountsList
          figure={c.pair.colCharges(years)}
          {...(oneKind ? { lead: <span>{c.typeTags[oneKind]}</span> } : {})}
          catches={accountCatches}
          list={{ look: "read", label: c.pair.listLabelAccounts, anchor: ANCHOR.accounts, columns, rows: withDeletedLine(accountRows, dealApi?.deleted, ok.length) }}
        />
      </div>
    ),
    startFoot: <AccountsFoot />,
    endHead: <SideHead swatch="bg-chart-by-fund" title={c.lists.funds.title} count={typed.length} />,
    endList: fundRows.length > 0 ? (
      <div>
        <PickList look="read" label={c.pair.listLabelFunds} anchor={ANCHOR.funds} columns={columns} rows={fundRows} />
      </div>
    ) : null,
    endFoot: (
      <div className="flex flex-col gap-3">
        <AddEntryButton none={typed.length === 0} />
        <FundsWhere view={view} mayaHref={mayaHref} />
      </div>
    ),
  };
  return beside ? <TwoLists {...sides} /> : <StackedLists {...sides} />;
}

/** Under the funds' side: where a fund's fees are found, and the request that the site collect funds on the index. */
function FundsWhere({ view, mayaHref }: { readonly view: InvestView; readonly mayaHref: string | null }): ReactElement {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    setCopied((await writeClipboard(c.funds.requestText(view.index.name))).ok);
  };
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <p className="text-muted-foreground max-w-measure">{n.mayaLead}</p>
      <div className="flex flex-wrap items-center gap-x-4">
        {mayaHref && <DocLink href={mayaHref}>{c.funds.maya}</DocLink>}
        <Button variant="quiet" flush gap="sm" onClick={copy}>
          <IconCopy size={14} />
          {copied ? c.funds.copied : c.funds.request}
        </Button>
      </div>
    </div>
  );
}
