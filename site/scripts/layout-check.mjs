// Checks the built pages for what a screenshot was needed for before (founder, 2026-11-08: "move some manual looking at PNGs checks into a
// test script"), at 1440, 390 and 320 px:
//   wide     a page wider than a phone's screen (the reader scrolls sideways), naming what pokes out;
//   cut      on a phone, words that don't wrap (a chip, a figure) running past the edge of the card or cell they sit in (2026-11-08: the
//            open-question chip of an exposure page's cards at 320);
//   mark     a "?" (HelpMark) on a line of its own, apart from the words it explains (2026-11-08: the rate head of the current account);
//   term     a glossary term (`.term`, which never wraps) wider than the column it stands in, at every width: a whole sentence marked as one
//            term runs out of its column, past the screen on a phone;
//   head     a head of a fee's table or grid (`data-case-head`) whose words run past its column into the next (2026-11-14: a ladder step's
//            "₪" ran into the next step's head at 1440), at every width;
//   overlap  two pieces of text drawn over each other inside one card (`.bg-card`) or one table head (`thead`), at every width (2026-11-22:
//            a company page's fee cap caption, "התקרה בתקנות אחרי גיל 21: 1.05%", ran over the dates caption beside it at 1440);
//   direction  words with Hebrew in them, in a <bdi> or under dir="auto" with no direction of their own, that start with a Latin letter: the
//            browser takes the direction from the first letter and lays the Hebrew out left to right (2026-11-24: a deposit's label sheet
//            cited "ONE ZERO, 'פיקדונות' (טבלת תנאי הפיקדונות…)" read from the left). The kit's MixedName sets the direction; at every width.
//   warning  a caution or blocked callout in a figure's sheet that the smallest phone (320 × 568) shows only after scrolling (2026-11-08:
//            Mercantile's doubt sat last in its sheet, under the source details). Checked on the first figures of each page that carry a
//            doubt or a lock, or a calculated figure's caution "?".
//   side     on a company page, the side list folded over the content on a computer, at 1440, 1425 (a 1440 screen with a classic
//            scrollbar), 1280 and 1024 px, the page wider than the screen there, and a table that scrolls sideways beside the list at 1440 and
//            1425 (below that a table may scroll inside its own card, its first column in place);
//   quote    an ASCII double quote between two Hebrew letters in a company page's product view (`?product=`), which the build's
//            hebrew-quotes check cannot see: only the overview is pre-rendered.
//   keys     on the kit page at 1440, a fee's table or grid (`role=grid`) whose cells the keys do not walk as a spreadsheet's: the left
//            arrow to the next column in reading order and the right arrow back, Home and End to the row's ends, the down arrow to the
//            next row, Tab to the next cell; and a cell not named by its row's and its column's heads.
//   poke     a box with a scrollbar that scrolls sideways (a wide table's own scroller) further than the boxes of what is in it reach,
//            with its own padding, at every width: what it scrolls for is a press area or a frame drawn past them (a ::after), not content too wide, and it draws a
//            scrollbar for nothing (a 44 px press past a fee grid's edge).
//   drag     on the fee page's filled deal at 1440, a fee grid's cell carried by its grip: the place it would land on changing under a pointer
//            that moves a pixel and back (a preview moving the page under the pointer, and the target read from the page with it), the page
//            or a fee's table scrolling sideways while it is carried, and a case's cell that does not swap with the case it is dropped on to
//            its left or above it, or by its grip's menu ("הזזה שמאלה"), or carried from its own surface rather than its grip (2026-11-17:
//            "drag from the empty space too, not just the icon"), with the grab hand there and no words selected meanwhile; a click on a
//            cell's own surface that does not open its case, and a press on a figure in a cell that carries the cell; a part line carried over a case's cell that neither shows the
//            line in its preview nor says why it does not take it (its own first case's cell among them), or over a head that takes it
//            without the line in each case's cell of its column or row; and, on a 900 px screen and on one just as tall as the page, the
//            page's height, its scroll, whether it has a scrollbar, or a fee's table having a scrollbar down changing while a case's cell
//            or a part line is carried with the pointer still or moving a pixel and back (2026-11-15: the bin's room and each preview's
//            height moved the page, and a cell sliding past a grid's foot gave the grid a scrollbar for the slide), a fee's table with a
//            scrollbar down at rest, and the page scrolling by the screen's foot or top other than steadily toward that edge; a part
//            line carried over the parts its fee's cases hold alike whose preview squeezes a tile of the grid or draws one into another
//            row.
//   lines    on the kit page and the fee page's deal at 1440, a fee grid's line between two rows (`data-hairline`, kit/case-table.tsx)
//            over a tile, a part line or a head's words, or one that takes a press (2026-11-20: the line between two rows' heads only).
//   ask      on the fee page's deal, a part that asks its amount typed key by key and given by Enter not holding every digit typed, or given
//            before Enter or the box is left: the toolbox's "מינימום" on every case of the custody fee ("+ חלק לכל המקרים") at 1440 and
//            390, on its first grid row's cases ("+ חלק לכל השורה") and in the open case at 1440: a first keystroke that gives a minimum
//            of 1 ₪ and loses the next digits; and Escape, the box left empty, or the ask's bin pressed with digits typed, adding the part.
//   grip     on the fee page's deal at 390 as a touch phone, with a fee open, a grip (kit/lift.tsx `Grip`) whose tap area is under 44 px
//            wide or tall where a finger lands, or that covers the middle of another control within reach (2026-11-21: the grips drew
//            20 px wide and reached 21 px).
//   form     the indices page's add-an-index panel with a name typed, then the fund panel on the index it saves, at 1440 and 390: a
//            box, a button or a choice drawn over another, the panel scrolling sideways (the four year fields ran over each other's ± at
//            1440, and past the sheet at 390), and a "?" on a field's label line that a finger finds under 44 × 44 px (the box under the
//            line took 6 px of the fee's and the launch year's).
//   id       an id that more than one element of the page carries, at every width: an address's #id lands on the first only (a list
//            drawn twice, beside the content and in a phone's sheet; a card listed under two companies).
//   input    on the kit page, the kit's pieces as a hand uses them, with keys, a mouse and a finger: number fields as they are typed in,
//            sliders, sheets and their close request, a figure's source note, presses through a card's surface, a table's folding strip and
//            a chart dragged by a finger (kit-input-check.mjs says each).
//   held     at 1440, a chart held beside a longer column (a guide's chart beside its explanation, `data-sticky-chart`), the page scrolled
//            along the column: the chart leaving the screen, running under the site's header, or, taller than the room under the header,
//            holding with its foot out of view (its lower part shown only at the column's end) or risen above the window's foot; and its
//            column's anchor (#numbers) landing with the chart's top out of view; a guide's chart (#numbers) not held at all; and, the
//            page halfway along the column and at its end, the Tab key run through the chart: an element in it focused above the window,
//            under the header or below the window's foot, as the focus lands or once the page is still (a chart held by its foot has its
//            title's buttons and controls up there).
//   rule     at 1440, the first phrase on the page that states one rule (`Ruled`), clicked with the mouse: its sheet not showing the
//            rule's own words, the start of its text as the rule's card file holds it, once the file the sheet fetches is in. The check
//            first blocks the card files on a guide and must see the sheet not show them.
//   slider   at 1440, every slider on the page that does not run left to right, writes a value at its ends, or that a mouse's drag from its
//            left end to its right does not carry to its most and back to its least (guidelines/design.md, "Fields"; `sliderRules` in
//            kit-input-check.mjs, whose slider check plants one with every fault on /kit first). The drags write the page's entered values,
//            so the tab's storage is emptied after it.
// Usage: node site/scripts/layout-check.mjs [--part=grids|kit:K/N|pages:K/N] [page path...]   e.g. /guide/current-account /companies/ibi
// --part runs one share of the check, so that machines side by side run the whole of it (GitHub, .github/workflows/ci.yml): `grids` the
// self-test and the fee grids by keys, pointer and finger (keys, lines, drag, ask, grip), `kit:K/N` the K-th of N shares of the checks of
// the kit's pieces by hand (input), and `pages:K/N` the K-th of N shares of the pages at every width, every N-th page from the K-th. With
// no --part, all of it.
// Without paths: every guide, exposure, index and company page (each of a company's products too), the top pages, the kit, and the fee
// page with a filled deal (its link in layout-check-deal.txt). Needs a build (npm run build). Exits 1 when a
// check fails. What a script cannot judge (balance, what draws the eye, whether a change reads as asked) still needs a look.
// layout-check-leftovers.json lists what was there when the check came in (2026-11-08), each with why: a listed finding is reported, not
// failed; a new one fails. A listed one no longer found is said, so the list can shrink.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { frames, newContext, settled } from "./browser.mjs";
import { serveBuild } from "./serve-build.mjs";
import { isRedirectPage } from "./redirect-page.mjs";
import { hebrewQuotes, shownText } from "./hebrew-quotes.mjs";
import { kitInputCheck, sliderRules } from "./kit-input-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const build = join(here, "../build/client");
if (!existsSync(join(build, "index.html")) && !existsSync(join(build, "404.html"))) {
  console.error(`no build at ${build}: run npm run build first`);
  process.exit(2);
}

const WIDTHS = [1440, 390, 320];
const SIDE_WIDTHS = [1440, 1425, 1280, 1024]; // a company page's side list, at 1440 with a classic scrollbar too (1425)
const HEIGHT = { 1440: 900, 390: 844, 320: 568 }; // 320 × 568: the smallest phone the site supports
const SHEET_WIDTH = 320; // where the sheets with a warning are opened
const SHEET_FIGURES = 3; // figures with a warning opened on each page
// tabs open at once at each width (checkWidth): a third of the cores, 4 to 10 (4 on GitHub's four-core runners)
const TABS = Number(process.env.LAYOUT_CHECK_TABS) || Math.max(4, Math.min(10, Math.floor(cpus().length / 3)));
const leftovers = JSON.parse(readFileSync(join(here, "layout-check-leftovers.json"), "utf8")).leftovers;
const listed = (path, width, f) => leftovers.find((l) => path.startsWith(l.pages) && l.width === width && l.check === f.check && l.id === f.id);
const named = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const part = process.argv.slice(2).find((a) => a.startsWith("--part="))?.slice("--part=".length);
const [, partOf, k, n] = part?.match(/^(kit|pages):(\d+)\/(\d+)$/) ?? [];
const share = partOf && [Number(k), Number(n)];
if (part && part !== "grids" && !(share && share[0] >= 1 && share[0] <= share[1])) {
  console.error(`--part=${part}: give --part=grids, --part=kit:K/N or --part=pages:K/N, K from 1 to N`);
  process.exit(2);
}
const grids = !part || part === "grids";
const kit = !part || partOf === "kit";
const paths = part && partOf !== "pages" ? [] : (named.length ? named : defaultPages()).filter((_, i) => !share || i % share[1] === share[0] - 1);
const t0 = Date.now();

const server = await serveBuild(build, { port: 0 });
const base = server.url.replace(/\/$/, "");
const browser = await chromium.launch();
// each check must catch a failure planted on the kit page before its passing on the site counts
const missed = grids ? await selfTest() : [];
const keyFindings = grids ? await keysCheck() : [];
const lineFindings = grids ? await linesCheck() : [];
const dragFindings = grids ? await dragCheck() : [];
const askFindings = grids ? await askCheck() : [];
const gripFindings = grids ? await gripCheck() : [];
const formFindings = grids ? await formsCheck() : [];
const inputFindings = kit ? await kitInputCheck(browser, base, share ?? [1, 1]) : [];
const results = await Promise.all(WIDTHS.map(checkWidth));
await browser.close();
await server.close();
for (const m of missed) console.log(`FAIL  self-test: the ${m} check did not catch the failure planted on /kit`);

let failed = missed.length;
for (const f of keyFindings) {
  failed++;
  console.log(`FAIL  /kit at 1440\n      keys: ${f.where}: ${f.detail}`);
}
for (const f of lineFindings) {
  failed++;
  console.log(`FAIL  ${f.where} at 1440\n      lines: ${f.detail}`);
}
for (const f of dragFindings) {
  failed++;
  console.log(`FAIL  the fee page's deal at 1440\n      drag: ${f}`);
}
for (const f of askFindings) {
  failed++;
  console.log(`FAIL  the fee page's deal at ${f.width}\n      ask: ${f.detail}`);
}
for (const f of gripFindings) {
  failed++;
  console.log(`FAIL  ${f.where} at 390\n      grip: ${f.detail}`);
}
for (const f of formFindings) {
  failed++;
  console.log(`FAIL  ${f.where} at ${f.width}\n      form: ${f.detail}`);
}
for (const f of inputFindings) {
  failed++;
  console.log(`FAIL  /kit\n      input: ${f}`);
}
let sheets = 0;
let ruleSheets = 0;
let known = 0;
const used = new Set();
for (const [i, width] of WIDTHS.entries()) {
  for (const r of results[i]) {
    sheets += r.sheets;
    ruleSheets += r.ruleSheets;
    const fresh = [];
    for (const f of r.findings) {
      const l = listed(r.path, width, f);
      if (l) {
        known++;
        used.add(l);
      } else fresh.push(f);
    }
    if (!fresh.length) continue;
    failed++;
    console.log(`FAIL  ${r.path} at ${width}`);
    for (const f of fresh) console.log(`      ${f.check}: ${f.detail}`);
  }
}
// guide pages checked with no rule card opened from any of their phrases: the rule check found nothing to try, so it passed nothing, and a
// guide whose phrases stopped opening their cards would pass in silence
const guidePages = paths.filter((p) => p.startsWith("/guide/"));
const guideCards = results[WIDTHS.indexOf(1440)].filter((r) => r.path.startsWith("/guide/")).reduce((n, r) => n + r.ruleSheets, 0);
if (guidePages.length && !guideCards) {
  failed++;
  console.log(`FAIL  the guide pages at 1440\n      rule: ${guidePages.length} guide pages checked and no rule card opened from a phrase on any of them`);
}
// a full run says which listed leftovers are gone, so the list can shrink (a share of the pages can't tell: a leftover's pages may be in another)
if (!named.length && !part) for (const l of leftovers.filter((l) => !used.has(l))) console.log(`GONE  ${l.pages} at ${l.width}, ${l.check} ${l.id}: no longer found; remove it from layout-check-leftovers.json`);
console.log(
  `\n${failed ? `${failed} failed` : "all passed"}${part ? ` (part ${part})` : ""}${known ? ` (${known} listed in layout-check-leftovers.json)` : ""}: ${paths.length} pages at ${WIDTHS.join(", ")} px (page width, "?" marks, terms), ${sheets} sheets with a warning opened at ${SHEET_WIDTH} × ${HEIGHT[SHEET_WIDTH]}, ${ruleSheets} rule cards opened from their phrases at 1440; ${((Date.now() - t0) / 1000).toFixed(0)} s`,
);
process.exit(failed ? 1 : 0);

