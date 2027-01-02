import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { STORY_MAP_STOPS } from "@/data/story-map-stops";
import { BOOK_MAP_LINK_ATTR as ANALYTICS_BOOK_MAP_LINK_ATTR } from "@/lib/analytics-traffic";
import { storyMapStop, storyMapStopById } from "@/lib/story-map";
import {
  BOOK_MAP_LINK_ATTR,
  BOOK_MAP_LINK_TEXT,
  bookStoryMapHref,
  bookStoryMapStopId,
} from "@/lib/story-map-books";

const root = process.cwd();

test("every catalog book maps to a story-map href from the stop table", () => {
  assert.equal(BOOK_MAP_LINK_TEXT, "See where this story happened on the map");
  assert.equal(BOOK_MAP_LINK_ATTR, ANALYTICS_BOOK_MAP_LINK_ATTR);
  assert.equal(books.length, 36);

  for (const book of books) {
    const stop = storyMapStop(book.slug);
    const href = bookStoryMapHref(book.slug);
    if (stop) {
      assert.equal(href, `/map?stop=${stop.id}`, book.slug);
      assert.equal(bookStoryMapStopId(book.slug), stop.id, book.slug);
      assert.equal(storyMapStopById(stop.id)?.slug, book.slug, book.slug);
      assert.equal(STORY_MAP_STOPS[stop.slug].id, stop.id, book.slug);
    } else {
      assert.equal(href, "/map", book.slug);
      assert.equal(bookStoryMapStopId(book.slug), "", book.slug);
    }

    const stopParam = new URL(href, "https://www.faithfulheartsbooks.com").searchParams.get("stop");
    if (stopParam) {
      assert.ok(storyMapStopById(stopParam), `${book.slug} points at missing stop ${stopParam}`);
    }
  }

  assert.equal(bookStoryMapHref("noah-and-gods-big-promise"), "/map?stop=noah");
  assert.equal(bookStoryMapHref("jonah-and-the-big-fish"), "/map?stop=jonah");
  assert.equal(bookStoryMapHref("the-good-samaritan"), "/map?stop=good-samaritan");
  assert.equal(bookStoryMapHref("the-creation-story"), "/map?stop=creation");
  assert.equal(bookStoryMapHref("not-a-book"), "/map");
});

test("a book with a stop fails if the map link is missing or points at a missing stop", () => {
  const page = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");
  const link = fs.readFileSync(path.join(root, "components/BookMapLink.tsx"), "utf8");
  const amazonAt = page.indexOf("Buy on Amazon");
  const mapLinkAt = page.indexOf("<BookMapLink slug={book.slug} />");
  assert.ok(amazonAt >= 0 && mapLinkAt > amazonAt);
  assert.match(page, /import BookMapLink from "@\/components\/BookMapLink"/);
  assert.doesNotMatch(page, /"use client"/);
  assert.match(link, /<a\s/);
  assert.match(link, /href=\{href\}/);
  assert.match(link, /BOOK_MAP_LINK_TEXT/);
  assert.match(link, /bookStoryMapHref\(slug\)/);
  assert.doesNotMatch(link, /"use client"/);
  assert.doesNotMatch(link, /next\/link/);

  for (const book of books) {
    const stop = storyMapStop(book.slug);
    if (!stop) continue;
    const href = bookStoryMapHref(book.slug);
    assert.equal(href.startsWith("/map?stop="), true, book.slug);
    const stopId = href.slice("/map?stop=".length);
    assert.ok(storyMapStopById(stopId), `${book.slug} href ${href} is not a real stop`);
  }
});
