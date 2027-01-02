import {
  BOOK_MAP_LINK_ATTR,
  BOOK_MAP_LINK_TEXT,
  bookStoryMapHref,
  bookStoryMapStopId,
} from "@/lib/story-map-books";

export default function BookMapLink({ slug }: { slug: string }) {
  const href = bookStoryMapHref(slug);
  const stopId = bookStoryMapStopId(slug);

  return (
    <p className="mt-4">
      <a
        href={href}
        {...{ [BOOK_MAP_LINK_ATTR]: "" }}
        data-book-slug={slug}
        data-stop-id={stopId}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-terracotta hover:text-chestnut focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="currentColor"
        >
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
        </svg>
        {BOOK_MAP_LINK_TEXT}
      </a>
    </p>
  );
}
