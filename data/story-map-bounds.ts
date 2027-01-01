/**
 * Single source of painted-map bounds. Swap these when new art lands.
 * Current art: west 24, east 47.04, south 24, north 42.
 * The painting stays at these bounds. Susa lies east of the art, so Esther
 * uses displayLon on the map and the true longitude in the data.
 */
export const STORY_MAP_BOUNDS = {
  west: 24,
  south: 24,
  east: 47.04,
  north: 42,
} as const;
