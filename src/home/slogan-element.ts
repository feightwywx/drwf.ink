import { compositionLangs, defaultSlogan, sloganPool, type Slogan } from "../slogan-config";
import { pickSlogan, sloganText, sloganTiming } from "./slogan";

const forcedKey = "drwf.ink/slogan-forced";

interface SloganFrame {
  text: string;
  composing?: string;
  delay: number;
}

function createSloganFrames(slogan: Slogan) {
  const { reading: readingDelay, settle, commit } = sloganTiming(slogan.lang);
  const composing = compositionLangs.has(slogan.lang);
  const frames: SloganFrame[] = [{ text: "", delay: 550 }];
  let text = "";

  for (const part of slogan.parts) {
    if (composing && part.reading) {
      const reading = Array.from(part.reading);
      for (let length = 1; length <= reading.length; length += 1) {
        frames.push({
          text,
          composing: reading.slice(0, length).join(""),
          delay: length === reading.length ? settle : readingDelay,
        });
      }
      text += part.text;
      frames.push({ text, delay: commit });
    } else {
      for (const character of Array.from(part.text)) {
        text += character;
        frames.push({ text, delay: commit });
      }
    }
  }
  frames[frames.length - 1].delay = 5000;

  const characters = Array.from(text);
  for (let length = characters.length - 1; length > 0; length -= 1) {
    frames.push({ text: characters.slice(0, length).join(""), delay: 55 });
  }
  return frames;
}

function forcedSlogan() {
  return sloganPool.find(({ id }) => id === sessionStorage.getItem(forcedKey));
}

function rollSlogan() {
  return forcedSlogan() ?? pickSlogan();
}

let current: HomeSlogan | undefined;

class HomeSlogan extends HTMLElement {
  private readonly reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  private timer?: number;
  private slogan = defaultSlogan;

  connectedCallback() {
    current = this;
    this.reducedMotion.addEventListener("change", this.play);
    this.show(forcedSlogan() ?? defaultSlogan);
  }

  disconnectedCallback() {
    if (current === this) current = undefined;
    this.reducedMotion.removeEventListener("change", this.play);
    window.clearTimeout(this.timer);
  }

  show(slogan: Slogan) {
    this.slogan = slogan;
    this.lang = slogan.lang;
    this.querySelector(".slogan-text")!.textContent = sloganText(slogan);
    this.play();
  }

  private play = () => {
    window.clearTimeout(this.timer);
    this.toggleAttribute("data-typing", !this.reducedMotion.matches);
    if (this.reducedMotion.matches) return;

    const frames = createSloganFrames(this.slogan);
    const committed = this.querySelector(".slogan-committed")!;
    const composition = this.querySelector(".slogan-composing")!;
    let index = 0;

    const step = () => {
      const { text, composing, delay } = frames[index];
      committed.textContent = text;
      composition.textContent = composing ?? "";
      index += 1;
      if (index === frames.length) {
        this.timer = window.setTimeout(() => this.show(rollSlogan()), delay);
        return;
      }
      this.timer = window.setTimeout(step, delay);
    };

    step();
  };
}

customElements.define("home-slogan", HomeSlogan);

function forceSlogan(id: string) {
  const slogan = sloganPool.find((entry) => entry.id === id);
  if (!slogan) {
    throw new Error(`Unknown slogan "${id}". Available: ${sloganPool.map(({ id }) => id).join(", ")}`);
  }
  sessionStorage.setItem(forcedKey, id);
  current?.show(slogan);
}

function releaseSlogan() {
  sessionStorage.removeItem(forcedKey);
  current?.show(rollSlogan());
}

function resetSlogan() {
  sessionStorage.removeItem(forcedKey);
  current?.show(defaultSlogan);
}

const sloganDebug = {
  list: () => sloganPool.map(({ id, weight, default: isDefault }) => ({ id, weight, default: Boolean(isDefault) })),
  force: forceSlogan,
  release: releaseSlogan,
  reset: resetSlogan,
};

declare global {
  interface Window {
    sloganDebug: typeof sloganDebug;
  }
}

// Console helpers: sloganDebug.list(), sloganDebug.force(id), sloganDebug.release(), sloganDebug.reset().
window.sloganDebug = sloganDebug;
