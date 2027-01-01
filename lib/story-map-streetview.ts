import { isStoryMapStopId } from "@/lib/story-map";
import type { StoryMapStopId } from "@/data/story-map-stops";
import {
  storyMapGoogleMapsEmbedKey,
  storyMapLookAroundAvailable,
} from "@/lib/story-map-look-around";

export { storyMapGoogleMapsEmbedKey, storyMapLookAroundAvailable };

export type StoryMapStreetView = {
  pano: string;
  heading: number;
  pitch: number;
  fov: number;
  label: string;
  copyright: string;
};

/**
 * Hand-picked Street View panoramas keyed by story-map stop id.
 * Stops with no entry get no Look around button.
 */
export const STORY_MAP_STREET_VIEWS = {
  noah: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ3U1UGlleHdF",
    heading: 205,
    pitch: 5,
    fov: 90,
    label: "the snowy top of Mount Ararat under a blue sky",
    copyright: "© Ahmed Chaaban",
  },
  babel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQzRqdHJMeGdF",
    heading: 48,
    pitch: 5,
    fov: 90,
    label: "the tall brick walls of ancient Babylon",
    copyright: "© فيصل الراوي",
  },
  joseph: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRDQ2X0tsU2c.",
    heading: 65,
    pitch: 5,
    fov: 90,
    label: "the ancient stone walls in the city of Hebron",
    copyright: "© Josh (Starbuck888)",
  },
  "birth-of-moses": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ3FpNjc3a2dF",
    heading: 30,
    pitch: 0,
    fov: 90,
    label: "the wide waters and sandy bank of the Nile",
    copyright: "© اوراق الياسمين",
  },
  joshua: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHFpOWo5QXc.",
    heading: 202,
    pitch: 0,
    fov: 90,
    label: "the old ruins and hills of ancient Jericho",
    copyright: "© Matteo Debilio",
  },
  gideon: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJREUzNUNQRVE.",
    heading: 12,
    pitch: 0,
    fov: 90,
    label: "the green fields and low stone walls near Harod",
    copyright: "© ADAR RASHOOK",
  },
  samuel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ3VsbzJlNVFF",
    heading: 100,
    pitch: 0,
    fov: 90,
    label: "the olive trees growing beside the ancient Shiloh ruins",
    copyright: "© ScripturePlus",
  },
  david: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJRDRfcG1Ia1FF",
    heading: 180,
    pitch: 0,
    fov: 90,
    label: "the green fields and hills in the Valley of Elah",
    copyright: "© BAKILI - Film",
  },
  elijah: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0V5Tzd4NHdF",
    heading: 110,
    pitch: 0,
    fov: 90,
    label: "the red rocky mountains of Mount Sinai",
    copyright: "© Zoltán Tóth",
  },
  elisha: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJREU0ZlA5Ymc.",
    heading: 100,
    pitch: 0,
    fov: 90,
    label: "the green valleys seen from the Carmel mountains",
    copyright: "© Dan Katzuv",
  },
  esther: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRG1uOVhNVkE.",
    heading: 68,
    pitch: 5,
    fov: 90,
    label: "the large ancient walls at Susa, Esther's city",
    copyright: "© Saeed Ghadessi",
  },
  "fiery-furnace": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJRHE1ZmZFcmdF",
    heading: 110,
    pitch: 0,
    fov: 90,
    label: "the dry ground and ancient brick walls of Babylon",
    copyright: "© Wesam Qithara",
  },
  daniel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0JxOTZtcndF",
    heading: 175,
    pitch: 0,
    fov: 90,
    label: "the wide ruins of the ancient city of Babylon",
    copyright: "© Michael and Angela Ballard",
  },
  jonah: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHVtTDdfWmc.",
    heading: 70,
    pitch: -5,
    fov: 90,
    label: "the open earth mounds of ancient Nineveh",
    copyright: "© Ethar",
  },
  christmas: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRE8tc0QxZmc.",
    heading: 270,
    pitch: 0,
    fov: 90,
    label: "the stone courtyard beside Bethlehem's Nativity churches",
    copyright: "© ‫يلا معانا ع فلسطين (‪Come with us to Palestine‬‏)‬‎",
  },
  "calms-storm": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHlyWV83WGc.",
    heading: 340,
    pitch: 0,
    fov: 90,
    label: "the cloudy sky over the Sea of Galilee",
    copyright: "© ישראל דן רווח",
  },
  "feeding-5000": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJREV6clRicVFF",
    heading: 68,
    pitch: 0,
    fov: 90,
    label: "the pebble shore beside the Sea of Galilee",
    copyright: "© 私の名前はマスカー・ポーン",
  },
  "walks-on-water": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ3k4OUNoSVE.",
    heading: 300,
    pitch: -5,
    fov: 90,
    label: "the open water of the Sea of Galilee",
    copyright: "© ישראל דן רווח",
  },
  "lost-sheep": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ3V1TmV0VUE.",
    heading: 90,
    pitch: 0,
    fov: 90,
    label: "the ancient stone ruins of the Capernaum synagogue",
    copyright: "© ScripturePlus",
  },
  "good-samaritan": {
    pano: "laV97aMmrsae_LvwdYpBNg",
    heading: 180,
    pitch: 0,
    fov: 90,
    label: "the rocky hills on the road down to Jericho",
    copyright: "© 2027 Google",
  },
  "prodigal-son": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0UtcC1VdndF",
    heading: 0,
    pitch: 0,
    fov: 90,
    label: "the dry desert hills in the Judean wilderness",
    copyright: "© Alexander Shalit (Alex)",
  },
  "welcomes-children": {
    pano: "DGpomR-P__3gPCwx8PKy6A",
    heading: 0,
    pitch: 0,
    fov: 90,
    label: "the trees and a shady path near the Jordan River",
    copyright: "© 2027 Google",
  },
  zacchaeus: {
    pano: "KZAnlXYRRTz7RkJDPmN_uw",
    heading: 350,
    pitch: 0,
    fov: 90,
    label: "the open fields near the city of Jericho",
    copyright: "© 2027 Google",
  },
  easter: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHE3ZVNkWEE.",
    heading: 9,
    pitch: 0,
    fov: 90,
    label: "the rock tomb entrance in the Garden Tomb, Jerusalem",
    copyright: "© Miguel Nicolaevsky",
  },
  "paul-and-silas": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQzZvZHpCalFF",
    heading: 80,
    pitch: -5,
    fov: 90,
    label: "the ancient ruins beneath the hill at Philippi",
    copyright: "© Oleksandr Moskalenko",
  },
  "armor-of-god": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ0VsdS1SV0E.",
    heading: 150,
    pitch: 0,
    fov: 90,
    label: "the marble ruins of the ancient city of Ephesus",
    copyright: "© Nusret Kaymakçı",
  },
} as const satisfies Partial<Record<StoryMapStopId, StoryMapStreetView>>;

export const STORY_MAP_STREET_VIEW_STOP_IDS = Object.keys(STORY_MAP_STREET_VIEWS) as StoryMapStopId[];

for (const id of Object.keys(STORY_MAP_STREET_VIEWS)) {
  if (!isStoryMapStopId(id)) {
    throw new Error(`Street View data references unknown stop id: ${id}`);
  }
}

export function storyMapStreetView(stopId: string): StoryMapStreetView | null {
  if (!isStoryMapStopId(stopId)) return null;
  return STORY_MAP_STREET_VIEWS[stopId as keyof typeof STORY_MAP_STREET_VIEWS] ?? null;
}

export function storyMapStreetViewEmbedUrl(key: string, view: StoryMapStreetView): string {
  const params = new URLSearchParams({
    key,
    pano: view.pano,
    heading: String(view.heading),
    pitch: String(view.pitch),
    fov: String(view.fov),
  });
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`;
}

export function storyMapLookAroundCaption(view: StoryMapStreetView): string {
  return `You're looking at ${view.label}. Drag to look around!`;
}

export function storyMapLookAroundCredit(view: StoryMapStreetView): string {
  return `Photo: ${view.copyright}`;
}
