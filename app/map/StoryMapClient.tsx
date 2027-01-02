"use client";

import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker, TileLayer } from "leaflet";
import {
  EOX_S2CLOUDLESS_2016_MAX_ZOOM,
  EOX_S2CLOUDLESS_2016_URL,
  STORY_MAP_ATTRIBUTION,
  STORY_MAP_BOUNDS,
  STORY_MAP_FRAME_ASPECT,
  STORY_MAP_LANDSCAPE_QUERY,
  STORY_MAP_PIN_SIZE,
  STORY_MAP_PORTRAIT_QUERY,
  STORY_MAP_PIN_STOPS,
  STORY_MAP_START_STOP,
  STORY_MAP_TILES,
  neighborStop,
  pinImageSet,
  STORY_MAP_PIN_LEADER_PX,
  STORY_MAP_PIN_NUDGE_PX,
  STORY_MAP_REGIONS,
  storyMapClusterName,
  storyMapClusterRegions,
  storyMapDisplayLatLng,
  storyMapMajorityRegion,
  storyMapRegion,
  storyMapStopCanCluster,
  storyMapStopFromLocation,
  storyMapStopLatLngs,
  storyMapStopsInBibleOrder,
  storyMapTrueLatLng,
  storyMapUrlWithStopHash,
} from "@/lib/story-map";
import type { StoryMapBookSlug, StoryMapStop } from "@/data/story-map-stops";
import {
  trackMapLookAroundOpen,
  trackMapPinOpen,
  trackMapRealPlaceToggle,
  trackMapView,
} from "@/lib/analytics-traffic";
import { storyMapLookAroundAvailable } from "@/lib/story-map-look-around";
import { LookAroundContext } from "./LookAroundContext";

const LookAroundOverlay = dynamic(() => import("./LookAroundOverlay"), { ssr: false });

type LeafletModule = typeof import("leaflet");

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isPortraitStack() {
  return window.matchMedia(STORY_MAP_PORTRAIT_QUERY).matches;
}

function isShortLandscape() {
  return window.matchMedia(STORY_MAP_LANDSCAPE_QUERY).matches;
}

function isFramedMap() {
  return isPortraitStack() || isShortLandscape();
}

function loadLeafletCss() {
  const existing = document.querySelector('link[data-story-map-leaflet="true"]');
  if (existing) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/map/leaflet.css";
    link.dataset.storyMapLeaflet = "true";
    link.onload = () => resolve();
    link.onerror = () => reject(new Error("Could not load map styles"));
    document.head.appendChild(link);
  });
}

function hideAskAngel() {
  for (const id of ["ask-angel-btn", "ask-angel-panel", "ask-angel-overlay"]) {
    const node = document.getElementById(id);
    if (node) node.setAttribute("hidden", "");
  }
}

function writeStopHash(stop: StoryMapStop | null) {
  const next = storyMapUrlWithStopHash(window.location.pathname, window.location.search, stop);
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === next) return;
  window.history.replaceState(window.history.state, "", next);
}

const PIN_RADIUS = STORY_MAP_PIN_SIZE / 2;
const PIN_GAP = 10;
const PIN_SEPARATION = 52;
const MAP_ZOOM_FLOOR = 4;
const START_CARD_SEEN_KEY = "story-map-start-seen";

let cachedChrome: { map: LeafletMap; rects: PinBox[] } | null = null;

function measureChromeRects(map: LeafletMap) {
  const mapBox = map.getContainer().getBoundingClientRect();
  const selectors = [
    ".story-map-title-card",
    ".story-map-home",
    ".story-map-hint",
    ".story-map-fit",
    ".story-map-tool",
    ".story-map-credits-map",
    ".story-map-card",
  ];
  return selectors.flatMap((selector) =>
    [...document.querySelectorAll(selector)].flatMap((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      const box = {
        left: rect.left - mapBox.left,
        top: rect.top - mapBox.top,
        right: rect.right - mapBox.left,
        bottom: rect.bottom - mapBox.top,
      };
      if (box.right < 0 || box.bottom < 0 || box.left > mapBox.width || box.top > mapBox.height) return [];
      return [box];
    }),
  );
}

function chromeRects(map: LeafletMap) {
  if (cachedChrome?.map === map) return cachedChrome.rects;
  return measureChromeRects(map);
}

function pinIsClear(point: { x: number; y: number }, map: LeafletMap) {
  const size = map.getSize();
  const pin = {
    left: point.x - PIN_RADIUS,
    top: point.y - PIN_RADIUS,
    right: point.x + PIN_RADIUS,
    bottom: point.y + PIN_RADIUS,
  };
  if (pin.left < 4 || pin.top < 4 || pin.right > size.x - 4 || pin.bottom > size.y - 4) return false;
  return !chromeRects(map).some(
    (box) => pin.left < box.right + 4 && pin.right > box.left - 4 && pin.top < box.bottom + 4 && pin.bottom > box.top - 4,
  );
}

function stopsAreClear(
  map: LeafletMap,
  stops: readonly StoryMapStop[],
  markers?: Map<StoryMapBookSlug, LeafletMarker>,
) {
  return stops.every((stop) => {
    const marker = markers?.get(stop.slug);
    const display = storyMapDisplayLatLng(stop);
    const latLng = marker ? marker.getLatLng() : { lat: display[0], lng: display[1] };
    return pinIsClear(map.latLngToContainerPoint(latLng), map);
  });
}

function panMapBy(map: LeafletMap, dx: number, dy: number) {
  const size = map.getSize();
  const target = map.containerPointToLatLng([size.x / 2 + dx, size.y / 2 + dy]);
  map.setView(target, map.getZoom(), { animate: false });
}

function panStopsClearOfChrome(
  map: LeafletMap,
  stops: readonly StoryMapStop[],
  markers?: Map<StoryMapBookSlug, LeafletMarker>,
) {
  if (stopsAreClear(map, stops, markers)) return true;
  const start = map.getCenter();
  const zoom = map.getZoom();
  const steps = [-180, -140, -100, -60, -30, 0, 30, 60, 100, 140, 180];
  for (const dx of steps) {
    for (const dy of steps) {
      map.setView(start, zoom, { animate: false });
      panMapBy(map, dx, dy);
      if (stopsAreClear(map, stops, markers)) return true;
    }
  }
  map.setView(start, zoom, { animate: false });
  return false;
}

function ensurePinsInView(map: LeafletMap, stops: readonly StoryMapStop[]) {
  const pad = 12;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const size = map.getSize();
    let minLeft = Number.POSITIVE_INFINITY;
    let minTop = Number.POSITIVE_INFINITY;
    let maxRight = Number.NEGATIVE_INFINITY;
    let maxBottom = Number.NEGATIVE_INFINITY;
    for (const stop of stops) {
      const point = map.latLngToContainerPoint(storyMapDisplayLatLng(stop));
      const box = pinBoxAt(stop, point.x, point.y);
      minLeft = Math.min(minLeft, box.left);
      minTop = Math.min(minTop, box.top);
      maxRight = Math.max(maxRight, box.right);
      maxBottom = Math.max(maxBottom, box.bottom);
    }
    for (const region of Object.values(STORY_MAP_REGIONS)) {
      if (!region.clusters) continue;
      const point = map.latLngToContainerPoint([region.latitude, region.longitude]);
      const half = 32;
      minLeft = Math.min(minLeft, point.x - half);
      minTop = Math.min(minTop, point.y - half);
      maxRight = Math.max(maxRight, point.x + half);
      maxBottom = Math.max(maxBottom, point.y + half);
    }
    let dx = 0;
    let dy = 0;
    if (minLeft < pad) dx = minLeft - pad;
    else if (maxRight > size.x - pad) dx = maxRight - (size.x - pad);
    if (minTop < pad) dy = minTop - pad;
    else if (maxBottom > size.y - pad) dy = maxBottom - (size.y - pad);
    if (dx === 0 && dy === 0) return;
    map.panBy([dx, dy], { animate: false });
  }
}

function paintedBoundsCoverViewport(map: LeafletMap) {
  const size = map.getSize();
  const northWest = map.latLngToContainerPoint([STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.west]);
  const southEast = map.latLngToContainerPoint([STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.east]);
  return southEast.x - northWest.x >= size.x - 1 && southEast.y - northWest.y >= size.y - 1;
}

function syncStoryMaxBounds(map: LeafletMap, leaflet: LeafletModule) {
  const mapBounds = leaflet.latLngBounds(
    [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
    [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
  );
  // When the painted bounds are smaller than the view, a hard max-bounds lock
  // recenters the map and leaves empty gutters. Keep the current view instead.
  map.setMaxBounds(paintedBoundsCoverViewport(map) ? mapBounds : map.getBounds());
}

function tileLayerBox(map: LeafletMap) {
  const mapBox = map.getContainer().getBoundingClientRect();
  const tiles = [...map.getContainer().querySelectorAll("img.leaflet-tile")];
  if (tiles.length === 0) return null;
  const rects = tiles.map((tile) => tile.getBoundingClientRect());
  return {
    left: Math.min(...rects.map((rect) => rect.left)) - mapBox.left,
    right: Math.max(...rects.map((rect) => rect.right)) - mapBox.left,
    top: Math.min(...rects.map((rect) => rect.top)) - mapBox.top,
    bottom: Math.max(...rects.map((rect) => rect.bottom)) - mapBox.top,
  };
}

function panBoxToCoverViewport(
  map: LeafletMap,
  stops: readonly StoryMapStop[],
  box: { left: number; right: number; top: number; bottom: number },
) {
  const size = map.getSize();
  let dx = 0;
  let dy = 0;
  if (box.left > 1) dx = box.left;
  else if (box.right < size.x - 1) dx = box.right - size.x;
  if (box.top > 1) dy = box.top;
  else if (box.bottom < size.y - 1) dy = box.bottom - size.y;
  if (dx === 0 && dy === 0) return true;
  const before = map.getCenter();
  panMapBy(map, dx, dy);
  if (!stopsAreClear(map, stops)) {
    map.setView(before, map.getZoom(), { animate: false });
    return false;
  }
  return true;
}

function panPaintedMapToCoverViewport(map: LeafletMap, stops: readonly StoryMapStop[]) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const northWest = map.latLngToContainerPoint([STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.west]);
    const southEast = map.latLngToContainerPoint([STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.east]);
    const covered = panBoxToCoverViewport(map, stops, {
      left: northWest.x,
      right: southEast.x,
      top: northWest.y,
      bottom: southEast.y,
    });
    if (!covered) return;
    const nextNorthWest = map.latLngToContainerPoint([STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.west]);
    const nextSouthEast = map.latLngToContainerPoint([STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.east]);
    const size = map.getSize();
    if (nextNorthWest.x <= 1 && nextNorthWest.y <= 1 && nextSouthEast.x >= size.x - 1 && nextSouthEast.y >= size.y - 1) {
      return;
    }
  }
}

function panTilesToCoverViewport(map: LeafletMap, stops: readonly StoryMapStop[]) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const box = tileLayerBox(map);
    if (!box) return;
    if (!panBoxToCoverViewport(map, stops, box)) return;
    const next = tileLayerBox(map);
    const size = map.getSize();
    if (next && next.left <= 1 && next.top <= 1 && next.right >= size.x - 1 && next.bottom >= size.y - 1) return;
  }
}

function fitStopBounds(map: LeafletMap, leaflet: LeafletModule, stops: readonly StoryMapStop[]) {
  const bounds = leaflet.latLngBounds(storyMapStopLatLngs(stops));
  const pad = PIN_RADIUS + PIN_GAP;
  map.fitBounds(bounds, {
    paddingTopLeft: [pad, pad],
    paddingBottomRight: [pad, pad],
    animate: false,
    maxZoom: STORY_MAP_TILES.maxZoom,
  });
  return bounds;
}

