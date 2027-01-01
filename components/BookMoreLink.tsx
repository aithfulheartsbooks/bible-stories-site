import Link from "next/link";
import type { Book } from "@/app/books";

export type BookMoreLinkSurface = "home" | "churches";

const SURFACE_ATTR: Record<BookMoreLinkSurface, string> = {
  home: "data-home-more-click",
  churches: "data-churches-more-click",
};

type Props = {
  book: Book;
  surface: BookMoreLinkSurface;
};

export default function BookMoreLink({ book, surface }: Props) {
  return (
    <Link
      href={`/book/${book.slug}`}
      {...{ [SURFACE_ATTR[surface]]: book.slug }}
      aria-label={`More about this book: ${book.title}`}
      className="inline-flex min-h-11 items-center whitespace-nowrap py-3 -my-3 align-baseline text-sm font-semibold text-terracotta hover:text-chestnut focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
    >
      More about this book ›
    </Link>
  );
}
