import { Router, type Request, type Response } from 'express';
import type { Clip, ClipRequest, ShowListResponse } from './types.ts';
import { parseClipFilter } from './filters.ts';
import { pickRandomClip, NoEpisodesError } from './clip.ts';
import { rememberAnswer } from './answer.ts';
import { streamClip } from './stream.ts';
import { listShows } from './episodes.ts';

export const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

// Which shows are available in the media library?
router.get('/api/shows', async (req, res) => {
  try {
    const body: ShowListResponse = { shows: await listShows() };
    res.json(body);
  } catch (error) {
    console.error('Could not list shows:', error);
    res.status(503).json({
      error: {
        code: 'MEDIA_TOOLING',
        message: 'The episodes directory is not available',
      },
    });
  }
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
    `clip ${clip.clipId.slice(0, 8)} -> S${clip.season}E${clip.episode} @ ${clip.start.toFixed(1)}s (${clip.seconds}s)`,
  );

  streamClip(res, clip);
});
