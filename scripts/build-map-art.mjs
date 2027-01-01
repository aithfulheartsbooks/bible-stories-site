#!/usr/bin/env node
/**
 * Crop pin faces and scene images from existing book illustrations.
 * Does not generate new characters.
 *
 * Pins: 64 / 128 / 192 / 256 (1x–4x for a 64px face)
 * Scenes: 480 / 960 / 1440, never enlarged past the source crop
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const pins = [
  {
    slug: "noah-and-gods-big-promise",
    source: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg",
    box: { left: 310, top: 490, width: 320, height: 320 },
  },
  {
    slug: "moses-and-the-red-sea",
    source: "public/covers/moses.png",
    box: { left: 1090, top: 985, width: 320, height: 360 },
  },
  {
    slug: "daniel-and-the-lions",
    source: "public/play/puzzles/drive/daniel-and-the-lions.jpg",
    box: { left: 610, top: 250, width: 400, height: 400 },
  },
];

const scenes = [
  {
    slug: "noah-and-gods-big-promise",
    source: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg",
    box: { left: 40, top: 60, width: 1520, height: 1480 },
  },
  {
    slug: "moses-and-the-red-sea",
    source: "public/play/puzzles/drive/moses-and-the-red-sea.jpg",
    box: { left: 0, top: 0, width: 1600, height: 1260 },
  },
  {
    slug: "daniel-and-the-lions",
    source: "public/play/puzzles/drive/daniel-and-the-lions.jpg",
    box: { left: 0, top: 0, width: 1600, height: 1600 },
  },
];

async function writeResponsive(pipeline, destBase, widths, { webpQuality, avifQuality }) {
  for (const width of widths) {
    const resized = pipeline.clone().resize({ width, withoutEnlargement: true, kernel: "lanczos3" });
    await resized.clone().webp({ quality: webpQuality, effort: 5 }).toFile(`${destBase}-${width}.webp`);
    await resized.clone().avif({ quality: avifQuality, effort: 4 }).toFile(`${destBase}-${width}.avif`);
  }
}

async function main() {
  const pinDir = path.join(ROOT, "public/map/pins");
  const sceneDir = path.join(ROOT, "public/map/scenes");
  fs.mkdirSync(pinDir, { recursive: true });
  fs.mkdirSync(sceneDir, { recursive: true });

  for (const pin of pins) {
    const extracted = sharp(path.join(ROOT, pin.source)).extract(pin.box);
    const square = await extracted
      .resize(512, 512, { fit: "cover", position: "centre", kernel: "lanczos3" })
      .toBuffer();
    await writeResponsive(sharp(square), path.join(pinDir, pin.slug), [64, 128, 192, 256], {
      webpQuality: 86,
      avifQuality: 58,
    });
    console.log("pin", pin.slug);
  }

  for (const scene of scenes) {
    const extracted = sharp(path.join(ROOT, scene.source)).extract(scene.box);
    await writeResponsive(extracted, path.join(sceneDir, scene.slug), [480, 960, 1440], {
      webpQuality: 84,
      avifQuality: 56,
    });
    const meta = await sharp(path.join(ROOT, scene.source)).extract(scene.box).metadata();
    console.log("scene", scene.slug, `${meta.width}x${meta.height}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
