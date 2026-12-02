import {
  Column,
  Heading,
  LetterFx,
  Meta,
  RevealFx,
  Row,
  Schema,
  SmartLink,
  Text,
} from "@once-ui-system/core";

import { PostList, PostTags, toPostListItem } from "@/components/writing/PostList";
import { getCollection } from "@/lib/content/load";
import { baseURL, meta } from "@/resources/seo";
import { FEED_PATH, collectTags, writingPageContent } from "@/resources/writing";

export async function generateMetadata() {
  return {
    ...Meta.generate({
      title: meta.writing.title,
      description: meta.writing.description,
      baseURL,
      path: meta.writing.path,
      image: meta.writing.image,
      robots: meta.writing.robots,
    }),
    alternates: {
      canonical: `${baseURL}${meta.writing.path}`,
      types: { "application/rss+xml": `${baseURL}${FEED_PATH}` },
    },
  };
}

export default function Writing() {
  const posts = getCollection("writing");
  const tags = collectTags(posts).map(({ tag }) => tag);

  return (
    <Column fillWidth horizontal="center">
      <Schema
        as="webPage"
        baseURL={baseURL}
        path={meta.writing.path}
        title={meta.writing.title}
        description={meta.writing.description}
        image={meta.writing.image}
      />

      <Column maxWidth="s" gap="40" fillWidth>
        <Column gap="12" fillWidth>
          <Heading as="h1" variant="display-strong-s">
            <LetterFx speed="medium" trigger="instant">
              {writingPageContent.title}
            </LetterFx>
          </Heading>
          <RevealFx delay={0.1}>
            <Text variant="body-default-l" onBackground="neutral-medium">
              {writingPageContent.description}
            </Text>
          </RevealFx>
          <Row gap="16" vertical="center" wrap>
            {tags.length > 0 ? <PostTags tags={tags} /> : null}
            <SmartLink href={FEED_PATH} prefixIcon="rss">
              <Text variant="label-default-s">RSS</Text>
            </SmartLink>
          </Row>
        </Column>

        {posts.length === 0 ? (
          <Text variant="body-default-m" onBackground="neutral-weak">
            No posts published yet.
          </Text>
        ) : (
          <PostList posts={posts.map(toPostListItem)} />
        )}
      </Column>
    </Column>
  );
}
