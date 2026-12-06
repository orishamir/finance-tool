// What the index page's fund panel shares (D44): the panel's state and the world its preview prices in, reached by the button and the rows
// under it through a context. Kept apart from the panel so the rows can read it without importing it.
import { createContext, useContext, useRef, useState, type ReactElement } from "react";
import { invest as root } from "../../copy";
import { Button } from "../kit";
import type { BuyAt, CountryAnswer, FundWait, SavedFund } from "../../lib/custom-entries";
import type { CustomIndex, IndexRef, InvestView } from "../../lib/invest";
import type { IndicesBundle, WorkbenchInputs } from "../../lib/providers";
import type { PickAddress } from "../../lib/pair-pick";

/**
 * The fund being edited, or a new one (`id` null) opening with the first question's answers in `start` ("save and add another"); `on`: a
 * new fund on an index just added, opened once the page stands on it.
 */
export type Editing = { readonly kind: "fund"; readonly id: string | null; readonly start?: { readonly buyAt: BuyAt; readonly country: CountryAnswer }; readonly on?: string };

/** What a fund's preview prices on: the page's own data, plan and view. */
export interface PanelWorld {
  /** The bundle without the person's entries, and the one with them. */
  readonly wb: IndicesBundle;
  readonly bundle: IndicesBundle;
  readonly index: IndexRef;
  /** The plan the page's lists are priced on (settled). */
  readonly plan: WorkbenchInputs;
  readonly view: InvestView;
  readonly customs: readonly CustomIndex[];
  /** What stands where the pair goes, which a fund's row is measured against (`PagePair`). */
  readonly pair: PagePair;
  /** The day the fund list dates its differences on. */
  readonly today: string;
}

/**
 * What the page sets where the pair goes: nothing, for a plan that puts in nothing; the pair the address names, read off each view the page
 * shows (`pickAt`: the account alone at its cheapest way, the fund alone where it leaves the most), the page's own where it names none to
 * show; or the page's own, the view's headline, and with none the list of an index with no fund (`invest.shownPair`).
 */
export type PagePair = { readonly kind: "nothing" } | { readonly kind: "address"; readonly address: PickAddress } | { readonly kind: "headline" };

export interface Editors {
  readonly addFund: () => void;
  /** A new fund on the index of this id, once the page stands on it (the index form's "save and add a fund"). */
  readonly addFundOn: (indexId: string) => void;
  readonly edit: (e: Editing) => void;
  /** Opens the form of the index the page stands on, one the person added. */
  readonly editIndex: () => void;
  readonly funds: readonly SavedFund[];
  /** The funds saved on the page's index that no list draws, each with why it waits (`waitingFunds`): one lacking an answer, one whose index's years changed. */
  readonly waiting: readonly { readonly fund: SavedFund; readonly why: FundWait }[];
  readonly world: PanelWorld | null;
}

export const EditorsContext = createContext<Editors | null>(null);
export const useEditors = () => useContext(EditorsContext);

/** The draft and a ref of it: a number still waiting out the typing pause is committed by the save, and read at once. */
export function useDraft<T>(start: () => T) {
  const [draft, setDraft] = useState<T>(start);
  const now = useRef(draft);
  const set = <K extends keyof T>(k: K, v: T[K]): void => {
    now.current = { ...now.current, [k]: v };
    setDraft(now.current);
  };
  /** Several fields at once, in one change. */
  const setMany = (patch: Partial<T>): void => {
    now.current = { ...now.current, ...patch };
    setDraft(now.current);
  };
  return { draft, now, set, setMany };
}

/** Whether a field in the form holds a wrong text, as typed (`data-wrong`, at once, before its error shows) or as shown (`aria-invalid`). */
export const isInvalid = (form: HTMLElement | null): boolean => Boolean(form?.querySelector('[data-wrong], [aria-invalid="true"]'));

const c = root.customEntries;

/**
 * The panel's actions, one under the other: the save, an optional second save (`again`, which saves and starts another), the way out, and on
 * a saved entry its removal, which asks first. `saveIn` "bar": the save stands in the panel's foot (`NeedBar`), not here.
 */
export function Actions({ entry, name, writable, saveIn = "here", held = false, onSave, again, onCancel, onRemove }: { readonly entry: boolean; readonly name: string; readonly writable: boolean; readonly saveIn?: "here" | "bar"; /** The save can't act: what is typed can't be saved at all, said in the form. */ readonly held?: boolean; readonly onSave: () => void; readonly again?: { readonly label: string; readonly onClick: () => void }; readonly onCancel: () => void; readonly onRemove: () => void }): ReactElement {
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex flex-col gap-2 pt-1">
      {!writable && <p className="text-xs text-caution-foreground">{c.noStorage}</p>}
      {asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm w-full">{c.removeAsk(name)}</p>
          <Button variant="destructive" onClick={onRemove}>
            {c.removeYes}
          </Button>
          <Button variant="quiet" onClick={() => setAsking(false)}>
            {c.cancel}
          </Button>
        </div>
      ) : (
        <>
          {saveIn === "here" && (
            <Button variant="primary" disabled={held} onClick={onSave}>
              {c.save}
            </Button>
          )}
          {again && (
            <Button variant="outline" disabled={held} onClick={again.onClick}>
              {again.label}
            </Button>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="quiet" wide onClick={onCancel}>
              {c.cancel}
            </Button>
            {entry && (
              <Button variant="destructive" wide onClick={() => setAsking(true)}>
                {c.remove}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
