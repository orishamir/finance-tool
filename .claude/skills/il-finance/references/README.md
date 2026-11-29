# Knowledge base

Research input for the `il-finance` rule base (`docs/product.md` 3.8) and for the
instrument guide, dimension checklist and catalogue of every option. One file per topic.
Started 2026-10-22. Written by the domain-specialist and tax-specialist agents;
`coverage.md` lists what in `docs/product.md` this knowledge base does not cover yet.

## Who edits these files (founder, 2026-10-28)

Each agent keeps to its own job:

| Files | Who edits |
|---|---|
| The tax files (`tax-*.md`: TXG, TXI, TXS, TXF, TXP, TXH, TXK, TXA, TX2) | The tax-specialist |
| Every other topic file (products, wrappers, cross-cutting, tier 2) | The domain-specialist |
| This README and `coverage.md` | The lead (the main session) |

- **The `Owner:` line** at the top of each topic file names who owns it.
- **The lead** may also apply a sourced finding from a research report, such as a closed question or a corrected source. The commit names the report it came from.
- **Everyone else reads and never edits.** That covers the ux-researcher, data-researcher, qa-engineer and finance-reviewer, and every builder. A rule they find wrong, missing or out of date goes in their report, for the owner or the lead to apply.
- **Specialists stay in their own files.** A specialist who finds something about the other's files reports it the same way and does not edit them.

This is research, not site data. Nothing here is shown on the site until it is
copied into `data/` or the rule base with its source and date.

## Rules for every file

1. **The source that owns the claim** (`guidelines/research.md`, "Which source
   a claim needs"). For a rule of law or tax: legislation (Reshumot and the Knesset; Nevo and
   Wikisource copies are leads only, never a source), Tax Authority, Capital Market Authority (CMA), Israel Securities
   Authority (ISA), Bank of Israel (BoI), National Insurance (NII), Ministry of
   Finance, TASE. Then the institution's own documents (bylaws, prospectus,
   tariff, product page). Then secondary sources (Kol Zchut, accounting firms,
   press), only where nothing official was reachable, and labelled as such.
   - **A claim math proves** rests on its proof in `docs/method.md` (an `M-nn`
     entry, with its assumptions). The record says so under Conditions, and
     the bodies quoted in its Source line are those that also state it; no
     open question asks for an official sentence the proof already settles.
   - **A claim about how the world behaves** rests on research. Until the
     research is recorded, a body's statement of it is that body's view,
     said so under Conditions, and the research is an open question.
2. **Every rule has a link and the date it was checked** (YYYY-MM-DD). A search
   snippet that was not opened is not a source.
3. **Never guess or fill from memory.** Anything without a source goes under
   "Open questions". "Not found" is an acceptable answer.
