import assert from "node:assert/strict";
import test from "node:test";
import { books } from "@/app/books";
import {
  SONG_BOOK_PAIRS,
  pairForSong,
  tonightPairingSentence,
  tonightPairs,
} from "@/lib/song-book-pairing";
import { askAngelSongs, findSong, formatSongKnowledge, songs } from "@/lib/songs";
import { TONIGHT_SONG_BY_BOOK, songForTonight } from "@/lib/tonight-song";

test("every song, tonight, and Ask Angel pairing comes from one map", () => {
  const bookSlugs = new Set(books.map((book) => book.slug));
  const songSlugs = new Set<string>();
  const pairedBooks = new Set<string>();

  for (const pair of SONG_BOOK_PAIRS) {
    assert.equal(songSlugs.has(pair.songSlug), false, pair.songSlug);
    assert.equal(pairedBooks.has(pair.bookSlug), false, pair.bookSlug);
    songSlugs.add(pair.songSlug);
    pairedBooks.add(pair.bookSlug);
    assert.equal(bookSlugs.has(pair.bookSlug), true, pair.bookSlug);
    assert.equal(books.some((book) => book.slug === pair.bookSlug && book.status === "available"), true);

    const song = findSong(pair.songSlug);
    assert.equal(song.slug, pair.songSlug);
    assert.equal(song.title, pair.songTitle);
    assert.equal(song.bookLink?.kind, "book");
    if (song.bookLink?.kind !== "book") continue;
    assert.equal(song.bookLink.slug, pair.bookSlug);
    assert.equal(song.bookLink.href, `/book/${pair.bookSlug}`);
    assert.equal(song.bookLink.anchor, `Read the ${pair.linkTitle} story`);

    const angel = askAngelSongs().find((item) => item.slug === pair.songSlug);
    assert.ok(angel);
    assert.equal(angel.bookHref, `/book/${pair.bookSlug}`);
    assert.equal(angel.page, `/songs?song=${pair.songSlug}`);
    assert.deepEqual(angel.askWords, [...pair.askWords]);
  }

  for (const song of songs) {
    if (song.bookLink?.kind !== "book") continue;
    const pair = pairForSong(song.slug);
    assert.ok(pair, `${song.slug} has a book link that is not in the shared map`);
    assert.equal(song.bookLink.slug, pair.bookSlug);
  }

  const nights = tonightPairs();
  assert.deepEqual(
    Object.keys(TONIGHT_SONG_BY_BOOK).sort(),
    nights.map((pair) => pair.bookSlug).sort(),
  );
  for (const pair of nights) {
    assert.deepEqual(TONIGHT_SONG_BY_BOOK[pair.bookSlug], {
      slug: pair.songSlug,
      title: pair.songTitle,
    });
    assert.equal(songForTonight(pair.bookSlug).slug, pair.songSlug);
    assert.equal(songForTonight(pair.bookSlug).title, pair.songTitle);
  }

  assert.equal(songForTonight("jonah-and-the-big-fish").slug, "wide-wide-as-the-ocean");
  assert.equal(songForTonight("jesus-welcomes-children").slug, "this-little-light-of-mine");

  const knowledge = formatSongKnowledge();
  const sentence = tonightPairingSentence();
  assert.match(knowledge, /Jonah and the Big Fish night to Wide, Wide as the Ocean/);
  assert.equal(knowledge.includes(sentence), true);
  assert.equal(sentence.includes("Jesus Loves the Little Children"), false);
});
