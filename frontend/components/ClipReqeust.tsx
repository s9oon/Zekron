'use client';
import { useState, type FormEvent } from 'react';
import { LIBRARY } from '../../shared/library.generated';

const BackendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000';

const SHOWS = LIBRARY.map((entry) => entry.show);

/** Seasons available for the chosen show, or every show when it is "Any". */
function seasonOptions(show: string): number[] {
  const shows = LIBRARY.filter((entry) => show === '' || entry.show === show);

  return [
    ...new Set(shows.flatMap((entry) => entry.seasons.map((s) => s.season))),
  ].sort((a, b) => a - b);
}

/** Episodes available for the chosen show/season, "Any" meaning no constraint. */
function episodeOptions(show: string, season: string): number[] {
  const shows = LIBRARY.filter((entry) => show === '' || entry.show === show);

  const episodes = shows.flatMap((entry) =>
    entry.seasons
      .filter((s) => season === '' || s.season === Number(season))
      .flatMap((s) => s.episodes),
  );

  return [...new Set(episodes)].sort((a, b) => a - b);
}

export default function ClipPicker() {
  // Use state for the queury parameters, then let JSX below handle the values
  const [show, setShow] = useState('');
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');
  const [seconds, setSeconds] = useState('5');
  const [result, setResult] = useState('');

  const seasons = seasonOptions(show);
  const episodes = episodeOptions(show, season);

  function changeShow(value: string) {
    setShow(value);
    setSeason('');
    setEpisode('');
  }

  function changeSeason(value: string) {
    setSeason(value);
    setEpisode('');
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
