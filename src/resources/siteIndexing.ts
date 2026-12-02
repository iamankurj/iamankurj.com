import { projectPath } from "@/resources/projects";
import { baseURL, meta } from "@/resources/seo";
import { postPath, tagPath } from "@/resources/writing";

export type SitemapProject = {
  slug: string;
  publishedAt?: string;
};

export type SitemapPost = {
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
};

export type SitemapEntry = {
  url: string;
  lastModified?: string | Date;
};

/** Static indexable routes plus published project, post and tag URLs. */
export function buildSitemapEntries(
  projects: SitemapProject[],
  options?: {
    siteBaseURL?: string;
    lastModified?: string | Date;
    posts?: SitemapPost[];
  },
): SitemapEntry[] {
  const site = options?.siteBaseURL ?? baseURL;
  const lastModified = options?.lastModified ?? new Date();

  const staticRoutes: SitemapEntry[] = [
    { url: `${site}${meta.home.path === "/" ? "" : meta.home.path}`, lastModified },
    { url: `${site}${meta.experience.path}`, lastModified },
    { url: `${site}${meta.projects.path}`, lastModified },
    { url: `${site}${meta.writing.path}`, lastModified },
  ];

  const projectRoutes = projects.map((project) => ({
    url: `${site}${projectPath(project.slug)}`,
    lastModified: project.publishedAt ?? lastModified,
  }));

  const posts = options?.posts ?? [];
  const postRoutes = posts.map((post) => ({
    url: `${site}${postPath(post.slug)}`,
    lastModified: post.updatedAt ?? post.publishedAt,
  }));

  const tags = [...new Set(posts.flatMap((post) => post.tags))].sort();
  const tagRoutes = tags.map((tag) => ({
    url: `${site}${tagPath(tag)}`,
    lastModified,
  }));

  return [...staticRoutes, ...projectRoutes, ...postRoutes, ...tagRoutes];
}

export function buildRobotsConfig(options?: { siteBaseURL?: string }) {
  const site = options?.siteBaseURL ?? baseURL;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    sitemap: `${site}/sitemap.xml`,
  };
}
