#!/usr/bin/env python3
"""Paint a clearly marked placeholder storybook map at the Phase 1 Web Mercator bounds.

The real illustration is not in the repo yet. This script draws land and water
from Natural Earth (public domain) so pins sit on real geography. Swap in the
owner's art with:

  node scripts/build-map-tiles.mjs --source path/to/illustration.png
"""

from __future__ import annotations

import json
import math
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "map" / "source" / "placeholder-bible-lands.webp"
CACHE = Path("/tmp/map-build")

WEST, SOUTH, EAST, NORTH = 24.0, 24.0, 48.0, 42.0
# Near 2x the zoom-9 mosaic width. WebP's encoder limit is 16383px.
WIDTH = 15360
SCALE = WIDTH / 6144

LAND_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson"
LAKES_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson"
RIVERS_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson"


def mercator_y(lat: float) -> float:
    lat = max(min(lat, 85.05112878), -85.05112878)
    rad = math.radians(lat)
    return math.log(math.tan(math.pi / 4 + rad / 2))


def project(lon: float, lat: float, width: int, height: int) -> tuple[float, float]:
    x = (lon - WEST) / (EAST - WEST) * width
    y_north = mercator_y(NORTH)
    y_south = mercator_y(SOUTH)
    y = (y_north - mercator_y(lat)) / (y_north - y_south) * height
    return x, y


def load_geojson(url: str, name: str) -> dict:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    return json.loads(path.read_text())


def rings_of(geom: dict) -> list[list[list[float]]]:
    kind = geom.get("type")
    coords = geom.get("coordinates") or []
    if kind == "Polygon":
        return coords
    if kind == "MultiPolygon":
        rings: list[list[list[float]]] = []
        for polygon in coords:
            rings.extend(polygon)
        return rings
    if kind == "LineString":
        return [coords]
    if kind == "MultiLineString":
        return coords
    return []


def draw_polygons(draw: ImageDraw.ImageDraw, collection: dict, fill: tuple[int, int, int], width: int, height: int) -> None:
    for feature in collection.get("features", []):
        geom = feature.get("geometry") or {}
        for ring in rings_of(geom):
            if len(ring) < 3:
                continue
            pts = [project(lon, lat, width, height) for lon, lat, *_ in ring]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if max(xs) < -20 or min(xs) > width + 20 or max(ys) < -20 or min(ys) > height + 20:
                continue
            draw.polygon(pts, fill=fill)


def draw_coastlines(draw: ImageDraw.ImageDraw, collection: dict, fill: tuple[int, int, int], width: int, height: int, stroke: int) -> None:
    for feature in collection.get("features", []):
        geom = feature.get("geometry") or {}
        for ring in rings_of(geom):
            if len(ring) < 3:
                continue
            pts = [project(lon, lat, width, height) for lon, lat, *_ in ring]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if max(xs) < -20 or min(xs) > width + 20 or max(ys) < -20 or min(ys) > height + 20:
                continue
            draw.line(pts, fill=fill, width=stroke, joint="curve")


def draw_lines(draw: ImageDraw.ImageDraw, collection: dict, fill: tuple[int, int, int], width: int, height: int, stroke: int) -> None:
    for feature in collection.get("features", []):
        geom = feature.get("geometry") or {}
        for line in rings_of(geom):
            if len(line) < 2:
                continue
            pts = [project(lon, lat, width, height) for lon, lat, *_ in line]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if max(xs) < -20 or min(xs) > width + 20 or max(ys) < -20 or min(ys) > height + 20:
                continue
            draw.line(pts, fill=fill, width=stroke, joint="curve")


def scaled(size: float) -> int:
    return max(1, int(round(size * SCALE)))


def font(size: int) -> ImageFont.ImageFont:
    for candidate in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def label(draw: ImageDraw.ImageDraw, text: str, lon: float, lat: float, width: int, height: int, size: int, fill: tuple[int, int, int]) -> None:
    x, y = project(lon, lat, width, height)
    face = font(scaled(size))
    bbox = draw.textbbox((0, 0), text, font=face)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    shadow = max(2, scaled(2))
    draw.text((x - tw / 2 + shadow, y - th / 2 + shadow), text, font=face, fill=(90, 61, 43, 70))
    draw.text((x - tw / 2, y - th / 2), text, font=face, fill=fill)


