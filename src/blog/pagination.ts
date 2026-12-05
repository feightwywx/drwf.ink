import type { PostPreview } from "./posts";

const pageSize = 10;

export function getBlogPages(posts: PostPreview[]) {
  const totalPages = Math.max(1, Math.ceil(posts.length / pageSize));
  return Array.from({ length: totalPages }, (_, index) => {
    const currentPage = index + 1;
    return {
      params: { page: pagePath(currentPage) },
      props: {
        posts: posts.slice(index * pageSize, currentPage * pageSize),
        currentPage,
        totalPages,
      },
    };
  });
}

function pagePath(page: number) {
  return page > 1 ? `page/${page}` : undefined;
}

export function pageHref(base: string, page: number) {
  const path = pagePath(page);
  return path ? `${base}/${path}` : base;
}
