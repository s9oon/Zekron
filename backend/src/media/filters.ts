export type ClipFilter = {
  season?: number;
  episode?: number;
};

export type ParseFilterResult =
  | { ok: true; filter: ClipFilter; seconds: number }
  | { ok: false; message: string };

export const DEFAULT_CLIP_SECONDS = 5;
export const MIN_CLIP_SECONDS = 1;
export const MAX_CLIP_SECONDS = 60;

const MAX_SEASON = 2;
const MAX_EPISODE = 12;

/** Returns the value, undefined for absent, or an Error for invalid input. */
function intParam(
  raw: unknown,
  name: string,
  min: number,
  max: number,
): number | undefined | Error {
  if (raw === undefined) return undefined;

  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return new Error(`${name} must be a whole number`);
  }

  const value = Number(raw);
  if (value < min || value > max) {
    return new Error(`${name} must be between ${min} and ${max}`);
  }

  return value;
}

/**
 * Validates optional season/episode/seconds query params. Arrays are rejected.
 */
export function parseClipFilter(query: Record<string, unknown>): ParseFilterResult {
  const season = intParam(query.season, 'season', 1, MAX_SEASON);
  if (season instanceof Error) return { ok: false, message: season.message };

  const episode = intParam(query.episode, 'episode', 1, MAX_EPISODE);
  if (episode instanceof Error) return { ok: false, message: episode.message };

  const seconds = intParam(
    query.seconds,
    'seconds',
    MIN_CLIP_SECONDS,
    MAX_CLIP_SECONDS,
  );
  if (seconds instanceof Error) return { ok: false, message: seconds.message };

  return {
    ok: true,
    filter: { season, episode },
    seconds: seconds ?? DEFAULT_CLIP_SECONDS,
  };
}
