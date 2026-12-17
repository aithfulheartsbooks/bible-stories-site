import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";

const root = process.cwd();
const pageSource = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");

const NOAH = "noah-and-gods-big-promise";
const SHARED_ART = new Set(["hills", "sea", "default"]);
const PALETTE_GLOW = /^bg-(?:sky|gold|sage|peach|pink-soft)\/\d+$/;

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

test("no book page uses rainbow art, a rainbow icon, or an off-palette glow", () => {
  assert.equal(books.length, 36);
  assert.equal(pageSource.includes('art: "rainbow"'), false);
  assert.equal(pageSource.includes('"rainbow"'), false);
  assert.equal(pageSource.includes("🌈"), false);

  const artStart = pageSource.indexOf("function StorybookArt");
  const artEnd = pageSource.indexOf("function MovingStoryCharacters");
  assert.ok(artStart >= 0 && artEnd > artStart);
  assert.equal(pageSource.slice(artStart, artEnd).includes("rainbow"), false);

  const glows = [...pageSource.matchAll(/glowClass: "([^"]+)"/g)].map((match) => match[1]);
  assert.ok(glows.length >= books.length);
  for (const glow of glows) assert.match(glow, PALETTE_GLOW, glow);

  for (const slug of ["the-creation-story", "adam-and-eve-in-the-garden", NOAH]) {
    const block = themeBlock(slug);
    assert.ok(block);
    assert.equal(artOf(block), "hills");
    assert.equal(block.includes("🌈"), false);
  }

  const storyArt: Record<string, string> = {
    "david-and-the-giant": "hills",
    "moses-and-the-red-sea": "sea",
    "jonah-and-the-big-fish": "sea",
    "jesus-calms-the-storm": "sea",
    "the-birth-of-moses": "sea",
    "the-christmas-story": "default",
    "esther-the-brave-queen": "default",
    "the-creation-story": "hills",
    "adam-and-eve-in-the-garden": "hills",
    [NOAH]: "hills",
  };
  const pageClasses = new Set<string>();

  for (const book of books) {
    const block = themeBlock(book.slug);
    const art = block ? artOf(block) : "default";
    assert.equal(SHARED_ART.has(art), true, `${book.slug} art ${art}`);
    if (storyArt[book.slug]) assert.equal(art, storyArt[book.slug], book.slug);
    if (block) {
      assert.equal(block.includes("🌈"), false, book.slug);
      const glow = block.match(/glowClass: "([^"]+)"/);
      assert.ok(glow);
      assert.match(glow[1], PALETTE_GLOW, book.slug);
      const pageClass = block.match(/pageClass: "([^"]+)"/);
      assert.ok(pageClass);
      pageClasses.add(pageClass[1]);
    }
  }

  assert.ok(pageClasses.size > 1);
  const christmas = themeBlock("the-christmas-story");
  assert.ok(christmas);
  assert.match(christmas, /from-twilight/);
  const jonah = themeBlock("jonah-and-the-big-fish");
  assert.ok(jonah);
  assert.match(jonah, /from-sky/);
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
