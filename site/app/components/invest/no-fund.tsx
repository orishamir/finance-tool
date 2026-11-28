// An index with no fund the page can price (a custom index): the receipt set aside, one request to add the fund in its place, and under it
// the two lists every index has (lists.tsx), with no ruler between them: without a fund nothing has a place on it. The accounts stand by
// what each charges over the plan for the cheapest kind of fund at it (F-91 on F-63), the ones that price no kind after them with why;
// the funds' side holds only the funds typed that cannot be priced, with why, then where to find a fund's fees. Once a fund is priced
// the page is the pair page.
import { useState } from "react";
import { invest as c } from "../../copy";
import { isCustomFund } from "../../lib/custom-entries";
import { GROUP_OPTIONS, type BrokerCell, type HouseRow, type InvestView, type OptionId } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { IconCopy } from "../icons";
import { CatchesSaid, Num, useSharedCatches } from "../provenance";
import { Button, Card, DocLink, MixedName, PickList, StackedLists, TwoLists, cx, type PickRow } from "../kit";
import { whyNoKindAt, type WhyNone } from "./pair";
import { AccountMark, AccountName, AccountsFoot, FundWhyWord, Head, SideHead, figureCell, listName, unpricedAccountRow, unpricedOrder, withDeletedLine } from "./lists";
import { AddEntryButton, FundEditMark } from "./custom-entries";
import { useDealAccounts } from "./deal-account";
import { ANCHOR } from "./receipt";

const n = c.noFund;

/** The one thing the page asks for while it has no fund: the fund, so it can say what is left. */
export function NoFundCall({ view }: { view: InvestView }) {
  return (
    <Card pad="roomy" className="flex flex-col gap-2">
      <h3 className="font-semibold">{n.callTitle}</h3>
      <p className="text-sm text-muted-foreground max-w-measure">{n.callBody(view.index.name)}</p>
      <div className="pt-1">
        <AddEntryButton primary first />
      </div>
    </Card>
  );
}

/** A house the page prices on the index: what its account charges for the cheapest kind of fund at it. */
type PricedHouse = HouseRow & { generic: BrokerCell & { costN: number } };
const isPriced = (h: HouseRow): h is PricedHouse => h.generic?.costN !== undefined;

/** The accounts in the list's order: priced ones by what the account charges, then the ones it cannot price, those not sold there last. */
function ordered(view: InvestView) {
  const ok = view.houses.filter(isPriced).sort((a, b) => a.generic.costN - b.generic.costN || a.provider.short.localeCompare(b.provider.short, "he"));
  const missing = unpricedOrder(view.houses.filter((h) => !isPriced(h)), (h) => ({ pricesAny: false, notSold: !!h.unavailable, short: h.provider.short }));
  return { ok, missing };
}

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

export function NoFundLists({ view, bundle, years, chosen, onPick, mayaHref, beside }: {
  view: InvestView;
  bundle: IndicesBundle;
  years: number;
  /** The account the person picked; else the one that charges least is the chosen row. */
  chosen: string | null;
  onPick: (id: string) => void;
  mayaHref: string | null;
  /** From 1280 px: the two lists beside each other, as wide as beside the ruler of an index with a fund. */
  beside: boolean;
}) {
  const dealApi = useDealAccounts();
  const shared = useSharedCatches();
  const { ok, missing } = ordered(view);
  const houseId = chosen && ok.some((h) => h.provider.id === chosen) ? chosen : (ok[0]?.provider.id ?? null);

  // ---------------------------------------------------------------- the accounts
  const accountRows: PickRow[] = [
    ...ok.map((h): PickRow => {
      const selected = h.provider.id === houseId;
      return {
        key: h.provider.id,
        selected,
        onSelect: () => onPick(h.provider.id),
        cells: (
          <>
            <AccountName view={view} p={h.provider} selected={selected}>
              <AccountMark bundle={bundle} p={h.provider} />
            </AccountName>
            {/* no receipt holds the chosen account's charge: its row keeps its figure */}
            {figureCell(null, h.generic.cost && <Num animate value={h.generic.cost} />, h.generic.costN)}
          </>
        ),
      };
    }),
    // nothing is chosen with an account that prices no kind of fund
    ...missing.map((h) => unpricedAccountRow({ view, p: h.provider, told: whyNone(view, bundle, h), reason: h.reason, pick: null, openDeal: dealApi?.open })),
  ];
  // a catch every account's charge carries is said once, in the list's head
  const accountCatches = shared(ok.map((h) => h.generic.cost ?? null));

  // ---------------------------------------------------------------- the funds
  // a fund the person typed that prices nowhere (a hedged one, D44) keeps its row, with why
  const typed = view.options.filter((o) => o.exists).flatMap((o) => o.funds);
  const fundRows: PickRow[] = typed.map((f) => {
    const mine = isCustomFund(f.rec);
    return {
      key: f.rec.id,
      countAs: f.rec.identifiers?.isin ?? f.rec.id,
      keep: true,
      selected: false,
      muted: true,
      disabled: true,
      onSelect: () => undefined,
      cells: (
        <>
          <span className="flex min-w-0 items-center gap-1">
            <span className={cx("min-w-0 text-sm font-medium [overflow-wrap:anywhere]", mine && "text-entered")}>
              <MixedName>{listName(view, f.name)}</MixedName>
            </span>
            {mine && <FundEditMark id={f.rec.id} />}
          </span>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            <FundWhyWord f={f} />
          </span>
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
        <CatchesSaid catches={accountCatches}>
          <PickList look="line" tone="account" label={c.pair.listLabelAccounts} anchor={ANCHOR.accounts} columns={columns} head={<Head figure={c.pair.colCharges(years)} catches={accountCatches} />} rows={withDeletedLine(accountRows, dealApi?.deleted, ok.length)} />
        </CatchesSaid>
      </div>
    ),
    startFoot: <AccountsFoot />,
    endHead: <SideHead swatch="bg-chart-by-fund" title={c.lists.funds.title} count={typed.length} />,
    endList: fundRows.length > 0 ? (
      <div>
        <PickList look="line" tone="fund" label={c.pair.listLabelFunds} anchor={ANCHOR.funds} columns={columns} rows={fundRows} />
      </div>
    ) : null,
    endFoot: (
      <div className="flex flex-col gap-3">
        <AddEntryButton first />
        <FundsWhere view={view} mayaHref={mayaHref} />
      </div>
    ),
  };
  return beside ? <TwoLists {...sides} /> : <StackedLists {...sides} />;
}

/** Under the funds' side: where a fund's fees are found, and the request that the site collect funds on the index. */
function FundsWhere({ view, mayaHref }: { view: InvestView; mayaHref: string | null }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.funds.requestText(view.index.name));
      setCopied(true);
    } catch {
      setCopied(false);
    }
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