/**
 * The keys of every fee's table and grid on the kit page at 1440 (`keys` above), after a grid whose cells take no keys is planted there
 * (a copy of the first, which React does not drive) and caught. Returns what failed, the planted grid's catch among them as a miss where
 * it was not caught.
 */
async function keysCheck() {
  const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(base + "/kit", { waitUntil: "networkidle" });
  await page.evaluate(settled);
  await page.evaluate(() => {
    const grid = document.querySelector("[role=grid][data-span-table]");
    if (!grid) return;
    const copy = grid.cloneNode(true);
    copy.id = "planted-keys";
    for (const el of copy.querySelectorAll("[id]")) el.id = `planted-${el.id}`;
    document.querySelector("main").append(copy);
  });
  const found = [];
  const grids = page.locator("[role=grid][data-span-table]");
  const at = () =>
    page.evaluate(() => {
      const c = document.activeElement?.closest("[role=gridcell]");
      return c ? { row: Number(c.dataset.row), from: Number(c.dataset.from) } : null;
    });
  for (let i = 0, n = await grids.count(); i < n; i++) {
    const grid = grids.nth(i);
    const where = await grid.evaluate((g, k) => g.id || `grid ${k + 1} (${g.closest("[data-demo]")?.getAttribute("data-demo") ?? "kit"})`, i);
    const fails = [];
    const named = await grid.evaluate((g) => [...g.querySelectorAll("[role=gridcell]")].every((c) => (c.getAttribute("aria-labelledby") ?? "").split(" ").filter((id) => document.getElementById(id)).length >= 2));
    if (!named) fails.push("a cell is not named by its row's and its column's heads");
    const cells = grid.locator("[role=gridcell]");
    if ((await cells.count()) >= 2) {
      await cells.first().focus();
      const start = await at();
      const rowOf = (r) => grid.evaluate((g, row) => [...g.querySelectorAll(`[role=gridcell][data-row="${row}"]`)].map((c) => Number(c.dataset.from)).toSorted((a, b) => a - b), r);
      const row = start ? await rowOf(start.row) : [];
      const rows = await grid.evaluate((g) => new Set([...g.querySelectorAll("[role=gridcell]")].map((c) => c.dataset.row)).size);
      if (!start) fails.push("its first cell takes no focus");
      else if (row.length > 1) {
        await page.keyboard.press("ArrowLeft");
        const next = await at();
        if (!next || next.row !== start.row || next.from <= start.from) fails.push("the left arrow did not go on to the next column");
        await page.keyboard.press("ArrowRight");
        if ((await at())?.from !== start.from) fails.push("the right arrow did not go back");
        await page.keyboard.press("End");
        if ((await at())?.from !== row.at(-1)) fails.push("End did not go to the row's end");
        await page.keyboard.press("Home");
        if ((await at())?.from !== row[0]) fails.push("Home did not go to the row's start");
        await page.keyboard.press("Tab");
        const tabbed = await at();
        if (!tabbed || tabbed.from <= row[0]) fails.push("Tab did not go to the next cell");
        await page.keyboard.press("Shift+Tab");
      }
      if (start && rows > 1) {
        await cells.first().focus();
        await page.keyboard.press("ArrowDown");
        if ((await at())?.row !== start.row + 1) fails.push("the down arrow did not go to the next row");
      }
    }
    if (where === "planted-keys") {
      if (!fails.length) found.push({ where: "self-test", detail: "the keys check did not catch the grid planted on /kit" });
    } else for (const detail of fails) found.push({ where, detail });
  }
  await ctx.close();
  return found;
}

/**
 * The hairlines of the fee grids (`lines` above), on the kit page and the fee page's deal at 1440, after a grid with a hairline over a
 * row's head is planted on the kit page (a copy of the kit's first grid) and caught. Returns what failed, each with the page it was found on,
 * the planted grid's catch among them as a miss where it was not caught.
 */
async function linesCheck() {
  const found = [];
  const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(base + "/kit", { waitUntil: "networkidle" });
  await page.evaluate(settled);
  const kit = await page.evaluate(gridLines, "[data-case-grid]");
  if (!kit.hairlines) found.push({ where: "/kit", detail: "no fee grid draws a hairline" });
  for (const detail of kit.findings) found.push({ where: "/kit", detail });
  await page.evaluate(() => {
    const grid = [...document.querySelectorAll("[data-case-grid]")].find((g) => g.querySelector('[data-hairline="row"]'));
    if (!grid) return;
    const copy = grid.cloneNode(true);
    if (!(copy instanceof HTMLElement)) return;
    copy.id = "planted-lines";
    for (const el of copy.querySelectorAll("[id]")) el.id = `planted-${el.id}`;
    document.querySelector("main").append(copy);
    // the line between the first two rows, moved from the room between them down onto the second row's head's words
    const line = copy.querySelector('[data-hairline="row"]');
    const words = line && copy.querySelectorAll("[role=rowheader] [data-head-words]")[1];
    if (words) line.style.translate = `0 ${words.getBoundingClientRect().top + 10 - line.getBoundingClientRect().top}px`;
  });
  const planted = await page.evaluate(gridLines, "#planted-lines");
  if (!planted.findings.some((f) => f.includes("a hairline"))) found.push({ where: "/kit", detail: "self-test: the lines check did not catch the hairline planted over a grid's row head" });
  await ctx.close();
  const file = join(here, "layout-check-deal.txt");
  if (existsSync(file)) {
    const deal = await newContext(browser, { viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    const p = await deal.newPage();
    await p.goto(base + readFileSync(file, "utf8").trim(), { waitUntil: "networkidle" });
    await p.evaluate(settled);
    const on = await p.evaluate(gridLines, "[data-case-grid]");
    if (!on.hairlines) found.push({ where: "the fee page's deal", detail: "no fee grid draws a hairline" });
    for (const detail of on.findings) found.push({ where: "the fee page's deal", detail });
    await deal.close();
  }
  return found;
}

/**
 * form: the add-an-index panel of the indices page (`IndexPanel`, "בחירת מדד", then "מדד אחר"), with a name typed, then the fund panel
 * its save opens, at 1440 and 390 (`formIssues`). Returns each issue with where and at what width it was seen.
 */
async function formsCheck() {
  const where = "the index page's add-an-index panel";
  const fundWhere = "the fund panel on an added index";
  const found = [];
  for (const width of /** @type {const} */ ([1440, 390])) {
    /** @type {import("playwright").BrowserContext} */
    const ctx = await newContext(browser, { viewport: { width, height: HEIGHT[width] }, colorScheme: "dark", ...(width < 1024 ? { hasTouch: true, isMobile: true } : {}) });
    const page = await ctx.newPage();
    await page.goto(base + "/indices/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /בחירת מדד/ }).first().click();
    await page.getByText("מדד אחר", { exact: true }).first().click();
    await page.locator("dialog[open] input:visible").first().fill("MSCI Europe");
    await page.evaluate(settled);
    for (const detail of await page.evaluate(formIssues)) found.push({ where, width, detail });
    // the index given, its fund panel opens: its fields' "?" marks among its pieces
    const panel = page.locator("dialog[open]").first();
    await panel.locator('[role=radio][aria-label="יורו"]:visible').click();
    // the four calendar years before this one, as the form asks them (index-years.ts `yearsAsked`)
    const last = new Date().getFullYear() - 1;
    for (const year of [last, last - 1, last - 2, last - 3]) {
      await panel.getByLabel(String(year), { exact: true }).fill("10");
      await page.keyboard.press("Tab");
    }
    await panel.locator("button:visible", { hasText: /^שמירה והוספת קרן על המדד$/ }).click();
    await page.locator("dialog[open]").getByText("שנת ההשקה").first().waitFor();
    await page.evaluate(settled);
    for (const detail of await page.evaluate(formIssues)) found.push({ where: fundWhere, width, detail });
    await ctx.close();
  }
  return found;
}

/**
 * In the page: what is wrong with the open panel's layout, each in words: a box, a button or a choice drawn over another, the panel
 * scrolling sideways or a piece running past its edge, and a field label's "?" under 44 × 44 px. Two pieces are compared only within one
 * layer: the panel's footer stays at the sheet's foot (sticky) over what scrolls under it, by design.
 */
function formIssues() {
  /**
   * The nearest box over `e` that stays put while the panel scrolls (sticky or fixed), or null: the layer `e` is drawn in.
   * @param {Element} e
   * @returns {Element | null}
   */
  function layerOf(e) {
    const up = e.parentElement;
    return up === null ? null : ["sticky", "fixed"].includes(getComputedStyle(up).position) ? up : layerOf(up);
  }
  const d = [...document.querySelectorAll("dialog")].find((x) => x.open);
  if (!d) return ["no panel open"];
  const out = [];
  for (const e of [d, ...d.querySelectorAll("*")]) {
    const cs = getComputedStyle(e);
    if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 1) out.push(`scrolls sideways: ${e.tagName.toLowerCase()} ${e.scrollWidth} px of content in ${e.clientWidth}`);
  }
  const items = [...d.querySelectorAll("input, textarea, button, [role=radio]")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
    })
    .map((e) => {
      const said = (e.getAttribute("aria-label") ?? e.textContent).trim();
      return { e, r: e.getBoundingClientRect(), name: (said === "" ? e.tagName : said).slice(0, 30), layer: layerOf(e) };
    });
  for (const [i, a] of items.entries())
    for (const b of items.slice(i + 1)) {
      if (a.e.contains(b.e) || b.e.contains(a.e) || a.layer !== b.layer) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) out.push(`"${a.name}" and "${b.name}" are drawn over each other (${Math.round(w)} × ${Math.round(h)} px)`);
    }
  const panel = d.getBoundingClientRect();
  for (const x of items) if (x.r.right > panel.right + 1 || x.r.left < panel.left - 1) out.push(`"${x.name}" runs past the panel's edge`);
  // each "?" on a field's label line brought into view: where a finger lands on it, up, down and to each side of its middle, it is 44 px
  // both ways (the field's box, drawn after it just under the line, takes what its area reaches into)
  for (const mark of d.querySelectorAll(".field-label button.help-mark")) {
    mark.scrollIntoView({ block: "center" });
    const r = mark.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hits = (/** @type {number} */ dx, /** @type {number} */ dy) => mark.contains(document.elementFromPoint(x + dx, y + dy));
    if (!hits(0, 0)) continue;
    const reach = (/** @type {number} */ dx, /** @type {number} */ dy) => [...Array(40).keys()].findIndex((n) => !hits(dx * (n + 1), dy * (n + 1)));
    const tall = reach(0, -1) + reach(0, 1) + 1;
    const wide = reach(-1, 0) + reach(1, 0) + 1;
    if (tall < 44 || wide < 44) out.push(`"${mark.getAttribute("aria-label") ?? "?"}" takes a finger over ${wide} × ${tall} px, under 44`);
  }
  return out;
}

/**
 * The grips at 390 as a touch phone (`grip` above): on the kit page, after a grip that reaches only its own width is planted there and
 * caught; then on the fee page's deal with its first fee open, so the grips of its prices and parts show. Returns what failed, each with
 * where; the planted grip's catch is a miss where it was not caught.
 */
