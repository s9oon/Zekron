"use client";

import { useEffect, useRef, useState } from "react";
import { ClipPlayer } from "@/components/ClipPlayer";
import { ClipRangeControls } from "@/components/ClipRangeControls";
import { GuessPanel } from "@/components/GuessPanel";
import { fetchRandomClip, submitGuess, type GuessOutcome } from "@/lib/clip";

export default function Home() {
  const [season, setSeason] = useState("");
  const [episode, setEpisode] = useState("");
  const [seconds, setSeconds] = useState("5");
  const [guessSeason, setGuessSeason] = useState("");
  const [guessEpisode, setGuessEpisode] = useState("");
  const [guessPosition, setGuessPosition] = useState(0);
  const [duration, setDuration] = useState(0);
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

    setGuess(outcome);
    setGuessing(false);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-baseline gap-2">
        <h1 className="text-2xl font-semibold">Guess the Episode</h1>
        <p className="text-sm opacity-70">Pick the Timeframe</p>
      </header>

      <ClipRangeControls
        season={season}
        episode={episode}
        seconds={seconds}
        onSeasonChange={setSeason}
        onEpisodeChange={setEpisode}
        onSecondsChange={setSeconds}
        onLoad={loadClip}
        loading={loading}
        hasClip={clipUrl !== null}
      />

      {error && (
        <p className="rounded border border-crimson bg-crimson/20 px-3 py-2 text-sm text-cream">
          {error}
        </p>
      )}

      <ClipPlayer
        clipUrl={clipUrl}
        clipId={clipId}
        duration={duration}
        loading={loading}
      />

        {clipId && (
          <p className="text-xs opacity-50">
            clip {clipId.slice(0, 8)}
            {duration > 0 ? ` · episode length ${formatTime(duration)}` : ""}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-cream/20 bg-moss/30 p-4">
        <h2 className="text-sm font-semibold">Guess the Episode</h2>

        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Season
            <select
              value={guessSeason}
              onChange={(event) => setGuessSeason(event.target.value)}
              disabled={!clipId || guess !== null}
              className="rounded border border-cream/30 bg-moss/50 px-3 py-2 text-sm disabled:opacity-50"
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
              className="rounded border border-cream/30 bg-moss/50 px-3 py-2 text-sm disabled:opacity-50"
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
          className="self-start rounded bg-crimson px-4 py-2 text-sm font-medium text-cream hover:bg-oxblood disabled:opacity-50"
        >
          {guessing ? "Checking…" : "Submit guess"}
        </button>

        {guess &&
          (guess.ok ? (
            <div className="flex flex-col gap-1">
              <p>
                <span
                  className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${
                    guess.points >= guess.maxPoints * 0.6
                      ? "bg-moss text-cream"
                      : "bg-oxblood text-cream"
                  }`}
                >
                  Score: {guess.points} / {guess.maxPoints}
                </span>
              </p>
              <p className="text-sm text-cream/70">
                {guess.correctEpisode ? "Episode correct" : "Wrong episode"}
                {" · "}
                {formatDistance(guess.distanceSeconds)}
                {" · it was S"}
                {guess.answer.season}E{guess.answer.episode} at{" "}
                {formatTime(guess.answer.position)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-cream">
              {guess.message}
            </p>
          ))}
      </section>
    </main>
  );
}
