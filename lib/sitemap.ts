import { books } from "@/app/books";
import { PLAY_IS_LIVE } from "@/lib/play/config";
import {
  indexableStaticRoutes,
  playSitemapRoute,
  SITE_ORIGIN,
} from "@/lib/site-routes";

export type SitemapEntry = {
  loc: string;
  changefreq: string;
  priority: string;
};

function absolute(path: string) {
  return path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

export function sitemapEntries(): SitemapEntry[] {
  const entries: SitemapEntry[] = indexableStaticRoutes.map((route) => ({
    loc: absolute(route.path),
    changefreq: route.changefreq,
    priority: route.priority,
  }));

  for (const book of books) {
    if (book.status !== "available") continue;
    entries.push({
      loc: absolute(`/book/${book.slug}`),
      changefreq: "monthly",
      priority: "0.8",
    });
  }

  if (PLAY_IS_LIVE) {
    entries.push({
      loc: absolute(playSitemapRoute.path),
      changefreq: playSitemapRoute.changefreq,
      priority: playSitemapRoute.priority,
    });
  }

  return entries;
}

export function sitemapXml(entries = sitemapEntries()) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (url) => `  <url>
    <loc>${url.loc}</loc>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>`;
}
