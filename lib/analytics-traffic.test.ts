import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  AMAZON_CLICK_EVENT,
  AMAZON_LINK_SELECTOR,
  ANALYTICS_HOST_OVERRIDE,
  GA_MEASUREMENT_ID,
  CHURCHES_MORE_CLICK_EVENT,
  CHURCHES_MORE_LINK_ATTR,
  HOME_MORE_CLICK_EVENT,
  HOME_MORE_LINK_ATTR,
  INTERNAL_STORAGE_KEY,
  MAP_BOOK_CLICK_EVENT,
  MAP_LOOK_AROUND_OPEN_EVENT,
  BOOK_MAP_CLICK_EVENT,
  BOOK_MAP_LINK_ATTR,
  MAP_PIN_OPEN_EVENT,
  MAP_REAL_PLACE_TOGGLE_EVENT,
  MAP_VIEW_EVENT,
  SONGS_ALL_BOOKS_LABEL,
  SONGS_BOOK_CLICK_EVENT,
  bootAnalytics,
  churchesMoreClickFromAnchor,
  homeMoreClickFromAnchor,
  filterGaCollectPayload,
  isAutomaticGaPageView,
  isPlayPath,
  isProductionAnalyticsHost,
  resolveAnalyticsHost,
  bookMapClickFromAnchor,
  mapBookClickFromAnchor,
  songsBookClickFromAnchor,
  syncInternalTraffic,
  trackMapLookAroundOpen,
  trackMapPinOpen,
  trackMapRealPlaceToggle,
  trackMapView,
  trackRoutePageView,
  type AnalyticsWindow,
  type KeyValueStorage,
} from "@/lib/analytics-traffic";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { snapshot(): Record<string, string> } {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
    snapshot() {
      return { ...data };
    },
  };
}

test("internal traffic follows webdriver, the URL flag, and stored fh_internal", () => {
  const fresh = memoryStorage();
  assert.equal(syncInternalTraffic(fresh, "", false), false);
  assert.deepEqual(fresh.snapshot(), {});

  const automated = memoryStorage();
  assert.equal(syncInternalTraffic(automated, "", true), true);
  assert.deepEqual(automated.snapshot(), {});

  const flagged = memoryStorage();
  assert.equal(syncInternalTraffic(flagged, "?fh_internal=1&utm_source=newsletter", false), true);
  assert.equal(flagged.snapshot()[INTERNAL_STORAGE_KEY], "1");

  const remembered = memoryStorage({ [INTERNAL_STORAGE_KEY]: "1" });
  assert.equal(syncInternalTraffic(remembered, "", false), true);
  assert.equal(remembered.snapshot()[INTERNAL_STORAGE_KEY], "1");

  const cleared = memoryStorage({ [INTERNAL_STORAGE_KEY]: "1" });
  assert.equal(syncInternalTraffic(cleared, "?fh_internal=0", false), false);
  assert.equal(cleared.snapshot()[INTERNAL_STORAGE_KEY], undefined);

  const clearedBot = memoryStorage({ [INTERNAL_STORAGE_KEY]: "1" });
  assert.equal(syncInternalTraffic(clearedBot, "?fh_internal=0", true), true);
  assert.equal(clearedBot.snapshot()[INTERNAL_STORAGE_KEY], undefined);
});

test("analytics loads only on the production hosts", () => {
  assert.equal(isProductionAnalyticsHost("www.faithfulheartsbooks.com"), true);
  assert.equal(isProductionAnalyticsHost("faithfulheartsbooks.com"), true);
  for (const host of ["localhost", "127.0.0.1", "bible-stories-site.vercel.app", "preview.faithfulheartsbooks.com", ""]) {
    assert.equal(isProductionAnalyticsHost(host), false, host);
  }
  assert.equal(resolveAnalyticsHost("localhost", undefined), "localhost");
  assert.equal(resolveAnalyticsHost("localhost", ""), "localhost");
  assert.equal(resolveAnalyticsHost("localhost", "www.faithfulheartsbooks.com"), "www.faithfulheartsbooks.com");
});

