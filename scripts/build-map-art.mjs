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
  { slug: "the-creation-story", source: "public/play/puzzles/drive/the-creation-story.jpg", box: { left: 700, top: 980, width: 220, height: 220 } },
  { slug: "adam-and-eve-in-the-garden", source: "public/play/puzzles/drive/adam-and-eve-in-the-garden.jpg", box: { left: 480, top: 320, width: 320, height: 340 } },
  { slug: "noah-and-gods-big-promise", source: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg", box: { left: 310, top: 490, width: 320, height: 320 } },
  { slug: "tower-of-babel", source: "public/play/puzzles/drive/tower-of-babel.jpg", box: { left: 1045, top: 468, width: 155, height: 175 } },
  { slug: "josephs-colorful-coat", source: "public/play/puzzles/drive/josephs-colorful-coat.jpg", box: { left: 430, top: 540, width: 280, height: 300 } },
  { slug: "the-birth-of-moses", source: "public/covers/birth-of-moses.jpg", box: { left: 760, top: 180, width: 480, height: 500 } },
  { slug: "moses-and-the-red-sea", source: "public/covers/moses.png", box: { left: 1090, top: 985, width: 320, height: 360 } },
  { slug: "joshua-and-jericho", source: "public/play/puzzles/drive/joshua-and-jericho.jpg", box: { left: 980, top: 740, width: 280, height: 300 } },
  { slug: "gideons-tiny-army", source: "public/play/puzzles/drive/gideons-tiny-army.jpg", box: { left: 1020, top: 620, width: 140, height: 150 } },
  { slug: "ruth-and-naomi", source: "public/play/puzzles/drive/ruth-and-naomi.jpg", box: { left: 900, top: 340, width: 320, height: 340 } },
  { slug: "hannahs-prayer-and-young-samuel", source: "public/play/puzzles/drive/hannahs-prayer-and-young-samuel.jpg", box: { left: 360, top: 540, width: 280, height: 300 } },
  { slug: "david-and-the-giant", source: "public/play/puzzles/drive/david-and-the-giant.jpg", box: { left: 620, top: 60, width: 360, height: 380 } },
  { slug: "solomon-and-wisdom", source: "public/covers/solomon-and-wisdom.jpg", box: { left: 1080, top: 680, width: 180, height: 180 } },
  { slug: "elijah-and-the-still-small-voice", source: "public/play/puzzles/drive/elijah-and-the-still-small-voice.jpg", box: { left: 860, top: 340, width: 240, height: 260 } },
  { slug: "elisha-and-the-widows-oil", source: "public/play/puzzles/drive/elisha-and-the-widows-oil.jpg", box: { left: 500, top: 480, width: 280, height: 300 } },
  { slug: "nehemiah-builds-the-wall", source: "public/play/puzzles/drive/nehemiah-builds-the-wall.jpg", box: { left: 840, top: 270, width: 240, height: 260 } },
  { slug: "esther-the-brave-queen", source: "public/play/puzzles/drive/esther-the-brave-queen.jpg", box: { left: 280, top: 340, width: 280, height: 300 } },
  { slug: "the-fiery-furnace", source: "public/play/puzzles/drive/the-fiery-furnace.jpg", box: { left: 640, top: 460, width: 240, height: 260 } },
  { slug: "daniel-and-the-lions", source: "public/play/puzzles/drive/daniel-and-the-lions.jpg", box: { left: 610, top: 250, width: 400, height: 400 } },
  { slug: "jonah-and-the-big-fish", source: "public/play/puzzles/drive/jonah-and-the-big-fish.jpg", box: { left: 820, top: 300, width: 200, height: 220 } },
  { slug: "the-christmas-story", source: "public/covers/christmas.png", box: { left: 480, top: 500, width: 320, height: 340 } },
  { slug: "the-wedding-at-cana", source: "public/play/puzzles/drive/the-wedding-at-cana.jpg", box: { left: 320, top: 140, width: 420, height: 440 } },
  { slug: "jesus-calms-the-storm", source: "public/play/puzzles/drive/jesus-calms-the-storm.jpg", box: { left: 700, top: 400, width: 220, height: 240 } },
  { slug: "the-feeding-of-the-5000", source: "public/play/puzzles/drive/the-feeding-of-the-5000.jpg", box: { left: 540, top: 360, width: 240, height: 260 } },
  { slug: "jesus-walks-on-water", source: "public/play/puzzles/drive/jesus-walks-on-water.jpg", box: { left: 520, top: 80, width: 320, height: 340 } },
  { slug: "the-lost-sheep", source: "public/play/puzzles/drive/the-lost-sheep.jpg", box: { left: 580, top: 460, width: 260, height: 280 } },
  { slug: "the-good-samaritan", source: "public/play/puzzles/drive/the-good-samaritan.jpg", box: { left: 540, top: 390, width: 220, height: 240 } },
  { slug: "the-prodigal-son", source: "public/play/puzzles/drive/the-prodigal-son.jpg", box: { left: 680, top: 380, width: 240, height: 260 } },
  { slug: "jesus-welcomes-children", source: "public/play/puzzles/drive/jesus-welcomes-children.jpg", box: { left: 640, top: 240, width: 320, height: 340 } },
  { slug: "zacchaeus", source: "public/play/puzzles/drive/zacchaeus.jpg", box: { left: 340, top: 280, width: 280, height: 300 } },
  { slug: "lazarus-comes-out", source: "public/play/puzzles/drive/lazarus-comes-out.jpg", box: { left: 560, top: 500, width: 240, height: 260 } },
  { slug: "the-easter-story", source: "public/play/puzzles/drive/the-easter-story.jpg", box: { left: 740, top: 520, width: 240, height: 260 } },
  { slug: "pentecost-the-holy-spirit-comes", source: "public/play/puzzles/drive/pentecost-the-holy-spirit-comes.jpg", box: { left: 560, top: 400, width: 360, height: 400 } },
  { slug: "saul-becomes-paul", source: "public/play/puzzles/drive/saul-becomes-paul.jpg", box: { left: 680, top: 180, width: 280, height: 300 } },
  { slug: "paul-and-silas-in-prison", source: "public/play/puzzles/drive/paul-and-silas-in-prison.jpg", box: { left: 840, top: 330, width: 220, height: 240 } },
  { slug: "the-armor-of-god", source: "public/play/puzzles/drive/the-armor-of-god.jpg", box: { left: 680, top: 160, width: 320, height: 340 } },
];

