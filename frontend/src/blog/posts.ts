import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import { getCollection, render, type CollectionEntry } from "astro:content";
import { markdownOptions } from "./markdown";

function getPublishedPosts() {
  return getCollection("blog", ({ data }) => data.is_publish);
}

export async function getArticlePaths() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export async function renderArticle(post: CollectionEntry<"blog">) {
  const article = await render(post);
  // Astro collects the leading hash link along with the heading text.
  const outline = article.headings.map(heading => ({ ...heading, text: heading.text.replace(/^#/, "").trim() }));
  return { ...article, outline };
}

export async function getPostPreviews() {
  const posts = await getPublishedPosts();
  const processor = await createMarkdownProcessor(markdownOptions);
  posts.sort((a, b) => b.data.created.localeCompare(a.data.created));

  return Promise.all(posts.map(async (post) => {
    const { password, ...metadata } = post.data;
    if (password) return { id: post.id, ...metadata, preview: null };
    const [excerpt, remainder] = post.body?.split(/<!--\s*more\s*-->/, 2) ?? [];
    const summary = remainder !== undefined ? excerpt : null;
    const preview = summary ? (await processor.render(summary)).code : null;
    return { id: post.id, ...metadata, preview };
  }));
}

export type PostPreview = Awaited<ReturnType<typeof getPostPreviews>>[number];
