// Shared between the Express backend and the Next.js frontend.

/** Shows available in the media library (keep in sync with the folders under EPISODES_DIR). */
export const SHOWS = ['zekron'] as const;
export type Show = (typeof SHOWS)[number];

export type ClipRequest = {
  show?: string; // omitted = any show
  season?: number;
  episode?: number;
  seconds: number;
};

export type Clip = {
  clipId: string;
  file: string; // absolute path — server-side only
  show: string;
  season: number;
  episode: number;
  start: number; // the random seek point
  seconds: number;
  duration: number; // episode length, for clamping
};

export type Answer = Omit<Clip, 'clipId' | 'file'>;