const scenes = [
  { slug: "the-creation-story", source: "public/play/puzzles/drive/the-creation-story.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "adam-and-eve-in-the-garden", source: "public/play/puzzles/drive/adam-and-eve-in-the-garden.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "noah-and-gods-big-promise", source: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg", box: { left: 40, top: 60, width: 1520, height: 1480 } },
  { slug: "tower-of-babel", source: "public/play/puzzles/drive/tower-of-babel.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "josephs-colorful-coat", source: "public/play/puzzles/drive/josephs-colorful-coat.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-birth-of-moses", source: "public/covers/birth-of-moses.jpg", box: { left: 80, top: 520, width: 1640, height: 1100 } },
  { slug: "moses-and-the-red-sea", source: "public/play/puzzles/drive/moses-and-the-red-sea.jpg", box: { left: 0, top: 0, width: 1600, height: 1260 } },
  { slug: "joshua-and-jericho", source: "public/play/puzzles/drive/joshua-and-jericho.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "gideons-tiny-army", source: "public/play/puzzles/drive/gideons-tiny-army.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "ruth-and-naomi", source: "public/play/puzzles/drive/ruth-and-naomi.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "hannahs-prayer-and-young-samuel", source: "public/play/puzzles/drive/hannahs-prayer-and-young-samuel.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "david-and-the-giant", source: "public/play/puzzles/drive/david-and-the-giant.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "solomon-and-wisdom", source: "public/play/puzzles/drive/solomon-and-wisdom.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "elijah-and-the-still-small-voice", source: "public/play/puzzles/drive/elijah-and-the-still-small-voice.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "elisha-and-the-widows-oil", source: "public/play/puzzles/drive/elisha-and-the-widows-oil.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "nehemiah-builds-the-wall", source: "public/play/puzzles/drive/nehemiah-builds-the-wall.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "esther-the-brave-queen", source: "public/play/puzzles/drive/esther-the-brave-queen.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-fiery-furnace", source: "public/play/puzzles/drive/the-fiery-furnace.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "daniel-and-the-lions", source: "public/play/puzzles/drive/daniel-and-the-lions.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "jonah-and-the-big-fish", source: "public/play/puzzles/drive/jonah-and-the-big-fish.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-christmas-story", source: "public/play/puzzles/drive/the-christmas-story.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-wedding-at-cana", source: "public/play/puzzles/drive/the-wedding-at-cana.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "jesus-calms-the-storm", source: "public/play/puzzles/drive/jesus-calms-the-storm.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-feeding-of-the-5000", source: "public/play/puzzles/drive/the-feeding-of-the-5000.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "jesus-walks-on-water", source: "public/play/puzzles/drive/jesus-walks-on-water.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-lost-sheep", source: "public/play/puzzles/drive/the-lost-sheep.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-good-samaritan", source: "public/play/puzzles/drive/the-good-samaritan.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-prodigal-son", source: "public/play/puzzles/drive/the-prodigal-son.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "jesus-welcomes-children", source: "public/play/puzzles/drive/jesus-welcomes-children.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "zacchaeus", source: "public/play/puzzles/drive/zacchaeus.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "lazarus-comes-out", source: "public/play/puzzles/drive/lazarus-comes-out.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-easter-story", source: "public/play/puzzles/drive/the-easter-story.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "pentecost-the-holy-spirit-comes", source: "public/play/puzzles/drive/pentecost-the-holy-spirit-comes.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "saul-becomes-paul", source: "public/play/puzzles/drive/saul-becomes-paul.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "paul-and-silas-in-prison", source: "public/play/puzzles/drive/paul-and-silas-in-prison.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
  { slug: "the-armor-of-god", source: "public/play/puzzles/drive/the-armor-of-god.jpg", box: { left: 0, top: 0, width: 1600, height: 1600 } },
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

  const sizes = {};
  for (const scene of scenes) {
    const extracted = sharp(path.join(ROOT, scene.source)).extract(scene.box);
    await writeResponsive(extracted, path.join(sceneDir, scene.slug), [480, 960, 1440], {
      webpQuality: 84,
      avifQuality: 56,
    });
    const meta = await sharp(path.join(sceneDir, `${scene.slug}-1440.webp`)).metadata();
    sizes[scene.slug] = { width: meta.width, height: meta.height };
    console.log("scene", scene.slug, `${meta.width}x${meta.height}`);
  }
  fs.writeFileSync(path.join(ROOT, "public/map/scenes/sizes.json"), `${JSON.stringify(sizes, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
