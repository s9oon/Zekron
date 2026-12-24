import express from 'express';
import type { Response } from 'express';
import cors from 'cors';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { NoEpisodesError, pickRandomClip } from './media/clip.ts';
import type { Clip } from './media/clip.ts';
import { MAX_CLIP_SECONDS, parseClipFilter } from './media/filters.ts';
import {
  episodesDir,
  ffmpegAvailable,
  ffmpegPath,
  listEpisodes,
} from './media/library.ts';
import { answersHealth, closeAnswers, lookup, remember } from './game/answers.ts';
import type { Answer } from './game/answers.ts';
import { scoreGuess } from './game/scoring.ts';

const app = express();

// Allows frontend to talk to other apps that have a different origin(domain)
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ msg: 'Hello World' });
});

app.get('/api/health', async (req, res) => {
  const [episodes, ffmpeg, answers] = await Promise.all([
    listEpisodes().catch(() => []),
    ffmpegAvailable(),
    answersHealth(),
  ]);

  const ok = episodes.length > 0 && ffmpeg && answers.up;
  const seasons = [...new Set(episodes.map((episode) => episode.season))].sort();

  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    episodes: episodes.length,
    seasons,
    ffmpeg,
    answers,
    episodesDir: episodesDir(),
  });
});

type ClipStream = {
  clipId: string;
  file: string;
  start: number;
  seconds: number;
  duration: number;
};

function streamClip(res: Response, clip: ClipStream): void {
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Clip-Id', clip.clipId);
  res.setHeader('X-Clip-Duration', clip.duration.toFixed(3));
  res.setHeader('X-Clip-Seconds', String(clip.seconds));
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-Clip-Id, X-Clip-Duration, X-Clip-Seconds',
  );

  const ffmpeg = spawn(ffmpegPath(), [
    '-hide_banner', '-loglevel', 'error',
    '-ss', clip.start.toFixed(3),
    '-i', clip.file,
    '-t', String(clip.seconds),
    '-map', '0:v:0', '-map', '0:a:0',
    '-vf', 'scale=-2:720', '-pix_fmt', 'yuv420p',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28',
    '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
    '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
    '-f', 'mp4', 'pipe:1',
  ]);

  const watchdog = setTimeout(() => {
    if (ffmpeg.exitCode === null) ffmpeg.kill('SIGKILL');
  }, 30_000);

  ffmpeg.stdout.pipe(res);

  ffmpeg.stderr.on('data', (chunk: Buffer) => {
    console.error(`[ffmpeg] ${chunk.toString().trim()}`);
  });

  ffmpeg.on('error', (error: NodeJS.ErrnoException) => {
    clearTimeout(watchdog);
    console.error('ffmpeg failed to start:', error);
    if (res.headersSent) {
      res.destroy();
    } else if (error.code === 'ENOENT') {
      res.status(503).json({
        error: { code: 'MEDIA_TOOLING', message: 'ffmpeg is not available' },
      });
    } else {
      res.destroy(error);
    }
  });

  ffmpeg.on('close', (code) => {
    clearTimeout(watchdog);
    if (code !== 0 && code !== null) {
      console.error(`ffmpeg exited with code ${code}`);
    }
  });

  res.on('close', () => {
    clearTimeout(watchdog);
    if (ffmpeg.exitCode === null) ffmpeg.kill('SIGKILL');
  });
}

app.get('/api/clip/random', async (req, res) => {
  const parsed = parseClipFilter(req.query);
  if (!parsed.ok) {
    res.status(400).json({ error: { code: 'BAD_FILTER', message: parsed.message } });
    return;
  }

  let clip: Clip;
  try {
    clip = await pickRandomClip(parsed.filter, parsed.seconds);
  } catch (error) {
    if (error instanceof NoEpisodesError) {
      res.status(404).json({
        error: { code: 'NO_EPISODES', message: 'No episodes match that filter' },
      });
      return;
    }

    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      res.status(503).json({
        error: { code: 'MEDIA_TOOLING', message: 'ffmpeg/ffprobe is not available' },
      });
      return;
    }

    console.error('Could not prepare a clip:', error);
    res.status(500).json({
      error: { code: 'CLIP_FAILED', message: 'Could not prepare a clip' },
    });
    return;
  }

  const clipId = randomUUID();

  try {
    await remember(clipId, {
      season: clip.episode.season,
      episode: clip.episode.episode,
      start: clip.start,
      seconds: clip.seconds,
      duration: clip.duration,
    });
  } catch (error) {
    console.error('Could not store the clip answer:', error);
    res.status(503).json({
      error: {
        code: 'ANSWERS_UNAVAILABLE',
        message: 'Could not store the clip answer',
      },
    });
    return;
  }

  console.log(
    `clip ${clipId.slice(0, 8)} -> S${clip.episode.season}E${clip.episode.episode} @ ${clip.start.toFixed(1)}s (${clip.seconds}s)`,
  );

  streamClip(res, {
    clipId,
    file: clip.episode.file,
    start: clip.start,
    seconds: clip.seconds,
    duration: clip.duration,
  });
});

