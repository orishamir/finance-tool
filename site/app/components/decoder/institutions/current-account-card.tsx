// A bank's current account as a card (design-system 8.7): its interest record as the 447 page names it, its terms as a key-value list,
// every figure a sourced Num with its date, and the bank's long conditions folded under them. A bank's deposits and savings plans are its
// tables (components/company/bank-views.tsx).
import type { ReactNode, ReactElement } from "react";
import { guidePath } from "../../../lib/site-paths";
import { companyPage, r4catalogue as copy } from "../../../copy";
import { IconAlert } from "../../icons";
import { Num, statedKnown } from "../../provenance";
import { AmountRange, AnchorSpread, Card, Disclosure, DoubtNote, GoLink, KeyValueList, MixedName, PrintedText, Tag, When, type KeyValueItem } from "../../kit";
import { taxWord } from "../../../lib/deposit-kind";
import { paysNoInterest } from "../../../lib/bank-table";
import type { ProductRowData } from "./types";

/** One term of the card: its label and value, then what stands under the value (a doubt). */
const item = (id: string, label: ReactNode, value: ReactNode, more: { readonly tag?: ReactNode; readonly after?: ReactNode } = {}): KeyValueItem => ({
  id,
  label,
  value,
  ...(more.tag ? { tag: more.tag } : {}),
  ...(more.after ? { footer: more.after } : {}),
});

/** The fields of the card's lines a record's doubt can be about. */
const LINES = ["rate", "linkage", "amount_range"] as const satisfies readonly NonNullable<ProductRowData["doubtOn"]>[];

export function CurrentAccountCard({ p, known, wrapperName }: { readonly p: ProductRowData; readonly known: ReadonlySet<string>; readonly wrapperName: string }): ReactElement {
  const l = copy.labels;
  // the record's doubt sits once, under the line of the field it is about (`doubt_on`), and under the rate where the record names none or
  // names a field the card has no line for
  const at = p.doubtOn && (LINES as readonly string[]).includes(p.doubtOn) ? p.doubtOn : "rate";
  const doubtOn = (on: (typeof LINES)[number]) => (p.doubt !== null && p.doubt !== "" && at === on ? <DoubtNote text={p.doubt} className="text-sm" /> : undefined);
  const items: readonly KeyValueItem[] = [
    // the row's name says which directive the bank's own word for the type answers to
    item("type", statedKnown(l.type447, ["BANK-13"], known), <MixedName>{p.type447}</MixedName>),
    item(
      "rateType",
      l.rateType,
      p.rateType === "variable" ? (
        <>
          {copy.rateType.variable} <AnchorSpread variable anchor={p.anchor} spread={p.spread} look="words" />
        </>
      ) : (
        copy.rateType.fixed
      ),
    ),
    // a bank that prints that it offers no interest (BANK-09): its rate says so in words, as the overview does
    item("rate", l.rate, <Num value={p.rate} size="cell" {...(paysNoInterest([p]) ? { display: companyPage.overviewFact.noInterest } : {})} />, { after: doubtOn("rate") }),
    item("asOf", l.asOf, <Num value={p.asOf} />, { tag: p.asOfAfterRead && <Tag tone="caution" icon={<IconAlert size={14} />}>{copy.asOfAfterRead}</Tag> }),
    item("linkage", l.linkage, <Num value={p.linkageValue} display={copy.linkage[p.linkage]} />, { after: doubtOn("linkage") }),
    // an empty bucket gets no word here: Num says what it is (an open rule, or unknown), never the record's "null"
    item("tax", l.tax, <Num value={p.taxBucket} display={taxWord(p.taxBucket.value)} />),
    item("amount", l.amount, <AmountRange min={p.amountMin} max={p.amountMax} edges={p.amountEdges} />, { after: doubtOn("amount_range") }),
  ];
  return (
    // the card is one place for what its figures open: a figure's sheet leaves out the rules its lines already open (`opensAround`)
    <Card as="article" data-opens-scope id={`product-${p.id}`} className="flex flex-col gap-3 anchor-target target:outline-2 target:outline-ring target:outline-offset-2">
      <header className="flex flex-col gap-1.5">
        <h3 className="text-lg font-semibold max-w-measure">
          <MixedName>{p.name}</MixedName>
        </h3>
        {p.alsoCalled.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <span>{copy.alsoCalled}</span>
            {p.alsoCalled.map((n) => (
              <Tag key={n} wrap>
                <MixedName>{n}</MixedName>
              </Tag>
            ))}
          </p>
        )}
      </header>
      {p.stale && (
        <p className="flex items-start gap-1.5 text-sm text-caution-foreground">
          <IconAlert size={18} className="text-caution shrink-0 mt-0.5" />
          <span>
            <When iso={p.snapshot} lead={copy.card.stale.before} />
            {copy.card.stale.after}
          </span>
        </p>
      )}
      <KeyValueList plain items={items} />
      {p.conditions && (
        <Disclosure look="link" label={copy.currentConditions} summaryClassName="text-sm">
          <p className="text-sm bg-muted rounded-md p-3 max-w-measure">
            <PrintedText text={p.conditions} />
          </p>
        </Disclosure>
      )}
      <p className="text-sm text-muted-foreground max-w-measure">
        {copy.notAnOffer.before} {statedKnown(copy.notAnOffer.stated, ["BANK-13"], known)}
        {copy.notAnOffer.after}
      </p>
      <GoLink to={guidePath(p.wrapperId)} className="self-start">
        {copy.rowLinks.whatIs} {wrapperName}
      </GoLink>
    </Card>
  );
}
