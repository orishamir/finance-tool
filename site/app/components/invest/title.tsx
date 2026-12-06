// The index page's title row: the page's title with the index picker inside it ("איפה ואיך הכי זול להשקיע במדד [S&P 500 ⌄] לאורך זמן",
// nothing preselected, D27), one line under it about the index chosen, and "מדד אחר", which opens the form of a new index.
import { useId, useState, type ReactElement } from "react";
import { invest as c } from "../../copy";
import type { CustomIndex, IndexRef } from "../../lib/invest";
import { customIndexPath, indexPath } from "../../lib/site-paths";
import { Button, MenuPicker, PageHead, Tag, type MenuItem } from "../kit";
import { Ruled } from "../provenance";
import { Sheet } from "../Sheet";
import { useEditors } from "./editors";
import { IndexPanel, type IndexFormData } from "./index-form";

/** The index name in the picker: it follows the title's "במדד", so a leading "מדד" is dropped. */
export const pillName = (name: string): string => name.replace(new RegExp(`^${c.title.indexWord}\\s+`), "");

/**
 * The line under the title for one index: its tag, what it is and how it is held, and that the choice is the person's; on an index the
 * person added, the way to its form (outside the fund panel's host, as in a test of the title alone, it is not drawn).
 */
function IndexLine({ index }: { readonly index: IndexRef | null }): ReactElement {
  const editors = useEditors();
  if (!index) return <p className="text-sm text-muted-foreground max-w-measure">{c.sub}</p>;
  // an index the person added says nothing of how it is held: each fund on it says whether the index is in shekels
  if (index.custom)
    return (
      <p className="text-sm text-muted-foreground">
        {c.custom.savedNote} · {c.chips.ownChoice}
        {editors && (
          <>
            {" · "}
            <Button variant="quiet" size="sm" onClick={editors.editIndex}>
              {c.custom.edit}
            </Button>
          </>
        )}
      </p>
    );
  const il = c.header.israeliNote;
  const held = index.israeli ? (
    <>
      {il.before} <Ruled id="ETF-31">{il.stated}</Ruled>
      {il.after}
    </>
  ) : (
    c.header.foreignNote
  );
  return (
    <p className="text-sm text-muted-foreground">
      <Tag tone="outline" className="me-2 align-baseline">
        {index.israeli ? c.title.tag.israeli : c.title.tag.foreign}
      </Tag>
      {index.oneLine && <>{index.oneLine} </>}
      {held} {c.chips.ownChoice}
    </p>
  );
}

/**
 * The title with the picker, and the line under it. `others`: the known indices, whose lines are laid out unseen in the same place, so
 * the line is as tall as the longest at any width and a switch of index never moves the page.
 */
export function TitleRow({ known, customs, index, others, bundle, writable, onRemove, onRename, onSave, onGo }: {
  /** The indices the site knows, by name (from the loader: the picker works before the data arrives). */
  readonly known: readonly IndexRef[];
  readonly customs: readonly CustomIndex[];
  readonly index: IndexRef | null;
  /** The known indices with their lines (the data's), to hold the line's height; none before the data arrives. */
  readonly others: readonly IndexRef[];
  /** What a new index's form reads; null before the data arrives, when no index can be added. */
  readonly bundle: IndexFormData | null;
  /** The device keeps what is saved; where it cannot, the form says so over its buttons. */
  readonly writable: boolean;
  readonly onRemove: (id: string) => void;
  readonly onRename: (id: string, name: string) => void;
  readonly onSave: (c: CustomIndex) => void;
  readonly onGo: (path: string) => void;
}): ReactElement {
  const [adding, setAdding] = useState(false);
  const headId = useId();
  const editors = useEditors();
  // the picker's list is drawn after the heading, under its button: a heading holds no list of controls
  const [listHost, setListHost] = useState<HTMLDivElement | null>(null);
  const items: readonly MenuItem[] = [
    ...known.map((i) => ({ id: i.id, label: pillName(i.name), href: indexPath(i.id) })),
    ...customs.map((i) => ({ id: i.id, label: pillName(i.name), href: customIndexPath(i.id), editable: true })),
  ];
  return (
    <PageHead
      pickerHost={setListHost}
      title={
        <>
          {c.title.lead}{" "}
          <MenuPicker
            name={c.title.picker}
            placeholder={c.title.choose}
            items={items}
            value={index?.id ?? null}
            words={{ confirm: c.chips.confirm, confirmYes: c.chips.confirmYes, confirmNo: c.chips.confirmNo, rename: c.chips.rename, remove: c.chips.remove, renameField: c.chips.renameField }}
            onRename={onRename}
            onDelete={onRemove}
            onFollow={onGo}
            add={bundle ? { label: c.custom.heading, onClick: () => setAdding(true) } : undefined}
            listHost={listHost}
          />{" "}
          {c.title.tail}
        </>
      }
    >
      <div className="grid">
        <div className="[grid-area:1/1]">
          <IndexLine index={index} />
        </div>
        {others
          .filter((o) => o.id !== index?.id)
          .map((o) => (
            <div key={o.id} aria-hidden="true" inert className="[grid-area:1/1] invisible">
              <IndexLine index={o} />
            </div>
          ))}
      </div>
      {/* a window the person works in: what opens from it opens over it, the form dimmed behind (sheet-stack.ts) */}
      <Sheet open={adding && Boolean(bundle)} onClose={() => setAdding(false)} kind="window" pc="center" height={100} labelledBy={headId} className={adding && bundle ? "sheet-fund" : undefined}>
        {adding && bundle && (
          <IndexPanel
            headId={headId}
            index={null}
            customs={customs}
            data={bundle}
            fundsOn={0}
            writable={writable}
            onCancel={() => setAdding(false)}
            onSave={(x, addFund) => {
              setAdding(false);
              onSave(x);
              onGo(customIndexPath(x.id));
              // a fund's panel on the new index opens once the page stands on it
              if (addFund) editors?.addFundOn(x.id);
            }}
            onKnown={(k) => {
              setAdding(false);
              onGo(indexPath(k));
            }}
          />
        )}
      </Sheet>
    </PageHead>
  );
}
