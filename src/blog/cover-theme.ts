import {
  argbFromRgb,
  hexFromArgb,
  QuantizerMap,
  Score,
  themeFromSourceColor,
} from "@material/material-color-utilities";
import sharp from "sharp";

export type CoverTheme = Record<`--${string}`, string>;

export async function getCoverTheme(cover: string): Promise<CoverTheme> {
  const source = decodeURIComponent(cover);
  if (!source.startsWith("/") || source.slice(1).split("/").some((part) => !part || /^\.{1,2}$|[\\:\u0000]/.test(part))) {
    throw new Error(`Article cover must refer to an image under public/: ${cover}`);
  }

  const { data } = await sharp(`public${source}`)
    .autoOrient()
    .resize(96, 96, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels: number[] = [];
  for (let index = 0; index < data.length; index += 3) {
    pixels.push(argbFromRgb(data[index], data[index + 1], data[index + 2]));
  }

  // Score the sampled color counts directly to keep the palette stable across builds.
  const [seed] = Score.score(QuantizerMap.quantize(pixels));
  const { schemes: { light, dark }, palettes: { neutral } } = themeFromSourceColor(seed);
  const color = (lightColor: number, darkColor: number) => (
    `light-dark(${hexFromArgb(lightColor)}, ${hexFromArgb(darkColor)})`
  );

  return {
    "--surface": color(neutral.tone(98), neutral.tone(6)),
    "--surface-container-low": color(neutral.tone(96), neutral.tone(10)),
    "--surface-container": color(neutral.tone(94), neutral.tone(12)),
    "--surface-container-high": color(neutral.tone(92), neutral.tone(17)),
    "--surface-container-highest": color(neutral.tone(90), neutral.tone(22)),
    "--ink": color(light.onSurface, dark.onSurface),
    "--muted": color(light.onSurfaceVariant, dark.onSurfaceVariant),
    "--outline": color(light.outline, dark.outline),
    "--outline-variant": color(light.outlineVariant, dark.outlineVariant),
    "--divider": color(light.outlineVariant, dark.outlineVariant),
    "--primary": color(light.primary, dark.primary),
    "--primary-container": color(light.primaryContainer, dark.primaryContainer),
    "--on-primary-container": color(light.onPrimaryContainer, dark.onPrimaryContainer),
    "--secondary": color(light.secondary, dark.secondary),
    "--tonal": color(light.secondaryContainer, dark.secondaryContainer),
    "--on-tonal": color(light.onSecondaryContainer, dark.onSecondaryContainer),
    "--cover-scrim": hexFromArgb(dark.surface),
    "--cover-text": hexFromArgb(dark.onSurface),
    "--code-panel": color(neutral.tone(96), neutral.tone(12)),
  };
}
