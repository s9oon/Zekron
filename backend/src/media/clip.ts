import { DEFAULT_CLIP_SECONDS, type ClipFilter } from './filters.ts';
import { getEpisodeDuration, listEpisodes, type Episode } from './library.ts';

export type Clip = {
  episode: Episode;
  start: number;
  duration: number;
  seconds: number;
};

export class NoEpisodesError extends Error {
  constructor() {
    super('No episodes match the filter');
    this.name = 'NoEpisodesError';
  }
}

/**
 * Picks a random episode from the filtered set and a random start time that
 * leaves room for a full clip of `seconds` length.
 */
export async function pickRandomClip(
  filter: ClipFilter = {},
  seconds = DEFAULT_CLIP_SECONDS,
): Promise<Clip> {
  const episodes = await listEpisodes();

  const candidates = episodes.filter(
    (candidate) =>
      (filter.season === undefined || candidate.season === filter.season) &&
      (filter.episode === undefined || candidate.episode === filter.episode),
  );

  if (candidates.length === 0) {
    throw new NoEpisodesError();
  }

  const episode = candidates[Math.floor(Math.random() * candidates.length)];
  const duration = await getEpisodeDuration(episode.file);
  const maxStart = Math.max(0, duration - seconds);

  return {
    episode,
    start: Math.random() * maxStart,
    duration,
    seconds,
  };
}
