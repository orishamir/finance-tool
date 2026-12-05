# How to build an interface piece

Tokens live in `site/app/theme.css`. `docs/design-system.md` explains each
one and specifies every component. How a piece's states and props are
shaped follows "Rust is the model" in [code.md](code.md).

## Steps

1. **Look in the kit first.** Open `site/app/components/kit/` and the gallery
   at `/kit`. If a piece fits, use it. `docs/design-system.md` section 11 says
   which piece fits which case.
2. **If nothing fits, add the piece to the kit,** with its gallery entry, not
   to a feature folder, so every page can use it. A piece stays outside the
   kit only as a one-off with its reason ([working.md](working.md), 4).
3. **Colour by role, never by value.** Use the semantic roles as Tailwind
   utilities (`bg-card`, `text-entered`, `text-muted-foreground`), never a
   palette step or a literal colour.
4. **Check it** in the gallery and on the page, at 1440 px and 390 px, by
   script, not by screenshot ([working.md](working.md)). `npm run
   layout-check` runs with `npm run check` and on GitHub. It loads every
   page at 1440, 390 and 320 px and fails on a page wider than the screen,
   words that don't wrap running out of their card or cell, a "?" on a line
   of its own, and a warning that a small phone's sheet shows only after
   scrolling. When a kind of layout mistake turns up that it misses, add it
   there, with a planted failure on `/kit` that the check must catch
   ([code.md](code.md): only a kind of mistake, inside an existing run).
   What it found when it came in is listed, each with why, in
   `site/scripts/layout-check-leftovers.json`. Code follows
   [code.md](code.md).

## When the founder asks for a page change

What goes on a page is his call. When he asks for a change, build it this way:

- **Every field and control changes something the reader can see.** A field
  that changes nothing on the page is left out, however correct it is;
  `site/app/lib/fees-dead-ends.test.ts` guards it.
- **Required, rather than an unfair comparison.** Make a field required
  when leaving it out would compare options on different footings. More
  required fields are better than an optional one whose absence quietly
  changes how an option is compared.
- **The house has no advantage.** A fund the site collected is described
  by the same fields a person types for their own fund, from the same
  kind of public source, and measured by the same calculation. Nothing the
  site knows about its own funds, and a person couldn't enter, changes how
  they compare. A collected fund and a typed fund on the same index compare
  on one footing.
- **A new fact goes into what the page already has before it becomes a
  sentence:** a line in the receipt, a column, a label, a figure's
  details. Or a mark says it without words: a "*", "~" or clock says
  what kind of catch a figure has (Number states), a pencil says it's
  yours. Only a fact with no such place gets words, and then a few beside
  the figure it concerns.
- **Say a catch only where it earns it.** The site gives a rough estimate
  good enough to compare funds, brokers and instruments, not an exact
  forecast of what the reader will have. A catch shows only where it
  could change which option comes out ahead, or moves a figure by at
  least the tie threshold (P-01). One that is the same for every option,
  or smaller than that, stays in the method, not on the page. Before
  adding or keeping a mark, a note or a line, read the whole page the
  reader is on: the section they are in and what is already in sight.
  Then:
  - It is said only when it touches the reader's money or choice, tells
    them something they wouldn't assume, and reads plainly. What the page
    already shows in sight (a field, a column head, a legend) is not said
    again.
  - It sits in the part of the page it concerns, on the figure or row it
    moves, never in a pile at the top or on a column head when it touches
    only some rows.
  - A fact true for everything in a view is a line in that view (a field's
    caption, a line under a result, a panel's foot, a list's head), not a
    mark to tap.
  - A fact the same for every option, that changes no choice, goes only
    in the step-by-step explanation.
  - A shortcut the site can simply compute is computed, not disclosed.
  - Each thing is said once on a page.
  - Every sentence of a note is about that note's subject. A sheet opens
    with what it means for the reader's money, then why in a sentence or
    two; no codes, no lists of figure values, no unrelated cards.
- **Fast.** A slider or field answers in under 100 ms; work that takes longer
  waits until the hand rests. Measure it.
- **Little movement.** When a number changes, the page shifts as little as it
  can. A small shift is better than a blank gap kept for a rare case.
