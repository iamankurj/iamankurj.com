import { getCollection } from "@/lib/content/load";
import { baseURL, meta } from "@/resources/seo";
import { buildRssFeed } from "@/resources/writing";

export const dynamic = "force-static";

export function GET(): Response {
  const xml = buildRssFeed(getCollection("writing"), {
    siteBaseURL: baseURL,
    title: "Ankur Jain — Writing",
    description: meta.writing.description,
  });

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
