import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

export async function preparePhotoMotion(event: TransitionBeforePreparationEvent) {
  const { newDocument, from, to, signal } = event;
  const current = document.documentElement.dataset.photography;
  const next = newDocument.documentElement.dataset.photography;
  const opening = current === "wall" && next === "detail";
  if (!opening && !(current === "detail" && next === "wall")) return;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const wall = opening ? document : newDocument;
  const detail = opening ? newDocument : document;
  const path = (opening ? to : from).pathname.replace(/\/$/, "");
  const tile = wall.querySelector<HTMLImageElement>(`photo-wall a[href="${CSS.escape(path)}"] img`);
  const photo = detail.querySelector<HTMLImageElement>("photo-viewer img");
  if (!tile || !photo) return;

  // Decode only the destination image before the browser takes its snapshot.
  const target = opening ? photo : tile;
  const preload = new Image();
  preload.src = target.src;
  await preload.decode().catch(() => {});
  if (signal.aborted) return;

  tile.style.viewTransitionName = photo.style.viewTransitionName = "photo-card";
  const clear = () => {
    tile.style.viewTransitionName = photo.style.viewTransitionName = "";
  };
  signal.addEventListener("abort", clear, { once: true });
  document.addEventListener(
    "astro:before-swap",
    ({ viewTransition }) => {
      void viewTransition.finished.then(clear, clear);
    },
    { once: true, signal },
  );
  if (!opening) {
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