test("play paths suppress the page view and still install the amazon listener", () => {
  assert.equal(isPlayPath("/play"), true);
  assert.equal(isPlayPath("/play/"), true);
  assert.equal(isPlayPath("/play/album"), true);
  assert.equal(isPlayPath("/playground"), false);
  assert.equal(isPlayPath("/"), false);

  const play = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/play", webdriver: true });
  assert.equal(bootAnalytics(play.win, { sendPageView: false }), true);
  assert.equal(play.listeners.length, 1);
  assert.equal(play.scripts.length, 1);
  assert.match(play.scripts[0], new RegExp(GA_MEASUREMENT_ID));

  const commands = play.win.dataLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>));
  const setAt = commands.findIndex((entry) => entry[0] === "set");
  const configAt = commands.findIndex((entry) => entry[0] === "config");
  assert.ok(setAt >= 0 && setAt < configAt);
  assert.deepEqual(commands[setAt], ["set", { traffic_type: "internal" }]);
  assert.deepEqual(commands[configAt], ["config", GA_MEASUREMENT_ID, { send_page_view: false }]);

  play.listeners[0]({
    target: {
      closest: () => ({
        href: "https://www.amazon.com/dp/B0H1CG1P1X",
        closest: () => ({ querySelector: () => ({ textContent: "Zacchaeus" }) }),
      }),
    },
  });
  const click = Array.from(play.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[0], "event");
  assert.equal(click[1], AMAZON_CLICK_EVENT);
  assert.equal((click[2] as { transport_type: string }).transport_type, "beacon");
  assert.match(AMAZON_LINK_SELECTOR, /amazon\.com/);
  assert.match(AMAZON_LINK_SELECTOR, /amzn\.to/);
  assert.match(AMAZON_LINK_SELECTOR, /link\.amazon/);

  assert.equal(bootAnalytics(play.win, { sendPageView: false }), true);
  assert.equal(play.listeners.length, 1);
});

test("a non-production host never loads the tag, unless a test overrides the host", () => {
  const local = fakeWindow({ hostname: "localhost" });
  assert.equal(bootAnalytics(local.win, { sendPageView: true }), false);
  assert.equal(local.listeners.length, 0);
  assert.equal(local.scripts.length, 0);

  const overridden = fakeWindow({ hostname: "localhost", override: "faithfulheartsbooks.com" });
  assert.equal(bootAnalytics(overridden.win, { sendPageView: true }), true);
  assert.equal(overridden.listeners.length, 1);
  assert.equal(overridden.win[ANALYTICS_HOST_OVERRIDE], "faithfulheartsbooks.com");
  const config = overridden.win.dataLayer!
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .find((entry) => entry[0] === "config");
  assert.deepEqual(config, ["config", GA_MEASUREMENT_ID, { send_page_view: false }]);
});

