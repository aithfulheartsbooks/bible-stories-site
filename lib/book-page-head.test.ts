import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { books } from "@/app/books";
import { bookSeoDescription, bookSeoTitle } from "@/lib/book-seo";
import { SITE_ORIGIN } from "@/lib/site-routes";

const root = process.cwd();
const pageSource = fs.readFileSync(path.join(root, "app/book/[slug]/page.tsx"), "utf8");

const GENERATE_METADATA = `export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const book = books.find((b) => b.slug === params.slug);

  if (!book) {
    return {
      title: "Book Not Found | Bible Stories for Little Hearts",
    };
  }

  const title = bookSeoTitle(book.title);
  const description = bookSeoDescription(book);

  return pageMetadata({
    path: \`/book/\${book.slug}\`,
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: book.coverImage
        ? [
            {
              url: book.coverImage,
              alt: \`\${book.title} book cover\`,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: book.coverImage ? [book.coverImage] : undefined,
    },
  });
}
`;

const BOOK_JSON_LD = `  const bookUrl = \`https://www.faithfulheartsbooks.com/book/\${book.slug}\`;
  const bookStructuredData = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    alternateName: book.subtitle,
    description:
      book.blurb ||
      "A gentle Bible story made with love for little hearts ages 3 to 8.",
    url: bookUrl,
    image: book.coverImage
      ? \`https://www.faithfulheartsbooks.com\${book.coverImage}\`
      : undefined,
    author: {
      "@type": "Person",
      name: "Faith Rivers",
    },
    publisher: {
      "@type": "Organization",
      name: "Bible Stories for Little Hearts",
      url: "https://www.faithfulheartsbooks.com",
    },
    bookFormat: "https://schema.org/Paperback",
    inLanguage: "en",
    isFamilyFriendly: true,
    audience: {
      "@type": "PeopleAudience",
      suggestedMinAge: 3,
      suggestedMaxAge: 8,
    },
    genre: ["Christian children's books", "Bible stories for kids"],
    offers: book.amazonUrl
      ? {
          "@type": "Offer",
          url: book.amazonUrl,
          availability: "https://schema.org/InStock",
        }
      : undefined,
  };
`;

const SAMPLE_SLUGS = [
  "noah-and-gods-big-promise",
  "jonah-and-the-big-fish",
  "the-good-samaritan",
] as const;

const PRODUCTION_HEAD = {
  "noah-and-gods-big-promise": {
    title: "Noah and God's Big Promise Kids Picture Book (Ages 3–8) | Faith Rivers",
    description:
      "Illustrated Noah and God's Big Promise Bible story picture book for ages 3–8. Noah trusted God's plan, and the rainbow kept His promise. Paperback & Kindle.",
    bookLd:
      '{"@context":"https://schema.org","@type":"Book","name":"Noah and God\'s Big Promise","alternateName":"Bible Stories for Little Hearts","description":"When the rains came, Noah trusted God\'s plan. A warm story of faith, friendship with the animals, and the promise of the rainbow.","url":"https://www.faithfulheartsbooks.com/book/noah-and-gods-big-promise","image":"https://www.faithfulheartsbooks.com/covers/noah.png","author":{"@type":"Person","name":"Faith Rivers"},"publisher":{"@type":"Organization","name":"Bible Stories for Little Hearts","url":"https://www.faithfulheartsbooks.com"},"bookFormat":"https://schema.org/Paperback","inLanguage":"en","isFamilyFriendly":true,"audience":{"@type":"PeopleAudience","suggestedMinAge":3,"suggestedMaxAge":8},"genre":["Christian children\'s books","Bible stories for kids"],"offers":{"@type":"Offer","url":"https://www.amazon.com/dp/B0GYHZ8P9S","availability":"https://schema.org/InStock"}}',
  },
  "jonah-and-the-big-fish": {
    title: "Jonah and the Big Fish Picture Book for Kids (Ages 3–8) | Faith Rivers",
    description:
      "Illustrated Jonah and the Big Fish Bible story picture book for ages 3–8. When Jonah runs from God's plan, he ends up in a big adventure. Paperback & Kindle.",
    bookLd:
      '{"@context":"https://schema.org","@type":"Book","name":"Jonah and the Big Fish","alternateName":"A Big Fish and a Second Chance","description":"When Jonah runs from God\'s plan, he ends up in a big adventure. A playful story about obedience, second chances, and how God never gives up on us.","url":"https://www.faithfulheartsbooks.com/book/jonah-and-the-big-fish","image":"https://www.faithfulheartsbooks.com/covers/jonah.png","author":{"@type":"Person","name":"Faith Rivers"},"publisher":{"@type":"Organization","name":"Bible Stories for Little Hearts","url":"https://www.faithfulheartsbooks.com"},"bookFormat":"https://schema.org/Paperback","inLanguage":"en","isFamilyFriendly":true,"audience":{"@type":"PeopleAudience","suggestedMinAge":3,"suggestedMaxAge":8},"genre":["Christian children\'s books","Bible stories for kids"],"offers":{"@type":"Offer","url":"https://www.amazon.com/dp/B0GZDKNN5L","availability":"https://schema.org/InStock"}}',
  },
  "the-good-samaritan": {
    title: "The Good Samaritan Picture Book for Kids (Ages 3–8) | Faith Rivers",
    description:
      "Illustrated The Good Samaritan Bible story picture book for ages 3–8. A kind helper on the road teaches children to love their neighbour. Paperback & Kindle.",
    bookLd:
      '{"@context":"https://schema.org","@type":"Book","name":"The Good Samaritan","alternateName":"Love Your Neighbour","description":"Jesus\' parable of a kind helper on the Jericho road teaches little hearts to love their neighbour with compassion, courage, and care.","url":"https://www.faithfulheartsbooks.com/book/the-good-samaritan","image":"https://www.faithfulheartsbooks.com/covers/the-good-samaritan.jpg","author":{"@type":"Person","name":"Faith Rivers"},"publisher":{"@type":"Organization","name":"Bible Stories for Little Hearts","url":"https://www.faithfulheartsbooks.com"},"bookFormat":"https://schema.org/Paperback","inLanguage":"en","isFamilyFriendly":true,"audience":{"@type":"PeopleAudience","suggestedMinAge":3,"suggestedMaxAge":8},"genre":["Christian children\'s books","Bible stories for kids"],"offers":{"@type":"Offer","url":"https://www.amazon.com/dp/B0H1CPYC6T","availability":"https://schema.org/InStock"}}',
  },
} as const;

