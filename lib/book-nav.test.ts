import assert from "node:assert/strict";
import test from "node:test";
import { books, type Book } from "@/app/books";
import { getBookNav, RELATED_BOOK_COUNT } from "@/lib/book-nav";

function sample(
  slug: string,
  extras: Partial<Pick<Book, "theme" | "ageRange" | "title">> = {},
): Book {
  return {
    number: "Book 01",
    slug,
    title: extras.title ?? slug,
    status: "available",
    theme: extras.theme,
    ageRange: extras.ageRange,
  };
}

test("previous and next follow catalog order and stop at the ends", () => {
  const catalog = [
    sample("first"),
    sample("middle"),
    sample("last"),
  ];

  const start = getBookNav(catalog, "first");
  assert.equal(start.previous, null);
  assert.equal(start.next?.slug, "middle");

  const mid = getBookNav(catalog, "middle");
  assert.equal(mid.previous?.slug, "first");
  assert.equal(mid.next?.slug, "last");

  const end = getBookNav(catalog, "last");
  assert.equal(end.previous?.slug, "middle");
  assert.equal(end.next, null);
});

test("related books prefer the same theme, then nearest neighbours, and skip prev and next", () => {
  const catalog = [
    sample("trust-a", { theme: "Trust" }),
    sample("courage-a", { theme: "Courage" }),
    sample("faith-a", { theme: "Faith" }),
    sample("trust-b", { theme: "Trust" }),
    sample("love-a", { theme: "Love" }),
    sample("trust-c", { theme: "Trust" }),
    sample("faith-b", { theme: "Faith" }),
  ];

  const nav = getBookNav(catalog, "trust-b");
  assert.equal(nav.previous?.slug, "faith-a");
  assert.equal(nav.next?.slug, "love-a");
  assert.deepEqual(
    nav.related.map((book) => book.slug),
    ["trust-c", "trust-a", "courage-a"],
  );
  assert.equal(
    nav.related.some((book) => book.slug === "faith-a" || book.slug === "love-a"),
    false,
  );
});

test("a unique theme falls back to the nearest catalog neighbours", () => {
  const catalog = [
    sample("trust-a", { theme: "Trust", ageRange: "Ages 3-8" }),
    sample("courage-a", { theme: "Courage", ageRange: "Ages 3-8" }),
    sample("faith-a", { theme: "Faith", ageRange: "Ages 3-8" }),
    sample("wisdom-a", { theme: "Wisdom", ageRange: "Ages 3-8" }),
    sample("love-a", { theme: "Love", ageRange: "Ages 3-8" }),
    sample("hope-a", { theme: "Hope", ageRange: "Ages 3-8" }),
  ];

  const nav = getBookNav(catalog, "wisdom-a");
  assert.equal(nav.previous?.slug, "faith-a");
  assert.equal(nav.next?.slug, "love-a");
  assert.deepEqual(
    nav.related.map((book) => book.slug),
    ["courage-a", "hope-a", "trust-a"],
  );
});

test("same age fills remaining slots ahead of a nearer book for another age", () => {
  const catalog = [
    sample("same-age-far", { theme: "Love", ageRange: "Ages 6-8" }),
    sample("other-age-near", { theme: "Courage", ageRange: "Ages 3-5" }),
    sample("previous", { theme: "Hope", ageRange: "Ages 9-12" }),
    sample("current", { theme: "Wisdom", ageRange: "Ages 6-8" }),
    sample("next", { theme: "Faith", ageRange: "Ages 9-12" }),
  ];

  const nav = getBookNav(catalog, "current");
  assert.equal(nav.previous?.slug, "previous");
  assert.equal(nav.next?.slug, "next");
  assert.deepEqual(
    nav.related.map((book) => book.slug),
    ["same-age-far", "other-age-near"],
  );
});

test("unknown slugs and tiny catalogs do not invent links", () => {
  const only = [sample("only", { theme: "Hope" })];
  assert.deepEqual(getBookNav(only, "only"), {
    previous: null,
    next: null,
    related: [],
  });
  assert.deepEqual(getBookNav(only, "missing"), {
    previous: null,
    next: null,
    related: [],
  });
  assert.equal(RELATED_BOOK_COUNT, 3);
});

test("the published catalog hides the ends and keeps related books off prev and next", () => {
  const first = getBookNav(books, "noah-and-gods-big-promise");
  assert.equal(first.previous, null);
  assert.equal(first.next?.slug, "david-and-the-giant");
  assert.deepEqual(
    first.related.map((book) => book.slug),
    ["elisha-and-the-widows-oil", "tower-of-babel", "moses-and-the-red-sea"],
  );

  const middle = getBookNav(books, "the-good-samaritan");
  assert.equal(middle.previous?.slug, "zacchaeus");
  assert.equal(middle.next?.slug, "the-lost-sheep");
  assert.deepEqual(
    middle.related.map((book) => book.slug),
    ["jesus-welcomes-children", "the-christmas-story", "the-armor-of-god"],
  );

  const uniqueTheme = getBookNav(books, "solomon-and-wisdom");
  assert.deepEqual(
    uniqueTheme.related.map((book) => book.slug),
    ["ruth-and-naomi", "jesus-calms-the-storm", "the-easter-story"],
  );

  const last = getBookNav(books, "lazarus-comes-out");
  assert.equal(last.previous?.slug, "jesus-walks-on-water");
  assert.equal(last.next, null);
  assert.deepEqual(
    last.related.map((book) => book.slug),
    ["the-easter-story", "nehemiah-builds-the-wall", "gideons-tiny-army"],
  );

  for (const book of books) {
    const nav = getBookNav(books, book.slug);
    const slugs = new Set(nav.related.map((related) => related.slug));
    assert.equal(slugs.size, nav.related.length);
    assert.equal(slugs.has(book.slug), false);
    if (nav.previous) assert.equal(slugs.has(nav.previous.slug), false);
    if (nav.next) assert.equal(slugs.has(nav.next.slug), false);
    assert.ok(nav.related.length <= RELATED_BOOK_COUNT);
  }
});
