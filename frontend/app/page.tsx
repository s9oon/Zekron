"use client";

import { useEffect, useRef, useState } from "react";
import { fetchRandomClip, submitGuess, type GuessOutcome } from "@/lib/clip";

const SEASONS = [1, 2];
const EPISODES = Array.from({ length: 12 }, (_, index) => index + 1);
const DURATIONS = [3, 5, 10, 15, 20, 30, 45, 60];

function formatTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatDistance(seconds: number): string {
  if (seconds === 0) return "inside the clip";
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s off` : `${seconds}s off`;
}

export default function Home() {
  const [season, setSeason] = useState("");
  const [episode, setEpisode] = useState("");
  const [seconds, setSeconds] = useState("5");
  const [guessSeason, setGuessSeason] = useState("");
  const [guessEpisode, setGuessEpisode] = useState("");
  const [guessPosition, setGuessPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [guess, setGuess] = useState<GuessOutcome | null>(null);
  const [guessing, setGuessing] = useState(false);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [clipId, setClipId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  async function loadClip() {
    setLoading(true);
    setError(null);
    setClipUrl(null);
    setClipId(null);
    setDuration(0);
    setGuess(null);
    setGuessing(false);
    setGuessSeason("");
    setGuessEpisode("");
    setGuessPosition(0);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    try {
      const res = await fetchRandomClip({
        season: season ? Number(season) : undefined,
        episode: episode ? Number(episode) : undefined,
        seconds: Number(seconds),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(body?.error?.message ?? `Backend returned ${res.status}`);
        return;
      }

      const clipDuration = Number(res.headers.get("X-Clip-Duration"));
      if (Number.isFinite(clipDuration) && clipDuration > 0) {
        setDuration(clipDuration);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setClipUrl(url);
      setClipId(res.headers.get("X-Clip-Id"));
    } catch {
      setError("Could not reach the backend");
    } finally {
      setLoading(false);
    }
  }

  async function handleGuess() {
    if (!clipId || !guessSeason || !guessEpisode || guessing || guess) return;

    setGuessing(true);
    const outcome = await submitGuess({
      clipId,
      season: Number(guessSeason),
      episode: Number(guessEpisode),
      position: guessPosition,
    });

    if (outcome.ok) {
      setTotalPoints((previous) => previous + outcome.points);
    }

    setGuess(outcome);
    setGuessing(false);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-baseline gap-2">
        <h1 className="text-2xl font-semibold">Guess the Episode</h1>
        <p className="text-sm opacity-70">Pick the Timeframe</p>
        <span className="ml-auto text-sm font-medium">
          Total: {totalPoints} pts
        </span>
      </header>

      <section className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Season
          <select
            value={season}
            onChange={(event) => setSeason(event.target.value)}
            className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm dark:border-white/25"
          >
            <option value="">Any</option>
            {SEASONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Episode
          <select
            value={episode}
            onChange={(event) => setEpisode(event.target.value)}
            className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm dark:border-white/25"
          >
            <option value="">Any</option>
            {EPISODES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Duration
          <select
            value={seconds}
            onChange={(event) => setSeconds(event.target.value)}
            className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm dark:border-white/25"
          >
            {DURATIONS.map((value) => (
              <option key={value} value={value}>
                {value}s
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={loadClip}
          disabled={loading}
          className="rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {loading ? "Loading…" : clipUrl ? "Next clip" : "Get clip"}
        </button>
      </section>

      {error && (
        <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <section className="flex flex-col gap-2">
        {clipUrl ? (
          <video
            key={clipUrl}
            src={clipUrl}
            controls
            autoPlay
            loop
            className="w-full rounded-lg bg-black"
          />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-black/20 text-sm opacity-60 dark:border-white/25">
            {loading ? "Cutting a clip…" : "No clip yet"}
          </div>
        )}

        {clipId && (
          <p className="text-xs opacity-50">
            clip {clipId.slice(0, 8)}
            {duration > 0 ? ` · episode length ${formatTime(duration)}` : ""}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/15">
        <h2 className="text-sm font-semibold">Guess the Episode</h2>

        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Season
            <select
              value={guessSeason}
              onChange={(event) => setGuessSeason(event.target.value)}
              disabled={!clipId || guess !== null}
              className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm disabled:opacity-50 dark:border-white/25"
            >
              <option value="" disabled>
                Select
              </option>
              {SEASONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            Episode
            <select
              value={guessEpisode}
              onChange={(event) => setGuessEpisode(event.target.value)}
              disabled={!clipId || guess !== null}
              className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm disabled:opacity-50 dark:border-white/25"
            >
              <option value="" disabled>
                Select
              </option>
              {EPISODES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleGuess}
            disabled={
              !clipId || !guessSeason || !guessEpisode || guessing || guess !== null
            }
            className="rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {guessing ? "Checking…" : "Submit guess"}
          </button>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          Timestamp: {formatTime(guessPosition)}
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            step={1}
            value={guessPosition}
            onChange={(event) => setGuessPosition(Number(event.target.value))}
            disabled={!clipId || guess !== null}
            className="w-full accent-foreground disabled:opacity-50"
          />
        </label>

        <button
          type="button"
          onClick={handleGuess}
          disabled={
            !clipId || !guessSeason || !guessEpisode || guessing || guess !== null
          }
          className="self-start rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {guessing ? "Checking…" : "Submit guess"}
        </button>

        {guess &&
          (guess.ok ? (
            <div className="flex flex-col gap-1">
              <p
                className={`text-sm font-medium ${
                  guess.points >= guess.maxPoints * 0.6
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                +{guess.points} / {guess.maxPoints} points
              </p>
              <p className="text-sm opacity-70">
                {guess.correctEpisode ? "Episode correct" : "Wrong episode"}
                {" · "}
                {formatDistance(guess.distanceSeconds)}
                {" · it was S"}
                {guess.answer.season}E{guess.answer.episode} at{" "}
                {formatTime(guess.answer.position)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-red-600 dark:text-red-400">
              {guess.message}
            </p>
          ))}
      </section>
    </main>
  );
}
