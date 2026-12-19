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
let pendingCardScroll: Element | undefined;
const listScrolls = new Map<string, number>();
let revision = 0;

function clearMotion() {
  const root = document.documentElement;
  root.removeAttribute("data-headline-transition");
  root.removeAttribute("data-headline-shared");
  root.removeAttribute("data-headline-cover");
  root.style.removeProperty("--headline-extension-enter");
  root.style.removeProperty("--headline-extension-exit");
  document.querySelector("[data-headline-moving]")?.removeAttribute("data-headline-moving");
  document.querySelector("[data-headline-extension]")?.removeAttribute("data-headline-extension");
  extensionMotion = undefined;
  pendingCardScroll = undefined;
}

function listingPath(url: URL) {
  return url.pathname.replace(/\/page\/\d+\/?$/, "").replace(/\/$/, "");
}

function normalizedPath(pathname: string) {
  return pathname.replace(/\/$/, "");
}

function rememberListScroll(url: URL) {
  if (url.pathname === "/blog" || /^\/blog\/page\/\d+\/?$/.test(url.pathname)) {
    listScrolls.set(normalizedPath(url.pathname), window.scrollY);
  }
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

// Bring a card that the headline jumps into on screen before the swap is captured.
// Keep the viewport the list was left at when the card was already fully visible.
export function scrollToArticleCard() {
  if (!pendingCardScroll) return;
  const card = pendingCardScroll;
  pendingCardScroll = undefined;
  const bounds = card.getBoundingClientRect();
  if (!bounds.height) return;
  const root = document.documentElement;
  const view = listScrolls.get(normalizedPath(location.pathname)) ?? 0;
  const barBottom = document.querySelector(".mobile-app-bar")?.getBoundingClientRect().bottom ?? 0;
  const cardTop = window.scrollY + bounds.top;
  const cardBottom = cardTop + bounds.height;
  const margin = 16;
  let top = view;
  if (cardTop < view + barBottom) top = cardTop - barBottom - margin;
  else if (cardBottom > view + innerHeight) top = cardBottom - innerHeight + margin;
  const limit = root.scrollHeight - innerHeight;
  window.scrollTo({ top: Math.max(0, Math.min(top, limit)), behavior: "instant" });
}

export function prepareHeadlineMotion(event: TransitionBeforePreparationEvent) {
  revision += 1;
  clearMotion();
  rememberListScroll(event.from);
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (event.to.hash || listingPath(event.from) === listingPath(event.to)) return;

  const { newDocument, from, to, sourceElement, navigationType } = event;
  const oldHeadline = document.querySelector(".headline");
  const newHeadline = newDocument.querySelector(".headline");
  if (!oldHeadline || !newHeadline) return;
  const isArchive = (pathname: string) => pathname.startsWith("/blog/category/") || pathname.startsWith("/blog/tag/");
  const archiveSwitch = isArchive(from.pathname) && isArchive(to.pathname);
  const openingArticle = newHeadline.matches(".headline--article");
  const leavingArticle = oldHeadline.matches(".headline--article");
  const clickedCard = openingArticle
    ? sourceElement?.closest(".blog-card-link")?.closest(".blog-card")
    : undefined;
  const archiveArticle = (openingArticle && oldHeadline.matches(".headline--archive") && !clickedCard)
    || (leavingArticle && newHeadline.matches(".headline--archive"));

  let before = oldHeadline;
  let after = newHeadline;
  let direction = oldHeadline.matches(".headline--covered") || newHeadline.matches(".headline--covered")
    ? "headline" : "shared-cover";
  if (openingArticle && !archiveArticle) {
    const card = clickedCard ?? (navigationType === "traverse" ? articleCard(document, to) : undefined);
    if (card) {
      before = card;
      direction = "from-card";
    }
  } else if (leavingArticle && !archiveArticle) {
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
  if (!visible && !archiveSwitch && !archiveArticle) {
    // The headline is off screen, so there is nothing to animate; still land the
    // list on the card the article would jump into.
    if (leavingArticle) pendingCardScroll = articleCard(newDocument, from) ?? undefined;
    return;
  }

  const leavingToSummary = leavingArticle && !archiveArticle
    && !newHeadline.matches(".headline--article") && direction !== "to-card";
  const mode = archiveArticle ? "archive-article"
    : leavingToSummary ? "article-summary"
      : archiveSwitch ? "archive" : direction;
  const sharedCard = mode === "archive-article" || mode === "article-summary"
    || mode === "archive" || mode === "shared-cover";
  document.documentElement.setAttribute("data-headline-transition", mode);
  newDocument.documentElement.setAttribute("data-headline-transition", mode);
  document.documentElement.toggleAttribute("data-headline-shared", sharedCard);
  newDocument.documentElement.toggleAttribute("data-headline-shared", sharedCard);
  const covered = newHeadline.matches(".headline--covered");
  document.documentElement.toggleAttribute("data-headline-cover", covered);
  newDocument.documentElement.toggleAttribute("data-headline-cover", covered);
  if (!visible) return;
  pendingCardScroll = direction === "to-card" && navigationType !== "traverse" ? after : undefined;
  markHeadlinePair(before, after, beforeBounds);
}

function markHeadlinePair(before: Element, after: Element, beforeBounds: DOMRect) {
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

export function animateArticleUnlock(lock: HTMLElement, unlock: () => void) {
  revision += 1;
  clearMotion();
  document.documentElement.dataset.headlineTransition = "unlock";
  const headline = lock.parentElement!.querySelector("header.headline--article")!;
  document.documentElement.setAttribute("data-headline-shared", "");
  document.documentElement.toggleAttribute("data-headline-cover", headline.matches(".headline--covered"));
  markHeadlinePair(lock, headline, lock.getBoundingClientRect());
  const transition = document.startViewTransition(() => {
    unlock();
    positionHeadlineExtensions();
  });
  clearAfterTransition(transition.finished);
}

export function finishHeadlineMotion(event: TransitionBeforeSwapEvent) {
  if (!event.newDocument.documentElement.hasAttribute("data-headline-transition")) return;
  clearAfterTransition(event.viewTransition.finished);
}

function clearAfterTransition(finished: Promise<unknown>) {
  const transitionRevision = revision;
  void finished.then(() => {
    if (transitionRevision === revision) clearMotion();
  });
}
