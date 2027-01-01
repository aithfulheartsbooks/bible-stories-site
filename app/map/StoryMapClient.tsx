"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker, TileLayer } from "leaflet";
import {
  EOX_S2CLOUDLESS_2016_MAX_ZOOM,
  EOX_S2CLOUDLESS_2016_URL,
  STORY_MAP_ATTRIBUTION,
  STORY_MAP_BOUNDS,
  STORY_MAP_TILES,
  neighborStop,
  pinImageSet,
  storyMapStopFromHash,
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

export default function StoryMapClient({ children }: { children: ReactNode }) {
  const stops = useMemo(() => storyMapStopsInBibleOrder(), []);
  const mapNode = useRef<HTMLDivElement | null>(null);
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

  const [mapReady, setMapReady] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const [activeSlug, setActiveSlug] = useState<StoryMapBookSlug | null>(null);
  const [satelliteOn, setSatelliteOn] = useState(false);

  const activeStop = activeSlug ? stops.find((stop) => stop.slug === activeSlug) ?? null : null;
  activeStopRef.current = activeStop;

  const overviewPadding = useCallback(() => {
    const map = mapRef.current;
    const size = map?.getSize();
    const mapBox = map?.getContainer().getBoundingClientRect();
    const pinPad = 36;
    let top = pinPad;
    let left = pinPad;
    let right = pinPad;
    let bottom = pinPad;
    if (!size || !mapBox) {
      return { paddingTopLeft: [left, top] as [number, number], paddingBottomRight: [right, bottom] as [number, number] };
    }

    const title = document.querySelector(".story-map-title-card")?.getBoundingClientRect();
    if (title) top = Math.max(top, title.bottom - mapBox.top + 16);

    const credits = document.querySelector(".story-map-credits")?.getBoundingClientRect();
    if (credits && credits.height > 0) {
      if (credits.top > mapBox.top + mapBox.height / 2) {
        bottom = Math.max(bottom, mapBox.bottom - credits.top + 12);
      } else {
        top = Math.max(top, credits.bottom - mapBox.top + 12);
      }
    }

    const tools = document.querySelector(".story-map-tools")?.getBoundingClientRect();
    if (tools) {
      right = Math.max(right, Math.min(56, mapBox.right - tools.left + 8));
    }

    const fit = document.querySelector(".story-map-fit")?.getBoundingClientRect();
    if (fit && fit.top > mapBox.top + mapBox.height / 2) {
      bottom = Math.max(bottom, mapBox.bottom - fit.top + 8);
    }

    const maxPadX = Math.max(pinPad, size.x - 160);
    const maxPadY = Math.max(pinPad, size.y - 160);
    return {
      paddingTopLeft: [Math.min(left, maxPadX), Math.min(top, maxPadY)] as [number, number],
      paddingBottomRight: [Math.min(right, maxPadX), Math.min(bottom, maxPadY)] as [number, number],
    };
  }, []);

  const fitStoryBounds = useCallback(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const bounds = leaflet.latLngBounds(
      [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
      [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
    );
    const padding = overviewPadding();
    const snap = map.options.zoomSnap;
    map.options.zoomSnap = 0;
    map.fitBounds(bounds, {
      animate: false,
      ...padding,
    });
    map.options.zoomSnap = snap;
  }, [overviewPadding]);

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
    if (title) top = Math.max(top, title.bottom - mapBox.top + 12);

    const card = document.querySelector(".story-map-card")?.getBoundingClientRect();
    if (card) {
      const sheet = card.width > size.x * 0.72;
      if (sheet) bottom = Math.min(bottom, card.top - mapBox.top - 16);
      else right = Math.min(right, card.left - mapBox.left - 16);
    }

    const tools = document.querySelector(".story-map-tools")?.getBoundingClientRect();
    if (tools) {
      const sheet = Boolean(card && card.width > size.x * 0.72);
      if (sheet) left = Math.max(left, tools.right - mapBox.left + 12);
      else right = Math.min(right, tools.left - mapBox.left - 12);
    }

    const desiredX = (left + right) / 2;
    const desiredY = (top + bottom) / 2;
    map.panBy([point.x - desiredX, point.y - desiredY], { animate: !prefersReducedMotion() });
  }, []);

  const flyToStop = useCallback(
    (stop: StoryMapStop) => {
      const map = mapRef.current;
      if (!map) return;
      const zoom = Math.max(map.getZoom(), window.matchMedia("(min-width: 768px)").matches ? 8 : 7);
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
      if (cancelled || !mapNode.current || mapRef.current) return;
      leafletRef.current = leaflet;

      const bounds = leaflet.latLngBounds(
        [STORY_MAP_BOUNDS.south, STORY_MAP_BOUNDS.west],
        [STORY_MAP_BOUNDS.north, STORY_MAP_BOUNDS.east],
      );

      const map = leaflet.map(mapNode.current, {
        zoomControl: false,
        attributionControl: false,
        minZoom: STORY_MAP_TILES.minZoom,
        maxZoom: STORY_MAP_TILES.maxZoom,
        maxBounds: bounds.pad(0.18),
        maxBoundsViscosity: 0.7,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 80,
        inertia: !prefersReducedMotion(),
        zoomAnimation: !prefersReducedMotion(),
        fadeAnimation: !prefersReducedMotion(),
        markerZoomAnimation: !prefersReducedMotion(),
      });

      const illustrated = leaflet.tileLayer(STORY_MAP_TILES.url, {
        minZoom: STORY_MAP_TILES.minZoom,
        maxZoom: STORY_MAP_TILES.maxZoom,
        tileSize: STORY_MAP_TILES.tileSize,
        bounds,
        noWrap: true,
        errorTileUrl: "",
        keepBuffer: 2,
      });
      illustrated.addTo(map);
      illustratedRef.current = illustrated;
      map.invalidateSize();
      const snap = map.options.zoomSnap;
      map.options.zoomSnap = 0;
      map.fitBounds(bounds, {
        animate: false,
        paddingTopLeft: [40, 120],
        paddingBottomRight: [72, 140],
      });
      map.options.zoomSnap = snap;

      for (const stop of stops) {
        const images = pinImageSet(stop.slug);
        const icon = leaflet.divIcon({
          className: "story-map-pin-wrap",
          iconSize: [64, 64],
          iconAnchor: [32, 32],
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

    const idle = window.requestIdleCallback?.(() => {
      void start();
    }, { timeout: 900 });
    const fallback = window.setTimeout(() => {
      void start();
    }, 200);

    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback?.(idle);
      window.clearTimeout(fallback);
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
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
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
          minZoom: STORY_MAP_TILES.minZoom,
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
      <button
        type="button"
        className="story-map-skip"
        onClick={() => {
          document.querySelector<HTMLButtonElement>(".story-map-pin")?.focus();
        }}
      >
        Skip to story stops
      </button>
      <div className="story-map-shell">
        <img
          className="story-map-poster"
          src="/map/poster-780.webp"
          srcSet="/map/poster-780.webp 780w, /map/poster.webp 1400w, /map/poster-2160.webp 2160w"
          sizes="100vw"
          alt="Illustrated storybook map of the Bible lands, placeholder until the finished painting arrives"
          width={1400}
          height={1261}
          fetchPriority="high"
        />
        <div ref={mapNode} className="story-map-canvas" />

        <div className="story-map-top">
          <div className="story-map-title-card">
            <p className="story-map-kicker">Phase 1 preview</p>
            <h1>Bible Story Map</h1>
            <p>Tap a friend to visit their story. Pinch or drag to look around.</p>
          </div>
          <a className="story-map-home" href="/">
            Home
          </a>
        </div>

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
            className="story-map-tool"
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

        <div className="story-map-credits">
          {satelliteOn ? <p>{STORY_MAP_ATTRIBUTION.eox}</p> : null}
          <p>{STORY_MAP_ATTRIBUTION.openBible}</p>
          <p>Placeholder map art until the finished illustration is swapped in.</p>
          <p>Soft watercolor illustrations from the Bible Stories for Little Hearts books.</p>
        </div>
      </div>
      <button type="button" className="story-map-fit" onClick={fitStoryBounds}>
        See the whole map
      </button>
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
