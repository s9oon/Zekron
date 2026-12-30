import { Router, type Request, type Response } from 'express';
import type {
  Answer,
  AnswerReveal,
  Clip,
  ClipRequest,
  GuessInput,
  GuessOutcome,
} from './types.ts';
import { parseClipFilter, MAX_CLIP_SECONDS } from './filters.ts';
import { pickRandomClip, NoEpisodesError } from './clip.ts';
import { rememberAnswer, lookupAnswer } from './answer.ts';
import { streamClip } from './stream.ts';
import { listEpisodes, type Episode } from './episodes.ts';

export const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

// Contruct a ClipReqeust from the URL query
router.get('/api/clip', async (req, res) => {
  const parsed = parseClipFilter(req.query);

  // Returns 400 if the query doesn't parse correctly
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.message });
    return;
  }

  const request: ClipRequest = parsed.request;

  let clip: Clip;
  try {
    clip = await pickRandomClip(request);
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
        error: {
          code: 'MEDIA_TOOLING',
          message: 'ffmpeg/ffprobe or the episodes directory is not available',
        },
      });
      return;
    }

    console.error('Could not prepare a clip:', error);
    res.status(500).json({
      error: { code: 'CLIP_FAILED', message: 'Could not prepare a clip' },
    });
    return;
  }

  try {
    await rememberAnswer(clip.clipId, {
      show: clip.show,
      season: clip.season,
      episode: clip.episode,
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
    `clip ${clip.clipId.slice(0, 8)} -> ${clip.show} S${clip.season}E${clip.episode} @ ${clip.start.toFixed(1)}s (${clip.seconds}s)`,
  );

  streamClip(res, clip);
});

// Re-stream the same clip, a bit longer. The clip id is the only thing the
// client needs to send; the episode and start point come from the stored answer.
router.get('/api/clip/:clipId/extend', async (req, res) => {
  const clipId = req.params.clipId;
  const rawSeconds = req.query.seconds;
  const extra = typeof rawSeconds === 'string' ? Number(rawSeconds) : NaN;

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
    answer = await lookupAnswer(clipId);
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

  let episodes: Episode[];
  try {
    episodes = await listEpisodes();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      res.status(503).json({
        error: {
          code: 'MEDIA_TOOLING',
          message: 'The episodes directory is not available',
        },
      });
    } else {
      console.error('Could not load the episode library:', error);
      res.status(500).json({
        error: { code: 'CLIP_FAILED', message: 'Could not find the episode' },
      });
    }
    return;
  }

  const episode = episodes.find(
    (candidate) =>
      candidate.show === answer.show &&
      candidate.season === answer.season &&
      candidate.episode === answer.episode,
  );

  if (!episode) {
    res.status(404).json({
      error: { code: 'NO_EPISODES', message: 'Episode file not found' },
    });
    return;
  }

  // Near the end of an episode, pull the start back so the longer cut still fits.
  const start = Math.min(answer.start, Math.max(0, answer.duration - seconds));
  const updated: Answer = { ...answer, start, seconds };

  try {
    await rememberAnswer(clipId, updated);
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
    `extend ${clipId.slice(0, 8)} -> ${answer.show} S${answer.season}E${answer.episode} @ ${start.toFixed(1)}s (${seconds}s)`,
  );

  streamClip(res, {
    clipId,
    file: episode.file,
    show: episode.show,
    season: episode.season,
    episode: episode.episode,
    start,
    seconds,
    duration: answer.duration,
  });
});

// GET /api/clip/:clipId/answer
router.get('/api/clip/:clipId/answer', async (req, res) => {
  const clipId = req.params.clipId;
  let answer: Answer | null;
  try {
    answer = await lookupAnswer(clipId);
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

  const reveal: AnswerReveal = {
    show: answer.show,
    season: answer.season,
    episode: answer.episode,
  };

  res.json(reveal);
});

type ParsedGuess =
  | { ok: true; guess: GuessInput }
  | { ok: false; message: string };

function parseGuess(body: unknown): ParsedGuess {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, message: 'Guess must be a JSON object' };
  }

  const raw = body as Record<string, unknown>;
  const { clipId, show, season, episode, position } = raw;

  if (typeof clipId !== 'string' || clipId === '') {
    return { ok: false, message: 'clipId is required' };
  }
  if (typeof show !== 'string' || show === '') {
    return { ok: false, message: 'show is required' };
  }
  if (typeof season !== 'number' || !Number.isInteger(season) || season < 1) {
    return { ok: false, message: 'season must be a whole number of at least 1' };
  }
  if (typeof episode !== 'number' || !Number.isInteger(episode) || episode < 1) {
    return { ok: false, message: 'episode must be a whole number of at least 1' };
  }

  return {
    ok: true,
    guess: {
      clipId,
      show,
      season,
      episode,
      // Unused for now (only the episode is checked), but kept in the payload.
      position: typeof position === 'number' ? position : 0,
    },
  };
}

// POST /api/guess
router.post('/api/guess', async (req: Request, res: Response) => {
  const parsed = parseGuess(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: { code: 'BAD_GUESS', message: parsed.message } });
    return;
  }

  const guess = parsed.guess;

  let answer: Answer | null;
  try {
    answer = await lookupAnswer(guess.clipId);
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

  const correct =
    guess.show === answer.show &&
    guess.season === answer.season &&
    guess.episode === answer.episode;

  console.log(
    `guess ${guess.clipId.slice(0, 8)} -> ${correct ? 'correct' : 'incorrect'}`,
  );

  const outcome: GuessOutcome = { correct };
  res.json(outcome);
});