app.get('/api/clip/:clipId/extend', async (req, res) => {
  const clipId = req.params.clipId;
  const extra = Number(req.query.seconds);

  if (!Number.isInteger(extra) || extra < 1 || extra > MAX_CLIP_SECONDS) {
    res.status(400).json({
      error: {
        code: 'BAD_FILTER',
        message: `seconds must be between 1 and ${MAX_CLIP_SECONDS}`,
      },
    });
    return;
  }

  let answer: Answer | null;
  try {
    answer = await lookup(clipId);
  } catch (error) {
    console.error('Could not read the clip answer:', error);
    res.status(503).json({
      error: {
        code: 'ANSWERS_UNAVAILABLE',
        message: 'Could not read the clip answer',
      },
    });
    return;
  }

  if (!answer) {
    res.status(404).json({
      error: { code: 'UNKNOWN_CLIP', message: 'Clip not found or expired' },
    });
    return;
  }

  const seconds = Math.min(MAX_CLIP_SECONDS, answer.seconds + extra);
  if (seconds <= answer.seconds) {
    res.status(400).json({
      error: {
        code: 'MAX_DURATION',
        message: `Clip is already ${MAX_CLIP_SECONDS}s long`,
      },
    });
    return;
  }

  const episodes = await listEpisodes();
  const episode = episodes.find(
    (candidate) =>
      candidate.season === answer.season && candidate.episode === answer.episode,
  );

  if (!episode) {
    res.status(404).json({
      error: { code: 'NO_EPISODES', message: 'Episode file not found' },
    });
    return;
  }

  const start = Math.min(answer.start, Math.max(0, answer.duration - seconds));
  const updated: Answer = { ...answer, start, seconds };

  try {
    await remember(clipId, updated);
  } catch (error) {
    console.error('Could not store the extended clip answer:', error);
    res.status(503).json({
      error: {
        code: 'ANSWERS_UNAVAILABLE',
        message: 'Could not store the extended clip answer',
      },
    });
    return;
  }

  console.log(
    `extend ${clipId.slice(0, 8)} -> ${seconds}s @ ${start.toFixed(1)}s`,
  );

  streamClip(res, {
    clipId,
    file: episode.file,
    start,
    seconds,
    duration: answer.duration,
  });
});

app.post('/api/guess', async (req, res) => {
  const body = (req.body ?? {}) as {
    clipId?: unknown;
    season?: unknown;
    episode?: unknown;
    position?: unknown;
  };

  const clipId = typeof body.clipId === 'string' ? body.clipId : null;
  const season = body.season;
  const episode = body.episode;
  const position = body.position;

  const valid =
    clipId !== null &&
    typeof season === 'number' &&
    Number.isInteger(season) &&
    season >= 1 &&
    season <= 2 &&
    typeof episode === 'number' &&
    Number.isInteger(episode) &&
    episode >= 1 &&
    episode <= 12 &&
    typeof position === 'number' &&
    Number.isFinite(position) &&
    position >= 0;

  if (!valid) {
    res.status(400).json({
      error: {
        code: 'BAD_GUESS',
        message:
          'clipId, season (1-2), episode (1-12) and position (seconds) are required',
      },
    });
    return;
  }

  let answer: Answer | null;
  try {
    answer = await lookup(clipId);
  } catch (error) {
    console.error('Could not read the clip answer:', error);
    res.status(503).json({
      error: {
        code: 'ANSWERS_UNAVAILABLE',
        message: 'Could not read the clip answer',
      },
    });
    return;
  }

  if (!answer) {
    res.status(404).json({
      error: { code: 'UNKNOWN_CLIP', message: 'Clip not found or expired' },
    });
    return;
  }

  if (position > answer.duration) {
    res.status(400).json({
      error: {
        code: 'BAD_GUESS',
        message: 'position is past the end of the episode',
      },
    });
    return;
  }

  const score = scoreGuess({ season, episode, position }, answer);

  res.json({
    points: score.points,
    maxPoints: score.maxPoints,
    distanceSeconds: score.distanceSeconds,
    insideClip: score.insideClip,
    correctEpisode: score.correctEpisode,
    answer: {
      season: answer.season,
      episode: answer.episode,
      position: answer.start,
      duration: answer.duration,
    },
  });
});

app.listen(3000, async () => {
  console.log('Backend listening on port 3000');

  try {
    const episodes = await listEpisodes();
    console.log(`loaded ${episodes.length} episodes from ${episodesDir()}`);
  } catch (error) {
    console.error(`could not load episodes from ${episodesDir()}:`, error);
  }
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    closeAnswers()
      .catch((error) => console.error('Could not close Redis:', error))
      .finally(() => process.exit(0));
  });
}
