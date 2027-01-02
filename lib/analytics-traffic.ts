export const GA_MEASUREMENT_ID = "G-56F5YQWQE9";
export const INTERNAL_STORAGE_KEY = "fh_internal";
/** Set only by tests. Production pages never assign this. */
export const ANALYTICS_HOST_OVERRIDE = "__FH_ANALYTICS_HOST";
export const AMAZON_CLICK_EVENT = "amazon_click";
export const AMAZON_LINK_SELECTOR =
  'a[href*="amazon.com"], a[href*="amzn.to"], a[href*="link.amazon"]';
export const SONGS_BOOK_CLICK_EVENT = "songs_book_click";
export const SONG_PLAY_EVENT = "song_play";
export const MAP_VIEW_EVENT = "map_view";
export const MAP_PIN_OPEN_EVENT = "pin_open";
export const MAP_BOOK_CLICK_EVENT = "book_click";
export const MAP_REAL_PLACE_TOGGLE_EVENT = "real_place_toggle";
export const MAP_LOOK_AROUND_OPEN_EVENT = "look_around_open";
export const BOOK_MAP_CLICK_EVENT = "book_map_click";
export const BOOK_MAP_LINK_ATTR = "data-book-map-click";
export const HOME_MORE_CLICK_EVENT = "home_more_click";
export const HOME_MORE_LINK_ATTR = "data-home-more-click";
export const CHURCHES_MORE_CLICK_EVENT = "churches_more_click";
export const CHURCHES_MORE_LINK_ATTR = "data-churches-more-click";
/** Must match the all-books anchor in lib/songs.ts. A test locks the two together. */
export const SONGS_ALL_BOOKS_LABEL = "Read all the Bible stories";

const BEACON_CLICK_EVENTS = [
  AMAZON_CLICK_EVENT,
  SONGS_BOOK_CLICK_EVENT,
  HOME_MORE_CLICK_EVENT,
  CHURCHES_MORE_CLICK_EVENT,
  MAP_BOOK_CLICK_EVENT,
  BOOK_MAP_CLICK_EVENT,
];

const PRODUCTION_HOSTS = ["www.faithfulheartsbooks.com", "faithfulheartsbooks.com"];

export function isProductionAnalyticsHost(hostname: string): boolean {
  return PRODUCTION_HOSTS.includes(hostname);
}

export function resolveAnalyticsHost(hostname: string, override?: string): string {
  if (typeof override === "string" && override.length > 0) return override;
  return hostname;
}

export function isPlayPath(pathname: string): boolean {
  return pathname === "/play" || pathname.startsWith("/play/");
}

export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function syncInternalTraffic(storage: KeyValueStorage, search: string, webdriver: boolean): boolean {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const flag = new URLSearchParams(query).get("fh_internal");
  try {
    if (flag === "1") storage.setItem(INTERNAL_STORAGE_KEY, "1");
    else if (flag === "0") storage.removeItem(INTERNAL_STORAGE_KEY);
  } catch {
    // Storage may be blocked. The URL flag and webdriver still count below.
  }
  let stored: string | null = null;
  try {
    stored = storage.getItem(INTERNAL_STORAGE_KEY);
  } catch {
    stored = null;
  }
  return flag === "1" || webdriver === true || stored === "1";
}

export type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __FH_ANALYTICS_HOST?: string;
  __fhAnalyticsBooted?: boolean;
  __fhAnalyticsPath?: string;
  __fhAnalyticsQueue?: AnalyticsQueueItem[];
  PageTransitionEvent?: typeof PageTransitionEvent;
};

type AnalyticsQueueItem = {
  name: string;
  params: Record<string, unknown>;
  flush: boolean;
};

type FetchHost = AnalyticsWindow & {
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  __fhOriginalFetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  __fhBeaconFetch?: boolean;
};

