import { books, type Book } from "@/app/books";

export function availableBooks() {
  return books.filter((book) => book.status === "available" && book.amazonUrl);
}

/** Length of one calendar date when counted from UTC year-month-day stamps. Not elapsed local time. */
export const TONIGHT_DAY_MS = 86_400_000;

export function tonightDayIndex(now: Date) {
  const yearStart = Date.UTC(now.getFullYear(), 0, 1);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - yearStart) / TONIGHT_DAY_MS);
}

/** Next local midnight. That is when `tonightDayIndex` changes, including across daylight saving. */
export function nextTonightBoundary(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
}

export function todaysBook(now = new Date()) {
  const list = availableBooks();
  const day = tonightDayIndex(now);
  return list[((day % list.length) + list.length) % list.length];
}

export type TonightMood = "brave" | "cozy" | "curious" | "hug";
export type TonightLens = "jesus" | "heroes" | "parable" | "holiday" | "surprise";

const MOOD_THEMES: Record<TonightMood, string[]> = {
  brave: ["Courage", "Bravery"],
  cozy: ["Peace", "Trust", "Prayer", "Protection"],
  curious: ["Wonder", "Wisdom", "Listening", "Faith"],
  hug: ["Love", "Forgiveness", "Hope", "Loyal Love"],
};

function slugFlags(slug: string) {
  const s = slug.toLowerCase();
  const holiday = s.includes("christmas") || s.includes("easter");
  const parable =
    s.includes("lost-sheep") ||
    s.includes("prodigal") ||
    s.includes("good-samaritan");
  const jesus =
    s.includes("jesus") ||
    s.includes("christmas") ||
    s.includes("easter") ||
    s.includes("lazarus") ||
    s.includes("zacchaeus") ||
    s.includes("pentecost") ||
    s.includes("wedding-at-cana") ||
    s.includes("feeding") ||
    s.includes("paul") ||
    parable;
  return { holiday, parable, jesus };
}

export function findTonight(mood: TonightMood, lens: TonightLens, limit = 3) {
  const wanted = MOOD_THEMES[mood];
  const scored = availableBooks().map((book) => {
    const flags = slugFlags(book.slug);
    let score = 0;
    if (book.theme && wanted.includes(book.theme)) score += 5;
    if (lens === "jesus" && flags.jesus) score += 4;
    if (lens === "holiday" && flags.holiday) score += 6;
    if (lens === "parable" && flags.parable) score += 6;
    if (lens === "heroes" && !flags.jesus) score += 3;
    if (lens === "surprise") score += 1;
    return { book, score };
  });
  scored.sort((a, b) => b.score - a.score || a.book.slug.localeCompare(b.book.slug));
  return scored.slice(0, limit).map((row) => row.book);
}

export function booksForTheme(theme: string) {
  return availableBooks().filter((book) => book.theme === theme).slice(0, 3);
}

export const BOOK_THEMES = Array.from(
  new Set(
    availableBooks()
      .map((book) => book.theme)
      .filter((theme): theme is string => Boolean(theme)),
  ),
);

const PACIFIC_TIME_ZONE = "America/Los_Angeles";

function pacificYearMonthDay(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

/**
 * Fixed Sunday epoch for the churches kit. Chosen so the Pacific week of
 * Sunday 27 Dec 2026 stays on Forgiveness through Saturday 2 Jan 2027.
 */
export const CHURCHES_WEEK_EPOCH_SUNDAY = Date.UTC(1970, 2, 22);

function pacificUtcDay(now: Date) {
  const { year, month, day } = pacificYearMonthDay(now);
  return Date.UTC(year, month - 1, day);
}

function pacificSundayUtcDay(now: Date) {
  const today = pacificUtcDay(now);
  const weekday = new Date(today).getUTCDay();
  return today - weekday * TONIGHT_DAY_MS;
}

/** Continuous Sunday-start weeks since the fixed Pacific epoch. No yearly reset. */
export function churchesWeekIndex(now: Date = new Date()) {
  return Math.floor((pacificSundayUtcDay(now) - CHURCHES_WEEK_EPOCH_SUNDAY) / (7 * TONIGHT_DAY_MS));
}

function rotateBooks(list: Book[], start: number, count: number) {
  if (list.length === 0 || count <= 0) return [];
  const take = Math.min(count, list.length);
  return Array.from({ length: take }, (_, index) => list[(start + index) % list.length]);
}

export function kitForTheme(theme: string, limit = 3, now = new Date()) {
  const available = availableBooks();
  const primary = available.filter((book) => book.theme === theme);
  const rest = available.filter((book) => book.theme !== theme);
  const cycle =
    BOOK_THEMES.length === 0 ? 0 : Math.floor(churchesWeekIndex(now) / BOOK_THEMES.length);
  const start = primary.length === 0 ? 0 : (cycle * limit) % primary.length;
  const rotated = rotateBooks(primary, start, Math.min(limit, primary.length));
  return [...rotated, ...rest].slice(0, limit);
}

export function thisWeeksTheme(now = new Date()) {
  const themes = BOOK_THEMES;
  if (themes.length === 0) return "Love";
  const week = churchesWeekIndex(now);
  return themes[((week % themes.length) + themes.length) % themes.length];
}

export function weekRangeLabel(now = new Date()) {
  const start = pacificSundayUtcDay(now);
  const end = start + 6 * TONIGHT_DAY_MS;
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${fmt.format(new Date(start))} – ${fmt.format(new Date(end))}`;
}

export type { Book };
