'use client';
import { useState, type FormEvent } from 'react';
import { SHOWS, type Show } from '../../shared/types';

const BackendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000';

const SEASONS = [1, 2];
const EPISODES = Array.from({ length: 12 }, (_, i) => i + 1);

export default function ClipPicker() {
  // Use state for the queury parameters, then let JSX below handle the values
  const [show, setShow] = useState<Show | ''>('');
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');
  const [seconds, setSeconds] = useState('5');
  const [result, setResult] = useState('');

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

    const res = await fetch(`${BackendUrl}/api/clip?${params}`);
    if (!res.ok) {
      setResult(`Error ${res.status}: ${await res.text()}`);
      return;
    }
    setResult(await res.text());   // later: this becomes a video URL/stream
  }

  return (
    <form onSubmit={loadClip}>
      {/* The show selection */}
      <label>
        Show
        <select
          value={show}
          onChange={(e) => setShow(e.target.value as Show | '')}
        >
          <option value="">Any</option>
          {SHOWS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      {/* The season selection */}
      <label>
        Season
        <select value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="">Any</option>
          {SEASONS.map((value) => (
            <option key={value} value={String(value)}>
              {value}
            </option>
          ))}
        </select>
      </label>

       {/* The episode selection */}
      <label>
        Episode
        <select value={episode} onChange={(e) => setEpisode(e.target.value)}>
          <option value="">Any</option>
          {EPISODES.map((value) => (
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
          max={60}
          value={seconds}
          onChange={(e) => setSeconds(e.target.value)}
        />
      </label>

      {/* Load clip, pretty self explainatory */}
      <button type="submit">Load clip</button>
      <pre>{result}</pre>
    </form>
  );
}
