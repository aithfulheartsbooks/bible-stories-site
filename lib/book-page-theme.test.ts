import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";

const root = process.cwd();
const pageSource = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");

const NOAH = "noah-and-gods-big-promise";
const SHARED_ART = new Set(["hills", "sea", "default"]);
/** Books whose story artwork is still the shared rainbow arcs. Noah is not one of them. */
const RAINBOW_ART_SLUGS = new Set(["the-creation-story", "adam-and-eve-in-the-garden"]);

function themeBlock(slug: string): string | null {
  const quoted = pageSource.indexOf(`"${slug}": {`);
  const bare = pageSource.indexOf(`\n  ${slug}: {`);
  const start = quoted >= 0 ? quoted : bare;
  if (start < 0) return null;
  const end = pageSource.indexOf("\n  },", start);
  assert.ok(end > start, slug);
  return pageSource.slice(start, end);
}

function artOf(block: string): string {
  const match = block.match(/art: "([^"]+)"/);
  assert.ok(match, block.slice(0, 80));
  return match[1];
}

test("noah uses the shared hills artwork and palette, with no rainbow decoration", () => {
  const noah = themeBlock(NOAH);
  const david = themeBlock("david-and-the-giant");
  assert.ok(noah);
  assert.ok(david);

  assert.equal(artOf(noah), "hills");
  assert.equal(artOf(david), "hills");
  assert.equal(noah.includes('art: "rainbow"'), false);
  assert.equal(noah.includes("🌈"), false);
  assert.equal(noah.includes("blue-300"), false);
  assert.match(noah, /glowClass: "bg-sky\/45"/);
  assert.match(noah, /label: "Promise"/);
  assert.match(noah, /label: "Peace"/);
  assert.match(noah, /label: "Trust"/);
  assert.match(noah, /emoji: "⭐"/);

  const keys = (block: string) =>
    [...block.matchAll(/^\s{4}(\w+):/gm)].map((match) => match[1]).sort();
  assert.deepEqual(keys(noah), keys(david));
});

test("noah is not in the rainbow-art set, and every book theme uses a known art", () => {
  assert.equal(books.length, 36);
  const rainbow: string[] = [];

  for (const book of books) {
    const block = themeBlock(book.slug);
    const art = block ? artOf(block) : "default";
    if (art === "rainbow") rainbow.push(book.slug);
    else assert.equal(SHARED_ART.has(art), true, `${book.slug} art ${art}`);
  }

  assert.deepEqual(rainbow.sort(), [...RAINBOW_ART_SLUGS].sort());
  assert.equal(rainbow.includes(NOAH), false);
});

test("the book page layout does not special-case noah", () => {
  const start = pageSource.indexOf("export default function BookPage");
  assert.ok(start >= 0);
  const fn = pageSource.slice(start);

  assert.equal(fn.includes(NOAH), false);
  assert.equal(fn.includes("rainbow"), false);
  assert.match(fn, /<StorybookArt art=\{theme\.art\} \/>/);
  assert.match(fn, /<BookPeek/);
  assert.match(fn, /<BookSongSection book=\{book\} \/>/);
  assert.match(fn, /<BookPageNav book=\{book\} \/>/);
  assert.match(fn, /Buy on Amazon/);
  assert.match(fn, /const theme = themes\[book\.slug\] \|\| defaultTheme/);
});

test("noah keeps its own cover, blurb, song, amazon link, and peek", () => {
  const noah = books.find((book) => book.slug === NOAH);
  assert.ok(noah);
  assert.equal(noah.title, "Noah and God's Big Promise");
  assert.equal(noah.subtitle, "Bible Stories for Little Hearts");
  assert.equal(noah.coverImage, "/covers/noah.png");
  assert.equal(noah.amazonUrl, "https://www.amazon.com/dp/B0GYHZ8P9S");
  assert.equal(noah.status, "available");
  assert.match(noah.blurb ?? "", /promise of the rainbow/);
  assert.equal(noah.song?.title, "Rise and Shine (Arky Arky)");
  assert.equal(noah.song?.embedId, "56QWeYtHW0k");

  const peekSource = fs.readFileSync(path.join(root, "lib/peeks-a.ts"), "utf8");
  const peekStart = peekSource.indexOf(`"${NOAH}": [`);
  const peekEnd = peekSource.indexOf('"david-and-the-giant": [');
  assert.ok(peekStart >= 0 && peekEnd > peekStart);
  const noahPeek = peekSource.slice(peekStart, peekEnd);
  assert.equal(noahPeek.split("kicker:").length - 1, 4);
  assert.match(noahPeek, /kicker: "A rainbow"/);

  for (const book of books) {
    assert.ok(book.amazonUrl, book.slug);
    assert.ok(book.coverImage, book.slug);
    assert.ok(book.song?.embedId, book.slug);
    assert.equal(pageSource.includes(`"${book.slug}"`) || pageSource.includes(`\n  ${book.slug}: {`), true, book.slug);
  }
});
