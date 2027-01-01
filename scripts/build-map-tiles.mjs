#!/usr/bin/env node
/**
 * Cut a Web Mercator illustration into a zoomable XYZ tile pyramid.
 *
 * Default source: public/map/source/bible-lands.webp
 * Real art:      node scripts/build-map-tiles.mjs --source path/to/illustration.webp
 *
 * Bounds come from data/story-map-bounds.ts. Each XYZ tile is written as a
 * 512px WebP (2x) under public/map/tiles/{z}/{x}/{y}.webp so retina phones stay
 * sharp while Leaflet still lays tiles out on a 256 CSS-pixel grid.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const boundsSource = fs.readFileSync(path.join(ROOT, "data/story-map-bounds.ts"), "utf8");
const BOUNDS = {
  west: Number(boundsSource.match(/west:\s*([0-9.]+)/)?.[1]),
  south: Number(boundsSource.match(/south:\s*([0-9.]+)/)?.[1]),
  east: Number(boundsSource.match(/east:\s*([0-9.]+)/)?.[1]),
  north: Number(boundsSource.match(/north:\s*([0-9.]+)/)?.[1]),
};
if ([BOUNDS.west, BOUNDS.south, BOUNDS.east, BOUNDS.north].some((value) => !Number.isFinite(value))) {
  throw new Error("Could not read story-map bounds from data/story-map-bounds.ts");
}
const MIN_ZOOM = 5;
const MAX_ZOOM = 8;
const TILE = 256;
const SCALE = 2;
const TILE_PX = TILE * SCALE;
const DEFAULT_SOURCE = path.join(ROOT, "public/map/source/bible-lands.webp");
let OCEAN = { r: 126, g: 176, b: 196, alpha: 1 };

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

function lonToX(lon, zoom) {
  return ((lon + 180) / 360) * TILE * 2 ** zoom;
}

function latToY(lat, zoom) {
  const rad = (lat * Math.PI) / 180;
  const merc = Math.log(Math.tan(Math.PI / 4 + rad / 2));
  return ((1 - merc / Math.PI) / 2) * TILE * 2 ** zoom;
}

async function writeLqip(source) {
  await sharp(source, { limitInputPixels: false })
    .resize({ width: 48 })
    .blur(1.4)
    .webp({ quality: 42 })
    .toFile(path.join(ROOT, "public/map/lqip.webp"));
  for (const stale of ["poster.webp", "poster-780.webp", "poster-2160.webp"]) {
    fs.rmSync(path.join(ROOT, "public/map", stale), { force: true });
  }
}

async function main() {
  const source = path.resolve(argValue("--source") || DEFAULT_SOURCE);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing map source: ${source}`);
  }

  const tilesRoot = path.join(ROOT, "public/map/tiles");
  fs.rmSync(tilesRoot, { recursive: true, force: true });
  fs.mkdirSync(tilesRoot, { recursive: true });

  const meta = await sharp(source, { limitInputPixels: false }).metadata();
  if (!meta.width || !meta.height) throw new Error("Could not read source size");
  const corner = await sharp(source, { limitInputPixels: false })
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .raw()
    .toBuffer();
  OCEAN = { r: corner[0], g: corner[1], b: corner[2], alpha: 1 };

  await writeLqip(source);

  let written = 0;
  for (let z = MIN_ZOOM; z <= MAX_ZOOM; z++) {
    const x0 = lonToX(BOUNDS.west, z);
    const x1 = lonToX(BOUNDS.east, z);
    const y0 = latToY(BOUNDS.north, z);
    const y1 = latToY(BOUNDS.south, z);
    const mosaicW = Math.max(1, Math.round((x1 - x0) * SCALE));
    const mosaicH = Math.max(1, Math.round((y1 - y0) * SCALE));
    const mosaic = await sharp(source, { limitInputPixels: false })
      .resize(mosaicW, mosaicH, { fit: "fill", kernel: "lanczos3" })
      .png()
      .toBuffer();

    const minTileX = Math.floor(x0 / TILE);
    const maxTileX = Math.floor((x1 - 0.001) / TILE);
    const minTileY = Math.floor(y0 / TILE);
    const maxTileY = Math.floor((y1 - 0.001) / TILE);

    for (let x = minTileX; x <= maxTileX; x++) {
      for (let y = minTileY; y <= maxTileY; y++) {
        const tileLeft = x * TILE;
        const tileTop = y * TILE;
        const mosaicLeft = (tileLeft - x0) * SCALE;
        const mosaicTop = (tileTop - y0) * SCALE;
        const srcLeft = Math.max(0, Math.floor(mosaicLeft));
        const srcTop = Math.max(0, Math.floor(mosaicTop));
        const srcRight = Math.min(mosaicW, Math.ceil(mosaicLeft + TILE_PX));
        const srcBottom = Math.min(mosaicH, Math.ceil(mosaicTop + TILE_PX));
        let extractW = Math.max(0, srcRight - srcLeft);
        let extractH = Math.max(0, srcBottom - srcTop);
        const destLeft = Math.max(0, Math.min(TILE_PX - 1, Math.round(srcLeft - mosaicLeft)));
        const destTop = Math.max(0, Math.min(TILE_PX - 1, Math.round(srcTop - mosaicTop)));
        extractW = Math.min(extractW, TILE_PX - destLeft);
        extractH = Math.min(extractH, TILE_PX - destTop);

        const canvas = sharp({
          create: {
            width: TILE_PX,
            height: TILE_PX,
            channels: 4,
            background: OCEAN,
          },
        });

        const dir = path.join(tilesRoot, String(z), String(x));
        fs.mkdirSync(dir, { recursive: true });
        if (extractW > 0 && extractH > 0) {
          const piece = await sharp(mosaic, { limitInputPixels: false })
            .extract({ left: srcLeft, top: srcTop, width: extractW, height: extractH })
            .png()
            .toBuffer();
          await canvas
            .composite([{ input: piece, left: destLeft, top: destTop }])
            .webp({ quality: 82, effort: 4 })
            .toFile(path.join(dir, `${y}.webp`));
        } else {
          await canvas.webp({ quality: 82 }).toFile(path.join(dir, `${y}.webp`));
        }
        written += 1;
      }
    }
    console.log(`zoom ${z}: tiles ${minTileX}-${maxTileX}, ${minTileY}-${maxTileY} @ ${TILE_PX}px`);
  }

  const manifest = {
    bounds: BOUNDS,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    tileSize: TILE,
    tilePixelSize: TILE_PX,
    format: "webp",
    source: path.relative(ROOT, source),
    placeholder: false,
    tiles: written,
  };
  fs.writeFileSync(path.join(ROOT, "public/map/tiles/manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`wrote ${written} tiles`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