function startCardSeen() {
  try {
    return window.sessionStorage.getItem(START_CARD_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markStartCardSeen() {
  try {
    window.sessionStorage.setItem(START_CARD_SEEN_KEY, "1");
  } catch {
    // Private mode can block session storage. The card can show again.
  }
}

type ClusterGroup = {
  members: Array<{ stop: StoryMapStop; x: number; y: number }>;
  marker: LeafletMarker;
  anchor: { x: number; y: number };
};

type ClusterRecord = {
  markers: LeafletMarker[];
  lines: { remove: () => void }[];
  groups: ClusterGroup[];
};

const clusterRecords = new WeakMap<LeafletMap, ClusterRecord>();
let spiderfyMembers: string | null = null;
let activePinSlug: StoryMapBookSlug | null = null;
let openingZoom = 0;

function clearClusters(map: LeafletMap) {
  const record = clusterRecords.get(map);
  if (!record) return;
  for (const marker of record.markers) marker.remove();
  for (const line of record.lines) line.remove();
  clusterRecords.set(map, { markers: [], lines: [], groups: [] });
}

function setMarkerShown(marker: LeafletMarker | undefined, shown: boolean) {
  const el = marker?.getElement();
  if (!el) return;
  el.style.opacity = shown ? "1" : "0";
  el.style.pointerEvents = shown ? "auto" : "none";
}

type PinBox = { left: number; top: number; right: number; bottom: number };

function clusterSizePx() {
  if (typeof window === "undefined") return 64;
  if (window.matchMedia(STORY_MAP_PORTRAIT_QUERY).matches) return 52;
  if (window.matchMedia(STORY_MAP_LANDSCAPE_QUERY).matches) return 56;
  return 64;
}

function clusterAccessibleName(group: Array<{ stop: StoryMapStop }>) {
  const regions = storyMapClusterRegions(group);
  return regions.length > 0 ? storyMapClusterName(group.length, regions) : `${group.length} stories in this map`;
}

function clusterAnchorPoint(map: LeafletMap, members: Array<{ stop: StoryMapStop; x: number; y: number }>) {
  const region = storyMapMajorityRegion(members);
  if (!region) {
    return {
      x: members.reduce((sum, item) => sum + item.x, 0) / members.length,
      y: members.reduce((sum, item) => sum + item.y, 0) / members.length,
    };
  }
  const point = map.latLngToContainerPoint([region.latitude, region.longitude]);
  const size = map.getSize();
  const half = clusterSizePx() / 2 + 4;
  return {
    x: Math.min(size.x - half, Math.max(half, point.x)),
    y: Math.min(size.y - half, Math.max(half, point.y)),
  };
}

function pinAnchor(stop: StoryMapStop, pinSize = STORY_MAP_PIN_SIZE) {
  return stop.displayLon != null
    ? { width: 196, height: 64, anchorX: 188, anchorY: 32 }
    : { width: pinSize, height: pinSize, anchorX: pinSize / 2, anchorY: pinSize / 2 };
}

function markerPinSize(marker: LeafletMarker | undefined, stop: StoryMapStop) {
  if (stop.displayLon != null) return 64;
  const raw = marker?.getElement()?.querySelector(".story-map-pin")?.getAttribute("data-pin-size");
  const parsed = raw ? Number(raw) : STORY_MAP_PIN_SIZE;
  return Number.isFinite(parsed) ? parsed : STORY_MAP_PIN_SIZE;
}

function pinBoxAt(stop: StoryMapStop, x: number, y: number, pinSize = STORY_MAP_PIN_SIZE): PinBox {
  const anchor = pinAnchor(stop, pinSize);
  return {
    left: x - anchor.anchorX,
    top: y - anchor.anchorY,
    right: x - anchor.anchorX + anchor.width,
    bottom: y - anchor.anchorY + anchor.height,
  };
}

function boxesOverlap(a: PinBox, b: PinBox, gap = 8) {
  return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
}

function nudgeAnchorIntoView(
  stop: StoryMapStop,
  x: number,
  y: number,
  size: { x: number; y: number },
  pinSize = STORY_MAP_PIN_SIZE,
) {
  const anchor = pinAnchor(stop, pinSize);
  const pad = 4;
  const edgePad = stop.displayLon != null ? 6 : pad;
  const minX = anchor.anchorX + edgePad;
  const maxX = size.x - (anchor.width - anchor.anchorX) - edgePad;
  const minY = anchor.anchorY + edgePad;
  const maxY = size.y - (anchor.height - anchor.anchorY) - edgePad;
  return {
    x: Math.min(maxX, Math.max(minX, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  };
}

function avoidChrome(stop: StoryMapStop, x: number, y: number, map: LeafletMap, pinSize = STORY_MAP_PIN_SIZE) {
  const size = map.getSize();
  let next = nudgeAnchorIntoView(stop, x, y, size, pinSize);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const box = pinBoxAt(stop, next.x, next.y, pinSize);
    const hit = chromeRects(map).find(
      (chrome) => box.left < chrome.right + 4 && box.right > chrome.left - 4 && box.top < chrome.bottom + 4 && box.bottom > chrome.top - 4,
    );
    if (!hit) return next;
    const anchor = pinAnchor(stop, pinSize);
    const down = hit.bottom + 6 + anchor.anchorY;
    const right = hit.right + 6 + anchor.anchorX;
    const left = hit.left - 6 - (anchor.width - anchor.anchorX);
    const up = hit.top - 6 - (anchor.height - anchor.anchorY);
    if (right <= size.x - (anchor.width - anchor.anchorX) - 4) next = nudgeAnchorIntoView(stop, right, next.y, size, pinSize);
    else if (down <= size.y - (anchor.height - anchor.anchorY) - 4) next = nudgeAnchorIntoView(stop, next.x, down, size, pinSize);
    else if (left >= anchor.anchorX + 4) next = nudgeAnchorIntoView(stop, left, next.y, size, pinSize);
    else next = nudgeAnchorIntoView(stop, next.x, up, size, pinSize);
  }
  return next;
}

function boxHitsChrome(box: PinBox, map: LeafletMap) {
  return chromeRects(map).some(
    (chrome) => box.left < chrome.right + 4 && box.right > chrome.left - 4 && box.top < chrome.bottom + 4 && box.bottom > chrome.top - 4,
  );
}

function truePinPoint(map: LeafletMap, stop: StoryMapStop) {
  const point = map.latLngToContainerPoint(storyMapDisplayLatLng(stop));
  return { x: point.x, y: point.y };
}

function capPinNudge(map: LeafletMap, stop: StoryMapStop, x: number, y: number) {
  if (stop.displayLon != null) return { x, y };
  const truth = truePinPoint(map, stop);
  const dx = x - truth.x;
  const dy = y - truth.y;
  const drift = Math.hypot(dx, dy);
  if (drift <= STORY_MAP_PIN_NUDGE_PX) return { x, y };
  return {
    x: truth.x + (dx / drift) * STORY_MAP_PIN_NUDGE_PX,
    y: truth.y + (dy / drift) * STORY_MAP_PIN_NUDGE_PX,
  };
}

const SPIDERFY_SEP = 76;

function ringRadius(count: number, separation: number) {
  if (count <= 1) return 0;
  return separation / (2 * Math.sin(Math.PI / count));
}

function ringPoints(count: number, center: { x: number; y: number }, separation: number) {
  const points: Array<{ x: number; y: number }> = [];
  let placed = 0;
  let ring = 0;
  let previousRadius = 0;
  while (placed < count) {
    const remaining = count - placed;
    const ringSize = Math.min(remaining, ring === 0 ? 8 : 8 + ring * 4);
    const radius = Math.max(ringRadius(ringSize, separation), previousRadius + separation);
    for (let index = 0; index < ringSize; index += 1) {
      const angle = (Math.PI * 2 * index) / ringSize - Math.PI / 2;
      points.push({
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
      });
    }
    placed += ringSize;
    previousRadius = radius;
    ring += 1;
  }
  return points;
}

function pointsFitMap(points: Array<{ x: number; y: number }>, size: { x: number; y: number }, pinSize: number) {
  const pad = pinSize / 2 + 4;
  return points.every((point) => point.x >= pad && point.y >= pad && point.x <= size.x - pad && point.y <= size.y - pad);
}

function gridPoints(count: number, size: { x: number; y: number }, pinSize: number) {
  const gap = 6;
  const cell = pinSize + gap;
  const left = 76;
  const top = 8;
  const cols = Math.max(1, Math.floor((size.x - left - 8) / cell));
  const rows = Math.ceil(count / cols);
  const gridWidth = cols * cell - gap;
  const gridHeight = rows * cell - gap;
  const originX = Math.max(left, (size.x - gridWidth) / 2) + pinSize / 2;
  const originY = Math.max(top, (size.y - gridHeight) / 2) + pinSize / 2;
  return Array.from({ length: count }, (_, index) => ({
    x: originX + (index % cols) * cell,
    y: originY + Math.floor(index / cols) * cell,
  }));
}

function spiderfyLayout(
  count: number,
  center: { x: number; y: number },
  size: { x: number; y: number },
) {
  const rings = ringPoints(count, center, SPIDERFY_SEP);
  if (pointsFitMap(rings, size, STORY_MAP_PIN_SIZE)) {
    return { points: rings, pinSize: STORY_MAP_PIN_SIZE };
  }
  for (const pinSize of [64, 56, 52, 48]) {
    const points = gridPoints(count, size, pinSize);
    if (pointsFitMap(points, size, pinSize)) return { points, pinSize };
  }
  return { points: gridPoints(count, size, 48), pinSize: 48 };
}

function clusterBoxAt(x: number, y: number): PinBox {
  const half = clusterSizePx() / 2;
  return { left: x - half, top: y - half, right: x + half, bottom: y + half };
}

function spiderfyFreeLayout(
  count: number,
  center: { x: number; y: number },
  size: { x: number; y: number },
  occupied: PinBox[],
  map: LeafletMap,
) {
  for (const pinSize of [STORY_MAP_PIN_SIZE, 56, 52, 48, 44]) {
    for (const gap of [8, 4, 2]) {
      const slots: Array<{ x: number; y: number }> = [];
      const step = pinSize + gap;
      const pad = pinSize / 2 + 4;
      for (let y = pad; y <= size.y - pad; y += step) {
        for (let x = pad; x <= size.x - pad; x += step) {
          const box = { left: x - pinSize / 2, top: y - pinSize / 2, right: x + pinSize / 2, bottom: y + pinSize / 2 };
          if (occupied.some((other) => boxesOverlap(box, other, 2))) continue;
          if (boxHitsChrome(box, map)) continue;
          slots.push({ x, y });
        }
      }
      if (slots.length < count) continue;
      slots.sort((a, b) => Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y));
      return { points: slots.slice(0, count), pinSize };
    }
    const fine: Array<{ x: number; y: number }> = [];
    const pad = pinSize / 2 + 4;
    for (let y = pad; y <= size.y - pad; y += 4) {
      for (let x = pad; x <= size.x - pad; x += 4) {
        const box = { left: x - pinSize / 2, top: y - pinSize / 2, right: x + pinSize / 2, bottom: y + pinSize / 2 };
        if (occupied.some((other) => boxesOverlap(box, other, 2))) continue;
        if (boxHitsChrome(box, map)) continue;
        if (fine.some((slot) => Math.hypot(slot.x - x, slot.y - y) < pinSize + 2)) continue;
        fine.push({ x, y });
      }
    }
    if (fine.length >= count) {
      fine.sort((a, b) => Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y));
      return { points: fine.slice(0, count), pinSize };
    }
  }
  return spiderfyLayout(count, center, size);
}

function addClusterMarker(
  map: LeafletMap,
  leaflet: LeafletModule,
  record: ClusterRecord,
  members: Array<{ stop: StoryMapStop; x: number; y: number }>,
) {
  const key = members.map((item) => item.stop.slug).sort().join("|");
  const region = storyMapMajorityRegion(members);
  const regionIds = storyMapClusterRegions(members).map((item) => item.id).join("+");
  const anchor = clusterAnchorPoint(map, members);
  const clusterStop = { displayLon: undefined } as StoryMapStop;
  const nudgedRaw = avoidChrome(clusterStop, anchor.x, anchor.y, map);
  const drift = Math.hypot(nudgedRaw.x - anchor.x, nudgedRaw.y - anchor.y);
  const atOpening = openingZoom > 0 && Math.abs(map.getZoom() - openingZoom) < 0.15;
  const nudged =
    !atOpening || drift <= 56
      ? nudgedRaw
      : {
          x: anchor.x + ((nudgedRaw.x - anchor.x) / drift) * 56,
          y: anchor.y + ((nudgedRaw.y - anchor.y) / drift) * 56,
        };
  const faces = members.slice(0, 3).map((item) => {
    const images = pinImageSet(item.stop.slug);
    return `<img src="${images.src}" alt="" width="36" height="36" decoding="async">`;
  }).join("");
  const label = clusterAccessibleName(members);
  const clusterSize = clusterSizePx();
  const icon = leaflet.divIcon({
    className: "story-map-cluster-wrap",
    iconSize: [clusterSize, clusterSize],
    iconAnchor: [clusterSize / 2, clusterSize / 2],
    html: `<button type="button" class="story-map-cluster" data-cluster="${key}" data-region="${regionIds}" data-anchor-lat="${region?.latitude ?? ""}" data-anchor-lng="${region?.longitude ?? ""}" aria-label="${label}"><span class="story-map-cluster-faces">${faces}</span><span class="story-map-cluster-count">${members.length}</span></button>`,
  });
  const marker = leaflet.marker(map.containerPointToLatLng([nudged.x, nudged.y]), { icon, keyboard: false });
  marker.addTo(map);
  record.markers.push(marker);
  record.groups.push({ members, marker, anchor });
  return marker;
}

function pinFaceHtml(stop: StoryMapStop) {
  const images = pinImageSet(stop.slug);
  return `<span class="story-map-pin-face"><picture><source type="image/avif" srcset="${images.avifSrcSet}" sizes="60px"><img src="${images.src}" srcset="${images.srcSet}" sizes="60px" alt="" width="60" height="60" decoding="async"></picture></span>`;
}

function pinIcon(leaflet: LeafletModule, stop: StoryMapStop, pinSize = STORY_MAP_PIN_SIZE) {
  const signpost = stop.displayLon != null;
  const compact = !signpost && pinSize < STORY_MAP_PIN_SIZE;
  const face = pinFaceHtml(stop);
  return leaflet.divIcon({
    className: signpost ? "story-map-pin-wrap is-signpost" : compact ? "story-map-pin-wrap is-compact" : "story-map-pin-wrap",
    iconSize: signpost ? [196, 64] : [pinSize, pinSize],
    iconAnchor: signpost ? [188, 32] : [pinSize / 2, pinSize / 2],
    html: signpost
      ? `<button type="button" class="story-map-pin is-signpost" data-slug="${stop.slug}" data-region="esther" aria-label="${stop.pinAlt}" aria-expanded="false"><span class="story-map-signpost-label">Shushan is this way</span>${face}<span class="story-map-signpost-arrow" aria-hidden="true"></span></button>`
      : `<button type="button" class="story-map-pin${compact ? " is-compact" : ""}" data-slug="${stop.slug}" data-region="${storyMapRegion(stop)?.id ?? ""}" data-lat="${stop.latitude}" data-lng="${stop.longitude}" data-pin-size="${pinSize}" aria-label="${stop.pinAlt}" aria-expanded="false">${face}</button>`,
  });
}

function syncPinSize(marker: LeafletMarker, leaflet: LeafletModule | null, stop: StoryMapStop, pinSize: number) {
  if (!leaflet || stop.displayLon != null) return;
  const current = marker.getElement()?.querySelector(".story-map-pin")?.getAttribute("data-pin-size");
  if (current === String(pinSize) || (!current && pinSize === STORY_MAP_PIN_SIZE)) return;
  marker.setIcon(pinIcon(leaflet, stop, pinSize));
  const wrap = marker.getElement();
  if (wrap) wrap.style.setProperty("--pin-size", `${pinSize}px`);
}

function placeStoryPins(
  map: LeafletMap,
  stops: readonly StoryMapStop[],
  markers: Map<StoryMapBookSlug, LeafletMarker>,
  leaflet: LeafletModule | null,
) {
  const size = map.getSize();
  cachedChrome = { map, rects: measureChromeRects(map) };
  clearClusters(map);

  const points = stops.map((stop) => {
    const point = map.latLngToContainerPoint(storyMapDisplayLatLng(stop));
    // Cluster from the painted coordinates. Edge nudges happen after grouping
    // so a cropped pin cannot pull a distant story into another region.
    const box = pinBoxAt(stop, point.x, point.y);
    return { stop, x: point.x, y: point.y, box, onScreen: true };
  });

  // Cluster from the painted coordinates. Chrome nudges happen after grouping
  // so a title card or zoom button cannot pull distant stories into one pile.
  const visible = points;
  const activeItem = visible.find((item) => item.stop.slug === activePinSlug) ?? null;
  // Esther's signpost stays separate. It sits on the east edge and is wider than a pin.
  const clusterable = visible.filter(
    (item) => item.stop.slug !== activePinSlug && storyMapStopCanCluster(item.stop),
  );
  const parent = clusterable.map((_, index) => index);
  const find = (index: number): number => (parent[index] === index ? index : (parent[index] = find(parent[index])));
  const clusterReach = clusterSizePx() + 12;
  for (let i = 0; i < clusterable.length; i += 1) {
    for (let j = i + 1; j < clusterable.length; j += 1) {
      if (storyMapRegion(clusterable[i].stop)?.id !== storyMapRegion(clusterable[j].stop)?.id) continue;
      const close = Math.hypot(clusterable[i].x - clusterable[j].x, clusterable[i].y - clusterable[j].y) <= clusterReach;
      if (close || boxesOverlap(clusterable[i].box, clusterable[j].box, 12)) {
        parent[find(i)] = find(j);
      }
    }
  }

  const groups = new Map<number, typeof clusterable>();
  clusterable.forEach((point, index) => {
    const root = find(index);
    const group = groups.get(root) ?? [];
    group.push(point);
    groups.set(root, group);
  });

  const record: ClusterRecord = { markers: [], lines: [], groups: [] };
  clusterRecords.set(map, record);

  const spiderfy = spiderfyMembers;
  let spiderfyGroup: typeof clusterable | null = null;
  for (const group of groups.values()) {
    const key = group.map((item) => item.stop.slug).sort().join("|");
    const shouldSpiderfy = group.length > 1 && spiderfy === key;
    if (shouldSpiderfy) {
      spiderfyGroup = group;
      continue;
    }
    if (group.length === 1) {
      const item = group[0];
      const marker = markers.get(item.stop.slug);
      if (!marker) continue;
      syncPinSize(marker, leaflet, item.stop, STORY_MAP_PIN_SIZE);
      const clear = avoidChrome(item.stop, item.x, item.y, map);
      const placed = capPinNudge(map, item.stop, clear.x, clear.y);
      marker.setLatLng(map.containerPointToLatLng([placed.x, placed.y]));
      setMarkerShown(marker, true);
      continue;
    }

    for (const item of group) {
      const marker = markers.get(item.stop.slug);
      if (marker) syncPinSize(marker, leaflet, item.stop, STORY_MAP_PIN_SIZE);
      setMarkerShown(marker, false);
    }
    if (leaflet) addClusterMarker(map, leaflet, record, group);
  }

  for (const item of visible) {
    if (item.stop.displayLon == null || item.stop.slug === activePinSlug) continue;
    const marker = markers.get(item.stop.slug);
    if (!marker) continue;
    const placed = avoidChrome(item.stop, item.x, item.y, map);
    marker.setLatLng(map.containerPointToLatLng([placed.x, placed.y]));
    setMarkerShown(marker, true);
  }

  if (activeItem) {
    const marker = markers.get(activeItem.stop.slug);
    if (marker) {
      syncPinSize(marker, leaflet, activeItem.stop, STORY_MAP_PIN_SIZE);
      const placed = avoidChrome(activeItem.stop, activeItem.x, activeItem.y, map);
      marker.setLatLng(map.containerPointToLatLng([placed.x, placed.y]));
      setMarkerShown(marker, true);
    }
  }

  const occupiedBoxes = () => {
    const boxes: PinBox[] = [];
    for (const stop of stops) {
      const marker = markers.get(stop.slug);
      const wrap = marker?.getElement();
      if (!marker || !wrap || wrap.style.opacity === "0") continue;
      const point = map.latLngToContainerPoint(marker.getLatLng());
      boxes.push(pinBoxAt(stop, point.x, point.y, markerPinSize(marker, stop)));
    }
    for (const cluster of record.markers) {
      const point = map.latLngToContainerPoint(cluster.getLatLng());
      boxes.push(clusterBoxAt(point.x, point.y));
    }
    return boxes;
  };

  const estherStop = stops.find((stop) => stop.slug === "esther-the-brave-queen");
  const estherMarker = markers.get("esther-the-brave-queen");
  if (estherStop && estherMarker && estherMarker.getElement()?.style.opacity !== "0") {
    const point = map.latLngToContainerPoint(estherMarker.getLatLng());
    const padded = nudgeAnchorIntoView(estherStop, point.x, point.y, size);
    const clear = avoidChrome(estherStop, padded.x, padded.y, map);
    estherMarker.setLatLng(map.containerPointToLatLng([clear.x, clear.y]));
  }

  if (spiderfyGroup && leaflet) {
    const clearClusters = () => {
      for (const cluster of record.markers) {
        const point = map.latLngToContainerPoint(cluster.getLatLng());
        const occupied = occupiedBoxes().filter((box) => {
          const clusterBox = clusterBoxAt(point.x, point.y);
          return !(
            Math.abs(box.left - clusterBox.left) < 1 &&
            Math.abs(box.top - clusterBox.top) < 1
          );
        });
        if (!occupied.some((box) => boxesOverlap(clusterBoxAt(point.x, point.y), box, 4))) continue;
        const half = clusterSizePx() / 2;
        const slots: Array<{ x: number; y: number }> = [];
        for (let y = half + 4; y <= size.y - half - 4; y += 8) {
          for (let x = half + 4; x <= size.x - half - 4; x += 8) {
            const box = clusterBoxAt(x, y);
            if (occupied.some((other) => boxesOverlap(box, other, 4))) continue;
            if (boxHitsChrome(box, map)) continue;
            slots.push({ x, y });
          }
        }
        slots.sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
        if (slots[0]) cluster.setLatLng(map.containerPointToLatLng([slots[0].x, slots[0].y]));
      }
    };
    clearClusters();
    const center = {
      x: spiderfyGroup.reduce((sum, item) => sum + item.x, 0) / spiderfyGroup.length,
      y: spiderfyGroup.reduce((sum, item) => sum + item.y, 0) / spiderfyGroup.length,
    };
    const spread = spiderfyFreeLayout(spiderfyGroup.length, center, size, occupiedBoxes(), map);
    spiderfyGroup.forEach((item, index) => {
      const marker = markers.get(item.stop.slug);
      if (!marker) return;
      syncPinSize(marker, leaflet, item.stop, spread.pinSize);
      const raw = spread.points[index] ?? { x: item.x, y: item.y };
      marker.setLatLng(map.containerPointToLatLng([raw.x, raw.y]));
      const line = leaflet.polyline(
        [map.containerPointToLatLng([center.x, center.y]), marker.getLatLng()],
        { color: "#d97757", weight: 2, opacity: 0.8, interactive: false },
      );
      line.addTo(map);
      record.lines.push(line);
      setMarkerShown(marker, true);
    });
  }

  if (!spiderfyGroup && leaflet) {
    let absorbed = true;
    while (absorbed) {
      absorbed = false;
      for (const stop of stops) {
        if (!storyMapStopCanCluster(stop) || stop.slug === activePinSlug) continue;
        const marker = markers.get(stop.slug);
        const wrap = marker?.getElement();
        if (!marker || !wrap || wrap.style.opacity === "0") continue;
        const point = map.latLngToContainerPoint(marker.getLatLng());
        const pinBox = pinBoxAt(stop, point.x, point.y, markerPinSize(marker, stop));
        const hit = record.groups.find((group) => {
          if (storyMapRegion(group.members[0].stop)?.id !== storyMapRegion(stop)?.id) return false;
          const clusterPoint = map.latLngToContainerPoint(group.marker.getLatLng());
          return boxesOverlap(pinBox, clusterBoxAt(clusterPoint.x, clusterPoint.y), 8);
        });
        if (!hit) continue;
        const memberPoint = points.find((item) => item.stop.slug === stop.slug);
        hit.members.push({
          stop,
          x: memberPoint?.x ?? point.x,
          y: memberPoint?.y ?? point.y,
        });
        setMarkerShown(marker, false);
        hit.marker.remove();
        record.markers = record.markers.filter((item) => item !== hit.marker);
        record.groups = record.groups.filter((group) => group !== hit);
        addClusterMarker(map, leaflet, record, hit.members);
        absorbed = true;
        break;
      }
    }
  }

  const clusterStop = { displayLon: undefined } as StoryMapStop;
  const collectTargets = () => [
    ...stops.flatMap((stop) => {
      const marker = markers.get(stop.slug);
      const wrap = marker?.getElement();
      if (!marker || !wrap || wrap.style.opacity === "0") return [];
      const point = map.latLngToContainerPoint(marker.getLatLng());
      return [{
        stop,
        marker,
        x: point.x,
        y: point.y,
        cluster: false,
        pinSize: markerPinSize(marker, stop),
        spider: Boolean(spiderfyGroup?.some((item) => item.stop.slug === stop.slug)),
      }];
    }),
    ...record.markers.map((marker) => {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      return { stop: clusterStop, marker, x: point.x, y: point.y, cluster: true, pinSize: clusterSizePx(), spider: false };
    }),
  ];
  const boxOf = (target: ReturnType<typeof collectTargets>[number]) =>
    target.cluster ? clusterBoxAt(target.x, target.y) : pinBoxAt(target.stop, target.x, target.y, target.pinSize);

  if (!spiderfyGroup) {
    const atOpening = openingZoom > 0 && Math.abs(map.getZoom() - openingZoom) < 0.15;
    const anchorFor = (marker: LeafletMarker) =>
      record.groups.find((group) => group.marker === marker)?.anchor ?? null;
    const clampCluster = (marker: LeafletMarker, x: number, y: number) => {
      if (!atOpening) return { x, y };
      if (boxHitsChrome(clusterBoxAt(x, y), map)) return { x, y };
      const anchor = anchorFor(marker);
      if (!anchor) return { x, y };
      const dx = x - anchor.x;
      const dy = y - anchor.y;
      const drift = Math.hypot(dx, dy);
      if (drift <= 56) return { x, y };
      const clamped = {
        x: anchor.x + (dx / drift) * 56,
        y: anchor.y + (dy / drift) * 56,
      };
      return boxHitsChrome(clusterBoxAt(clamped.x, clamped.y), map) ? { x, y } : clamped;
    };
    if (!atOpening) {
      for (const group of record.groups) {
        const point = map.latLngToContainerPoint(group.marker.getLatLng());
        const nudged = avoidChrome({ displayLon: undefined } as StoryMapStop, point.x, point.y, map);
        group.marker.setLatLng(map.containerPointToLatLng([nudged.x, nudged.y]));
      }
    }
    for (let pass = 0; pass < 28; pass += 1) {
      const targets = collectTargets();
      let moved = false;
      for (let i = 0; i < targets.length; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          const a = boxOf(targets[i]);
          const b = boxOf(targets[j]);
          if (!boxesOverlap(a, b, 6)) continue;
          const left = targets[i];
          const right = targets[j];
          const mover =
            left.cluster && right.stop.displayLon != null
              ? right
              : right.cluster && left.stop.displayLon != null
                ? left
                : left.stop.displayLon != null
                  ? right
                  : right.stop.displayLon != null
                    ? left
                    : left.cluster && !right.cluster
                      ? right
                      : right.cluster && !left.cluster
                        ? left
                        : right;
          const other = mover === right ? left : right;
          let nextX = mover.x;
          let nextY = mover.y;
          if (atOpening && mover.cluster && other.stop.displayLon != null) {
            nextY = other.y < mover.y ? mover.y + 18 : mover.y - 18;
          } else {
            const dx = mover.x - other.x || 1;
            const dy = mover.y - other.y;
            const dist = Math.hypot(dx, dy) || 1;
            nextX += (dx / dist) * 12;
            nextY += (dy / dist) * 12;
          }
          const nudged = avoidChrome(mover.stop, nextX, nextY, map, mover.pinSize);
          const capped = mover.cluster
            ? clampCluster(mover.marker, nudged.x, nudged.y)
            : capPinNudge(map, mover.stop, nudged.x, nudged.y);
          const cappedBox = mover.cluster
            ? clusterBoxAt(capped.x, capped.y)
            : pinBoxAt(mover.stop, capped.x, capped.y, mover.pinSize);
          const placed = boxHitsChrome(cappedBox, map) ? nudged : capped;
          mover.x = placed.x;
          mover.y = placed.y;
          mover.marker.setLatLng(map.containerPointToLatLng([mover.x, mover.y]));
          moved = true;
        }
      }
      if (!moved) break;
    }
  } else if (spiderfyGroup && leaflet) {
    let pinSize = markerPinSize(markers.get(spiderfyGroup[0].stop.slug), spiderfyGroup[0].stop);
    const overlapping = () => {
      const targets = collectTargets();
      for (let i = 0; i < targets.length; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          if (boxesOverlap(boxOf(targets[i]), boxOf(targets[j]), 1)) return true;
        }
      }
      return false;
    };
    if (overlapping() && pinSize > 44 && spiderfyGroup) {
      pinSize = 44;
      for (const item of spiderfyGroup) {
        const marker = markers.get(item.stop.slug);
        if (marker) syncPinSize(marker, leaflet, item.stop, 44);
      }
      const center = {
        x: spiderfyGroup.reduce((sum, item) => sum + item.x, 0) / spiderfyGroup.length,
        y: spiderfyGroup.reduce((sum, item) => sum + item.y, 0) / spiderfyGroup.length,
      };
      const spread = spiderfyFreeLayout(spiderfyGroup.length, center, size, occupiedBoxes(), map);
      spiderfyGroup.forEach((item, index) => {
        const marker = markers.get(item.stop.slug);
        if (!marker) return;
        const raw = spread.points[index] ?? { x: item.x, y: item.y };
        marker.setLatLng(map.containerPointToLatLng([raw.x, raw.y]));
      });
    }
    for (let pass = 0; pass < 40; pass += 1) {
      const targets = collectTargets();
      let pair: [(typeof targets)[number], (typeof targets)[number]] | null = null;
      for (let i = 0; i < targets.length && !pair; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          if (boxesOverlap(boxOf(targets[i]), boxOf(targets[j]), 1)) {
            pair = [targets[i], targets[j]];
            break;
          }
        }
      }
      if (!pair) break;
      const mover = pair[0].spider
        ? pair[0]
        : pair[1].spider
          ? pair[1]
          : pair[0].cluster
            ? pair[0]
            : pair[1].cluster
              ? pair[1]
              : pair[0].stop.displayLon != null
                ? pair[1]
                : pair[1].stop.displayLon != null
                  ? pair[0]
                  : pair[1];
      if (!mover || mover.stop.displayLon != null) break;
      const occupied = targets.filter((target) => target !== mover).map((target) => boxOf(target));
      const slots: Array<{ x: number; y: number }> = [];
      const moverSize = mover.cluster ? clusterSizePx() : mover.pinSize;
      const pad = moverSize / 2 + 4;
      for (let y = pad; y <= size.y - pad; y += 8) {
        for (let x = pad; x <= size.x - pad; x += 8) {
          const box = mover.cluster
            ? clusterBoxAt(x, y)
            : { left: x - moverSize / 2, top: y - moverSize / 2, right: x + moverSize / 2, bottom: y + moverSize / 2 };
          if (occupied.some((other) => boxesOverlap(box, other, 1))) continue;
          if (boxHitsChrome(box, map)) continue;
          slots.push({ x, y });
        }
      }
      slots.sort((a, b) => Math.hypot(a.x - mover.x, a.y - mover.y) - Math.hypot(b.x - mover.x, b.y - mover.y));
      const slot = slots[0];
      if (!slot) {
        const other = mover === pair[0] ? pair[1] : pair[0];
        const dx = mover.x - other.x || 1;
        const dy = mover.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nudged = avoidChrome(mover.stop, mover.x + (dx / dist) * 12, mover.y + (dy / dist) * 12, map, mover.pinSize);
        mover.marker.setLatLng(map.containerPointToLatLng([nudged.x, nudged.y]));
        continue;
      }
      mover.marker.setLatLng(map.containerPointToLatLng([slot.x, slot.y]));
    }
  }

  const atOpeningView = openingZoom > 0 && Math.abs(map.getZoom() - openingZoom) < 0.15;
  if (leaflet && spiderfyGroup) {
    let merged = true;
    while (merged) {
      merged = false;
      const pins = collectTargets().filter((target) => !target.cluster && storyMapStopCanCluster(target.stop) && !target.spider);
      for (let i = 0; i < pins.length && !merged; i += 1) {
        for (let j = i + 1; j < pins.length; j += 1) {
          if (storyMapRegion(pins[i].stop)?.id !== storyMapRegion(pins[j].stop)?.id) continue;
          if (!boxesOverlap(boxOf(pins[i]), boxOf(pins[j]), 4)) continue;
          setMarkerShown(pins[i].marker, false);
          setMarkerShown(pins[j].marker, false);
          addClusterMarker(map, leaflet, record, [
            { stop: pins[i].stop, x: pins[i].x, y: pins[i].y },
            { stop: pins[j].stop, x: pins[j].x, y: pins[j].y },
          ]);
          merged = true;
          break;
        }
      }
    }

    const stillCrowded = () => {
      const targets = collectTargets();
      if (targets.some((target) => boxHitsChrome(boxOf(target), map))) return true;
      for (let i = 0; i < targets.length; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          if (boxesOverlap(boxOf(targets[i]), boxOf(targets[j]), 1)) return true;
        }
      }
      return false;
    };
    if (spiderfyGroup && stillCrowded()) {
      for (const stop of stops) {
        if (stop.displayLon != null) continue;
        const marker = markers.get(stop.slug);
        const wrap = marker?.getElement();
        if (!marker || !wrap || wrap.style.opacity === "0") continue;
        syncPinSize(marker, leaflet, stop, 44);
      }
    }

    const findSlot = (mover: ReturnType<typeof collectTargets>[number], occupied: PinBox[], step: number, gap = 1) => {
      const moverSize = mover.cluster ? clusterSizePx() : mover.stop.displayLon != null ? 64 : mover.pinSize;
      const padX = mover.stop.displayLon != null ? 188 : moverSize / 2 + 4;
      const padY = moverSize / 2 + 4;
      const slots: Array<{ x: number; y: number }> = [];
      for (let y = padY; y <= size.y - padY; y += step) {
        for (let x = padX; x <= size.x - (mover.stop.displayLon != null ? 12 : padX); x += step) {
          const box = mover.cluster ? clusterBoxAt(x, y) : pinBoxAt(mover.stop, x, y, mover.pinSize);
          if (occupied.some((other) => boxesOverlap(box, other, gap))) continue;
          if (boxHitsChrome(box, map)) continue;
          slots.push({ x, y });
        }
      }
      slots.sort((a, b) => Math.hypot(a.x - mover.x, a.y - mover.y) - Math.hypot(b.x - mover.x, b.y - mover.y));
      return slots[0] ?? null;
    };

    for (let pass = 0; pass < 64; pass += 1) {
      const targets = collectTargets();
      const chromeHit = targets.find((target) => boxHitsChrome(boxOf(target), map));
      let pair: [(typeof targets)[number], (typeof targets)[number]] | null = null;
      for (let i = 0; i < targets.length && !pair; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          if (boxesOverlap(boxOf(targets[i]), boxOf(targets[j]), 1)) {
            pair = [targets[i], targets[j]];
            break;
          }
        }
      }
      if (!pair && !chromeHit) break;
      const mover = chromeHit && !pair
        ? chromeHit
        : pair![0].spider
          ? pair![0]
          : pair![1].spider
            ? pair![1]
            : pair![0].cluster && pair![1].stop.displayLon != null
              ? pair![1]
              : pair![1].cluster && pair![0].stop.displayLon != null
                ? pair![0]
                : pair![0].stop.displayLon != null
                  ? pair![1]
                  : pair![1].stop.displayLon != null
                    ? pair![0]
                    : pair![0].cluster
                      ? pair![0]
                      : pair![1].cluster
                        ? pair![1]
                        : pair![1];
      const occupied = targets.filter((target) => target !== mover).map((target) => boxOf(target));
      const slot = findSlot(mover, occupied, 8) ?? findSlot(mover, occupied, 4);
      if (!slot && pair) {
        const other = mover === pair[0] ? pair[1] : pair[0];
        const otherOccupied = targets.filter((target) => target !== other).map((target) => boxOf(target));
        const otherSlot = findSlot(other, otherOccupied, 8) ?? findSlot(other, otherOccupied, 4);
        if (!otherSlot) continue;
        other.marker.setLatLng(map.containerPointToLatLng([otherSlot.x, otherSlot.y]));
        continue;
      }
      if (!slot) continue;
      mover.marker.setLatLng(map.containerPointToLatLng([slot.x, slot.y]));
    }

    if (stillCrowded()) {
      const targets = collectTargets().sort((left, right) => {
        const rank = (target: (typeof left)) =>
          target.stop.displayLon != null ? 0 : target.cluster ? 1 : target.spider ? 3 : 2;
        return rank(left) - rank(right);
      });
      const placed: PinBox[] = [];
      for (const target of targets) {
        const current = boxOf(target);
        const clear =
          !boxHitsChrome(current, map) && !placed.some((other) => boxesOverlap(current, other, 1));
        if (clear) {
          placed.push(current);
          continue;
        }
        const slot = findSlot(target, placed, 4) ?? findSlot(target, placed, 2);
        if (!slot) {
          placed.push(current);
          continue;
        }
        target.marker.setLatLng(map.containerPointToLatLng([slot.x, slot.y]));
        target.x = slot.x;
        target.y = slot.y;
        placed.push(boxOf(target));
      }
    }

    for (let pass = 0; pass < 32 && stillCrowded(); pass += 1) {
      const targets = collectTargets();
      const crowded = targets.filter((target, index) =>
        boxHitsChrome(boxOf(target), map) ||
        targets.some((other, otherIndex) => otherIndex !== index && boxesOverlap(boxOf(target), boxOf(other), 0)),
      );
      if (crowded.length === 0) break;
      let moved = false;
      for (const mover of crowded) {
        const occupied = targets.filter((target) => target !== mover).map((target) => boxOf(target));
        const slot = findSlot(mover, occupied, 4) ?? findSlot(mover, occupied, 2) ?? findSlot(mover, occupied, 2, 0);
        if (slot) {
          mover.marker.setLatLng(map.containerPointToLatLng([slot.x, slot.y]));
          moved = true;
          break;
        }
        const offsets = [
          [28, 0], [-28, 0], [0, 28], [0, -28],
          [28, 28], [-28, 28], [28, -28], [-28, -28],
          [46, 0], [-46, 0], [0, 46], [0, -46],
        ];
        for (const [dx, dy] of offsets) {
          const next = avoidChrome(mover.stop, mover.x + dx, mover.y + dy, map, mover.pinSize);
          const box = mover.cluster ? clusterBoxAt(next.x, next.y) : pinBoxAt(mover.stop, next.x, next.y, mover.pinSize);
          if (occupied.some((other) => boxesOverlap(box, other, 0))) continue;
          if (boxHitsChrome(box, map)) continue;
          mover.marker.setLatLng(map.containerPointToLatLng([next.x, next.y]));
          moved = true;
          break;
        }
        if (moved) break;
      }
      if (!moved) break;
    }

    if (stillCrowded()) {
      const targets = collectTargets();
      const leftPad = 64;
      const bottomReserve = 72;
      let x = leftPad;
      let y = 8;
      let rowH = 0;
      const ordered = [
        ...targets.filter((target) => target.stop.displayLon == null && !target.cluster),
        ...targets.filter((target) => target.cluster),
      ];
      for (const target of ordered) {
        const width = target.cluster ? clusterSizePx() : target.pinSize;
        const height = width;
        if (x + width > size.x - 4) {
          x = leftPad;
          y += rowH + 2;
          rowH = 0;
        }
        if (y + height > size.y - bottomReserve) {
          x = leftPad;
          y = 8;
        }
        target.marker.setLatLng(map.containerPointToLatLng([x + width / 2, y + height / 2]));
        x += width + 2;
        rowH = Math.max(rowH, height);
      }
      const esther = targets.find((target) => target.stop.displayLon != null);
      if (esther) {
        esther.marker.setLatLng(map.containerPointToLatLng([size.x - 12 - (196 - 188), size.y - 42]));
      }
    }

    if (spiderfyGroup) {
      for (const line of record.lines) line.remove();
      record.lines = [];
      const center = {
        x: spiderfyGroup.reduce((sum, item) => sum + item.x, 0) / spiderfyGroup.length,
        y: spiderfyGroup.reduce((sum, item) => sum + item.y, 0) / spiderfyGroup.length,
      };
      for (const item of spiderfyGroup) {
        const marker = markers.get(item.stop.slug);
        if (!marker) continue;
        const line = leaflet.polyline(
          [map.containerPointToLatLng([center.x, center.y]), marker.getLatLng()],
          { color: "#d97757", weight: 2, opacity: 0.8, interactive: false },
        );
        line.addTo(map);
        record.lines.push(line);
      }
    }
  }

  if (leaflet && !spiderfyGroup) {
    let joined = true;
    while (joined) {
      joined = false;
      const targets = collectTargets();
      for (const pin of targets) {
        if (pin.cluster || pin.stop.displayLon != null || !storyMapStopCanCluster(pin.stop)) continue;
        const pinBox = boxOf(pin);
        const truth = truePinPoint(map, pin.stop);
        const truthBox = pinBoxAt(pin.stop, truth.x, truth.y, pin.pinSize);
        const boxClear = (box: PinBox, others: typeof targets) =>
          box.left >= 2 &&
          box.top >= 2 &&
          box.right <= size.x - 2 &&
          box.bottom <= size.y - 2 &&
          !boxHitsChrome(box, map) &&
          !others.some((other) => other.marker !== pin.marker && boxesOverlap(box, boxOf(other), 4));
        if (boxClear(truthBox, targets)) {
          if (Math.hypot(pin.x - truth.x, pin.y - truth.y) > 0.5) {
            pin.marker.setLatLng(map.containerPointToLatLng([truth.x, truth.y]));
            joined = true;
            break;
          }
          continue;
        }
        const candidates: Array<{ x: number; y: number; drift: number }> = [];
        for (let dy = -STORY_MAP_PIN_NUDGE_PX; dy <= STORY_MAP_PIN_NUDGE_PX; dy += 2) {
          for (let dx = -STORY_MAP_PIN_NUDGE_PX; dx <= STORY_MAP_PIN_NUDGE_PX; dx += 2) {
            const drift = Math.hypot(dx, dy);
            if (drift > STORY_MAP_PIN_NUDGE_PX) continue;
            candidates.push({ x: truth.x + dx, y: truth.y + dy, drift });
          }
        }
        candidates.sort((a, b) => a.drift - b.drift);
        const tryPlace = (others: typeof targets) => {
          for (const next of candidates) {
            const box = pinBoxAt(pin.stop, next.x, next.y, pin.pinSize);
            if (!boxClear(box, others)) continue;
            pin.marker.setLatLng(map.containerPointToLatLng([next.x, next.y]));
            return true;
          }
          return false;
        };
        const overlappingClusters = record.groups.filter((group) => {
          const clusterPoint = map.latLngToContainerPoint(group.marker.getLatLng());
          return boxesOverlap(truthBox, clusterBoxAt(clusterPoint.x, clusterPoint.y), 4);
        });
        let shifted = false;
        for (const group of overlappingClusters) {
          const clusterPoint = map.latLngToContainerPoint(group.marker.getLatLng());
          const occupied = collectTargets()
            .filter((target) => target.marker !== group.marker && target.marker !== pin.marker)
            .map((target) => boxOf(target));
          const slots: Array<{ x: number; y: number; drift: number }> = [];
          for (let dy = -56; dy <= 56; dy += 2) {
            for (let dx = -56; dx <= 56; dx += 2) {
              const drift = Math.hypot(dx, dy);
              if (drift > 56) continue;
              const x = group.anchor.x + dx;
              const y = group.anchor.y + dy;
              const box = clusterBoxAt(x, y);
              if (box.left < 2 || box.top < 2 || box.right > size.x - 2 || box.bottom > size.y - 2) continue;
              if (boxHitsChrome(box, map)) continue;
              if (occupied.some((other) => boxesOverlap(box, other, 4))) continue;
              if (boxesOverlap(box, truthBox, 4)) continue;
              slots.push({ x, y, drift: Math.hypot(x - clusterPoint.x, y - clusterPoint.y) });
            }
          }
          slots.sort((a, b) => a.drift - b.drift);
          if (!slots[0]) continue;
          group.marker.setLatLng(map.containerPointToLatLng([slots[0].x, slots[0].y]));
          shifted = true;
        }
        if (shifted && tryPlace(collectTargets())) {
          joined = true;
          break;
        }
        const blockedByCluster = overlappingClusters.length > 0;
        if (!blockedByCluster && boxClear(pinBox, targets) && Math.hypot(pin.x - truth.x, pin.y - truth.y) <= STORY_MAP_PIN_NUDGE_PX) {
          continue;
        }
        if (!blockedByCluster && tryPlace(targets)) {
          joined = true;
          break;
        }
        let nearest = record.groups[0] ?? null;
        let nearestDist = nearest ? Math.hypot(nearest.anchor.x - truth.x, nearest.anchor.y - truth.y) : Infinity;
        for (const group of record.groups) {
          const dist = Math.hypot(group.anchor.x - truth.x, group.anchor.y - truth.y);
          if (dist < nearestDist) {
            nearest = group;
            nearestDist = dist;
          }
        }
        const sameRegion = record.groups.find((group) =>
          group.members.some((member) => storyMapRegion(member.stop)?.id === storyMapRegion(pin.stop)?.id),
        );
        if (sameRegion) nearest = sameRegion;
        if (!sameRegion) {
          const mate = targets.find(
            (other) =>
              other !== pin &&
              !other.cluster &&
              other.stop.displayLon == null &&
              storyMapRegion(other.stop)?.id === storyMapRegion(pin.stop)?.id,
          );
          if (mate) {
            setMarkerShown(pin.marker, false);
            setMarkerShown(mate.marker, false);
            addClusterMarker(map, leaflet, record, [
              { stop: pin.stop, x: truth.x, y: truth.y },
              { stop: mate.stop, x: mate.x, y: mate.y },
            ]);
            joined = true;
            break;
          }
        }
        if (nearest) {
          const memberPoint = points.find((item) => item.stop.slug === pin.stop.slug);
          nearest.members.push({
            stop: pin.stop,
            x: memberPoint?.x ?? truth.x,
            y: memberPoint?.y ?? truth.y,
          });
          setMarkerShown(pin.marker, false);
          nearest.marker.remove();
          record.markers = record.markers.filter((marker) => marker !== nearest?.marker);
          record.groups = record.groups.filter((group) => group !== nearest);
          addClusterMarker(map, leaflet, record, nearest.members);
          joined = true;
          break;
        }
        const partner = targets.find(
          (other) =>
            other !== pin &&
            !other.cluster &&
            other.stop.displayLon == null &&
            storyMapStopCanCluster(other.stop) &&
            boxesOverlap(pinBox, boxOf(other), 4),
        );
        if (!partner) continue;
        setMarkerShown(pin.marker, false);
        setMarkerShown(partner.marker, false);
        addClusterMarker(map, leaflet, record, [
          { stop: pin.stop, x: pin.x, y: pin.y },
          { stop: partner.stop, x: partner.x, y: partner.y },
        ]);
        joined = true;
        break;
      }
    }

    for (let pass = 0; pass < 16; pass += 1) {
      const clusters = record.groups;
      let moved = false;
      for (let i = 0; i < clusters.length; i += 1) {
        for (let j = i + 1; j < clusters.length; j += 1) {
          const a = map.latLngToContainerPoint(clusters[i].marker.getLatLng());
          const b = map.latLngToContainerPoint(clusters[j].marker.getLatLng());
          if (!boxesOverlap(clusterBoxAt(a.x, a.y), clusterBoxAt(b.x, b.y), 4)) continue;
          const mover = clusters[j];
          const dx = b.x - a.x || 1;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          let nextX = b.x + (dx / dist) * 10;
          let nextY = b.y + (dy / dist) * 10;
          const anchor = mover.anchor;
          const drift = Math.hypot(nextX - anchor.x, nextY - anchor.y);
          if (drift > 56) {
            nextX = anchor.x + ((nextX - anchor.x) / drift) * 56;
            nextY = anchor.y + ((nextY - anchor.y) / drift) * 56;
          }
          mover.marker.setLatLng(map.containerPointToLatLng([nextX, nextY]));
          moved = true;
        }
      }
      if (!moved) break;
    }

    for (const stop of stops) {
      if (stop.displayLon != null) continue;
      const marker = markers.get(stop.slug);
      const wrap = marker?.getElement();
      if (!marker || !wrap || wrap.style.opacity === "0") continue;
      const truth = truePinPoint(map, stop);
      const point = map.latLngToContainerPoint(marker.getLatLng());
      if (Math.hypot(point.x - truth.x, point.y - truth.y) <= STORY_MAP_PIN_LEADER_PX) continue;
      const line = leaflet.polyline(
        [map.containerPointToLatLng([truth.x, truth.y]), marker.getLatLng()],
        { color: "#8a5a32", weight: 1.5, opacity: 0.85, interactive: false },
      );
      line.addTo(map);
      record.lines.push(line);
    }
  }

  for (const stop of stops) {
    if (stop.displayLon != null || spiderfyGroup?.some((item) => item.stop.slug === stop.slug)) continue;
    const marker = markers.get(stop.slug);
    const wrap = marker?.getElement();
    if (!marker || !wrap || wrap.style.opacity === "0") continue;
    const point = map.latLngToContainerPoint(marker.getLatLng());
    const box = pinBoxAt(stop, point.x, point.y, markerPinSize(marker, stop));
    const insideMap =
      box.left >= -1 && box.top >= -1 && box.right <= size.x + 1 && box.bottom <= size.y + 1;
    if (!insideMap) setMarkerShown(marker, false);
  }

  cachedChrome = { map, rects: measureChromeRects(map) };
  const visibleTargets = () => [
    ...stops.flatMap((stop) => {
      const marker = markers.get(stop.slug);
      const wrap = marker?.getElement();
      if (!marker || !wrap || wrap.style.opacity === "0") return [];
      const point = map.latLngToContainerPoint(marker.getLatLng());
      return [{
        stop,
        marker,
        x: point.x,
        y: point.y,
        cluster: false,
        pinSize: markerPinSize(marker, stop),
      }];
    }),
    ...record.markers.map((marker) => {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      return {
        stop: { displayLon: undefined } as StoryMapStop,
        marker,
        x: point.x,
        y: point.y,
        cluster: true,
        pinSize: clusterSizePx(),
      };
    }),
  ];
  const targetBox = (target: ReturnType<typeof visibleTargets>[number]) =>
    target.cluster ? clusterBoxAt(target.x, target.y) : pinBoxAt(target.stop, target.x, target.y, target.pinSize);

  for (let pass = 0; pass < 8; pass += 1) {
    const targets = visibleTargets();
    let moved = false;
    for (const target of targets) {
      const current = targetBox(target);
      const others = targets.filter((item) => item.marker !== target.marker).map((item) => targetBox(item));
      const clear =
        !boxHitsChrome(current, map) &&
        current.left >= 2 &&
        current.top >= 2 &&
        current.right <= size.x - 2 &&
        current.bottom <= size.y - 2 &&
        !others.some((other) => boxesOverlap(current, other, 4));
      if (clear) continue;
      const cleared = avoidChrome(target.stop, target.x, target.y, map, target.pinSize);
      const candidates = [cleared];
      for (let radius = 8; radius <= 96; radius += 8) {
        for (const [dx, dy] of [
          [radius, 0], [-radius, 0], [0, radius], [0, -radius],
          [radius, radius], [-radius, radius], [radius, -radius], [-radius, -radius],
        ]) {
          candidates.push({ x: target.x + dx, y: target.y + dy });
        }
      }
      candidates.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
      let chosen: { x: number; y: number } | null = null;
      for (const candidate of candidates) {
        const nudged = nudgeAnchorIntoView(target.stop, candidate.x, candidate.y, size, target.pinSize);
        const box = target.cluster
          ? clusterBoxAt(nudged.x, nudged.y)
          : pinBoxAt(target.stop, nudged.x, nudged.y, target.pinSize);
        if (boxHitsChrome(box, map)) continue;
        if (box.left < 2 || box.top < 2 || box.right > size.x - 2 || box.bottom > size.y - 2) continue;
        if (others.some((other) => boxesOverlap(box, other, 4))) continue;
        chosen = nudged;
        break;
      }
      if (!chosen) continue;
      target.marker.setLatLng(map.containerPointToLatLng([chosen.x, chosen.y]));
      moved = true;
    }
    if (!moved) break;
  }

  const stacked = () => {
    const targets = visibleTargets();
    for (let i = 0; i < targets.length; i += 1) {
      for (let j = i + 1; j < targets.length; j += 1) {
        if (boxesOverlap(targetBox(targets[i]), targetBox(targets[j]), 2)) return true;
      }
      if (boxHitsChrome(targetBox(targets[i]), map)) return true;
    }
    return false;
  };
  if (stacked()) {
    const targets = visibleTargets().sort((a, b) => a.y - b.y || a.x - b.x);
    const placed: PinBox[] = [];
    for (const target of targets) {
      const current = targetBox(target);
      const clear =
        !boxHitsChrome(current, map) &&
        current.top >= 2 &&
        current.left >= 2 &&
        current.right <= size.x - 2 &&
        current.bottom <= size.y - 2 &&
        !placed.some((other) => boxesOverlap(current, other, 4));
      if (clear) {
        placed.push(current);
        continue;
      }
      let chosen: { x: number; y: number } | null = null;
      const step = Math.max(10, Math.round(target.pinSize / 2));
      const slots: Array<{ x: number; y: number }> = [];
      for (let y = target.pinSize / 2 + 4; y <= size.y - target.pinSize / 2 - 4; y += step) {
        for (let x = (target.stop.displayLon != null ? 188 : target.pinSize / 2 + 4); x <= size.x - 8; x += step) {
          slots.push({ x, y });
        }
      }
      slots.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
      for (const slot of slots) {
        const box = target.cluster
          ? clusterBoxAt(slot.x, slot.y)
          : pinBoxAt(target.stop, slot.x, slot.y, target.pinSize);
        if (boxHitsChrome(box, map)) continue;
        if (box.left < 2 || box.top < 2 || box.right > size.x - 2 || box.bottom > size.y - 2) continue;
        if (placed.some((other) => boxesOverlap(box, other, 4))) continue;
        chosen = slot;
        placed.push(box);
        break;
      }
      if (chosen) target.marker.setLatLng(map.containerPointToLatLng([chosen.x, chosen.y]));
      else placed.push(current);
    }
  }

  cachedChrome = { map, rects: measureChromeRects(map) };
  for (const stop of stops) {
    const marker = markers.get(stop.slug);
    const wrap = marker?.getElement();
    if (!marker || !wrap || wrap.style.opacity === "0") continue;
    const point = map.latLngToContainerPoint(marker.getLatLng());
    const pinSize = markerPinSize(marker, stop);
    const box = pinBoxAt(stop, point.x, point.y, pinSize);
    if (box.left >= 4 && box.top >= 4 && box.right <= size.x - 4 && box.bottom <= size.y - 4 && !boxHitsChrome(box, map)) continue;
    const next = avoidChrome(stop, point.x, point.y, map, pinSize);
    marker.setLatLng(map.containerPointToLatLng([next.x, next.y]));
  }
  for (const cluster of record.markers) {
    const point = map.latLngToContainerPoint(cluster.getLatLng());
    const box = clusterBoxAt(point.x, point.y);
    if (box.left >= 4 && box.top >= 4 && box.right <= size.x - 4 && box.bottom <= size.y - 4 && !boxHitsChrome(box, map)) continue;
    const clusterStop = { displayLon: undefined } as StoryMapStop;
    const next = avoidChrome(clusterStop, point.x, point.y, map, clusterSizePx());
    cluster.setLatLng(map.containerPointToLatLng([next.x, next.y]));
  }
  cachedChrome = null;
}

