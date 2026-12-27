'use client';
import { useState } from 'react';
import { BackendUrl, MAX_CLIP_SECONDS } from '@/lib/backend';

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
  const [amount, setAmount] = useState('5');
  const [extending, setExtending] = useState(false);
  const [error, setError] = useState('');

  if (!clipId) return null;

  const current = clipSeconds ?? 0;
  const atMax = current >= MAX_CLIP_SECONDS;
  const maxExtend = Math.max(0, MAX_CLIP_SECONDS - current);

  async function extendClip() {
    if (!clipId || extending) return;

    if (amount.trim() === '') {
      setError('Amount is required');
      return;
    }

    const extra = Number(amount);
    if (!Number.isInteger(extra) || extra < 1) {
      setError('Amount must be a whole number of at least 1 second');
      return;
    }

    if (current + extra > MAX_CLIP_SECONDS) {
      setError(
        `That would make the clip ${current + extra}s - the limit is ${MAX_CLIP_SECONDS}s`,
      );
      return;
    }

    setExtending(true);
    setError('');

    try {
      const res = await fetch(
        `${BackendUrl}/api/clip/${encodeURIComponent(clipId)}/extend?seconds=${extra}`,
        { cache: 'no-store' },
      );
      if (!res.ok) {
        setError(`Error ${res.status}: ${await res.text()}`);
        return;
      }

      const secondsHeader = res.headers.get('X-Clip-Seconds');
      const newSeconds =
        secondsHeader === null ? Number.NaN : Number(secondsHeader);
      const blob = await res.blob();

      onExtended(
        URL.createObjectURL(blob),
        Number.isFinite(newSeconds) ? newSeconds : current + extra,
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not extend clip');
    } finally {
      setExtending(false);
    }
  }

  return (
    <div>
      <label>
        Extend by
        <input
          type="number"
          min={1}
          max={maxExtend}
          value={amount}
          disabled={extending || atMax}
          onChange={(e) => {
            setAmount(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void extendClip();
            }
          }}
        />
      </label>

      <button
        type="button"
        onClick={extendClip}
        disabled={extending || atMax}
      >
        {extending ? 'Extending…' : `Extend +${amount || 0}s`}
      </button>

      {atMax && <p>Maximum clip length reached.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
