/** Base URL of the Express backend. Override with NEXT_PUBLIC_BACKEND_URL. */
export const BackendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000';

/** Keep in sync with backend/src/filters.ts MAX_CLIP_SECONDS. */
export const MAX_CLIP_SECONDS = 60;
