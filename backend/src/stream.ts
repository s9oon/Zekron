import { spawn } from 'node:child_process';
import type { Response } from 'express';
import type { Clip } from './types.ts';

function ffmpegPath(): string {
  return process.env.FFMPEG_PATH ?? 'ffmpeg';
}

/** Streams the requested cut of a clip straight to the client as fragmented MP4. */
export function streamClip(res: Response, clip: Clip): void {
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Clip-Id', clip.clipId);
  res.setHeader('X-Clip-Duration', clip.duration.toFixed(3));
  res.setHeader('X-Clip-Seconds', String(clip.seconds));
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-Clip-Id, X-Clip-Duration, X-Clip-Seconds',
  );

  const ffmpeg = spawn(ffmpegPath(), [
    '-hide_banner', '-loglevel', 'error',
    '-ss', clip.start.toFixed(3),
    '-i', clip.file,
    '-t', String(clip.seconds),
    '-map', '0:v:0', '-map', '0:a:0',
    '-vf', 'scale=-2:720', '-pix_fmt', 'yuv420p',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28',
    '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
    '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
    '-f', 'mp4', 'pipe:1',
  ]);

  const watchdog = setTimeout(() => {
    if (ffmpeg.exitCode === null) ffmpeg.kill('SIGKILL');
  }, 30_000);

  ffmpeg.stdout.pipe(res);

  ffmpeg.stderr.on('data', (chunk: Buffer) => {
    console.error(`[ffmpeg] ${chunk.toString().trim()}`);
  });

  ffmpeg.on('error', (error: NodeJS.ErrnoException) => {
    clearTimeout(watchdog);
    console.error('ffmpeg failed to start:', error);
    if (res.headersSent) {
      res.destroy();
    } else if (error.code === 'ENOENT') {
      res.status(503).json({
        error: { code: 'MEDIA_TOOLING', message: 'ffmpeg is not available' },
      });
    } else {
      res.destroy(error);
    }
  });

  ffmpeg.on('close', (code) => {
    clearTimeout(watchdog);
    if (code !== 0 && code !== null) {
      console.error(`ffmpeg exited with code ${code}`);
    }
  });

  res.on('close', () => {
    clearTimeout(watchdog);
    if (ffmpeg.exitCode === null) ffmpeg.kill('SIGKILL');
  });
}
