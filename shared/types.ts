// Shared between the Express backend and the Next.js frontend.
// Think of this as just defining the data that will be sent overwrite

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

export type GuessInput = {
  clipId: string;
  show: string;
  season: number;
  episode: number;
  position: number; // seconds into the episode // this may be dead
};

export type GuessOutcome = {
  correct: boolean;
};

export type AnswerReveal = {
  show: string;
  season: number;
  episode: number;
};
