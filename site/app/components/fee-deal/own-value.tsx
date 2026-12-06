// A value of the person's own typed into a list of a thing to change by (method §10.6, F-114), the one form for it wherever a list takes
// one: the question of a thing being added (ask-thing.tsx) and a slot's menu in the open case (open-case.tsx). For what is bought or held,
// the value also says where it is bought and its currency, which the reading takes it by.
import { useEffect, useRef, type ReactElement } from "react";
import { feeDeal as copy } from "../../copy";
import { BOUND_CURRENCIES, NAME_MAX, NEW_PLACE, type BoundCurrency, type OwnPlace } from "../../lib/fee-deal/model";
import { Button, InlineSelect, TextField } from "../kit";
import { defined } from "@finance-tool/schema";

/** A value of the person's own being typed: its name, and for what is bought or held, where it is bought and its currency. */
export interface OwnTyped {
  readonly name: string;
  readonly place: OwnPlace["place"];
  readonly currency: BoundCurrency;
}

/** A value of the person's own as its form opens: no name yet, bought where a new one is (`NEW_PLACE`). */
export const NEW_OWN: OwnTyped = { name: "", place: NEW_PLACE.place, currency: NEW_PLACE.currency as BoundCurrency };

/**
 * The form: the name (`nameLabel`) with the button that adds it (`add`, its words; it waits for a name), and where `place` is set, where it
 * is bought and its currency. `value` is the value being typed, which the caller holds (`onChange`). It opens with the focus in the name,
 * and Enter there adds it. A name the list has already (`taken`, its spaces trimmed) is refused, and said under the field.
 */
export function OwnValueForm({ value, nameLabel, place, add, onChange, onAdd, taken }: { readonly value: OwnTyped; readonly nameLabel: string; readonly place: boolean; readonly add: string; readonly onChange: (v: OwnTyped) => void; readonly onAdd: () => void; readonly taken?: (name: string) => boolean }): ReactElement {
  const s = copy.cases.slot;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }), []);
  const name = value.name.trim();
  const refused = Boolean(name) && Boolean(taken?.(name));
  return (
    <div
      ref={root}
      className="flex flex-col gap-2"
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement) || e.target.type !== "text") return;
        e.preventDefault();
        if (name && !refused) onAdd();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <TextField label={nameLabel} value={value.name} maxLength={NAME_MAX} onChange={(next) => onChange({ ...value, name: next })} error={refused ? copy.cases.valueTaken.replace("{name}", name) : null} />
        <Button variant="outline" disabled={!name || refused} onClick={onAdd}>
          {add}
        </Button>
      </div>
      {place && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <InlineSelect label={s.ownPlace} options={(["israel", "abroad"] as const).map((x) => ({ id: x, name: s[x] }))} value={value.place} onChange={(v) => v && onChange({ ...value, place: v as OwnPlace["place"] })} />
          <InlineSelect label={s.ownCurrency} options={BOUND_CURRENCIES.map((x) => ({ id: x, name: defined(copy.panel.currencies[x], "x is inside copy.panel.currencies") }))} value={value.currency} onChange={(v) => v && onChange({ ...value, currency: v as BoundCurrency })} />
        </div>
      )}
    </div>
  );
}