test("the page mounts the shared boot on every route, including /play", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "components/AnalyticsScripts.tsx"), "utf8");
  const moduleSource = fs.readFileSync(path.join(process.cwd(), "lib/analytics-traffic.ts"), "utf8");
  assert.match(source, /bootAnalytics\(window, \{ sendPageView: !isPlayPath\(pathname\) \}\)/);
  assert.match(source, /trackRoutePageView\(window\)/);
  assert.doesNotMatch(source, /showAnalytics|gtag\(|amazon_click|songs_book_click|home_more_click|churches_more_click/);
  assert.match(moduleSource, /transport_type: "beacon"/);
  assert.match(moduleSource, /addEventListener\("click"/);
  assert.equal(moduleSource.match(/transport_type: "beacon"/g)?.length, 6);
  assert.match(moduleSource, /HOME_MORE_CLICK_EVENT/);
  assert.match(moduleSource, /CHURCHES_MORE_CLICK_EVENT/);
  assert.match(moduleSource, /MAP_BOOK_CLICK_EVENT/);
  assert.match(moduleSource, /BOOK_MAP_CLICK_EVENT/);
  assert.match(moduleSource, /BEACON_CLICK_EVENTS/);
  assert.match(moduleSource, /function sendAnalyticsEvent\(/);
  assert.match(moduleSource, /function sendGtagEvent\(/);
  assert.doesNotMatch(moduleSource, /export function track(?:MapView|MapPinOpen|MapRealPlaceToggle|MapLookAroundOpen|SongPlay|RoutePageView)[\s\S]*?!win\.__fhAnalyticsBooted/);
  assert.equal(moduleSource.match(/addEventListener\("click"/g)?.length, 1);
  assert.match(moduleSource, /addEventListener\("click", \(event\) => \{[\s\S]*\}, true\);/);
  const songsPage = fs.readFileSync(path.join(process.cwd(), "app/songs/page.tsx"), "utf8");
  const songsClient = fs.readFileSync(path.join(process.cwd(), "app/songs/SongsClient.tsx"), "utf8");
  assert.match(songsPage, /<a href=\{song\.bookLink\.href\}/);
  assert.match(songsClient, /href=\{song\.bookLink\.href\}/);
  assert.doesNotMatch(songsPage, /songs_book_click|gtag\(/);
  assert.doesNotMatch(songsClient, /songs_book_click|gtag\(/);
  assert.doesNotMatch(songsClient, /<Link/);
});

test("songs book clicks send song_title and book_slug without cancelling navigation", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/songs" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  assert.equal(page.listeners.length, 1);

  const beacons: string[] = [];
  const flushed: string[] = [];
  (page.win.navigator as Navigator).sendBeacon = ((url: string) => {
    beacons.push(String(url));
    return true;
  }) as Navigator["sendBeacon"];
  page.win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  page.win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];

  const before = page.win.dataLayer!.length;
  let prevented = false;
  page.listeners[0]({
    preventDefault() {
      prevented = true;
    },
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/book/jesus-welcomes-children",
      text: "Read the Jesus Welcomes Children story",
      title: "Jesus Loves the Little Children",
    }),
  });
  assert.equal(prevented, false);
  const click = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[0], "event");
  assert.equal(click[1], SONGS_BOOK_CLICK_EVENT);
  assert.deepEqual(click[2], {
    song_title: "Jesus Loves the Little Children",
    book_slug: "jesus-welcomes-children",
    transport_type: "beacon",
  });
  assert.deepEqual(flushed, ["pagehide"]);
  assert.equal(beacons.length, 0);

  page.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/",
      text: SONGS_ALL_BOOKS_LABEL,
      title: "The B-I-B-L-E",
    }),
  });
  const allBooks = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.deepEqual(allBooks[2], {
    song_title: "The B-I-B-L-E",
    book_slug: "all",
    transport_type: "beacon",
  });

  const afterAll = page.win.dataLayer!.length;
  page.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/",
      text: "Home",
      title: "Kids Church Songs",
    }),
  });
  page.listeners[0]({
    target: songAnchor({
      href: "https://www.amazon.com/dp/B0H1CG1P1X",
      text: "Buy",
      title: "Zacchaeus",
    }),
  });
  assert.equal(page.win.dataLayer!.length, afterAll + 1);
  const amazon = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(amazon[1], AMAZON_CLICK_EVENT);

  const elsewhere = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/" });
  assert.equal(bootAnalytics(elsewhere.win, { sendPageView: true }), true);
  const elsewhereBefore = elsewhere.win.dataLayer!.length;
  elsewhere.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/book/zacchaeus",
      text: "Read the Zacchaeus story",
      title: "Zacchaeus Was a Wee Little Man",
    }),
  });
  assert.equal(elsewhere.win.dataLayer!.length, elsewhereBefore);

  assert.deepEqual(
    songsBookClickFromAnchor("/songs", {
      href: "/book/daniel-and-the-lions",
      textContent: "Read the Daniel and the Lions story",
      closest: () => ({ querySelector: () => ({ textContent: "Dare to Be a Daniel" }) }),
    }),
    { song_title: "Dare to Be a Daniel", book_slug: "daniel-and-the-lions" },
  );
  assert.equal(
    songsBookClickFromAnchor("/book/zacchaeus", {
      href: "/book/zacchaeus",
      textContent: "Read the Zacchaeus story",
    }),
    null,
  );
  assert.ok(before < page.win.dataLayer!.length);
});

