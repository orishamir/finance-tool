// What a calculation needs, as a form fills it: each item with its state and, where it is not done, what that leaves (`NeedList`); and on a
// narrow box the form's foot, which says where the calculation stands in one line, opens the list over it, and holds the save (`NeedBar`).
import { createContext, useContext, useState, type ReactNode, type ReactElement } from "react";
import { kit as copy } from "../../copy";
import { IconAlert, IconCheck, IconChevronUp, IconInfo, IconMinus } from "../icons";
import { Button } from "./button";
import { cx } from "./cx";

/**
 * Done; counted as a range, so the result stands at one of two ends; missing, so there is no result; to fill, so the result stands without
 * it until the person gives it, somewhere the item leads to; left out, so the result stands without it; or not known, so something stands
 * in for it.
 */
export type NeedState = "done" | "range" | "missing" | "fill" | "left-out" | "stand-in";

export interface NeedItem {
  readonly id: string;
  readonly text: ReactNode;
  readonly state: NeedState;
  /** What the state leaves, after its word: why it is missing, what is not counted, or what stands in; on a done item, alone, what it follows. */
  readonly note?: ReactNode;
  /** Under the note, the way to where the person gives what is missing (a quiet `Button`), for an item filled elsewhere than the form it is in. */
  readonly action?: ReactNode;
  /** An item not done that the form beside the list asks: its words take the person to its question. */
  readonly go?: () => void;
}

const MARK: Readonly<Record<NeedState, { readonly icon: ReactNode; readonly tone: string }>> = {
  done: { icon: <IconCheck size={14} />, tone: "text-primary" },
  range: { icon: <IconCheck size={14} />, tone: "text-caution-foreground" },
  missing: { icon: <IconAlert size={14} />, tone: "text-destructive" },
  fill: { icon: <IconAlert size={14} />, tone: "text-caution-foreground" },
  "left-out": { icon: <IconMinus size={14} />, tone: "text-caution-foreground" },
  "stand-in": { icon: <IconInfo size={14} />, tone: "text-caution-foreground" },
};

/** Inside a `NeedBar`'s open list: closes it, so the question an item leads to is not under the list. */
const CloseList = createContext<(() => void) | null>(null);

/**
 * The items, one under the other: a mark of its state in its colour, the item, and on one that is not done the word of its state at the
 * line's end, so the state is said in words too; under it, in quiet ink, what the state leaves or a done item follows, where it has a note.
 * An item not done that the form asks (`go`) is its way there, and in a `NeedBar` it closes the bar's list on the way.
 */
export function NeedList({ items }: { readonly items: readonly NeedItem[] }): ReactElement {
  const close = useContext(CloseList);
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((x) => (
        <li key={x.id} className="flex items-start gap-2.5 min-w-0">
          <span aria-hidden="true" className={cx("mt-1 inline-flex shrink-0", MARK[x.state].tone)}>
            {MARK[x.state].icon}
          </span>
          <span className="flex flex-1 flex-col gap-0.5 min-w-0 text-sm">
            <span className="flex items-baseline justify-between gap-x-3">
              {x.go && x.state !== "done" ? (
                <span className="min-w-0">
                  <Button
                    variant="inline"
                    onClick={() => {
                      close?.();
                      x.go?.();
                    }}
                  >
                    {x.text}
                  </Button>
                </span>
              ) : (
                <span className="min-w-0">{x.text}</span>
              )}
              {x.state !== "done" && <span className={cx("shrink-0 text-xs", MARK[x.state].tone)}>{copy.needStates[x.state]}</span>}
            </span>
            {x.note && <span className="text-xs text-muted-foreground">{x.note}</span>}
            {x.action && <span className="self-start">{x.action}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The foot of a form on a narrow box, kept in sight at the bottom of what scrolls: where the calculation stands (`status`, a few words), the
 * button that opens what it needs (`list`, its label `listLabel`) over the line, and the form's one action under it (`action`).
 */
export function NeedBar({ status, listLabel, list, action }: { readonly status: ReactNode; readonly listLabel: string; readonly list: ReactNode; readonly action: ReactNode }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky bottom-0 z-(--z-sticky) flex flex-col gap-2 border-t border-border bg-popover pt-2 pb-3">
      {open && (
        <div className="max-h-[50dvh] overflow-y-auto py-2">
          <CloseList.Provider value={() => setOpen(false)}>{list}</CloseList.Provider>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-sm min-w-0">{status}</span>
        <Button variant="quiet" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 text-sm">
          {listLabel}
          <IconChevronUp size={16} className={cx("transition-transform duration-(--duration-fold)", open && "rotate-180")} />
        </Button>
      </div>
      {action}
    </div>
  );
}
