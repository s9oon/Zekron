import type { ClipRequest } from './types.ts';

export type ParseFilterResult =
  | { ok: true; request: ClipRequest }
  | { ok: false; message: string };

export const DEFAULT_CLIP_SECONDS = 5;
export const MIN_CLIP_SECONDS = 1;
export const MAX_CLIP_SECONDS = 60;

/** Returns the value, undefined for absent, or an Error for invalid input. */
function intParam(
  raw: unknown,
  name: string,
  min: number,
  max?: number,
): number | undefined | Error {
  if (raw === undefined) return undefined;

  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return new Error(`${name} must be a whole number`);
  }

  const value = Number(raw);
  if (value < min || (max !== undefined && value > max)) {
    return new Error(
      max !== undefined
        ? `${name} must be between ${min} and ${max}`
        : `${name} must be at least ${min}`,
    );
  }

  return value;
}

/** Returns the single string value, undefined for absent, or an Error. */
function stringParam(
  raw: unknown,
  name: string,
): string | undefined | Error {
  if (raw === undefined) return undefined;

  if (typeof raw !== 'string') {
    return new Error(`${name} must be a single value`);
  }

  const value = raw.trim();
  if (value === '') {
    return new Error(`${name} must not be empty`);
  }

  return value;
}

/**
 * Validates optional show/season/episode/seconds query params. Arrays are rejected.
 * Season/episode have no upper bound here; the library decides what exists.
 */
export function parseClipFilter(query: Record<string, unknown>): ParseFilterResult {
  const show = stringParam(query.show, 'show');
  if (show instanceof Error) return { ok: false, message: show.message };

  const season = intParam(query.season, 'season', 1);
  if (season instanceof Error) return { ok: false, message: season.message };

  const episode = intParam(query.episode, 'episode', 1);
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
    request: { show, season, episode, seconds: seconds ?? DEFAULT_CLIP_SECONDS },
  };
}
