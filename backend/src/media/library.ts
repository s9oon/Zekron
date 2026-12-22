import { execFile, spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Folder holding the episode files. Override in containers with EPISODES_DIR. */
const EPISODES_DIR =
  process.env.EPISODES_DIR ?? path.resolve(import.meta.dirname, '../../episodes');

export function ffmpegPath(): string {
  return process.env.FFMPEG_PATH ?? 'ffmpeg';
}

/** Folder the episode scanner reads. Useful for health checks and boot logs. */
export function episodesDir(): string {
  return EPISODES_DIR;
}

/** True when the ffmpeg binary can be spawned and exits successfully. */
export function ffmpegAvailable(timeoutMs = 5_000): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: boolean): void => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const child = spawn(ffmpegPath(), ['-version'], { stdio: 'ignore' });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(false);
    }, timeoutMs);

    child.once('error', () => {
      clearTimeout(timer);
      finish(false);
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      finish(code === 0);
    });
  });
}

function ffprobePath(): string {
  return process.env.FFPROBE_PATH ?? 'ffprobe';
}

export type Episode = {
  season: number;
  episode: number;
  file: string;
};

const EPISODE_PATTERN = /S(\d{1,2})E(\d{1,2})/i;
const durationCache = new Map<string, number>();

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

/**
 * Every episode file under EPISODES_DIR, parsed from its SxxEyy filename.
 * Files without an SxxEyy (NCOP/NCED extras) are ignored.
 */
export async function listEpisodes(): Promise<Episode[]> {
  const files = await walk(EPISODES_DIR);
  const episodes: Episode[] = [];

  for (const file of files) {
    const match = path.basename(file).match(EPISODE_PATTERN);
    if (!match) continue;

    episodes.push({
      season: Number(match[1]),
      episode: Number(match[2]),
      file,
    });
  }

  return episodes.sort(
    (a, b) => a.season - b.season || a.episode - b.episode,
  );
}

/** Duration in seconds, via ffprobe, cached per file. */
export async function getEpisodeDuration(file: string): Promise<number> {
  const cached = durationCache.get(file);
  if (cached !== undefined) return cached;

  const { stdout } = await execFileAsync(ffprobePath(), [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    file,
  ], { timeout: 15_000 });

  const duration = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Could not read duration for ${file}`);
  }

  durationCache.set(file, duration);
  return duration;
}