function bookStructuredData(slug: string) {
  const book = books.find((item) => item.slug === slug);
  assert.ok(book, slug);
  const bookUrl = `${SITE_ORIGIN}/book/${book.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    alternateName: book.subtitle,
    description: book.blurb || "A gentle Bible story made with love for little hearts ages 3 to 8.",
    url: bookUrl,
    image: book.coverImage ? `${SITE_ORIGIN}${book.coverImage}` : undefined,
    author: {
      "@type": "Person",
      name: "Faith Rivers",
    },
    publisher: {
      "@type": "Organization",
      name: "Bible Stories for Little Hearts",
      url: SITE_ORIGIN,
    },
    bookFormat: "https://schema.org/Paperback",
    inLanguage: "en",
    isFamilyFriendly: true,
    audience: {
      "@type": "PeopleAudience",
      suggestedMinAge: 3,
      suggestedMaxAge: 8,
    },
    genre: ["Christian children's books", "Bible stories for kids"],
    offers: book.amazonUrl
      ? {
          "@type": "Offer",
          url: book.amazonUrl,
          availability: "https://schema.org/InStock",
        }
      : undefined,
  };
}

test("book generateMetadata and JSON-LD source stay byte-identical", () => {
  const start = pageSource.indexOf("export function generateMetadata");
  const end = pageSource.indexOf("\nfunction StorybookArt");
  assert.ok(start >= 0 && end > start);
  assert.equal(pageSource.slice(start, end), GENERATE_METADATA);

  const fn = pageSource.slice(pageSource.indexOf("export default function BookPage"));
  const jsonStart = fn.indexOf("  const bookUrl = ");
  const jsonEnd = fn.indexOf("\n  return (");
  assert.ok(jsonStart >= 0 && jsonEnd > jsonStart);
  assert.equal(fn.slice(jsonStart, jsonEnd), BOOK_JSON_LD);
});

test("Noah, Jonah, and Good Samaritan head metadata match the production snapshot", () => {
  for (const slug of SAMPLE_SLUGS) {
    const book = books.find((item) => item.slug === slug);
    assert.ok(book, slug);
    const expected = PRODUCTION_HEAD[slug];
    assert.equal(bookSeoTitle(book.title), expected.title, slug);
    assert.equal(bookSeoDescription(book), expected.description, slug);
    assert.equal(`${SITE_ORIGIN}/book/${book.slug}`, `${SITE_ORIGIN}/book/${slug}`);
    assert.equal(JSON.stringify(bookStructuredData(slug)), expected.bookLd, slug);
  }
});
