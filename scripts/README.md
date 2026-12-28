# scripts/

Local development helpers.

## `dev.mjs` — start everything locally

```bash
node scripts/dev.mjs
```

It will:

1. Install dependencies in `backend/` and `frontend/` if `node_modules` is missing.
2. Start a throwaway Redis container (`redis:7-alpine`) on `localhost:6379` if nothing is listening there. If Docker is not running, it tells you to start Docker Desktop and exits.
3. Regenerate `shared/library.generated.ts` from `backend/media` (or `EPISODES_DIR`) when media exists, so the show/season/episode dropdowns are in sync.
4. Start the backend with `npm run dev` on port `3000` and wait for it.
5. Start the frontend with `npm run dev` on the first free port from `3001` upwards (Next needs 3000 free for the backend).
6. Ctrl+C stops the frontend, backend, and the Redis container it started.

Prerequisites: Node 26, Docker Desktop (only if Redis is not already running locally), `ffmpeg`/`ffprobe` on PATH.

Notes:

- If you already run Redis yourself on `6379`, it is reused and not stopped on exit.
- A leftover `zekron-dev-redis` container from an interrupted run is removed on the next start.
- If port `3000` is already in use, the script exits instead of guessing.
- The frontend talks to `http://localhost:3000` by default; set `NEXT_PUBLIC_BACKEND_URL` in `frontend/.env.local` to point somewhere else.
