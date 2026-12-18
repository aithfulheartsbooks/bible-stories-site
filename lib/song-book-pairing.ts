/**
 * One list for which song belongs with which book.
 * /songs card links, /tonight's song, and Ask Angel all read this.
 * A pair with tonight: false is a /songs and Ask Angel link only.
 */

export type SongBookPair = {
  songSlug: string;
  songTitle: string;
  bookSlug: string;
  /** Words after "Read the" and before "story" on the /songs card. */
  linkTitle: string;
  /** How the night is named in Ask Angel's tonight sentence. */
  nightName: string;
  /** Lowercase phrases a song question may use for this book. */
  askWords: readonly string[];
  /** When false, /tonight keeps This Little Light of Mine for that book. */
  tonight: boolean;
};

export const SONG_BOOK_PAIRS: readonly SongBookPair[] = [
  {
    songSlug: "zacchaeus-was-a-wee-little-man",
    songTitle: "Zacchaeus Was a Wee Little Man",
    bookSlug: "zacchaeus",
    linkTitle: "Zacchaeus",
    nightName: "Zacchaeus",
    askWords: ["zacchaeus"],
    tonight: true,
  },
  {
    songSlug: "joshua-fought-the-battle-of-jericho",
    songTitle: "Joshua Fought the Battle of Jericho",
    bookSlug: "joshua-and-jericho",
    linkTitle: "Joshua and Jericho",
    nightName: "Joshua and Jericho",
    askWords: ["joshua", "jericho"],
    tonight: true,
  },
  {
    songSlug: "little-david-play-on-your-harp",
    songTitle: "Little David, Play on Your Harp",
    bookSlug: "david-and-the-giant",
    linkTitle: "David and the Giant",
    nightName: "David and the Giant",
    askWords: ["david", "goliath"],
    tonight: true,
  },
  {
    songSlug: "wide-wide-as-the-ocean",
    songTitle: "Wide, Wide as the Ocean",
    bookSlug: "jonah-and-the-big-fish",
    linkTitle: "Jonah and the Big Fish",
    nightName: "Jonah and the Big Fish",
    askWords: ["jonah", "big fish", "whale"],
    tonight: true,
  },
  {
    songSlug: "dare-to-be-a-daniel",
    songTitle: "Dare to Be a Daniel",
    bookSlug: "daniel-and-the-lions",
    linkTitle: "Daniel and the Lions",
    nightName: "Daniel and the Lions",
    askWords: ["daniel"],
    tonight: true,
  },
  {
    songSlug: "away-in-a-manger",
    songTitle: "Away in a Manger",
    bookSlug: "the-christmas-story",
    linkTitle: "Christmas Story",
    nightName: "the Christmas Story",
    askWords: ["christmas", "manger"],
    tonight: true,
  },
  {
    songSlug: "jesus-loves-the-little-children",
    songTitle: "Jesus Loves the Little Children",
    bookSlug: "jesus-welcomes-children",
    linkTitle: "Jesus Welcomes Children",
    nightName: "Jesus Welcomes Children",
    askWords: ["welcomes children"],
    tonight: false,
  },
];

export function pairForSong(songSlug: string): SongBookPair | undefined {
  return SONG_BOOK_PAIRS.find((pair) => pair.songSlug === songSlug);
}

export function pairForBook(bookSlug: string): SongBookPair | undefined {
  return SONG_BOOK_PAIRS.find((pair) => pair.bookSlug === bookSlug);
}

export function tonightPairs(): SongBookPair[] {
  return SONG_BOOK_PAIRS.filter((pair) => pair.tonight);
}

/** Ask Angel's one-line tonight summary. Built from tonight pairs, not a second copy. */
export function tonightPairingSentence(): string {
  const nights = tonightPairs();
  const bits = nights.map((pair, index) =>
    index === 0
      ? `${pair.nightName} night links to ${pair.songTitle}`
      : `${pair.nightName} night to ${pair.songTitle}`,
  );
  const list =
    bits.length <= 1
      ? bits[0] ?? ""
      : `${bits.slice(0, -1).join(", ")}, and ${bits[bits.length - 1]}`;
  return `Tonight's song: on /tonight, under the story. ${list}. Noah and every other night use This Little Light of Mine.`;
}
