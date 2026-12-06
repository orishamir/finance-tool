// The search's matching and its results (flows 6.3, architecture 3.5): a script of its own, fetched while the page hydrates or when a
// search opens (search.tsx `preloadSearch`), so it stays out of what a page needs to show itself.
import { writeClipboard } from "../lib/edge";
import { useState, type ReactNode, type ReactElement } from "react";
import { Link } from "react-router";
import { buttons, search as searchCopy, searchMore, site } from "../copy";
import { formatValue } from "../lib/format";
import { rememberUncatalogued } from "../lib/inputs";
import { handler } from "../lib/background";
import { analyze, contentWords, groupHits, highlightRanges, isRuleKind, nearHits, normalize, relaxedHits, searchEntries, snippetOf, type Analysis, type SearchHit } from "../lib/search";
import type { SearchEntry, SearchKind, SearchTexts } from "../lib/search-files";
import { IconCopy, IconLock } from "./icons";
import { Button, MixedName, RowArrow, TextLink, gershayim } from "./kit";

export interface Found {
  readonly q: string;
  readonly hits: SearchHit[];
  readonly nothing: boolean;
  readonly analysis: Analysis;
  readonly texts: SearchTexts | null;
  /** For an empty result: figures near the number, or the rules a relaxed pass would suggest. */
  readonly maybe: SearchHit[];
}

/** What the text finds in the index (nothing before the index is in). */
export function findHits(index: SearchEntry[] | null, texts: SearchTexts | null, text: string): Found {
  const q = normalize(text);
  const analysis = analyze(text);
  const hits = index && q.length >= 2 ? searchEntries(index, q, texts) : [];
  const nothing = Boolean(index) && q.length >= 2 && hits.length === 0;
  const maybe = !nothing || !index ? [] : analysis.type === "number" ? nearHits(index, analysis) : analysis.type === "question" ? relaxedHits(index, texts, analysis) : [];
  return { q, hits, nothing, analysis, texts, maybe };
}

/** A group's heading; the guide group says so when a page that compares the product stands in it beside the guide. */
const groupLabel = (kind: SearchKind, items: SearchHit[]): string =>
  kind === "guide" && items.some((h) => h.entry.kind === "compare") ? searchCopy.guideAndCompare : ((searchMore.groups as Readonly<Record<string, string>>)[kind] ?? (searchCopy.groups as Readonly<Record<string, string>>)[kind] ?? "");

/** Ids, codes and numbers inside a Hebrew line are isolated so bidi reordering cannot scramble them. */
function Isolated({ text }: { readonly text: string }): ReactNode {
  return (
    <>
      {text.split(/([A-Za-z0-9₪][A-Za-z0-9\-.,&%₪]*)/).map((part, i) => (i % 2 === 1 ? <bdi key={i}>{part}</bdi> : part))}
    </>
  );
}

/** The second line of a row: the figure that matched, the words of the text that matched, or the entry's own line. */
function RowLine({ hit, found, text }: { readonly hit: SearchHit; readonly found: Found; readonly text: string }): ReactNode {
  const r = hit.entry;
  if (hit.fig) {
    const label = hit.fig.f ?? searchMore.figureLine;
    return <Isolated text={`${label} · ${formatValue(hit.fig.n, hit.fig.u)}`} />;
  }
  if (hit.viaText === true && found.texts && r.key !== undefined && r.key !== "") {
    const raw = found.texts[r.key];
    const snippet = raw !== undefined && raw !== "" ? snippetOf(raw, found.analysis) : null;
    if (snippet !== null && snippet !== "") return <Marked text={snippet} query={text} />;
  }
  return <Isolated text={r.line} />;
}

/** `text` with the words of the query in weight 600, through deleted characters. */
function Marked({ text, query }: { readonly text: string; readonly query: string }): ReactNode {
  const ranges = highlightRanges(text, query);
  if (ranges.length === 0) return text;
  const out: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    out.push(text.slice(at, a), <span key={i} className="font-semibold">{text.slice(a, b)}</span>);
    at = b;
  });
  out.push(text.slice(at));
  return <>{out}</>;
}

/**
 * One result, in every list of the search (the groups, and an empty answer's "maybe" and "near" rows): the whole row is the link, the name
 * with the query's words marked and a lock on an open rule, the line the match gives, the other names it matched by, and the arrow.
 */
function HitRow({ hit, found, text }: { readonly hit: SearchHit; readonly found: Found; readonly text: string }): ReactElement {
  const { entry: r, also } = hit;
  return (
    <li>
      <Link to={r.href} className="flex items-center justify-between gap-3 min-h-12 py-1.5 border-b border-border hover:bg-accent/60 -mx-2 px-2 rounded-md">
        <span className="flex flex-col min-w-0">
          <span className="font-medium inline-flex items-center gap-1.5">
            <MixedName show={<Marked text={gershayim(r.name)} query={text} />}>{r.name}</MixedName>
            {isRuleKind(r.kind) && r.st === 4 && <IconLock size={14} className="text-muted-foreground shrink-0" />}
          </span>
          <span className="text-sm text-muted-foreground">
            <RowLine hit={hit} found={found} text={text} />
          </span>
          {also.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {searchCopy.also} <MixedName>{also.map(gershayim).join(" · ")}</MixedName>
            </span>
          )}
        </span>
        <RowArrow />
      </Link>
    </li>
  );
}

