import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { STORY_MAP_STOP_IDS, STORY_MAP_STOPS } from "@/data/story-map-stops";
import {
  STORY_MAP_STREET_VIEWS,
  STORY_MAP_STREET_VIEW_LEFT_OUT,
  STORY_MAP_STREET_VIEW_STOP_IDS,
  storyMapGoogleMapsEmbedKey,
  storyMapLookAroundAvailable,
  storyMapLookAroundCaption,
  storyMapLookAroundCredit,
  storyMapStreetView,
  storyMapStreetViewEmbedUrl,
} from "@/lib/story-map-streetview";

const root = process.cwd();

test("Look around data only references real story-map stop ids", () => {
  const stopIds = new Set<string>(STORY_MAP_STOP_IDS);
  assert.equal(STORY_MAP_STREET_VIEW_STOP_IDS.length, 26);
  for (const id of Object.keys(STORY_MAP_STREET_VIEWS)) {
    assert.equal(stopIds.has(id), true, id);
    assert.equal(STORY_MAP_STOP_IDS.includes(id as (typeof STORY_MAP_STOP_IDS)[number]), true, id);
    const view = storyMapStreetView(id);
    assert.ok(view, id);
    assert.equal(typeof view?.pano, "string");
    assert.equal(view!.pano.length > 0, true, id);
    assert.equal(view!.fov, 90);
    assert.equal(typeof view!.heading, "number");
    assert.equal(typeof view!.pitch, "number");
    assert.match(view!.label, /\S/);
    assert.match(view!.copyright, /^© /);
  }

  for (const id of STORY_MAP_STREET_VIEW_LEFT_OUT) {
    assert.equal(stopIds.has(id), true, id);
    assert.equal(storyMapStreetView(id), null, id);
  }

  assert.equal(storyMapStreetView("noah")?.pano, "CAoSF0NJSE0wb2dLRUlDQWdJQ3U1UGlleHdF");
  assert.equal(storyMapStreetView("noah")?.heading, 205);
  assert.equal(storyMapStreetView("creation"), null);
  assert.equal(storyMapStreetView("not-a-stop"), null);
  assert.equal(storyMapStreetView(STORY_MAP_STOPS["noah-and-gods-big-promise"].id)?.label, "Snowy top of Mount Ararat under blue sky");
});

test("Look around stays off without a Maps embed key and only for curated stops", () => {
  assert.equal(storyMapGoogleMapsEmbedKey(""), null);
  assert.equal(storyMapGoogleMapsEmbedKey("   "), null);
  assert.equal(storyMapGoogleMapsEmbedKey("embed-key"), "embed-key");
  assert.equal(storyMapLookAroundAvailable("noah", null), false);
  assert.equal(storyMapLookAroundAvailable("noah", ""), false);
  assert.equal(storyMapLookAroundAvailable("noah", "embed-key"), true);
  assert.equal(storyMapLookAroundAvailable("creation", "embed-key"), false);
  assert.equal(storyMapLookAroundAvailable("adam-and-eve", "embed-key"), false);
  assert.equal(storyMapLookAroundAvailable("moses", "embed-key"), false);

  const url = storyMapStreetViewEmbedUrl("embed-key", storyMapStreetView("noah")!);
  assert.equal(
    url,
    "https://www.google.com/maps/embed/v1/streetview?key=embed-key&pano=CAoSF0NJSE0wb2dLRUlDQWdJQ3U1UGlleHdF&heading=205&pitch=5&fov=90",
  );
  assert.equal(
    storyMapLookAroundCaption(storyMapStreetView("noah")!),
    "You're looking at Snowy top of Mount Ararat under blue sky. Drag to look around!",
  );
  assert.equal(storyMapLookAroundCredit(storyMapStreetView("noah")!), "Photo: © Ahmed Chaaban");
});

test("Look around keeps the iframe off the page until tap and off uncurated stops", () => {
  const stops = fs.readFileSync(path.join(root, "app/map/StoryMapStops.tsx"), "utf8");
  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  const button = fs.readFileSync(path.join(root, "app/map/LookAroundButton.tsx"), "utf8");
  const overlay = fs.readFileSync(path.join(root, "app/map/LookAroundOverlay.tsx"), "utf8");
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  const data = fs.readFileSync(path.join(root, "lib/story-map-streetview.ts"), "utf8");

  assert.match(stops, /<LookAroundButton stopId=\{stop\.id\} \/>/);
  assert.doesNotMatch(stops, /<iframe/);
  assert.doesNotMatch(page, /<iframe/);
  assert.doesNotMatch(client, /<iframe/);
  assert.doesNotMatch(button, /<iframe/);
  assert.match(button, /storyMapLookAroundAvailable\(stopId\)/);
  assert.match(button, /Look around/);
  assert.match(overlay, /<iframe/);
  assert.match(overlay, /loading="lazy"/);
  assert.match(overlay, /width=\{frame\.width\}/);
  assert.match(overlay, /height=\{frame\.height\}/);
  assert.match(overlay, /story-map-look-around-stage/);
  assert.match(overlay, /referrerPolicy="strict-origin-when-cross-origin"/);
  assert.doesNotMatch(overlay, /no-referrer/);
  assert.match(overlay, /title=\{`Street View: \$\{view\.label\}`\}/);
  assert.match(client, /lookAroundStopId \? <LookAroundOverlay/);
  assert.match(client, /trackMapLookAroundOpen\(window, \{ stop_id: stopId \}\)/);
  assert.match(data, /satisfies Partial<Record<StoryMapStopId, StoryMapStreetView>>/);
  assert.match(data, /NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY/);
  assert.doesNotMatch(data, /AIza/);
  assert.doesNotMatch(client, /AIza/);
  assert.doesNotMatch(overlay, /AIza/);
  assert.doesNotMatch(button, /AIza/);
});
