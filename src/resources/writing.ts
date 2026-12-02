import type { PostFrontmatter } from "@/lib/content/schemas";

/** Site path for the writing index (blog). */
export const WRITING_BASE_PATH = "/writing";

export function postPath(slug: string): string {
  return `${WRITING_BASE_PATH}/${slug}`;
}

export function tagPath(tag: string): string {
  return `${WRITING_BASE_PATH}/tags/${tag}`;
}

export const FEED_PATH = `${WRITING_BASE_PATH}/feed.xml`;

/** List-page chrome copy (post bodies come from markdown files). */
export const writingPageContent = {
  title: "Writing",
  description:
    "Engineering deep dives: how I design, build and run software, with the measurements behind the decisions.",
} as const;

/** Display label for a tag slug (`ai-native` → `ai native`). */
export function tagLabel(tag: string): string {
  return tag.replace(/-/g, " ");
}

type PostLike = { slug: string; metadata: PostFrontmatter };

/** Every tag used by the posts with its post count, most used first, then A–Z. */
export function collectTags(
  posts: PostLike[],
): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.metadata.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function postsWithTag<T extends PostLike>(posts: T[], tag: string): T[] {
  return posts.filter((post) => post.metadata.tags.includes(tag));
}

export function postsForProject<T extends PostLike>(
  posts: T[],
  projectSlug: string,
): T[] {
  return posts.filter((post) => post.metadata.project === projectSlug);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RFC 822 date for RSS from a YYYY-MM-DD calendar date (midnight UTC). */
function rssDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toUTCString();
}

/**
 * RSS 2.0 feed of the given posts (pass them newest first).
 * Items carry the summary, not the full body, so readers click through to the canonical page.
 */
export function buildRssFeed(
  posts: PostLike[],
  options: { siteBaseURL: string; title: string; description: string },
): string {
  const { siteBaseURL, title, description } = options;
  const items = posts
    .map((post) => {
      const url = `${siteBaseURL}${postPath(post.slug)}`;
      const categories = post.metadata.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");
      return [
        "    <item>",
        `      <title>${escapeXml(post.metadata.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rssDate(post.metadata.publishedAt)}</pubDate>`,
        `      <description>${escapeXml(post.metadata.summary)}</description>`,
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const lastBuild = posts[0]
    ? `\n    <lastBuildDate>${rssDate(posts[0].metadata.updatedAt ?? posts[0].metadata.publishedAt)}</lastBuildDate>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${siteBaseURL}${WRITING_BASE_PATH}</link>
    <description>${escapeXml(description)}</description>
    <language>en</language>
    <atom:link href="${siteBaseURL}${FEED_PATH}" rel="self" type="application/rss+xml"/>${lastBuild}
${items}
  </channel>
</rss>
`;
}
