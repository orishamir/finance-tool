// A fund's labels (design-system 2.8; in the kit because the company page's fund table is their second page):
// a chip of an icon and two or three words, a row of them, and the one sheet per page that a tap opens with the label's meaning
// and its rules. The words and the rules come from lib/labels.ts.
import { createContext, useContext, useId, useState, type ReactNode, type ReactElement } from "react";
import { Activity, ArrowRightLeft, BadgePercent, Blend, Building2, CalendarClock, ChartLine, Coins, Currency, DollarSign, Euro, EyeOff, FileCheck, FileClock, FilePen, FileSignature, Gavel, Globe, HandCoins, House, JapaneseYen, Landmark, Lock, Megaphone, Percent, Package, PiggyBank, PoundSterling, ReceiptText, Scale, ScrollText, ShieldCheck, SwissFranc, TrendingUpDown, Unlink, UserPlus, type LucideProps } from "lucide-react";
import { invest as c } from "../../copy";
import type { Label, LabelIconKey } from "../../lib/labels";
import { labelDoc, labelRules } from "../../lib/label-rests";
import { RuleRef } from "../provenance";
import { Sheet } from "../Sheet";
import { cx } from "./cx";
import { DocLink } from "./doc-link";

// Lucide, 1.75px stroke, none mirrors
const icons: Readonly<Record<LabelIconKey, React.ComponentType<LucideProps>>> = {
  home: House,
  landmark: Landmark,
  globe: Globe,
  pulse: Activity,
  calendarClock: CalendarClock,
  box: Package,
  swap: ArrowRightLeft,
  fileClock: FileClock,
  fileCheck: FileCheck,
  blend: Blend,
  dollar: DollarSign,
  euro: Euro,
  pound: PoundSterling,
  yen: JapaneseYen,
  franc: SwissFranc,
  currency: Currency,
  shield: ShieldCheck,
  trendUpDown: TrendingUpDown,
  badgePercent: BadgePercent,
  percent: Percent,
  lock: Lock,
  gavel: Gavel,
  piggy: PiggyBank,
  handCoins: HandCoins,
  filePen: FilePen,
  receipt: ReceiptText,
  scroll: ScrollText,
  eyeOff: EyeOff,
  fileSignature: FileSignature,
  megaphone: Megaphone,
  userPlus: UserPlus,
  building: Building2,
  coins: Coins,
  scale: Scale,
  unlink: Unlink,
  chartLine: ChartLine,
};

export function LabelIcon({ name, size = 14 }: { readonly name: LabelIconKey; readonly size?: number }): ReactElement {
  const Icon = icons[name];
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />;
}

const OpenCtx = createContext<(l: Label, el: HTMLElement) => void>(() => {});

/** One sheet for the whole page: a tap on any label opens it with that label's meaning and rules. The page loads those rules. */
export function LabelSheetHost({ children }: { readonly children: ReactNode }): ReactElement {
  const [open, setOpen] = useState<{ readonly label: Label; readonly anchor: HTMLElement } | null>(null);
  const id = useId();
  return (
    <OpenCtx.Provider value={(label, anchor) => setOpen({ label, anchor })}>
      {children}
      <Sheet open={open !== null} onClose={() => setOpen(null)} anchor={open?.anchor ?? null} pc="popover" height={70} labelledBy={id}>
        {open && (
          <div className="flex flex-col gap-3">
            <h2 id={id} className="text-lg font-semibold flex items-center gap-2">
              <LabelIcon name={open.label.icon} size={18} />
              {open.label.text}
            </h2>
            <p className="max-w-measure">{open.label.explain}</p>
            <SheetRests label={open.label} />
          </div>
        )}
      </Sheet>
    </OpenCtx.Provider>
  );
}

/** What the sheet says a label rests on: its rules, and the document under them, or the fund's statement's document at its page. */
function SheetRests({ label }: { readonly label: Label }): ReactElement {
  const rules = labelRules(label);
  const doc = labelDoc(label);
  return (
    <>
      {rules.length > 0 && (
        <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-2">
          {c.labelsSheet.rules}:
          {rules.map((r) => (
            <RuleRef key={r} id={r} />
          ))}
        </p>
      )}
      {doc && (
        <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-2">
          {doc.lead ?? c.labelsSheet.doc}:
          <DocLink href={doc.href}>{doc.title}</DocLink>
        </p>
      )}
    </>
  );
}

