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
    <main className="relative mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -left-14 hidden w-12 bg-[url('/tensil-vertical.png')] bg-repeat-y bg-center bg-[length:100%_auto] opacity-90 xl:block"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -right-14 hidden w-12 bg-[url('/tensil-vertical.png')] bg-repeat-y bg-center bg-[length:100%_auto] opacity-90 xl:block"
      />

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

      <GuessPanel
        clipId={clipId}
        duration={duration}
        season={guessSeason}
        episode={guessEpisode}
        position={guessPosition}
        onSeasonChange={setGuessSeason}
        onEpisodeChange={setGuessEpisode}
        onPositionChange={setGuessPosition}
        onSubmit={handleGuess}
        guessing={guessing}
        result={guess}
      />
    </main>
  );
}
