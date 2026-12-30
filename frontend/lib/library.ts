import { LIBRARY } from '../../shared/library.generated';

export const SHOWS = LIBRARY.map((entry) => entry.show);

/** Seasons available for the chosen show, or every show when it is "Any". */
export function seasonOptions(show: string): number[] {
  const shows = LIBRARY.filter((entry) => show === '' || entry.show === show);

  return [
    ...new Set(shows.flatMap((entry) => entry.seasons.map((s) => s.season))),
  ].sort((a, b) => a - b);
}

/** Episodes available for the chosen show/season, "Any" meaning no constraint. */
export function episodeOptions(show: string, season: string): number[] {
  const shows = LIBRARY.filter((entry) => show === '' || entry.show === show);

  const episodes = shows.flatMap((entry) =>
    entry.seasons
      .filter((s) => season === '' || s.season === Number(season))
      .flatMap((s) => s.episodes),
  );

  return [...new Set(episodes)].sort((a, b) => a - b);
}
