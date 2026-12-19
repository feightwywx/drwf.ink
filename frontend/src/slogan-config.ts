export interface SloganPart {
  text: string;
  /** Composition shown while this part is typed: kana for ja, pinyin for zh. */
  reading?: string;
}

export interface SloganTiming {
  /** Delay between composition characters. */
  reading: number;
  /** Pause after the full reading before the part commits. */
  settle: number;
  /** Delay after each committed part. */
  commit: number;
}

export interface Slogan {
  id: string;
  weight: number;
  lang: string;
  parts: SloganPart[];
  default?: boolean;
}

/** Delays keyed by the slogan language. Unknown languages fall back to ja. */
export const timingByLang: Record<string, SloganTiming> = {
  ja: { reading: 105, settle: 300, commit: 135 },
  "zh-CN": { reading: 60, settle: 200, commit: 100 },
  en: { reading: 60, settle: 200, commit: 50 },
};

/** Languages whose parts type an IME-style reading before committing; others type the text directly. */
export const compositionLangs = new Set(["ja", "zh-CN", "en"]);

export const sloganPool: Slogan[] = [
  {
    id: "ink",
    weight: 100,
    lang: "ja",
    default: true,
    parts: [
      { text: "絶滅生物", reading: "ぜつめつせいぶつ" },
      { text: "が", reading: "が" },
      { text: "残した", reading: "のこした" },
      { text: "インク", reading: "いんく" },
      { text: "の", reading: "の" },
      { text: "跡", reading: "あと" },
    ],
  },
  {
    id: "thinking",
    weight: 10,
    lang: "zh-CN",
    parts: [
      { text: "你在", reading: "ni'zai" },
      { text: "想什么", reading: "xiang'shen'me" },
      { text: "？" },
    ],
  },
  { id: "67", weight: 100, lang: "other", parts: [{ text: "6767676767676767" }] },
  {
    id: "issac",
    weight: 1,
    lang: "zh-CN",
    parts: [
      { text: "你真的", reading: "ni'zhen'de" },
      { text: "想让我", reading: "xiang'rang'wo" },
      { text: "去死吗", reading: "qu'si'ma" },
      { text: "？" },
    ],
  },
  {
    id: "hachimi",
    weight: 100,
    lang: "zh-CN",
    parts: [
      { text: "哈基米哦", reading: "ha'ji'mi'o" },
      { text: "南北绿豆", reading: "nan'bei'lv'dou" },
    ],
  },
  {
    id: "eva26",
    weight: 100,
    lang: "ja",
    parts: [
      { text: "世界の", reading: "せかいの" },
      { text: "中心で", reading: "ちゅうしんで" },
      { text: "アイ", reading: "あい" },
      { text: "を", reading: "を" },
      { text: "叫んだ", reading: "さけんだ" },
      { text: "けもの", reading: "けもの" },
    ],
  },
  { id: "attention", weight: 100, lang: "en", parts: [{ text: "Attention is all you need." }] },
  { id: "caffeine", weight: 10, lang: "en", parts: [{ text: "Caffeine is all you need." }] },
  { id: "ssri", weight: 1, lang: "en", parts: [{ text: "SSRI is all you need." }] },
  { id: "eva26en", weight: 100, lang: "en", parts: [{ text: "Take care of yourself." }] },
  {
    id: "awmc",
    weight: 100,
    lang: "zh-CN",
    parts: [{ text: "唉舞萌吃", reading: "a'w'm'c" }],
  },
  {
    id: "genshin",
    weight: 100,
    lang: "zh-CN",
    parts: [
      { text: "你说得对", reading: "ni'shuo'de'dui" },
      { text: "，" },
      { text: "但", reading: "dan" },
      { text: "原神", reading: "yuan'shen" },
      { text: "是一款", reading: "shi'yi'kuan" },
    ],
  },
  {
    id: "choice",
    weight: 100,
    lang: "ja",
    parts: [
      { text: "ただ", reading: "ただ" },
      { text: "選択", reading: "せんたく" },
      { text: "が", reading: "が" },
      { text: "あった", reading: "あった" },
    ],
  },
];

export const defaultSlogan = sloganPool.find(({ default: isDefault }) => isDefault)!;
