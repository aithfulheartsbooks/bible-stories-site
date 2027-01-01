import type { Metadata, Viewport } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { sitePaths } from "@/lib/site-routes";
import StoryMapClient from "./StoryMapClient";
import StoryMapStops from "./StoryMapStops";
import "./map.css";

function listInitialMapTileHrefs() {
  // Opening view covers the painted map, so the LCP tiles are the center tiles.
  return ["/map/tiles/5/19/12.webp", "/map/tiles/6/38/25.webp"];
}

const INITIAL_MAP_TILE_HREFS = listInitialMapTileHrefs();

export const metadata: Metadata = pageMetadata({
  path: sitePaths.map,
  title: "Bible Story Map | Bible Stories for Little Hearts",
  description:
    "A kids' story map of Bible lands. Start with Creation, then visit 35 story stops and read the whole picture book.",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F7EFDD",
};

export default function StoryMapPage() {
  return (
    <main>
      <link rel="preload" href="/map/lqip.webp" as="image" type="image/webp" fetchPriority="high" />
      <link rel="preload" href="/map/leaflet.css" as="style" />
      {INITIAL_MAP_TILE_HREFS.map((href) => (
        <link key={href} rel="preload" href={href} as="image" type="image/webp" />
      ))}
      <StoryMapClient>
        <StoryMapStops />
      </StoryMapClient>
    </main>
  );
}
