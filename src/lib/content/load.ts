import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

import { assertMarkdownLinksAllowed } from "./lintMarkdownLinks";
import { collectionDir, type ContentCollection } from "./paths";
import {
  parsePostFrontmatter,
  parseProjectFrontmatter,
  type PostFrontmatter,
  type ProjectFrontmatter,
} from "./schemas";

export type ContentEntry<TMeta> = {
  slug: string;
  metadata: TMeta;
  body: string;
};

export type LoadOptions = {
  /** Override project root (defaults to `process.cwd()`). Useful in tests. */
  cwd?: string;
  /**
   * When false, entries with `draft: true` are omitted.
   * Default: include drafts unless `NODE_ENV === "production"`.
   */
  includeDrafts?: boolean;
};

/** Frontmatter type per collection; collections without a schema are `never`. */
export type CollectionMetadata<C extends ContentCollection> = C extends "projects"
  ? ProjectFrontmatter
  : C extends "writing"
    ? PostFrontmatter
    : never;

export type CollectionEntry<C extends ContentCollection> = ContentEntry<
  CollectionMetadata<C>
>;

type AnyEntry = ContentEntry<ProjectFrontmatter | PostFrontmatter>;

function includeDrafts(options?: LoadOptions): boolean {
  return options?.includeDrafts ?? process.env.NODE_ENV !== "production";
}

function parseMetadata(
  collection: ContentCollection,
  data: unknown,
): ProjectFrontmatter | PostFrontmatter {
  switch (collection) {
    case "projects":
      return parseProjectFrontmatter(data);
    case "writing":
      return parsePostFrontmatter(data);
    default:
      throw new Error(
        `No frontmatter schema registered for collection "${collection}"`,
      );
  }
}

function listMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  return fs
    .readdirSync(dir)
    .filter((file) => path.extname(file) === ".md")
    .sort();
}

function readMarkdownEntry(
  collection: ContentCollection,
  filePath: string,
): AnyEntry {
  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);
  const slug = path.basename(filePath, path.extname(filePath));

  const body = content.trim();

  try {
    const metadata = parseMetadata(collection, data);
    assertMarkdownLinksAllowed(body, filePath);
    return {
      slug,
      metadata,
      body,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Invalid markdown link")
    ) {
      throw error;
    }

    const detail =
      error instanceof Error ? error.message : "Unknown validation error";
    throw new Error(`Invalid frontmatter in ${filePath}: ${detail}`, {
      cause: error,
    });
  }
}

function byProjectListOrder(
  a: ContentEntry<ProjectFrontmatter>,
  b: ContentEntry<ProjectFrontmatter>,
): number {
  const byOrder = a.metadata.order - b.metadata.order;
  if (byOrder !== 0) {
    return byOrder;
  }

  const byDate = b.metadata.publishedAt.localeCompare(a.metadata.publishedAt);
  if (byDate !== 0) {
    return byDate;
  }

  return a.slug.localeCompare(b.slug);
}

/** Newest first; slug breaks ties so the order is stable. */
function byPostListOrder(
  a: ContentEntry<PostFrontmatter>,
  b: ContentEntry<PostFrontmatter>,
): number {
  const byDate = b.metadata.publishedAt.localeCompare(a.metadata.publishedAt);
  return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
}

function sortEntries(collection: ContentCollection, entries: AnyEntry[]) {
  if (collection === "projects") {
    return (entries as ContentEntry<ProjectFrontmatter>[]).sort(
      byProjectListOrder,
    );
  }
  if (collection === "writing") {
    return (entries as ContentEntry<PostFrontmatter>[]).sort(byPostListOrder);
  }
  return entries;
}

/**
 * Load all markdown entries for a collection.
 * Missing directory → `[]`. Invalid frontmatter → throws (includes file path).
 * Does not call Next.js `notFound()`.
 */
export function getCollection<C extends ContentCollection>(
  collection: C,
  options?: LoadOptions,
): CollectionEntry<C>[] {
  const dir = collectionDir(collection, options?.cwd);
  const allowDrafts = includeDrafts(options);

  const entries = listMarkdownFiles(dir)
    .map((file) => readMarkdownEntry(collection, path.join(dir, file)))
    .filter((entry) => allowDrafts || !entry.metadata.draft);

  return sortEntries(collection, entries) as CollectionEntry<C>[];
}

/**
 * Load one entry by slug (filename without `.md`).
 * Missing / filtered draft → `null`. Invalid frontmatter → throws.
 */
export function getEntry<C extends ContentCollection>(
  collection: C,
  slug: string,
  options?: LoadOptions,
): CollectionEntry<C> | null {
  const filePath = path.join(
    collectionDir(collection, options?.cwd),
    `${slug}.md`,
  );

  if (!fs.existsSync(filePath)) {
    return null;
  }

  const entry = readMarkdownEntry(collection, filePath);

  if (!includeDrafts(options) && entry.metadata.draft) {
    return null;
  }

  return entry as CollectionEntry<C>;
}
