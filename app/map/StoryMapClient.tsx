"use client";

import { createPortal } from "react-dom";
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
  storyMapDisplayLatLng,
  storyMapStopFromHash,
  storyMapStopLatLngs,
  storyMapStopsInBibleOrder,
  storyMapTrueLatLng,
  storyMapUrlWithStopHash,
} from "@/lib/story-map";
import type { StoryMapBookSlug, StoryMapStop } from "@/data/story-map-stops";
import {
  trackMapPinOpen,
  trackMapRealPlaceToggle,
  trackMapView,
} from "@/lib/analytics-traffic";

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

function chromeRects(map: LeafletMap) {
  const mapBox = map.getContainer().getBoundingClientRect();
  const selectors = [
    ".story-map-title-card",
    ".story-map-home",
    ".story-map-hint",
    ".story-map-fit",
    ".story-map-tool",
    ".story-map-credits-map",
  ];
  return selectors.flatMap((selector) =>
    [...document.querySelectorAll(selector)].flatMap((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      return [
        {
          left: rect.left - mapBox.left,
          top: rect.top - mapBox.top,
          right: rect.right - mapBox.left,
          bottom: rect.bottom - mapBox.top,
        },
      ];
    }),
  );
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
};

type ClusterRecord = {
  markers: LeafletMarker[];
  lines: { remove: () => void }[];
  groups: ClusterGroup[];
};

const clusterRecords = new WeakMap<LeafletMap, ClusterRecord>();
let spiderfyMembers: string | null = null;
let activePinSlug: StoryMapBookSlug | null = null;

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
  const jerusalem = group.filter(
    (item) =>
      item.stop.longitude >= 34.2 &&
      item.stop.longitude <= 36.2 &&
      item.stop.latitude >= 30.8 &&
      item.stop.latitude <= 33.4,
  ).length;
  const babylon = group.filter(
    (item) =>
      item.stop.longitude >= 43.5 &&
      item.stop.longitude <= 46.5 &&
      item.stop.latitude >= 31.5 &&
      item.stop.latitude <= 33.5,
  ).length;
  const place =
    jerusalem >= Math.ceil(group.length * 0.6)
      ? "Jerusalem"
      : babylon >= Math.ceil(group.length * 0.5)
        ? "Babylon"
        : group[0]?.stop.placeName ?? "this map";
  return `${group.length} stories near ${place}`;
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
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const box = pinBoxAt(stop, next.x, next.y, pinSize);
    const hit = chromeRects(map).find(
      (chrome) => box.left < chrome.right + 4 && box.right > chrome.left - 4 && box.top < chrome.bottom + 4 && box.bottom > chrome.top - 4,
    );
    if (!hit) return next;
    const down = hit.bottom + 4 + pinAnchor(stop, pinSize).anchorY;
    const right = hit.right + 4 + pinAnchor(stop, pinSize).anchorX;
    if (down <= size.y - pinAnchor(stop, pinSize).anchorY - 4) next = nudgeAnchorIntoView(stop, next.x, down, size, pinSize);
    else next = nudgeAnchorIntoView(stop, right, next.y, size, pinSize);
  }
  return next;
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

