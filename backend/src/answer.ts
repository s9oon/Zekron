import type { Answer } from './types.ts';
import { client } from './redis.ts';        // shared client, not app.ts

const KEY_PREFIX = 'clip:';
const TTL_SECONDS = 10 * 60;

export async function rememberAnswer(clipId: string, answer: Answer): Promise<void> {
  await client.setEx(`${KEY_PREFIX}${clipId}`, TTL_SECONDS, JSON.stringify(answer));
}

/** The stored answer for a clip, or null if it never existed or has expired. */
// Basically in a understandable words. This lookupAnswer uses the clipId to figure out what the clip details actually are
// and sends them back so we can refetch with a longer duration when extending a clip
// Though guessing isn't added yet, this will maybe help?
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
