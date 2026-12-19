import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const input = process.argv[2];
const photos = JSON.parse(await readFile(join(input, "manifest.json"), "utf8"));
if (!Array.isArray(photos)) throw new Error("Expected a photography manifest array");
const output = "public/statics/photography";
const manifest = ".generated/photography.json";
await rm(manifest, { force: true });
await rm(output, { recursive: true, force: true });

async function prepare(id) {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)) throw new Error("Invalid photo ID");
  const source = sharp(join(input, id + ".jpg"), { failOn: "warning" });
  if ((await source.metadata()).format !== "jpeg") throw new Error(`Expected JPEG: ${id}`);
  const {
    data,
    info: { width, height },
  } = await source.autoOrient().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const r = Array(256).fill(0),
    g = Array(256).fill(0),
    b = Array(256).fill(0);
  for (let i = 0; i < data.length; i += 3) {
    r[data[i]]++;
    g[data[i + 1]]++;
    b[data[i + 2]]++;
  }
  const directory = join(output, id);
  await mkdir(directory, { recursive: true });
  const image = sharp(data, { raw: { width, height, channels: 3 } });
  const side = Math.min(800, width, height);
  await image
    .clone()
    .resize(side, side)
    .webp({ quality: 84 })
    .toFile(join(directory, "tile.webp"));
  await image
    .resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90 })
    .toFile(join(directory, "view.webp"));
  const base = "/statics/photography/" + id;
  return {
    width,
    height,
    histogram: { r, g, b },
    tile_url: base + "/tile.webp",
    view_url: base + "/view.webp",
  };
}

for (const photo of photos) Object.assign(photo, await prepare(photo.id));
await mkdir(".generated", { recursive: true });
await writeFile(manifest, JSON.stringify(photos));
