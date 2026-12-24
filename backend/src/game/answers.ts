import { createClient } from 'redis';

export type Answer = {
  season: number;
  episode: number;
  start: number;
  seconds: number;
  duration: number;
};

/** How long a clip stays guessable. Redis expires it automatically. */
const TTL_SECONDS = 10 * 60;
const KEY_PREFIX = 'clip:';

type Client = ReturnType<typeof createClient>;

/**
 * Without REDIS_URL (e.g. quick local runs) answers live in memory.
 * With it, they live in Redis and survive backend restarts.
 */
const memory = new Map<string, { answer: Answer; expiresAt: number }>();

let client: Client | null = null;
let connectPromise: Promise<Client> | null = null;

function usingRedis(): boolean {
  return Boolean(process.env.REDIS_URL);
}

function pruneMemory(): void {
  const now = Date.now();
  for (const [clipId, entry] of memory) {
    if (entry.expiresAt <= now) memory.delete(clipId);
  }
}

async function connect(): Promise<Client> {
  if (!client) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on('error', (error) => console.error('redis error:', error));
  }

  const active = client;
  if (!active.isOpen) await active.connect();
  return active;
}

async function getClient(): Promise<Client> {
  if (client?.isReady) return client;

  if (!connectPromise) {
    connectPromise = connect().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }

  return connectPromise;
}

/** Stores which episode a clip came from. */
export async function remember(clipId: string, answer: Answer): Promise<void> {
  if (!usingRedis()) {
    pruneMemory();
    memory.set(clipId, {
      answer,
      expiresAt: Date.now() + TTL_SECONDS * 1000,
    });
    return;
  }

  const redis = await getClient();
  await redis.setEx(`${KEY_PREFIX}${clipId}`, TTL_SECONDS, JSON.stringify(answer));
}

/** Returns the clip's episode, or null when unknown/expired. */
export async function lookup(clipId: string): Promise<Answer | null> {
  if (!usingRedis()) {
    pruneMemory();
    const entry = memory.get(clipId);
    return entry ? entry.answer : null;
  }

  const redis = await getClient();
  const raw = await redis.get(`${KEY_PREFIX}${clipId}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<Answer>;
    if (
      typeof parsed.season !== 'number' ||
      typeof parsed.episode !== 'number' ||
      typeof parsed.start !== 'number' ||
      typeof parsed.seconds !== 'number' ||
      typeof parsed.duration !== 'number'
    ) {
      return null;
    }
    return {
      season: parsed.season,
      episode: parsed.episode,
      start: parsed.start,
      seconds: parsed.seconds,
      duration: parsed.duration,
    };
  } catch {
    return null;
  }
}

export async function answersHealth(): Promise<{
  backend: 'redis' | 'memory';
  up: boolean;
}> {
  if (!usingRedis()) return { backend: 'memory', up: true };

  try {
    const redis = await getClient();
    const pong = await redis.ping();
    return { backend: 'redis', up: pong === 'PONG' };
  } catch {
    return { backend: 'redis', up: false };
  }
}

export async function closeAnswers(): Promise<void> {
  if (client?.isOpen) await client.quit();
  client = null;
  connectPromise = null;
}