test("homepage more-about clicks send book_slug without cancelling navigation", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const flushed: string[] = [];
  page.win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  page.win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];

  let prevented = false;
  page.listeners[0]({
    preventDefault() {
      prevented = true;
    },
    target: homeMoreAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      slug: "noah-and-gods-big-promise",
    }),
  });
  assert.equal(prevented, false);
  const click = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[0], "event");
  assert.equal(click[1], HOME_MORE_CLICK_EVENT);
  assert.deepEqual(click[2], {
    book_slug: "noah-and-gods-big-promise",
    transport_type: "beacon",
  });
  assert.deepEqual(flushed, ["pagehide"]);

  const afterHome = page.win.dataLayer!.length;
  page.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      text: "Noah and God's Big Promise",
      title: "Noah and God's Big Promise",
    }),
  });
  assert.equal(page.win.dataLayer!.length, afterHome);

  const bookPage = fakeWindow({
    hostname: "www.faithfulheartsbooks.com",
    pathname: "/book/noah-and-gods-big-promise",
  });
  assert.equal(bootAnalytics(bookPage.win, { sendPageView: true }), true);
  const bookBefore = bookPage.win.dataLayer!.length;
  bookPage.listeners[0]({
    target: homeMoreAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      slug: "noah-and-gods-big-promise",
    }),
  });
  assert.equal(bookPage.win.dataLayer!.length, bookBefore);

  assert.deepEqual(
    homeMoreClickFromAnchor("/", {
      href: "/book/david-and-the-giant",
      getAttribute: (name) => (name === HOME_MORE_LINK_ATTR ? "david-and-the-giant" : null),
    }),
    { book_slug: "david-and-the-giant" },
  );
  assert.equal(
    homeMoreClickFromAnchor("/", {
      href: "/book/david-and-the-giant",
      getAttribute: () => null,
    }),
    null,
  );
  assert.equal(
    homeMoreClickFromAnchor("/tonight", {
      href: "/book/david-and-the-giant",
      getAttribute: (name) => (name === HOME_MORE_LINK_ATTR ? "david-and-the-giant" : null),
    }),
    null,
  );
});

test("churches more-about clicks send book_slug without cancelling navigation", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/churches" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const flushed: string[] = [];
  page.win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  page.win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];

  let prevented = false;
  page.listeners[0]({
    preventDefault() {
      prevented = true;
    },
    target: churchesMoreAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      slug: "noah-and-gods-big-promise",
    }),
  });
  assert.equal(prevented, false);
  const click = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[0], "event");
  assert.equal(click[1], CHURCHES_MORE_CLICK_EVENT);
  assert.deepEqual(click[2], {
    book_slug: "noah-and-gods-big-promise",
    transport_type: "beacon",
  });
  assert.deepEqual(flushed, ["pagehide"]);

  const afterChurches = page.win.dataLayer!.length;
  page.listeners[0]({
    target: homeMoreAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      slug: "noah-and-gods-big-promise",
    }),
  });
  page.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      text: "Noah and God's Big Promise",
      title: "Noah and God's Big Promise",
    }),
  });
  assert.equal(page.win.dataLayer!.length, afterChurches);

  const home = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/" });
  assert.equal(bootAnalytics(home.win, { sendPageView: true }), true);
  const homeBefore = home.win.dataLayer!.length;
  home.listeners[0]({
    target: churchesMoreAnchor({
      href: "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise",
      slug: "noah-and-gods-big-promise",
    }),
  });
  assert.equal(home.win.dataLayer!.length, homeBefore);

  assert.deepEqual(
    churchesMoreClickFromAnchor("/churches", {
      href: "/book/david-and-the-giant",
      getAttribute: (name) => (name === CHURCHES_MORE_LINK_ATTR ? "david-and-the-giant" : null),
    }),
    { book_slug: "david-and-the-giant" },
  );
  assert.equal(
    churchesMoreClickFromAnchor("/churches", {
      href: "/book/david-and-the-giant",
      getAttribute: () => null,
    }),
    null,
  );
  assert.equal(
    churchesMoreClickFromAnchor("/", {
      href: "/book/david-and-the-giant",
      getAttribute: (name) => (name === CHURCHES_MORE_LINK_ATTR ? "david-and-the-giant" : null),
    }),
    null,
  );
  assert.equal(
    homeMoreClickFromAnchor("/churches", {
      href: "/book/david-and-the-giant",
      getAttribute: (name) => (name === HOME_MORE_LINK_ATTR ? "david-and-the-giant" : null),
    }),
    null,
  );
});

