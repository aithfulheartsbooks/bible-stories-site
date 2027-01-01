/**
 * Single source of painted-map bounds. Swap these when new art lands.
 * Current art: west 24, east 47.04, south 24, north 42.
 * The next painting extends east only, to about 49.0. West, south, and north stay.
 */
export const STORY_MAP_BOUNDS = {
  west: 24,
  south: 24,
  east: 47.04,
  north: 42,
} as const;
