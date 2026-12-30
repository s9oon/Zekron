'use client';
import { useState, type FormEvent } from 'react';
import type {
  AnswerReveal,
  GuessInput,
  GuessOutcome,
} from '../../shared/types';
import { BackendUrl } from '@/lib/backend';
import { SHOWS, seasonOptions, episodeOptions } from '@/lib/library';

export type GuessPanelProps = {
  clipId: string;
};

export function GuessPanel({ clipId }: GuessPanelProps) {
  const [show, setShow] = useState('');
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');
  const [guessing, setGuessing] = useState(false);
  const [outcome, setOutcome] = useState<GuessOutcome | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [revealed, setRevealed] = useState<AnswerReveal | null>(null);
  const [error, setError] = useState('');

  const seasons = show === '' ? [] : seasonOptions(show);
  const episodes =
    show === '' || season === '' ? [] : episodeOptions(show, season);
  const complete = show !== '' && season !== '' && episode !== '';

  function changeShow(value: string) {
    setShow(value);
    setSeason('');
    setEpisode('');
    setOutcome(null);
    setError('');
  }

  function changeSeason(value: string) {
    setSeason(value);
    setEpisode('');
    setOutcome(null);
    setError('');
  }

  function changeEpisode(value: string) {
    setEpisode(value);
    setOutcome(null);
    setError('');
  }

  async function submitGuess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!complete || guessing) return;

    const guess: GuessInput = {
      clipId,
      show,
      season: Number(season),
      episode: Number(episode),
      // Unused by the backend; kept in the shared payload shape.
      position: 0,
    };

    setGuessing(true);
    setError('');
    setOutcome(null);

    try {
      const res = await fetch(`${BackendUrl}/api/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(guess),
        cache: 'no-store',
      });
      if (!res.ok) {
        setError(`Error ${res.status}: ${await res.text()}`);
        return;
      }

      setOutcome((await res.json()) as GuessOutcome);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not submit guess');
    } finally {
      setGuessing(false);
    }
  }

  async function revealAnswer() {
    if (revealing) return;

    setRevealing(true);
    setError('');

    try {
      const res = await fetch(
        `${BackendUrl}/api/clip/${encodeURIComponent(clipId)}/answer`,
        { cache: 'no-store' },
      );
      if (!res.ok) {
        setError(`Error ${res.status}: ${await res.text()}`);
        return;
      }

      setRevealed((await res.json()) as AnswerReveal);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not reveal answer');
    } finally {
      setRevealing(false);
    }
  }

  return (
    <form onSubmit={submitGuess}>
      <h2>Guess the episode</h2>

      <label>
        Show
        <select
          value={show}
          onChange={(e) => changeShow(e.target.value)}
          disabled={guessing}
        >
          <option value="">Select show</option>
          {SHOWS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label>
        Season
        <select
          value={season}
          onChange={(e) => changeSeason(e.target.value)}
          disabled={guessing || show === ''}
        >
          <option value="">Select season</option>
          {seasons.map((value) => (
            <option key={value} value={String(value)}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label>
        Episode
        <select
          value={episode}
          onChange={(e) => changeEpisode(e.target.value)}
          disabled={guessing || show === '' || season === ''}
        >
          <option value="">Select episode</option>
          {episodes.map((value) => (
            <option key={value} value={String(value)}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" disabled={!complete || guessing}>
        {guessing ? 'Checking…' : 'Guess'}
      </button>

      {!revealed && (
        <button
          type="button"
          onClick={revealAnswer}
          disabled={revealing || guessing}
        >
          {revealing ? 'Revealing…' : 'Reveal answer'}
        </button>
      )}

      {outcome && (
        <p role="status">{outcome.correct ? 'Correct!' : 'Wrong.'}</p>
      )}
      {revealed && (
        <p role="status">
          Answer: {revealed.show} — Season {revealed.season}, Episode{' '}
          {revealed.episode}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
