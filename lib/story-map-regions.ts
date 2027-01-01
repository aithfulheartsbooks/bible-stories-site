import type { StoryMapBookSlug, StoryMapStop } from "@/data/story-map-stops";

export const STORY_MAP_CLUSTER_ANCHOR_PX = 56;

export type StoryMapRegionId =
  | "mesopotamia"
  | "egypt-sinai"
  | "holy-land"
  | "galilee"
  | "damascus"
  | "anatolia-greece"
  | "ararat"
  | "esther";

export type StoryMapRegion = {
  id: StoryMapRegionId;
  label: string;
  latitude: number;
  longitude: number;
  clusters: boolean;
};

export const STORY_MAP_REGIONS: Record<StoryMapRegionId, StoryMapRegion> = {
  mesopotamia: {
    id: "mesopotamia",
    label: "Mesopotamia",
    latitude: 32.53650368616845,
    longitude: 44.42088287373876,
    clusters: true,
  },
  "egypt-sinai": {
    id: "egypt-sinai",
    label: "Egypt & Sinai",
    latitude: 29.95,
    longitude: 32.4,
    clusters: true,
  },
  "holy-land": {
    id: "holy-land",
    label: "the Holy Land",
    latitude: 31.7767,
    longitude: 35.2342,
    clusters: true,
  },
  galilee: {
    id: "galilee",
    label: "Galilee",
    latitude: 32.82,
    longitude: 35.59,
    clusters: true,
  },
  damascus: {
    id: "damascus",
    label: "Damascus",
    latitude: 33.35,
    longitude: 36.22,
    clusters: true,
  },
  "anatolia-greece": {
    id: "anatolia-greece",
    label: "Anatolia & Greece",
    latitude: 37.939125,
    longitude: 27.3407,
    clusters: true,
  },
  ararat: {
    id: "ararat",
    label: "Ararat",
    latitude: 39.70289295384448,
    longitude: 44.29818047261773,
    clusters: true,
  },
  esther: {
    id: "esther",
    label: "Shushan",
    latitude: 32.18922,
    longitude: 46.72,
    clusters: false,
  },
};

const STOP_REGIONS: Record<StoryMapBookSlug, StoryMapRegionId | null> = {
  "the-creation-story": null,
  "adam-and-eve-in-the-garden": "mesopotamia",
  "noah-and-gods-big-promise": "ararat",
  "tower-of-babel": "mesopotamia",
  "josephs-colorful-coat": "holy-land",
  "the-birth-of-moses": "egypt-sinai",
  "moses-and-the-red-sea": "egypt-sinai",
  "joshua-and-jericho": "holy-land",
  "gideons-tiny-army": "holy-land",
  "ruth-and-naomi": "holy-land",
  "hannahs-prayer-and-young-samuel": "holy-land",
  "david-and-the-giant": "holy-land",
  "solomon-and-wisdom": "holy-land",
  "elijah-and-the-still-small-voice": "egypt-sinai",
  "elisha-and-the-widows-oil": "holy-land",
  "nehemiah-builds-the-wall": "holy-land",
  "esther-the-brave-queen": "esther",
  "the-fiery-furnace": "mesopotamia",
  "daniel-and-the-lions": "mesopotamia",
  "jonah-and-the-big-fish": "mesopotamia",
  "the-christmas-story": "holy-land",
  "the-wedding-at-cana": "galilee",
  "jesus-calms-the-storm": "galilee",
  "the-feeding-of-the-5000": "galilee",
  "jesus-walks-on-water": "galilee",
  "the-lost-sheep": "galilee",
  "the-good-samaritan": "holy-land",
  "the-prodigal-son": "holy-land",
  "jesus-welcomes-children": "holy-land",
  zacchaeus: "holy-land",
  "lazarus-comes-out": "holy-land",
  "the-easter-story": "holy-land",
  "pentecost-the-holy-spirit-comes": "holy-land",
  "saul-becomes-paul": "damascus",
  "paul-and-silas-in-prison": "anatolia-greece",
  "the-armor-of-god": "anatolia-greece",
};

export function storyMapRegionId(stop: StoryMapStop): StoryMapRegionId | null {
  return STOP_REGIONS[stop.slug];
}

export function storyMapRegion(stop: StoryMapStop): StoryMapRegion | null {
  const id = storyMapRegionId(stop);
  return id ? STORY_MAP_REGIONS[id] : null;
}

export function storyMapStopCanCluster(stop: StoryMapStop) {
  const region = storyMapRegion(stop);
  return Boolean(region?.clusters) && stop.displayLon == null;
}

export function storyMapClusterName(count: number, region: StoryMapRegion) {
  return `${count} stories in ${region.label}`;
}
