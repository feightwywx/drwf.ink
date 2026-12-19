import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

export async function loadArticleShell(event: TransitionBeforePreparationEvent, load: () => Promise<void>) {
  const url = event.to;
  const restoreScroll = event.navigationType === "traverse" && history.state?.scrollY > 0;
  if (event.formData || url.hash || restoreScroll || !/^\/blog\/\d+\/?$/.test(url.pathname)) {
    await load();
    return;
  }

  // Let Astro prepare the shell while retaining the readable article URL in history.
  event.to = new URL(`${url.pathname.replace(/\/$/, "")}/shell/`, url);
  try {
    await load();
  } finally {
    event.to = url;
  }
}

export async function loadArticleBody(target: HTMLElement, transition: Promise<void>, signal: AbortSignal) {
  try {
    const response = await fetch(target.dataset.articleLoad!, { signal });
    if (!response.ok) throw new Error(`Article request failed: ${response.status}`);
    const { body: html, drawer } = target.dataset.articleLoad!.endsWith(".json")
      ? await response.json()
      : { body: await response.text() };
    await transition;
    if (signal.aborted || !target.isConnected) return;

    const template = document.createElement("template");
    template.innerHTML = html;
    const body = template.content.querySelector("[data-article-body]");
    if (!body) throw new Error("Article body missing");

    if (drawer) document.querySelector("[data-drawer-outline]")!.innerHTML = drawer;
    target.replaceWith(body);
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    document.dispatchEvent(new Event("article:body-ready"));
  } catch {
    await transition.catch(() => {});
    if (signal.aborted || !target.isConnected) return;
    const failure = target.querySelector<HTMLElement>("[data-article-load-error]")!;
    failure.hidden = false;
    target.replaceChildren(failure);
    target.removeAttribute("aria-busy");
  }
}
