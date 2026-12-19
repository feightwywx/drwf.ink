import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

export async function preparePhotoMotion(event: TransitionBeforePreparationEvent) {
  const { newDocument, from, to, signal } = event;
  const current = document.documentElement.dataset.photography;
  const next = newDocument.documentElement.dataset.photography;
  const opening = current === "wall" && next === "detail";
  const closing = current === "detail" && next === "wall";
  const switching = current === "detail" && next === "detail";
  if (!opening && !closing && !switching) return;

  newDocument.querySelector<HTMLElement>("photo-viewer")?.classList.remove("preenter");
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let clearNames = () => {};
  const clear = () => {
    clearNames();
    delete document.documentElement.dataset.photoTransition;
  };

  if (switching) {
    const photo = newDocument.querySelector<HTMLImageElement>("photo-viewer img");
    if (!photo) return;
    const preload = new Image();
    preload.src = photo.src;
    await preload.decode().catch(() => {});
    if (signal.aborted) return;

    newDocument.documentElement.dataset.photoTransition = "switch";
    signal.addEventListener("abort", clear, { once: true });
    document.addEventListener(
      "astro:before-swap",
      ({ viewTransition }) => {
        void viewTransition.finished.then(clear, clear);
      },
      { once: true, signal },
    );
    return;
  }

  const wall = opening ? document : newDocument;
  const detail = opening ? newDocument : document;
  const path = (opening ? to : from).pathname.replace(/\/$/, "");
  const tile = wall.querySelector<HTMLImageElement>(`photo-wall a[href="${CSS.escape(path)}"] img`);
  const photo = detail.querySelector<HTMLImageElement>("photo-viewer img");
  const info = detail.querySelector<HTMLElement>(".photo-info");
  const tools = detail.querySelector<HTMLElement>(".photo-tools");
  if (!tile || !photo || !info || !tools) return;

  const preload = new Image();
  preload.src = (opening ? photo : tile).src;
  await preload.decode().catch(() => {});
  if (signal.aborted) return;

  tile.style.viewTransitionName = photo.style.viewTransitionName = "photo-card";
  info.style.viewTransitionName = "photo-info";
  tools.style.viewTransitionName = "photo-tools";
  const appbar = matchMedia("(width < 900px)").matches
    ? document.querySelector<HTMLElement>(".mobile-app-bar")
    : null;
  if (appbar) appbar.style.viewTransitionName = "photo-appbar";
  newDocument.documentElement.dataset.photoTransition = opening ? "open" : "close";

  clearNames = () => {
    tile.style.viewTransitionName = photo.style.viewTransitionName = "";
    info.style.viewTransitionName = tools.style.viewTransitionName = "";
    if (appbar) appbar.style.viewTransitionName = "";
  };
  signal.addEventListener("abort", clear, { once: true });
  document.addEventListener(
    "astro:before-swap",
    ({ viewTransition }) => {
      void viewTransition.finished.then(clear, clear);
    },
    { once: true, signal },
  );
  if (closing) {
    document.addEventListener(
      "astro:after-swap",
      () => {
        const card = tile.closest("a")!;
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: "nearest", behavior: "instant" });
      },
      { once: true, signal },
    );
  }
}
