// Small lines under a control or a visual: where a starting value came from, and a part the site has not worked out yet.
import { Fragment, type ReactNode, type ReactElement } from "react";
import { guideSignature as copy } from "../../copy";
import { IconAlert } from "../icons";
import { Card } from "./card";
import { cx } from "./cx";
import { gershayim } from "../../lib/format";

/** Where the starting values came from, in one small line under the controls: "מקור ההתחלה: …". */
export function SourceLine({ lead, items }: { readonly lead: ReactNode; readonly items: readonly string[] }): ReactElement {
  return (
    <p className="text-xs text-muted-foreground">
      {lead} {items.join(", ")}
    </p>
  );
}

/**
 * What a calculation runs on, in one weak line of short parts joined by " · " (the indices page's plan, a guide visual's assumptions): whose
 * numbers they are, said in sight where it is a caution ("הנחות של האתר, לא תחזית"), the figures, and an action at its end. A part that is
 * `false`, `null` or empty is left out, with its dot.
 */
export function DotLine({ items, className }: { readonly items: readonly ReactNode[]; readonly className?: string }): ReactElement {
  const shown = items.filter((x) => x !== null && x !== undefined && x !== false && x !== "");
  return (
    <p className={cx("text-xs text-muted-foreground", className)}>
      {shown.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          {x}
        </Fragment>
      ))}
    </p>
  );
}

/**
 * "עוד לא חושב" with its reason: for a part the data cannot compute yet. Says so in words; never leaves a blank. `mark`: the alert's
 * circle before it, in the foreground ink, where the note stands among a card's own lines (a fee left out of the fee page's reading).
 */
export function GapNote({ reason, label = copy.common.notComputed, mark, className }: { readonly reason: ReactNode; readonly label?: ReactNode; readonly mark?: boolean; readonly className?: string }): ReactElement {
  const words = (
    <>
      <span className="font-medium text-foreground">{label}:</span> {reason}
    </>
  );
  return (
    <p className={cx("text-sm text-muted-foreground max-w-measure", mark && "flex items-start gap-2", className)}>
      {mark === true ? (
        <>
          <IconAlert size={18} className="mt-0.5 shrink-0 text-foreground" aria-hidden="true" />
          <span>{words}</span>
        </>
      ) : (
        words
      )}
    </p>
  );
}

