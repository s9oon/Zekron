import type { Answer } from './types.ts';
import { client } from './redis.ts';        // shared client, not app.ts

const KEY_PREFIX = 'clip:';
const TTL_SECONDS = 10 * 60;

export async function rememberAnswer(clipId: string, answer: Answer): Promise<void> {
  await client.setEx(`${KEY_PREFIX}${clipId}`, TTL_SECONDS, JSON.stringify(answer));
}

/** The stored answer for a clip, or null if it never existed or has expired. */
export async function lookupAnswer(clipId: string): Promise<Answer | null> {
  const raw = await client.get(`${KEY_PREFIX}${clipId}`);
  if (raw === null) return null;

  try {
    return JSON.parse(raw) as Answer;
  } catch (error) {
    console.error(`Could not parse answer for ${clipId}:`, error);
    return null;
  }
}
