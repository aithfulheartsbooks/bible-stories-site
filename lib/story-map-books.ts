import { books } from "@/app/books";
import type { StoryMapBookSlug } from "@/data/story-map-stops";

export function storyMapBookTitle(slug: StoryMapBookSlug): string {
  const book = books.find((item) => item.slug === slug);
  if (!book?.title) {
    throw new Error(`Missing book title for story-map stop ${slug}`);
  }
  return book.title;
}

/** Crawlable anchor text for each stop's book link. */
export function storyMapBookAnchorText(slug: StoryMapBookSlug): string {
  return `${storyMapBookTitle(slug)} Bible story for kids`;
}