const toneClass: Readonly<Record<Exclude<Label["tone"], "neutral">, string>> = {
  caution: "bg-caution-subtle text-caution-foreground",
  open: "bg-blocked-subtle text-blocked-foreground",
};

/** A neutral label takes its family's colour: the icon and words in it, a faint fill of it. */
export const familyClass: Partial<Readonly<Record<Label["family"], string>>> = {
  held: "text-label-held bg-label-held/10",
  trade: "text-label-trade bg-label-trade/12",
  follow: "text-label-follow bg-label-follow/14",
  currency: "text-label-currency bg-label-currency/12",
  tax: "text-label-tax bg-label-tax/12",
  payout: "text-label-payout bg-label-payout/12",
};

const chipClass = (label: Label) => (label.tone === "neutral" ? (familyClass[label.family] ?? "bg-secondary text-foreground") : toneClass[label.tone]);
/** A tinted fill and no outline, 6 px corners, 26 px high: 13 px words on an 18 px line, 4 px above and below, 8 px at the sides. */
export const chipShape = "inline-flex items-center gap-[5px] text-xs leading-[18px] font-medium rounded-[6px] px-2 py-1 min-h-[26px] whitespace-nowrap";

/** A label: an icon and two or three words; colour never alone (the icon and the words carry it; the open tone also has the lock). Its tap area
 *  reaches 44 px high, beyond the drawn chip, so a row of chips keeps its height. */
export function LabelChip({ label, still = false, words = false }: { readonly label: Label; /** Drawn only, not a button: a preview of a row that is not on the page yet (the own fund's panel), whose sheet has nothing to rest on. */ readonly still?: boolean; /** Words only, in the line's own colour, no chip: a kind that follows a product's name ("קבועה לשנה, מבצע"); a tap still opens its meaning. */ readonly words?: boolean }): ReactElement {
  const open = useContext(OpenCtx);
  if (words)
    return (
      <button type="button" onClick={(e) => open(label, e.currentTarget)} className="term" data-label={label.id}>
        {label.text}
      </button>
    );
  if (still)
    return (
      <span className={cx(chipShape, chipClass(label))} data-label={label.id}>
        <LabelIcon name={label.icon} />
        {label.text}
      </span>
    );
  return (
    <button type="button" onClick={(e) => open(label, e.currentTarget)} className={cx(chipShape, "relative before:absolute before:inset-x-0 before:-inset-y-[9px] hover:brightness-110", chipClass(label))} data-label={label.id}>
      <LabelIcon name={label.icon} />
      {label.text}
    </button>
  );
}

/**
 * Labels, each with one short line beside it saying why the thing has it (a typed fund's labels, each by the answer that gave it): a chip
 * per line, its reason after it in the muted ink, and none where its reason is null, a label why goes without saying for. Where that is
 * true of every label, a `LabelRow` is enough.
 */
export function LabelReasons({ items, still, className }: { readonly items: readonly { readonly label: Label; readonly reason: string | null }[]; /** See LabelChip. */ readonly still?: boolean; readonly className?: string }): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <ul className={cx("flex flex-col gap-1.5", className)}>
      {items.map(({ label, reason }) => (
        <li key={label.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <LabelChip label={label} still={still} />
          {reason && <span className="text-xs text-muted-foreground">{reason}</span>}
        </li>
      ))}
    </ul>
  );
}

/** A row of labels. `lead`: words before them, in the muted line's ink, for a row said once for many products (a line under a list). */
export function LabelRow({ labels, className, still, lead }: { readonly labels: readonly Label[]; readonly className?: string; /** See LabelChip. */ readonly still?: boolean; readonly lead?: string }): ReactElement | null {
  if (labels.length === 0) return null;
  return (
    <span className={cx("flex flex-wrap gap-1.5", lead && "items-center", className)}>
      {lead && <span className="text-xs text-muted-foreground">{lead}</span>}
      {labels.map((l) => (
        <LabelChip key={l.id} label={l} still={still} />
      ))}
    </span>
  );
}
