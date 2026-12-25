import type { Answer } from './types.ts';
import { client } from './redis.ts';        // shared client, not app.ts

const KEY_PREFIX = 'clip:';
const TTL_SECONDS = 10 * 60;

export async function rememberAnswer(clipId: string, answer: Answer): Promise<void> {
  await client.setEx(`${KEY_PREFIX}${clipId}`, TTL_SECONDS, JSON.stringify(answer));
}