export default function StoryMapClient({ children }: { children: ReactNode }) {
  const stops = useMemo(() => storyMapStopsInBibleOrder(), []);
  const pinStops = useMemo(() => STORY_MAP_PIN_STOPS, []);
  const mapNode = useRef<HTMLDivElement | null>(null);
  const mapStartingRef = useRef(false);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const markersRef = useRef<Map<StoryMapBookSlug, LeafletMarker>>(new Map());
  const illustratedRef = useRef<TileLayer | null>(null);
  const satelliteRef = useRef<TileLayer | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [toolbarHost, setToolbarHost] = useState<HTMLElement | null>(null);
  const [navHost, setNavHost] = useState<HTMLElement | null>(null);
  const lastPinRef = useRef<HTMLButtonElement | null>(null);
  const activeStopRef = useRef<StoryMapStop | null>(null);
  const initialTileCoverRef = useRef(false);

  const [mapReady, setMapReady] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const [activeSlug, setActiveSlug] = useState<StoryMapBookSlug | null>(STORY_MAP_START_STOP.slug);
  const [satelliteOn, setSatelliteOn] = useState(false);
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const [lookAroundStopId, setLookAroundStopId] = useState<string | null>(null);
  const lookAroundStopIdRef = useRef<string | null>(null);
  lookAroundStopIdRef.current = lookAroundStopId;
  const satelliteOnRef = useRef(false);
  satelliteOnRef.current = satelliteOn;
  const satelliteLoadTimerRef = useRef<number | null>(null);

  const activeStop = activeSlug ? stops.find((stop) => stop.slug === activeSlug) ?? null : null;
  activeStopRef.current = activeStop;
  activePinSlug = activeStop?.pin ? activeStop.slug : null;

  const fitStoryBounds = useCallback(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const mapBounds = leaflet.latLngBounds(
      [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
      [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
    );
    map.stop();
    map.invalidateSize();
    map.setMaxBounds(null);
    map.setMinZoom(MAP_ZOOM_FLOOR);
    initialTileCoverRef.current = false;

    // Cover the frame so painted tiles fill desktop and landscape. Extra map
    // area stays reachable by pan inside maxBounds. Clusters replace overlapping pins.
    map.setMaxBounds(mapBounds);
    const cover = map.getBoundsZoom(mapBounds, true);
    map.setView(mapBounds.getCenter(), cover, { animate: false });
    openingZoom = map.getZoom();
    spiderfyMembers = null;
    ensurePinsInView(map, pinStops);
    placeStoryPins(map, pinStops, markersRef.current, leaflet);
    initialTileCoverRef.current = paintedBoundsCoverViewport(map);
    map.setMinZoom(Math.max(MAP_ZOOM_FLOOR, map.getZoom()));
    map.options.zoomAnimation = !prefersReducedMotion();
  }, [pinStops]);

  const revealStop = useCallback((stop: StoryMapStop) => {
    const map = mapRef.current;
    if (!map || !stop.pin) return;
    const marker = markersRef.current.get(stop.slug);
    const latLng = marker?.getLatLng();
    const display = storyMapDisplayLatLng(stop);
    const target: [number, number] = latLng ? [latLng.lat, latLng.lng] : display;
    const point = map.latLngToContainerPoint(target);
    const size = map.getSize();
    const mapBox = map.getContainer().getBoundingClientRect();
    const anchor = pinAnchor(stop);
    let left = anchor.anchorX + 8;
    let top = anchor.anchorY + 8;
    let right = size.x - (anchor.width - anchor.anchorX) - 8;
    let bottom = size.y - (anchor.height - anchor.anchorY) - 8;

    const title = document.querySelector(".story-map-title-card")?.getBoundingClientRect();
    if (title && !isFramedMap()) top = Math.max(top, title.bottom - mapBox.top + 12);

    const card = document.querySelector(".story-map-card")?.getBoundingClientRect();
    if (card) {
      const sheet = card.width > size.x * 0.72;
      if (sheet) bottom = Math.min(bottom, card.top - mapBox.top - 16);
      else right = Math.min(right, card.left - mapBox.left - 16);
    }

    const toolButtons = [...document.querySelectorAll(".story-map-tool")];
    if (toolButtons.length > 0 && !isPortraitStack()) {
      const tools = toolButtons
        .map((node) => node.getBoundingClientRect())
        .reduce(
          (box, rect) => ({
            left: Math.min(box.left, rect.left),
            right: Math.max(box.right, rect.right),
          }),
          { left: Number.POSITIVE_INFINITY, right: Number.NEGATIVE_INFINITY },
        );
      const sheet = Boolean(card && card.width > size.x * 0.72);
      if (sheet) left = Math.max(left, tools.right - mapBox.left + 12);
      else right = Math.min(right, tools.left - mapBox.left - 12);
    }

    const box = pinBoxAt(stop, point.x, point.y);
    let shiftX = 0;
    let shiftY = 0;
    if (box.right > right) shiftX = box.right - right;
    else if (box.left < left) shiftX = box.left - left;
    if (box.bottom > bottom) shiftY = box.bottom - bottom;
    else if (box.top < top) shiftY = box.top - top;
    if (stop.displayLon != null && card && card.width <= size.x * 0.72) {
      const eastX = map.latLngToContainerPoint([stop.latitude, STORY_MAP_BOUNDS.east]).x;
      const cardLeft = card.left - mapBox.left;
      shiftX = eastX - cardLeft;
    }
    if (shiftX === 0 && shiftY === 0) return;
    const nextCenter = map.containerPointToLatLng([
      size.x / 2 + shiftX,
      size.y / 2 + shiftY,
    ]);
    map.setView(nextCenter, map.getZoom(), { animate: !prefersReducedMotion() });
  }, []);

  const flyToStop = useCallback(
    (stop: StoryMapStop) => {
      const map = mapRef.current;
      if (!map || !stop.pin) return;
      // Esther's signpost sits on the east edge. Lift the painted max-bounds
      // lock so the open card does not cover that pin.
      if (stop.displayLon != null) map.setMaxBounds(null);
      const zoom = satelliteOnRef.current
        ? Math.max(map.getZoom(), 8)
        : STORY_MAP_TILES.maxZoom;
      const target: [number, number] = satelliteOnRef.current
        ? storyMapTrueLatLng(stop)
        : storyMapDisplayLatLng(stop);
      if (prefersReducedMotion()) {
        map.setView(target, zoom, { animate: false });
      } else {
        map.flyTo(target, zoom, { duration: 0.7 });
      }
      const delay = prefersReducedMotion() ? 40 : 740;
      window.setTimeout(() => {
        if (!mapRef.current) return;
        revealStop(stop);
        placeStoryPins(mapRef.current, pinStops, markersRef.current, leafletRef.current);
      }, delay);
    },
    [revealStop],
  );

  const openStop = useCallback(
    (stop: StoryMapStop, pin?: HTMLButtonElement | null, options?: { track?: boolean }) => {
      if (pin) lastPinRef.current = pin;
      if (!stop.startCard) markStartCardSeen();
      setActiveSlug(stop.slug);
      if (stop.pin) writeStopHash(stop);
      else writeStopHash(null);
      if (options?.track !== false && stop.pin) trackMapPinOpen(window, { book_slug: stop.slug });
      if (stop.pin) flyToStop(stop);
      setLookAroundStopId(null);
    },
    [flyToStop],
  );

  const closeStop = useCallback(() => {
    if (activeStopRef.current?.startCard) markStartCardSeen();
    setLookAroundStopId(null);
    setActiveSlug(null);
    writeStopHash(null);
    lastPinRef.current?.focus();
    window.requestAnimationFrame(() => {
      const map = mapRef.current;
      const leaflet = leafletRef.current;
      map?.invalidateSize();
      if (map && leaflet && !satelliteOnRef.current) {
        map.setMaxBounds(leaflet.latLngBounds(
          [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
          [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
        ));
      }
      if (map) placeStoryPins(map, pinStops, markersRef.current, leafletRef.current);
    });
  }, [pinStops]);

  useEffect(() => {
    trackMapView(window);
    hideAskAngel();
    setEnhanced(true);
    const observer = new MutationObserver(() => hideAskAngel());
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const articles = [...document.querySelectorAll<HTMLElement>(".story-map-stop")];
    for (const article of articles) {
      const active = Boolean(activeStop && article.id === activeStop.id);
      article.classList.toggle("is-active", active);
      article.classList.toggle("story-map-card", active);
      if (active) {
        article.setAttribute("role", "dialog");
        article.setAttribute("aria-modal", activeStop?.startCard ? "false" : "true");
        cardRef.current = article;
      } else {
        article.removeAttribute("role");
        article.removeAttribute("aria-modal");
      }
    }
    if (!activeStop) {
      cardRef.current = null;
      setToolbarHost(null);
      setNavHost(null);
      return;
    }
    setToolbarHost(document.querySelector<HTMLElement>(`[data-stop-toolbar="${activeStop.id}"]`));
    setNavHost(document.querySelector<HTMLElement>(`[data-stop-nav="${activeStop.id}"]`));
    const map = mapRef.current;
    if (map) {
      window.requestAnimationFrame(() => {
        if (!mapRef.current) return;
        mapRef.current.invalidateSize();
        placeStoryPins(mapRef.current, pinStops, markersRef.current, leafletRef.current);
      });
    }
    const slot = document.querySelector<HTMLElement>(`[data-scene-slot="${activeStop.id}"]`);
    if (slot && !slot.querySelector("img")) {
      const picture = document.createElement("picture");
      const source = document.createElement("source");
      source.type = "image/avif";
      source.srcset = slot.dataset.sceneAvif ?? "";
      const image = document.createElement("img");
      image.className = "story-map-scene";
      image.src = slot.dataset.sceneSrc ?? "";
      image.srcset = slot.dataset.sceneSrcset ?? "";
      image.alt = slot.dataset.sceneAlt ?? "";
      image.width = Number(slot.dataset.sceneWidth ?? 960);
      image.height = Number(slot.dataset.sceneHeight ?? 960);
      image.decoding = "async";
      picture.append(source, image);
      slot.append(picture);
    }
  }, [activeStop]);

  useEffect(() => {
    const deepLinked = storyMapStopFromLocation(window.location.hash, window.location.search);
    if (deepLinked) openStop(deepLinked, null, { track: false });
    else if (startCardSeen()) setActiveSlug(null);
    else openStop(STORY_MAP_START_STOP, null, { track: false });

    const onHashChange = () => {
      const next = storyMapStopFromLocation(window.location.hash, window.location.search);
      if (next) {
        openStop(next, null, { track: false });
        return;
      }
      if (!window.location.hash || window.location.hash === "#") {
        setActiveSlug(null);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [openStop]);

  useEffect(() => {
    let cancelled = false;
    let idleId = 0;
    let timeoutId = 0;
    const start = async () => {
      const leaflet = await import("leaflet");
      await loadLeafletCss();
      if (cancelled || !mapNode.current || mapRef.current || mapStartingRef.current) return;
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      if (cancelled || !mapNode.current || mapRef.current || mapStartingRef.current) return;
      mapStartingRef.current = true;
      leafletRef.current = leaflet;

      const bounds = leaflet.latLngBounds(
        [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
        [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
      );

      const map = leaflet.map(mapNode.current, {
        zoomControl: false,
        attributionControl: false,
        minZoom: MAP_ZOOM_FLOOR,
        maxZoom: STORY_MAP_TILES.maxZoom,
        maxBounds: bounds,
        maxBoundsViscosity: 1,
        zoomSnap: 0,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 80,
        inertia: !prefersReducedMotion(),
        zoomAnimation: false,
        fadeAnimation: !prefersReducedMotion(),
        markerZoomAnimation: !prefersReducedMotion(),
      });

      const illustrated = leaflet.tileLayer(STORY_MAP_TILES.url, {
        minZoom: MAP_ZOOM_FLOOR,
        minNativeZoom: STORY_MAP_TILES.minZoom,
        maxZoom: STORY_MAP_TILES.maxZoom,
        maxNativeZoom: STORY_MAP_TILES.maxZoom,
        tileSize: STORY_MAP_TILES.tileSize,
        bounds,
        noWrap: true,
        errorTileUrl: "",
        keepBuffer: 1,
        updateWhenIdle: false,
        updateWhenZooming: false,
      });
      illustrated.addTo(map);
      illustrated.on("load", () => {
        if (!mapRef.current || activeStopRef.current?.pin || isPortraitStack() || initialTileCoverRef.current) return;
        if (!paintedBoundsCoverViewport(map)) panTilesToCoverViewport(map, pinStops);
        initialTileCoverRef.current = true;
        if (leafletRef.current) syncStoryMaxBounds(map, leafletRef.current);
      });
      illustratedRef.current = illustrated;
      map.invalidateSize();
      map.setView(bounds.getCenter(), STORY_MAP_TILES.minZoom, { animate: false });
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      if (cancelled || !mapNode.current) return;

      for (const stop of pinStops) {
        const icon = pinIcon(leaflet, stop);
        const marker = leaflet.marker(storyMapDisplayLatLng(stop), {
          icon,
          keyboard: false,
          title: stop.characterName,
        });
        marker.addTo(map);
        markersRef.current.set(stop.slug, marker);
      }
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      if (cancelled) return;

      const road = pinStops.find((stop) => stop.road);
      if (road) {
        leaflet
          .polyline(
            [
              [31.7767, 35.2342],
              [road.latitude, road.longitude],
              [31.8717, 35.4446],
            ],
            { color: "#d97757", weight: 4, opacity: 0.85, interactive: false },
          )
          .addTo(map);
      }

      const replacePins = () => {
        if (!mapRef.current && map) placeStoryPins(map, pinStops, markersRef.current, leaflet);
        else if (mapRef.current) placeStoryPins(mapRef.current, pinStops, markersRef.current, leaflet);
      };
      placeStoryPins(map, pinStops, markersRef.current, leaflet);
      map.on("zoomend moveend", replacePins);
      mapRef.current = map;
      (map.getContainer() as HTMLElement & { storyMap?: LeafletMap }).storyMap = map;
      setMapReady(true);
    };

    const launch = () => {
      void start();
    };
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") idleId = window.requestIdleCallback(launch, { timeout: 1200 });
      else timeoutId = window.setTimeout(launch, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
      if (idleId) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
      mapStartingRef.current = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [pinStops]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (event: Event) => {
      const target = event.target as HTMLElement | null;
      const cluster = target?.closest?.(".story-map-cluster") as HTMLButtonElement | null;
      if (cluster?.dataset.cluster) {
        const members = pinStops.filter((stop) => cluster.dataset.cluster?.split("|").includes(stop.slug));
        const leaflet = leafletRef.current;
        if (!leaflet || members.length === 0) return;
        const bounds = leaflet.latLngBounds(members.map((stop) => storyMapDisplayLatLng(stop)));
        const atMaxZoom = map.getZoom() >= STORY_MAP_TILES.maxZoom - 0.05;
        if (atMaxZoom) {
          spiderfyMembers = cluster.dataset.cluster;
          placeStoryPins(map, pinStops, markersRef.current, leaflet);
        } else {
          spiderfyMembers = null;
          const fittedZoom = map.getBoundsZoom(bounds, false);
          // A phone map is short, so fitting every member with padding can keep
          // the same zoom. Step in toward the cluster whenever that happens.
          if (fittedZoom >= map.getZoom() + 0.5) {
            map.fitBounds(bounds, {
              padding: [28, 28],
              maxZoom: STORY_MAP_TILES.maxZoom,
              animate: !prefersReducedMotion(),
            });
          } else {
            map.setView(bounds.getCenter(), Math.min(STORY_MAP_TILES.maxZoom, map.getZoom() + 1), {
              animate: !prefersReducedMotion(),
            });
          }
        }
        return;
      }
      const pin = target?.closest?.(".story-map-pin") as HTMLButtonElement | null;
      if (!pin) return;
      const slug = pin.dataset.slug;
      const stop = pinStops.find((item) => item.slug === slug);
      if (!stop) return;
      openStop(stop, pin);
    };
    map.getContainer().addEventListener("click", onClick);
    return () => map.getContainer().removeEventListener("click", onClick);
  }, [mapReady, openStop, pinStops]);

  useEffect(() => {
    for (const stop of pinStops) {
      const marker = markersRef.current.get(stop.slug);
      const button = marker?.getElement()?.querySelector(".story-map-pin");
      if (button) button.setAttribute("aria-expanded", stop.slug === activeSlug ? "true" : "false");
    }
  }, [activeSlug, mapReady, pinStops]);

  useEffect(() => {
    if (!mapReady) return;
    const stop = activeStopRef.current;
    if (stop?.pin) flyToStop(stop);
    else fitStoryBounds();
  }, [mapReady, flyToStop, fitStoryBounds]);

  useEffect(() => {
    if (!mapReady || activeSlug) return;
    const onResize = () => fitStoryBounds();
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    const onZoomEnd = () => {
      if (map && leaflet && !isPortraitStack()) syncStoryMaxBounds(map, leaflet);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    map?.on("zoomend", onZoomEnd);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      map?.off("zoomend", onZoomEnd);
    };
  }, [activeSlug, fitStoryBounds, mapReady]);

  useEffect(() => {
    if (!activeSlug) return;
    closeButtonRef.current?.focus();
  }, [activeSlug, toolbarHost]);

  useEffect(() => {
    const card = cardRef.current;
    if (!activeStop || !card || activeStop.startCard) return;
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = [...card.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")];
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
    card.addEventListener("keydown", trapFocus);
    return () => card.removeEventListener("keydown", trapFocus);
  }, [activeStop, toolbarHost, navHost]);

  useEffect(() => {
    if (!activeStop) return;
    const onResize = () => revealStop(activeStop);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [activeStop, revealStop]);

  useEffect(() => {
    const card = cardRef.current;
    if (!activeStop || !card) return;
    let startY = 0;
    let startX = 0;
    let tracking = false;
    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".story-map-card-handle, .story-map-card-head")) return;
      const scroll = card.querySelector(".story-map-card-scroll");
      if (scroll && scroll.scrollTop > 0) return;
      startY = event.touches[0]?.clientY ?? 0;
      startX = event.touches[0]?.clientX ?? 0;
      tracking = true;
    };
    const onEnd = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dy = touch.clientY - startY;
      const dx = touch.clientX - startX;
      if (dy > 56 && Math.abs(dy) > Math.abs(dx) * 1.2) closeStop();
    };
    card.addEventListener("touchstart", onStart, { passive: true });
    card.addEventListener("touchend", onEnd);
    return () => {
      card.removeEventListener("touchstart", onStart);
      card.removeEventListener("touchend", onEnd);
    };
  }, [activeStop, closeStop, toolbarHost]);

  const closeLookAround = useCallback(() => {
    const stopId = lookAroundStopIdRef.current;
    setLookAroundStopId(null);
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLButtonElement>(`.story-map-card .story-map-look-around[data-stop-id="${stopId}"]`)
        ?.focus();
    });
  }, []);

  const openLookAround = useCallback((stopId: string) => {
    if (!storyMapLookAroundAvailable(stopId)) return;
    if (lookAroundStopIdRef.current === stopId) return;
    setLookAroundStopId(stopId);
    trackMapLookAroundOpen(window, { stop_id: stopId });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && lookAroundStopIdRef.current) {
        event.preventDefault();
        closeLookAround();
        return;
      }
      if (event.key === "Escape" && activeSlug) {
        event.preventDefault();
        closeStop();
        return;
      }
      if (lookAroundStopIdRef.current) return;
      if (!activeSlug) return;
      if (event.key === "ArrowRight") {
        const next = neighborStop(activeSlug, "next");
        if (next) {
          event.preventDefault();
          openStop(next);
        }
      }
      if (event.key === "ArrowLeft") {
        const previous = neighborStop(activeSlug, "back");
        if (previous) {
          event.preventDefault();
          openStop(previous);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeSlug, closeLookAround, closeStop, openStop]);

  useEffect(() => {
    if (!lookAroundStopId) return;
    const blocked = [
      document.querySelector(".story-map-shell"),
      document.querySelector(".story-map-stops"),
      document.querySelector(".story-map-card"),
    ];
    for (const node of blocked) node?.setAttribute("inert", "");
    return () => {
      for (const node of blocked) node?.removeAttribute("inert");
    };
  }, [lookAroundStopId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const enable = !lookAroundStopId;
    const handlers = [
      map.dragging,
      map.touchZoom,
      map.scrollWheelZoom,
      map.doubleClickZoom,
      map.boxZoom,
      map.keyboard,
    ];
    for (const handler of handlers) {
      if (!handler) continue;
      if (enable) handler.enable();
      else handler.disable();
    }
  }, [lookAroundStopId, mapReady]);

  const finishSatelliteLoad = () => {
    if (satelliteLoadTimerRef.current != null) {
      window.clearTimeout(satelliteLoadTimerRef.current);
      satelliteLoadTimerRef.current = null;
    }
    setSatelliteLoading(false);
  };

  const toggleSatellite = () => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const next = !satelliteOn;
    const stop = activeStopRef.current;
    if (next) {
      map.setMaxZoom(EOX_S2CLOUDLESS_2016_MAX_ZOOM);
      map.setMaxBounds(null);
      if (!satelliteRef.current) {
        satelliteRef.current = leaflet.tileLayer(EOX_S2CLOUDLESS_2016_URL, {
          minZoom: MAP_ZOOM_FLOOR,
          maxZoom: EOX_S2CLOUDLESS_2016_MAX_ZOOM,
          attribution: STORY_MAP_ATTRIBUTION.eox,
          keepBuffer: 2,
        });
      }
      setSatelliteLoading(true);
      satelliteRef.current.off("load");
      satelliteRef.current.off("tileerror");
      satelliteRef.current.on("load", finishSatelliteLoad);
      satelliteRef.current.on("tileerror", finishSatelliteLoad);
      if (satelliteLoadTimerRef.current != null) window.clearTimeout(satelliteLoadTimerRef.current);
      satelliteLoadTimerRef.current = window.setTimeout(finishSatelliteLoad, 8000);
      satelliteRef.current.addTo(map);
      illustratedRef.current?.remove();
      satelliteRef.current.on("load", () => {
        if (!mapRef.current || !satelliteOnRef.current) return;
        map.invalidateSize();
        panTilesToCoverViewport(map, pinStops);
      });
      if (stop?.pin && stop.displayLon != null) {
        map.setView(storyMapTrueLatLng(stop), Math.max(map.getZoom(), 8), { animate: !prefersReducedMotion() });
      }
    } else {
      satelliteRef.current?.off("load");
      satelliteRef.current?.off("tileerror");
      finishSatelliteLoad();
      satelliteRef.current?.remove();
      illustratedRef.current?.addTo(map);
      map.setMaxZoom(STORY_MAP_TILES.maxZoom);
      if (map.getZoom() > STORY_MAP_TILES.maxZoom) map.setZoom(STORY_MAP_TILES.maxZoom);
      const bounds = leaflet.latLngBounds(
        [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
        [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
      );
      map.setMaxBounds(bounds);
      if (stop?.pin) {
        map.setView(storyMapDisplayLatLng(stop), Math.min(map.getZoom(), STORY_MAP_TILES.maxZoom), {
          animate: !prefersReducedMotion(),
        });
      }
    }
    setSatelliteOn(next);
    trackMapRealPlaceToggle(window, { state: next ? "on" : "off" });
    window.requestAnimationFrame(() => {
      if (!mapRef.current) return;
      placeStoryPins(mapRef.current, pinStops, markersRef.current, leafletRef.current);
    });
  };

  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(map.getZoom() + delta, { animate: !prefersReducedMotion() });
  };

  return (
    <LookAroundContext.Provider value={openLookAround}>
    <div
      className={`story-map-page${enhanced ? " is-enhanced" : ""}${activeStop ? " is-card-open" : ""}${mapReady ? " is-map-ready" : ""}${satelliteOn ? " is-satellite" : ""}${satelliteLoading ? " is-place-loading" : ""}${lookAroundStopId ? " is-look-around" : ""}`}
      style={{ ["--story-map-aspect" as string]: STORY_MAP_FRAME_ASPECT.toFixed(4) }}
    >
      <script
        dangerouslySetInnerHTML={{
          __html:
            "document.currentScript&&document.currentScript.parentElement&&document.currentScript.parentElement.classList.add('is-enhanced');try{if(!location.hash&&sessionStorage.getItem('story-map-start-seen')==='1'){var p=document.currentScript.parentElement;p.classList.remove('is-card-open');var c=document.getElementById('creation');if(c){c.classList.remove('is-active','story-map-card');}}}catch(e){}",
        }}
      />
      <button
        type="button"
        className="story-map-skip"
        onClick={() => {
          document.querySelector<HTMLButtonElement>(".story-map-pin")?.focus();
        }}
      >
        Skip to story stops
      </button>
      <div className="story-map-shell" style={{ ["--story-map-aspect" as string]: STORY_MAP_FRAME_ASPECT.toFixed(4) }}>
        <div className="story-map-top">
          <div className="story-map-title-card">
            <p className="story-map-kicker">Bible lands</p>
            <h1>Bible Story Map</h1>
            <p className="story-map-lead">Tap a friend to visit their story. Pinch or drag to look around.</p>
          </div>
          <a className="story-map-home" href="/">
            Home
          </a>
        </div>

        <div className="story-map-stage" style={{ ["--story-map-aspect" as string]: STORY_MAP_FRAME_ASPECT.toFixed(4) }}>
        <img
          className="story-map-poster"
          src="/map/lqip.webp"
          alt="Illustrated storybook map of the Bible lands"
          width={7680}
          height={7209}
          fetchPriority="high"
        />
        <div ref={mapNode} className="story-map-canvas" />

        {!activeStop && (
          <p className="story-map-hint">Tap a friend to visit their story</p>
        )}

        <div className="story-map-tools">
          <button type="button" className="story-map-tool story-map-tool-zoom" onClick={() => zoomBy(1)} aria-label="Zoom in">
            +
          </button>
          <button type="button" className="story-map-tool story-map-tool-zoom" onClick={() => zoomBy(-1)} aria-label="Zoom out">
            −
          </button>
          <button
            type="button"
            className="story-map-tool story-map-tool-place"
            aria-pressed={satelliteOn}
            aria-busy={satelliteLoading || undefined}
            onClick={toggleSatellite}
          >
            {satelliteLoading ? "Loading map…" : satelliteOn ? "See the painted map" : "See the real place"}
          </button>
          {satelliteLoading ? (
            <p className="story-map-place-status" role="status">
              Loading the real place…
            </p>
          ) : null}
        </div>

        {activeStop && toolbarHost
          ? createPortal(
              <button ref={closeButtonRef} type="button" className="story-map-close" onClick={closeStop}>
                Close
              </button>,
              toolbarHost,
            )
          : null}
        {activeStop && navHost
          ? createPortal(
              <StopNav
                stop={activeStop}
                onBack={() => {
                  const previous = neighborStop(activeStop.slug, "back");
                  if (previous) openStop(previous);
                }}
                onNext={() => {
                  const next = neighborStop(activeStop.slug, "next");
                  if (next) openStop(next);
                }}
              />,
              navHost,
            )
          : null}

        <button type="button" className="story-map-fit" onClick={fitStoryBounds}>
          See the whole map
        </button>

        {satelliteOn ? (
          <p className="story-map-place-credit">{STORY_MAP_ATTRIBUTION.eox}</p>
        ) : null}

        <div className="story-map-credits story-map-credits-map">
          {satelliteOn ? <p>{STORY_MAP_ATTRIBUTION.eox}</p> : null}
          <p>{STORY_MAP_ATTRIBUTION.openBible}</p>
          <p>Soft watercolor illustrations from the Bible Stories for Little Hearts books.</p>
        </div>
        </div>

        <div className="story-map-dock">
          <div className="story-map-dock-main">
          <p className="story-map-dock-lead">Tap a friend to visit their story</p>
          <div className="story-map-chips">
            {pinStops.map((stop) => {
              const images = pinImageSet(stop.slug);
              return (
                <button
                  key={stop.slug}
                  type="button"
                  className="story-map-chip"
                  onClick={() => openStop(stop)}
                >
                  <span className="story-map-chip-face">
                    <img src={images.src} srcSet={images.srcSet} sizes="72px" alt="" width={72} height={72} loading="lazy" decoding="async" />
                  </span>
                  <span className="story-map-chip-name">{stop.characterName}</span>
                  <span className="story-map-chip-story">{stop.placeName}</span>
                </button>
              );
            })}
          </div>
          </div>
          <div className="story-map-credits story-map-credits-dock">
            {satelliteOn ? <p>{STORY_MAP_ATTRIBUTION.eox}</p> : null}
            <p>{STORY_MAP_ATTRIBUTION.openBible}</p>
            <p>Soft watercolor illustrations from the Bible Stories for Little Hearts books.</p>
          </div>
        </div>
      </div>
      {children}
      {lookAroundStopId ? <LookAroundOverlay stopId={lookAroundStopId} onClose={closeLookAround} /> : null}
    </div>
    </LookAroundContext.Provider>
  );
}

function StopNav({
  stop,
  onBack,
  onNext,
}: {
  stop: StoryMapStop;
  onBack: () => void;
  onNext: () => void;
}) {
  const previous = neighborStop(stop.slug, "back");
  const next = neighborStop(stop.slug, "next");
  return (
    <div className="story-map-navrow">
      <button type="button" className="story-map-secondary" onClick={onBack} disabled={!previous}>
        Back
      </button>
      <button type="button" className="story-map-secondary" onClick={onNext} disabled={!next}>
        Next
      </button>
    </div>
  );
}
