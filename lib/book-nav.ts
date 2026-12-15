import type { Book } from "@/app/books";

/** How many related books to offer under a story. */
export const RELATED_BOOK_COUNT = 3;

export type BookNav = {
  /** The previous catalog entry, or null on the first book. */
  previous: Book | null;
  /** The next catalog entry, or null on the last book. */
  next: Book | null;
  /** Up to RELATED_BOOK_COUNT other books, never including previous or next. */
  related: Book[];
};

type RankedBook = {
  book: Book;
  catalogIndex: number;
  distance: number;
};

/**
 * Previous and next follow the catalog array order and stop at the ends
 * (the first book has no previous link, the last book has no next link).
 *
 * Related books prefer the same theme, then the same age range when that
 * still leaves room, then the nearest remaining catalog neighbours.
 * Theme is the metadata that actually groups these stories. Age is on every
 * book today and is all "Ages 3-8", so it only changes the pick when a book
 * has a different age. There is no series, testament, or tag field on the
 * catalog, so those are not invented here.
 */
export function getBookNav(catalog: readonly Book[], slug: string): BookNav {
  const index = catalog.findIndex((book) => book.slug === slug);
  if (index < 0) {
    return { previous: null, next: null, related: [] };
  }

  const current = catalog[index];
  const previous = index > 0 ? catalog[index - 1] : null;
  const next = index < catalog.length - 1 ? catalog[index + 1] : null;
  const blocked = new Set(
    [current.slug, previous?.slug, next?.slug].filter(
      (value): value is string => Boolean(value),
    ),
  );

  const ranked: RankedBook[] = catalog
    .map((book, catalogIndex) => ({
      book,
      catalogIndex,
      distance: Math.abs(catalogIndex - index),
    }))
    .filter(({ book }) => !blocked.has(book.slug));

  const theme = current.theme?.trim();
  const age = current.ageRange?.trim();
  const sameTheme = theme
    ? ranked.filter(({ book }) => book.theme?.trim() === theme)
    : [];
  const themeSlugs = new Set(sameTheme.map(({ book }) => book.slug));
  const sameAge = age
    ? ranked.filter(
        ({ book }) => !themeSlugs.has(book.slug) && book.ageRange?.trim() === age,
      )
    : [];
  const used = new Set([
    ...themeSlugs,
    ...sameAge.map(({ book }) => book.slug),
  ]);
  const rest = ranked.filter(({ book }) => !used.has(book.slug));

  const byNearness = (a: RankedBook, b: RankedBook) =>
    a.distance - b.distance || a.catalogIndex - b.catalogIndex;

  const related = [...sameTheme]
    .sort(byNearness)
    .concat([...sameAge].sort(byNearness), [...rest].sort(byNearness))
    .slice(0, RELATED_BOOK_COUNT)
    .map(({ book }) => book);

  return { previous, next, related };
}
