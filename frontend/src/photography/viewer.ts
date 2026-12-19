import { navigate } from "astro:transitions/client";

customElements.define(
  "photo-viewer",
  class extends HTMLElement {
    private listeners = new AbortController();

    connectedCallback() {
      const { signal } = this.listeners;
      const back = this.querySelector<HTMLAnchorElement>("[data-back]")!;
      const full = this.querySelector<HTMLButtonElement>("[data-full]")!;
      const toggle = this.querySelector<HTMLButtonElement>("[aria-expanded]")!;
      const stage = this.querySelector<HTMLElement>(".photo-stage")!;
      const image = stage.querySelector("img")!;
      const panel = this.querySelector("aside")!;
      const expand = (open: boolean) => {
        toggle.setAttribute("aria-expanded", String(open));
        this.classList.toggle("expanded", open);
        panel.scrollTop = 0;
      };

      back.onclick = (event) => {
        if (!history.state?.fromWall || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        history.back();
      };
      toggle.onclick = () => expand(!this.classList.contains("expanded"));

      // The root survives Astro swaps, keeping native fullscreen across photos.
      const immersive = () => {
        this.classList.add("immersive");
        image.tabIndex = 0;
        image.focus();
      };
      const restore = () => {
        this.classList.remove("immersive");
        history.replaceState({ ...history.state, immersive: false }, "");
        image.removeAttribute("tabindex");
        full.focus({ preventScroll: true });
      };
      const sync = () => {
        expand(!!history.state?.expanded);
        if (document.fullscreenElement || history.state?.immersive) immersive();
      };
      sync();
      document.addEventListener("astro:after-swap", sync, { signal });
      full.onclick = () => {
        immersive();
        if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {});
      };
      const leave = () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else restore();
      };
      document.addEventListener(
        "fullscreenchange",
        () => {
          if (!document.fullscreenElement) restore();
        },
        { signal },
      );
      stage.onclick = () => {
        if (this.classList.contains("immersive")) leave();
      };

      const step = (forward: boolean) =>
        this.querySelector<HTMLAnchorElement>(forward ? "[rel=next]" : "[rel=prev]")?.click();
      for (const link of this.querySelectorAll<HTMLAnchorElement>("a[rel]")) {
        link.onclick = (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void navigate(link.href, {
            history: "replace",
            state: {
              fromWall: history.state?.fromWall,
              expanded: this.classList.contains("expanded"),
              immersive: this.classList.contains("immersive"),
            },
          });
        };
      }
      document.addEventListener(
        "keydown",
        (event) => {
          if (event.altKey || event.metaKey || event.ctrlKey) return;
          if (event.key === "Escape") {
            if (this.classList.contains("immersive")) leave();
            else back.click();
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") step(event.key === "ArrowRight");
        },
        { signal },
      );

      let start: Touch | undefined;
      stage.ontouchstart = (event) => {
        start = event.touches.length === 1 ? event.touches[0] : undefined;
      };
      stage.ontouchend = (event) => {
        if (!start) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        if (Math.abs(dx) > Math.max(48, Math.abs(end.clientY - start.clientY))) step(dx < 0);
      };
    }

    disconnectedCallback() {
      this.listeners.abort();
    }
  },
);
