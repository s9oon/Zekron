"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ClipPlayer } from "@/components/ClipPlayer";
import { ClipRangeControls } from "@/components/ClipRangeControls";
import { GuessPanel } from "@/components/GuessPanel";
import { JollyToggle } from "@/components/JollyToggle";
import { fetchRandomClip, extendClip, submitGuess, type GuessOutcome } from "@/lib/clip";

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
  const [extending, setExtending] = useState(false);
  const [clipSeconds, setClipSeconds] = useState(0);
  const [jolly, setJolly] = useState(true);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem("jolly");
    if (stored !== null) setJolly(stored === "true");
  }, []);

  function setJollyPreference(enabled: boolean) {
    setJolly(enabled);
    window.localStorage.setItem("jolly", String(enabled));
  }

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
    setClipSeconds(0);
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

      const clipLength = Number(res.headers.get("X-Clip-Seconds"));
      if (Number.isFinite(clipLength) && clipLength > 0) {
        setClipSeconds(clipLength);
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

  async function extendCurrentClip() {
    if (!clipId || extending) return;

    const extra = Number(seconds);
    if (!Number.isFinite(extra) || extra < 1) return;

    setExtending(true);
    setError(null);

    try {
      const res = await extendClip(clipId, extra);

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(body?.error?.message ?? `Backend returned ${res.status}`);
        return;
      }

      const newSeconds = Number(res.headers.get("X-Clip-Seconds"));
      const newDuration = Number(res.headers.get("X-Clip-Duration"));

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      setClipUrl(url);

      if (Number.isFinite(newSeconds) && newSeconds > 0) {
        setClipSeconds(newSeconds);
      }
      if (Number.isFinite(newDuration) && newDuration > 0) {
        setDuration(newDuration);
      }

      setGuess(null);
      setGuessing(false);
    } catch {
      setError("Could not extend the clip");
    } finally {
      setExtending(false);
    }
  }

  return (
    <main className="relative mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-6 py-10">
      {jolly && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-24 hidden w-24 bg-[url('/tensil-vertical.png')] bg-repeat-y bg-center bg-[length:100%_auto] xl:block"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -right-24 hidden w-24 bg-[url('/tensil-vertical.png')] bg-repeat-y bg-center bg-[length:100%_auto] xl:block"
          />

          <div
            aria-hidden
            className="pointer-events-none absolute -left-96 bottom-6 hidden w-72 select-none xl:block 2xl:-left-[30rem] 2xl:w-96"
          >
            <Image
              src="/christmas_tree-side.png"
              alt=""
              width={477}
              height={339}
              className="h-auto w-full"
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute -right-96 bottom-6 hidden w-72 select-none xl:block 2xl:-right-[30rem] 2xl:w-96"
          >
            <Image
              src="/christmas_tree-side.png"
              alt=""
              width={477}
              height={339}
              className="h-auto w-full -scale-x-100"
            />
            <Image
              src="/pointer-annotation.png"
              alt=""
              width={630}
              height={467}
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 w-[210%] max-w-none -translate-x-[71.6%] -translate-y-[63%] select-none"
            />
          </div>
        </>
      )}

      <header className="flex flex-wrap items-baseline gap-2">
        <h1 className="text-2xl font-semibold">Guess the Episode</h1>
        <p className="text-sm opacity-70">Pick the Timeframe</p>
        <JollyToggle enabled={jolly} onChange={setJollyPreference} />
      </header>

      <ClipRangeControls
        season={season}
        episode={episode}
        seconds={seconds}
        onSeasonChange={setSeason}
        onEpisodeChange={setEpisode}
        onSecondsChange={setSeconds}
        onLoad={loadClip}
        onExtend={extendCurrentClip}
        loading={loading}
        extending={extending}
        hasClip={clipUrl !== null}
        clipSeconds={clipSeconds}
        canExtend={
          clipId !== null &&
          guess === null &&
          !extending &&
          clipSeconds > 0 &&
          clipSeconds < 60
        }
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
        jolly={jolly}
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