function collectUrlParams(url: string) {
  try {
    return new URL(url, "https://www.google-analytics.com").searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function isAutomaticPageViewParams(params: URLSearchParams, sharedDp: string | null) {
  return params.get("en") === "page_view" && !params.get("dp") && !sharedDp;
}

/** GA4 enhanced measurement sends its own history page_view without our page_path. */
export function isAutomaticGaPageView(url: string, bodyText = "") {
  if (!url.includes("/g/collect")) return false;
  const shared = collectUrlParams(url);
  if (!bodyText) return isAutomaticPageViewParams(shared, shared.get("dp"));
  return bodyText
    .split(/\r?\n/)
    .filter(Boolean)
    .every((line) => isAutomaticPageViewParams(new URLSearchParams(line), shared.get("dp")));
}

/**
 * Drop only automatic history page_view events. A batched POST keeps every other
 * line, including pin_open, scroll, and click hits that share the request.
 */
export function filterGaCollectPayload(url: string, bodyText = ""): { drop: boolean; body: string } {
  if (!url.includes("/g/collect")) return { drop: false, body: bodyText };
  const shared = collectUrlParams(url);
  const sharedDp = shared.get("dp");
  if (!bodyText) {
    return { drop: isAutomaticPageViewParams(shared, sharedDp), body: bodyText };
  }
  const newline = bodyText.includes("\r\n") ? "\r\n" : "\n";
  const lines = bodyText.split(/\r?\n/);
  const kept = lines.filter((line) => line !== "" && !isAutomaticPageViewParams(new URLSearchParams(line), sharedDp));
  if (kept.length === 0) return { drop: true, body: "" };
  const body = kept.join(newline) + (bodyText.endsWith("\n") ? newline : "");
  return { drop: false, body };
}

// gtag.js batches /g/collect and ignores transport_type on the event (it
// becomes ep.transport_type). sendBeacon(url, body) is text/plain;charset=UTF-8,
// which GA4 answers with 204 and then drops, so songs_book_click never reached
// Realtime while the plain page_view fetch did. Keep gtag's own request and
// mark it keepalive so navigation cannot cancel it.
function keepClickCollectsAlive(win: AnalyticsWindow) {
  const host = win as FetchHost;
  if (host.__fhBeaconFetch || typeof host.fetch !== "function") return;
  host.__fhBeaconFetch = true;
  const original = host.fetch.bind(host);
  host.__fhOriginalFetch = original;
  host.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const body = init?.body;
    const bodyText = typeof body === "string" ? body : "";
    // send_page_view:false stops the config hit, not the history hit. Remove only
    // that automatic page_view so a batched pin_open or click hit still sends.
    const filtered = filterGaCollectPayload(url, bodyText);
    if (filtered.drop) return Promise.resolve(new Response(null, { status: 204 }));
    const nextInit = filtered.body === bodyText ? init : { ...init, body: filtered.body };
    const clickCollect =
      url.includes("/g/collect") &&
      BEACON_CLICK_EVENTS.some((name) => url.includes(`en=${name}`) || filtered.body.includes(`en=${name}`));
    if (clickCollect) return original(input, { ...nextInit, keepalive: true });
    return original(input, nextInit);
  };
}

/** Ask gtag to send queued hits now, before a navigation unloads the page. */
export function flushAnalytics(win: AnalyticsWindow): void {
  const host = win as AnalyticsWindow & { PageTransitionEvent?: typeof PageTransitionEvent };
  const Ctor = host.PageTransitionEvent || (typeof PageTransitionEvent === "undefined" ? undefined : PageTransitionEvent);
  if (!Ctor || typeof win.dispatchEvent !== "function") return;
  win.dispatchEvent(new Ctor("pagehide", { persisted: false }));
}

function analyticsHostAllowsQueue(win: AnalyticsWindow): boolean {
  const hostname = resolveAnalyticsHost(win.location?.hostname || "", win.__FH_ANALYTICS_HOST);
  return isProductionAnalyticsHost(hostname);
}

/** The only path that hands a tracked event to gtag. */
function sendGtagEvent(win: AnalyticsWindow, name: string, params: Record<string, unknown>): void {
  if (typeof win.gtag !== "function") return;
  win.gtag("event", name, params);
}

/**
 * Every track* call goes through here. Before boot, production events wait in a
 * queue. Non-production hosts never boot, so those calls are discarded.
 */
function sendAnalyticsEvent(
  win: AnalyticsWindow,
  name: string,
  params: Record<string, unknown> = {},
  flush = false,
): void {
  if (win.__fhAnalyticsBooted) {
    sendGtagEvent(win, name, params);
    if (flush) flushAnalytics(win);
    return;
  }
  if (!analyticsHostAllowsQueue(win)) return;
  const queue = (win.__fhAnalyticsQueue = win.__fhAnalyticsQueue || []);
  queue.push({ name, params, flush });
}

function flushAnalyticsQueue(win: AnalyticsWindow): void {
  const queue = win.__fhAnalyticsQueue ?? [];
  win.__fhAnalyticsQueue = [];
  for (const item of queue) {
    sendGtagEvent(win, item.name, item.params);
    if (item.flush) flushAnalytics(win);
  }
}

function pageViewParams(win: AnalyticsWindow) {
  return {
    page_title: win.document?.title || "",
    page_location: win.location?.href || "",
    page_path: `${win.location?.pathname || ""}${win.location?.search || ""}`,
    send_to: GA_MEASUREMENT_ID,
  };
}

/** A client-side route change. Config never sends page_view; this does. */
export function trackRoutePageView(win: AnalyticsWindow): void {
  sendAnalyticsEvent(win, "page_view", pageViewParams(win), true);
}

export type SongPlayParams = {
  song_title: string;
  song_slug: string;
};

/** Queues song_play. No flush: playback stays on the page, and gtag sends the hit. */
export function trackSongPlay(win: AnalyticsWindow, params: SongPlayParams): void {
  sendAnalyticsEvent(win, SONG_PLAY_EVENT, {
    song_title: params.song_title,
    song_slug: params.song_slug,
  });
}

export function trackMapView(win: AnalyticsWindow): void {
  sendAnalyticsEvent(win, MAP_VIEW_EVENT, {});
}

export type MapPinOpenParams = {
  book_slug: string;
};

export function trackMapPinOpen(win: AnalyticsWindow, params: MapPinOpenParams): void {
  sendAnalyticsEvent(win, MAP_PIN_OPEN_EVENT, {
    book_slug: params.book_slug,
  });
}

export type MapRealPlaceToggleParams = {
  state: "on" | "off";
};

export function trackMapRealPlaceToggle(win: AnalyticsWindow, params: MapRealPlaceToggleParams): void {
  sendAnalyticsEvent(win, MAP_REAL_PLACE_TOGGLE_EVENT, {
    state: params.state,
  });
}

export type MapLookAroundOpenParams = {
  stop_id: string;
};

export function trackMapLookAroundOpen(win: AnalyticsWindow, params: MapLookAroundOpenParams): void {
  sendAnalyticsEvent(win, MAP_LOOK_AROUND_OPEN_EVENT, {
    stop_id: params.stop_id,
  });
}

export type BookMapClick = {
  book_slug: string;
  stop_id: string;
};

type BookMapAnchor = {
  href: string;
  getAttribute?: (name: string) => string | null;
};

/** Book-page map link. Null for every other click, including Amazon and back-home. */
export function bookMapClickFromAnchor(pathname: string, link: BookMapAnchor): BookMapClick | null {
  const match = pathname.match(/^\/book\/([^/]+)\/?$/);
  if (!match) return null;
  if (typeof link.getAttribute !== "function") return null;
  if (link.getAttribute(BOOK_MAP_LINK_ATTR) == null) return null;
  const bookSlug = decodeURIComponent(match[1]);
  if (!bookSlug) return null;
  let stopId = link.getAttribute("data-stop-id") ?? "";
  if (!stopId) {
    try {
      stopId = new URL(link.href, "https://www.faithfulheartsbooks.com").searchParams.get("stop") ?? "";
    } catch {
      stopId = "";
    }
  }
  return { book_slug: bookSlug, stop_id: stopId };
}

export function mapBookClickFromAnchor(pathname: string, href: string): { book_slug: string } | null {
  if (pathname !== "/map") return null;
  try {
    const path = new URL(href, "https://www.faithfulheartsbooks.com").pathname;
    const match = path.match(/^\/book\/([^/]+)\/?$/);
    const bookSlug = match ? decodeURIComponent(match[1]) : "";
    return bookSlug ? { book_slug: bookSlug } : null;
  } catch {
    return null;
  }
}

export type SongsBookClick = {
  song_title: string;
  book_slug: string;
};

type SongClickAnchor = {
  href: string;
  textContent?: string | null;
  closest?: (selector: string) => {
    querySelector?: (selector: string) => { textContent?: string | null } | null;
  } | null;
};

type MoreLinkAnchor = {
  href: string;
  getAttribute?: (name: string) => string | null;
};

function moreClickFromAnchor(
  pathname: string,
  expectedPath: string,
  attr: string,
  link: MoreLinkAnchor,
): { book_slug: string } | null {
  if (pathname !== expectedPath) return null;
  if (typeof link.getAttribute !== "function") return null;
  if (link.getAttribute(attr) == null) return null;
  try {
    const path = new URL(link.href, "https://www.faithfulheartsbooks.com").pathname;
    const match = path.match(/^\/book\/([^/]+)\/?$/);
    const bookSlug = match ? decodeURIComponent(match[1]) : "";
    return bookSlug ? { book_slug: bookSlug } : null;
  } catch {
    return null;
  }
}

/** Homepage "More about this book" click. Null for every other link, including the card cover. */
export function homeMoreClickFromAnchor(
  pathname: string,
  link: MoreLinkAnchor,
): { book_slug: string } | null {
  return moreClickFromAnchor(pathname, "/", HOME_MORE_LINK_ATTR, link);
}

/** Churches kit "More about this book" click. Null for every other link, including the card cover. */
export function churchesMoreClickFromAnchor(
  pathname: string,
  link: MoreLinkAnchor,
): { book_slug: string } | null {
  return moreClickFromAnchor(pathname, "/churches", CHURCHES_MORE_LINK_ATTR, link);
}

/** Params for a /songs click that opens a book, or the all-stories link. Null for every other click. */
export function songsBookClickFromAnchor(pathname: string, link: SongClickAnchor): SongsBookClick | null {
  if (pathname !== "/songs") return null;
  const label = (link.textContent ?? "").replace(/\s+/g, " ").trim();
  const isAllBooks = label === SONGS_ALL_BOOKS_LABEL;
  let bookSlug = "";
  if (!isAllBooks) {
    try {
      const path = new URL(link.href, "https://www.faithfulheartsbooks.com").pathname;
      const match = path.match(/^\/book\/([^/]+)\/?$/);
      bookSlug = match ? decodeURIComponent(match[1]) : "";
    } catch {
      bookSlug = "";
    }
    if (!bookSlug) return null;
  }
  const article = link.closest?.("article");
  const titled = article?.querySelector?.("h2, h3, .font-display");
  const songTitle = (titled?.textContent ?? "").replace(/\s+/g, " ").trim();
  return {
    song_title: songTitle,
    book_slug: isAllBooks ? "all" : bookSlug,
  };
}

export function bootAnalytics(win: AnalyticsWindow, options: { sendPageView: boolean }): boolean {
  const hostname = resolveAnalyticsHost(win.location.hostname, win.__FH_ANALYTICS_HOST);
  if (!isProductionAnalyticsHost(hostname)) {
    win.__fhAnalyticsQueue = [];
    return false;
  }
  if (win.__fhAnalyticsBooted) return true;
  win.__fhAnalyticsBooted = true;
  keepClickCollectsAlive(win);

  const internal = syncInternalTraffic(win.localStorage, win.location.search, win.navigator.webdriver === true);
  const dataLayer = (win.dataLayer = win.dataLayer || []);
  // gtag.js flushes Arguments objects. An array pushed into dataLayer is ignored.
  const gtag = new Function(
    "dataLayer",
    "return function gtag(){dataLayer.push(arguments);};",
  )(dataLayer) as (...args: unknown[]) => void;
  win.gtag = gtag;
  gtag("js", new Date());
  if (internal) gtag("set", { traffic_type: "internal" });
  // GA4 enhanced measurement also sends page_view on history changes. Own every
  // page_view here so a client-side route cannot be counted twice.
  gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });
  if (options.sendPageView) sendAnalyticsEvent(win, "page_view", pageViewParams(win));
  flushAnalyticsQueue(win);

  const script = win.document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  script.onload = () => flushAnalytics(win);
  win.document.head.appendChild(script);

  // Capture phase runs before a Next.js <Link> click handler updates the URL.
  // The listener does not call preventDefault, so a plain <a href> still
  // navigates and client-side routing still starts. gtag runs in this turn;
  // beacon transport keeps the hit if the page then unloads.
  win.document.addEventListener("click", (event) => {
    const target = event.target as { closest?: (selector: string) => HTMLAnchorElement | null } | null;
    if (typeof win.gtag !== "function" || !target?.closest) return;

    const link = target.closest(AMAZON_LINK_SELECTOR);
    if (link) {
      const params = new URLSearchParams(win.location.search.replace(/^\?/, ""));
      const bookTitle =
        link.closest("article")?.querySelector("h2, h3")?.textContent?.trim() ||
        win.document.querySelector("h1")?.textContent?.trim() ||
        win.document.title;
      win.gtag("event", AMAZON_CLICK_EVENT, {
        book_title: bookTitle,
        link_url: link.href,
        page_path: win.location.pathname,
        page_url: win.location.href,
        referrer_url: win.document.referrer || "",
        utm_source: params.get("utm_source") || "",
        utm_medium: params.get("utm_medium") || "",
        utm_campaign: params.get("utm_campaign") || "",
        transport_type: "beacon",
      });
      flushAnalytics(win);
    }

    const anchor = target.closest("a");
    if (!anchor) return;
    const songClick = songsBookClickFromAnchor(win.location.pathname, anchor);
    if (songClick) {
      // Capture runs before a Next.js <Link> click updates the URL, and it does
      // not call preventDefault. pagehide flushes gtag's own collect hit now.
      win.gtag("event", SONGS_BOOK_CLICK_EVENT, {
        song_title: songClick.song_title,
        book_slug: songClick.book_slug,
        transport_type: "beacon",
      });
      flushAnalytics(win);
      return;
    }

    const homeMore = homeMoreClickFromAnchor(win.location.pathname, anchor);
    if (homeMore) {
      win.gtag("event", HOME_MORE_CLICK_EVENT, {
        book_slug: homeMore.book_slug,
        transport_type: "beacon",
      });
      flushAnalytics(win);
      return;
    }

    const churchesMore = churchesMoreClickFromAnchor(win.location.pathname, anchor);
    if (churchesMore) {
      win.gtag("event", CHURCHES_MORE_CLICK_EVENT, {
        book_slug: churchesMore.book_slug,
        transport_type: "beacon",
      });
      flushAnalytics(win);
      return;
    }

    const bookMapClick = bookMapClickFromAnchor(win.location.pathname, anchor);
    if (bookMapClick) {
      win.gtag("event", BOOK_MAP_CLICK_EVENT, {
        book_slug: bookMapClick.book_slug,
        stop_id: bookMapClick.stop_id,
        transport_type: "beacon",
      });
      flushAnalytics(win);
      return;
    }

    const mapClick = mapBookClickFromAnchor(win.location.pathname, anchor.href);
    if (!mapClick) return;
    win.gtag("event", MAP_BOOK_CLICK_EVENT, {
      book_slug: mapClick.book_slug,
      transport_type: "beacon",
    });
    flushAnalytics(win);
  }, true);

  return true;
}
