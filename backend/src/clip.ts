import { randomUUID } from 'node:crypto';
import type { Clip, ClipRequest } from './types.ts';
import { getEpisodeDuration, listEpisodes } from './episodes.ts';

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
export async function pickRandomClip(request: ClipRequest): Promise<Clip> {
  const episodes = await listEpisodes();

  const candidates = episodes.filter(
    (candidate) =>
      (request.show === undefined || candidate.show === request.show) &&
      (request.season === undefined || candidate.season === request.season) &&
      (request.episode === undefined || candidate.episode === request.episode),
  );

  if (candidates.length === 0) {
    throw new NoEpisodesError();
  }

  const episode = candidates[Math.floor(Math.random() * candidates.length)];
  const duration = await getEpisodeDuration(episode.file);

  // Never seek past the point where a full clip would no longer fit.
  const latestStart = Math.max(0, duration - request.seconds);
  const start = Math.random() * latestStart;

  return {
    clipId: randomUUID(),
    file: episode.file,
    show: episode.show,
    season: episode.season,
    episode: episode.episode,
    start,
    seconds: request.seconds,
    duration,
  };
}
