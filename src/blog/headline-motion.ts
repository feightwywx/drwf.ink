import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from "astro:transitions/client";

interface HeadlineExtension {
  element: Element;
  edge: "above" | "below";
}

let extensionMotion: {
  before: DOMRect;
  after: Element;
  entering?: HeadlineExtension;
  leaving?: { bounds: DOMRect; edge: HeadlineExtension["edge"] };
} | undefined;
let revision = 0;

function clearMotion() {
  const root = document.documentElement;
  root.removeAttribute("data-headline-transition");
  root.style.removeProperty("--headline-extension-enter");
  root.style.removeProperty("--headline-extension-exit");
  document.querySelector("[data-headline-moving]")?.removeAttribute("data-headline-moving");
  document.querySelector("[data-headline-extension]")?.removeAttribute("data-headline-extension");
  extensionMotion = undefined;
}

function listingPath(url: URL) {
  return url.pathname.replace(/\/page\/\d+\/?$/, "").replace(/\/$/, "");
}

function articleCard(page: Document, url: URL) {
  const id = url.pathname.replace(/\/$/, "").split("/").at(-1);
  return page.getElementById(`post-link-${id}`)?.closest(".blog-card");
}

function markExtension(card: Element): HeadlineExtension | undefined {
  const above = card.previousElementSibling;
  const below = card.nextElementSibling;
  if (above?.matches(".archive-back")) {
    above.setAttribute("data-headline-extension", "above");
    return { element: above, edge: "above" };
  }
  if (below?.matches(".post-meta")) {
    below.setAttribute("data-headline-extension", "below");
    return { element: below, edge: "below" };
  }
}

function foldedTransform(bounds: DOMRect, edge: HeadlineExtension["edge"], card: DOMRect) {
  // At the folded end, inset the strip far enough to sit inside the card's rounded corners.
  const inset = 12;
  const x = card.left + inset - bounds.left;
  const y = edge === "above" ? card.top + inset - bounds.top : card.bottom - inset - bounds.bottom;
  return `translate(${x}px, ${y}px) scaleX(${(card.width - 2 * inset) / bounds.width})`;
}

export function positionHeadlineExtensions() {
  if (!extensionMotion) return;
  const { before, after, entering, leaving } = extensionMotion;
  const style = document.documentElement.style;
  if (entering) {
    const bounds = entering.element.getBoundingClientRect();
    if (bounds.width) style.setProperty("--headline-extension-enter", foldedTransform(bounds, entering.edge, before));
  }
  if (leaving?.bounds.width) {
    const end = after.getBoundingClientRect();
    style.setProperty("--headline-extension-exit", foldedTransform(leaving.bounds, leaving.edge, end));
  }
}

export function prepareHeadlineMotion(event: TransitionBeforePreparationEvent) {
  revision += 1;
  clearMotion();
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (event.to.hash || listingPath(event.from) === listingPath(event.to)) return;

  const { newDocument, from, to, sourceElement, navigationType } = event;
  const oldHeadline = document.querySelector(".headline");
  const newHeadline = newDocument.querySelector(".headline");
  if (!oldHeadline || !newHeadline) return;
  const categorySwitch = from.pathname.startsWith("/blog/category/") && to.pathname.startsWith("/blog/category/");
  const openingArticle = newHeadline.matches(".headline--article");
  const leavingArticle = oldHeadline.matches(".headline--article");
  const archiveArticle = (openingArticle && oldHeadline.matches(".headline--archive"))
    || (leavingArticle && newHeadline.matches(".headline--archive"));

  let before = oldHeadline;
  let after = newHeadline;
  let direction = oldHeadline.matches(".headline--covered") || newHeadline.matches(".headline--covered")
    ? "headline" : "shared-cover";
  if (openingArticle && !archiveArticle) {
    const card = sourceElement?.closest(".blog-card-link")?.closest(".blog-card")
      ?? (navigationType === "traverse" ? articleCard(document, to) : undefined);
    if (card) {
      before = card;
      direction = "from-card";
    }
  } else if (leavingArticle && !archiveArticle && navigationType === "traverse") {
    const card = articleCard(newDocument, from);
    if (card) {
      after = card;
      direction = "to-card";
    }
  }

  const beforeBounds = before.getBoundingClientRect();
  const barBottom = document.querySelector(".mobile-app-bar")?.getBoundingClientRect().bottom ?? 0;
  const edge = archiveArticle ? beforeBounds.top + 1 : beforeBounds.bottom;
  const restoringArchiveScroll = archiveArticle && navigationType === "traverse" && history.state?.scrollY > 0;
  const visible = !restoringArchiveScroll && edge > barBottom && beforeBounds.top < innerHeight;
  if (!visible && !categorySwitch && !archiveArticle) return;

  const mode = archiveArticle ? "archive-article" : categorySwitch ? "category" : direction;
  document.documentElement.setAttribute("data-headline-transition", mode);
  newDocument.documentElement.setAttribute("data-headline-transition", mode);
  if (!visible) return;
  before.setAttribute("data-headline-moving", "");
  after.setAttribute("data-headline-moving", "");

  const outgoing = markExtension(before);
  const incoming = markExtension(after);
  if (outgoing?.edge !== incoming?.edge) {
    extensionMotion = {
      before: beforeBounds,
      after,
      entering: incoming,
      leaving: outgoing && { bounds: outgoing.element.getBoundingClientRect(), edge: outgoing.edge },
    };
  }
}

export function finishHeadlineMotion(event: TransitionBeforeSwapEvent) {
  if (!event.newDocument.documentElement.hasAttribute("data-headline-transition")) return;
  const transitionRevision = revision;
  void event.viewTransition.finished.then(() => {
    if (transitionRevision === revision) clearMotion();
  });
}
