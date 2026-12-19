import { navigate } from "astro:transitions/client";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

customElements.define(
  "photo-viewer",
  class extends HTMLElement {
    private listeners = new AbortController();
    private leaveTimer?: number;

    connectedCallback() {
      this.listeners = new AbortController();
      const { signal } = this.listeners;
      const stage = this.querySelector<HTMLElement>(".photo-stage")!;
      const image = stage.querySelector<HTMLImageElement>("img")!;
      const tools = this.querySelector<HTMLElement>(".photo-tools")!;
      const intro = this.querySelector<HTMLElement>(".intro")!;
      const toggle = this.querySelector<HTMLButtonElement>(".toggle")!;
      const details = this.querySelector<HTMLElement>(".technical")!;
      const device = this.querySelector<HTMLElement>(".device")!;
      const values = this.querySelector<HTMLElement>(".values")!;
      const back = this.querySelector<HTMLAnchorElement>("[data-back]")!;
      const rules = device.querySelectorAll(".rule");
      const ratio = Number(image.getAttribute("width")) / Number(image.getAttribute("height"));
      const mobile = matchMedia("(width < 900px), (pointer: coarse) and (max-height: 500px)");
      const quiet = matchMedia("(prefers-reduced-motion: reduce)");
      const FILL_ZOOM = 2;
      let zoom = 1,
        x = 0,
        y = 0,
        expanded = false,
        leaving = false;

      const fit = () => {
        const w = stage.clientWidth,
          h = stage.clientHeight;
        return [Math.min(w, h * ratio), Math.min(h, w / ratio)];
      };
      const cover = () => {
        const [w, h] = fit();
        return Math.max((this.clientWidth + 1) / w, (this.clientHeight + 1) / h);
      };
      const scaleAt = (value: number) => {
        if (value <= 1) return 1;
        const c = cover();
        return value >= FILL_ZOOM ? c + value - FILL_ZOOM : 1 + (c - 1) * (value - 1);
      };
      const progressAt = (value: number) => clamp(value - 1, 0, 1);
      const baseCenter = () => [stage.offsetLeft + stage.clientWidth / 2, stage.offsetTop + stage.clientHeight / 2] as const;

      const paint = (direct = false) => {
        const [w, h] = fit(),
          s = scaleAt(zoom),
          on = zoom > 1;
        const dx = Math.max(0, (w * s - this.clientWidth) / 2),
          dy = Math.max(0, (h * s - this.clientHeight) / 2);
        x = on ? clamp(x, -dx, dx) : 0;
        y = on ? clamp(y, -dy, dy) : 0;
        const [baseX, baseY] = baseCenter(),
          progress = progressAt(zoom);
        const tx = x + (this.clientWidth / 2 - baseX) * progress,
          ty = y + (this.clientHeight / 2 - baseY) * progress;
        stage.classList.toggle("direct", direct);
        stage.classList.toggle("zoomed", on);
        image.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
      };
      const reset = () => {
        zoom = 1;
        x = y = 0;
        paint();
      };
      const magnify = (amount: number, cx: number, cy: number, direct = false, moveX = 0, moveY = 0) => {
        const z = clamp(amount, 1, 8),
          factor = scaleAt(z) / scaleAt(zoom),
          [baseX, baseY] = baseCenter(),
          oldProgress = progressAt(zoom);
        const oldCenterX = baseX + (this.clientWidth / 2 - baseX) * oldProgress + x,
          oldCenterY = baseY + (this.clientHeight / 2 - baseY) * oldProgress + y;
        const newCenterX = cx - (cx - moveX - oldCenterX) * factor,
          newCenterY = cy - (cy - moveY - oldCenterY) * factor,
          progress = progressAt(z);
        x = newCenterX - (baseX + (this.clientWidth / 2 - baseX) * progress);
        y = newCenterY - (baseY + (this.clientHeight / 2 - baseY) * progress);
        zoom = z;
        paint(direct);
      };
      const layout = (retain = false) => {
        const isMobile = mobile.matches;
        this.classList.toggle("expanded", expanded);
        toggle.setAttribute("aria-expanded", String(expanded));
        details.setAttribute("aria-hidden", String(isMobile && !expanded));
        if (isMobile) details.append(values);
        else device.insertBefore(values, rules[2]);
        if (retain) paint();
        else reset();
      };
      const reveal = () => {
        if (!signal.aborted) this.classList.remove("preenter");
      };
      const sync = () => {
        expanded = !!history.state?.expanded;
        layout(true);
      };
      sync();
      document.addEventListener(
        "astro:after-swap",
        () => {
          sync();
          if (history.state?.entered) reveal();
        },
        { signal },
      );
      if (quiet.matches || history.state?.entered) reveal();
      else {
        const show = () => requestAnimationFrame(() => requestAnimationFrame(reveal));
        image.decode().then(show, show);
      }

      const observer = new ResizeObserver(() => {
        if (zoom > 1) paint(true);
      });
      observer.observe(stage);
      signal.addEventListener("abort", () => observer.disconnect(), { once: true });
      mobile.addEventListener("change", () => layout(), { signal });

      const setExpanded = (open: boolean) => {
        expanded = open;
        layout(true);
      };
      toggle.addEventListener("click", () => setExpanded(!expanded), { signal });
      intro.addEventListener(
        "click",
        () => {
          if (mobile.matches) setExpanded(!expanded);
        },
        { signal },
      );

      const leave = (then: () => void) => {
        if (leaving) return;
        leaving = true;
        reset();
        tools.inert = true;
        if (quiet.matches) {
          then();
          return;
        }
        this.classList.add("leaving");
        this.leaveTimer = window.setTimeout(() => {
          this.leaveTimer = undefined;
          if (!signal.aborted) then();
        }, 320);
      };

      back.addEventListener(
        "click",
        (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          leave(() => {
            if (history.state?.fromWall) history.back();
            else void navigate("/photography", { history: "replace" });
          });
        },
        { signal },
      );

      const step = (forward: boolean) => {
        if (leaving) return;
        this.querySelector<HTMLAnchorElement>(forward ? "[rel=next]" : "[rel=prev]")?.click();
      };
      for (const link of this.querySelectorAll<HTMLAnchorElement>("a[rel]")) {
        link.addEventListener(
          "click",
          (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (leaving) return;
            void navigate(link.href, {
              history: "replace",
              state: {
                fromWall: history.state?.fromWall,
                expanded,
                entered: true,
              },
            });
          },
          { signal },
        );
      }

      document.addEventListener(
        "keydown",
        (event) => {
          if (event.altKey || event.metaKey || event.ctrlKey) return;
          if (event.key === "Escape") {
            if (leaving) return;
            if (zoom > 1) reset();
            else back.click();
            return;
          }
          if (leaving) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            step(event.key === "ArrowRight");
            return;
          }
          if (event.key === "0") reset();
          else if (["+", "=", "-"].includes(event.key))
            magnify(zoom * (event.key === "-" ? 0.75 : 1.3333), stage.clientWidth / 2, stage.clientHeight / 2);
        },
        { signal },
      );

      stage.addEventListener(
        "wheel",
        (event) => {
          event.preventDefault();
          if (leaving) return;
          magnify(
            zoom * Math.exp(-event.deltaY * (event.deltaMode ? 0.04 : 0.002)),
            event.clientX,
            event.clientY,
          );
        },
        { signal, passive: false },
      );

      const points = new Map<number, { x: number; y: number }>();
      let start: { x: number; y: number; t: number; z: number } | undefined;
      let lastTap: { x: number; y: number; t: number } | undefined;
      const pair = () => {
        const [a, b] = [...points.values()];
        return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y)] as const;
      };

      stage.addEventListener(
        "pointerdown",
        (event) => {
          if (leaving || event.button !== 0) return;
          stage.setPointerCapture(event.pointerId);
          points.set(event.pointerId, { x: event.clientX, y: event.clientY });
          start = points.size === 1 ? { x: event.clientX, y: event.clientY, t: performance.now(), z: zoom } : undefined;
          if (!start) lastTap = undefined;
        },
        { signal },
      );
      stage.addEventListener(
        "pointermove",
        (event) => {
          const prev = points.get(event.pointerId);
          if (!prev) return;
          const before = points.size === 2 ? pair() : undefined;
          points.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (before) {
            const [cx, cy, d] = pair();
            if (before[2] > 0)
              magnify(zoom * (d / before[2]), cx, cy, true, cx - before[0], cy - before[1]);
          } else if (points.size === 1 && zoom > 1) {
            x += event.clientX - prev.x;
            y += event.clientY - prev.y;
            paint(true);
          }
        },
        { signal },
      );
      const finish = (event: PointerEvent) => {
        if (!points.delete(event.pointerId) || !start || points.size) return;
        const dx = event.clientX - start.x,
          dy = event.clientY - start.y,
          now = performance.now();
        if (start.z === 1 && Math.abs(dx) > Math.max(52, 1.4 * Math.abs(dy))) step(dx < 0);
        if (Math.hypot(dx, dy) < 9 && now - start.t < 300) {
          if (lastTap && now - lastTap.t < 340 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) {
            if (zoom > 1) reset();
            else magnify(Math.max(1.01, 4 - cover()), event.clientX, event.clientY);
            lastTap = undefined;
          } else lastTap = { x: event.clientX, y: event.clientY, t: now };
        }
        start = undefined;
      };
      stage.addEventListener("pointerup", finish, { signal });
      stage.addEventListener(
        "pointercancel",
        (event) => {
          points.delete(event.pointerId);
          start = undefined;
        },
        { signal },
      );

      let press: { x: number; y: number; t: number; moved: boolean } | undefined;
      const outsideImage = (clientX: number, clientY: number) => {
        const rect = image.getBoundingClientRect();
        return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
      };
      this.addEventListener(
        "pointerdown",
        (event) => {
          if (event.button !== 0) return;
          press = { x: event.clientX, y: event.clientY, t: performance.now(), moved: false };
        },
        { signal },
      );
      this.addEventListener(
        "pointermove",
        (event) => {
          if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) press.moved = true;
        },
        { signal },
      );
      this.addEventListener("pointercancel", () => (press = undefined), { signal });
      this.addEventListener(
        "click",
        (event) => {
          if (
            event.defaultPrevented ||
            leaving ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !press ||
            press.moved ||
            Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9 ||
            performance.now() - press.t > 700 ||
            (event.target !== this && event.target !== stage) ||
            !outsideImage(event.clientX, event.clientY)
          )
            return;
          event.preventDefault();
          press = undefined;
          back.click();
        },
        { signal },
      );
    }

    disconnectedCallback() {
      this.listeners.abort();
      if (this.leaveTimer !== undefined) clearTimeout(this.leaveTimer);
    }
  },
);
