/**
 * YouTube IFrame player states.
 * Buffering is ignored so a scrub or a quality change does not look like a new play.
 */
export const YT_UNSTARTED = -1;
export const YT_ENDED = 0;
export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
export const YT_BUFFERING = 3;
export const YT_CUED = 5;

export type PlayPhase = "idle" | "playing" | "paused";

export type PlaySession = {
  phase: PlayPhase;
  slug: string | null;
};

export function idlePlaySession(): PlaySession {
  return { phase: "idle", slug: null };
}

/**
 * Playback starts only from stopped, cued, or ended — including a different song.
 * Pause/resume and buffering (scrubbing) do not start a play.
 */
export function applyYouTubePlayState(
  session: PlaySession,
  state: number,
  slug: string,
): { session: PlaySession; started: boolean } {
  if (state === YT_BUFFERING) return { session, started: false };
  if (state === YT_PLAYING) {
    const started = session.phase === "idle" || session.slug !== slug;
    return { session: { phase: "playing", slug }, started };
  }
  if (state === YT_PAUSED) {
    return { session: { phase: "paused", slug: session.slug ?? slug }, started: false };
  }
  if (state === YT_ENDED || state === YT_UNSTARTED || state === YT_CUED) {
    return { session: { phase: "idle", slug: session.slug }, started: false };
  }
  return { session, started: false };
}
