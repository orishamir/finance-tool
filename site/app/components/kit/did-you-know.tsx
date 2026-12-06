// "הידעת?": short facts from the rule base, each with its source and a way to the whole rule (the rules page; meant for the
// guides too). Three at a time on a computer, a third fewer on a short screen, one on a phone; the next press brings the next ones, and
// every card keeps one height, sized for the longest fact.
import { useRef, useState, type ReactNode, type ReactElement } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { useSoftSwap } from "./soft-swap";
import { defined } from "@finance-tool/schema";

export interface FactItem {
  readonly id: string;
  readonly body: ReactNode;
  readonly source: ReactNode;
  readonly action: ReactNode;
}

const SHOWN = 3;

/** `items` in the order they should come; `orderKey` changes when that order does, and the block starts over. */
export function DidYouKnow({ title, items, more, orderKey, className }: { readonly title: ReactNode; readonly items: readonly FactItem[]; readonly more: string; readonly orderKey: string; readonly className?: string }): ReactElement {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  // a new order starts the block over, in the same render
  const [startedFor, setStartedFor] = useState(orderKey);
  if (startedFor !== orderKey) {
    setStartedFor(orderKey);
    setAt(0);
  }
  const fade = useSoftSwap<HTMLDivElement>(`${orderKey}:${at}`);
  const next = (): void => {
    const visible = [...(list.current?.children ?? [])].filter((c) => (c as HTMLElement).offsetHeight > 0).length || 1;
    setAt((a) => (a + visible) % Math.max(items.length, 1));
  };
  const shown = Array.from({ length: Math.min(SHOWN, items.length) }, (_, i) => defined(items[(at + i) % items.length], "(at + i) % items.length is inside items"));
  return (
    <aside className={cx("rounded-lg border border-info-border bg-card p-3 lg:p-4 flex flex-col gap-3 min-w-0", className)}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div ref={fade}>
        <ul ref={list} className="flex flex-col gap-2.5 max-lg:[&>li:not(:first-child)]:hidden [@media(max-height:900px)]:[&>li:nth-child(3)]:hidden">
          {shown.map((f) => (
            <li key={f.id} className="rounded-md bg-background p-3 flex flex-col gap-1.5 text-[15px] leading-normal min-h-[216px] lg:min-h-[236px]">
              <p>{f.body}</p>
              <p className="mt-auto text-xs-flow text-muted-foreground">{f.source}</p>
              <div className="text-sm">{f.action}</div>
            </li>
          ))}
        </ul>
      </div>
      <Button variant="secondary" onClick={next} className="self-start">
        {more}
      </Button>
    </aside>
  );
}
