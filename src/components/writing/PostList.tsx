import { Column, Heading, Row, SmartLink, Text } from "@once-ui-system/core";

import { formatProjectDate } from "@/resources/projects";
import { postPath, tagLabel, tagPath } from "@/resources/writing";

export type PostListItem = {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  tags: string[];
};

/** Tag links shown under a post title or at the top of a post. */
export function PostTags({ tags }: { tags: string[] }) {
  return (
    <Row gap="12" wrap>
      {tags.map((tag) => (
        <SmartLink key={tag} href={tagPath(tag)}>
          <Text variant="label-default-s" onBackground="brand-medium">
            #{tagLabel(tag)}
          </Text>
        </SmartLink>
      ))}
    </Row>
  );
}

/** Newest-first list of posts: date, linked title, summary, tags. */
export function PostList({
  posts,
  headingAs = "h2",
}: {
  posts: PostListItem[];
  headingAs?: "h2" | "h3";
}) {
  return (
    <Column as="ul" gap="32" fillWidth style={{ listStyle: "none", padding: 0 }}>
      {posts.map((post) => (
        <Column as="li" key={post.slug} gap="8" fillWidth>
          <Text variant="body-default-xs" onBackground="neutral-weak">
            {formatProjectDate(post.publishedAt)}
          </Text>
          <SmartLink href={postPath(post.slug)}>
            <Heading as={headingAs} variant="heading-strong-l" wrap="balance">
              {post.title}
            </Heading>
          </SmartLink>
          <Text variant="body-default-m" onBackground="neutral-medium" wrap="pretty">
            {post.summary}
          </Text>
          <PostTags tags={post.tags} />
        </Column>
      ))}
    </Column>
  );
}

export function toPostListItem(post: {
  slug: string;
  metadata: {
    title: string;
    summary: string;
    publishedAt: string;
    tags: string[];
  };
}): PostListItem {
  return {
    slug: post.slug,
    title: post.metadata.title,
    summary: post.metadata.summary,
    publishedAt: post.metadata.publishedAt,
    tags: post.metadata.tags,
  };
}