4. **Strength** per rule: `primary` (law, regulator, official publication read
   directly), `institution` (the provider's own binding document), `research`
   (a published study of how the world behaves, the source that owns that kind
   of claim, with the level of the evidence in its parenthetical: "research (a
   long record across 16 countries)"), `secondary`.
5. **Figures carry their tax year or effective date.** Say how a figure is
   updated (CPI-linked, average-wage-linked, frozen, fixed in law).
6. **Hebrew terms** are given next to the English, exactly as the source writes
   them, so the site can match app, statement and ad wording.
7. Cover whatever changes the outcome for a saver: rules, terms, costs, tax,
   eligibility, limits, liquidity, protection, process, and anything else the
   research shows matters. Lists in briefs are starting points.
8. Do not duplicate another file's topic. Point to it by file name and rule ID.
9. **Scope** per rule (D30, 2026-10-25): who the rule holds for, recorded apart
   from strength (how good the evidence is). A company's document proves only
   what that company does. Cite the law, regulation or regulator whenever one
   says it, and a company's document only for that company's own term. One
   record has one scope: a record that joins a general rule and a company's
   term is split, the general part keeping the id and the company part taking
   the next free id of the prefix. See "The Scope line" below.

## File structure

```
# <Topic>

Checked: 2026-10-22 · Owner: domain-specialist | tax-specialist
Serves: product.md capabilities and roadmap release(s)
Scope: what is in, what is out (and which file has it)

## Summary
Plain-English, at most ten lines.

## Rules
### <PREFIX>-<NN> <short title>
- Rule: one or two sentences.
- Conditions / exceptions:
- Figures: value, unit, tax year or effective date, how it is updated
- Source: [title](url), section or page · checked YYYY-MM-DD · strength
- Scope: general | institution: <names> | unsettled: <what would settle it>[; seen at: <names>]
- Dimensions: from the list below
- Likely to change: no | yes, why

## Terms
| Hebrew | English | Meaning | Where it appears (app, statement, ad, law) | Source |

## Institutions (domain files, where relevant)
Who offers it, from which official register, checked date.

## Open questions
Numbered, each with what was tried and where the answer probably is.

## Left out and why

## Sources
Every URL used, with title, publisher, strength and date checked.
```

## The Source line and its record

Each rule has a record under `data/rules/`, and the record's sources are
extracted from the block's `- Source:` line. The block is the one place to
edit; a record edited by hand no longer matches its block.

- **After editing blocks**, write only their records:
  `npm run extract:sources -w @finance-tool/pipeline -- --only=KGL-12,MF-25`.
  Every other record stays as it is. `-- --drift` lists the records that
  differ from what their blocks give today. The check fails while any
  record differs (`packages/pipeline/test/records-match-blocks.test.ts`),
  so a change to the registry of publishers and documents, or to the
  extraction itself, is followed by writing the records it touches.
- **Dates.** A source with no `checked` date of its own takes the next date
  after it on the line: the trailer `· checked YYYY-MM-DD · strength` closes
  the run of links before it. Give a source its own date when it was read
  on another day. The date is the day the document was read at its address;
  a quote read only in the library's stored copy keeps the copy's date.
- **Titles.** A link's text is the document's own name. An amendment is named
  as itself, in Hebrew: "… (תיקון), התשע״ב-2012, קובץ התקנות 7076". The card
  then shows that name; an amendment titled in English is shown under the
  name of the regulations it amends, which is the wrong booklet.
- **Pages.** A page is the page of the file, the one a PDF viewer shows.
  Write `p.12`, or `file p.12 (gazette p.246)` when the sheet prints another
  number. A link that carries `#page=` carries the same page; the site opens
  the link there.
- **Several passages of one link.** Start each passage with its page and
  separate them with `; ` (`p.4, s.1; p.8, s.2 "…"`). The passages before
  the first quoted one become one source, opening at their first page; the
  quoted passage and each after it becomes a source of its own, so the card
  names the page each link opens at. A `#page=` on such a link may stay:
  each source's address opens at its own passage's page.
- **Remarks.** A remark in English after a link's place, in parentheses or
  after `; ` (`; the ISA directives list shows no later version`), stays out
  of the record's locator. A part after `; ` that opens on a place (`p.9`,
  `s.4`, `Schedule E`, `appendix A`) or holds one is a passage. A remark in
  parentheses may hold `; ` and brackets of its own.
- **Places.** A locator names places: page, section, regulation, annex,
  table, and, with its number or name after it, a note, a row, a chapter or
  a question (`p.5, note 10`, `table 2, rows סחורות`, `chapter ב s.2`). Any
  other English word in lower case ends the locator where it stands, so a
  name or a remark goes in parentheses. A link titled by its page
  (`[p.119](…#page=119), note 10`) keeps that page before what follows it.

## The Scope line

Added 2026-10-25 for D30 (`docs/product.md`), from the scope research in
`8dd1f013:research/knowledge/2026-10-25-scope/`. A later builder turns it into a field of
the rule records, so the format is strict. One line, directly after `- Source:`,
in exactly one of three forms:

```
- Scope: general
- Scope: institution: <Name>[, <Name>...]
- Scope: unsettled: <what would settle it>[; seen at: <Name>[, <Name>...]]
```

