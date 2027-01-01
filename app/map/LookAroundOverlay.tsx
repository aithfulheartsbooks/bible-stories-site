"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  storyMapGoogleMapsEmbedKey,
  storyMapLookAroundCaption,
  storyMapLookAroundCredit,
  storyMapStreetView,
  storyMapStreetViewEmbedUrl,
} from "@/lib/story-map-streetview";

export default function LookAroundOverlay({
  stopId,
  onClose,
}: {
  stopId: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const view = storyMapStreetView(stopId);
  const key = storyMapGoogleMapsEmbedKey();

  useEffect(() => {
    closeRef.current?.focus();
  }, [stopId]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const box = stage.getBoundingClientRect();
      const width = Math.max(1, Math.round(box.width));
      const height = Math.max(1, Math.round(box.height));
      setFrame((current) => (current && current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stopId]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = [...panel.querySelectorAll<HTMLElement>("button:not([disabled]), iframe")];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    panel.addEventListener("keydown", trapFocus);
    return () => panel.removeEventListener("keydown", trapFocus);
  }, [stopId, frame]);

  if (!view || !key) return null;

  const src = storyMapStreetViewEmbedUrl(key, view);

  return (
    <div className="story-map-look-around-layer" role="presentation">
      <div
        ref={panelRef}
        className="story-map-look-around-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-map-look-around-caption"
      >
        <div className="story-map-look-around-bar">
          <p id="story-map-look-around-caption" className="story-map-look-around-caption">
            {storyMapLookAroundCaption(view)}
          </p>
          <button
            ref={closeRef}
            type="button"
            className="story-map-look-around-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div ref={stageRef} className="story-map-look-around-stage">
          {frame ? (
            <iframe
              className="story-map-look-around-frame"
              title={`Street View: ${view.label}`}
              src={src}
              width={frame.width}
              height={frame.height}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; gyroscope; fullscreen"
            />
          ) : null}
        </div>
        <p className="story-map-look-around-credit">{storyMapLookAroundCredit(view)}</p>
      </div>
    </div>
  );
}