function boxHitsChrome(box: PinBox, map: LeafletMap) {
  return chromeRects(map).some(
    (chrome) => box.left < chrome.right + 4 && box.right > chrome.left - 4 && box.top < chrome.bottom + 4 && box.bottom > chrome.top - 4,
  );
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
  const cx0 = members.reduce((sum, item) => sum + item.x, 0) / members.length;
  const cy0 = members.reduce((sum, item) => sum + item.y, 0) / members.length;
  const clusterStop = { displayLon: undefined } as StoryMapStop;
  const nudged = avoidChrome(clusterStop, cx0, cy0, map);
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
    html: `<button type="button" class="story-map-cluster" data-cluster="${key}" aria-label="${label}"><span class="story-map-cluster-faces">${faces}</span><span class="story-map-cluster-count">${members.length}</span></button>`,
  });
  const marker = leaflet.marker(map.containerPointToLatLng([nudged.x, nudged.y]), { icon, keyboard: false });
  marker.addTo(map);
  record.markers.push(marker);
  record.groups.push({ members, marker });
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
      ? `<button type="button" class="story-map-pin is-signpost" data-slug="${stop.slug}" aria-label="${stop.pinAlt}" aria-expanded="false"><span class="story-map-signpost-label">Shushan is this way</span>${face}<span class="story-map-signpost-arrow" aria-hidden="true"></span></button>`
      : `<button type="button" class="story-map-pin${compact ? " is-compact" : ""}" data-slug="${stop.slug}" data-pin-size="${pinSize}" aria-label="${stop.pinAlt}" aria-expanded="false">${face}</button>`,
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
  clearClusters(map);

  const points = stops.map((stop) => {
    const point = map.latLngToContainerPoint(storyMapDisplayLatLng(stop));
    // Cover zoom can crop an edge story. Keep that story on the map by
    // nudging it into the frame instead of hiding it.
    const nudged = nudgeAnchorIntoView(stop, point.x, point.y, size);
    const box = pinBoxAt(stop, nudged.x, nudged.y);
    return { stop, x: nudged.x, y: nudged.y, box, onScreen: true };
  });

  // Cluster from the painted coordinates. Chrome nudges happen after grouping
  // so a title card or zoom button cannot pull distant stories into one pile.
  const visible = points;
  const activeItem = visible.find((item) => item.stop.slug === activePinSlug) ?? null;
  // Esther's signpost stays separate. It sits on the east edge and is wider than a pin.
  const clusterable = visible.filter(
    (item) => item.stop.slug !== activePinSlug && item.stop.displayLon == null,
  );
  const parent = clusterable.map((_, index) => index);
  const find = (index: number): number => (parent[index] === index ? index : (parent[index] = find(parent[index])));
  const clusterReach = clusterSizePx() + 12;
  for (let i = 0; i < clusterable.length; i += 1) {
    for (let j = i + 1; j < clusterable.length; j += 1) {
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
      const placed = avoidChrome(item.stop, item.x, item.y, map);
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
        if (stop.displayLon != null || stop.slug === activePinSlug) continue;
        const marker = markers.get(stop.slug);
        const wrap = marker?.getElement();
        if (!marker || !wrap || wrap.style.opacity === "0") continue;
        const point = map.latLngToContainerPoint(marker.getLatLng());
        const pinBox = pinBoxAt(stop, point.x, point.y, markerPinSize(marker, stop));
        const hit = record.groups.find((group) => {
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
    const targets = collectTargets();
    const mobility = (target: (typeof targets)[number]) => {
      if (target.stop.displayLon != null) return 0;
      if (target.cluster) return 1;
      return 2;
    };
    for (let pass = 0; pass < 24; pass += 1) {
      let moved = false;
      for (let i = 0; i < targets.length; i += 1) {
        for (let j = i + 1; j < targets.length; j += 1) {
          const a = boxOf(targets[i]);
          const b = boxOf(targets[j]);
          if (!boxesOverlap(a, b, 8)) continue;
          const mover = mobility(targets[j]) >= mobility(targets[i]) ? targets[j] : targets[i];
          const other = mover === targets[j] ? targets[i] : targets[j];
          const dx = mover.x - other.x || 1;
          const dy = mover.y - other.y;
          const dist = Math.hypot(dx, dy) || 1;
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left) + 8;
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + 8;
          const push = Math.max(10, Math.min(overlapX, overlapY));
          mover.x += (dx / dist) * push;
          mover.y += (dy / dist) * push;
          const nudged = avoidChrome(mover.stop, mover.x, mover.y, map, mover.pinSize);
          mover.x = nudged.x;
          mover.y = nudged.y;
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
              : null;
      if (!mover) break;
      const occupied = targets.filter((target) => target !== mover).map((target) => boxOf(target));
      const slots: Array<{ x: number; y: number }> = [];
      const moverSize = mover.cluster ? clusterSizePx() : pinSize;
      const pad = moverSize / 2 + 4;
      for (let y = pad; y <= size.y - pad; y += 4) {
        for (let x = pad; x <= size.x - pad; x += 4) {
          const box = mover.cluster
            ? clusterBoxAt(x, y)
            : { left: x - pinSize / 2, top: y - pinSize / 2, right: x + pinSize / 2, bottom: y + pinSize / 2 };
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
  const [activeSlug, setActiveSlug] = useState<StoryMapBookSlug | null>(null);
  const [satelliteOn, setSatelliteOn] = useState(false);
  const satelliteOnRef = useRef(false);
  satelliteOnRef.current = satelliteOn;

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
    spiderfyMembers = null;
    ensurePinsInView(map, pinStops);
    placeStoryPins(map, pinStops, markersRef.current, leaflet);
    initialTileCoverRef.current = paintedBoundsCoverViewport(map);
    map.setMinZoom(Math.max(MAP_ZOOM_FLOOR, map.getZoom()));
    map.options.zoomAnimation = !prefersReducedMotion();
    window.requestAnimationFrame(() => {
      if (!mapRef.current) return;
      placeStoryPins(mapRef.current, pinStops, markersRef.current, leafletRef.current);
    });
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
    },
    [flyToStop],
  );

  const closeStop = useCallback(() => {
    if (activeStopRef.current?.startCard) markStartCardSeen();
    setActiveSlug(null);
    writeStopHash(null);
    lastPinRef.current?.focus();
    window.requestAnimationFrame(() => {
      const map = mapRef.current;
      const leaflet = leafletRef.current;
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
    if (map) placeStoryPins(map, pinStops, markersRef.current, leafletRef.current);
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
    const hashed = storyMapStopFromHash(window.location.hash);
    if (hashed) openStop(hashed, null, { track: false });
    else if (!startCardSeen()) openStop(STORY_MAP_START_STOP, null, { track: false });

    const onHashChange = () => {
      const next = storyMapStopFromHash(window.location.hash);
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
    const start = async () => {
      const leaflet = await import("leaflet");
      await loadLeafletCss();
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
      window.requestAnimationFrame(() => {
        replacePins();
        window.requestAnimationFrame(replacePins);
      });

      mapRef.current = map;
      setMapReady(true);
    };

    void start();

    return () => {
      cancelled = true;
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
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && activeSlug) {
        event.preventDefault();
        closeStop();
        return;
      }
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
  }, [activeSlug, closeStop, openStop]);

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
      satelliteRef.current.addTo(map);
      illustratedRef.current?.remove();
      if (stop?.pin && stop.displayLon != null) {
        map.setView(storyMapTrueLatLng(stop), Math.max(map.getZoom(), 8), { animate: !prefersReducedMotion() });
      }
    } else {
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
  };

  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(map.getZoom() + delta, { animate: !prefersReducedMotion() });
  };

  return (
    <div className={`story-map-page${enhanced ? " is-enhanced" : ""}${activeStop ? " is-card-open" : ""}${mapReady ? " is-map-ready" : ""}${satelliteOn ? " is-satellite" : ""}`}>
      <script
        dangerouslySetInnerHTML={{
          __html: "document.currentScript&&document.currentScript.parentElement&&document.currentScript.parentElement.classList.add('is-enhanced')",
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
            onClick={toggleSatellite}
          >
            {satelliteOn ? "Story map" : "See the real place"}
          </button>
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
    </div>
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
