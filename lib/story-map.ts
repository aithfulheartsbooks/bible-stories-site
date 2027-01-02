import { STORY_MAP_BOUNDS as BOUNDS } from "@/data/story-map-bounds";
import {
  STORY_MAP_BOOK_SLUGS,
  STORY_MAP_PIN_STOPS,
  STORY_MAP_START_STOP,
  STORY_MAP_STOP_IDS,
  STORY_MAP_STOP_LIST,
  STORY_MAP_STOPS,
  type StoryMapBookSlug,
  type StoryMapStop,
  type StoryMapStopId,
} from "@/data/story-map-stops";

export const STORY_MAP_PATH = "/map";

export const STORY_MAP_BOUNDS = BOUNDS;

export { STORY_MAP_PIN_STOPS, STORY_MAP_START_STOP };
export {
  STORY_MAP_CLUSTER_ANCHOR_PX,
  STORY_MAP_PIN_LEADER_PX,
  STORY_MAP_PIN_NUDGE_PX,
  STORY_MAP_REGIONS,
  storyMapClusterName,
  storyMapClusterRegions,
  storyMapMajorityRegion,
  storyMapRegion,
  storyMapRegionId,
  storyMapStopCanCluster,
} from "@/lib/story-map-regions";

function mercatorY(latitude: number) {
  const rad = (latitude * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

/** Width divided by height of the painted map in Web Mercator. */
export const STORY_MAP_FRAME_ASPECT =
  ((STORY_MAP_BOUNDS.east - STORY_MAP_BOUNDS.west) / 360) *
  ((2 * Math.PI) / (mercatorY(STORY_MAP_BOUNDS.north) - mercatorY(STORY_MAP_BOUNDS.south)));

export const STORY_MAP_PORTRAIT_QUERY = "(max-width: 767px) and (orientation: portrait)";
export const STORY_MAP_LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 500px)";

export const STORY_MAP_TILES = {
  minZoom: 5,
  maxZoom: 7,
  tileSize: 256,
  url: "/map/tiles/{z}/{x}/{y}.webp",
} as const;

export const STORY_MAP_PIN_SIZE = 64;
export const STORY_MAP_PIN_HIT_MIN = 44;

/** EOX Sentinel-2 cloudless 2016, CC BY 4.0. Do not use 2018+ layers. */
export const EOX_S2CLOUDLESS_2016_URL =
  "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg";

export const EOX_S2CLOUDLESS_2016_MAX_ZOOM = 14;

export const STORY_MAP_ATTRIBUTION = {
  eox: "Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0",
  openBible: "Place locations: OpenBible.info, CC BY 4.0",
} as const;

export function isStoryMapBookSlug(value: string): value is StoryMapBookSlug {
  return (STORY_MAP_BOOK_SLUGS as readonly string[]).includes(value);
}

export function isStoryMapStopId(value: string): value is StoryMapStopId {
  return (STORY_MAP_STOP_IDS as readonly string[]).includes(value);
}

export function storyMapStop(slug: string): StoryMapStop | null {
  if (!isStoryMapBookSlug(slug)) return null;
  return STORY_MAP_STOPS[slug];
}

export function storyMapStopById(id: string): StoryMapStop | null {
  if (!isStoryMapStopId(id)) return null;
  return STORY_MAP_STOP_LIST.find((stop) => stop.id === id) ?? null;
}

/** Accepts `#noah` or `noah`. Unknown, empty, or malformed hashes return null. */
export function storyMapStopFromHash(hash: string): StoryMapStop | null {
  const trimmed = hash.trim();
  if (!trimmed || trimmed === "#") return null;
  const raw = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return storyMapStopById(decoded);
}

/** Accepts `?stop=noah` or `stop=noah`. Unknown, empty, or malformed values return null. */
export function storyMapStopFromSearch(search: string): StoryMapStop | null {
  const query = search.startsWith("?") ? search.slice(1) : search;
  if (!query) return null;
  const raw = new URLSearchParams(query).get("stop");
  if (!raw) return null;
  return storyMapStopById(raw);
}

/** Hash wins when both are present, so existing /map#id links keep working. */
export function storyMapStopFromLocation(hash: string, search: string): StoryMapStop | null {
  return storyMapStopFromHash(hash) ?? storyMapStopFromSearch(search);
}

export function storyMapUrlWithStopHash(
  pathname: string,
  search: string,
  stop: StoryMapStop | null,
): string {
  const path = `${pathname}${search}`;
  return stop ? `${path}#${stop.id}` : path;
}

export function storyMapStopsInBibleOrder(): readonly StoryMapStop[] {
  return STORY_MAP_STOP_LIST;
}

export function storyMapPinStops(): readonly StoryMapStop[] {
  return STORY_MAP_PIN_STOPS;
}

export function storyMapDisplayLongitude(stop: StoryMapStop): number {
  return stop.displayLon ?? stop.longitude;
}

export function storyMapDisplayLatLng(stop: StoryMapStop): [number, number] {
  return [stop.latitude, storyMapDisplayLongitude(stop)];
}

export function storyMapTrueLatLng(stop: StoryMapStop): [number, number] {
  return [stop.trueLatitude ?? stop.latitude, stop.trueLongitude ?? stop.longitude];
}

export function storyMapStopLatLngs(
  stops: readonly StoryMapStop[] = STORY_MAP_PIN_STOPS,
): Array<[number, number]> {
  return stops.map((stop) => storyMapDisplayLatLng(stop));
}

export function neighborStop(slug: StoryMapBookSlug, direction: "next" | "back"): StoryMapStop | null {
  const index = STORY_MAP_BOOK_SLUGS.indexOf(slug);
  if (index < 0) return null;
  const nextIndex = direction === "next" ? index + 1 : index - 1;
  const nextSlug = STORY_MAP_BOOK_SLUGS[nextIndex];
  return nextSlug ? STORY_MAP_STOPS[nextSlug] : null;
}

export function pinImageSet(slug: StoryMapBookSlug) {
  return {
    src: `/map/pins/${slug}-128.webp`,
    srcSet: `/map/pins/${slug}-64.webp 64w, /map/pins/${slug}-128.webp 128w`,
    avifSrcSet: `/map/pins/${slug}-64.avif 64w, /map/pins/${slug}-128.avif 128w`,
  };
}

const SCENE_SIZE: Record<StoryMapBookSlug, { width: number; height: number }> = {
  "the-creation-story": { width: 1440, height: 1440 },
  "adam-and-eve-in-the-garden": { width: 1440, height: 1440 },
  "noah-and-gods-big-promise": { width: 1440, height: 1402 },
  "tower-of-babel": { width: 1440, height: 1440 },
  "josephs-colorful-coat": { width: 1440, height: 1440 },
  "the-birth-of-moses": { width: 1440, height: 966 },
  "moses-and-the-red-sea": { width: 1440, height: 1134 },
  "joshua-and-jericho": { width: 1440, height: 1440 },
  "gideons-tiny-army": { width: 1440, height: 1440 },
  "ruth-and-naomi": { width: 1440, height: 1440 },
  "hannahs-prayer-and-young-samuel": { width: 1440, height: 1440 },
  "david-and-the-giant": { width: 1440, height: 1440 },
  "solomon-and-wisdom": { width: 1440, height: 1440 },
  "elijah-and-the-still-small-voice": { width: 1440, height: 1440 },
  "elisha-and-the-widows-oil": { width: 1440, height: 1440 },
  "nehemiah-builds-the-wall": { width: 1440, height: 1440 },
  "esther-the-brave-queen": { width: 1440, height: 1440 },
  "the-fiery-furnace": { width: 1440, height: 1440 },
  "daniel-and-the-lions": { width: 1440, height: 1440 },
  "jonah-and-the-big-fish": { width: 1440, height: 1440 },
  "the-christmas-story": { width: 1440, height: 1440 },
  "the-wedding-at-cana": { width: 1440, height: 1440 },
  "jesus-calms-the-storm": { width: 1440, height: 1440 },
  "the-feeding-of-the-5000": { width: 1440, height: 1440 },
  "jesus-walks-on-water": { width: 1440, height: 1440 },
  "the-lost-sheep": { width: 1440, height: 1440 },
  "the-good-samaritan": { width: 1440, height: 1440 },
  "the-prodigal-son": { width: 1440, height: 1440 },
  "jesus-welcomes-children": { width: 1440, height: 1440 },
  zacchaeus: { width: 1440, height: 1440 },
  "lazarus-comes-out": { width: 1440, height: 1440 },
  "the-easter-story": { width: 1440, height: 1440 },
  "pentecost-the-holy-spirit-comes": { width: 1440, height: 1440 },
  "saul-becomes-paul": { width: 1440, height: 1440 },
  "paul-and-silas-in-prison": { width: 1440, height: 1440 },
  "the-armor-of-god": { width: 1440, height: 1440 },
};

export function sceneImageSet(slug: StoryMapBookSlug) {
  const size = SCENE_SIZE[slug];
  return {
    src: `/map/scenes/${slug}-960.webp`,
    srcSet: `/map/scenes/${slug}-480.webp 480w, /map/scenes/${slug}-960.webp 960w, /map/scenes/${slug}-1440.webp 1440w`,
    avifSrcSet: `/map/scenes/${slug}-480.avif 480w, /map/scenes/${slug}-960.avif 960w, /map/scenes/${slug}-1440.avif 1440w`,
    width: size.width,
    height: size.height,
  };
}

export function stopIsInsideMapBounds(stop: StoryMapStop): boolean {
  const longitude = storyMapDisplayLongitude(stop);
  return (
    longitude >= STORY_MAP_BOUNDS.west &&
    longitude <= STORY_MAP_BOUNDS.east &&
    stop.latitude >= STORY_MAP_BOUNDS.south &&
    stop.latitude <= STORY_MAP_BOUNDS.north
  );
}
