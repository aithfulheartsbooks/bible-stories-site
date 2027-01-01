"use client";

import { useContext } from "react";
import { storyMapLookAroundAvailable } from "@/lib/story-map-look-around";
import { LookAroundContext } from "./LookAroundContext";

export default function LookAroundButton({ stopId }: { stopId: string }) {
  const openLookAround = useContext(LookAroundContext);
  if (!storyMapLookAroundAvailable(stopId)) return null;

  return (
    <button
      type="button"
      className="story-map-look-around"
      data-stop-id={stopId}
      aria-label="Look around"
      onClick={() => openLookAround(stopId)}
    >
      <span className="story-map-look-around-label">Look around</span>
      <span className="story-map-look-around-short" aria-hidden="true">Look</span>
    </button>
  );
}
