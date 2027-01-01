import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { books } from "@/app/books";
import { BOOK_THEMES, kitForTheme, thisWeeksTheme } from "@/lib/tonight";

const root = process.cwd();
const cardPath = path.join(root, "components/BookCard.tsx");
const moreLinkPath = path.join(root, "components/BookMoreLink.tsx");
const collectionPath = path.join(root, "components/BookCollection.tsx");
const churchesPath = path.join(root, "app/churches/ChurchesClient.tsx");
const tonightPath = path.join(root, "app/tonight/TonightClient.tsx");

type CardProps = {
  book: (typeof books)[number];
  index: number;
  moreLinkSurface?: "home" | "churches";
};

function compileTsx(filePath: string) {
  const source = fs.readFileSync(filePath, "utf8");
  return ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filePath,
  }).outputText;
}

async function loadBookCard() {
  const dir = fs.mkdtempSync(path.join(root, "node_modules/.cache-home-book-card-"));
  fs.writeFileSync(path.join(dir, "image.mjs"), "export default function Image(){return null}\n");
  fs.writeFileSync(
    path.join(dir, "link.mjs"),
    'import { createElement } from "react";\nexport default function Link({ href, children, ...props }) {\n  return createElement("a", { href, ...props }, children);\n}\n',
  );
  fs.writeFileSync(path.join(dir, "books.mjs"), "export {};\n");
  fs.writeFileSync(
    path.join(dir, "covers.mjs"),
    "export const coverMap = { default: function Cover() { return null; } };\n",
  );
  const moreCompiled = compileTsx(moreLinkPath)
    .replaceAll('from "next/link"', 'from "./link.mjs"')
    .replaceAll('from "@/app/books"', 'from "./books.mjs"');
  fs.writeFileSync(path.join(dir, "BookMoreLink.mjs"), moreCompiled);
  const file = path.join(dir, "BookCard.mjs");
  const compiled = compileTsx(cardPath)
    .replaceAll('from "next/image"', 'from "./image.mjs"')
    .replaceAll('from "next/link"', 'from "./link.mjs"')
    .replaceAll('from "@/app/books"', 'from "./books.mjs"')
    .replaceAll('from "./BookCovers"', 'from "./covers.mjs"')
    .replaceAll('from "./BookMoreLink"', 'from "./BookMoreLink.mjs"');
  fs.writeFileSync(file, compiled);
  try {
    return (await import(pathToFileURL(file).href)) as {
      default: ComponentType<CardProps>;
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function assertMoreLink(
  html: string,
  book: (typeof books)[number],
  attr: "data-home-more-click" | "data-churches-more-click",
) {
  const href = `/book/${book.slug}`;
  assert.match(
    html,
    new RegExp(`<a[^>]*href="${escapeRegExp(href)}"[^>]*${attr}="${escapeRegExp(book.slug)}"`),
  );
  assert.match(
    html,
    new RegExp(`aria-label="More about this book: ${escapeRegExp(escapeHtml(book.title))}"`),
  );
  assert.match(html, /More about this book ›/);
  const moreLink = html.match(new RegExp(`<a[^>]*${attr}="${escapeRegExp(book.slug)}"[^>]*>`));
  assert.ok(moreLink, book.slug);
  assert.doesNotMatch(moreLink[0], /target="_blank"/);
}

test("card surfaces opt into the shared more-about link", () => {
  const card = fs.readFileSync(cardPath, "utf8");
  const moreLink = fs.readFileSync(moreLinkPath, "utf8");
  const collection = fs.readFileSync(collectionPath, "utf8");
  const churches = fs.readFileSync(churchesPath, "utf8");
  const tonight = fs.readFileSync(tonightPath, "utf8");

  assert.match(collection, /<BookCard key=\{book\.slug\} book=\{book\} index=\{index\} moreLinkSurface="home" \/>/);
  assert.match(churches, /<BookCard key=\{book\.slug\} book=\{book\} index=\{index\} moreLinkSurface="churches" \/>/);
  assert.doesNotMatch(tonight, /moreLinkSurface|showHomeMoreLink|More about this book/);
  assert.match(card, /moreLinkSurface\?: BookMoreLinkSurface/);
  assert.match(card, /<BookMoreLink book=\{book\} surface=\{moreLinkSurface\} \/>/);
  assert.match(moreLink, /href=\{`\/book\/\$\{book\.slug\}`\}/);
  assert.match(moreLink, /data-home-more-click/);
  assert.match(moreLink, /data-churches-more-click/);
  assert.match(moreLink, /aria-label=\{`More about this book: \$\{book\.title\}`\}/);
  assert.match(moreLink, /More about this book ›/);
  assert.match(moreLink, /text-terracotta hover:text-chestnut/);
  assert.match(moreLink, /focus-visible:outline-terracotta/);
  assert.match(moreLink, /min-h-11/);
  assert.doesNotMatch(moreLink, /target="_blank"/);
  assert.match(card, /href=\{book\.amazonUrl\}/);
  assert.match(card, /target="_blank"/);
  assert.match(card, /rel="noopener noreferrer"/);
  assert.match(
    card,
    /className="inline-flex items-center justify-center gap-2 rounded-full bg-terracotta px-6 py-3.5 text-sm font-semibold text-cream shadow-md transition-all hover:scale-105 hover:bg-chestnut"/,
  );
  assert.match(card, /Find on Amazon →/);
  assert.match(churches, /faithriversstudio|ETSY_SHOP_URL/);
  assert.match(churches, /Shop the series on Amazon →/);
  assert.match(churches, /Visit our Etsy shop/);
});

test("every homepage card renders the more-about link with the book slug href", async () => {
  const { default: BookCard } = await loadBookCard();
  const available = books.filter((book) => book.status === "available");
  assert.ok(available.length > 0);

  for (const [index, book] of available.entries()) {
    const html = renderToStaticMarkup(
      createElement(BookCard, { book, index, moreLinkSurface: "home" }),
    );
    assertMoreLink(html, book, "data-home-more-click");
    assert.match(html, /Find on Amazon →/);
    if (book.amazonUrl) {
      assert.match(html, new RegExp(`href="${escapeRegExp(book.amazonUrl)}"`));
    }
  }

  const hidden = renderToStaticMarkup(createElement(BookCard, { book: available[0], index: 0 }));
  assert.doesNotMatch(hidden, /More about this book/);
  assert.doesNotMatch(hidden, /data-home-more-click/);
  assert.doesNotMatch(hidden, /data-churches-more-click/);
});

test("every catalog book renders the churches more-about link with the book slug href", async () => {
  const { default: BookCard } = await loadBookCard();
  assert.equal(books.length, 36);

  for (const [index, book] of books.entries()) {
    if (book.status !== "available") continue;
    const html = renderToStaticMarkup(
      createElement(BookCard, { book, index, moreLinkSurface: "churches" }),
    );
    assertMoreLink(html, book, "data-churches-more-click");
    assert.doesNotMatch(html, /data-home-more-click/);
    assert.match(html, /Find on Amazon →/);
    if (book.amazonUrl) {
      assert.match(html, new RegExp(`href="${escapeRegExp(book.amazonUrl)}"`));
    }
  }
});

test("weekly churches kits keep the more-about link for every book that week can show", async () => {
  const { default: BookCard } = await loadBookCard();
  const seen = new Set<string>();
  const start = new Date(2026, 0, 1, 12);

  for (let week = 0; week < BOOK_THEMES.length * 2; week++) {
    const date = new Date(start.getTime() + week * 7 * 86_400_000);
    const theme = thisWeeksTheme(date);
    const kit = kitForTheme(theme);
    assert.equal(kit.length, 3, `${date.toISOString()} ${theme}`);

    for (const [index, book] of kit.entries()) {
      const html = renderToStaticMarkup(
        createElement(BookCard, { book, index, moreLinkSurface: "churches" }),
      );
      assertMoreLink(html, book, "data-churches-more-click");
      seen.add(book.slug);
    }
  }

  const pickerSeen = new Set<string>();
  for (const theme of BOOK_THEMES) {
    for (const [index, book] of kitForTheme(theme).entries()) {
      const html = renderToStaticMarkup(
        createElement(BookCard, { book, index, moreLinkSurface: "churches" }),
      );
      assertMoreLink(html, book, "data-churches-more-click");
      pickerSeen.add(book.slug);
    }
  }

  assert.ok(seen.size > 0);
  assert.deepEqual([...pickerSeen].sort(), [...seen].sort());
});

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}
