import { createClient } from 'redis';

export const client = createClient({
  url: process.env.REDIS_URL ?? 'redis://localhost:6379',
});

client.on('error', (error) => console.error('redis error:', error));

await client.connect();