/** The hint, the grouped results or the "not on the site yet" answer. A name is kept on the device only when its copy button is pressed. */
export function SearchBody({ text, setText, found }: { readonly text: string; readonly setText: (t: string) => void; readonly found: Found }): ReactElement {
  const { q, hits, nothing, analysis, maybe } = found;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const groups = groupHits(hits);
  const copy = handler(async () => {
    // a name goes to the device's list of names the site lacks; a question is only copied
    if (analysis.type === "name") rememberUncatalogued(text.trim());
    if (!(await writeClipboard(text.trim())).ok) {
      setCopied("failed");
      return;
    }
    setCopied("done");
    window.setTimeout(() => setCopied("idle"), 2000);
  });
  return (
    <>
      {q.length === 0 && <p className="text-sm text-muted-foreground">{searchCopy.hint}</p>}
      {q.length === 1 && <p className="text-sm text-muted-foreground">{searchCopy.tooShort}</p>}
      {groups.length > 0 && (
        <div className="flex flex-col gap-4 mt-2">
          {groups.map((g) => {
            const show = expanded.has(g.kind) ? g.items : g.items.slice(0, 5);
            return (
              <section key={g.kind} aria-label={groupLabel(g.kind, g.items)} className="flex flex-col gap-1">
                <h3 className="text-xs text-muted-foreground">{groupLabel(g.kind, g.items)}</h3>
                <ul className="flex flex-col">
                  {show.map((hit) => (
                    <HitRow key={hit.entry.href + hit.entry.name} hit={hit} found={found} text={text} />
                  ))}
                </ul>
                {g.items.length > show.length && (
                  <Button variant="quiet" flush className="self-start" onClick={() => setExpanded(new Set([...expanded, g.kind]))}>
                    {searchCopy.more}
                  </Button>
                )}
              </section>
            );
          })}
        </div>
      )}
      {nothing && analysis.type === "name" && (
        <section className="flex flex-col gap-3 mt-2" aria-live="polite">
          <h3 className="text-lg font-semibold">{searchCopy.empty.title}</h3>
          <p className="text-sm">
            {searchCopy.empty.bodyBefore}
            <MixedName>{text.trim()}</MixedName>
            {searchCopy.empty.bodyAfter}
          </p>
          <TextLink look="line" to={site.notCovered.href} className="self-start">
            {searchCopy.empty.notProduct}
          </TextLink>
          <Button variant="primary" onClick={copy} className="self-start">
            <IconCopy size={18} /> {copied === "done" ? buttons.copied : buttons.copy}
          </Button>
          <p className="text-sm text-muted-foreground">{copied === "failed" ? searchCopy.empty.copyFailed : searchCopy.empty.underButton}</p>
          <div className="flex flex-wrap gap-x-4">
            <TextLink look="line" to="/companies">
              {searchCopy.empty.links.companies}
            </TextLink>
            <Button variant="quiet" flush onClick={() => setText(text.trim().split(/\s+/).slice(0, 2).join(" "))}>
              {searchCopy.empty.links.shorter}
            </Button>
          </div>
        </section>
      )}
      {nothing && analysis.type === "number" && (
        <section className="flex flex-col gap-3 mt-2" aria-live="polite">
          <h3 className="text-lg font-semibold">{searchMore.empty.numberTitle}</h3>
          {maybe.length > 0 && <MaybeRows rows={maybe} found={found} text={text} heading={searchMore.empty.numberNear} />}
        </section>
      )}
      {nothing && analysis.type === "question" && (
        <section className="flex flex-col gap-3 mt-2" aria-live="polite">
          <h3 className="text-lg font-semibold">{searchMore.empty.questionTitle}</h3>
          <p className="text-sm">{searchMore.empty.questionBody}</p>
          {maybe.length > 0 && <MaybeRows rows={maybe} found={found} text={text} heading={searchMore.maybe} />}
          <div className="flex flex-wrap gap-x-4">
            <TextLink look="line" to="/rules">
              {searchMore.empty.questionLink}
            </TextLink>
            {contentWords(q).length > 0 && contentWords(q).join(" ") !== q && (
              <Button variant="quiet" flush onClick={() => setText(contentWords(q).join(" "))}>
                {searchMore.empty.mainWords}
              </Button>
            )}
          </div>
          <Button variant="quiet" flush onClick={copy} className="self-start">
            <IconCopy size={18} /> {copied === "done" ? buttons.copied : searchMore.empty.questionCopy}
          </Button>
          <p className="text-sm text-muted-foreground">{copied === "failed" ? searchCopy.empty.copyFailed : searchMore.empty.questionUnder}</p>
        </section>
      )}
    </>
  );
}

/** An empty answer's "maybe" and "near" lists, under their heading, in the rows every result list draws. */
function MaybeRows({ rows, found, text, heading }: { readonly rows: readonly SearchHit[]; readonly found: Found; readonly text: string; readonly heading: string }): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-sm text-muted-foreground">{heading}</h4>
      <ul className="flex flex-col">
        {rows.map((hit) => (
          <HitRow key={hit.entry.href} hit={hit} found={found} text={text} />
        ))}
      </ul>
    </div>
  );
}
