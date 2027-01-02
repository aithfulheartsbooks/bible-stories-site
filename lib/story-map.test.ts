import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { resources } from "@/app/resources";
import {
  STORY_MAP_BOOK_SLUGS,
  STORY_MAP_PIN_STOPS,
  STORY_MAP_START_STOP,
  STORY_MAP_STOP_IDS,
  STORY_MAP_STOPS,
} from "@/data/story-map-stops";
import { sitemapXml } from "@/lib/sitemap";
import { siteNavItems } from "@/lib/site-nav";
import {
  EOX_S2CLOUDLESS_2016_URL,
  STORY_MAP_ATTRIBUTION,
  STORY_MAP_BOUNDS,
  STORY_MAP_FRAME_ASPECT,
  STORY_MAP_PIN_HIT_MIN,
  STORY_MAP_PIN_SIZE,
  STORY_MAP_PORTRAIT_QUERY,
  STORY_MAP_TILES,
  neighborStop,
  stopIsInsideMapBounds,
  storyMapStopFromHash,
  storyMapStopFromSearch,
  storyMapStopFromLocation,
  storyMapStopLatLngs,
  storyMapStopsInBibleOrder,
  storyMapUrlWithStopHash,
  storyMapClusterName,
  storyMapRegion,
  storyMapRegionId,
  storyMapStopCanCluster,
} from "@/lib/story-map";
import { storyMapBookAnchorText } from "@/lib/story-map-books";
import { SITE_ORIGIN } from "@/lib/site-routes";

const root = process.cwd();

