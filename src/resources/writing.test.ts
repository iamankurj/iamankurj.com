import { describe, expect, it } from "vitest";

import type { PostFrontmatter } from "@/lib/content/schemas";
import { postFrontmatterSchema } from "@/lib/content/schemas";
import {
  buildRssFeed,
  collectTags,
  postPath,
  postsForProject,
  postsWithTag,
  tagLabel,
  tagPath,
} from "./writing";

function post(slug: string, meta: Partial<PostFrontmatter>) {
  return {
    slug,
    metadata: {
      title: slug,
      summary: `${slug} summary`,
      publishedAt: "2026-01-01",
      tags: ["engineering"],
      draft: false,
      ...meta,
    } satisfies PostFrontmatter,
  };
}

const posts = [
  post("b", { publishedAt: "2026-02-01", tags: ["engineering", "postgres"], project: "coursecorrect" }),
  post("a", { tags: ["engineering", "ai-native"] }),
  post("c", { tags: ["fitness"] }),
];

describe("paths", () => {
  it("builds post and tag paths under /writing", () => {
    expect(postPath("hello")).toBe("/writing/hello");
    expect(tagPath("ai-native")).toBe("/writing/tags/ai-native");
    expect(tagLabel("ai-native")).toBe("ai native");
  });
});

describe("collectTags", () => {
  it("counts tags, most used first, then alphabetical", () => {
    expect(collectTags(posts)).toEqual([
      { tag: "engineering", count: 2 },
      { tag: "ai-native", count: 1 },
      { tag: "fitness", count: 1 },
      { tag: "postgres", count: 1 },
    ]);
  });
});

describe("filters", () => {
  it("selects posts by tag and by project", () => {
    expect(postsWithTag(posts, "engineering").map((p) => p.slug)).toEqual(["b", "a"]);
    expect(postsWithTag(posts, "missing")).toEqual([]);
    expect(postsForProject(posts, "coursecorrect").map((p) => p.slug)).toEqual(["b"]);
  });
});

describe("postFrontmatterSchema", () => {
  it("rejects tags that are not kebab-case", () => {
    const result = postFrontmatterSchema.safeParse({
      title: "T",
      summary: "S",
      publishedAt: "2026-01-01",
      tags: ["AI Native"],
    });
    expect(result.success).toBe(false);
  });
});

describe("buildRssFeed", () => {
  const xml = buildRssFeed(
    [post("x", { title: "Costs & <limits>", publishedAt: "2026-03-05", tags: ["engineering"] })],
    { siteBaseURL: "https://example.com", title: "Feed", description: "Desc" },
  );

  it("links items to canonical post URLs", () => {
    expect(xml).toContain("<link>https://example.com/writing/x</link>");
    expect(xml).toContain('<guid isPermaLink="true">https://example.com/writing/x</guid>');
    expect(xml).toContain('href="https://example.com/writing/feed.xml" rel="self"');
  });

  it("escapes XML and formats dates as RFC 822", () => {
    expect(xml).toContain("<title>Costs &amp; &lt;limits&gt;</title>");
    expect(xml).toContain("<pubDate>Thu, 05 Mar 2026 00:00:00 GMT</pubDate>");
    expect(xml).toContain("<category>engineering</category>");
  });

  it("is valid without posts", () => {
    const empty = buildRssFeed([], { siteBaseURL: "https://example.com", title: "F", description: "D" });
    expect(empty).toContain("<channel>");
    expect(empty).not.toContain("<item>");
  });
});
