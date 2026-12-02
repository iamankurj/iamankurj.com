import type { MetadataRoute } from "next";

import { getCollection } from "@/lib/content/load";
import { buildSitemapEntries } from "@/resources/siteIndexing";

export default function sitemap(): MetadataRoute.Sitemap {
  const projects = getCollection("projects").map((project) => ({
    slug: project.slug,
    publishedAt: project.metadata.publishedAt,
  }));

  const posts = getCollection("writing").map((post) => ({
    slug: post.slug,
    publishedAt: post.metadata.publishedAt,
    updatedAt: post.metadata.updatedAt,
    tags: post.metadata.tags,
  }));

  return buildSitemapEntries(projects, { posts });
}
