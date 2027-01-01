"use client";

import {
  STORY_MAP_LOOK_AROUND_EVENT,
  storyMapLookAroundAvailable,
} from "@/lib/story-map-streetview";

export default function LookAroundButton({ stopId }: { stopId: string }) {
  if (!storyMapLookAroundAvailable(stopId)) return null;

  return (
    <button
      type="button"
      className="story-map-look-around"
      data-stop-id={stopId}
      onClick={() => {
        window.dispatchEvent(
          new CustomEvent(STORY_MAP_LOOK_AROUND_EVENT, { detail: { stopId } }),
        );
      }}
    >
      Look around
    </button>
  );
}