test("gtag click collects stay on fetch with keepalive and are flushed before navigation", async () => {
  const sent: Array<{ url: string; keepalive?: boolean }> = [];
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/songs" });
  const win = page.win as AnalyticsWindow & {
    fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  };
  win.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    sent.push({ url, keepalive: init?.keepalive });
    return new Response(null, { status: 200 });
  };
  const flushed: string[] = [];
  win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];
  assert.equal(bootAnalytics(win, { sendPageView: true }), true);

  sent.length = 0;
  page.listeners[0]({
    target: songAnchor({
      href: "https://www.faithfulheartsbooks.com/book/jesus-welcomes-children",
      text: "Read the Jesus Welcomes Children story",
      title: "Jesus Loves the Little Children",
    }),
  });
  assert.deepEqual(flushed, ["pagehide"]);

  sent.length = 0;
  await win.fetch!(`https://www.google-analytics.com/g/collect?v=2&tid=${GA_MEASUREMENT_ID}&en=${SONGS_BOOK_CLICK_EVENT}&ep.song_title=Jesus%20Loves%20the%20Little%20Children&ep.book_slug=jesus-welcomes-children`, {
    method: "POST",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].keepalive, true);
  const click = new URL(sent[0].url);
  assert.equal(click.searchParams.get("en"), SONGS_BOOK_CLICK_EVENT);
  assert.equal(click.searchParams.get("tid"), GA_MEASUREMENT_ID);
  assert.equal(click.searchParams.get("ep.song_title"), "Jesus Loves the Little Children");
  assert.equal(click.searchParams.get("ep.book_slug"), "jesus-welcomes-children");

  sent.length = 0;
  await win.fetch!(
    `https://www.google-analytics.com/g/collect?v=2&tid=${GA_MEASUREMENT_ID}&en=${HOME_MORE_CLICK_EVENT}&ep.book_slug=noah-and-gods-big-promise`,
    { method: "POST" },
  );
  assert.equal(sent.length, 1);
  assert.equal(sent[0].keepalive, true);
  const homeCollect = new URL(sent[0].url);
  assert.equal(homeCollect.searchParams.get("en"), HOME_MORE_CLICK_EVENT);
  assert.equal(homeCollect.searchParams.get("ep.book_slug"), "noah-and-gods-big-promise");

  sent.length = 0;
  await win.fetch!(
    `https://www.google-analytics.com/g/collect?v=2&tid=${GA_MEASUREMENT_ID}&en=${CHURCHES_MORE_CLICK_EVENT}&ep.book_slug=noah-and-gods-big-promise`,
    { method: "POST" },
  );
  assert.equal(sent.length, 1);
  assert.equal(sent[0].keepalive, true);
  const churchesCollect = new URL(sent[0].url);
  assert.equal(churchesCollect.searchParams.get("en"), CHURCHES_MORE_CLICK_EVENT);
  assert.equal(churchesCollect.searchParams.get("ep.book_slug"), "noah-and-gods-big-promise");

  sent.length = 0;
  await win.fetch!("https://www.google-analytics.com/g/collect?en=page_view&dp=%2Fsongs");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].keepalive, undefined);

  win.location.pathname = "/book/jesus-welcomes-children";
  win.location.href = "https://www.faithfulheartsbooks.com/book/jesus-welcomes-children";
  trackRoutePageView(win);
  const route = Array.from(win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(route[0], "event");
  assert.equal(route[1], "page_view");
  assert.equal((route[2] as { page_location: string }).page_location, win.location.href);
  assert.equal(flushed.at(-1), "pagehide");
});

function mapViewEvents(win: AnalyticsWindow) {
  return (win.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((entry) => entry[0] === "event" && entry[1] === MAP_VIEW_EVENT);
}

test("trackMapView before bootAnalytics sends exactly one map_view after boot", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/map" });
  trackMapView(page.win);
  assert.equal(page.win.gtag, undefined);
  assert.equal(mapViewEvents(page.win).length, 0);

  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  assert.equal(mapViewEvents(page.win).length, 1);
  const commands = page.win.dataLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>));
  const configAt = commands.findIndex((entry) => entry[0] === "config");
  const viewAt = commands.findIndex((entry) => entry[0] === "event" && entry[1] === MAP_VIEW_EVENT);
  assert.ok(configAt >= 0 && viewAt > configAt);

  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  assert.equal(mapViewEvents(page.win).length, 1);
});

