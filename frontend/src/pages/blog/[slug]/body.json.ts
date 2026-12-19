import type { APIRoute } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { getArticlePaths, renderArticle } from "../../../blog/posts";
import ArticleBody from "../../../components/ArticleBody.astro";
import ArticleOutline from "../../../components/ArticleOutline.astro";

export async function getStaticPaths() {
  return (await getArticlePaths()).filter(({ props }) => props.post.data.password);
}

export const GET: APIRoute = async ({ props: { post } }) => {
  const article = await renderArticle(post);
  const container = await AstroContainer.create();
  const body = await container.renderToString(ArticleBody, { props: { post, article } });
  const drawer = await container.renderToString(ArticleOutline, {
    props: { headings: article.outline, inDrawer: true },
  });
  return Response.json({ body, drawer });
};
