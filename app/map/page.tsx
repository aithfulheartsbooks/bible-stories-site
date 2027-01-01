import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { sitePaths } from "@/lib/site-routes";
import StoryMapClient from "./StoryMapClient";
import StoryMapStops from "./StoryMapStops";
import "./map.css";

function listInitialMapTileHrefs() {
  const hrefs: string[] = [];
  for (const zoom of [5, 6]) {
    const zoomDir = path.join(process.cwd(), "public/map/tiles", String(zoom));
    for (const x of fs.readdirSync(zoomDir).sort()) {
      const xDir = path.join(zoomDir, x);
      if (!fs.statSync(xDir).isDirectory()) continue;
      for (const file of fs.readdirSync(xDir).sort()) {
        if (file.endsWith(".webp")) hrefs.push(`/map/tiles/${zoom}/${x}/${file}`);
      }
    }
  }
  return hrefs;
}

const INITIAL_MAP_TILE_HREFS = listInitialMapTileHrefs();

export const metadata: Metadata = pageMetadata({
  path: sitePaths.map,
  title: "Bible Story Map | Bible Stories for Little Hearts",
  description:
    "A kids' story map of Bible lands. Visit Noah, Moses, and Daniel, then read the whole picture book.",
  robots: {
    index: false,
    follow: false,
  },
});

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