test("no analytics events are sent on non-production hosts", () => {
  const local = fakeWindow({ hostname: "localhost", pathname: "/map" });
  trackMapView(local.win);
  trackMapPinOpen(local.win, { book_slug: "noah-and-gods-big-promise" });
  assert.equal(bootAnalytics(local.win, { sendPageView: true }), false);
  trackMapView(local.win);
  assert.equal(local.win.gtag, undefined);
  assert.equal(local.win.dataLayer, undefined);
  assert.equal(mapViewEvents(local.win).length, 0);
});

test("a post-boot trackMapView call sends immediately", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/map" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const before = page.win.dataLayer!.length;
  trackMapView(page.win);
  assert.equal(page.win.dataLayer!.length, before + 1);
  assert.equal(mapViewEvents(page.win).length, 1);
});

function pageViewEvents(win: AnalyticsWindow) {
  return (win.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((entry) => entry[0] === "event" && entry[1] === "page_view");
}

test("automatic GA history page_view collects are dropped and manual page_view collects are kept", async () => {
  const sent: string[] = [];
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/" });
  const win = page.win as AnalyticsWindow & {
    fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  };
  win.fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    sent.push(url);
    return new Response(null, { status: 204 });
  };
  assert.equal(bootAnalytics(win, { sendPageView: true }), true);

  const automatic =
    "https://www.google-analytics.com/g/collect?v=2&tid=G-56F5YQWQE9&en=page_view&dl=https%3A%2F%2Fwww.faithfulheartsbooks.com%2Fbook%2Fnoah-and-gods-big-promise&dr=https%3A%2F%2Fwww.faithfulheartsbooks.com%2F";
  const manual =
    "https://www.google-analytics.com/g/collect?v=2&tid=G-56F5YQWQE9&en=page_view&dl=https%3A%2F%2Fwww.faithfulheartsbooks.com%2Fbook%2Fnoah-and-gods-big-promise&dp=%2Fbook%2Fnoah-and-gods-big-promise";
  assert.equal(isAutomaticGaPageView(automatic), true);
  assert.equal(isAutomaticGaPageView(manual), false);
  await win.fetch!(automatic);
  await win.fetch!(manual);
  assert.deepEqual(sent, [manual]);
});

test("batched GA collects drop only automatic page_view lines", async () => {
  const sent: Array<{ url: string; body: string; keepalive?: boolean }> = [];
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/map" });
  const win = page.win as AnalyticsWindow & {
    fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  };
  win.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    sent.push({
      url,
      body: typeof init?.body === "string" ? init.body : "",
      keepalive: init?.keepalive,
    });
    return new Response(null, { status: 204 });
  };
  assert.equal(bootAnalytics(win, { sendPageView: true }), true);

  const shared = "https://www.google-analytics.com/g/collect?v=2&tid=G-56F5YQWQE9&dl=https%3A%2F%2Fwww.faithfulheartsbooks.com%2Fmap";
  await win.fetch!(shared, {
    method: "POST",
    body: "en=page_view&dr=https%3A%2F%2Fwww.faithfulheartsbooks.com%2F\r\nen=pin_open&ep.book_slug=noah-and-gods-big-promise",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, shared);
  assert.equal(sent[0].body, "en=pin_open&ep.book_slug=noah-and-gods-big-promise");

  sent.length = 0;
  await win.fetch!(shared, {
    method: "POST",
    body: "en=pin_open&ep.book_slug=noah-and-gods-big-promise\nen=page_view&dr=https%3A%2F%2Fwww.faithfulheartsbooks.com%2F",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body, "en=pin_open&ep.book_slug=noah-and-gods-big-promise");

  sent.length = 0;
  const manualBatch = "en=page_view&dp=%2Fmap\nen=scroll";
  await win.fetch!(shared, { method: "POST", body: manualBatch });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body, manualBatch);

  sent.length = 0;
  await win.fetch!(
    "https://www.google-analytics.com/g/collect?v=2&tid=G-56F5YQWQE9&en=page_view&dl=https%3A%2F%2Fwww.faithfulheartsbooks.com%2Fmap&dr=https%3A%2F%2Fwww.faithfulheartsbooks.com%2F",
  );
  assert.equal(sent.length, 0);

  assert.deepEqual(
    filterGaCollectPayload(shared, "en=page_view\nen=pin_open&ep.book_slug=noah-and-gods-big-promise"),
    { drop: false, body: "en=pin_open&ep.book_slug=noah-and-gods-big-promise" },
  );
});

