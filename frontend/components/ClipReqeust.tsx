'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ClipPlayer } from '@/components/ClipPlayer';
import { ExtendClip } from '@/components/ExtendClip';
import { GuessPanel } from '@/components/GuessPanel';
import { BackendUrl, MAX_CLIP_SECONDS } from '@/lib/backend';
import { SHOWS, seasonOptions, episodeOptions } from '@/lib/library';

export default function ClipPicker() {
  // Use state for the queury parameters, then let JSX below handle the values
  const [show, setShow] = useState('');
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');
  const [seconds, setSeconds] = useState('5');
  const [result, setResult] = useState('');
  const [clipId, setClipId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [clipSeconds, setClipSeconds] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const seasons = seasonOptions(show);
  const episodes = episodeOptions(show, season);

  // Free the previous clip's blob URL when it changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  function changeShow(value: string) {
    setShow(value);
    setSeason('');
    setEpisode('');
  }

  function changeSeason(value: string) {
    setSeason(value);
    setEpisode('');
  }

  function handleExtended(url: string, newSeconds: number) {
    setResult('');
    setVideoUrl(url);
    setClipSeconds(newSeconds);
  }

  async function loadClip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (seconds === '') {
      setResult('seconds is required');
      return;
    }

    const params = new URLSearchParams();
    if (show !== '') params.set('show', show);
    if (season !== '') params.set('season', season);
    if (episode !== '') params.set('episode', episode);
    params.set('seconds', seconds);

    setLoading(true);
    setResult('');
    setClipId(null);
    setClipSeconds(null);
    setVideoUrl(null);

    try {
      const res = await fetch(`${BackendUrl}/api/clip?${params}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setResult(`Error ${res.status}: ${await res.text()}`);
        return;
      }

      const id = res.headers.get('X-Clip-Id');
      if (!id) {
        setResult('Server did not return a clip id');
        return;
      }

      const secondsHeader = res.headers.get('X-Clip-Seconds');
      const newSeconds = secondsHeader === null ? Number.NaN : Number(secondsHeader);
      const blob = await res.blob();

      setClipId(id);
      if (Number.isFinite(newSeconds)) setClipSeconds(newSeconds);
      setVideoUrl(URL.createObjectURL(blob));
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Could not load clip');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <form onSubmit={loadClip}>
        {/* The show selection */}
        <label>
          Show
          <select value={show} onChange={(e) => changeShow(e.target.value)}>
            <option value="">Any</option>
            {SHOWS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        {/* The season selection, derived from the generated media library */}
        <label>
          Season
          <select value={season} onChange={(e) => changeSeason(e.target.value)}>
            <option value="">Any</option>
            {seasons.map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </select>
        </label>

        {/* The episode selection, derived from show + season */}
        <label>
          Episode
          <select value={episode} onChange={(e) => setEpisode(e.target.value)}>
            <option value="">Any</option>
            {episodes.map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </select>
        </label>

        {/* The duration selection */}
        <label>
          Seconds
          <input
            type="number"
            min={1}
            max={MAX_CLIP_SECONDS}
            value={seconds}
            onChange={(e) => setSeconds(e.target.value)}
          />
        </label>

        {/* Load clip, pretty self explainatory */}
        <button type="submit" disabled={loading}>
          {loading ? 'Loading…' : 'Load clip'}
        </button>
      </form>

      <ClipPlayer videoUrl={videoUrl} clipId={clipId} loading={loading} />

      <ExtendClip
        clipId={clipId}
        clipSeconds={clipSeconds}
        onExtended={handleExtended}
      />

      {clipId && <GuessPanel key={clipId} clipId={clipId} />}

      <pre>{result}</pre>
    </>
  );
}
