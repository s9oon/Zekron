export type ClipAnswer = {
  season: number;
  episode: number;
  start: number;
  seconds: number;
  duration: number;
};

export type Guess = {
  season: number;
  episode: number;
  position: number;
};

export type Score = {
  points: number;
  maxPoints: number;
  distanceSeconds: number;
  insideClip: boolean;
  correctEpisode: boolean;
};

const BASE_POINTS = 5000;
const BASE_CLIP_SECONDS = 5;

/** Every guess scores at least this much, so a wrong episode is never zero. */
const MIN_POINTS = 25;

/** How quickly time points decay: this many seconds off costs 1/e. */
const TIME_DECAY_SECONDS = 120;

/** Each episode of distance multiplies the episode factor by 1/e^(gap/2). */
const EPISODE_DECAY = 2;

/** A wrong season counts as this many episodes of distance. */
const SEASON_PENALTY = 6;

/**
 * Points for a guess. Both axes count, so a wrong episode still scores:
 * 50% of the weight is episode proximity, 50% is timestamp proximity.
 * Longer clips are easier, so their maximum points are lower.
 */
export function scoreGuess(guess: Guess, answer: ClipAnswer): Score {
  const maxPoints = Math.min(
    BASE_POINTS,
    Math.round(
      BASE_POINTS * Math.sqrt(BASE_CLIP_SECONDS / Math.max(1, answer.seconds)),
    ),
  );

  const episodeGap =
    Math.abs(guess.episode - answer.episode) +
    SEASON_PENALTY * Math.abs(guess.season - answer.season);
  const episodeFactor = Math.exp(-episodeGap / EPISODE_DECAY);

  const clipEnd = answer.start + answer.seconds;
  let distanceSeconds = 0;
  if (guess.position < answer.start) {
    distanceSeconds = answer.start - guess.position;
  } else if (guess.position > clipEnd) {
    distanceSeconds = guess.position - clipEnd;
  }

  const insideClip = distanceSeconds === 0;
  const timeFactor = insideClip
    ? 1
    : Math.exp(-distanceSeconds / TIME_DECAY_SECONDS);

  const points = Math.max(
    MIN_POINTS,
    Math.round(maxPoints * (0.5 * episodeFactor + 0.5 * timeFactor)),
  );

  return {
    points,
    maxPoints,
    distanceSeconds: Math.round(distanceSeconds),
    insideClip,
    correctEpisode:
      guess.season === answer.season && guess.episode === answer.episode,
  };
}