test("boot disables GA automatic page views and sends exactly one page_view", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const commands = page.win.dataLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>));
  const config = commands.find((entry) => entry[0] === "config");
  assert.deepEqual(config, ["config", GA_MEASUREMENT_ID, { send_page_view: false }]);
  assert.equal(pageViewEvents(page.win).length, 1);
  assert.equal((pageViewEvents(page.win)[0][2] as { page_path: string }).page_path, "/");

  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  assert.equal(pageViewEvents(page.win).length, 1);

  page.win.location.pathname = "/book/noah-and-gods-big-promise";
  page.win.location.href = "https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise";
  trackRoutePageView(page.win);
  assert.equal(pageViewEvents(page.win).length, 2);
  assert.equal(
    (pageViewEvents(page.win)[1][2] as { page_path: string }).page_path,
    "/book/noah-and-gods-big-promise",
  );
});

test("map events send typed params and book clicks flush before navigation", () => {
  const page = fakeWindow({ hostname: "www.faithfulheartsbooks.com", pathname: "/map" });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const flushed: string[] = [];
  page.win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  page.win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];

  trackMapView(page.win);
  const view = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(view[0], "event");
  assert.equal(view[1], MAP_VIEW_EVENT);

  trackMapPinOpen(page.win, { book_slug: "noah-and-gods-big-promise" });
  const pin = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(pin[1], MAP_PIN_OPEN_EVENT);
  assert.deepEqual(pin[2], { book_slug: "noah-and-gods-big-promise" });

  trackMapRealPlaceToggle(page.win, { state: "on" });
  const satellite = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(satellite[1], MAP_REAL_PLACE_TOGGLE_EVENT);
  assert.deepEqual(satellite[2], { state: "on" });

  trackMapLookAroundOpen(page.win, { stop_id: "noah" });
  const lookAround = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(lookAround[1], MAP_LOOK_AROUND_OPEN_EVENT);
  assert.deepEqual(lookAround[2], { stop_id: "noah" });

  page.listeners[0]({
    target: {
      closest(selector: string) {
        if (selector === "a") {
          return { href: "https://www.faithfulheartsbooks.com/book/daniel-and-the-lions" };
        }
        return null;
      },
    },
  });
  const click = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[1], MAP_BOOK_CLICK_EVENT);
  assert.deepEqual(click[2], {
    book_slug: "daniel-and-the-lions",
    transport_type: "beacon",
  });
  assert.deepEqual(flushed, ["pagehide"]);

  assert.deepEqual(mapBookClickFromAnchor("/map", "/book/moses-and-the-red-sea"), {
    book_slug: "moses-and-the-red-sea",
  });
  assert.equal(mapBookClickFromAnchor("/songs", "/book/moses-and-the-red-sea"), null);
  assert.equal(mapBookClickFromAnchor("/map", "/free-resources"), null);
});