- **Phones.** Touch targets at least 44 px, nothing that depends on hover,
  nothing cut off at 390 px.
- **The site's sections are in sight.** From 1024 px the header shows
  them all; below that, the menu button carries the word "תפריט" beside
  its icon. On a computer, hidden navigation is used about half as often
  ([NN/g, 179 people: 27% against 48%](https://www.nngroup.com/articles/hamburger-menus/)).
- **Computers.** A page uses the space a computer screen gives it: more
  shown side by side, tools that need the room. It is not a phone page made
  wider. Both sizes are designed, neither is the default.
- **Money fields take whole shekels.** A field for an amount of money
  accepts whole shekels only. A rate (interest, inflation, a return) and a
  fee from a price list may have decimals.
- **Choose by tapping the option itself.** When the reader picks one of
  several options shown as cards or chips, the whole card is the button:
  a tap anywhere on it chooses it. No "choose this" link or button inside
  it. The chosen one is marked by an outline and a word that says so.
  On a computer, the others show they can be
  clicked: the pointer changes and they light up on hover. A link inside
  the card, such as a fund number to its page, still opens that page.
- **Comparisons show everything at once,** not two things at a time.
- **Clean up.** When something is replaced, remove what the old version left
  behind: words, tiles, notes, tokens, tests.

## The system

- **Dark only.** No light theme, no switch.
- **Surfaces.** Warm dark greys that get lighter as they rise (`background`,
  `card`, `popover`). Teal for actions and links. Role names follow shadcn/ui
  (`foreground`, `muted-foreground`, `primary`, `border`, `input`, `ring`).
- **Number states.**
  - Sourced: a solid grey underline.
  - Computed: plain, and it opens nothing. A popup on each calculated
    number mostly repeated what stood beside it, or showed only the last
    step of a long calculation. Where one carries a catch, one mark after
    it says what kind of catch it is and opens just the catch:
    - a grey "*": an assumption the figure rests on;
    - an amber "~": something uncertain, either the site's own reading of
      the law or what is not known (open law, missing data, a part left
      out, a source that contradicts itself);
    - a grey clock: a date the figure changes on.

    One mark per figure. The sheet heads each catch with a chip that names
    its kind in words ("בהנחה ש…", "קריאה של האתר", "לא ידוע", or the
    date). The grey "?" stays for what a word, a column or a legend means.
    A page's main result instead opens one explanation of its whole
    calculation, step by step, with the reader's numbers.

    **A mark stands in place of its words.** Where a mark says a catch,
    its sentence is not also written beside it; the sentence is in the
    mark's sheet. A catch said in words in sight (a line under a result,
    a list's head) carries no mark beside those words.
  - Entered by the person: blue ink, with no highlight behind it (the
    "entered" tag keeps its own). Not a chart's
    field: its default and what the reader types in it are plain numbers
    ([charts.md](charts.md)).
  - `caution`, amber: stale, a secondary source, or a company's figure used
    outside its own context, labelled "לפי החברה". A company's figure about
    its own product, shown on that product, is plain sourced.
  - `blocked`, red with a lock: the rule behind it is open.
  - `positive`, green: a dimension considered.
- **Words.**
  - Words that state a rule: the same solid grey underline as a sourced
    number; a tap opens the rule. No chip beside them, and none at the end
    of the block.
  - A glossary term: a dotted grey underline; a tap opens its explanation.
  - Both turn teal only under a computer's pointer, on keyboard focus and
    while their sheet is open.

  In a list of products, a column whose figures all share one state carries
  the mark in its head, and its cells stay plain.
- **Colour never works alone.** A pattern, an icon or a word says it too:
  for a number's state, a chosen option, a part of a chart.
- **Type.** Inter for Latin and digits, then Heebo for Hebrew. No text under
  13 px; body 16 px at line height 1.7. No letter-spacing on Hebrew. Tabular
  figures for numbers; a slashed zero in identifiers.
- **Spacing.** A 4 px base. `px-gutter` 16 to 32 px, `gap-section` 40 to
  64 px, 48 px fields, prose no wider than `max-w-measure` (38rem).
- **Right to left.** Logical CSS properties only (`ms-`, `pe-`, `inset-s-`,
  `inset-e-`, `text-start`), except inside a chart's drawing, whose axes
  read left to right ([charts.md](charts.md)).
- **A piece doesn't know where it is used.** It lays itself out within the
  box it is given, and whatever holds it decides where it goes. It reads
  nothing about the page around it, such as the site header's height.
- **A piece fits its box, not the screen.** It changes its layout by the
  width it is given (`@container`), not the screen's (`useMedia`); the
  screen decides only what the page itself does.

## HTML

- **What acts is a `<button>`; what goes somewhere is an `<a href>`.**
  Never a `div` or `li` with `onClick`: it gets no Enter or Space and no
  focus. A card chosen by a tap is a button, or holds one button stretched
  over it, so a link inside it still opens.
- **The native element before a role:** `<details>`, `<dialog>`,
  `popover`, `<select>`, a radio. A role and hand-written keys only where
  no element exists, such as tabs.
- **A menu or a tip opens in the top layer** (`popover`, `<dialog>`), so no
  layer and no box around it can hide it. A `popover="manual"` wires its
  own Escape and outside tap.
- **A newer feature only with a fallback that works on an iPhone.** Today
  that means:
  - `closedby`: keep the tap on the backdrop.
  - `popover="hint"`: the tip still opens on a tap.
  - `hidden="until-found"`: use `<details>` instead.
  - Customizable `<select>`.
  - `overscroll-behavior` on iOS.

  Check web-features before using anything newer.
- **A sheet:**
  - only one sheet is shown at a time, except over a large window you
    work in (the deal editor): a sheet opened from it opens on top, with
    the window dimmed behind it, and closing the sheet returns to the
    window as it was;
  - a term or rule tapped inside a sheet replaces its content, with a way
    back;
  - its X and the phone's Back both close it: Back as the browser's close
    request for a modal `<dialog>` (as Escape is), never through a history
    entry;
  - focus returns to what opened it, so the opener stays mounted;
  - `autofocus` marks the first thing to act on.

## Fields

- **A number field is `type="text"`,** with:
  - `inputmode="numeric"` for whole shekels and `"decimal"` for a rate;
  - `autocomplete="off"`, `spellcheck="false"` and `enterkeyhint="done"`.

  Never `type="number"`: the mouse wheel changes it by accident, and it
  reads as empty after a bad entry.
- **A field that may be negative has a way to type a minus.** A phone's
  number pad has none.
- **While someone types:**
  - every keystroke computes;
  - a valid value takes effect at once;
  - the last valid result stays on screen;
  - an error shows when the hand rests (on leaving the field, or after a
    pause) and clears on the keystroke that fixes it;
  - what was typed is never cleared.
- **No placeholder,** not even an example amount: it reads as a value.
- **Thousands separators added while typing keep the caret after the same
  digit.** Only in whole numbers; decimals are formatted on leaving the
  field.
- **A focused field stays above the phone's keyboard,** with the result it
  changes in view where possible.
- **A slider runs left to right, like a chart's time axis
  ([charts.md](charts.md)), and shows its value once, in its box:** no
  values at its ends, no figure in its reset (the icon ↺, spoken
  "איפוס"). Hebrew readers
  expect a slider to grow rightward: 90% of 234 preferred it
  ([Goldenberg & Tractinsky, CHI 2021](https://arxiv.org/pdf/2101.08070#page=7)).
- **A money slider moves in steps that grow with the amount,** so a common
  amount isn't jammed against one end; a typed value between steps keeps
  its exact place.
- **A unit the label already names isn't repeated in the box** ("שנים").
- **A page's inputs belong to that page.** What a reader types on one page
  never changes a figure on another page. Each page starts from the site's
  defaults (`data/parameters/`) and keeps what is typed there for itself.
  A value a page needs but doesn't ask for, such as an income for the tax,
  is the site's default, and the figure's sheet says so. The exception is
  the reader's saved deals: a deal applies wherever it fits.

## Touch, direction and waiting

- **Every surface people drag declares `touch-action`:** `pan-y` for a
  sideways drag, `none` only on a small handle. A mouse wheel never zooms
  a chart during a plain page scroll.
- **A chart people browse, by moving or zooming it, shares a phone's page
  this way:** one finger always scrolls the page, and a one-finger swipe
  over the chart shows a short hint ("שתי אצבעות להזזת המפה"); two fingers
  move it and pinch to zoom; a full-screen button opens it where every
  gesture is the chart's, and closing it returns to the page. On a
  computer, a drag moves it, Ctrl/⌘ + wheel zooms, + and − buttons do the
  same, and a button returns to the starting view.
- **Text whose direction isn't known gets `dir="auto"`:** what is typed in
  search, a name the reader entered. Never a figure.
- **`scrollLeft` is negative in right to left.** Read it with `Math.abs`.
- **SVG and `transform` are physical:** logical properties don't reach
  them. A chart sets its direction on purpose. Physical classes appear
  only in chart drawings, where a guard allows them.
- **Nothing shows for a wait under a second:** no spinner or skeleton that
  flashes.

## CSS

- **Every rule sits in a layer.** What must beat the utilities goes in one
  declared last layer, selected by a data attribute, never by an escaped
  Tailwind class name.
- **Class names are written whole in the source;** a prop maps to a full
  string. Tailwind reads files as text and never builds a class from
  pieces.
- **An arbitrary value is a one-off;** its second use becomes a token. A
  variable is written `x-(--name)`. Text size comes from the type scale,
  never `text-[13px]`.
- **Two classes for one property never meet on an element** (`cx.ts`); a
  prop picks one. `!` is a last resort, written as v4's suffix, with a
  comment.
- **Layers between pieces come from the shared scale** (`--z-sticky`,
  `--z-popover`). What a piece raises inside itself stays inside it
  (`isolation: isolate`), with values 0 to 2 only. These start a stacking
  context: `container-type`, `transform`, `opacity` under 1, `filter`,
  sticky and fixed.
- **Long text inside flex and grid:**
  - a flex or grid child that holds text gets `min-w-0`;
  - a long string with no spaces (an ISIN, a link) gets `wrap-anywhere`;
  - no `hyphens` on Hebrew.
- **`overflow-clip`, not `overflow-hidden`, around anything sticky.**
  `hidden` makes a scroll box, and the sticky part stops sticking.
- **`@container` collapses in a box that shrinks to fit its content**
  (`w-fit`, absolute, a flex item with no basis). Give that box a width.
- **No `100vh`:** `svh` for a layout minimum, `dvh` only for an overlay
  that must fit what is visible.
- **Animate `transform` and `opacity` only;** height only for a fold. A
  chart follows a slider in 200 to 250 ms and takes 400 ms for a one-off
  change; under reduced motion a short fade replaces movement.
- **Headings may balance (`text-balance`).** Text that holds a live figure
  never does: a changing figure would move its lines.
- **Each web font has a fallback face matched to its size,** Hebrew
  included. Safari ignores the ascent and descent overrides, so check it
  there.
- **`<meta name="color-scheme" content="dark">` goes in the page head,** so
  the first paint is already dark.

## Tables

- **A table explains itself.** Each column head, row name and cell says
  what it holds, in the reader's words, with the amount or condition it
  depends on: "בשנה על 10,000 ₪, אחרי מס", not "הכי הרבה" plus a sentence
  that decodes it.
- **When a head, name or cell needs more than it can say, add a "?" beside
  it** (`HelpMark`) that opens the longer explanation on a tap: a glossary
  term's card, or a short text of its own.
- **A "?" explains. That a choice has a catch stays in sight, as a mark
  of its kind ("*", "~" or clock) or in a few words;** what the catch is,
  and why, goes behind it.
- **A sentence above a table may say what the table is about, never what
  one column, row or cell means.** That goes in the head or its "?". Where
  the table's title already says what it is about, keep just the title.

## Lists of products

1. Use a table on a computer and one row per product on a phone, not stacked
   cards.
2. Make the identifier itself the link out (`1148808 ↗`).
3. Put the words in the column head and the short value in the cell. Make
   columns as wide as their content.
4. Show a kind (payout, how it tracks, currency) as a label chip, never as a
   column. A label true of every row in a group shows once, in the group's
   head.
5. Leave out a figure that repeats a label, and a column that is the same on
   every row.
6. The list says what it is sorted by, in words, and sorts only by a figure
   it shows. No row stands out by size, brightness or colour beyond a word
   that states the fact.
