import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Folder holding the episode files. Override in containers with EPISODES_DIR. */
const EPISODES_DIR =
  process.env.EPISODES_DIR ?? path.resolve(import.meta.dirname, '../episodes');

export type Episode = {
  show: string;
  season: number;
  episode: number;
  file: string;
};

const EPISODE_PATTERN = /S(\d{1,2})E(\d{1,2})/i;
const durationCache = new Map<string, number>();

function ffprobePath(): string {
  return process.env.FFPROBE_PATH ?? 'ffprobe';
}

/** Folder the episode scanner reads. Useful for health checks and boot logs. */
export function episodesDir(): string {
  return EPISODES_DIR;
}

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

/** First whole number in a segment, e.g. "S01" / "Season 1" -> 1. */
function firstNumber(text: string): number | null {
  const match = text.match(/\d+/);
  if (!match) return null;

  const value = Number(match[0]);
  return Number.isInteger(value) && value >= 1 ? value : null;
}

/** Episode number from an SxxEyy filename, or a leading number like "03". */
function episodeNumber(text: string): number | null {
  const match = text.match(EPISODE_PATTERN);
  if (match) return Number(match[2]);

  const leading = text.match(/^(\d+)/);
  return leading ? Number(leading[1]) : null;
}

/**
 * Every episode file under EPISODES_DIR, laid out as
 * <show>/<season>/<episode-file>. Shows are the first path segment, seasons
 * the second. Files that don't parse are ignored.
 */
export async function listEpisodes(): Promise<Episode[]> {
  const files = await walk(EPISODES_DIR);
  const episodes: Episode[] = [];

  for (const file of files) {
    const segments = path.relative(EPISODES_DIR, file).split(path.sep);
    if (segments.length < 3) continue;

    const show = segments[0];
    const season = firstNumber(segments[1]);
    const base = path.parse(file).name;
    const episode =
      segments.length >= 4 ? episodeNumber(segments[2]) : episodeNumber(base);

    if (!show || season === null || episode === null) continue;

    episodes.push({ show, season, episode, file });
  }

  return episodes.sort(
    (a, b) =>
      a.show.localeCompare(b.show) ||
      a.season - b.season ||
      a.episode - b.episode,
  );
}

/** Every show folder directly under EPISODES_DIR. */
export async function listShows(): Promise<string[]> {
  const entries = await readdir(EPISODES_DIR, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}

/** Duration in seconds, via ffprobe, cached per file. */
export async function getEpisodeDuration(file: string): Promise<number> {
  const cached = durationCache.get(file);
  if (cached !== undefined) return cached;

  const { stdout } = await execFileAsync(
    ffprobePath(),
    [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      file,
    ],
    { timeout: 15_000 },
  );

  const duration = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Could not read duration for ${file}`);
  }

  durationCache.set(file, duration);
  return duration;
}