def main() -> None:
    y_north = mercator_y(NORTH)
    y_south = mercator_y(SOUTH)
    height = int(round(WIDTH * (y_north - y_south) / math.radians(EAST - WEST)))
    image = Image.new("RGB", (WIDTH, height), (126, 176, 196))
    draw = ImageDraw.Draw(image, "RGBA")

    # Soft sea wash
    sea = Image.new("RGB", (WIDTH, height), (118, 168, 190))
    image = Image.blend(image, sea, 0.35)
    draw = ImageDraw.Draw(image, "RGBA")

    land = load_geojson(LAND_URL, "ne_50m_land.geojson")
    lakes = load_geojson(LAKES_URL, "ne_50m_lakes.geojson")
    rivers = load_geojson(RIVERS_URL, "ne_50m_rivers_lake_centerlines.geojson")

    draw_polygons(draw, land, (214, 186, 132), WIDTH, height)
    # Painted shoreline without a giant morphological filter on the 16k canvas.
    draw_coastlines(draw, land, (168, 132, 84), WIDTH, height, scaled(7))
    draw_polygons(draw, land, (214, 186, 132), WIDTH, height)
    # Warm inland tint
    overlay = Image.new("RGBA", (WIDTH, height), (0, 0, 0, 0))
    overlay_draw = ImageDraw.Draw(overlay, "RGBA")
    draw_polygons(overlay_draw, land, (232, 196, 128, 70), WIDTH, height)
    image = Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(image, "RGBA")
    draw_polygons(draw, lakes, (126, 176, 196), WIDTH, height)
    draw_lines(draw, rivers, (118, 164, 176), WIDTH, height, scaled(5))

    # Paper grain, generated small and scaled so a 16k canvas stays in memory.
    noise = Image.effect_noise((max(1024, WIDTH // 8), max(1024, height // 8)), 18).convert("L")
    noise = noise.resize((WIDTH, height), Image.Resampling.BILINEAR)
    grain = Image.merge("RGB", (noise, noise, noise))
    image = Image.blend(image, grain, 0.08)
    draw = ImageDraw.Draw(image, "RGBA")

    ink = (90, 61, 43)
    water_ink = (62, 92, 108)
    label(draw, "Mediterranean Sea", 30.5, 34.2, WIDTH, height, 54, water_ink)
    label(draw, "Black Sea", 34.8, 41.4, WIDTH, height, 48, water_ink)
    label(draw, "Red Sea", 38.2, 25.6, WIDTH, height, 48, water_ink)
    label(draw, "Persian Gulf", 47.2, 27.4, WIDTH, height, 42, water_ink)
    label(draw, "Egypt", 30.2, 27.2, WIDTH, height, 44, ink)
    label(draw, "Turkey", 35.2, 39.0, WIDTH, height, 44, ink)
    label(draw, "Iraq", 43.6, 33.2, WIDTH, height, 44, ink)
    label(draw, "Israel", 34.9, 31.4, WIDTH, height, 36, ink)
    label(draw, "Jordan", 36.6, 31.0, WIDTH, height, 32, ink)
    label(draw, "Syria", 38.4, 35.0, WIDTH, height, 36, ink)
    label(draw, "Arabia", 42.5, 25.8, WIDTH, height, 40, ink)

    banner = "PLACEHOLDER MAP  ·  swap in the high-res illustration"
    face = font(scaled(64))
    bbox = draw.textbbox((0, 0), banner, font=face)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    pad_x, pad_y = scaled(36), scaled(22)
    bx = (WIDTH - tw) / 2
    by = scaled(48)
    draw.rounded_rectangle(
        (bx - pad_x, by - pad_y, bx + tw + pad_x, by + th + pad_y),
        radius=scaled(28),
        fill=(253, 246, 233, 230),
        outline=(217, 119, 87, 255),
        width=scaled(4),
    )
    draw.text((bx, by), banner, font=face, fill=(90, 61, 43))

    note = "Web Mercator  ·  24°E–48°E, 24°N–42°N  ·  no people drawn"
    note_face = font(scaled(32))
    nb = draw.textbbox((0, 0), note, font=note_face)
    nw = nb[2] - nb[0]
    draw.text(((WIDTH - nw) / 2, height - scaled(70)), note, font=note_face, fill=(90, 61, 43))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT, "WEBP", quality=90, method=4)
    print(f"wrote {OUT} ({WIDTH}x{height})")


if __name__ == "__main__":
    main()
