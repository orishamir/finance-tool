// A brand's funds (D33) as the company page's product table (design-system 11 "Lists of products"): the
// name with the fund's labels, the number as the link to the fund's own page (an ETF's on the exchange's market site, any other's on
// Maya), the index it follows, and the manager's own three fees (D31).
// Only collected records (product.md dependency 6, D33): the full list is the manager's, on Maya.
import { brands as copy, invest } from "../../copy";
import type { BrandFundRow, FundKind } from "../../lib/brands.server";
import type { SiteValue } from "../../lib/value";
import { fmt } from "../../lib/format";
import { IconDrillIn } from "../icons";
import { chipsEveryFundCarries, isChip } from "../../lib/labels";
import { FeeFigure, FundFeesHead, FundFeesPhoneHelp, LabelRow, LabelSheetHost, MixedName, ProductFigures, ProductIdLink, ProductPhoneRow, ProductTable, TextLink, type ProductColumn } from "../kit";
import type { ReactElement } from "react";

const c = copy.funds;
/** The row's fee each promotion lowers. */
const PROMOTED = { fixed_management: "fixed", variable_management: "variable", trustee: "trustee" } as const;

/** The three fees, each with its word: in the table one under the other, on the phone in one line; one the fund does not have, or one not collected, says so. */
function Fees({ f, inline }: { readonly f: BrandFundRow; readonly inline?: boolean }): ReactElement {
  const lines: readonly { readonly id: string; readonly v: SiteValue | null; readonly absent?: boolean; readonly word: string }[] = [
    { id: "fixed", v: f.fixed, word: c.feeWords.fixed },
    { id: "variable", v: f.variable, absent: f.noVariable, word: c.feeWords.variable },
    { id: "trustee", v: f.trustee, absent: f.noTrustee, word: f.noTrustee ? invest.funds.noTrusteeWord : c.feeWords.trustee },
  ];
  const items = lines.flatMap((l) => [
    { id: l.id, word: l.word, figure: <FeeFigure value={l.v} absent={l.absent} inline={inline} /> },
    // a fee lowered for a stated period, after the fee it lowers (F-121)
    ...f.promotions.filter((p) => PROMOTED[p.fee] === l.id).map((p) => ({ id: `${l.id}-promotion`, word: invest.funds.promotionWord(fmt.date(p.until)), figure: <FeeFigure value={p.value} inline={inline} /> })),
  ]);
  return <ProductFigures items={items} inline={inline} />;
}

/** The fund's number, as the link to its own page (`BrandFundRow.page`). */
function NumberLink({ f }: { readonly f: BrandFundRow }): ReactElement | null {
  return f.number !== null && f.number !== "" ? <ProductIdLink id={f.number} href={f.page?.href ?? null} label={f.page ? c.pageLink[f.page.site](f.number) : f.number} /> : null;
}

/** What the fund follows: the index's name (a link inside the site: the chevron), or a money-market fund's kind. */
function Follows({ f, phone }: { readonly f: BrandFundRow; readonly phone?: boolean }): ReactElement | null {
  if (!f.follows) return null;
  return (
    // a line high, with a 44 px tap area (tap-area), so the row keeps its height
    <TextLink to={f.follows.href} className="tap-area inline-flex items-center gap-0.5 whitespace-nowrap self-start">
      {phone && f.follows.kind === "index" && <span className="text-muted-foreground">{c.indexWord}&nbsp;</span>}
      <MixedName>{f.follows.name}</MixedName>
      <IconDrillIn size={16} />
    </TextLink>
  );
}

export function BrandFundList({ funds, kind }: { readonly funds: readonly BrandFundRow[]; readonly kind: FundKind }): ReactElement {
  const followsHead = kind === "money-market" ? c.columns.kind : c.columns.index;
  const columns: readonly ProductColumn[] = [
    // at least as wide as the widest label chip, which does not wrap: "חשיפה לדולר ולמטבעות נוספים" with its icon and the cell's padding, 13.92 rem
    { id: "name", head: c.columns.name, least: 14 },
    { id: "number", head: c.columns.number, width: 7.5 },
    ...(funds.some((f) => f.follows) ? [{ id: "follows", head: followsHead, width: 12 }] : []),
    { id: "fees", head: <FundFeesHead />, width: 12 },
  ];
  const withFollows = columns.some((col) => col.id === "follows");
  // the index page's rules: a label it says as no chip is none here (`isChip`), and a chip of the tax inside a fund that every fund in the
  // table carries alike is one line under it, on no row (`chipsEveryFundCarries`)
  const chips = (f: BrandFundRow) => f.labels.filter(isChip);
  const shared = chipsEveryFundCarries(funds.map(chips));
  const own = (f: BrandFundRow) => chips(f).filter((l) => !shared.some((x) => x.id === l.id));
  return (
    <LabelSheetHost>
      <FundFeesPhoneHelp />
      <ProductTable
        columns={columns}
        groups={funds.map((f) => ({
          key: f.id,
          rows: [
            {
              key: f.id,
              phone: (
                <ProductPhoneRow stacked>
                  <span className="font-medium">
                    <MixedName>{f.name}</MixedName>
                  </span>
                  {f.number && (
                    <span className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                      {c.numberWord} <NumberLink f={f} />
                    </span>
                  )}
                  <Follows f={f} phone />
                  <LabelRow labels={own(f)} className="pt-0.5" />
                  <span className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                    {c.phoneFees} <Fees f={f} inline />
                  </span>
                </ProductPhoneRow>
              ),
              cells: [
                <span className="flex flex-col items-start gap-1.5">
                  <span className="font-medium">
                    <MixedName>{f.name}</MixedName>
                  </span>
                  <LabelRow labels={own(f)} />
                </span>,
                <NumberLink f={f} />,
                ...(withFollows ? [<Follows f={f} />] : []),
                <Fees f={f} />,
              ],
            },
          ],
        }))}
      />
      <LabelRow labels={shared} lead={invest.lists.funds.allCarry} className="mt-2" />
    </LabelSheetHost>
  );
}
