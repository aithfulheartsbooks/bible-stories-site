import type { StoryMapStopId } from "@/data/story-map-stops";

/**
 * Stop ids that have a curated Street View panorama.
 * The panorama, heading, label, and credit load only after Look around is tapped.
 */
export const STORY_MAP_LOOK_AROUND_STOP_IDS = [
  "noah",
  "babel",
  "joseph",
  "birth-of-moses",
  "joshua",
  "gideon",
  "samuel",
  "david",
  "elijah",
  "elisha",
  "esther",
  "fiery-furnace",
  "daniel",
  "jonah",
  "christmas",
  "calms-storm",
  "feeding-5000",
  "walks-on-water",
  "lost-sheep",
  "good-samaritan",
  "prodigal-son",
  "welcomes-children",
  "zacchaeus",
  "easter",
  "paul-and-silas",
  "armor-of-god",
] as const satisfies readonly StoryMapStopId[];

const LOOK_AROUND_STOP_IDS = new Set<string>(STORY_MAP_LOOK_AROUND_STOP_IDS);

export function storyMapGoogleMapsEmbedKey(
  value: string | undefined = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY,
): string | null {
  const key = value?.trim() ?? "";
  return key.length > 0 ? key : null;
}

export function storyMapLookAroundAvailable(
  stopId: string,
  key: string | null = storyMapGoogleMapsEmbedKey(),
): boolean {
  return Boolean(key && LOOK_AROUND_STOP_IDS.has(stopId));
}