async function gripCheck() {
  const found = [];
  const open = async (path) => {
    const ctx = await newContext(browser, { viewport: { width: 390, height: HEIGHT[390] }, colorScheme: "dark", hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(settled);
    return { ctx, page };
  };
  const kit = await open("/kit");
  const planted = await kit.page.evaluate(() => {
    const grip = document.querySelector("button[data-grip]");
    if (!grip) return false;
    const copy = grip.cloneNode(true);
    copy.id = "planted-grip";
    copy.classList.remove("tap-wide");
    copy.classList.add("tap-area");
    const box = Object.assign(document.createElement("div"), { id: "planted-grip-box" });
    box.style.cssText = "padding:40px;display:flex";
    box.append(copy);
    document.querySelector("main").append(box);
    return true;
  });
  if (!planted) found.push({ where: "/kit", detail: "no grip on the kit page to plant a narrow copy of" });
  else {
    const caught = await kit.page.evaluate(gripReach, "#planted-grip-box");
    if (!caught.some((f) => f.includes("wide"))) found.push({ where: "/kit", detail: "self-test: the grip check did not catch the narrow grip planted on /kit" });
  }
  await kit.ctx.close();
  const file = join(here, "layout-check-deal.txt");
  if (!existsSync(file)) return found;
  const deal = await open(readFileSync(file, "utf8").trim());
  // the first fee opened, as a tap on its head does, so its prices' and parts' grips show
  await deal.page.evaluate(() => document.querySelector("[data-fee-head]")?.click());
  await deal.page.evaluate(settled);
  const grips = await deal.page.locator("button[data-grip]").count();
  if (!grips) found.push({ where: "the fee page's deal", detail: "no grip found with a fee open" });
  for (const detail of await deal.page.evaluate(gripReach, "main")) found.push({ where: "the fee page's deal", detail });
  await deal.ctx.close();
  return found;
}

// Runs in the page. Each grip in `within`, brought onto the screen: from its middle, how far a finger may land across and down and still hit
// it (`elementFromPoint`, which counts its ::after area as its own), and whether its area covers the middle of another control within
// 44 px of it. Returns what failed.
function gripReach(within) {
  const out = [];
  const CONTROL = "button, a[href], input, select, textarea, [role=button], summary";
  const owns = (g, x, y) => {
    const at = document.elementFromPoint(x, y);
    return !!at && (at === g || g.contains(at));
  };
  for (const g of document.querySelector(within)?.querySelectorAll("button[data-grip]") ?? []) {
    g.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const r = g.getBoundingClientRect();
    if (!r.width) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const span = (dx, dy) => {
      let a = 0, b = 0;
      while (a < 40 && owns(g, cx - (a + 1) * dx, cy - (a + 1) * dy)) a++;
      while (b < 40 && owns(g, cx + (b + 1) * dx, cy + (b + 1) * dy)) b++;
      return a + b + 1;
    };
    const across = span(1, 0), down = span(0, 1);
    const name = g.getAttribute("aria-label") ?? "a grip";
    if (across < 44) out.push(`"${name}": its tap area is ${across} px wide (44 at least)`);
    if (down < 44) out.push(`"${name}": its tap area is ${down} px tall (44 at least)`);
    for (const c of document.querySelectorAll(CONTROL)) {
      if (c === g || g.contains(c) || c.contains(g)) continue;
      const q = c.getBoundingClientRect();
      if (!q.width || !q.height) continue;
      const mx = q.left + q.width / 2, my = q.top + q.height / 2;
      if (Math.abs(mx - cx) > 44 || Math.abs(my - cy) > 44) continue;
      if (owns(g, mx, my)) out.push(`"${name}": its tap area covers the middle of "${(c.getAttribute("aria-label") || c.textContent || c.tagName).trim().slice(0, 40)}"`);
    }
  }
  return out;
}

// Runs in the page. The hairlines of the fee grids in `within` (kit/case-table.tsx, `data-hairline`), each against every cell, part line
// and head's words of its grid, and its pointer events. Returns how many hairlines there were and what failed.
function gridLines(within) {
  const findings = [];
  let hairlines = 0;
  const box = (el) => el.getBoundingClientRect();
  const crosses = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const words = (el) => el.innerText.trim().replace(/\s+/g, " ").slice(0, 30);
  for (const grid of document.querySelectorAll(within)) {
    const name = grid.id || grid.getAttribute("aria-label") || "a fee grid";
    const lines = [...grid.querySelectorAll("[data-hairline]")].filter((h) => box(h).width > 0 && box(h).height > 0);
    hairlines += lines.length;
    const things = [...grid.querySelectorAll("[role=gridcell], [data-part-cell], [data-head-words]")];
    for (const h of lines) {
      const r = box(h);
      const over = things.filter((t) => crosses(box(t), r));
      if (over.length) findings.push(`${name}: a hairline (${h.dataset.hairline}) runs over ${over.length} cells, lines or heads' words (${over.slice(0, 2).map(words).join(" | ")})`);
      if (getComputedStyle(h).pointerEvents !== "none") findings.push(`${name}: a hairline (${h.dataset.hairline}) takes a press`);
    }
  }
  return { hairlines, findings };
}

/**
 * A part that asks its amount, on the fee page's filled deal (`ask` above): the toolbox's "מינימום" pressed with the toolbox on every case
 * of the custody fee ("+ חלק לכל המקרים", at 1440 and 390), on its first grid row's cases ("+ חלק לכל השורה", at 1440) and in the open
 * case (its minimum taken away first, at 1440). Each box is typed key by key: nothing is given while typing, and Enter gives every digit typed. In every
 * case's ask, Escape and a box left empty add nothing, and its bin pressed with digits typed drops it. Returns what failed, each with its
 * width.
 */
async function askCheck() {
  const file = join(here, "layout-check-deal.txt");
  if (!existsSync(file)) return [];
  const dealPath = readFileSync(file, "utf8").trim();
  const found = [];
  const fail = (width, detail) => found.push({ width, detail });
  const open = async (width) => {
    const ctx = await newContext(browser, { viewport: { width, height: HEIGHT[width] }, colorScheme: "dark", hasTouch: width < 600 });
    const page = await ctx.newPage();
    await page.goto(base + dealPath, { waitUntil: "networkidle" });
    await page.evaluate(settled);
    const fee = await page.evaluate(() => {
      const head = [...document.querySelectorAll("[data-fee-head]")].find((h) => h.textContent.includes("דמי ניהול פיקדון ניירות ערך"));
      head?.parentElement.setAttribute("data-ask-fee", "");
      return !!head;
    });
    return { ctx, page, fee: fee ? page.locator("[data-ask-fee]") : null };
  };
  // the minimum's words wherever the custody fee states it ("מינימום 15 ₪ לכל חיוב"), its cells' and its rows' alike
  const minimums = (page) => page.locator("[data-ask-fee]").evaluate((f) => [...f.querySelectorAll("[role=gridcell], [data-every-cell]")].map((c) => c.innerText.replace(/\s+/g, " ").trim()).filter((t) => t.includes("מינימום")));
  const typeIn = async (page, width, where, digits) => {
    const box = await page.evaluate(() => document.activeElement?.matches("input[data-figure]") ? document.activeElement.id : null);
    if (!box) return fail(width, `${where}: the box asking the amount did not take the focus`), false;
    for (const [i, d] of [...digits].entries()) {
      await page.keyboard.type(d);
      const still = await page.evaluate(([id, typed]) => { const el = document.getElementById(id); return !!el && document.activeElement === el && el.value === typed; }, [box, digits.slice(0, i + 1)]);
      if (!still) return fail(width, `${where}: after "${digits.slice(0, i + 1)}" typed key by key the box asking the amount is gone or no longer holds it (given before Enter)`), false;
    }
    return true;
  };
  const askEvery = async (page, fee, row) => {
    const add = fee.locator(row ? 'button[aria-label^="הוספת חלק לכל השורה"]' : 'button[aria-label="הוספת חלק לכל המקרים"]').first();
    if (!(await add.count())) return false;
    await add.scrollIntoViewIfNeeded();
    // the row's plus shows under a pointer over its row: pressed as the keyboard would; it opens the toolbox on those cases
    await add.evaluate((b) => b.click());
    await page.evaluate(settled);
    // a phone's sheet shows one group at a time: its bounds' group first
    const group = page.locator("[data-tool-sheet] button").filter({ hasText: "מינימום ומקסימום" }).first();
    if (await group.count()) await group.evaluate((b) => b.click());
    const min = page.locator('button[data-part="min"]:not([disabled])').first();
    if (!(await min.count())) return false;
    await min.evaluate((b) => b.click());
    await page.evaluate(settled);
    return true;
  };
  for (const width of [1440, 390]) {
    // every case: typed key by key and given by Enter
    {
      const { ctx, page, fee } = await open(width);
      if (!fee || !(await askEvery(page, fee, false))) fail(width, `the toolbox on every case of the custody fee ("+ חלק לכל המקרים") offers no "מינימום"`);
      else if (await typeIn(page, width, `"+ חלק לכל המקרים"`, "15")) {
        await page.keyboard.press("Enter");
        await page.evaluate(settled);
        const said = await minimums(page);
        if (!said.some((t) => /מינימום 15 ₪/.test(t))) fail(width, `"+ חלק לכל המקרים": "15" typed and Enter gave no "מינימום 15 ₪" (${said.join(" | ") || "no minimum"})`);
      }
      await ctx.close();
    }
    // every case: Escape, then the box left empty, add nothing
    {
      const { ctx, page, fee } = await open(width);
      if (fee && (await askEvery(page, fee, false)) && (await typeIn(page, width, `"+ חלק לכל המקרים"`, "7"))) {
        await page.keyboard.press("Escape");
        await page.keyboard.press("Tab");
        await page.evaluate(settled);
        const said = await minimums(page);
        if (said.length) fail(width, `"+ חלק לכל המקרים": Escape, then the empty box left, added a minimum (${said.join(" | ")})`);
      }
      await ctx.close();
    }
    // every case: the ask's bin pressed with digits typed drops it, adding nothing
    {
      const { ctx, page, fee } = await open(width);
      if (fee && (await askEvery(page, fee, false)) && (await typeIn(page, width, `"+ חלק לכל המקרים"`, "9"))) {
        await page.locator("input[data-figure]:focus").locator("xpath=ancestor::*[@data-liftable][1]").locator("button").last().click();
        await page.evaluate(settled);
        const said = await minimums(page);
        const asking = await page.evaluate(() => !!document.querySelector('input[id$="-min-across"]'));
        if (said.length || asking) fail(width, `"+ חלק לכל המקרים": the ask's bin pressed with "9" typed ${said.length ? `added a minimum (${said.join(" | ")})` : "left the ask standing"}`);
      }
      await ctx.close();
    }
  }
  // a grid row's "+ חלק לכל השורה", at 1440
  {
    const { ctx, page, fee } = await open(1440);
    if (!fee || !(await askEvery(page, fee, true))) fail(1440, `the toolbox on the custody fee's first grid row ("+ חלק לכל השורה") offers no "מינימום"`);
    else if (await typeIn(page, 1440, `"+ חלק לכל השורה"`, "15")) {
      await page.keyboard.press("Enter");
      await page.evaluate(settled);
      const said = await minimums(page);
      if (!said.length || !said.every((t) => /מינימום 15 ₪/.test(t))) fail(1440, `"+ חלק לכל השורה": "15" typed and Enter did not give "מינימום 15 ₪" in the row (${said.join(" | ") || "no minimum"})`);
    }
    await ctx.close();
  }
  // the open case's own prompt: the deal opens on a case with a minimum; taken away, the toolbox's "מינימום" asks it again, at 1440
  {
    const { ctx, page } = await open(1440);
    const bin = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button[aria-label="להסיר מהמקרה: מינימום"]')].find((x) => x.checkVisibility());
      b?.click();
      return !!b;
    });
    await page.evaluate(settled);
    const tool = page.locator("button").filter({ hasText: /^מינימום$/ }).first();
    if (!bin || !(await tool.count())) fail(1440, `the open case has no minimum to take away and ask again from the toolbox`);
    else {
      await tool.click();
      await page.evaluate(settled);
      if (await typeIn(page, 1440, "the open case's prompt", "250")) {
        await page.keyboard.press("Enter");
        await page.evaluate(settled);
        const boxes = await page.evaluate(() => [...document.querySelectorAll("input[data-figure]")].filter((i) => /-min-min$/.test(i.id)).map((i) => i.value));
        if (!boxes.includes("250")) fail(1440, `the open case's prompt: "250" typed and Enter gave no minimum of 250 (${boxes.join(" | ") || "no minimum's box"})`);
      }
    }
    await ctx.close();
  }
  return found;
}

/**
 * A fee grid's cells carried by their grips on the fee page's filled deal at 1440 (`drag` above), on a screen tall enough that the page
 * never scrolls under the carried thing. A part line carried down the grid's first column, the pointer moved a pixel aside and back at
 * every step: the place it would land on (`data-drop-over`) is one place at each point, and neither the page nor a fee's table scrolls
 * sideways meanwhile. A case's cell dropped on the cell to its left, one dropped on the cell above it, and one moved by its grip's menu
 * ("הזזה שמאלה") swap with the case there, and so does one carried from its own surface (its padding or its plain words, not its grip),
 * which shows the grab hand and selects no words; a click there without moving opens its case, and a press on a figure in a cell carries
 * nothing. The one cell of a row, dropped on the first row's head, moves its row there. Returns what failed.
 */
