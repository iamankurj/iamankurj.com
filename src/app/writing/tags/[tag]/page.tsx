import {
  Column,
  Heading,
  Meta,
  Schema,
  SmartLink,
  Text,
} from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PostList, toPostListItem } from "@/components/writing/PostList";
import { getCollection } from "@/lib/content/load";
import { baseURL, meta } from "@/resources/seo";
import {
  WRITING_BASE_PATH,
  collectTags,
  postsWithTag,
  tagLabel,
  tagPath,
  writingPageContent,
} from "@/resources/writing";

type TagPageProps = {
  params: Promise<{ tag: string }>;
};

export const dynamicParams = false;

export function generateStaticParams(): { tag: string }[] {
  return collectTags(getCollection("writing")).map(({ tag }) => ({ tag }));
}

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const { tag } = await params;
  const path = tagPath(tag);

  return {
    ...Meta.generate({
      title: `#${tagLabel(tag)} | Writing | Ankur Jain`,
      description: `Posts by Ankur Jain tagged ${tagLabel(tag)}.`,
      baseURL,
      path,
      image: meta.writing.image,
      robots: meta.writing.robots,
    }),
    alternates: { canonical: `${baseURL}${path}` },
  };
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag } = await params;
  const posts = postsWithTag(getCollection("writing"), tag);

  if (posts.length === 0) {
    notFound();
  }

  const path = tagPath(tag);

  return (
    <Column fillWidth horizontal="center">
      <Schema
        as="webPage"
        baseURL={baseURL}
        path={path}
        title={`#${tagLabel(tag)}`}
        description={`Posts tagged ${tagLabel(tag)}.`}
        image={meta.writing.image}
      />

      <Column maxWidth="s" gap="40" fillWidth>
        <Column gap="12" fillWidth>
          <SmartLink href={WRITING_BASE_PATH} prefixIcon="chevronLeft">
            <Text variant="label-strong-m">{writingPageContent.title}</Text>
          </SmartLink>
          <Heading as="h1" variant="display-strong-s">
            #{tagLabel(tag)}
          </Heading>
        </Column>

        <PostList posts={posts.map(toPostListItem)} />
      </Column>
    </Column>
  );
}
