import express, { type Express } from 'express';
import { router } from './routes.ts';
import cors from 'cors';
import { createClient } from 'redis';

const app: Express = express();

app.use(cors());
app.use(router);

// Connect to the redis
const client = createClient({
  url: process.env.REDIS_URL ?? 'redis://localhost:6379',
});

client.on('error', (error) => console.error('redis error:', error));

await client.connect();

app.listen(3000);