- **general**: a law, a regulation, a regulator's circular, guide or published
  data, an exchange's rules, or a standard bylaw text the regulator issued says
  it, and the record cites that source first. A count over every collected
  institution is also general when the record says it is a count ("4 of 8
  banks"). Company documents that only repeat the rule are dropped from the
  Source line (founder's rule 1, 2026-10-25).
- **institution**: the content is set by the named companies themselves (their
  fees, service times, forms, product features, policies, statements, examples
  from their own reports). The rule text names each company in the sentence
  that carries its term. Where a general counterpart exists (a legal maximum
  while each company sets its own figure), the conditions point to that rule.
- **unsettled**: the content looks general but rests only on company
  documents, and the general source was searched for and not found. The text
  after `unsettled: ` says what would settle it, in English; `; seen at: `
  lists where it was seen. The record's conditions say what was searched.
  Shown only as those companies' (D30) until settled.

Names: the company's short English name, as in `data/sources/publishers.json`
where the company is there ("Altshuler Shaham", "Harel", "Meitav", "The
Phoenix", "Bank Leumi", "Interactive Brokers"); a broker owned by a manager is
named apart ("Altshuler Shaham Trade", "Meitav Trade"); others as the company
names itself in English ("Mor", "Yalin Lapidot", "Reit 1"). Several names are
separated by ", ".

Not a scope question: an open question inside a general rule ("what happens if
a bank fails was not found") stays in the conditions and asserts nothing. A
record whose claim is general except for one sentence that only companies make
is split, so that the sentence's record can say `unsettled` or `institution`.

## Dimension vocabulary

Tag every rule with one or more of these (from `docs/product.md` 3.3). Propose
new ones under a "Proposed dimensions" heading in the file.

`tax-at-deposit`, `tax-during`, `tax-at-exit`, `real-vs-nominal`,
`age-or-use-exemption`, `switching-tax-event`, `loss-offset`,
`foreign-withholding-domicile`, `distribution-policy`, `fee-<type>`
(for example `fee-management-balance`, `fee-deposit`, `fee-trade`,
`fee-custody`, `fee-fx`, `fee-exit`), `fee-change-over-time`,
`liquidity-lockup`, `deposit-ceiling`, `protection`, `currency`,
`minimum`, `regulator`, `reporting-obligation`, `eligibility`,
`transfer-switch-process`, `insurance-cover`.

## Files

Release 1 (tier-1 wrappers and exposures, the catalogue, cross-cutting rules):

| File | Prefix | Owner | Topic |
|---|---|---|---|
| `bank-current-account-deposits.md` | BANK | domain | Current account, shekel deposits of every kind, savings plans, BoI disclosure rules |
| `mutual-funds-and-money-market-funds.md` | MF | domain | Israeli mutual funds: money-market, active, tracking; fee types; ISA rules |
| `etfs-and-index-funds.md` | ETF | domain | Israeli ETFs, foreign funds registered on TASE, foreign-domiciled ETFs |
| `brokerage-account.md` | BRK | domain | The brokerage wrapper: banks, TASE members, foreign brokers; fee types; client-asset protection |
| `government-bonds-and-makam.md` | GOV | domain | Makam, Shahar, Galil, Gilon and other government bonds; buying and holding |
| `bond-behaviour.md` | BND | domain | How bonds behave: price against rates, yield to maturity, duration, the yield curve, the risks apart, nominal against real, ladders, bond funds, the investment horizon |
| `kupat-gemel-lehashkaa.md` | KGL | domain | Investment provident fund |
| `keren-hishtalmut.md` | KH | domain | Study fund |
| `pension-and-gemel-lekitzba.md` | PEN | domain | Comprehensive and general pension fund, provident fund for annuity, mandatory pension |
| `child-savings.md` | CS | domain | Chisachon lekol yeled |
| `ira-self-directed.md` | IRA | domain | Self-directed provident and study funds |
| `provident-family-common.md` | PF | domain | Rules shared by CMA products: fee caps, transfers, tracks, statements, clearing house |
| `regulators-and-protection.md` | REG | domain | Who regulates what; what is and is not protected if an institution fails |
| `tracks-catalogue-and-decoder.md` | CAT | domain | CMA fund catalogue, classification fields, track naming, the Meitav case |
| `tax-general.md` | TXG | tax | Brackets, surtax, filing, withholding vs self-reporting, NII and health on passive income, inflationary amount |
| `tax-interest-deposits-bonds.md` | TXI | tax | Interest on deposits, savings plans, current accounts, makam and government bonds |
| `tax-securities-israeli.md` | TXS | tax | Capital gains, dividends and losses on Israeli-listed securities and Israeli funds, including money-market funds |
| `tax-securities-foreign.md` | TXF | tax | Foreign securities and foreign-domiciled funds: domicile, accumulation, withholding, credit |
| `tax-pension-gemel-lekitzba.md` | TXP | tax | Pension and provident-for-annuity: 45A, 47, employer contributions, withdrawals, annuity exemption |
| `tax-hishtalmut.md` | TXH | tax | Study fund taxation |
| `tax-gemel-lehashkaa-ira-child.md` | TXK | tax | Investment provident fund, IRA, child savings |

Releases 2 to 5:

| File | Prefix | Owner | Topic |
|---|---|---|---|
| `switching-and-transfers.md` | SW | domain | Switching process per wrapper (R4, 3.7) |
| `bank-product-names.md` | BPN | domain | Per-bank deposit and savings-plan product names (R4, 3.10) |
| `savings-policies-and-executive-insurance.md` | INS | domain | Tier 2 |
| `corporate-bonds.md` | CORP | domain | Tier 2 |
| `single-shares.md` | SHR | domain | What a single share is and what holding one means for an individual (2026-11-07) |
| `managed-and-robo-portfolios.md` | MGD | domain | Tier 2 |
| `fx-and-structured-deposits.md` | FXD | domain | Tier 2 |
| `reits-and-gold-funds.md` | RG | domain | Tier 2 |
| `tax-insurance-and-amendment-190.md` | TXA | tax | Tier 2: savings policies, executive insurance, Amendment 190 |
| `tax-tier2-other.md` | TX2 | tax | Tier 2: FX and structured deposits, corporate bonds, REITs, gold funds, managed portfolios |
