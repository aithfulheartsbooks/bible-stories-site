import Image from "next/image";
import { books, type Book } from "@/app/books";
import { getBookNav } from "@/lib/book-nav";

const linkClass =
  "flex min-h-14 flex-col justify-center rounded-3xl border border-terracotta/20 bg-white/75 px-5 py-4 shadow-sm transition hover:-translate-y-0.5 hover:border-terracotta hover:bg-white hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta";

function StepLink({
  book,
  direction,
  alignEnd,
}: {
  book: Book;
  direction: "previous" | "next";
  alignEnd: boolean;
}) {
  const isNext = direction === "next";

  return (
    <a
      href={`/book/${book.slug}`}
      className={`${linkClass} ${alignEnd ? "sm:items-end sm:text-right" : ""}`}
    >
      <span className="text-xs font-bold uppercase tracking-[0.18em] text-terracotta">
        {isNext ? "Next book" : "Previous book"}
      </span>
      <span className="mt-1 font-display text-lg font-bold leading-snug text-chestnut">
        {isNext ? `${book.title} →` : `← ${book.title}`}
      </span>
    </a>
  );
}

function RelatedCover({ book }: { book: Book }) {
  if (!book.coverImage) return null;

  return (
    <span className="relative mb-2 block h-[108px] w-[72px] shrink-0 sm:h-[132px] sm:w-[88px]">
      <Image
        src={book.coverImage}
        alt={book.title}
        fill
        sizes="(max-width: 640px) 72px, 88px"
        className="object-contain"
      />
    </span>
  );
}

export default function BookPageNav({ book }: { book: Book }) {
  const { previous, next, related } = getBookNav(books, book.slug);
  if (!previous && !next && related.length === 0) return null;

  return (
    <nav
      aria-label="More stories"
      className="mt-10 rounded-[2rem] bg-cream/90 p-5 shadow-xl ring-1 ring-white/70 backdrop-blur-md sm:p-8"
    >
      {(previous || next) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {previous ? (
            <StepLink book={previous} direction="previous" alignEnd={false} />
          ) : null}
          {next ? (
            <StepLink book={next} direction="next" alignEnd={Boolean(previous)} />
          ) : null}
        </div>
      )}

      {related.length > 0 ? (
        <div className={previous || next ? "mt-8 border-t border-chestnut/10 pt-8" : ""}>
          <h2 className="mb-4 font-display text-2xl font-bold text-chestnut">More stories</h2>
          <ul className="grid grid-cols-3 items-stretch gap-3 sm:gap-5">
            {related.map((relatedBook) => (
              <li key={relatedBook.slug} className="min-w-0">
                <a
                  href={`/book/${relatedBook.slug}`}
                  className="flex h-full min-h-14 flex-col items-center rounded-2xl bg-white/70 px-2 py-3 text-center shadow-sm ring-1 ring-white/80 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
                >
                  <RelatedCover book={relatedBook} />
                  <span className="font-display text-sm font-bold leading-snug text-chestnut">
                    {relatedBook.title}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </nav>
  );
}
