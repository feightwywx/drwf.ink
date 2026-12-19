import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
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
  const side = Math.min(1024, width, height);
  await image
    .clone()
    .resize(side, side)
    .webp({ quality: 90, smartSubsample: true })
    .toFile(join(directory, "tile.webp"));
  await image
    .resize(3840, 3840, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 93, smartSubsample: true })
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

for (const photo of photos) {
  Object.assign(photo, await prepare(photo.id));
  // Local manifests may omit this field. Crocuta always supplies it, even when null.
  if (!photo.taken_at && !("file_created_at" in photo)) {
    const { birthtime } = await stat(join(input, photo.id + ".jpg"));
    if (birthtime.getTime() > 0) {
      const local = new Date(birthtime.getTime() - birthtime.getTimezoneOffset() * 60000);
      photo.file_created_at = local.toISOString().slice(0, 19);
    }
  }
}
await mkdir(".generated", { recursive: true });
await writeFile(manifest, JSON.stringify(photos));
