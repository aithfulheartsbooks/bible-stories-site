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
  STORY_MAP_TILES,
  neighborStop,
  pinImageSet,
  storyMapStopFromHash,
  storyMapStopLatLngs,
  storyMapStopsInBibleOrder,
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
const MAP_ZOOM_FLOOR = 4;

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
  return selectors.flatMap((selector) => {
    const node = document.querySelector(selector);
    if (!node) return [];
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
  });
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

function stopsAreClear(map: LeafletMap, stops: readonly StoryMapStop[]) {
  return stops.every((stop) => pinIsClear(map.latLngToContainerPoint([stop.latitude, stop.longitude]), map));
}

function panMapBy(map: LeafletMap, dx: number, dy: number) {
  const size = map.getSize();
  const target = map.containerPointToLatLng([size.x / 2 + dx, size.y / 2 + dy]);
  map.setView(target, map.getZoom(), { animate: false });
}

function panStopsClearOfChrome(map: LeafletMap, stops: readonly StoryMapStop[]) {
  if (stopsAreClear(map, stops)) return true;
  const start = map.getCenter();
  const zoom = map.getZoom();
  const steps = [-180, -140, -100, -60, -30, 0, 30, 60, 100, 140, 180];
  for (const dx of steps) {
    for (const dy of steps) {
      map.setView(start, zoom, { animate: false });
      panMapBy(map, dx, dy);
      if (stopsAreClear(map, stops)) return true;
    }
  }
  map.setView(start, zoom, { animate: false });
  return false;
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

export default function StoryMapClient({ children }: { children: ReactNode }) {
  const stops = useMemo(() => storyMapStopsInBibleOrder(), []);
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

  const activeStop = activeSlug ? stops.find((stop) => stop.slug === activeSlug) ?? null : null;
  activeStopRef.current = activeStop;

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

    if (isFramedMap()) {
      // Cover the framed stage. A taller portrait frame zooms in until the
      // painted map fills it; a short landscape frame matches the map aspect.
      map.setMaxBounds(mapBounds);
      const cover = map.getBoundsZoom(mapBounds, true);
      map.setView(mapBounds.getCenter(), cover, { animate: false });
      if (!stopsAreClear(map, stops)) panStopsClearOfChrome(map, stops);
      map.setMinZoom(Math.max(MAP_ZOOM_FLOOR, map.getZoom()));
      map.options.zoomAnimation = !prefersReducedMotion();
      return;
    }

    const cover = map.getBoundsZoom(mapBounds, true);
    const stopBounds = fitStopBounds(map, leaflet, stops);
    const fitted = map.getZoom();

    // Prefer cover zoom so the painted map fills the viewport. If every stop
    // can sit clear of the overlay UI at that zoom, stay there.
    map.setView(stopBounds.getCenter(), cover, { animate: false });
    let cleared = panStopsClearOfChrome(map, stops);
    if (!cleared) {
      const startZoom = Math.min(cover, Math.max(fitted, MAP_ZOOM_FLOOR));
      for (let zoom = startZoom; zoom >= MAP_ZOOM_FLOOR; zoom -= 0.1) {
        map.setView(stopBounds.getCenter(), zoom, { animate: false });
        if (panStopsClearOfChrome(map, stops)) {
          cleared = true;
          break;
        }
      }
    }
    if (!cleared) {
      fitStopBounds(map, leaflet, stops);
      panStopsClearOfChrome(map, stops);
    }
    panPaintedMapToCoverViewport(map, stops);
    if (!stopsAreClear(map, stops)) panStopsClearOfChrome(map, stops);
    panPaintedMapToCoverViewport(map, stops);
    // Tile images extend past the geographic bounds. On a short landscape view
    // that overflow can cover the viewport even when the bounds themselves cannot.
    if (!paintedBoundsCoverViewport(map)) {
      panTilesToCoverViewport(map, stops);
      const tiles = tileLayerBox(map);
      const size = map.getSize();
      initialTileCoverRef.current = Boolean(
        tiles && tiles.left <= 1 && tiles.top <= 1 && tiles.right >= size.x - 1 && tiles.bottom >= size.y - 1,
      );
    } else {
      initialTileCoverRef.current = true;
    }
    syncStoryMaxBounds(map, leaflet);

    const chosen = map.getZoom();
    // Cover zoom is the usual minimum. On a tall phone that minimum can hide a
    // stop, so allow zooming out just far enough for the whole stop set.
    map.setMinZoom(Math.max(MAP_ZOOM_FLOOR, Math.min(cover, chosen)));
    map.options.zoomAnimation = !prefersReducedMotion();
  }, [stops]);

  const revealStop = useCallback((stop: StoryMapStop) => {
    const map = mapRef.current;
    if (!map) return;
    const target: [number, number] = [stop.latitude, stop.longitude];
    const point = map.latLngToContainerPoint(target);
    const size = map.getSize();
    const mapBox = map.getContainer().getBoundingClientRect();
    let left = 18;
    let top = 18;
    let right = size.x - 18;
    let bottom = size.y - 18;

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

    const desiredX = (left + right) / 2;
    const desiredY = (top + bottom) / 2;
    const nextCenter = map.containerPointToLatLng([
      size.x / 2 + (point.x - desiredX),
      size.y / 2 + (point.y - desiredY),
    ]);
    map.setView(nextCenter, map.getZoom(), { animate: !prefersReducedMotion() });
  }, []);

  const flyToStop = useCallback(
    (stop: StoryMapStop) => {
      const map = mapRef.current;
      if (!map) return;
      const zoom = STORY_MAP_TILES.maxZoom;
      const target: [number, number] = [stop.latitude, stop.longitude];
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
      setActiveSlug(stop.slug);
      writeStopHash(stop);
      if (options?.track !== false) trackMapPinOpen(window, { book_slug: stop.slug });
      flyToStop(stop);
    },
    [flyToStop],
  );

  const closeStop = useCallback(() => {
    setActiveSlug(null);
    writeStopHash(null);
    lastPinRef.current?.focus();
  }, []);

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
        article.setAttribute("aria-modal", "true");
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
  }, [activeStop]);

  useEffect(() => {
    const hashed = storyMapStopFromHash(window.location.hash);
    if (hashed) openStop(hashed, null, { track: false });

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
        if (!mapRef.current || activeStopRef.current || isPortraitStack() || initialTileCoverRef.current) return;
        if (!paintedBoundsCoverViewport(map)) panTilesToCoverViewport(map, stops);
        initialTileCoverRef.current = true;
        if (leafletRef.current) syncStoryMaxBounds(map, leafletRef.current);
      });
      illustratedRef.current = illustrated;
      map.invalidateSize();
      map.setView(bounds.getCenter(), STORY_MAP_TILES.minZoom, { animate: false });

      for (const stop of stops) {
        const images = pinImageSet(stop.slug);
        const icon = leaflet.divIcon({
          className: "story-map-pin-wrap",
          iconSize: [STORY_MAP_PIN_SIZE, STORY_MAP_PIN_SIZE],
          iconAnchor: [STORY_MAP_PIN_SIZE / 2, STORY_MAP_PIN_SIZE / 2],
          html: `<button type="button" class="story-map-pin" data-slug="${stop.slug}" aria-label="${stop.pinAlt}" aria-expanded="false"><span class="story-map-pin-face"><picture><source type="image/avif" srcset="${images.avifSrcSet}" sizes="60px"><img src="${images.src}" srcset="${images.srcSet}" sizes="60px" alt="" width="60" height="60" decoding="async"></picture></span></button>`,
        });
        const marker = leaflet.marker([stop.latitude, stop.longitude], {
          icon,
          keyboard: false,
          title: stop.characterName,
        });
        marker.addTo(map);
        markersRef.current.set(stop.slug, marker);
      }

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
  }, [stops]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (event: Event) => {
      const target = event.target as HTMLElement | null;
      const pin = target?.closest?.(".story-map-pin") as HTMLButtonElement | null;
      if (!pin) return;
      const slug = pin.dataset.slug;
      const stop = stops.find((item) => item.slug === slug);
      if (!stop) return;
      openStop(stop, pin);
    };
    map.getContainer().addEventListener("click", onClick);
    return () => map.getContainer().removeEventListener("click", onClick);
  }, [mapReady, openStop, stops]);

  useEffect(() => {
    for (const stop of stops) {
      const marker = markersRef.current.get(stop.slug);
      const button = marker?.getElement()?.querySelector(".story-map-pin");
      if (button) button.setAttribute("aria-expanded", stop.slug === activeSlug ? "true" : "false");
    }
  }, [activeSlug, mapReady, stops]);

  useEffect(() => {
    if (!mapReady) return;
    const stop = activeStopRef.current;
    if (stop) flyToStop(stop);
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
    if (!activeStop || !card) return;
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
    if (next) {
      map.setMaxZoom(EOX_S2CLOUDLESS_2016_MAX_ZOOM);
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
    } else {
      satelliteRef.current?.remove();
      illustratedRef.current?.addTo(map);
      map.setMaxZoom(STORY_MAP_TILES.maxZoom);
      if (map.getZoom() > STORY_MAP_TILES.maxZoom) map.setZoom(STORY_MAP_TILES.maxZoom);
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
            <p className="story-map-kicker">Phase 1 preview</p>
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
          <p className="story-map-hint">Three stops for now · more stories coming</p>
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
            {stops.map((stop) => {
              const images = pinImageSet(stop.slug);
              return (
                <button
                  key={stop.slug}
                  type="button"
                  className="story-map-chip"
                  onClick={() => openStop(stop)}
                >
                  <span className="story-map-chip-face">
                    <img src={images.src} srcSet={images.srcSet} sizes="72px" alt="" width={72} height={72} decoding="async" />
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
