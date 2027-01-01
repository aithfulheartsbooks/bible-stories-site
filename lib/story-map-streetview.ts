import { isStoryMapStopId } from "@/lib/story-map";
import type { StoryMapStopId } from "@/data/story-map-stops";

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
    label: "Snowy top of Mount Ararat under blue sky",
    copyright: "© Ahmed Chaaban",
  },
  babel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQzRqdHJMeGdF",
    heading: 48,
    pitch: 5,
    fov: 90,
    label: "Tall brick walls of ancient Babylon",
    copyright: "© فيصل الراوي",
  },
  joseph: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRDQ2X0tsU2c.",
    heading: 65,
    pitch: 5,
    fov: 90,
    label: "Ancient stone walls in the city of Hebron",
    copyright: "© Josh (Starbuck888)",
  },
  "birth-of-moses": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ3FpNjc3a2dF",
    heading: 30,
    pitch: 0,
    fov: 90,
    label: "Wide waters and sandy bank of the Nile",
    copyright: "© اوراق الياسمين",
  },
  joshua: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHFpOWo5QXc.",
    heading: 202,
    pitch: 0,
    fov: 90,
    label: "Old ruins and hills of ancient Jericho",
    copyright: "© Matteo Debilio",
  },
  gideon: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJREUzNUNQRVE.",
    heading: 12,
    pitch: 0,
    fov: 90,
    label: "Green fields and low stone walls near Harod",
    copyright: "© ADAR RASHOOK",
  },
  samuel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ3VsbzJlNVFF",
    heading: 100,
    pitch: 0,
    fov: 90,
    label: "Olive trees growing beside ancient Shiloh ruins",
    copyright: "© ScripturePlus",
  },
  david: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJRDRfcG1Ia1FF",
    heading: 180,
    pitch: 0,
    fov: 90,
    label: "Green fields and hills in the Valley of Elah",
    copyright: "© BAKILI - Film",
  },
  elijah: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0V5Tzd4NHdF",
    heading: 110,
    pitch: 0,
    fov: 90,
    label: "Red rocky mountains of Mount Sinai",
    copyright: "© Zoltán Tóth",
  },
  elisha: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJREU0ZlA5Ymc.",
    heading: 100,
    pitch: 0,
    fov: 90,
    label: "Green valleys seen from the Carmel mountains",
    copyright: "© Dan Katzuv",
  },
  esther: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRG1uOVhNVkE.",
    heading: 68,
    pitch: 5,
    fov: 90,
    label: "Large ancient walls at Susa, Esther's city",
    copyright: "© Saeed Ghadessi",
  },
  "fiery-furnace": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJRHE1ZmZFcmdF",
    heading: 110,
    pitch: 0,
    fov: 90,
    label: "Dry ground and ancient brick walls of Babylon",
    copyright: "© Wesam Qithara",
  },
  daniel: {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0JxOTZtcndF",
    heading: 175,
    pitch: 0,
    fov: 90,
    label: "Wide ruins of the ancient city of Babylon",
    copyright: "© Michael and Angela Ballard",
  },
  jonah: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHVtTDdfWmc.",
    heading: 70,
    pitch: -5,
    fov: 90,
    label: "Open earth mounds of ancient Nineveh",
    copyright: "© Ethar",
  },
  christmas: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRE8tc0QxZmc.",
    heading: 270,
    pitch: 0,
    fov: 90,
    label: "Stone courtyard beside Bethlehem's Nativity churches",
    copyright: "© ‫يلا معانا ع فلسطين (‪Come with us to Palestine‬‏)‬‎",
  },
  "calms-storm": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHlyWV83WGc.",
    heading: 340,
    pitch: 0,
    fov: 90,
    label: "Cloudy sky over the Sea of Galilee",
    copyright: "© ישראל דן רווח",
  },
  "feeding-5000": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJREV6clRicVFF",
    heading: 68,
    pitch: 0,
    fov: 90,
    label: "Pebble shore beside the Sea of Galilee",
    copyright: "© 私の名前はマスカー・ポーン",
  },
  "walks-on-water": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ3k4OUNoSVE.",
    heading: 300,
    pitch: -5,
    fov: 90,
    label: "Open water of the Sea of Galilee",
    copyright: "© ישראל דן רווח",
  },
  "lost-sheep": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ3V1TmV0VUE.",
    heading: 90,
    pitch: 0,
    fov: 90,
    label: "Ancient stone ruins of the Capernaum synagogue",
    copyright: "© ScripturePlus",
  },
  "good-samaritan": {
    pano: "laV97aMmrsae_LvwdYpBNg",
    heading: 180,
    pitch: 0,
    fov: 90,
    label: "Rocky hills on the road down to Jericho",
    copyright: "© 2027 Google",
  },
  "prodigal-son": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQ0UtcC1VdndF",
    heading: 0,
    pitch: 0,
    fov: 90,
    label: "Dry desert hills in the Judean wilderness",
    copyright: "© Alexander Shalit (Alex)",
  },
  "welcomes-children": {
    pano: "DGpomR-P__3gPCwx8PKy6A",
    heading: 0,
    pitch: 0,
    fov: 90,
    label: "Trees and a shady path near the Jordan River",
    copyright: "© 2027 Google",
  },
  zacchaeus: {
    pano: "KZAnlXYRRTz7RkJDPmN_uw",
    heading: 350,
    pitch: 0,
    fov: 90,
    label: "Open fields near the city of Jericho",
    copyright: "© 2027 Google",
  },
  easter: {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJRHE3ZVNkWEE.",
    heading: 9,
    pitch: 0,
    fov: 90,
    label: "Rock tomb entrance in the Garden Tomb, Jerusalem",
    copyright: "© Miguel Nicolaevsky",
  },
  "paul-and-silas": {
    pano: "CAoSF0NJSE0wb2dLRUlDQWdJQzZvZHpCalFF",
    heading: 80,
    pitch: -5,
    fov: 90,
    label: "Ancient ruins beneath the hill at Philippi",
    copyright: "© Oleksandr Moskalenko",
  },
  "armor-of-god": {
    pano: "CAoSFkNJSE0wb2dLRUlDQWdJQ0VsdS1SV0E.",
    heading: 150,
    pitch: 0,
    fov: 90,
    label: "Marble ruins of the ancient city of Ephesus",
    copyright: "© Nusret Kaymakçı",
  },
} as const satisfies Partial<Record<StoryMapStopId, StoryMapStreetView>>;

