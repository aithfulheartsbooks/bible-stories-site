import assert from "node:assert/strict";
import test from "node:test";
import { bootAnalytics, SONG_PLAY_EVENT, trackSongPlay, type AnalyticsWindow } from "@/lib/analytics-traffic";
import {
  YT_BUFFERING,
  YT_CUED,
  YT_ENDED,
  YT_PAUSED,
  YT_PLAYING,
  YT_UNSTARTED,
  applyYouTubePlayState,
  idlePlaySession,
  type PlaySession,
} from "@/lib/song-play";

const LIGHT = { slug: "this-little-light-of-mine", title: "This Little Light of Mine" };

function eventsOf(win: AnalyticsWindow) {
  return (win.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((entry) => entry[0] === "event" && entry[1] === SONG_PLAY_EVENT);
}

test("one play sends song_play once, pause/resume adds none, and play after end sends again", () => {
  const win = {
    location: { hostname: "www.faithfulheartsbooks.com", pathname: "/songs", search: "", href: "https://www.faithfulheartsbooks.com/songs" },
    navigator: { webdriver: false },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      title: "Songs",
      referrer: "",
      cookie: "",
      head: { appendChild() {} },
      createElement: () => ({ async: false, src: "" }),
      addEventListener() {},
      querySelector: () => null,
    },
    dispatchEvent() {
      throw new Error("song_play must not flush the page");
    },
  } as unknown as AnalyticsWindow;
  assert.equal(bootAnalytics(win, { sendPageView: true }), true);

  let session: PlaySession = idlePlaySession();
  const seen: string[] = [];
  function hear(state: number, song = LIGHT) {
    const next = applyYouTubePlayState(session, state, song.slug);
    session = next.session;
    if (!next.started) return;
    trackSongPlay(win, { song_title: song.title, song_slug: song.slug });
    seen.push(song.slug);
  }

  hear(YT_UNSTARTED);
  hear(YT_BUFFERING);
  hear(YT_PLAYING);
  assert.deepEqual(seen, [LIGHT.slug]);

  hear(YT_PAUSED);
  hear(YT_BUFFERING);
  hear(YT_PLAYING);
  assert.deepEqual(seen, [LIGHT.slug]);

  hear(YT_ENDED);
  hear(YT_CUED);
  hear(YT_BUFFERING);
  hear(YT_PLAYING);
  assert.deepEqual(seen, [LIGHT.slug, LIGHT.slug]);

  const plays = eventsOf(win);
  assert.equal(plays.length, 2);
  assert.deepEqual(Object.keys(plays[0][2] as object).sort(), ["song_slug", "song_title"]);
  assert.deepEqual(plays[0][2], {
    song_title: LIGHT.title,
    song_slug: LIGHT.slug,
  });
  assert.deepEqual(plays[1][2], plays[0][2]);
});

test("scrubbing and a second playing notice do not start another play", () => {
  let session = idlePlaySession();
  let starts = 0;
  function hear(state: number) {
    const next = applyYouTubePlayState(session, state, LIGHT.slug);
    session = next.session;
    if (next.started) starts += 1;
  }
  hear(YT_PLAYING);
  hear(YT_BUFFERING);
  hear(YT_PLAYING);
  hear(YT_PLAYING);
  assert.equal(starts, 1);
});

test("a different song starts a new play, and an unbooted page does not send", () => {
  let session = applyYouTubePlayState(idlePlaySession(), YT_PLAYING, LIGHT.slug).session;
  const switched = applyYouTubePlayState(session, YT_PLAYING, "jesus-loves-me");
  assert.equal(switched.started, true);
  assert.equal(switched.session.slug, "jesus-loves-me");

  const local = {
    location: { hostname: "localhost", pathname: "/songs", search: "", href: "http://localhost/songs" },
    navigator: { webdriver: false },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { title: "", referrer: "", cookie: "", head: { appendChild() {} }, createElement: () => ({}), addEventListener() {}, querySelector: () => null },
  } as unknown as AnalyticsWindow;
  assert.equal(bootAnalytics(local, { sendPageView: true }), false);
  trackSongPlay(local, { song_title: LIGHT.title, song_slug: LIGHT.slug });
  assert.equal(local.gtag, undefined);
  assert.equal(local.dataLayer, undefined);
});
