import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { books } from "@/app/books";

const root = process.cwd();
const cardPath = path.join(root, "components/BookCard.tsx");
const collectionPath = path.join(root, "components/BookCollection.tsx");
const churchesPath = path.join(root, "app/churches/ChurchesClient.tsx");
const tonightPath = path.join(root, "app/tonight/TonightClient.tsx");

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
  const file = path.join(dir, "BookCard.mjs");
  const compiled = compileTsx(cardPath)
    .replaceAll('from "next/image"', 'from "./image.mjs"')
    .replaceAll('from "next/link"', 'from "./link.mjs"')
    .replaceAll('from "@/app/books"', 'from "./books.mjs"')
    .replaceAll('from "./BookCovers"', 'from "./covers.mjs"');
  fs.writeFileSync(file, compiled);
  try {
    return (await import(pathToFileURL(file).href)) as {
      default: ComponentType<{
        book: (typeof books)[number];
        index: number;
        showHomeMoreLink?: boolean;
      }>;
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("homepage collection enables the more-about link and other card surfaces do not", () => {
  const card = fs.readFileSync(cardPath, "utf8");
  const collection = fs.readFileSync(collectionPath, "utf8");
  const churches = fs.readFileSync(churchesPath, "utf8");
  const tonight = fs.readFileSync(tonightPath, "utf8");

  assert.match(collection, /<BookCard key=\{book\.slug\} book=\{book\} index=\{index\} showHomeMoreLink \/>/);
  assert.doesNotMatch(churches, /showHomeMoreLink/);
  assert.doesNotMatch(tonight, /showHomeMoreLink/);
  assert.match(card, /showHomeMoreLink = false/);
  assert.match(card, /href=\{`\/book\/\$\{book\.slug\}`\}/);
  assert.match(card, /data-home-more-click=\{book\.slug\}/);
  assert.match(card, /aria-label=\{`More about this book: \$\{book\.title\}`\}/);
  assert.match(card, /More about this book ›/);
  assert.match(card, /text-terracotta hover:text-chestnut/);
  assert.match(card, /focus-visible:outline-terracotta/);
  assert.match(card, /min-h-11/);
  assert.match(
    card,
    /<Link\n                  href=\{`\/book\/\$\{book\.slug\}`\}\n                  data-home-more-click=\{book\.slug\}\n                  aria-label=\{`More about this book: \$\{book\.title\}`\}/,
  );
  assert.doesNotMatch(
    card,
    /data-home-more-click=\{book\.slug\}[\s\S]{0,400}target="_blank"/,
  );
  assert.match(card, /href=\{book\.amazonUrl\}/);
  assert.match(card, /target="_blank"/);
  assert.match(card, /rel="noopener noreferrer"/);
  assert.match(
    card,
    /className="inline-flex items-center justify-center gap-2 rounded-full bg-terracotta px-6 py-3.5 text-sm font-semibold text-cream shadow-md transition-all hover:scale-105 hover:bg-chestnut"/,
  );
  assert.match(card, /Find on Amazon →/);
});

test("every homepage card renders the more-about link with the book slug href", async () => {
  const { default: BookCard } = await loadBookCard();
  const available = books.filter((book) => book.status === "available");
  assert.ok(available.length > 0);

  for (const [index, book] of available.entries()) {
    const html = renderToStaticMarkup(
      createElement(BookCard, { book, index, showHomeMoreLink: true }),
    );
    const href = `/book/${book.slug}`;
    assert.match(
      html,
      new RegExp(
        `<a[^>]*href="${escapeRegExp(href)}"[^>]*data-home-more-click="${escapeRegExp(book.slug)}"`,
      ),
    );
    assert.match(
      html,
      new RegExp(`aria-label="More about this book: ${escapeRegExp(escapeHtml(book.title))}"`),
    );
    assert.match(html, /More about this book ›/);
    assert.match(html, /Find on Amazon →/);
    if (book.amazonUrl) {
      assert.match(html, new RegExp(`href="${escapeRegExp(book.amazonUrl)}"`));
    }
    const moreLink = html.match(
      new RegExp(`<a[^>]*data-home-more-click="${escapeRegExp(book.slug)}"[^>]*>`),
    );
    assert.ok(moreLink, book.slug);
    assert.doesNotMatch(moreLink[0], /target="_blank"/);
  }

  const hidden = renderToStaticMarkup(createElement(BookCard, { book: available[0], index: 0 }));
  assert.doesNotMatch(hidden, /More about this book/);
  assert.doesNotMatch(hidden, /data-home-more-click/);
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
