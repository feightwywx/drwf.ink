import { defaultSlogan, sloganPool, timingByLang, type Slogan } from "../slogan-config";

export function sloganTiming(lang: string) {
  return timingByLang[lang] ?? timingByLang.ja;
}

export function sloganText(slogan: Slogan) {
  return slogan.parts.map(({ text }) => text).join("");
}

export function sloganReserve(slogan: Slogan) {
  let text = "";
  let reserve = "";
  for (const { text: part, reading } of slogan.parts) {
    const composition = text + (reading ?? part);
    if (composition.length > reserve.length) reserve = composition;
    text += part;
  }
  return reserve;
}

// Weights are relative to each other, so they do not have to sum to 1.
export function pickSlogan() {
  const total = sloganPool.reduce((sum, { weight }) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const slogan of sloganPool) {
    roll -= slogan.weight;
    if (roll < 0) return slogan;
  }
  return defaultSlogan;
}