test("book map clicks send book_slug and stop_id without cancelling navigation", () => {
  const page = fakeWindow({
    hostname: "www.faithfulheartsbooks.com",
    pathname: "/book/noah-and-gods-big-promise",
  });
  assert.equal(bootAnalytics(page.win, { sendPageView: true }), true);
  const flushed: string[] = [];
  page.win.PageTransitionEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  } as unknown as typeof PageTransitionEvent;
  page.win.dispatchEvent = ((event: Event) => {
    flushed.push(event.type);
    return true;
  }) as AnalyticsWindow["dispatchEvent"];

  let prevented = false;
  page.listeners[0]({
    preventDefault() {
      prevented = true;
    },
    target: {
      closest(selector: string) {
        if (selector === AMAZON_LINK_SELECTOR) return null;
        if (selector === "a") {
          return {
            href: "https://www.faithfulheartsbooks.com/map?stop=noah",
            getAttribute(name: string) {
              if (name === BOOK_MAP_LINK_ATTR) return "";
              if (name === "data-stop-id") return "noah";
              return null;
            },
          };
        }
        return null;
      },
    },
  });
  assert.equal(prevented, false);
  const click = Array.from(page.win.dataLayer!.at(-1) as ArrayLike<unknown>);
  assert.equal(click[1], BOOK_MAP_CLICK_EVENT);
  assert.deepEqual(click[2], {
    book_slug: "noah-and-gods-big-promise",
    stop_id: "noah",
    transport_type: "beacon",
  });
  assert.deepEqual(flushed, ["pagehide"]);

  assert.deepEqual(
    bookMapClickFromAnchor("/book/jonah-and-the-big-fish", {
      href: "/map?stop=jonah",
      getAttribute: (name) => (name === BOOK_MAP_LINK_ATTR ? "" : name === "data-stop-id" ? "jonah" : null),
    }),
    { book_slug: "jonah-and-the-big-fish", stop_id: "jonah" },
  );
  assert.equal(
    bookMapClickFromAnchor("/map", {
      href: "/map?stop=noah",
      getAttribute: (name) => (name === BOOK_MAP_LINK_ATTR ? "" : null),
    }),
    null,
  );
  assert.equal(
    bookMapClickFromAnchor("/book/noah-and-gods-big-promise", {
      href: "/",
      getAttribute: () => null,
    }),
    null,
  );
});

function churchesMoreAnchor(link: { href: string; slug: string }) {
  const anchor = {
    href: link.href,
    textContent: "More about this book ›",
    getAttribute(name: string) {
      return name === CHURCHES_MORE_LINK_ATTR ? link.slug : null;
    },
    closest() {
      return null;
    },
  };
  return {
    closest(selector: string) {
      if (selector === AMAZON_LINK_SELECTOR) return null;
      if (selector === "a") return anchor;
      return null;
    },
  };
}

function homeMoreAnchor(link: { href: string; slug: string }) {
  const anchor = {
    href: link.href,
    textContent: "More about this book ›",
    getAttribute(name: string) {
      return name === HOME_MORE_LINK_ATTR ? link.slug : null;
    },
    closest() {
      return null;
    },
  };
  return {
    closest(selector: string) {
      if (selector === AMAZON_LINK_SELECTOR) return null;
      if (selector === "a") return anchor;
      return null;
    },
  };
}

function songAnchor(link: { href: string; text: string; title: string }) {
  const anchor = {
    href: link.href,
    textContent: link.text,
    closest(selector: string) {
      if (selector !== "article") return null;
      return {
        querySelector(sel: string) {
          if (sel.includes("h2") || sel.includes("font-display")) return { textContent: link.title };
          return null;
        },
      };
    },
  };
  return {
    closest(selector: string) {
      if (selector === AMAZON_LINK_SELECTOR) {
        return link.href.includes("amazon.com") ? anchor : null;
      }
      if (selector === "a") return anchor;
      return null;
    },
  };
}

function fakeWindow(options: {
  hostname: string;
  pathname?: string;
  search?: string;
  webdriver?: boolean;
  override?: string;
}) {
  const listeners: Array<(event: {
    preventDefault?: () => void;
    target: { closest: (selector: string) => unknown } | null;
  }) => void> = [];
  const scripts: string[] = [];
  const win = {
    location: {
      hostname: options.hostname,
      search: options.search || "",
      pathname: options.pathname || "/",
      href: `https://${options.hostname}${options.pathname || "/"}`,
    },
    navigator: { webdriver: options.webdriver === true },
    localStorage: memoryStorage(),
    document: {
      title: "Bible Stories",
      referrer: "",
      head: {
        appendChild(node: { src?: string }) {
          if (node.src) scripts.push(node.src);
        },
      },
      createElement() {
        return { async: false, src: "" };
      },
      addEventListener(_type: string, listener: (event: {
        preventDefault?: () => void;
        target: { closest: (selector: string) => unknown } | null;
      }) => void) {
        listeners.push(listener);
      },
      querySelector() {
        return { textContent: "Page heading" };
      },
    },
    __FH_ANALYTICS_HOST: options.override,
  } as unknown as AnalyticsWindow;
  return { win, listeners, scripts };
}
