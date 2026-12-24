import { getEpisodeChapters } from './library.ts';

/** Chapter titles that clearly mark an opening, ending, or credit roll. */
const CREDIT_TITLE = /(opening|ending|credits|\bop\b|\bed\b)/i;

/** Unlabelled OP/ED chapters are roughly this long. */
const MIN_CREDIT_SECONDS = 45;
const MAX_CREDIT_SECONDS = 200;

/**
 * When a file marks an Opening but has no Ending chapter, assume the tail is
 * ED + next-episode preview. Matches the chapter layout of the S1 release
 * (ending at ~1325s of a ~1421s episode).
 */
const ASSUMED_ENDING_SECONDS = 96;

export type ClipWindow = {
  start: number;
  end: number;
};

/**
 * Range of the episode that is safe to sample clips from: after any opening,
 * before any ending/preview. Falls back to the whole file when chapters are
 * missing or the window is too small for the requested clip.
 */
export async function getClipWindow(
  file: string,
  duration: number,
  seconds: number,
): Promise<ClipWindow> {
  const chapters = await getEpisodeChapters(file);
  if (chapters.length === 0) {
    return { start: 0, end: duration };
  }

  const credits = chapters.filter((chapter) => {
    if (chapter.title && CREDIT_TITLE.test(chapter.title)) return true;

    const length = chapter.end - chapter.start;
    if (length < MIN_CREDIT_SECONDS || length > MAX_CREDIT_SECONDS) {
      return false;
    }

    return chapter.start < duration * 0.25 || chapter.end > duration * 0.75;
  });

  const openingCandidates = credits.filter(
    (chapter) => chapter.start < duration * 0.5,
  );
  const endingCandidates = credits.filter(
    (chapter) => chapter.start >= duration * 0.5,
  );

  // Pick the furthest opening block (skips a cold open before the OP) and the
  // earliest ending block.
  const opening = openingCandidates.sort((a, b) => b.end - a.end)[0];
  const ending = endingCandidates.sort((a, b) => a.start - b.start)[0];

  let start = opening ? opening.end : 0;
  let end = ending ? ending.start : duration;

  if (opening && !ending) {
    const assumedEnd = duration - ASSUMED_ENDING_SECONDS;
    if (assumedEnd > start) end = Math.min(end, assumedEnd);
  }

  if (end - start < seconds + 1) {
    return { start: 0, end: duration };
  }

  return { start, end };
}
