/** Slim map so /tonight does not pull the full song catalog into the client bundle. */

import { tonightPairs } from "@/lib/song-book-pairing";

export type TonightSongPick = { slug: string; title: string };

export const TONIGHT_SONG_BY_BOOK: Record<string, TonightSongPick> = Object.fromEntries(
  tonightPairs().map((pair) => [pair.bookSlug, { slug: pair.songSlug, title: pair.songTitle }]),
);

const DEFAULT_SONG: TonightSongPick = {
  slug: "this-little-light-of-mine",
  title: "This Little Light of Mine",
};

/** Story songs only when the night's book is that story. Noah and every other night use This Little Light of Mine. */
export function songForTonight(bookSlug: string | null | undefined): TonightSongPick {
  if (!bookSlug) return DEFAULT_SONG;
  return TONIGHT_SONG_BY_BOOK[bookSlug] ?? DEFAULT_SONG;
}
