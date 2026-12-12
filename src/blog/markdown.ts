import type { AstroMarkdownOptions, RehypePlugin } from "@astrojs/markdown-remark";
import type { Element, ElementContent, Properties, Root } from "hast";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import sharp from "sharp";

function element(tagName: string, properties: Properties = {}, children: ElementContent[] = []): Element {
  return { type: "element", tagName, properties, children };
}

function text(value: string): ElementContent {
  return { type: "text", value };
}

function readingText(parent: Root | Element): string {
  return parent.children.map((node) => {
    if (node.type === "text") return node.value;
    if (node.type === "element" && !["pre", "script", "style"].includes(node.tagName)) {
      return readingText(node);
    }
    return "";
  }).join(" ");
}

const rehypeReadingStats: RehypePlugin = () => (tree, file) => {
  const prose = readingText(tree);
  // Count CJK characters individually and count other words and numbers as units.
  const separated = prose.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu, " $& ");
  const wordCount = separated.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu)?.length ?? 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 300));

  file.data.astro!.frontmatter!.readingStats = { wordCount, readingMinutes };
};

function previewImage(image: Element) {
  const { src, alt } = image.properties;
  if (typeof src !== "string") return image;
  const figure = element("figure", {}, [element("a", { href: src }, [image])]);
  if (typeof alt === "string" && alt) {
    figure.children.push(element("figcaption", {}, [text(alt)]));
  }
  return element("image-preview", {}, [figure]);
}

function copyButton() {
  const svg = element("svg", { width: 20, height: 20, viewBox: "0 0 24 24", fill: "currentColor", ariaHidden: "true" }, [
    element("path", {
      d: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
    }),
  ]);
  return element("button", { type: "button", className: ["copy-code"], title: "复制代码", ariaLabel: "复制代码", hidden: true }, [svg]);
}

async function prepareImage(image: Element) {
  const props = image.properties;
  props.loading ??= "lazy";
  props.decoding ??= "async";
  if (typeof props.src !== "string" || !props.src.startsWith("/statics/blog/") || props.width || props.height) return;
  const { width, height } = await sharp(`public${props.src}`).metadata();
  props.width = width;
  props.height = height;
}

const rehypeArticle: RehypePlugin = () => async (tree) => {
  const images: Promise<void>[] = [];
  function decorate(parent: Root | Element) {
    parent.children = parent.children.map((node) => {
      if (node.type !== "element") return node;

      if (node.tagName === "img") {
        images.push(prepareImage(node));
      }

      if (/^h[1-6]$/.test(node.tagName) && typeof node.properties.id === "string") {
        node.children.unshift(element("a", {
          className: ["heading-anchor"],
          href: "#" + encodeURIComponent(node.properties.id),
          ariaLabel: "跳转到此标题",
        }, [text("#")]));
      }

      const [first] = node.children;
      if (node.tagName === "p" && node.children.length === 1 && first?.type === "element" && first.tagName === "img") {
        images.push(prepareImage(first));
        return previewImage(first);
      }

      if (node.tagName === "pre" && first?.type === "element" && first.tagName === "code") {
        return element("code-block", {}, [
          copyButton(),
          element("span", { className: ["visually-hidden"], role: "status" }),
          node,
        ]);
      }

      decorate(node);
      return node;
    }) as typeof parent.children;
  }

  decorate(tree);
  await Promise.all(images);
};

export const markdownOptions = {
  smartypants: false,
  rehypePlugins: [rehypeRaw, rehypeSlug, rehypeReadingStats, rehypeArticle],
  shikiConfig: {
    themes: { light: "one-light", dark: "one-dark-pro" },
    defaultColor: false,
    langAlias: { commandline: "shellscript", C: "c" },
  },
} satisfies AstroMarkdownOptions;
