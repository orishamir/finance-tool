// An idea guide's page (lib/idea-guides.ts): one route for every idea guide, each at its own address (routes.ts gives each its own route
// id); the guide is the one whose address the request is for.
import { useLoaderData } from "react-router";
import type { Route } from "./+types/guide-idea";
import { ideaGuide as copy } from "../copy";
import { pageMeta } from "../lib/page-meta";
import { gershayim } from "../components/kit";
import { ideaGuideIds, type IdeaGuideId } from "../lib/idea-guides";
import { ideaContent } from "../content/guide/ideas";
import { IdeaGuide } from "../components/guide/idea-guide";

/** The idea guide an address is for: its last part. A route of this file answers only its guides' addresses (routes.ts). */
function ideaOf(url: string): IdeaGuideId {
  const last = new URL(url).pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  const id = ideaGuideIds.find((x) => x === last);
  if (!id) throw new Response("Not found", { status: 404 });
  return id;
}

export async function loader({ request }: Route.LoaderArgs) {
  const { ideaGuideData } = await import("../lib/idea-guide.server");
  return ideaGuideData(ideaOf(request.url));
}

export function meta({ loaderData: data, location }: Route.MetaArgs) {
  const page = data ? copy.pages[data.id] : null;
  return page ? pageMeta({ title: gershayim(page.name), description: gershayim(page.lede), location }) : [];
}

export default function GuideIdea() {
  const data = useLoaderData<typeof loader>();
  return <IdeaGuide content={ideaContent[data.id]} data={data} />;
}