async function dragCheck() {
  const file = join(here, "layout-check-deal.txt");
  if (!existsSync(file)) return [];
  const dealPath = readFileSync(file, "utf8").trim();
  const found = [];
  const open = async () => {
    const ctx = await newContext(browser, { viewport: { width: 1440, height: 2400 }, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(base + dealPath, { waitUntil: "networkidle" });
    await page.evaluate(settled);
    // the grid 200 px from the screen's top, far from both edges, where the page would scroll under the carried thing
    await page.locator("[data-case-grid]").first().evaluate((g) => window.scrollBy(0, g.getBoundingClientRect().top - 200));
    await page.evaluate(settled);
    return { ctx, page, grid: page.locator("[data-case-grid]").first() };
  };
  const cellAt = (grid, row, from) => grid.locator(`[role=gridcell][data-row="${row}"][data-from="${from}"]`).first();
  const words = async (el) => (await el.innerText()).trim().replace(/\s+/g, " ").slice(0, 40);
  const lift = async (page, el) => {
    await el.hover();
    const b = await el.locator("[data-grip]").first().boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 12, b.y + b.height / 2 + 4, { steps: 4 });
  };
  // a point on a cell's own surface, its padding or its plain words, away from its grip, figures, fields, buttons and knobs (kit/choice.tsx,
  // `onOwnSurface`): from its foot up, from its start in, the first such point under the pointer
  const surface = (el) =>
    el.evaluate((c) => {
      const own = "a, button:not([data-pick-card]), input, select, textarea, label, summary, [role=button], [role=slider], [data-lift], [data-grip-box], [data-knob-strip]";
      const r = c.getBoundingClientRect();
      for (let y = r.bottom - 6; y > r.top + 4; y -= 3)
        for (let x = r.right - 34; x > r.left + 14; x -= 3) {
          const t = document.elementFromPoint(x, y);
          if (t && c.contains(t) && !t.closest(own)) return { x, y };
        }
      return null;
    });
  // carried from its own surface, not its grip, the pointer moving as `lift` moves it
  const liftBody = async (page, el) => {
    const p = await surface(el);
    if (!p) return null;
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x - 12, p.y + 4, { steps: 4 });
    return p;
  };
  const dropOn = async (page, el) => {
    const b = await el.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 24), { steps: 8 });
    await page.mouse.up();
    await page.evaluate(settled);
  };
  // the case cells of the grid (not a part line's, not an empty place), by line and column
  const caseCells = (grid) => grid.evaluate((g) => [...g.querySelectorAll("[role=gridcell][data-liftable]:not([data-part-cell])")].map((c) => ({ row: Number(c.dataset.row), from: Number(c.dataset.from) })));

  for (const f of await steadyCheck(dealPath, cellAt, lift)) found.push(f);
  // a part line carried down the first column
  {
    const { ctx, page, grid } = await open();
    const line = grid.locator("[data-part-cell]").first();
    if (!(await line.count())) found.push("the deal's first grid has no part line to carry");
    else {
      await lift(page, line);
      // every place that takes it shows so: its frame drawn on what it wraps, or on the filled face inside that would cover it
      const hidden = await page.evaluate(() =>
        [...document.querySelectorAll("[data-span-table] [data-drop-zone]")].flatMap((z) => {
          const box = z.getBoundingClientRect();
          const face = [...z.querySelectorAll(":scope > *, :scope > * > *")].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width >= box.width - 2 && r.height >= box.height - 2;
          }).at(-1);
          const filled = (e) => !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(e).backgroundColor);
          const top = face && filled(face) ? face : z.firstElementChild;
          return top && getComputedStyle(top).outlineStyle === "none" ? [z.innerText.trim().replace(/\s+/g, " ").slice(0, 30)] : [];
        }),
      );
      if (hidden.length) found.push(`${hidden.length} places that take a carried part line show no frame under their filled face (${hidden.slice(0, 3).join(" | ")})`);
      const geo = await grid.evaluate((g) => {
        const h = g.querySelector("[role=columnheader]").getBoundingClientRect();
        const r = g.getBoundingClientRect();
        return { x: Math.round(h.left + h.width / 2), top: Math.round(r.top), bottom: Math.round(r.bottom + 80) };
      });
      const over = () => page.evaluate(() => document.querySelector("[data-drop-over]")?.getAttribute("data-drop-key") ?? "-");
      const sideways = () => page.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll("[data-span-table]")].map((t) => t.scrollWidth - t.clientWidth)));
      const moved = [];
      let wide = 0;
      for (let y = geo.top; y <= geo.bottom; y += 4) {
        const seen = [];
        for (const dx of [0, 1, 0]) {
          await page.mouse.move(geo.x + dx, y);
          seen.push(await over());
        }
        if (new Set(seen).size > 1) moved.push(y - geo.top);
        wide = Math.max(wide, await sideways());
      }
      if (moved.length) found.push(`a carried part line's landing place changed under a pointer that moved a pixel and back, ${moved.length} times (at ${moved.slice(0, 6).join(", ")} px down the grid)`);
      if (wide > 0) found.push(`the page or a fee's table scrolled sideways by ${wide} px while a part line was carried`);
      await page.keyboard.press("Escape");
      await page.mouse.up();
    }
    await ctx.close();
  }
  // each part line carried over the parts its fee's cases hold alike, whose preview puts it in every case, adding lines under rows: no tile
  // of the grid squeezed or reaching into another row while the preview shows (its rows held by what stands on them, case-table.tsx)
  {
    const { ctx, page, grid } = await open();
    const lines = await grid.locator("[data-part-cell]").count();
    let shown = 0;
    for (let k = 0; k < lines; k++) {
      await lift(page, grid.locator("[data-part-cell]").nth(k));
      const every = page.locator("li[data-fee]").filter({ has: grid }).locator("[data-every-case]").first();
      const b = (await every.count()) ? await every.boundingBox() : null;
      if (b) {
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
        await page.evaluate(settled);
        const bad = await grid.evaluate((g) => {
          if (!g.closest("li")?.querySelector("[data-every-case] [data-drop-over], [data-every-case][data-drop-over]") && !document.querySelector("[data-drop-over] [data-every-case]")) return null;
          const tiles = [...g.querySelectorAll("[role=gridcell], [role=rowheader]")].filter((el) => !el.closest("[data-lift-ghost]")).map((el) => ({ el, r: el.getBoundingClientRect(), row: el.closest("[data-grid-row]") }));
          const words = (el) => el.innerText.trim().replace(/\s+/g, " ").slice(0, 24);
          const out = tiles.filter((t) => t.r.width > 0 && t.r.height < 20).map((t) => `"${words(t.el)}" ${Math.round(t.r.height)} px tall`);
          for (const a of tiles)
            for (const o of tiles)
              if (a.row !== o.row && a.el !== o.el && Math.min(a.r.right, o.r.right) - Math.max(a.r.left, o.r.left) > 2 && Math.min(a.r.bottom, o.r.bottom) - Math.max(a.r.top, o.r.top) > 2) out.push(`"${words(a.el)}" over "${words(o.el)}"`);
          return out;
        });
        if (bad) shown++;
        if (bad?.length) found.push(`a part line carried over the parts every case holds alike: the grid's preview ${bad.slice(0, 3).join(", ")}`);
      }
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page.evaluate(settled);
    }
    if (!shown) found.push("no part line of the deal's first grid previews over the parts its fee's cases hold alike");
    await ctx.close();
  }
  for (const f of await previewCheck(open)) found.push(f);
  // a case's cell dropped on the cell to its left, and on the cell above it, carried by its grip; and one carried from its own surface
  // (a press on its padding or its plain words, moved), the grab hand over it, no words selected while it is carried
  for (const [way, how] of [["left", "grip"], ["above", "grip"], ["left", "surface"]]) {
    const { ctx, page, grid } = await open();
    const cells = await caseCells(grid);
    const pair =
      way === "left"
        ? cells.filter((c) => c.from === 0 && cells.some((o) => o.row === c.row && o.from === 1)).map((c) => [c, { row: c.row, from: 1 }])[0]
        : (() => {
            const first = cells.filter((c) => c.from === 0).sort((a, b) => a.row - b.row);
            return first.length > 1 ? [first[1], first[0]] : undefined;
          })();
    if (!pair) found.push(`the deal's first grid has no two cases side by side to swap ${way === "left" ? "across" : "down"}`);
    else {
      const [at, to] = pair;
      const a = await words(cellAt(grid, at.row, at.from));
      const b = await words(cellAt(grid, to.row, to.from));
      const by = how === "surface" ? " carried from its own surface, not its grip," : "";
      if (how === "surface") {
        const cell = cellAt(grid, at.row, at.from);
        const p = await surface(cell);
        const hand = p && (await page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)).cursor, p));
        if (!p) found.push(`a case's cell ("${a}") has no point of its own surface to press`);
        else if (hand !== "grab") found.push(`the pointer over a case's cell's own surface ("${a}") is "${hand}", not the grab hand`);
        await liftBody(page, cell);
        const carried = await page.evaluate(() => !!document.querySelector("[data-lift-ghost]"));
        if (!carried) found.push(`a case's cell ("${a}") pressed on its own surface and moved was not carried`);
        // the words under the pointer's way are not selected while it is carried
        const t = await cellAt(grid, to.row, to.from).boundingBox();
        await page.mouse.move(t.x + t.width / 2, t.y + Math.min(t.height / 2, 24), { steps: 8 });
        const picked = await page.evaluate(() => String(getSelection()).trim());
        if (picked) found.push(`carrying a case's cell from its own surface selected words: "${picked.replace(/\s+/g, " ").slice(0, 40)}"`);
        // let go where it is: the cell there, measured again, would be its preview's
        await page.mouse.up();
        await page.evaluate(settled);
      } else {
        await lift(page, cellAt(grid, at.row, at.from));
        await dropOn(page, cellAt(grid, to.row, to.from));
      }
      const a2 = await words(cellAt(grid, at.row, at.from));
      const b2 = await words(cellAt(grid, to.row, to.from));
      if (a2 !== b || b2 !== a) found.push(`a case's cell${by} dropped on the cell ${way === "left" ? "to its left" : "above it"} did not swap with it: "${a}" and "${b}" became "${a2}" and "${b2}"`);
    }
    await ctx.close();
  }
  // a click on a case's cell's own surface, unmoved, opens its case and carries nothing; a press on a figure in a cell, moved as far as a
  // carry needs, carries nothing either (the figure keeps its own tap)
  {
    const { ctx, page, grid } = await open();
    // the cell by its place, since a filter on its outline would find another cell once it opens
    const place = await grid.evaluate((g) => {
      const c = [...g.querySelectorAll("[role=gridcell][data-liftable]:not([data-part-cell])")].find((x) => !x.querySelector(".outline-primary"));
      return c ? { row: Number(c.dataset.row), from: Number(c.dataset.from) } : null;
    });
    const shut = place && cellAt(grid, place.row, place.from);
    const p = shut ? await surface(shut) : null;
    if (!p) found.push("the deal's first grid has no case's cell, not open, with a point of its own surface to click");
    else {
      const a = await words(shut);
      await page.mouse.click(p.x, p.y);
      await page.evaluate(settled);
      const opened = await shut.evaluate((c) => [c, ...c.children].some((e) => e.matches(".outline-primary, .border-primary")));
      if (!opened) found.push(`a click on a case's cell's own surface ("${a}") did not open its case`);
    }
    const figure = grid.locator("[role=gridcell][data-liftable] :is([data-edit-in-place], button.num)").first();
    if (!(await figure.count())) found.push("the deal's first grid has no figure in a cell to press");
    else {
      const b = await figure.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2 - 24, b.y + b.height / 2 + 8, { steps: 6 });
      if (await page.evaluate(() => !!document.querySelector("[data-lift-ghost]"))) found.push(`a press on a figure in a cell ("${(await figure.innerText()).trim()}"), moved, carried the cell`);
      await page.keyboard.press("Escape");
      await page.mouse.up();
    }
    await ctx.close();
  }
  // the same by the grip's menu, and the one cell of a row moving its row onto the first row's head
  {
    const { ctx, page, grid } = await open();
    const cells = await caseCells(grid);
    const c = cells.find((x) => x.from === 0 && cells.some((o) => o.row === x.row && o.from === 1));
    if (c) {
      const a = await words(cellAt(grid, c.row, 0));
      const b = await words(cellAt(grid, c.row, 1));
      await cellAt(grid, c.row, 0).locator("[data-grip]").first().focus();
      await page.keyboard.press("Enter");
      const item = page.getByRole("menuitem", { name: "הזזה שמאלה" });
      if (!(await item.count())) found.push(`a case's grip menu offers no "הזזה שמאלה" where the case beside it can swap with it`);
      else {
        await item.click();
        await page.evaluate(settled);
        if ((await words(cellAt(grid, c.row, 0))) !== b || (await words(cellAt(grid, c.row, 1))) !== a) found.push(`"הזזה שמאלה" in a case's grip menu did not swap it with the case to its left`);
      }
    }
    await ctx.close();
  }
  {
    const { ctx, page, grid } = await open();
    const rows = await grid.evaluate((g) =>
      [...g.querySelectorAll("[role=rowheader]")].map((h) => {
        const j = Number(h.dataset.rowpos);
        // the row's own line: its head's first track, less the heads' track and the track between each two rows above it (CaseGrid's `track`)
        const line = Number(getComputedStyle(h).gridRowStart) - 2 - j;
        const cells = [...g.querySelectorAll(`[role=gridcell][data-liftable]:not([data-part-cell])[data-row="${line}"]`)];
        return { j, line, name: h.innerText.trim(), cases: cells.length, from: cells[0] ? Number(cells[0].dataset.from) : -1 };
      }),
    );
    const alone = rows.find((r) => r.j > 0 && r.cases === 1);
    if (alone) {
      await lift(page, cellAt(grid, alone.line, alone.from));
      await dropOn(page, grid.locator("[role=rowheader]").first());
      const first = (await grid.locator("[role=rowheader]").first().innerText()).trim();
      if (first !== alone.name) found.push(`the one cell of the row "${alone.name}", dropped on the first row's head, did not move its row there (the first row is "${first}")`);
    }
    await ctx.close();
  }
  return found;
}

/**
 * What a carried part line shows over the places it would land on (`drag` above): the first grid's first part line over several cases,
 * carried over each case's cell and each head of the grid (`open`, from `dragCheck`). A cell takes it and its preview shows the line's
 * words in it, or it says why it does not (`data-drop-why`); its own cases' cells among them, where a drop leaves it in that case alone. A
 * head that takes it shows the words in each case's cell inside its column or its row. Returns what failed.
 */
