import express from 'express';
import cors from 'cors';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { CLIP_SECONDS, NoEpisodesError, pickRandomClip } from './media/clip.ts';
import type { Clip } from './media/clip.ts';
import { parseClipFilter } from './media/filters.ts';
import { ffmpegPath } from './media/library.ts';

const app = express();

// Allows frontend to talk to other apps that have a different origin(domain)
app.use(cors());
app.use(express.json());

type Answer = { season: number; episode: number; expiresAt: number };

/** clipId -> answer. Server-side only, so the browser can't read it. */
const answers = new Map<string, Answer>();
const ANSWER_TTL_MS = 10 * 60 * 1000;

function pruneAnswers(): void {
  const now = Date.now();
  for (const [clipId, answer] of answers) {
    if (answer.expiresAt <= now) answers.delete(clipId);
  }
}

app.get('/', (req, res) => {
    res.json({ msg: 'Hello World' });
});

app.listen(3000, () => {
    console.log('Backend listening on port 3000');
});
