import {
  Column,
  HeadingLink,
  Meta,
  Row,
  Schema,
  SmartLink,
  Text,
} from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MarkdownBody } from "@/components/markdown/MarkdownBody";
import { slugifyHeadingText } from "@/components/markdown/markdownLink";
import { PostTags } from "@/components/writing/PostList";
import { getCollection, getEntry } from "@/lib/content/load";
import { formatProjectDate, projectPath } from "@/resources/projects";
import { baseURL, meta } from "@/resources/seo";
import {
  WRITING_BASE_PATH,
  postPath,
  writingPageContent,
} from "@/resources/writing";

type PostPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getCollection("writing").map((post) => ({ slug: post.slug }));
}

const author = { name: "Ankur Jain", url: baseURL };

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getEntry("writing", slug);

  if (!post) {
    return {};
  }

  const path = postPath(post.slug);
  const generated = Meta.generate({
    title: `${post.metadata.title} | Ankur Jain`,
    description: post.metadata.summary,
    baseURL,
    path,
    image: post.metadata.image || meta.writing.image,
    robots: meta.writing.robots,
    type: "article",
    publishedTime: post.metadata.publishedAt,
    author,
  });

  // Explicit canonical so cross-posts (LinkedIn, dev.to) can point back here.
  return {
    ...generated,
    alternates: { canonical: `${baseURL}${path}` },
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = getEntry("writing", slug);

  if (!post) {
    notFound();
  }

  const path = postPath(post.slug);
  const project = post.metadata.project
    ? getEntry("projects", post.metadata.project)
    : null;

  return (
    <Column fillWidth horizontal="center">
      <Schema
        as="blogPosting"
        baseURL={baseURL}
        path={path}
        title={post.metadata.title}
        description={post.metadata.summary}
        image={post.metadata.image || meta.writing.image}
        datePublished={post.metadata.publishedAt}
        dateModified={post.metadata.updatedAt ?? post.metadata.publishedAt}
        author={author}
      />

      <Column maxWidth="s" gap="32" fillWidth>
        <Column gap="12" fillWidth>
          <SmartLink href={WRITING_BASE_PATH} prefixIcon="chevronLeft">
            <Text variant="label-strong-m">{writingPageContent.title}</Text>
          </SmartLink>

          <Text variant="body-default-xs" onBackground="neutral-weak">
            {formatProjectDate(post.metadata.publishedAt)}
            {post.metadata.updatedAt
              ? ` · Updated ${formatProjectDate(post.metadata.updatedAt)}`
              : null}
          </Text>

          <HeadingLink
            as="h1"
            id={slugifyHeadingText(post.metadata.title)}
            textVariant="display-strong-s"
          >
            {post.metadata.title}
          </HeadingLink>

          <Text
            variant="body-default-l"
            onBackground="neutral-medium"
            wrap="balance"
          >
            {post.metadata.summary}
          </Text>

          <PostTags tags={post.metadata.tags} />

          {project ? (
            <Row marginTop="8">
              <SmartLink href={projectPath(project.slug)} prefixIcon="rocket">
                <Text variant="body-default-s">
                  Part of the {project.metadata.title} case study
                </Text>
              </SmartLink>
            </Row>
          ) : null}
        </Column>

        <Column as="article" fillWidth>
          <MarkdownBody body={post.body} />
        </Column>
      </Column>
    </Column>
  );
}