async function previewCheck(open) {
  const found = [];
  const { ctx, page, grid } = await open();
  const line = grid.locator("[data-part-cell]").filter({ has: page.locator("[data-grip]") }).first();
  if (!(await line.count())) {
    await ctx.close();
    return ["the deal's first grid has no part line to carry"];
  }
  const words = (await line.innerText()).split("\n")[0].replace(/\s+/g, " ").trim();
  await line.hover();
  const b = await line.locator("[data-grip]").first().boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 12, b.y + b.height / 2 + 4, { steps: 4 });
  // the places as they stood once it was lifted: what decides where it lands (kit/lift.tsx)
  const places = await grid.evaluate((g) =>
    [...g.querySelectorAll("[role=gridcell][data-liftable]:not([data-part-cell]), [role=columnheader], [role=rowheader]")].map((el) => {
      const r = el.getBoundingClientRect();
      const role = el.getAttribute("role");
      return { role, at: role === "gridcell" ? `the cell "${el.innerText.trim().replace(/\s+/g, " ").slice(0, 30)}"` : `the head "${el.innerText.trim().replace(/\s+/g, " ")}"`, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 24)) };
    }),
  );
  // the carried line's own place, the gap: it keeps its box while a preview draws the drop elsewhere, so nothing around it moves
  const gapBox = () => grid.evaluate((g) => {
    const r = g.querySelector("[data-lifted]")?.getBoundingClientRect();
    return r ? [r.left, r.top, r.width, r.height].map(Math.round).join(",") : "none";
  });
  const gap0 = await gapBox();
  const gapMoved = [];
  for (const p of places) {
    await page.mouse.move(p.x, p.y, { steps: 6 });
    await page.evaluate(settled);
    if ((await gapBox()) !== gap0) gapMoved.push(p.at);
    const r = await page.evaluate(
      ({ w, p }) => {
        const flat = (el) => el.innerText.replace(/\s+/g, " ");
        const over = document.querySelector("[data-drop-over]");
        const why = !!document.elementFromPoint(p.x, p.y)?.closest("[data-drop-why]");
        if (!over) return { over: false, why, missing: [] };
        const g = over.closest("[data-case-grid]");
        // a case's cell shows the words in itself, or in a line of its row over its column that several cases share; never in the carried
        // line's own place (`data-lifted`), which stands where it was, the gap, while a preview is drawn
        const holds = (c) => {
          if (flat(c).includes(w)) return true;
          const r = c.getBoundingClientRect();
          const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
          const head = [...g.querySelectorAll("[role=rowheader]")].map((h) => h.getBoundingClientRect()).find((h) => h.top <= y && y <= h.bottom);
          return (
            !!head &&
            [...g.querySelectorAll("[data-part-cell]:not([data-lifted])")].some((l) => {
              const b = l.getBoundingClientRect();
              return b.left <= x && x <= b.right && b.top >= head.top - 2 && b.bottom <= head.bottom + 2 && flat(l).includes(w);
            })
          );
        };
        // a cell of the line's own row (the cases it already covers) shows no preview, only its frame: drawn, the line's row would close
        const gap = g.querySelector("[data-lifted]")?.getBoundingClientRect();
        const ownHead = gap && [...g.querySelectorAll("[role=rowheader]")].map((h) => h.getBoundingClientRect()).find((h) => h.top <= gap.top + 2 && gap.bottom <= h.bottom + 2);
        const oc = over.getBoundingClientRect();
        const own = !!ownHead && oc.top >= ownHead.top - 2 && oc.bottom <= ownHead.bottom + 2;
        if (p.role === "gridcell") return { over: true, why, missing: own || holds(over.querySelector("[role=gridcell]") ?? over) ? [] : [flat(over).slice(0, 40)] };
        // a head's cases: the case cells inside its column or its row, as the preview draws them
        const h = over.getBoundingClientRect();
        const col = p.role === "columnheader";
        const inside = [...g.querySelectorAll("[role=gridcell][data-liftable]:not([data-part-cell])")].filter((c) => {
          const r = c.getBoundingClientRect();
          return col ? r.left >= h.left - 2 && r.right <= h.right + 2 : r.top >= h.top - 2 && r.bottom <= h.bottom + 2;
        });
        return { over: true, why, missing: inside.filter((c) => !holds(c)).map((c) => flat(c).slice(0, 40)) };
      },
      { w: words, p },
    );
    if (p.role === "gridcell" && !r.over && !r.why) found.push(`a part line ("${words}") carried over ${p.at} found no place there to land and no why`);
    // a cell that takes nothing keeps its resting look under the pointer: no hover fill, so it never looks like a place to land
    if (p.role === "gridcell" && !r.over) {
      const lit = await page.evaluate((p) => {
        const probe = document.createElement("div");
        probe.style.background = "var(--accent)";
        document.body.append(probe);
        const accent = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const cell = document.elementFromPoint(p.x, p.y)?.closest("[role=gridcell]");
        if (!cell) return false;
        return [cell, ...cell.querySelectorAll("*")].some((el) => el.matches(":hover") && !el.matches("[data-lifted], .bg-accent") && getComputedStyle(el).backgroundColor === accent);
      }, p);
      if (lit) found.push(`a part line ("${words}") carried over ${p.at}, which takes nothing, lit its hover fill`);
    }
    else if (r.missing.length) found.push(`a part line ("${words}") carried over ${p.at} did not show in the preview of ${r.missing.map((m) => `"${m}"`).join(", ")}`);
  }
  if (gapMoved.length) found.push(`a carried part line's own place moved or closed while a preview was drawn over ${gapMoved.slice(0, 3).join(", ")}`);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await ctx.close();
  return found;
}

/**
 * The page under a carried grid cell on the fee page's deal (`drag` above): a case's cell and a part line, each lifted on a 900 px screen
 * that scrolls (the grid 200 px from its top) and on one just as tall as the page (no scrollbar at rest: one that came would show). With
 * the pointer moved over the grid a pixel aside and back at every step, away from the screen's edges, and held still, the page's height,
 * its scroll, whether it has a scrollbar and whether any fee's table has a scrollbar down stay what they were at rest. A table with a
 * scrollbar down at rest is a finding too. On the 900 px screen the pointer then moves into the screen's foot and into its top: the page
 * scrolls toward that edge, steadily, never back, and keeps its height. Returns what failed.
 */
