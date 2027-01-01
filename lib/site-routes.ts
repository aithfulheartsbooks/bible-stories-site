export const SITE_ORIGIN = "https://www.faithfulheartsbooks.com";
export const SITE_NAME = "Bible Stories for Little Hearts";

export const sitePaths = {
  home: "/",
  tonight: "/tonight",
  songs: "/songs",
  churches: "/churches",
  about: "/about",
  shop: "/shop",
  freeResources: "/free-resources",
  contact: "/contact",
  privacy: "/privacy",
  play: "/play",
  contactThankYou: "/contact/thank-you",
  newsletterThankYou: "/newsletter/thank-you",
  secretBookWheel: "/secret-book-wheel",
  secretGiveawayLab: "/secret-giveaway-lab",
  map: "/map",
} as const;

export type SitePath = (typeof sitePaths)[keyof typeof sitePaths];

export const indexableStaticRoutes = [
  { path: sitePaths.home, changefreq: "weekly", priority: "1.0" },
  { path: sitePaths.tonight, changefreq: "daily", priority: "0.9" },
  { path: sitePaths.songs, changefreq: "monthly", priority: "0.8" },
  { path: sitePaths.churches, changefreq: "weekly", priority: "0.8" },
  { path: sitePaths.about, changefreq: "monthly", priority: "0.7" },
  { path: sitePaths.shop, changefreq: "monthly", priority: "0.7" },
  { path: sitePaths.freeResources, changefreq: "monthly", priority: "0.7" },
  { path: sitePaths.map, changefreq: "weekly", priority: "0.8" },
  { path: sitePaths.contact, changefreq: "monthly", priority: "0.5" },
  { path: sitePaths.privacy, changefreq: "monthly", priority: "0.3" },
] as const;

export const playSitemapRoute = {
  path: sitePaths.play,
  changefreq: "daily",
  priority: "0.7",
} as const;