export const STORY_MAP_STREET_VIEW_STOP_IDS = Object.keys(STORY_MAP_STREET_VIEWS) as StoryMapStopId[];

export const STORY_MAP_LOOK_AROUND_EVENT = "story-map-look-around";

export const STORY_MAP_STREET_VIEW_LEFT_OUT = [
  "creation",
  "adam-and-eve",
  "moses",
  "ruth",
  "solomon",
  "nehemiah",
  "cana",
  "lazarus",
  "pentecost",
  "paul-conversion",
] as const satisfies readonly StoryMapStopId[];

for (const id of Object.keys(STORY_MAP_STREET_VIEWS)) {
  if (!isStoryMapStopId(id)) {
    throw new Error(`Street View data references unknown stop id: ${id}`);
  }
}

export function storyMapGoogleMapsEmbedKey(
  value: string | undefined = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY,
): string | null {
  const key = value?.trim() ?? "";
  return key.length > 0 ? key : null;
}

export function storyMapStreetView(stopId: string): StoryMapStreetView | null {
  if (!isStoryMapStopId(stopId)) return null;
  return STORY_MAP_STREET_VIEWS[stopId as keyof typeof STORY_MAP_STREET_VIEWS] ?? null;
}

export function storyMapLookAroundAvailable(
  stopId: string,
  key: string | null = storyMapGoogleMapsEmbedKey(),
): boolean {
  return Boolean(key && storyMapStreetView(stopId));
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
