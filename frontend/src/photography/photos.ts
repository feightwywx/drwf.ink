import { existsSync, readFileSync } from "node:fs";
import {
  argbFromRgb,
  hexFromArgb,
  QuantizerCelebi,
  Score,
  themeFromSourceColor,
} from "@material/material-color-utilities";
import sharp from "sharp";

interface Photo {
  id: string;
  taken_at: string | null;
  file_created_at: string | null;
  note: string | null;
  location: string | null;
  exif: {
    camera?: string | null;
    lens?: string | null;
    focal_length_mm?: number | null;
    f_number?: number | null;
    exposure_time?: string | null;
    iso?: number | null;
  };
  width: number;
  height: number;
  tile_url: string;
  view_url: string;
  histogram: Record<"r" | "g" | "b", number[]>;
}

const manifest = ".generated/photography.json";
export const photoDate = (photo: Photo) => photo.taken_at ?? photo.file_created_at ?? "";
export const photos: Photo[] = existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")) : [];
photos.sort((a, b) => photoDate(b).localeCompare(photoDate(a)) || a.id.localeCompare(b.id));

export const title = (index: number) => `摄影作品 · 第 ${index + 1} 张`;
export const href = (index: number) => "/photography/" + photos[(index + photos.length) % photos.length].id;

export async function theme(photo: Photo) {
  const data = await sharp("public" + photo.view_url)
    .resize(96, 96, { fit: "inside" })
    .raw()
    .toBuffer();
  const pixels = [];
  for (let i = 0; i < data.length; i += 3) pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
  const [seed] = Score.score(QuantizerCelebi.quantize(pixels, 128));
  const { dark } = themeFromSourceColor(seed).schemes;
  return {
    "--surface": hexFromArgb(dark.surface),
    "--ink": hexFromArgb(dark.onSurface),
    "--muted": hexFromArgb(dark.onSurfaceVariant),
    "--primary": hexFromArgb(dark.primary),
    "--tonal": hexFromArgb(dark.secondaryContainer),
    "--divider": hexFromArgb(dark.outlineVariant),
  };
}

export function curves(histogram: Photo["histogram"]) {
  const max = Math.max(...histogram.r, ...histogram.g, ...histogram.b);
  return [histogram.r, histogram.g, histogram.b].map(
    (bins) => "M" + bins.map((count, x) => `${x} ${(32 - 31 * (count / max) ** 0.48).toFixed(2)}`).join("L"),
  );
}
