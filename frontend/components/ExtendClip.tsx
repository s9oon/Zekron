'use client';
import { useState } from 'react';
import { BackendUrl, MAX_CLIP_SECONDS } from '@/lib/backend';

const EXTEND_BY_SECONDS = 5;

export type ExtendClipProps = {
  clipId: string | null;
  clipSeconds: number | null;
  onExtended: (videoUrl: string, seconds: number) => void;
  onError: (message: string) => void;
};

export function ExtendClip({
  clipId,
  clipSeconds,
  onExtended,
  onError,
}: ExtendClipProps) {
  const [extending, setExtending] = useState(false);

  if (!clipId) return null;

  const atMax = clipSeconds !== null && clipSeconds >= MAX_CLIP_SECONDS;

  async function extendClip() {
    if (!clipId || extending) return;

    setExtending(true);

    try {
      const res = await fetch(
        `${BackendUrl}/api/clip/${encodeURIComponent(clipId)}/extend?seconds=${EXTEND_BY_SECONDS}`,
        { cache: 'no-store' },
      );
      if (!res.ok) {
        onError(`Error ${res.status}: ${await res.text()}`);
        return;
      }

      const secondsHeader = res.headers.get('X-Clip-Seconds');
      const newSeconds =
        secondsHeader === null ? Number.NaN : Number(secondsHeader);
      const blob = await res.blob();

      onExtended(
        URL.createObjectURL(blob),
        Number.isFinite(newSeconds)
          ? newSeconds
          : (clipSeconds ?? 0) + EXTEND_BY_SECONDS,
      );
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Could not extend clip');
    } finally {
      setExtending(false);
    }
  }

  return (
    <button type="button" onClick={extendClip} disabled={atMax || extending}>
      {extending ? 'Extending…' : `Extend +${EXTEND_BY_SECONDS}s`}
    </button>
  );
}
