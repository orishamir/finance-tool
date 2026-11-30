# How to research a rule or collect data

The aim: every number on the site traces to one of three things.
- A file under `data/` that records its source and a date.
- A calculation defined in `docs/method.md` over such figures.
- What the person entered.

The page shows which of the three it is.

## Which source a claim needs

"Official" means the source that owns that kind of claim. Every claim the
site makes, a number or a sentence, rests on the source for its kind:

| Kind of claim | The source | How the site treats it |
|---|---|---|
| Israeli tax | The Tax Authority and the law it applies | True as stated, dated |
| A law or a regulation | Its official publication: Reshumot, the Knesset, gov.il, the regulator's or exchange's own site | True as stated, dated |
| What a company offers and on what terms | That company's binding documents | That company's term only |
| What a calculation proves | The proof, written in `docs/method.md` with its assumptions | True wherever its assumptions hold, and the page says them |
| How the world behaves: what earned more, what moves what, what people do | The strongest research there is: an umbrella review, then a meta-analysis or systematic review, then a long record or single studies | "The research finds", with how strong the evidence is; never as certain |
| What an expert or a body thinks | The statement itself | That person's or body's view, named as theirs. Several agreeing is worth noting, never proof |

- **A copy is never a source**, whatever the kind: not Nevo, Wikisource, a
  mirror or a reprint. It only helps you find the original.
- **Math is true only under its assumptions.** "The price falls when rates
  rise" is proven for fixed payments, not for a floating-rate bond. Write the
  assumption beside the conclusion, in `docs/method.md` and on the page.
- **A body speaking outside its kind is giving a view.** A regulator owns
  its own rules and publications; when it explains how markets behave, that
  is its view, kept only until the research is found.
- **Name the level of the research.** Umbrella reviews are rare in finance;
  often a meta-analysis or a century-long record across countries is the
  strongest there is. Say which it is.
- The rule base and the data check have no kind for a research source yet.
  The first finding that cites one adds it to `docs/data-schema.md`, the
  schema and the check, with its own label on the site.

## Researching a rule (tax, law, regulation)

1. **Look in what we have.** Search the rule base
   (`.claude/skills/il-finance/references/`) and the document library
   (`node tools/library.mjs find <words>`). Most answers are
   already there.
2. **Never answer from memory.** If the rule isn't in the rule base and you
   can't find it, say it is missing and stop. Don't guess or approximate.
3. **Use leads to find where to look.** Finance blogs, forums, the press and
   search results often name the section, circular or ruling. Note each lead
   as a lead, with what it pointed to. Never cite it.
4. **Read the source that owns the claim** (the table above), never a copy.
   Note the page and the exact words you rely on.
5. **Record it.** Add or update the rule in the matching
   `references/*.md` file, with its link, page, quote, checked date and
   strength. Only the file's owner (the tax-specialist for the tax files, the
   domain-specialist for the rest) or the lead edits the rule base; others
   put rule findings in their report. File every new document in the library
   (`library.mjs add`).
6. **If the official text doesn't settle it,** write it down as an open
   question with what is known, and take the cautious reading on the site.

## Collecting prices and terms

1. **Read the binding documents:** the price list, the account agreement and
   its fee annex, promotion terms. Never the advertising.
2. **Read every line.** The same cost can sit under another name. Check each
   document's date.
3. **Price what an ordinary customer pays.**
   - Silence is not zero.
   - "עד X" is priced at X.
   - A conditional, new-joiner or withdrawable discount is shown beside the
     row, not in the ranked price.
4. **Show a company for a kind of holding only where its own documents name
   it.** If in doubt, the row is grey and unranked. The data check fails
   otherwise.
5. **Cite a company's document only for that company's own terms,** never as
   a fact about the whole product. A statement about the whole market comes
   from law, or from a count over every collected institution.
6. **Record it** in `data/` following `docs/data-schema.md` (the
   `data-update` skill does this), each value with its source and date, and
   run `npm run validate`.
7. **Before a new company or a new top pick goes live,** give a fresh
   reviewer only the documents and ask them to disprove it. If a real
   customer of that company is at hand, ask them too.
8. **A ranking change is its own commit,** with its evidence.

## Keep the results, not the process

- **A research report is a working file.** Once its results are recorded
  (a rule in the rule base, a price or term in `data/`, an open question, a
  search that found nothing in the library's `tried.jsonl`), it is deleted.
  It is never kept in the repository, and nothing links to it.
- **A record says what is true now:** the fact, the source that owns it
  with page and quote, and any question still open. It never says how the
  fact came to be known, what it said before, or why it was once unknown.

## Which institutions

- Start with the most popular, about 50, and every bank.
- Never collect or research the 43 managing companies closed to one
  profession, employer or city (`EXCLUDED_COMPANIES` in
  `packages/pipeline/src/adapters/cma.ts`), or any track closed to joiners.

## Privacy

- A company's written answer or document sent to the founder may be cited as
  the company's own, with its name and date, never with the founder's name,
  address or anything about his own money. The rest of what stays private
  is in [project.md](project.md), "Fixed constraints".
