// The guide list (D123): six groups of guides by what the reader wants to do, the well-known indices as chips, and the not-covered card.
import type { ReactNode } from "react";
import { Link, useLoaderData } from "react-router";
import { guideIndex as copy, site } from "../copy";
import { pageMeta, type MetaPlace } from "../lib/page-meta";
import { exposurePath } from "../lib/site-paths";
import { assertNever } from "@finance-tool/schema";
import { guideList, inIndexChipOrder, type GuideEntry, type GuideGroup } from "../lib/guide-list";
import { PageShell } from "../components/shell";
import { Card, ChipList, cx, gershayim, keepIndexWhole, PageHead, RowArrow, RowList, Section, Tag } from "../components/kit";

export async function loader() {
  const { today } = await import("../lib/data.server");
  const { loadExposures } = await import("../lib/instruments.server");
  const { withoutIndexWord } = await import("../lib/brands.server");
  // the heading says they are indices, so a chip holds the index's name without the word
  const indices = inIndexChipOrder(loadExposures().filter((e) => e.kind === "equity_index")).map((e) => ({ id: e.id, label: withoutIndexWord(e.names.he[0] ?? e.id), href: exposurePath(e.id) }));
  return { indices, today: today() };
}

export function meta({ location }: MetaPlace) {
  return pageMeta({ title: copy.title, description: copy.lede, location });
}

/** A group's guides: rows of one box on a phone (`RowList`), cards two and three across from `md`. */
function GuideCards({ children }: { children: ReactNode }) {
  return <RowList className="md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:divide-y-0 md:overflow-visible">{children}</RowList>;
}

/** A guide's card; inside a `GuideCards` on a phone it is a row of the list's box, with no frame of its own. */
const inList = "max-md:rounded-none max-md:border-0 max-md:bg-transparent";

function GuideCard({ href, name, line, quiet }: { href: string; name: string; line: string; quiet?: boolean }) {
  return (
    <li>
      <Link to={href} prefetch="intent" className="block h-full">
        <Card pad="snug" className={cx("h-full flex items-start justify-between gap-4 hover:bg-accent/40 transition-colors duration-(--duration-fast)", quiet ? "bg-background" : inList)}>
          <span className="flex flex-col gap-1 min-w-0">
            <span className="font-semibold md:text-lg">{gershayim(name)}</span>
            <span className="text-sm text-muted-foreground">{gershayim(line)}</span>
          </span>
          <RowArrow className="mt-1" />
        </Card>
      </Link>
    </li>
  );
}

/** The place of a guide not written yet: its name and line in muted ink, a word that says so, and no link. */
function PlannedCard({ name, line }: { name: string; line: string }) {
  return (
    <li>
      {/* greyed: a dashed edge and faded ink, so it reads as a place kept for a guide, not a guide (D123) */}
      <Card pad="snug" className={cx("h-full flex flex-col gap-1 text-muted-foreground opacity-60 border-dashed", inList)}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold md:text-lg">{gershayim(name)}</span>
          <Tag>{copy.planned}</Tag>
        </span>
        <span className="text-sm">{gershayim(line)}</span>
      </Card>
    </li>
  );
}

function EntryCard({ entry }: { entry: GuideEntry }) {
  const { name, line } = copy.entries[entry.key];
  return entry.page === null ? <PlannedCard name={name} line={line} /> : <GuideCard href={entry.page} name={name} line={line} />;
}

function GroupBlock({ group, indices }: { group: GuideGroup; indices: { id: string; label: string; href: string }[] }) {
  switch (group.kind) {
    case "cards":
      return (
        <Section title={copy.groups[group.id]} level="card" gap="snug">
          <GuideCards>
            {group.entries.map((e) => (
              <EntryCard key={e.key} entry={e} />
            ))}
          </GuideCards>
        </Section>
      );
    case "equity-indices":
      // the group is a place another page links to (the index guide's card on the well-known indices)
      return indices.length > 0 ? (
        <div id={group.id} className="anchor-target">
          <ChipList heading={copy.groups[group.id]} items={indices.map((i) => ({ ...i, label: keepIndexWhole(gershayim(i.label)) }))} value={null} />
        </div>
      ) : null;
    default:
      return assertNever(group);
  }
}

export default function GuideIndex() {
  const data = useLoaderData<typeof loader>();
  return (
    <PageShell current="guide" data={{ rules: {}, terms: {}, dimensions: {}, today: data.today }}>
      <div className="flex flex-col gap-section">
        <PageHead title={copy.title} lede={copy.lede} />
        {/* the groups are one list, so they sit closer to each other (32 px) than the page's sections do */}
        <div className="flex flex-col gap-8">
          {guideList.map((g) => (
            <GroupBlock key={g.id} group={g} indices={data.indices} />
          ))}
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <GuideCard href={site.notCovered.href} name={copy.last.title} line={copy.last.line} quiet />
          </ul>
        </div>
      </div>
    </PageShell>
  );
}
