import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { resources } from "@/app/resources";
import {
  STORY_MAP_BOOK_SLUGS,
  STORY_MAP_STOP_IDS,
  STORY_MAP_STOPS,
} from "@/data/story-map-stops";
import { sitemapXml } from "@/lib/sitemap";
import { siteNavItems } from "@/lib/site-nav";
import {
  EOX_S2CLOUDLESS_2016_URL,
  STORY_MAP_ATTRIBUTION,
  STORY_MAP_FRAME_ASPECT,
  STORY_MAP_PIN_HIT_MIN,
  STORY_MAP_PIN_SIZE,
  STORY_MAP_PORTRAIT_QUERY,
  STORY_MAP_TILES,
  neighborStop,
  stopIsInsideMapBounds,
  storyMapStopFromHash,
  storyMapStopLatLngs,
  storyMapStopsInBibleOrder,
  storyMapUrlWithStopHash,
} from "@/lib/story-map";
import { storyMapBookAnchorText } from "@/lib/story-map-books";
import { SITE_ORIGIN } from "@/lib/site-routes";

const root = process.cwd();

test("story map stops use the exact Phase 1 copy and matching books", () => {
  assert.deepEqual([...STORY_MAP_BOOK_SLUGS], [
    "noah-and-gods-big-promise",
    "moses-and-the-red-sea",
    "daniel-and-the-lions",
  ]);

  const noah = STORY_MAP_STOPS["noah-and-gods-big-promise"];
  assert.equal(noah.placeName, "Mount Ararat");
  assert.equal(noah.modernLocation, "eastern Turkey");
  assert.equal(noah.traditionalLabel, "traditional site");
  assert.equal(noah.scripture, "Genesis 6–9 (KJV)");
  assert.equal(
    noah.story,
    "God told Noah to build a big boat called an ark. Noah obeyed, and the animals came aboard two by two. It rained and rained, but God kept Noah's family safe. When the flood was over, God put a rainbow in the sky as His promise.",
  );
  assert.equal(noah.wonder, "What do you think the animals sounded like inside the ark?");

  const moses = STORY_MAP_STOPS["moses-and-the-red-sea"];
  assert.equal(moses.placeName, "The Red Sea crossing");
  assert.equal(moses.modernLocation, "exact place unknown");
  assert.equal(moses.traditionalLabel, "traditional site");
  assert.equal(moses.scripture, "Exodus 14 (KJV)");
  assert.equal(
    moses.story,
    "God's people were leaving Egypt, and the Red Sea was in front of them. Moses lifted his rod, and God made a dry path right through the water! Everyone walked across safely, and they sang to thank God.",
  );
  assert.equal(moses.wonder, "How would it feel to walk between walls of water?");

  const daniel = STORY_MAP_STOPS["daniel-and-the-lions"];
  assert.equal(daniel.placeName, "Babylon");
  assert.equal(daniel.modernLocation, "near Hillah in modern Iraq");
  assert.equal(daniel.traditionalSite, false);
  assert.equal(daniel.scripture, "Daniel 6 (KJV)");
  assert.equal(
    daniel.story,
    "Daniel loved God and prayed to Him every day, even when the king's new law said not to. Daniel was put in a den of hungry lions. But God sent His angel to shut the lions' mouths, and in the morning Daniel was safe!",
  );
  assert.equal(daniel.wonder, "What would you like to talk to God about today?");

  for (const slug of STORY_MAP_BOOK_SLUGS) {
    const book = books.find((item) => item.slug === slug);
    assert.ok(book, slug);
    assert.equal(book?.status, "available");
    assert.equal(stopIsInsideMapBounds(STORY_MAP_STOPS[slug]), true, slug);
    const printable = STORY_MAP_STOPS[slug].printableHref;
    assert.ok(printable);
    assert.equal(fs.existsSync(path.join(root, "public", printable!.replace(/^\//, ""))), true, printable!);
    assert.ok(resources.some((resource) => resource.href === printable));
  }

  assert.equal(books.find((book) => book.slug === "moses-and-the-red-sea")?.scriptureReference, "Exodus 14");
  assert.equal(books.find((book) => book.slug === "the-birth-of-moses")?.scriptureReference, "Exodus 1-2");
});

test("each stop has a stable short hash id for /map#id deep links", () => {
  assert.deepEqual([...STORY_MAP_STOP_IDS], ["noah", "moses", "daniel"]);
  assert.equal(STORY_MAP_STOPS["noah-and-gods-big-promise"].id, "noah");
  assert.equal(STORY_MAP_STOPS["moses-and-the-red-sea"].id, "moses");
  assert.equal(STORY_MAP_STOPS["daniel-and-the-lions"].id, "daniel");
  assert.equal(
    new Set(STORY_MAP_BOOK_SLUGS.map((slug) => STORY_MAP_STOPS[slug].id)).size,
    STORY_MAP_BOOK_SLUGS.length,
  );

  assert.equal(storyMapStopFromHash("#noah")?.slug, "noah-and-gods-big-promise");
  assert.equal(storyMapStopFromHash("moses")?.slug, "moses-and-the-red-sea");
  assert.equal(storyMapStopFromHash("#daniel")?.placeName, "Babylon");
  assert.equal(storyMapStopFromHash(""), null);
  assert.equal(storyMapStopFromHash("#"), null);
  assert.equal(storyMapStopFromHash("#Noah"), null);
  assert.equal(storyMapStopFromHash("#unknown"), null);
  assert.equal(storyMapStopFromHash("#noah-and-gods-big-promise"), null);
  assert.equal(storyMapStopFromHash("#noah/extra"), null);
  assert.equal(storyMapStopFromHash("#%E0%A4%A"), null);

  assert.equal(storyMapUrlWithStopHash("/map", "", STORY_MAP_STOPS["noah-and-gods-big-promise"]), "/map#noah");
  assert.equal(storyMapUrlWithStopHash("/map", "?from=book", STORY_MAP_STOPS["moses-and-the-red-sea"]), "/map?from=book#moses");
  assert.equal(storyMapUrlWithStopHash("/map", "", null), "/map");

  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  assert.match(client, /storyMapStopFromHash\(window\.location\.hash\)/);
  assert.match(client, /history\.replaceState/);
  assert.match(client, /storyMapUrlWithStopHash/);
  assert.doesNotMatch(client, /history\.pushState/);
  assert.match(client, /hashchange/);
});

test("Bible-order neighbors walk Noah, Moses, then Daniel", () => {
  const order = storyMapStopsInBibleOrder().map((stop) => stop.slug);
  assert.deepEqual(order, [...STORY_MAP_BOOK_SLUGS]);
  assert.equal(neighborStop("noah-and-gods-big-promise", "back"), null);
  assert.equal(neighborStop("noah-and-gods-big-promise", "next")?.slug, "moses-and-the-red-sea");
  assert.equal(neighborStop("moses-and-the-red-sea", "next")?.slug, "daniel-and-the-lions");
  assert.equal(neighborStop("daniel-and-the-lions", "next"), null);
});

test("each stop is server-rendered with crawlable story text and a real book link", () => {
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  const stops = fs.readFileSync(path.join(root, "app/map/StoryMapStops.tsx"), "utf8");
  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  assert.match(page, /<StoryMapStops \/>/);
  assert.match(page, /<StoryMapClient>/);
  assert.match(stops, /storyMapStopsInBibleOrder/);
  assert.match(stops, /stop\.placeName/);
  assert.match(stops, /stop\.story/);
  assert.match(stops, /stop\.scripture/);
  assert.match(stops, /I wonder:/);
  assert.match(stops, /href=\{`\/book\/\$\{stop\.slug\}`\}/);
  assert.match(stops, /storyMapBookAnchorText/);
  assert.doesNotMatch(client, /Read the whole story/);
  assert.doesNotMatch(client, /stop\.story/);

  assert.equal(storyMapBookAnchorText("noah-and-gods-big-promise"), "Noah and God's Big Promise Bible story for kids");
  assert.equal(storyMapBookAnchorText("moses-and-the-red-sea"), "Moses and the Red Sea Bible story for kids");
  assert.equal(storyMapBookAnchorText("daniel-and-the-lions"), "Daniel and the Lions Bible story for kids");
  for (const slug of STORY_MAP_BOOK_SLUGS) {
    const book = books.find((item) => item.slug === slug);
    assert.equal(storyMapBookAnchorText(slug), `${book?.title} Bible story for kids`);
  }
});

test("sitemap and nav exclude /map, and the page is noindex", () => {
  const xml = sitemapXml();
  assert.equal(xml.includes(`${SITE_ORIGIN}/map`), false);
  assert.equal(xml.includes("/map<"), false);
  assert.equal(
    siteNavItems.some((item) => item.href === "/map"),
    false,
  );
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  assert.match(page, /index:\s*false/);
  assert.match(page, /follow:\s*false/);
  assert.match(page, /pageMetadata\(/);
});

test("satellite tiles stay on the commercial 2016 EOX layer", () => {
  assert.equal(
    EOX_S2CLOUDLESS_2016_URL,
    "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
  );
  assert.equal(EOX_S2CLOUDLESS_2016_URL.includes("2018"), false);
  assert.equal(EOX_S2CLOUDLESS_2016_URL.includes("2020"), false);
  assert.match(STORY_MAP_ATTRIBUTION.eox, /Sentinel-2 cloudless 2016/);
  assert.match(STORY_MAP_ATTRIBUTION.openBible, /OpenBible\.info, CC BY 4\.0/);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/map/tiles/manifest.json"), "utf8")) as {
    placeholder: boolean;
    tilePixelSize: number;
    minZoom: number;
    bounds: { west: number; south: number; east: number; north: number };
  };
  assert.equal(manifest.placeholder, false);
  assert.equal(manifest.tilePixelSize, 512);
  assert.equal(manifest.minZoom, 5);
  assert.deepEqual(manifest.bounds, { west: 24, south: 24, east: 47.04, north: 42 });
  assert.equal(fs.existsSync(path.join(root, "public/map/tiles/5")), true);
  assert.equal(fs.existsSync(path.join(root, "public/map/lqip.webp")), true);
  assert.equal(fs.existsSync(path.join(root, "art-staging")), false);
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  assert.match(page, /rel="preload" href="\/map\/lqip\.webp"/);
  assert.match(page, /INITIAL_MAP_TILE_HREFS/);
  const stops = fs.readFileSync(path.join(root, "app/map/StoryMapStops.tsx"), "utf8");
  assert.match(stops, /loading="lazy"/);
  assert.equal(STORY_MAP_TILES.maxZoom, 7);
  assert.equal(STORY_MAP_PIN_SIZE >= STORY_MAP_PIN_HIT_MIN, true);
  assert.equal(STORY_MAP_PIN_HIT_MIN, 44);
  assert.equal(storyMapStopLatLngs().length, 3);
  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  const css = fs.readFileSync(path.join(root, "app/map/map.css"), "utf8");
  assert.match(client, /fitBounds/);
  assert.match(client, /storyMapStopLatLngs/);
  assert.match(client, /See the whole map/);
  assert.match(client, /onClick=\{fitStoryBounds\}/);
  assert.match(client, /Tap a friend to visit their story/);
  assert.match(client, /story-map-chip/);
  assert.match(client, /openStop\(stop\)/);
  assert.equal(STORY_MAP_PORTRAIT_QUERY, "(max-width: 767px) and (orientation: portrait)");
  assert.equal(STORY_MAP_FRAME_ASPECT > 1 && STORY_MAP_FRAME_ASPECT < 1.2, true);
  assert.match(css, /100vw \* 1\.18/);
  assert.match(css, /story-map-dock-main/);
  assert.match(css, /#f7efdd/);
  assert.doesNotMatch(client, /matches \? 8 : 7/);
  assert.match(css, /min-width:\s*44px/);
  assert.match(css, /min-height:\s*44px/);
  for (const slug of STORY_MAP_BOOK_SLUGS) {
    for (const width of [64, 128, 192, 256]) {
      assert.equal(fs.existsSync(path.join(root, `public/map/pins/${slug}-${width}.webp`)), true);
      assert.equal(fs.existsSync(path.join(root, `public/map/pins/${slug}-${width}.avif`)), true);
    }
    for (const width of [480, 960, 1440]) {
      assert.equal(fs.existsSync(path.join(root, `public/map/scenes/${slug}-${width}.webp`)), true);
      assert.equal(fs.existsSync(path.join(root, `public/map/scenes/${slug}-${width}.avif`)), true);
    }
  }
});
