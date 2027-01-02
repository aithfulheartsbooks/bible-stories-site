import { books } from "@/app/books";
import type { StoryMapBookSlug } from "@/data/story-map-stops";
import { STORY_MAP_PATH, storyMapStop } from "@/lib/story-map";

export const BOOK_MAP_LINK_TEXT = "See where this story happened on the map";
export const BOOK_MAP_LINK_ATTR = "data-book-map-click";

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

/**
 * Book pages link to the matching map stop from the stop table.
 * A book with no stop still gets a plain /map link so every story page
 * can reach the Bible Story Map.
 */
export function bookStoryMapHref(slug: string): string {
  const stop = storyMapStop(slug);
  return stop ? `${STORY_MAP_PATH}?stop=${encodeURIComponent(stop.id)}` : STORY_MAP_PATH;
}

export function bookStoryMapStopId(slug: string): string {
  return storyMapStop(slug)?.id ?? "";
}
