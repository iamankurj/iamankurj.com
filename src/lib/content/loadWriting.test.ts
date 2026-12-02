import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCollection, getEntry } from "./load";

const fixturesCwd = path.join(import.meta.dirname, "__fixtures__");
const invalidCwd = path.join(import.meta.dirname, "__fixtures__", "invalid-content");

describe("writing collection", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("loads posts newest first", () => {
    const posts = getCollection("writing", {
      cwd: fixturesCwd,
      includeDrafts: true,
    });

    expect(posts.map((post) => post.slug)).toEqual([
      "draft-post",
      "newer-post",
      "older-post",
    ]);
    expect(posts[2]?.metadata.tags).toEqual(["engineering", "postgres"]);
    expect(posts[2]?.metadata.project).toBe("alpha");
    expect(posts[1]?.metadata.updatedAt).toBe("2026-03-20");
  });

  it("omits drafts in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    const posts = getCollection("writing", { cwd: fixturesCwd });

    expect(posts.map((post) => post.slug)).toEqual(["newer-post", "older-post"]);
    expect(getEntry("writing", "draft-post", { cwd: fixturesCwd })).toBeNull();
  });

  it("returns one post by slug", () => {
    const post = getEntry("writing", "older-post", { cwd: fixturesCwd });

    expect(post?.metadata.title).toBe("Older Post");
    expect(post?.body).toBe("Older body.");
  });

  it("rejects a post without tags", () => {
    expect(() =>
      getCollection("writing", { cwd: invalidCwd, includeDrafts: true }),
    ).toThrow(/Invalid frontmatter/);
  });
});