/** Points inside the body text of a guide: body size, one point each, for a sentence that ends "..., אבל אז משלמים:". Notes under a visual are NoteList. */
export function ProseList({ items, className }: { readonly items: readonly ReactNode[]; readonly className?: string }): ReactElement {
  return (
    <ul className={cx("flex flex-col gap-1 max-w-measure list-disc ps-5 marker:text-chart-axis", className)}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** One of the few facts a beginner guide holds: its first sentence, which says the fact, and one or two plain ones under it. */
export interface KeyFact {
  readonly id: string;
  readonly lead: ReactNode;
  readonly body: ReactNode;
}

/** Where the box is a computer's width (56 rem, a page at 1024 px), every fact of the list side by side, up to four. */
const FACTS_WIDE: Readonly<Record<number, string>> = { 1: "", 2: "@4xl:grid-cols-2", 3: "@4xl:grid-cols-3", 4: "@4xl:grid-cols-4" };

/**
 * The few facts that matter most about a guide's subject (D122), each its bold first sentence and the plain ones after it, between
 * hairlines, laid out by the width of the box they are given: one under the other on a phone, two side by side from 42 rem (a tablet), and
 * all of them, up to four, side by side from 56 rem.
 */
export function FactList({ items, className }: { readonly items: readonly KeyFact[]; readonly className?: string }): ReactElement {
  return (
    <div className={cx("@container", className)}>
      <ul className={cx("grid grid-cols-1 gap-x-8 gap-y-3", items.length > 1 && "@2xl:grid-cols-2", FACTS_WIDE[Math.min(items.length, 4)])}>
        {items.map((f) => (
          <li key={f.id} className="min-w-0 border-t border-border pt-3 text-muted-foreground [&>p+p]:mt-1.5">
            <span className="block font-semibold text-foreground">{f.lead}</span> {f.body}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One point of a `PointList`: its name, and the sentences under it. */
interface NamedPoint {
  readonly id: string;
  readonly title: ReactNode;
  readonly body: ReactNode;
}

/**
 * Points inside a guide's explanation that each need a name (D122): a short bold title and one to five plain sentences under it, each in a
 * card, one under the other at any width, so the list fits a narrow column beside a chart. `points` for points in no order (how money goes
 * in, how it comes out); `steps` for moments in order (when tax is paid), each with its number in a circle, the circle of `Step`; `pairs` for
 * many short points in no order (the names of a list), two side by side where the box is 34rem wide or more (a guide's explanation
 * beside its chart at 1440 is 548 px), each card's words at its top, and a last odd one across both.
 */
export function PointList({ items, variant = "points", className }: { readonly items: readonly NamedPoint[]; readonly variant?: "points" | "steps" | "pairs"; readonly className?: string }): ReactElement {
  const List = variant === "steps" ? "ol" : "ul";
  if (variant === "pairs")
    return (
      <div className={cx("@container max-w-measure", className)}>
        <ul className="grid grid-cols-1 gap-3 @min-[34rem]:grid-cols-2 @min-[34rem]:[&>li:last-child:nth-child(odd)]:col-span-2">
          {items.map((it) => (
            <Card key={it.id} as="li" pad="tight" className="flex flex-col gap-1 min-w-0">
              <span className="font-semibold">{it.title}</span>
              <span className="text-muted-foreground">{it.body}</span>
            </Card>
          ))}
        </ul>
      </div>
    );
  return (
    <List className={cx("flex flex-col gap-3 max-w-measure", className)}>
      {items.map((it, i) => (
        <Card key={it.id} as="li" pad="tight" className="flex gap-3">
          {variant === "steps" && (
            <span className="inline-flex size-6 shrink-0 mt-0.5 items-center justify-center rounded-full border border-input text-xs font-semibold tabular-nums">
              <bdi dir="ltr">{i + 1}</bdi>
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold">{it.title}</span>
            <span className="text-muted-foreground">{it.body}</span>
          </div>
        </Card>
      ))}
    </List>
  );
}

/** The notes under a visual, one point each: what a figure leaves out, where a rate comes from. Never one long sentence. */
export function NoteList({ items, className }: { readonly items: readonly ReactNode[]; readonly className?: string }): ReactElement {
  return (
    <ul className={cx("flex flex-col gap-1 text-sm text-muted-foreground max-w-measure list-disc ps-5 marker:text-chart-axis", className)}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

const NUMBER = /\d+(?:[.,]\d+)*(?:\s?(?:₪|%))?/g;

/**
 * Hebrew prose that carries figures, as a record prints it (a bank's conditions: "3,000 ₪", "31.03.2026", "2%"): each figure is isolated
 * left to right, so the shekel sign and the digits keep one order beside Hebrew words, as in a `Num`. The figures stay the document's own,
 * not site figures; an abbreviation's straight quote is drawn as the gershayim (docs/copy.md 10.4). In the kit (the current account's visual and the bank page's cards).
 */
export function PrintedText({ text }: { readonly text: string }): ReactElement {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(NUMBER)) {
    parts.push(gershayim(text.slice(last, m.index)));
    parts.push(
      <bdi key={m.index} dir="ltr" className="whitespace-nowrap">
        {m[0]}
      </bdi>,
    );
    last = m.index + m[0].length;
  }
  parts.push(gershayim(text.slice(last)));
  // one inline box, so a flex parent lays the text out as one run, not a line for each figure and each piece between them
  return <span>{parts}</span>;
}

/**
 * A document's own terms quoted word for word in a muted box (a bank's printed terms for breaking a deposit): each quote on a line of its
 * own between Hebrew quotation marks, its figures isolated as `PrintedText` does. The fold that opens it is the caller's.
 */
export function PrintedQuotes({ quotes }: { readonly quotes: readonly string[] }): ReactElement {
  return (
    <span className="flex flex-col gap-1.5 text-sm bg-muted rounded-md p-3 max-w-measure">
      {quotes.map((q) => (
        <span key={q}>
          ״<PrintedText text={q} />״
        </span>
      ))}
    </span>
  );
}

/** An open doubt about a record, with the caution mark: the sentence the record carries (`doubt_he`), beside the figure it is about. */
export function DoubtNote({ text, className }: { readonly text: string; readonly className?: string }): ReactElement {
  return (
    <span className={cx("flex items-start gap-1.5 text-caution-foreground max-w-measure", className)}>
      <IconAlert size={14} className="text-caution shrink-0 mt-1" aria-hidden="true" />
      <span>
        <PrintedText text={text} />
      </span>
    </span>
  );
}

/**
 * What is true of every row of the table under it, said once over the table instead of on each row ("נכון לכל הפיקדונות בטבלה:"): a muted
 * box with one point each. A fact true of only some rows stays in those rows.
 */
export function SharedFacts({ title, items, className, plain, foot }: { readonly title: ReactNode; readonly items: readonly { readonly key: string; readonly text: ReactNode; /** An item shown at some widths only (`md:hidden`: what a column head's "?" says from md, on a phone with no heads). */ readonly className?: string }[]; readonly className?: string; /** Each item a line of plain sentences, with no bullets (a company page, the designer's mocks). */ readonly plain?: boolean; /** After the lines: the rules behind them, as one quiet line of chips. */ readonly foot?: ReactNode }): ReactElement | null {
  if (items.length === 0) return null;
  if (plain === true)
    return (
      <div className={cx("rounded-lg border border-border bg-card px-4 py-3 flex flex-col gap-1 text-sm", className)}>
        <p className="font-medium">{title}</p>
        {items.map((it) => (
          <p key={it.key} className={cx("text-muted-foreground", it.className)}>
            {it.text}
          </p>
        ))}
        {foot}
      </div>
    );
  return (
    <div className={cx("rounded-lg bg-muted px-4 py-3 flex flex-col gap-1.5 text-sm", className)}>
      <p className="font-medium">{title}</p>
      <ul className="flex flex-col gap-1 list-disc ps-5 marker:text-chart-axis max-w-measure">
        {items.map((it) => (
          <li key={it.key} className={it.className}>
            {it.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