async function steadyCheck(dealPath, cellAt, lift) {
  const found = [];
  const EDGE = 100; // clear of the band where the page scrolls under a carried thing (kit/lift.tsx, 72 px)
  const state = (page) =>
    page.evaluate(() => {
      const root = document.documentElement;
      const downBar = (el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight;
      return { height: root.scrollHeight, y: Math.round(window.scrollY), bar: root.scrollHeight > window.innerHeight, tables: [...document.querySelectorAll("[data-span-table]")].filter(downBar).length };
    });
  const differs = (a, b) =>
    [a.height !== b.height && `its height ${b.height} → ${a.height} px`, a.y !== b.y && `its scroll ${b.y} → ${a.y} px`, a.bar !== b.bar && (a.bar ? "a scrollbar came" : "its scrollbar went"), a.tables !== b.tables && `${a.tables} fee tables with a scrollbar down (${b.tables} at rest)`].filter(Boolean).join(", ");
  for (const screen of ["900", "the page's height"]) {
    for (const what of ["a case's cell", "a part line"]) {
      const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
      const page = await ctx.newPage();
      await page.goto(base + dealPath, { waitUntil: "networkidle" });
      await page.evaluate(settled);
      if (screen === "900") await page.locator("[data-case-grid]").first().evaluate((g) => window.scrollBy(0, g.getBoundingClientRect().top - 200));
      else
        for (let i = 0; i < 3; i++) {
          const h = await page.evaluate(() => document.documentElement.scrollHeight);
          if (h === (await page.evaluate(() => window.innerHeight))) break;
          await page.setViewportSize({ width: 1440, height: h });
          await page.evaluate(settled);
        }
      await page.evaluate(settled);
      const grid = page.locator("[data-case-grid]").first();
      const rest = await state(page);
      const where = `${what} carried on a screen ${screen === "900" ? "900 px tall" : "as tall as the page"}`;
      if (what === "a case's cell" && rest.tables) found.push(`${rest.tables} fee tables have a scrollbar down at rest (what is in one reaches past its foot), on a screen ${screen === "900" ? "900 px tall" : "as tall as the page"}`);
      const el = what === "a part line" ? grid.locator("[data-part-cell]").first() : grid.locator("[role=gridcell][data-liftable]:not([data-part-cell])").first();
      if (!(await el.count())) {
        found.push(`the deal's first grid has no ${what === "a part line" ? "part line" : "case's cell"} to carry`);
        await ctx.close();
        continue;
      }
      await lift(page, el);
      await page.evaluate(settled);
      // each way the page moved, with where it first did, and how many times it was found moved
      const moved = new Map();
      let times = 0;
      const note = async (at) => {
        const d = differs(await state(page), rest);
        if (!d) return;
        times++;
        if (!moved.has(d)) moved.set(d, at);
      };
      await note("once lifted");
      const geo = await grid.evaluate((g) => {
        const r = g.getBoundingClientRect();
        const xs = [...g.querySelectorAll("[role=columnheader]")].map((h) => Math.round(h.getBoundingClientRect().left + h.getBoundingClientRect().width / 2));
        return { xs, top: Math.round(r.top), bottom: Math.round(r.bottom + 80) };
      });
      const h = await page.evaluate(() => window.innerHeight);
      const from = Math.max(geo.top, EDGE), to = Math.min(geo.bottom, h - EDGE);
      for (let y = from; y <= to; y += 16)
        for (const x of geo.xs)
          for (const dx of [0, 1, 0]) {
            await page.mouse.move(x + dx, y);
            await note(`at ${y - geo.top} px down the grid`);
          }
      // held still where the pointer stopped, and over the first column's middle, looked at every six frames for thirty
      for (const [x, y] of [[geo.xs.at(-1), to], [geo.xs[0], Math.round((from + to) / 2)]]) {
        await page.mouse.move(x, y);
        for (let i = 0; i < 5; i++) {
          await frames(page, 6);
          await note(`held still at ${y - geo.top} px down the grid`);
        }
      }
      if (times) found.push(`the page moved while ${where}, ${times} times: ${[...moved].slice(0, 6).map(([d, at]) => `${d} (first ${at})`).join("; ")}`);
      // into the screen's foot, then its top: the page scrolls toward that edge only, and keeps its height
      if (screen === "900" && what === "a case's cell") {
        for (const { edge, y0, y1, sign } of [{ edge: "foot", y0: h - 160, y1: h - 12, sign: 1 }, { edge: "top", y0: 160, y1: 12, sign: -1 }]) {
          await page.mouse.move(geo.xs[0], y0, { steps: 4 });
          await page.mouse.move(geo.xs[0], y1, { steps: 8 });
          const ys = [];
          let height = true;
          // every third frame, for thirty-six: the page scrolls a step at each frame (kit/lift.tsx)
          for (let i = 0; i < 12; i++) {
            await frames(page, 3);
            const s = await state(page);
            ys.push(s.y);
            height &&= s.height === rest.height;
          }
          const back = ys.some((y, i) => i > 0 && Math.sign(y - ys[i - 1]) === -sign);
          if (back || Math.sign(ys.at(-1) - ys[0]) !== sign) found.push(`with ${what} carried into the screen's ${edge}, the page did not scroll steadily toward it: scrolls ${ys.join(", ")}`);
          if (!height) found.push(`with ${what} carried into the screen's ${edge}, the page's height changed as it scrolled`);
        }
      }
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await ctx.close();
    }
  }
  return found;
}

/**
 * Plants one failure of each kind on the kit page at 320 × 568 and runs the check on it: a block 600 px wide, a "?" pushed onto a line of its
 * own, a long term in a 160 px column, the caution callout of a doubted figure's sheet pushed below the sheet's fold, and the first kind's
 * chip and line of a calculated figure's catch sheet pushed below it too. Returns the checks that did not catch theirs.
 */
async function selfTest() {
  const ctx = await newContext(browser, { viewport: { width: SHEET_WIDTH, height: HEIGHT[SHEET_WIDTH] }, colorScheme: "dark", hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(base + "/kit", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(settled);
  const missed = [];
  await page.evaluate(() => {
    const wide = Object.assign(document.createElement("div"), { id: "planted-wide" });
    wide.style.cssText = "width:600px;height:8px";
    document.querySelector("main").append(wide);
  });
  if (!(await page.evaluate(widePage))) missed.push("wide");
  await page.evaluate(() => {
    document.getElementById("planted-wide").remove();
    const mark = [...document.querySelectorAll("main .help-mark")].find((m) => m.checkVisibility());
    if (mark) {
      mark.parentElement.style.display = "inline";
      mark.before(document.createElement("br"));
    }
  });
  if (!(await page.evaluate(lonelyMarks)).length) missed.push("mark");
  await page.evaluate(() => {
    const col = Object.assign(document.createElement("p"), { id: "planted-term" });
    col.style.cssText = "width:160px";
    col.append(Object.assign(document.createElement("button"), { className: "term", textContent: "מילה אחת ועוד הרבה מילים שמסומנות כמונח אחד ארוך מדי" }));
    document.querySelector("main").append(col);
  });
  if (!(await page.evaluate(wideTerms)).some((t) => t.where.includes("planted-term"))) missed.push("term");
  await page.evaluate(() => document.getElementById("planted-term").remove());
  await page.evaluate(() => {
    const head = Object.assign(document.createElement("div"), { id: "planted-head" });
    head.setAttribute("data-case-head", "");
    head.style.cssText = "width:60px";
    head.append(Object.assign(document.createElement("span"), { textContent: "100,000 עד 500,000 ₪", style: "white-space:nowrap" }));
    document.querySelector("main").append(head);
  });
  if (!(await page.evaluate(wideHeads)).some((h) => h.where === "planted-head")) missed.push("head");
  await page.evaluate(() => document.getElementById("planted-head").remove());
  await page.evaluate(() => {
    // a card whose second caption is drawn over its first, as a caption too wide for its column runs over the next one
    const card = Object.assign(document.createElement("div"), { id: "planted-overlap", className: "bg-card" });
    card.style.cssText = "position:relative;width:240px;height:40px";
    card.append(Object.assign(document.createElement("span"), { textContent: "התקרה בתקנות: 1.05%", style: "position:absolute;inset-inline-start:0;top:8px;white-space:nowrap" }));
    card.append(Object.assign(document.createElement("span"), { textContent: "נכון לסוף אוקטובר 2026", style: "position:absolute;inset-inline-start:40px;top:8px;white-space:nowrap" }));
    document.querySelector("main").append(card);
  });
  if (!(await page.evaluate(overlaps)).some((o) => o.where.includes("planted-overlap"))) missed.push("overlap");
  await page.evaluate(() => document.getElementById("planted-overlap").remove());
  await page.evaluate(() => {
    const box = Object.assign(document.createElement("div"), { id: "planted-poke", className: "overflow-x-auto" });
    box.style.cssText = "width:200px";
    const knob = Object.assign(document.createElement("div"), { id: "planted-poke-knob" });
    knob.style.cssText = "position:relative;width:200px;height:20px";
    box.append(knob);
    const style = Object.assign(document.createElement("style"), { id: "planted-poke-style", textContent: '#planted-poke-knob::after{content:"";position:absolute;inset-block:0;inset-inline:-12px}' });
    document.head.append(style);
    document.querySelector("main").append(box);
  });
  if (!(await page.evaluate(pokes)).some((x) => x.id === "planted-poke")) missed.push("poke");
  await page.evaluate(() => ["planted-poke", "planted-poke-style"].forEach((id) => document.getElementById(id).remove()));
  await page.evaluate(() => {
    for (let i = 0; i < 2; i++) document.querySelector("main").append(Object.assign(document.createElement("div"), { id: "planted-dup" }));
  });
  if (!(await page.evaluate(duplicateIds)).some((d) => d.id === "planted-dup")) missed.push("id");
  await page.evaluate(() => document.querySelectorAll("#planted-dup").forEach((el) => el.remove()));
  await page.evaluate(() => document.querySelector("main").append(Object.assign(document.createElement("bdi"), { id: "planted-direction", textContent: "ONE ZERO, טבלת הפיקדונות" })));
  if (!(await page.evaluate(backwardHebrew)).some((b) => b.startsWith("ONE ZERO"))) missed.push("direction");
  await page.evaluate(() => document.getElementById("planted-direction").remove());
  const doubted = page.locator("main button.num-doubt").first();
  if (await doubted.count()) {
    await doubted.scrollIntoViewIfNeeded();
    await doubted.click();
    await page.evaluate(settled);
    await page.evaluate(() => {
      const note = [...document.querySelectorAll("dialog")].find((d) => d.open)?.querySelector('[role="note"]');
      if (note) note.before(Object.assign(document.createElement("div"), { style: "height:2000px" }));
    });
  }
  if (!(await page.evaluate(warningsOutOfSight)).length) missed.push("warning");
  await page.keyboard.press("Escape");
  await page.evaluate(settled);
  const catchMark = page.locator("main button[data-catch]").first();
  if (await catchMark.count()) {
    await catchMark.scrollIntoViewIfNeeded();
    await catchMark.click();
    await page.evaluate(settled);
    await page.evaluate(() => {
      const part = [...document.querySelectorAll("dialog")].find((d) => d.open)?.querySelector("[data-kind]");
      if (part) part.before(Object.assign(document.createElement("div"), { style: "height:2000px" }));
    });
  }
  if (!(await page.evaluate(warningsOutOfSight)).some((h) => h.kind)) missed.push("catch sheet");
  await ctx.close();
  // a table that scrolls sideways beside a side list, and a side list folded over its content, planted on the kit page at 1440
  const wide = await newContext(browser, { viewport: { width: 1440, height: 800 }, colorScheme: "dark" });
  const desk = await wide.newPage();
  await desk.goto(base + "/kit", { waitUntil: "networkidle" });
  await desk.evaluate(settled);
  await desk.evaluate(() => {
    const planted = document.createElement("div");
    planted.id = "planted-side";
    planted.innerHTML =
      '<div data-side-page="" style="display:grid;grid-template-columns:240px minmax(0,1fr)"><div data-side-nav=""><nav style="height:40px">x</nav></div><div data-side-content="" style="min-width:0"><div style="overflow-x:auto"><table style="width:3000px"><tbody><tr><td>x</td></tr></tbody></table></div></div></div>' +
      '<div data-side-page="" style="display:flex;flex-direction:column"><div data-side-nav=""><nav style="height:40px">x</nav></div><div data-side-content="">x</div></div>';
    document.querySelector("main").append(planted);
  });
  const planted = await desk.evaluate(sideLayout, "#planted-side");
  if (!planted.scrolls.length || !planted.folded) missed.push("side");
  // charts beside a long column: one that scrolls away with its column, with no anchor margin (under, anchor); one taller than the room
  // under the header held at its top, its foot out of view (foot); one held with its foot far above the window's (risen); one held under the
  // header (under); a guide's chart box (#numbers) with no held chart in it (loose); and one held by its foot that keeps so while a button
  // at its top has the keyboard's focus (focus)
  await desk.evaluate(() => {
    document.getElementById("planted-side").remove();
    const hb = document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0;
    const row = (id, chart) =>
      `<div style="display:grid;grid-template-columns:1fr 1fr;align-items:start"><div style="height:3000px">x</div><div id="${id}" style="align-self:stretch"><div data-sticky-chart="" style="${chart}">x</div></div></div>`;
    const planted = document.createElement("div");
    planted.id = "planted-held";
    planted.innerHTML =
      row("planted-held-away", "height:200px") +
      row("planted-held-top", `position:sticky;top:${hb + 16}px;height:2000px`) +
      row("planted-held-risen", `position:sticky;top:${innerHeight - 2000 - 200}px;height:2000px`) +
      row("planted-held-under", "position:sticky;top:0;height:200px") +
      '<div id="numbers"><div>x</div></div>';
    document.querySelector("main").append(planted);
  });
  const held = await desk.evaluate(heldCharts, "#planted-held");
  const caught = (where, kind) => held.some((h) => h.where === where && h.kind === kind);
  if (!caught("planted-held-away", "under") || !caught("planted-held-away", "anchor") || !caught("planted-held-top", "foot") || !caught("planted-held-risen", "risen") || !caught("planted-held-under", "under") || !caught("#numbers", "loose")) missed.push("held");
  await desk.evaluate(() => {
    document.getElementById("planted-held").remove();
    const chart = `position:sticky;top:${innerHeight - 2000 - 16}px;height:2000px`;
    const planted = document.createElement("div");
    planted.id = "planted-focus";
    planted.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;align-items:start"><div style="height:4000px">x</div><div id="planted-focus-col" style="align-self:stretch"><div data-sticky-chart="" style="${chart}"><button type="button">x</button></div></div></div>`;
    document.querySelector("main").append(planted);
  });
  if (!(await heldFocus(desk, "#planted-focus")).some((h) => h.where === "planted-focus-col")) missed.push("held focus");
  // a guide whose rule card files do not come: its ruled phrase's sheet cannot show the rule's words
  await desk.route("**/rule-card/**", (route) => route.fulfill({ status: 404, body: "" }));
  await desk.goto(base + "/guide/investment-track", { waitUntil: "networkidle" });
  await desk.evaluate(settled);
  if (!(await ruleSheet(desk, 2000))?.finding) missed.push("rule");
  // a guide whose ruled phrases name a rule the site has no card file of: the check must say the file is not served, not pass the phrase over
  await desk.unroute("**/rule-card/**");
  await desk.goto(base + "/guide/investment-track", { waitUntil: "networkidle" });
  await desk.evaluate(settled);
  await desk.evaluate(() => document.querySelectorAll("main .ruled[data-opens]").forEach((el) => el.setAttribute("data-opens", "PLANTED-NO-FILE")));
  if (!(await ruleSheet(desk))?.finding?.detail.includes("/rule-card/PLANTED-NO-FILE.json, is not served")) missed.push("rule file");
  await wide.close();
  return missed;
}

/** The pages a reader lands on without entering anything: guides, exposures, indices, companies, the top pages and the kit. */
function defaultPages() {
  const under = (dir) =>
    existsSync(join(build, dir))
      ? readdirSync(join(build, dir))
          .filter((d) => statSync(join(build, dir, d)).isDirectory() && existsSync(join(build, dir, d, "index.html")) && !isRedirectPage(join(build, dir, d, "index.html")))
          .map((d) => `/${dir}/${d}`)
          // sorted: each CI share (`--part=pages:K/N`) lists the pages on its own runner, where a directory's order is not given
          .sort()
      : [];
  const top = ["/", "/guide", "/indices", "/companies", "/rules", "/parameters", "/deal", "/not-covered", "/tracks", "/deposits", "/transfer", "/documents", "/kit"];
  const companies = under("companies");
  // the fee page pre-renders with no deal: a filled one opens from its link (layout-check-deal.txt, the fee page's demo deal of one bank's
  // price list, its conversion's grid among its fees)
  const deal = existsSync(join(here, "layout-check-deal.txt")) ? [readFileSync(join(here, "layout-check-deal.txt"), "utf8").trim()] : [];
  return [...top.filter((p) => p === "/" || existsSync(join(build, p, "index.html"))), ...deal, ...under("guide"), ...under("exposure"), ...under("indices"), ...companies, ...companies.flatMap(productViews)];
}

/** A company page shows one product at a time (`?product=`): each product's view, by the links of its pre-rendered side list. */
function productViews(path) {
  const html = readFileSync(join(build, path, "index.html"), "utf8");
  const views = [...html.matchAll(/href="[^"]*?(\/companies\/[^"?#/]+\?product=[^"#]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
  return [...new Set(views)].filter((v) => v.startsWith(`${path}?`));
}

/**
 * Every page at one width, TABS at a time, each tab in a context of its own: most of a page's time is waiting (the network going quiet, the
 * folds and sheets settling), so tabs side by side cut the run (2026-11-08: 108 s to about 40 s on four cores, like GitHub's runner).
 * Results come back in the order of the pages.
 */
async function checkWidth(width) {
  const out = new Array(paths.length);
  let next = 0;
  const tab = async () => {
    const ctx = await newContext(browser, { viewport: { width, height: HEIGHT[width] }, colorScheme: "dark", ...(width < 800 ? { hasTouch: true, isMobile: true } : {}) });
    const page = await ctx.newPage();
    while (next < paths.length) {
      const i = next++;
      out[i] = await checkPage(page, paths[i], width);
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: Math.min(TABS, paths.length) }, tab));
  return out;
}

/** Words as the check compares them: no quote marks (the page may draw a record's ASCII quote as ״), one space between words. */
function plainWords(t) {
  return t.replace(/["'״׳]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * The `rule` check on a page: the first phrase that states one rule and whose record has text, clicked with the mouse at its first line's
 * middle; its sheet must come to show the start of the rule's text, read from the rule's card file (the sheet's own source), within
 * `wait` ms. Null when the page has no such phrase; else whether it opened one, with a finding where its sheet did not show the words or
 * where the phrase's card file is not served (then nothing is opened). The sheet is closed after.
 */
async function ruleSheet(page, wait = 10000) {
  // the gallery's sample record (`SampleRules`) holds no text: its phrases' cards show it, not the rule's file
  const phrases = page.locator('main .ruled[data-opens]:not([data-opens*=" "]):not([data-sample-rules] .ruled)');
  const n = Math.min(await phrases.count(), 6);
  for (let i = 0; i < n; i++) {
    const phrase = phrases.nth(i);
    if (!(await phrase.isVisible())) continue;
    const id = await phrase.getAttribute("data-opens");
    // the start of the rule's text, before its first figure slot: the words its card shows first under its title. The build writes a file
    // for every rule (routes/rule-card.ts), so a file not served is a finding, never a phrase passed over
    const served = await fetch(`${base}/rule-card/${id}.json`);
    if (!served.ok) {
      const label = plainWords(await phrase.innerText()).slice(0, 40);
      return { opened: false, finding: { id, detail: `the card file of "${label}" (${id}), /rule-card/${id}.json, is not served (${served.status})` } };
    }
    const file = await served.json();
    const text = plainWords((file?.record?.text_he ?? "").split("{")[0] ?? "");
    const words = text.split(" ").slice(0, 6).join(" ");
    if (words.split(" ").length < 3) continue;
    await phrase.scrollIntoViewIfNeeded();
    await page.evaluate(settled);
    const at = await phrase.evaluate((el) => {
      const r = el.getClientRects()[0];
      return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (!at) continue;
    await page.mouse.click(at.x, at.y);
    let shown = "";
    try {
      await page.waitForFunction(
        (w) => {
          const d = [...document.querySelectorAll("dialog")].find((x) => x.open);
          return !!d && d.innerText.replace(/["'״׳]/g, "").replace(/\s+/g, " ").includes(w);
        },
        words,
        { timeout: wait },
      );
    } catch {
      shown = await page.evaluate(() => [...document.querySelectorAll("dialog")].find((x) => x.open)?.innerText.replace(/\s+/g, " ").slice(0, 160) ?? "no sheet open");
    }
    await page.keyboard.press("Escape");
    await page.evaluate(settled);
    const label = plainWords(await phrase.innerText()).slice(0, 40);
    return { opened: true, finding: shown ? { id, detail: `the sheet of "${label}" (${id}) does not show the rule's words "${words}": it shows "${shown}"` } : null };
  }
  return null;
}

/** One page at one width: the page's findings, the number of warning sheets opened and of rule cards opened from their phrases. */
async function checkPage(page, path, width) {
  const phone = width < 800;
  const findings = [];
  let opened = 0;
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(settled);
  // every fold open, so what sits in one is checked too (the current account's rate head is in its banks' fold)
  await page.evaluate(() => document.querySelectorAll("main details:not([open])").forEach((d) => (d.open = true)));
  // and every row's fold (a deposit's details)
  await page.evaluate(() => document.querySelectorAll('main [data-row-fold][aria-expanded="false"]').forEach((b) => b.click()));
  await page.evaluate(settled);
  const seen = new Set();
  const add = (f) => { const k = `${f.check}|${f.id}|${f.detail}`; if (!seen.has(k)) { seen.add(k); findings.push(f); } };
  const look = async () => {
    if (phone) {
      const wide = await page.evaluate(widePage);
      if (wide) add({ check: "wide", id: wide.ids[0] ?? "page", detail: `the page is ${wide.sw} px wide on a ${wide.vw} px screen; out of the screen: ${wide.els.join(" · ")}` });
      for (const c of await page.evaluate(cutWords)) add({ check: "cut", id: c.box, detail: `"${c.text}" runs ${c.by} px past its ${c.box}` });
    }
    for (const m of await page.evaluate(lonelyMarks)) add({ check: "mark", id: m.text, detail: `a "?" on its own line, below "${m.text}" (${m.where})` });
    for (const t of await page.evaluate(wideTerms)) add({ check: "term", id: t.text, detail: `the term "${t.text}" is ${t.width} px wide in a ${t.column} px column (${t.where})` });
    for (const h of await page.evaluate(wideHeads)) add({ check: "head", id: h.text, detail: `the head "${h.text}" runs ${h.by} px past its column` });
    for (const o of (await page.evaluate(overlaps)).slice(0, 6)) add({ check: "overlap", id: o.id, detail: `"${o.a}" and "${o.b}" are drawn over each other (${o.where})` });
    for (const x of await page.evaluate(pokes)) add({ check: "poke", id: x.id, detail: `${x.where} scrolls sideways ${x.by} px past what is in it: a press area or a frame pokes out of it` });
    for (const d of await page.evaluate(duplicateIds)) add({ check: "id", id: d.id, detail: `the id "${d.id}" names ${d.n} elements: an address's #${d.id} lands on the first only, and a label naming it reads the first` });
    for (const b of await page.evaluate(backwardHebrew)) add({ check: "direction", id: b, detail: `"${b}" has Hebrew in it but starts with a Latin letter, in a <bdi> or dir="auto" with no direction of its own: it is laid out left to right; draw it with the kit's MixedName` });
  };
  await look();
  // a closed tab card's panel is not in the page (the index page's "לפני שמחליטים"): each is opened in turn and the page looked at again,
  // then the first is opened again for the checks below
  const tabs = page.locator("[data-tab-cards] [role=tab]");
  const nTabs = await tabs.count();
  for (let t = 1; t < nTabs; t++) {
    // the card's corner: a figure in its middle opens its own sheet
    await tabs.nth(t).click({ position: { x: 12, y: 12 } });
    await page.evaluate(settled);
    await look();
  }
  if (nTabs > 1) {
    await tabs.nth(0).click({ position: { x: 12, y: 12 } });
    await page.evaluate(settled);
  }
  if (width === 1440 && path.includes("?product=")) {
    for (const q of hebrewQuotes(shownText(await page.evaluate(() => document.querySelector("main")?.outerHTML ?? "")))) findings.push({ check: "quote", id: q, detail: `an ASCII quote between Hebrew letters: …${q}…; write the gershayim ״, or pass text from the data through the kit's gershayim` });
  }
  if (width === 1440 && path.startsWith("/companies/")) {
    // the side list stands beside the content at every computer width (kit SidePage); its tables fit beside it on a 1440 screen, with a
    // classic scrollbar too (1425); below that a table may scroll inside its own card, and the page never does
    for (const w of SIDE_WIDTHS) {
      if (w !== 1440) {
        await page.setViewportSize({ width: w, height: HEIGHT[1440] });
        await page.evaluate(settled);
      }
      const side = await page.evaluate(sideLayout);
      if (side.folded) findings.push({ check: "side", id: `${w} folded`, detail: `at ${w} px the side list is folded over the content` });
      if (side.wide) findings.push({ check: "side", id: `${w} wide`, detail: `at ${w} px the page is ${side.wide} px wider than the screen` });
      if (w >= 1425) for (const x of side.scrolls) findings.push({ check: "side", id: String(w), detail: `at ${w} px a table scrolls ${x.by} px sideways beside the side list` });
    }
    await page.setViewportSize({ width: 1440, height: HEIGHT[1440] });
  }
  if (width === SHEET_WIDTH) {
    const n = await page.evaluate((max) => {
      // the first figures that carry a doubt or a lock, and the marks of calculated figures with a catch (`data-catch`: the "~", the "*" or
      // the clock), in page order, of those a reader can see: a folded row is laid out unseen (visibility: hidden) so its height can be measured, and a figure in it
      // cannot be tapped
      const figs = [...document.querySelectorAll("main button.num-doubt, main button.num:has(svg.text-blocked), main button[data-catch]")].filter((b) => b.checkVisibility({ visibilityProperty: true }));
      figs.slice(0, max).forEach((b, i) => b.setAttribute("data-layout-check", String(i)));
      return Math.min(figs.length, max);
    }, SHEET_FIGURES);
    for (let i = 0; i < n; i++) {
      const fig = page.locator(`[data-layout-check="${i}"]`);
      try {
        await fig.scrollIntoViewIfNeeded({ timeout: 3000 });
        await fig.click({ timeout: 3000 });
      } catch {
        findings.push({ check: "warning", id: "tap", detail: `a figure with a warning could not be tapped: ${await fig.getAttribute("aria-label")}` });
        continue;
      }
      await page.evaluate(settled); // the sheet slides up
      const hidden = await page.evaluate(warningsOutOfSight);
      opened++;
      // a catch's mark, drawn and so without text, is named by what it is about
      const text = (await fig.innerText()).trim();
      const name = text === "?" || text === "" ? ((await fig.getAttribute("aria-label")) ?? text) : text;
      for (const h of hidden) findings.push({ check: "warning", id: h.title.slice(0, 12), detail: `the sheet of ${name} shows "${h.title}" only after scrolling (its top ${h.top} px, the sheet shows to ${h.bottom} px)` });
      await page.keyboard.press("Escape");
      await page.evaluate(settled);
    }
  }
  let ruleSheets = 0;
  if (width === 1440) {
    const r = await ruleSheet(page);
    if (r?.opened) ruleSheets++;
    if (r?.finding) findings.push({ check: "rule", id: r.finding.id, detail: r.finding.detail });
  }
  if (width === 1440) {
    for (const h of await page.evaluate(heldCharts)) add({ check: "held", id: `${h.where} ${h.kind}`, detail: h.detail });
    for (const h of await heldFocus(page)) add({ check: "held", id: `${h.where} focus`, detail: h.detail });
  }
  if (width === 1440) {
    // last, as the drags write the values the person entered: the tab's storage is emptied after, even when a drag throws, so the next
    // page opens on its defaults
    try {
      for (const f of await sliderRules(page, "main")) add({ check: "slider", id: f.slider, detail: f.detail });
    } finally {
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
    }
  }
  return { path, findings, sheets: opened, ruleSheets };
}

// Runs in the page. The page is wider than the screen: what pokes out of it, innermost first (an element none of whose children poke out:
// the frame of the page pokes out with it and says nothing), leaving out what sits in a box that scrolls or clips sideways on purpose (a
// wide table's own scroller) and what a screen reader alone gets (1 px).
function widePage() {
  const vw = document.documentElement.clientWidth;
  const sw = document.documentElement.scrollWidth;
  if (sw <= vw + 1) return null;
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox !== "visible") return true;
    }
    return false;
  };
  const describe = (el) => {
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    const r = el.getBoundingClientRect();
    return `<${el.tagName.toLowerCase()}${cls ? "." + cls : ""}> ${text ? `"${text}" ` : ""}at ${Math.round(r.left)}..${Math.round(r.right)}`;
  };
  const pokes = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && (r.right > vw + 1 || r.left < -1) && !clipped(el);
  };
  const all = [...document.querySelectorAll("body *")].filter(pokes);
  const inner = all.filter((el) => ![...el.querySelectorAll("*")].some(pokes));
  const id = (el) => `${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.split(/\s+/).slice(0, 2).join(".") : ""}`;
  return { sw, vw, els: inner.slice(0, 4).map(describe), ids: inner.slice(0, 1).map(id) };
}

// Runs in the page. Words that don't wrap (white-space: nowrap) running past the box they sit in: the nearest ancestor with a border, a
// fill of its own or a clip (a card, a table cell's box, a chip's row). One finding for each piece of text, the outermost that runs out.
function cutWords() {
  const out = [];
  const seen = [];
  const boxOf = (el) => {
    for (let p = el.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) {
      const cs = getComputedStyle(p);
      const filled = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
      if (filled || Number.parseFloat(cs.borderInlineStartWidth) > 0 || Number.parseFloat(cs.borderInlineEndWidth) > 0 || cs.overflowX !== "visible") return p;
    }
    return null;
  };
  for (const el of document.querySelectorAll("main *")) {
    if (getComputedStyle(el).whiteSpace !== "nowrap" || !/\S/.test(el.textContent ?? "")) continue;
    if (seen.some((s) => s.contains(el)) || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const box = boxOf(el);
    if (!box) continue;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const by = Math.max(b.left - r.left, r.right - b.right);
    if (r.width < 2 || by <= 1) continue;
    // a box that scrolls sideways on purpose shows the rest on a swipe
    if (["auto", "scroll"].includes(getComputedStyle(box).overflowX)) continue;
    seen.push(el);
    out.push({ text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40), by: Math.round(by), box: `${box.tagName.toLowerCase()}${typeof box.className === "string" && box.className ? "." + box.className.split(/\s+/).slice(0, 2).join(".") : ""}` });
  }
  return out.slice(0, 6);
}

// Runs in the page. Every visible glossary term (`.term`, white-space: nowrap) wider than its column: the content box of the nearest ancestor
// laid out as a block (not inline, not `contents`), which is where its line wraps. A term in a box that scrolls sideways on purpose is left
// out. One finding for each term's words.
/**
 * Words with Hebrew in them whose direction the browser takes from a first letter that is Latin (`direction` above): every <bdi> and
 * dir="auto" with no direction of its own. The first strong letter is looked for as the browser does, past the isolates inside (a nested
 * <bdi> or an element with its own dir), which do not count. Returns the words, up to 60 characters each.
 */
function backwardHebrew() {
  const HEB = /[\u0590-\u05FF]/;
  const STRONG = /[A-Za-z\u00C0-\u024F\u0590-\u05FF]/;
  const found = new Set();
  for (const el of document.querySelectorAll('bdi:not([dir]), [dir="auto"]')) {
    if (!HEB.test(el.textContent)) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n !== el && n.nodeType === 1 && (n.tagName === "BDI" || n.hasAttribute("dir")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let first = null;
    for (let n = walk.nextNode(); n && !first; n = walk.nextNode()) if (n.nodeType === 3) first = n.data.match(STRONG)?.[0] ?? null;
    if (first && !HEB.test(first)) found.add(el.textContent.trim().replace(/\s+/g, " ").slice(0, 60));
  }
  return [...found];
}

function wideTerms() {
  const out = [];
  const seen = new Set();
  const columnOf = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const d = getComputedStyle(p).display;
      if (!d.startsWith("inline") && d !== "contents") return p;
    }
    return null;
  };
  const scrolls = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (["auto", "scroll"].includes(getComputedStyle(p).overflowX)) return true;
    return false;
  };
  for (const el of document.querySelectorAll("main .term")) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const col = columnOf(el);
    if (!col || scrolls(el)) continue;
    const cs = getComputedStyle(col);
    const column = col.clientWidth - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
    const width = el.getBoundingClientRect().width;
    if (width <= column + 1) continue;
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (seen.has(text)) continue;
    seen.add(text);
    const id = col.id ? `#${col.id}` : typeof col.className === "string" && col.className ? "." + col.className.split(/\s+/).slice(0, 2).join(".") : "";
    out.push({ text, width: Math.round(width), column: Math.round(column), where: `<${col.tagName.toLowerCase()}${id}>` });
  }
  return out.slice(0, 6);
}

// Runs in the page. Each visible head of a fee's table or grid (`data-case-head`) with something drawn past its own box at either side: its
// words run out of its column, into the next head.
function wideHeads() {
  const out = [];
  for (const head of document.querySelectorAll("main [data-case-head]")) {
    if (!head.checkVisibility()) continue;
    const r = head.getBoundingClientRect();
    let by = 0;
    for (const el of head.querySelectorAll("*")) {
      const e = el.getBoundingClientRect();
      if (e.width === 0) continue;
      by = Math.max(by, e.right - r.right, r.left - e.left);
    }
    if (by > 1) out.push({ text: (head.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40), by: Math.round(by), where: head.id || "head" });
  }
  return out.slice(0, 6);
}

// Runs in the page. Inside each card and each table head, every two pieces of visible text (the line boxes of two different text nodes)
// drawn over each other: overlapping by more than 2 px across and by more than 40% of the shorter one's height, so two lines of a wrapped
// head, whose boxes touch through their leading, do not count. Text hidden or faded out is not drawn, and text is cut to the boxes around
// it that clip what overflows them (a cut name, `sr-only`'s one pixel), so only what shows is compared.
function overlaps() {
  const out = [];
  const seen = new Set();
  const words = (n) => (n.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  // the part of the screen an element's content may show in: the boxes around it, up to `top`, that clip their overflow
  const clips = new Map();
  const clipOf = (el, top) => {
    if (!el || el === top) return { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    if (clips.has(el)) return clips.get(el);
    const up = clipOf(el.parentElement, top);
    const cs = getComputedStyle(el);
    let c = up;
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible" || cs.clip !== "auto" || cs.clipPath !== "none") {
      const r = el.getBoundingClientRect();
      c = { left: Math.max(up.left, r.left), right: Math.min(up.right, r.right), top: Math.max(up.top, r.top), bottom: Math.min(up.bottom, r.bottom) };
    }
    clips.set(el, c);
    return c;
  };
  for (const box of document.querySelectorAll("main thead, main .bg-card")) {
    if (!box.checkVisibility()) continue;
    clips.clear();
    const rects = [];
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!/\S/.test(n.textContent ?? "")) continue;
      const el = n.parentElement;
      if (!el || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const c = clipOf(el, box);
      for (const g of range.getClientRects()) {
        const r = { left: Math.max(g.left, c.left), right: Math.min(g.right, c.right), top: Math.max(g.top, c.top), bottom: Math.min(g.bottom, c.bottom) };
        r.height = r.bottom - r.top;
        if (r.right - r.left > 1 && r.height > 1) rects.push({ n, r });
      }
    }
    rects.sort((a, b) => a.r.top - b.r.top);
    for (let i = 0; i < rects.length; i++) {
      const a = rects[i];
      for (let j = i + 1; j < rects.length && rects[j].r.top < a.r.bottom; j++) {
        const b = rects[j];
        if (a.n === b.n) continue;
        const across = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const down = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (across <= 2 || down <= 0.4 * Math.min(a.r.height, b.r.height)) continue;
        const pair = [words(a.n), words(b.n)].toSorted((x, y) => x.localeCompare(y));
        const id = pair.join(" | ");
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ id, a: pair[0], b: pair[1], where: `${box.id || box.tagName.toLowerCase()} at y=${Math.round(Math.max(a.r.top, b.r.top) + scrollY)}` });
      }
    }
  }
  return out;
}

// Runs in the page. Every visible "?" whose dot sits below the last line of the words just before it in the same block: a line of its own.
function lonelyMarks() {
  const out = [];
  for (const btn of document.querySelectorAll("main .help-mark")) {
    const dot = (btn.querySelector("span") ?? btn).getBoundingClientRect();
    if (dot.width === 0 || dot.height === 0) continue;
    const block = btn.closest("th, td, dt, dd, li, p, label, summary, legend, h1, h2, h3, h4, div");
    if (!block) continue;
    // the last text with letters before the mark, in the same block
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let last = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (btn.contains(n) || !(btn.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) continue;
      if (!/\S/.test(n.textContent ?? "")) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0);
      if (rects.length) last = { rect: rects[rects.length - 1], text: (n.textContent ?? "").trim() };
    }
    if (!last) continue; // the mark comes first
    // below the last line of its words; beside a head that wraps, level with its first line, is beside its words (a company's track heads)
    const mid = (dot.top + dot.bottom) / 2;
    if (mid > last.rect.bottom + 2) out.push({ text: last.text.slice(-30), where: `${block.tagName.toLowerCase()} at y=${Math.round(dot.top + scrollY)}` });
  }
  return out;
}

// Runs in the page. In the open sheet, what it opens with falls below what the sheet shows without scrolling (less the "יש עוד למטה" bar
// at its bottom): a catch's sheet's first kind's part (`data-kind`) whose chip and first line are not both in sight, and every caution or
// blocked callout whose title line is not.
function warningsOutOfSight() {
  const sheet = [...document.querySelectorAll("dialog")].find((d) => d.open);
  if (!sheet) return [];
  const box = sheet.getBoundingClientRect();
  const bottom = Math.min(box.bottom, innerHeight) - 48;
  const out = [];
  const said = (el) => el.innerText.trim().replace(/\s+/g, " ").slice(0, 40);
  const first = sheet.querySelector("[data-kind]");
  if (first) {
    // the chip, then the first part under it: its first line ends about a line below its top
    const line = first.children[1] ?? first;
    const r = line.getBoundingClientRect();
    if (r.top + 24 > bottom) out.push({ kind: first.dataset.kind, title: said(first), top: Math.round(first.getBoundingClientRect().top), bottom: Math.round(bottom) });
  }
  for (const note of sheet.querySelectorAll('[role="note"]')) {
    if (!/\bbg-(caution|blocked)-subtle\b/.test(note.className)) continue;
    const r = note.getBoundingClientRect();
    if (r.top + 24 > bottom) out.push({ title: said(note), top: Math.round(r.top), bottom: Math.round(bottom) });
  }
  return out;
}

// Runs in the page. Every visible box in the page's main part that draws a scrollbar (a strip that hides its own is left out), at rest at
// its start, and scrolls sideways further than the boxes inside it reach from its start edge (the right one, right to left) with its padding
// at the end: by how much, and its tag and first classes, or its id. Content too wide reaches as far as the box scrolls; a pseudo-element's
// area (a 44 px press) has no box of its own to read, and is what is left.
/** Each id that more than one element of the page carries, with how many: an address's `#id` lands on the first only. */
function duplicateIds() {
  const n = new Map();
  for (const el of document.querySelectorAll("[id]")) if (el.id) n.set(el.id, (n.get(el.id) ?? 0) + 1);
  return [...n].filter(([, k]) => k > 1).map(([id, k]) => ({ id, n: k }));
}

function pokes() {
  const out = [];
  for (const el of document.querySelectorAll('main [class*="overflow-x-"], main [class*="overflow-auto"], main [class*="overflow-scroll"], main [id^="planted-"]')) {
    const cs = getComputedStyle(el);
    if (!["auto", "scroll"].includes(cs.overflowX) || cs.scrollbarWidth === "none" || !el.checkVisibility() || el.scrollLeft !== 0 || el.scrollWidth <= el.clientWidth) continue;
    const rtl = cs.direction === "rtl";
    const r = el.getBoundingClientRect();
    const start = rtl ? r.right - Number.parseFloat(cs.borderRightWidth) : r.left + Number.parseFloat(cs.borderLeftWidth);
    let reach = 0;
    for (const d of el.querySelectorAll("*")) {
      const b = d.getBoundingClientRect();
      if (b.width || b.height) reach = Math.max(reach, rtl ? start - b.left : b.right - start);
    }
    const by = Math.round(el.scrollWidth - (reach + Number.parseFloat(rtl ? cs.paddingLeft : cs.paddingRight)));
    if (by < 1) continue;
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    const id = el.id || `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
    const words = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
    out.push({ id, by, where: `<${id}>${words ? ` "${words}"` : ""}` });
  }
  return out;
}

// Runs in the page. Of the side pages (kit SidePage) in `within` (a planted one is looked at alone): whether one's list is folded over its content rather than beside it, how much wider than the screen the page is, and beside a
// list, each table whose box scrolls sideways and by how much.
function sideLayout(within = "body") {
  const out = { folded: false, wide: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth), scrolls: [] };
  for (const box of document.querySelector(within)?.querySelectorAll("[data-side-page]") ?? []) {
    const nav = box.querySelector("[data-side-nav]");
    const content = box.querySelector("[data-side-content]");
    if (!nav || !content || !nav.checkVisibility()) continue;
    if (nav.getBoundingClientRect().bottom <= content.getBoundingClientRect().top + 1) {
      out.folded = true; // the list's line over the content
      continue;
    }
    for (const t of content.querySelectorAll("table")) {
      for (let p = t.parentElement; p && p !== content; p = p.parentElement) {
        if (!["auto", "scroll"].includes(getComputedStyle(p).overflowX)) continue;
        if (p.scrollWidth > p.clientWidth + 1) out.scrolls.push({ by: p.scrollWidth - p.clientWidth });
        break;
      }
    }
  }
  return out;
}

// Runs in the page, at a computer's width. Each chart held beside a longer column in `within` (`data-sticky-chart`, a guide's chart beside
// its explanation), the page scrolled from where the column's top meets the header's foot to where its foot meets the window's: at every
// step the chart is in view, whole and clear of the header where it fits under it ("under" and "foot" name the edge out of view), and
// otherwise filling the room under the header: its foot never more than 32 px above the window's ("risen", the room under it left empty),
// and in view once it holds, no longer moving with its column ("foot": every part of it has passed through view by then, where held by
// its top its lower part shows only at the column's end). Each kind is said once a chart, at the first step it shows. Then the column's
// anchor followed as an address's #id is: the chart's top in view ("anchor"). A guide's chart (`#numbers`) not held at all is a finding too
// ("loose"). The page's scroll is put back after.
function heldCharts(within = "main") {
  const root = document.querySelector(within);
  if (!root) return [];
  const out = [];
  const y0 = window.scrollY;
  const go = (top) => window.scrollTo({ top, behavior: "instant" });
  const headerFoot = () => Math.max(0, document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0);
  const name = (col) => col.id || "a column";
  for (const n of root.querySelectorAll("#numbers")) if (!n.querySelector("[data-sticky-chart]")) out.push({ kind: "loose", where: "#numbers", detail: "the guide's chart beside its explanation is not held in view (data-sticky-chart)" });
  for (const chart of root.querySelectorAll("[data-sticky-chart]")) {
    const col = chart.parentElement;
    if (!col || !chart.checkVisibility()) continue;
    const at = (r) => window.scrollY + r;
    const c0 = col.getBoundingClientRect();
    const from = Math.round(at(c0.top) - headerFoot());
    const to = Math.round(at(c0.bottom) - window.innerHeight);
    const steps = [];
    for (let y = from; y < to; y += 97) steps.push(y);
    if (to > from) steps.push(to);
    const seen = new Set();
    for (const y of steps) {
      go(y);
      const hb = headerFoot(), H = window.innerHeight, r = chart.getBoundingClientRect();
      const holds = r.top > col.getBoundingClientRect().top + 1;
      const kind = r.height <= H - hb ? (r.top < hb - 1 ? "under" : r.bottom > H + 1 ? "foot" : null) : holds && r.bottom > H + 1 ? "foot" : r.bottom < H - 33 ? "risen" : null;
      if (!kind || seen.has(kind)) continue;
      seen.add(kind);
      const said = { under: `its top ${Math.round(hb - r.top)} px under the header`, foot: `its foot ${Math.round(r.bottom - H)} px below the window`, risen: `its foot ${Math.round(H - r.bottom)} px above the window's foot` }[kind];
      out.push({ kind, where: name(col), detail: `the chart held beside ${name(col)} (${Math.round(r.height)} px tall, ${Math.round(H - hb)} px of room under the header), scrolled ${y - from} px into its column: ${said}` });
    }
    if (!col.id) continue;
    col.scrollIntoView({ block: "start", behavior: "instant" });
    const hb = headerFoot(), r = chart.getBoundingClientRect();
    if (r.top < hb - 1 || r.top >= window.innerHeight) out.push({ kind: "anchor", where: name(col), detail: `#${col.id} followed: the chart's top is at ${Math.round(r.top)} px, the header's foot at ${Math.round(hb)} px` });
  }
  go(y0);
  return out;
}

/**
 * Each chart held beside a longer column in `within` (`heldCharts` above), with the page halfway along the column and where its foot meets
 * the window's: the Tab key pressed from just before the chart for as long as the focus stays in it, each element it focuses read against
 * the header's foot and the window, as the focus lands and once the page is still. Returns the first element out of view at each place, as
 * { where, detail }; the page's scroll and focus are put back after.
 */
async function heldFocus(page, within = "main") {
  const out = [];
  const charts = await page.evaluate((within) => {
    const all = [...(document.querySelector(within)?.querySelectorAll("[data-sticky-chart]") ?? [])].filter((c) => c.parentElement && c.checkVisibility());
    all.forEach((c, i) => c.setAttribute("data-held-focus", String(i)));
    return all.length;
  }, within);
  const y0 = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < charts; i++) {
    for (const place of ["halfway", "at its end"]) {
      const name = await page.evaluate(({ i, place }) => {
        const chart = document.querySelector(`[data-held-focus="${i}"]`), col = chart.parentElement;
        const hb = Math.max(0, document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0);
        const c = col.getBoundingClientRect();
        const from = window.scrollY + c.top - hb, to = window.scrollY + c.bottom - window.innerHeight;
        window.scrollTo({ top: Math.round(place === "halfway" ? (from + to) / 2 : to), behavior: "instant" });
        // a mark just before the chart takes the focus without moving anything, so the next Tab goes to the chart's first focusable element
        const mark = Object.assign(document.createElement("span"), { tabIndex: -1, id: "held-focus-mark" });
        mark.style.position = "absolute";
        chart.before(mark);
        mark.focus({ preventScroll: true });
        return col.id || "a column";
      }, { i, place });
      const read = (i) => {
        const chart = document.querySelector(`[data-held-focus="${i}"]`), a = document.activeElement;
        if (!a || !chart.contains(a)) return null;
        const b = a.getBoundingClientRect(), hb = Math.max(0, document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0), H = window.innerHeight;
        const out = b.top < hb - 1 ? `its top ${Math.round(hb - b.top)} px under the header` : b.bottom > H + 1 ? `its foot ${Math.round(b.bottom - H)} px below the window` : null;
        const what = `${a.tagName.toLowerCase()} "${(a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 24)}"`;
        return { out, what };
      };
      for (let n = 0; n < 60; n++) {
        await page.keyboard.press("Tab");
        // read as the focus lands and again once the page is still: the browser's own glide to a focused element may show it only after
        // carrying the page far from where the reader was
        const landed = await page.evaluate(read, i);
        if (!landed) break;
        await page.evaluate(settled);
        const still = (await page.evaluate(read, i)) ?? landed;
        const bad = landed.out ? [landed, "as the focus lands"] : still.out ? [still, "once the page is still"] : null;
        if (bad) {
          out.push({ where: name, detail: `the chart held beside ${name}, the page ${place} along it: Tab focuses ${bad[0].what}, ${bad[1]} with ${bad[0].out}` });
          break;
        }
      }
      await page.evaluate(() => {
        document.getElementById("held-focus-mark")?.remove();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
    }
  }
  await page.evaluate(({ y0 }) => {
    document.querySelectorAll("[data-held-focus]").forEach((c) => c.removeAttribute("data-held-focus"));
    window.scrollTo({ top: y0, behavior: "instant" });
  }, { y0 });
  return out;
}
