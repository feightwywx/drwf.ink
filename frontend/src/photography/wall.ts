import { navigate } from "astro:transitions/client";
const quiet = matchMedia("(prefers-reduced-motion:reduce)");

function showPreview(card: HTMLElement, signal: AbortSignal) {
  const image = card.querySelector("img")!;
  if (image.complete) return;

  card.classList.add("pending");
  const reveal = () => card.classList.remove("pending");
  // Waiting for load before decode keeps offscreen images lazy.
  image.addEventListener("load", () => image.decode().then(reveal, reveal), { once: true, signal });
  image.addEventListener("error", reveal, { once: true, signal });
}

// Critical damping keeps velocity continuous when the pointer reverses.
function dampedAxis() {
  let value = 0,
    velocity = 0;
  return (goal: number, dt: number, tau: number) => {
    if (quiet.matches) {
      value = velocity = 0;
      return 0;
    }
    const gap = value - goal,
      rate = velocity + gap / tau,
      decay = Math.exp(-dt / tau);
    value = goal + (gap + rate * dt) * decay;
    velocity = (velocity - (rate * dt) / tau) * decay;
    if (Math.abs(value - goal) + Math.abs(velocity) * tau < 0.00035) {
      value = goal;
      velocity = 0;
    }
    return value;
  };
}
function attachTilt(tile: HTMLElement, main: HTMLElement, signal: AbortSignal) {
  const tiltX = dampedAxis(),
    tiltY = dampedAxis(),
    zoom = dampedAxis();
  const face = tile.querySelector<HTMLElement>(".card")!,
    light = tile.querySelector<HTMLElement>(".light")!;
  let size: number, outer: { left: boolean; right: boolean; top: boolean; bottom: boolean };
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    lift = 0,
    inside = false,
    last = 0,
    frame = 0;
  function schedule() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(time: number) {
    frame = 0;
    const dt = Math.max(1, Math.min(64, time - last));
    last = time;
    const follow = quiet.matches ? 1 : 1 - Math.exp(-dt / 100);
    const rise = quiet.matches ? 1 : 1 - Math.exp(-dt / (inside ? 75 : 85));
    x += (tx - x) * follow;
    y += (ty - y) * follow;
    lift += (Number(inside) - lift) * rise;
    const moving = inside && !quiet.matches;
    const goalX = moving ? tx : 0,
      goalY = moving ? ty : 0;
    const angleX = tiltX(goalX, dt, 83),
      angleY = tiltY(goalY, dt, 83);
    const amount = zoom(Number(moving), dt, inside ? 128 : 108);
    const settling = angleX !== goalX || angleY !== goalY || amount !== Number(moving);
    if (!inside && lift < 0.002 && !settling) {
      lift = 0;
      face.style.transform = "";
      light.style.opacity = "0";
      tile.classList.remove("lifting");
      return;
    }
    const matrix = new DOMMatrix().rotate(-angleY * 27, angleX * 31, -angleX * 5).scale(1 + 0.115 * amount);
    let sx = 0,
      sy = 0;
    // Project the corners first. Keep boundary tiles within the original grid margins.
    for (const u of [-0.5, 0.5])
      for (const v of [-0.5, 0.5]) {
        const w = 1 - (matrix.m13 * u + matrix.m23 * v) / 2.65;
        const px = (matrix.m11 * u + matrix.m21 * v) / w,
          py = (matrix.m12 * u + matrix.m22 * v) / w;
        if (outer.left) sx = Math.max(sx, -0.5 - px);
        if (outer.right) sx = Math.min(sx, 0.5 - px);
        if (outer.top) sy = Math.max(sy, -0.5 - py);
        if (outer.bottom) sy = Math.min(sy, 0.5 - py);
      }
    face.style.transform = `translate(${100 * sx}%, ${100 * sy}%) perspective(${size * 2.65}px) ${matrix}`;
    // Convert the trailing pointer from screen space to the tilted photo plane.
    const dx = x - sx,
      dy = y - sy;
    const a = matrix.m11 + (dx * matrix.m13) / 2.65,
      b = matrix.m21 + (dx * matrix.m23) / 2.65;
    const c = matrix.m12 + (dy * matrix.m13) / 2.65,
      d = matrix.m22 + (dy * matrix.m23) / 2.65;
    const det = a * d - b * c;
    light.style.setProperty(
      "--spot",
      50 + (100 * (dx * d - dy * b)) / det + "% " + (50 + (100 * (a * dy - c * dx)) / det) + "%",
    );
    light.style.opacity = String(lift);
    if (settling || !inside || Math.abs(tx - x) + Math.abs(ty - y) + 1 - lift > 0.0003)
      frame = requestAnimationFrame(tick);
  }

  function track(e: PointerEvent) {
    if (e.pointerType === "touch" || !matchMedia("(any-hover:hover)").matches) return;
    const rect = tile.getBoundingClientRect();
    tx = (e.clientX - rect.left) / rect.width - 0.5;
    ty = (e.clientY - rect.top) / rect.height - 0.5;
    if (!inside) {
      if (lift < 0.01) {
        x = tx;
        y = ty;
      }
      inside = true;
      tile.classList.add("lifting", "tracking");
    }
    const grid = main.getBoundingClientRect();
    size = rect.width;
    outer = {
      left: rect.left - grid.left < 10,
      right: grid.right - rect.right < 10,
      top: rect.top - grid.top < 10,
      bottom: grid.bottom - rect.bottom < 10,
    };
    schedule();
  }
  function release() {
    if (!inside) return;
    inside = false;
    tile.classList.remove("tracking");
    schedule();
  }
  for (const name of ["pointerenter", "pointermove"] as const) tile.addEventListener(name, track, { signal });
  for (const name of ["pointerleave", "pointercancel"] as const)
    tile.addEventListener(name, release, { signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
}

customElements.define(
  "photo-wall",
  class extends HTMLElement {
    private listeners = new AbortController();

    connectedCallback() {
      const { signal } = this.listeners;
      for (const tile of this.querySelectorAll<HTMLAnchorElement>(".tile")) {
        showPreview(tile.querySelector<HTMLElement>(".card")!, signal);
        attachTilt(tile, this, signal);
        if (history.state?.photo === tile.pathname) {
          tile.focus({ preventScroll: true });
        }
        tile.addEventListener(
          "click",
          (event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            history.replaceState({ ...history.state, photo: tile.pathname }, "");
            void navigate(tile.href, { state: { fromWall: true } });
          },
          { signal },
        );
      }
    }

    disconnectedCallback() {
      this.listeners.abort();
    }
  },
);
