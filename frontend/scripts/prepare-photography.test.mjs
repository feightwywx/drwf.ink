import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

test("prepare photography from oriented JPEGs, reject missing or damaged inputs, clear stale outputs", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "drwf-photos-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const script = fileURLToPath(new URL("./prepare-photography.mjs", import.meta.url));
  const prepare = () => execFileSync(process.execPath, [script, cwd], { cwd, stdio: "pipe" });
  const input = join(cwd, "manifest.json");
  const output = join(cwd, ".generated/photography.json");
  const ids = [randomUUID(), randomUUID()];
  await writeFile(
    input,
    JSON.stringify([
      { id: ids[0], exif: {} },
      { id: ids[1], exif: {}, file_created_at: null },
    ]),
  );
  assert.throws(prepare);
  const image = sharp({ create: { width: 90, height: 60, channels: 3, background: "blue" } });
  await image
    .clone()
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toFile(join(cwd, ids[0] + ".jpg"));
  const second = join(cwd, ids[1] + ".jpg");
  await writeFile(second, "bad jpeg");
  assert.throws(prepare);
  await image.jpeg().toFile(second);
  prepare();
  const photos = JSON.parse(await readFile(output, "utf8"));
  assert.deepEqual(
    photos.map(({ id }) => id),
    ids,
  );
  const { birthtime } = await stat(join(cwd, ids[0] + ".jpg"));
  if (birthtime.getTime() > 0) {
    assert.equal(
      new Date(photos[0].file_created_at).getTime(),
      Math.floor(birthtime.getTime() / 1000) * 1000,
    );
  }
  assert.equal(photos[1].file_created_at, null);
  assert.deepEqual(
    photos.map(({ width, height }) => [width, height]),
    [
      [60, 90],
      [90, 60],
    ],
  );
  for (const photo of photos) {
    for (const bins of Object.values(photo.histogram)) {
      assert.equal(bins.length, 256);
      assert.equal(
        bins.reduce((sum, value) => sum + value),
        5400,
      );
    }
    for (const url of [photo.tile_url, photo.view_url]) {
      const meta = await sharp(await readFile(join(cwd, "public", url))).metadata();
      assert.equal(meta.format, "webp");
      assert.equal(meta.exif, undefined);
      assert.equal(meta.orientation, undefined);
      assert.equal(meta.width, url === photo.tile_url ? 60 : photo.width);
      assert.equal(meta.height, url === photo.tile_url ? 60 : photo.height);
    }
  }
  await writeFile(input, "[]");
  prepare();
  assert.deepEqual(JSON.parse(await readFile(output, "utf8")), []);
  await assert.rejects(readFile(join(cwd, "public", photos[0].view_url)), { code: "ENOENT" });
});
