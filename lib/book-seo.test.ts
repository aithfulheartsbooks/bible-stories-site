import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { bookSeoDescription, bookSeoTitle } from "@/lib/book-seo";

const root = process.cwd();
const EN_DASH = "\u2013";
const AGES = `3${EN_DASH}8`;
const STANDARD_TAIL = ` Picture Book for Kids (Ages ${AGES}) | Faith Rivers`;
const SHORT_TAIL = ` Kids Picture Book (Ages ${AGES}) | Faith Rivers`;

const PRICE_OR_FREE = /\b(free|price|priced|pricing|sale|discount|cheap|\$)\b/i;
const LEGAL_NAME = /\b(Henry|Zhao)\b/;

function expectedTitle(bookTitle: string): string {
  const standard = `${bookTitle}${STANDARD_TAIL}`;
  if (standard.length <= 70) return standard;
  return `${bookTitle}${SHORT_TAIL}`;
}

function metaDescription(bookTitle: string): string {
  return bookSeoDescription(books.find((book) => book.title === bookTitle)!);
}

test("all 36 book pages use the exact SEO title format", () => {
  assert.equal(books.length, 36);
  const titles = books.map((book) => {
    const title = bookSeoTitle(book.title);
    const standard = `${book.title}${STANDARD_TAIL}`;
    const short = `${book.title}${SHORT_TAIL}`;
    assert.equal(title, expectedTitle(book.title), book.slug);
    assert.equal(title === standard || title === short, true, book.slug);
    if (standard.length <= 70) assert.equal(title, standard, book.slug);
    else assert.equal(title, short, book.slug);
    assert.equal(title.includes("Bible Stories for Little Hearts"), false, book.slug);
    assert.equal(title.split("| Faith Rivers").length, 2, book.slug);
    assert.equal(title.startsWith(`${book.title} `), true, book.slug);
    assert.equal(/\.\./.test(title), false, book.slug);
    return title;
  });
  assert.equal(new Set(titles).size, titles.length);
});

test("all 36 book meta descriptions follow the SEO description format", () => {
  const descriptions = books.map((book) => {
    const description = bookSeoDescription(book);
    const prefix = `Illustrated ${book.title} Bible story picture book for ages ${AGES}.`;
    assert.equal(description.startsWith(`${prefix} `), true, book.slug);
    assert.equal(description.endsWith(" Paperback & Kindle."), true, book.slug);
    assert.equal(description.length >= 145 && description.length <= 160, true, `${book.slug} ${description.length}`);
    assert.equal(description.length <= 165, true, book.slug);
    assert.equal(/\.\./.test(description), false, description);
    assert.equal(/ {2,}/.test(description), false, description);
    assert.equal(PRICE_OR_FREE.test(description), false, description);
    assert.equal(LEGAL_NAME.test(description), false, description);
    assert.equal(LEGAL_NAME.test(bookSeoTitle(book.title)), false, book.slug);

    const hook = description.slice(prefix.length + 1, description.length - " Paperback & Kindle.".length);
    assert.match(hook, /^[^.!?]+[.!?]$/, hook);
    assert.equal(description.includes("Faith Rivers"), false, book.slug);
    return description;
  });
  assert.equal(new Set(descriptions).size, descriptions.length);
});

test("a fitting blurb sentence is kept, and the short title is only the fallback", () => {
  const jonah = books.find((book) => book.slug === "jonah-and-the-big-fish");
  assert.ok(jonah?.blurb);
  const jonahSentence = jonah.blurb.split(/(?<=[.!?])\s+/)[0];
  assert.equal(metaDescription(jonah.title).includes(jonahSentence), true);

  const elijah = books.find((book) => book.slug === "elijah-and-the-still-small-voice");
  assert.ok(elijah);
  const standard = `${elijah.title}${STANDARD_TAIL}`;
  assert.equal(standard.length > 70, true);
  assert.equal(bookSeoTitle(elijah.title), `${elijah.title}${SHORT_TAIL}`);
});

test("book generateMetadata drives title, description, Open Graph, and Twitter from the helper", () => {
  const source = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");
  const start = source.indexOf("export function generateMetadata");
  const end = source.indexOf("\nfunction StorybookArt");
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);

  assert.match(fn, /const title = bookSeoTitle\(book\.title\)/);
  assert.match(fn, /const description = bookSeoDescription\(book\)/);
  assert.match(fn, /title:\s*\{\s*absolute:\s*title\s*\}/);
  assert.match(
    fn,
    /openGraph:\s*\{\s*title,\s*description,/,
  );
  assert.match(fn, /twitter:\s*\{[^}]*title,\s*description,/);

  const layout = fs.readFileSync(path.join(root, "app/layout.tsx"), "utf8");
  assert.equal(layout.includes("title.template"), false);
  assert.equal(layout.includes("template:"), false);
});
