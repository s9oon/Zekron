// This is what the client asks
export type ClipRequest = {            // validated, numbers, no strings
  season?: number;
  episode?: number;
  seconds: number;
};

export type Clip = {                   // resolved: this is what ffmpeg gets
  clipId: string;
  file: string;                        // absolute path / S3 key — server-side only
  season: number;
  episode: number;
  start: number;                       // the random seek point
  seconds: number;
  duration: number;                    // episode length, for clamping
};

// Omit here literally means just be Clip, but exclude clipid and file
export type Answer = Omit<Clip, 'clipId' | 'file'>;  // what you store for guessing
