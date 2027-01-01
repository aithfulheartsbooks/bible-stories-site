import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { sitePaths } from "@/lib/site-routes";
import StoryMapClient from "./StoryMapClient";
import StoryMapStops from "./StoryMapStops";
import "./map.css";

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
      <StoryMapClient>
        <StoryMapStops />
      </StoryMapClient>
    </main>
  );
}
