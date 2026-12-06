// The fees the reading leaves out (lib/fee-deal/left-out.ts), as notes in the panel each stands on: each on a line with why, its name
// opening its card. Where no panel stands (no fee is read), the same lines stand as a plain list, after the sentence that none is read.
import { feeDeal as copy } from "../../copy";
import type { BanSaid } from "../../lib/fee-deal/kinds";
import type { FeeRef } from "../../lib/fee-deal/deal-read";
import { leavesOut, type LeftOut } from "../../lib/fee-deal/left-out";
import { cx } from "../kit";
import { LIFT_INNER } from "../kit/choice";
import { FeeOpen, markedLine, useFeeLinks, useFeeMark } from "./links";
import { UnreadWords, refName } from "./words";
import type { ReactElement } from "react";

/** The id of the reading's section under the columns. */
export const READING_ID = "deal-reading";

/**
 * A fee not read: a price of it not given yet; no case of it for what the reading is read for (F-114), which the line says (`unmatched`),
 * or a case whose sums are in a currency the deal does not know (`noCurrency`) or printed for other currencies only (`notPrinted`); or
 * banned by law here, which the line says with its rules (`banned`).
 */
function LeftLine({ fee, unmatched, noCurrency, notPrinted, banned }: { readonly fee: FeeRef; readonly unmatched?: boolean; readonly noCurrency?: boolean; readonly notPrinted?: boolean; readonly banned?: BanSaid }): ReactElement {
  const { marked, handlers } = useFeeMark(fee.fee);
  const links = useFeeLinks();
  return (
    <li className={cx("flex flex-wrap items-baseline gap-x-1", markedLine(marked), links && cx("relative cursor-pointer", LIFT_INNER))} {...handlers} data-left-out={fee.fee}>
      {/* a press anywhere on the line chooses the fee, as its name does: a button stretched under the line's controls, which keep their own
          presses (a figure's sheet); the name is the keyboard's, so this one takes no Tab stop */}
      {links && <button type="button" tabIndex={-1} aria-hidden="true" data-pick-card="" onClick={() => links.open(fee.fee)} className="absolute inset-0 rounded-md" />}
      <FeeOpen fee={fee} after={copy.price.sep} />
      <span>
        <UnreadWords banned={banned} noCurrency={noCurrency} notPrinted={notPrinted} unmatched={unmatched} fee={refName(fee)} />
      </span>
    </li>
  );
}

/** The fees a panel leaves out, as lines of its notes list (`<li>`s); nothing where it leaves none out. */
export function LeftOutNotes({ left }: { readonly left: LeftOut | undefined }): ReactElement | null {
  if (!left || !leavesOut(left)) return null;
  return (
    <>
      {left.unpriced.map((f) => (
        <LeftLine key={f.fee} fee={f} />
      ))}
      {left.unmatched.map((f) => (
        <LeftLine key={f.fee} fee={f} unmatched noCurrency={Boolean(f.noCurrency)} notPrinted={Boolean(f.notPrinted)} />
      ))}
      {left.banned.map((f) => (
        <LeftLine key={f.fee} fee={f} banned={f.ban} />
      ))}
      {left.unread.length > 0 && (
        <li>
          {copy.leftOut.unread}
          {left.unread.map((f) => refName(f)).join(", ")}
        </li>
      )}
    </>
  );
}

/** Why the reading reads no fee: none has its price yet (`unpriced`), or every fee that has one is switched off (`off`). */
export type NoneRead = "unpriced" | "off";

/** Where no panel stands: that no fee is read, and why (`empty`), and the fees left out as a plain list; nothing where neither is so. */
export function LeftOutList({ left, empty }: { readonly left: LeftOut; readonly empty?: NoneRead | null }): ReactElement | null {
  if (!leavesOut(left) && !empty) return null;
  const lines = left.unpriced.length + left.unmatched.length + left.banned.length > 0;
  return (
    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
      {empty && !lines && <p>{empty === "off" ? copy.leftOut.allOff : copy.leftOut.noneRead}</p>}
      <ul className="flex flex-col gap-1">
        <LeftOutNotes left={left} />
      </ul>
    </div>
  );
}
