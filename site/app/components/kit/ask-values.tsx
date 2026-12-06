// The one question when a thing to change by is added to a fee, drawn in place in the fee's block (design-system 11, "Cases and parts"): which values of it the price
// list has ("לפי הערוץ: אילו ערוצים יש בתעריפון שלכם?"), each a toggle, a value of the person's own, a sentence on what adding does to the
// cases, and "להוסיף" or "ביטול". Asked once; the cases are made from the answer.
import { useId, type ReactNode, type ReactElement } from "react";
import { Check, Split } from "lucide-react";
import { dealCases as copy } from "../../copy";
import { Button } from "./button";
import { OtherChip } from "./choice";
import { cx } from "./cx";

/**
 * A value that is ticked or not, beside others that are not exclusive: a ✓ and the action colour's outline when ticked, never colour alone.
 * The ✓ keeps its room when not ticked, so ticking moves nothing.
 */
function TickChip({ on, onClick, children }: { readonly on: boolean; readonly onClick: () => void; readonly children: ReactNode }): ReactElement {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx("inline-flex min-h-target items-center gap-1.5 rounded-md border bg-card ps-2.5 pe-3.5 text-sm transition-colors duration-(--duration-fast)", on ? "border-primary outline-1 outline-primary" : "border-input hover:bg-accent")}>
      <Check size={16} strokeWidth={1.75} aria-hidden className={cx("shrink-0 text-primary", !on && "invisible")} />
      {children}
    </button>
  );
}

/**
 * `question` heads it; `field` comes under it where the thing asks for words or a number first (a condition's name, a range's first top);
 * `options` are the thing's values, `chosen` the ids ticked, `onToggle` ticks or unticks one; `other` adds a value of the person's own (the
 * kit's `OtherChip`, "+ ערוץ אחר"), and `otherField` is where it is typed while open; `note` says what adding does ("כל מקרה יועתק לכל ערוץ
 * שסימנתם…"). "להוסיף" waits for a value ticked, or for `ready` where the thing asks for no values; Enter in the field presses it, once
 * it may be pressed (`enterToNext`: the question is a group of figures whose Enter is "להוסיף"). The field stands as wide as it needs.
 */
export function AskValues({ question, field, options, chosen, onToggle, other, otherField, note, ready, onAdd, onCancel }: {
  readonly question: ReactNode;
  readonly field?: ReactNode;
  readonly options: readonly { readonly id: string; readonly label: ReactNode }[];
  readonly chosen: readonly string[];
  readonly onToggle: (id: string) => void;
  readonly other?: { readonly label: string; readonly onClick: () => void; readonly open?: boolean };
  readonly otherField?: ReactNode;
  readonly note?: ReactNode;
  readonly ready?: boolean;
  readonly onAdd: () => void;
  readonly onCancel: () => void;
}): ReactElement {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} data-figures="" className="flex flex-col gap-3 rounded-lg border border-when-edge bg-when-fill px-3.5 py-3">
      <p id={id} className="flex items-start gap-2 font-medium text-when-ink">
        <Split size={16} strokeWidth={1.75} aria-hidden className="mt-1.5 shrink-0" />
        <span>{question}</span>
      </p>
      {field && <div className="flex flex-col items-start gap-1">{field}</div>}
      {(options.length > 0 || other) && (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <TickChip key={o.id} on={chosen.includes(o.id)} onClick={() => onToggle(o.id)}>
              {o.label}
            </TickChip>
          ))}
          {other && <OtherChip label={other.label} expanded={other.open} onClick={other.onClick} />}
        </div>
      )}
      {otherField}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" data-figures-enter="" onClick={onAdd} disabled={!(ready ?? chosen.length > 0)} className="disabled:cursor-not-allowed disabled:opacity-45">
          {copy.ask.add}
        </Button>
        <Button variant="quiet" wide onClick={onCancel}>
          {copy.ask.cancel}
        </Button>
      </div>
    </div>
  );
}