test("story map stops use Growth's journey copy and matching books", () => {
  assert.equal(STORY_MAP_BOOK_SLUGS.length, 36);
  assert.equal(STORY_MAP_BOOK_SLUGS[0], "the-creation-story");
  assert.equal(STORY_MAP_BOOK_SLUGS[1], "adam-and-eve-in-the-garden");
  assert.equal(STORY_MAP_BOOK_SLUGS[35], "the-armor-of-god");
  assert.equal(STORY_MAP_START_STOP.pin, false);
  assert.equal(STORY_MAP_START_STOP.startCard, true);
  assert.equal(STORY_MAP_START_STOP.placeName, "In the beginning");
  assert.equal(STORY_MAP_PIN_STOPS.length, 35);

  const noah = STORY_MAP_STOPS["noah-and-gods-big-promise"];
  assert.equal(noah.placeName, "Mount Ararat");
  assert.equal(noah.modernLocation, "eastern Turkey");
  assert.equal(noah.traditionalLabel, "traditional site");
  assert.equal(noah.scripture, "Genesis 6-9");
  assert.equal(
    noah.story,
    "God told Noah to build a big boat called an ark. Noah obeyed, and the animals came aboard two by two. It rained and rained, but God kept Noah's family safe. When the flood was over, God put a rainbow in the sky as His promise.",
  );
  assert.equal(noah.wonder, "What do you think the animals sounded like inside the ark?");

  const moses = STORY_MAP_STOPS["moses-and-the-red-sea"];
  assert.equal(moses.placeName, "The Red Sea crossing");
  assert.equal(moses.modernLocation, "exact place unknown");
  assert.equal(moses.traditionalLabel, "traditional site");
  assert.equal(moses.scripture, "Exodus 14");
  assert.equal(
    moses.story,
    "God's people were leaving Egypt, with the Red Sea in front of them and Pharaoh's army behind them. Moses lifted his rod, and God made a dry path right through the water! Everyone walked across safely, and they sang to thank God.",
  );
  assert.equal(moses.wonder, "How would it feel to walk between walls of water?");

  const daniel = STORY_MAP_STOPS["daniel-and-the-lions"];
  assert.equal(daniel.placeName, "Babylon");
  assert.equal(daniel.modernLocation, "near Hillah in modern Iraq");
  assert.equal(daniel.traditionalSite, false);
  assert.equal(daniel.scripture, "Daniel 6");
  assert.equal(
    daniel.story,
    "Daniel loved God and prayed to Him every day, even when the king's new law said not to. Daniel was put in a den of hungry lions. But God sent His angel to shut the lions' mouths, and in the morning Daniel was safe!",
  );
  assert.equal(daniel.wonder, "What would you like to talk to God about today?");

  const adam = STORY_MAP_STOPS["adam-and-eve-in-the-garden"];
  assert.equal(adam.placeName, "The Garden of Eden");
  assert.equal(adam.traditionalLabel, "traditional site; exact place unknown");
  assert.equal(
    adam.story,
    "God planted a beautiful garden and gave it to Adam and Eve to care for. He asked them not to eat from one special tree. But a sneaky voice whispered, 'Just one bite.' They disobeyed and hid, but God still came looking for them, and He promised to make things right one day.",
  );

  const lostSheep = STORY_MAP_STOPS["the-lost-sheep"];
  assert.equal(lostSheep.placeName, "Where Jesus told this story");
  const prodigal = STORY_MAP_STOPS["the-prodigal-son"];
  assert.equal(prodigal.placeName, "Where Jesus told this story");

  const esther = STORY_MAP_STOPS["esther-the-brave-queen"];
  assert.equal(esther.latitude, 32.18922);
  assert.equal(esther.longitude, 48.25778);
  assert.equal(esther.trueLatitude, 32.18922);
  assert.equal(esther.trueLongitude, 48.25778);
  assert.equal(esther.displayLon, 46.72);
  assert.equal(esther.pinAlt, "Esther, Shushan (Susa), just east of this map");
  assert.equal(esther.mapNote, "Shushan is a little farther east than this map shows.");
  assert.equal(esther.placeName, "Shushan (Susa)");
  assert.equal(esther.modernLocation, "near Shush in modern Iran");

  const philippi = STORY_MAP_STOPS["paul-and-silas-in-prison"];
  assert.equal(philippi.longitude, 24.29);
  assert.equal(philippi.trueLongitude, 24.29);
  assert.equal(philippi.longitude > STORY_MAP_BOUNDS.west, true);
  assert.equal(philippi.latitude < STORY_MAP_BOUNDS.north, true);

  for (const slug of STORY_MAP_BOOK_SLUGS) {
    const book = books.find((item) => item.slug === slug);
    assert.ok(book, slug);
    assert.equal(book?.status, "available");
    if (STORY_MAP_STOPS[slug].pin) {
      assert.equal(stopIsInsideMapBounds(STORY_MAP_STOPS[slug]), true, slug);
    }
    const printable = STORY_MAP_STOPS[slug].printableHref;
    assert.ok(printable);
    assert.equal(fs.existsSync(path.join(root, "public", printable!.replace(/^\//, ""))), true, printable!);
    assert.ok(resources.some((resource) => resource.href === printable));
  }

  assert.equal(books.find((book) => book.slug === "moses-and-the-red-sea")?.scriptureReference, "Exodus 14");
  assert.equal(books.find((book) => book.slug === "the-birth-of-moses")?.scriptureReference, "Exodus 1-2");
});

test("each stop has a stable short hash id for /map#id deep links", () => {
  assert.equal(STORY_MAP_STOP_IDS.length, 36);
  assert.equal(STORY_MAP_STOPS["noah-and-gods-big-promise"].id, "noah");
  assert.equal(STORY_MAP_STOPS["moses-and-the-red-sea"].id, "moses");
  assert.equal(STORY_MAP_STOPS["daniel-and-the-lions"].id, "daniel");
  assert.equal(STORY_MAP_STOPS["the-creation-story"].id, "creation");
  assert.equal(
    new Set(STORY_MAP_BOOK_SLUGS.map((slug) => STORY_MAP_STOPS[slug].id)).size,
    STORY_MAP_BOOK_SLUGS.length,
  );

  assert.equal(storyMapStopFromHash("#noah")?.slug, "noah-and-gods-big-promise");
  assert.equal(storyMapStopFromHash("moses")?.slug, "moses-and-the-red-sea");
  assert.equal(storyMapStopFromHash("#daniel")?.placeName, "Babylon");
  assert.equal(storyMapStopFromHash("#creation")?.startCard, true);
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

  assert.equal(storyMapStopFromSearch("?stop=noah")?.slug, "noah-and-gods-big-promise");
  assert.equal(storyMapStopFromSearch("stop=jonah")?.id, "jonah");
  assert.equal(storyMapStopFromSearch("?stop=good-samaritan")?.slug, "the-good-samaritan");
  assert.equal(storyMapStopFromSearch("?stop=creation")?.startCard, true);
  assert.equal(storyMapStopFromSearch(""), null);
  assert.equal(storyMapStopFromSearch("?stop="), null);
  assert.equal(storyMapStopFromSearch("?stop=unknown"), null);
  assert.equal(storyMapStopFromSearch("?stop=Noah"), null);
  assert.equal(storyMapStopFromLocation("#moses", "?stop=noah")?.id, "moses");
  assert.equal(storyMapStopFromLocation("", "?stop=noah")?.id, "noah");
  assert.equal(storyMapStopFromLocation("#", "?stop=jonah")?.id, "jonah");

  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  assert.match(client, /storyMapStopFromLocation\(window\.location\.hash, window\.location\.search\)/);
  assert.match(client, /history\.replaceState/);
  assert.match(client, /storyMapUrlWithStopHash/);
  assert.doesNotMatch(client, /history\.pushState/);
  assert.match(client, /hashchange/);
  assert.match(client, /STORY_MAP_START_STOP/);
  assert.match(client, /Start the journey|startCard/);
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  assert.doesNotMatch(page, /searchParams/);
  assert.match(page, /path: sitePaths\.map/);
});

test("journey neighbors walk Creation through Armor of God", () => {
  const order = storyMapStopsInBibleOrder().map((stop) => stop.slug);
  assert.deepEqual(order, [...STORY_MAP_BOOK_SLUGS]);
  assert.equal(neighborStop("the-creation-story", "back"), null);
  assert.equal(neighborStop("the-creation-story", "next")?.slug, "adam-and-eve-in-the-garden");
  assert.equal(neighborStop("adam-and-eve-in-the-garden", "back")?.slug, "the-creation-story");
  assert.equal(neighborStop("noah-and-gods-big-promise", "next")?.slug, "tower-of-babel");
  assert.equal(neighborStop("the-armor-of-god", "next"), null);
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
  assert.match(stops, /Start the journey/);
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

test("each stop uses its book page scripture reference", () => {
  for (const slug of STORY_MAP_BOOK_SLUGS) {
    const book = books.find((item) => item.slug === slug);
    assert.equal(STORY_MAP_STOPS[slug].scripture, book?.scriptureReference, slug);
  }
});

test("every pin stop belongs to one clustering region", () => {
  const regions = new Map<string, string[]>();
  for (const stop of STORY_MAP_PIN_STOPS) {
    const region = storyMapRegionId(stop);
    assert.equal(typeof region, "string", stop.slug);
    const list = regions.get(region!) ?? [];
    list.push(stop.slug);
    regions.set(region!, list);
  }
  assert.deepEqual(regions.get("mesopotamia")?.sort(), [
    "adam-and-eve-in-the-garden",
    "daniel-and-the-lions",
    "jonah-and-the-big-fish",
    "the-fiery-furnace",
    "tower-of-babel",
  ]);
  assert.deepEqual(regions.get("egypt-sinai")?.sort(), [
    "elijah-and-the-still-small-voice",
    "moses-and-the-red-sea",
    "the-birth-of-moses",
  ]);
  assert.equal(storyMapStopCanCluster(STORY_MAP_STOPS["esther-the-brave-queen"]), false);
  assert.equal(storyMapRegionId(STORY_MAP_STOPS["noah-and-gods-big-promise"]), "ararat");
  assert.equal(storyMapRegionId(STORY_MAP_STOPS["saul-becomes-paul"]), "damascus");
  assert.equal(STORY_MAP_PIN_STOPS.every((stop) => storyMapRegionId(stop) != null), true);
  assert.equal(storyMapClusterName(5, storyMapRegion(STORY_MAP_STOPS["daniel-and-the-lions"])!), "5 stories in Mesopotamia");
  assert.equal(storyMapClusterName(17, storyMapRegion(STORY_MAP_STOPS["the-easter-story"])!), "17 stories in the Holy Land");
  assert.equal(storyMapClusterName(3, storyMapRegion(STORY_MAP_STOPS["the-birth-of-moses"])!), "3 stories in Egypt & Sinai");
  assert.equal(
    storyMapClusterName(6, [
      storyMapRegion(STORY_MAP_STOPS["jesus-calms-the-storm"])!,
      storyMapRegion(STORY_MAP_STOPS["saul-becomes-paul"])!,
    ]),
    "6 stories in Galilee & Damascus",
  );
});

test("only Esther uses a display longitude inside the painted map", () => {
  const withDisplayLon = STORY_MAP_BOOK_SLUGS.filter((slug) => STORY_MAP_STOPS[slug].displayLon != null);
  assert.deepEqual(withDisplayLon, ["esther-the-brave-queen"]);
  const esther = STORY_MAP_STOPS["esther-the-brave-queen"];
  assert.equal(typeof esther.displayLon, "number");
  assert.equal(esther.displayLon! >= STORY_MAP_BOUNDS.west, true);
  assert.equal(esther.displayLon! <= STORY_MAP_BOUNDS.east, true);
  assert.equal(esther.longitude > STORY_MAP_BOUNDS.east, true);
  const stops = fs.readFileSync(path.join(root, "app/map/StoryMapStops.tsx"), "utf8");
  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  assert.match(stops, /stop\.mapNote/);
  assert.match(client, /Shushan is this way/);
  assert.match(client, /storyMapTrueLatLng/);
  assert.match(client, /storyMapDisplayLatLng/);
});

test("sitemap and nav include /map, and the page is indexable", () => {
  const xml = sitemapXml();
  assert.equal(xml.includes(`${SITE_ORIGIN}/map`), true);
  assert.equal(
    siteNavItems.some((item) => item.href === "/map" && item.label === "Map"),
    true,
  );
  const page = fs.readFileSync(path.join(root, "app/map/page.tsx"), "utf8");
  assert.doesNotMatch(page, /index:\s*false/);
  assert.doesNotMatch(page, /follow:\s*false/);
  assert.match(page, /pageMetadata\(/);
  const bookPage = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");
  assert.match(bookPage, /<BookMapLink slug=\{book\.slug\} \/>/);
  assert.doesNotMatch(bookPage, /SHOW_BOOK_MAP_LINK|See this story on the Bible Story Map|\/map#/);
  const free = fs.readFileSync(path.join(root, "app/free-resources/page.tsx"), "utf8");
  assert.match(free, /href="\/map"/);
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
  const boundsSource = fs.readFileSync(path.join(root, "data/story-map-bounds.ts"), "utf8");
  assert.match(boundsSource, /east:\s*47\.04/);
  assert.deepEqual(STORY_MAP_BOUNDS, { west: 24, south: 24, east: 47.04, north: 42 });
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
  assert.match(stops, /story-map-scene-slot/);
  assert.doesNotMatch(stops, /<img/);
  assert.equal(STORY_MAP_TILES.maxZoom, 7);
  assert.equal(STORY_MAP_PIN_SIZE >= STORY_MAP_PIN_HIT_MIN, true);
  assert.equal(STORY_MAP_PIN_HIT_MIN, 44);
  assert.equal(storyMapStopLatLngs().length, 35);
  const client = fs.readFileSync(path.join(root, "app/map/StoryMapClient.tsx"), "utf8");
  const css = fs.readFileSync(path.join(root, "app/map/map.css"), "utf8");
  assert.match(client, /getBoundsZoom/);
  assert.match(client, /storyMapStopLatLngs/);
  assert.match(client, /See the whole map/);
  assert.match(client, /onClick=\{fitStoryBounds\}/);
  assert.match(client, /Tap a friend to visit their story/);
  assert.match(client, /story-map-chip/);
  assert.match(client, /openStop\(stop\)/);
  assert.equal(STORY_MAP_PORTRAIT_QUERY, "(max-width: 767px) and (orientation: portrait)");
  assert.equal(STORY_MAP_FRAME_ASPECT > 1 && STORY_MAP_FRAME_ASPECT < 1.2, true);
  assert.match(css, /100vw \/ var\(--story-map-aspect\)/);
  assert.match(client, /placeStoryPins/);
  assert.match(client, /story-map-cluster/);
  assert.match(client, /stories in/);
  assert.match(client, /storyMapStopCanCluster/);
  assert.match(client, /displayLon == null/);
  assert.match(client, /const pad = 4/);
  assert.match(client, /story-map-start-seen/);
  assert.match(css, /story-map-dock-main/);
  assert.match(css, /#f7efdd/);
  assert.match(css, /overflow-x:\s*auto/);
  assert.doesNotMatch(client, /matches \? 8 : 7/);
  assert.match(css, /min-width:\s*44px/);
  assert.match(css, /min-height:\s*44px/);
  for (const slug of STORY_MAP_BOOK_SLUGS) {
    for (const width of [64, 128]) {
      assert.equal(fs.existsSync(path.join(root, `public/map/pins/${slug}-${width}.webp`)), true);
      assert.equal(fs.existsSync(path.join(root, `public/map/pins/${slug}-${width}.avif`)), true);
    }
    for (const width of [480, 960, 1440]) {
      assert.equal(fs.existsSync(path.join(root, `public/map/scenes/${slug}-${width}.webp`)), true);
      assert.equal(fs.existsSync(path.join(root, `public/map/scenes/${slug}-${width}.avif`)), true);
    }
  }
});
