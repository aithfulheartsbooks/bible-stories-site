import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { defaultOpenGraph, pageMetadata } from "@/lib/page-metadata";
import { PLAY_IS_LIVE } from "@/lib/play/config";
import { siteJsonLd } from "@/lib/site-jsonld";
import { sitemapXml } from "@/lib/sitemap";
import { SITE_ORIGIN, sitePaths } from "@/lib/site-routes";

const root = process.cwd();

function readBalanced(source: string, openIndex: number, open = "{", close = "}"): string {
  let depth = 0;
  let quote: "'" | '"' | "`" | null = null;
  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") {
        i += 1;
        continue;
      }
      if (quote === "`" && ch === "$" && source[i + 1] === "{") {
        const expr = readBalanced(source, i + 1);
        i += expr.length;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return source.slice(openIndex, i + 1);
    }
  }
  throw new Error(`Unbalanced ${open} at ${openIndex}`);
}

function extractBlock(source: string, property: string): string | null {
  const match = new RegExp(`\\b${property}\\s*:`).exec(source);
  if (!match) return null;
  let i = match.index + match[0].length;
  while (source[i] === " " || source[i] === "\n") i += 1;
  if (source[i] !== "{") return null;
  return readBalanced(source, i);
}

function unquote(token: string): string {
  const quoted = token.match(/^(["'`])([\s\S]*)\1$/);
  return quoted ? quoted[2] : token;
}

function canonicalFrom(source: string): string | null {
  const block = extractBlock(source, "alternates") ?? source;
  const match = block.match(/\bcanonical:\s*(`[^`]*`|"[^"]*"|'[^']*')/);
  return match ? unquote(match[1]) : null;
}

function openGraphUrlFrom(source: string): string | null {
  const block = extractBlock(source, "openGraph");
  if (!block) return null;
  const match = block.match(/\burl:\s*(`[^`]*`|"[^"]*"|'[^']*')/);
  return match ? unquote(match[1]) : null;
}

function readQuoted(source: string, start: number): string {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (quote === "`" && source[i] === "$" && source[i + 1] === "{") {
      const expr = readBalanced(source, i + 1);
      i += 1 + expr.length;
      continue;
    }
    if (source[i] === quote) return source.slice(start, i + 1);
    i += 1;
  }
  throw new Error("unterminated path string");
}

function helperPath(source: string): string | null {
  const match = source.match(/pageMetadata\(\s*\{\s*path:\s*/);
  if (!match || match.index === undefined) return null;
  let i = match.index + match[0].length;
  while (source[i] === " " || source[i] === "\n") i += 1;
  const quote = source[i];
  if (quote === '"' || quote === "'" || quote === "`") return readQuoted(source, i);
  const ident = source.slice(i).match(/^sitePaths\.\w+/);
  return ident ? ident[0] : null;
}

function resolveToken(token: string): string {
  const key = token.match(/^sitePaths\.(\w+)$/);
  if (key) {
    assert.ok(key[1] in sitePaths, `sitePaths.${key[1]} is not defined`);
    return sitePaths[key[1] as keyof typeof sitePaths];
  }
  return unquote(token);
}

function walkPages(dir: string): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkPages(full));
    else if (entry.name === "page.tsx") found.push(full);
  }
  return found;
}

function routeFromPage(file: string): string | null {
  const rel = path.relative(path.join(root, "app"), file).replaceAll("\\", "/");
  if (rel.includes("[")) return null;
  const trimmed = rel.slice(0, -"/page.tsx".length);
  return trimmed === "" ? "/" : `/${trimmed}`;
}

type Resolved = { canonical: string | null; ogUrl: string | null };

function resolvePage(source: string, layout: Resolved): Resolved {
  const helper = helperPath(source);
  if (helper) {
    const pathValue = resolveToken(helper);
    return { canonical: pathValue, ogUrl: pathValue };
  }
  return {
    canonical: canonicalFrom(source) ?? layout.canonical,
    ogUrl: openGraphUrlFrom(source) ?? layout.ogUrl,
  };
}

test("og:url equals canonical for every page", () => {
  const layoutSource = fs.readFileSync(path.join(root, "app/layout.tsx"), "utf8");
  const layout: Resolved = {
    canonical: canonicalFrom(layoutSource),
    ogUrl: openGraphUrlFrom(layoutSource),
  };
  assert.equal(layout.canonical, null);
  assert.equal(layout.ogUrl, null);
  const problems: string[] = [];

  for (const file of walkPages(path.join(root, "app"))) {
    const route = routeFromPage(file);
    const resolved = resolvePage(fs.readFileSync(file, "utf8"), layout);
    const label = route ?? path.relative(root, file);
    if (!resolved.canonical) problems.push(`${label}: missing canonical`);
    if (resolved.ogUrl !== resolved.canonical) {
      problems.push(`${label}: og:url ${resolved.ogUrl} != canonical ${resolved.canonical}`);
    }
    if (route && resolved.canonical !== route) {
      problems.push(`${label}: canonical ${resolved.canonical} != route ${route}`);
    }
    if (!route) {
      assert.equal(resolved.canonical, "/book/${book.slug}");
    }
  }

  assert.deepEqual(problems, []);
});

test("a page that only sets canonical inherits a layout og:url", () => {
  const resolved = resolvePage(
    `export const metadata = { alternates: { canonical: "/about" } };`,
    { canonical: "/", ogUrl: "/" },
  );
  assert.equal(resolved.canonical, "/about");
  assert.equal(resolved.ogUrl, "/");
  assert.notEqual(resolved.ogUrl, resolved.canonical);
});

test("pageMetadata keeps canonical and og:url on the same path", () => {
  const inherited = pageMetadata({ path: "/about", title: "About", description: "About Faith Rivers." });
  assert.equal(inherited.alternates?.canonical, "/about");
  assert.equal(inherited.openGraph?.url, "/about");
  assert.equal(inherited.openGraph?.images, defaultOpenGraph.images);

  const overridden = pageMetadata({
    path: sitePaths.play,
    openGraph: { url: "/", title: "Play", images: defaultOpenGraph.images },
  });
  assert.equal(overridden.alternates?.canonical, "/play");
  assert.equal(overridden.openGraph?.url, "/play");
  assert.equal(overridden.openGraph?.images, defaultOpenGraph.images);
});

test("sitemap lists every indexable url and does not invent lastmod", () => {
  const xml = sitemapXml();
  assert.equal(xml.includes("<lastmod>"), false);
  assert.equal(xml.includes("2026-08-25"), false);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const indexable: string[] = [];

  for (const file of walkPages(path.join(root, "app"))) {
    const route = routeFromPage(file);
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /pageMetadata\(/, path.relative(root, file));
    if (!route) continue;
    const loc = route === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${route}`;
    if (/index:\s*false/.test(source)) {
      assert.equal(locs.includes(loc), false, loc);
      continue;
    }
    if (route === sitePaths.play && !PLAY_IS_LIVE) continue;
    indexable.push(loc);
  }

  for (const loc of indexable) assert.ok(locs.includes(loc), loc);
  const available = books.filter((book) => book.status === "available");
  for (const book of available) {
    assert.ok(locs.includes(`${SITE_ORIGIN}/book/${book.slug}`));
  }
  const bookLocs = locs.filter((loc) => loc.includes("/book/"));
  assert.equal(bookLocs.length, available.length);
  assert.deepEqual(new Set(locs.filter((loc) => !loc.includes("/book/"))), new Set(indexable));
  assert.equal(locs.length, indexable.length + available.length);
  assert.ok(locs.includes(`${SITE_ORIGIN}/privacy`));
  assert.equal(locs.includes(`${SITE_ORIGIN}/map`), false);
  assert.equal(new Set(locs).size, locs.length);

  const pathValues = new Set<string>(Object.values(sitePaths));
  for (const file of walkPages(path.join(root, "app"))) {
    const route = routeFromPage(file);
    if (route) assert.ok(pathValues.has(route), route);
  }
  for (const route of pathValues) {
    const rel = route === "/" ? "app/page.tsx" : `app${route}/page.tsx`;
    assert.equal(fs.existsSync(path.join(root, rel)), true, rel);
  }
});

test("site JSON-LD is Organization and WebSite using facts already in the repo", () => {
  const parsed = JSON.parse(JSON.stringify(siteJsonLd())) as {
    "@context": string;
    "@graph": Array<{
      "@type": string;
      name?: string;
      alternateName?: string;
      legalName?: string;
      url?: string;
      logo?: string;
      sameAs?: string[];
    }>;
  };
  assert.equal(parsed["@context"], "https://schema.org");
  assert.deepEqual(
    parsed["@graph"].map((item) => item["@type"]),
    ["Organization", "WebSite"],
  );
  const org = parsed["@graph"][0];
  const website = parsed["@graph"][1];
  for (const node of [org, website]) {
    assert.equal(node.name, "Faithful Hearts Books");
    assert.equal(node.alternateName, "Bible Stories for Little Hearts");
    assert.equal(node.legalName, undefined);
  }
  assert.equal(org.url, SITE_ORIGIN);
  assert.equal(website.url, SITE_ORIGIN);
  assert.equal(org.logo, `${SITE_ORIGIN}/Faith_Rivers.png`);
  assert.equal(fs.existsSync(path.join(root, "public/Faith_Rivers.png")), true);
  const footer = fs.readFileSync(path.join(root, "components/SiteFooter.tsx"), "utf8");
  const etsy = fs.readFileSync(path.join(root, "lib/etsy.ts"), "utf8");
  assert.ok(org.sameAs && org.sameAs.length > 0);
  for (const url of org.sameAs) {
    assert.ok(footer.includes(url) || etsy.includes(url), url);
  }
  const serialized = JSON.stringify(parsed);
  assert.equal(serialized.includes("legalName"), false);
  assert.equal(serialized.includes("SearchAction"), false);
  assert.equal(serialized.includes("telephone"), false);
  assert.equal(serialized.includes("address"), false);
  assert.equal(serialized.includes("aggregateRating"), false);
  assert.equal(serialized.includes('"Book"'), false);
  assert.equal(serialized.includes('"Product"'), false);
  const layout = fs.readFileSync(path.join(root, "app/layout.tsx"), "utf8");
  assert.match(layout, /type="application\/ld\+json"/);
  assert.match(layout, /siteJsonLd\(\)/);
  const bookPage = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");
  assert.equal(bookPage.match(/"@type": "Book"/g)?.length, 1);
});
