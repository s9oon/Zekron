/**
 * Client-side helpers for the backend API.
 */

export type ClipFilter = {
  season?: number;
  episode?: number;
  seconds?: number;
};

export type GuessInput = {
  clipId: string;
  season: number;
  episode: number;
  position: number;
};

export type GuessOutcome =
  | {
      ok: true;
      points: number;
      maxPoints: number;
      distanceSeconds: number;
      insideClip: boolean;
      correctEpisode: boolean;
      answer: {
        season: number;
        episode: number;
        position: number;
        duration: number;
      };
    }
  | { ok: false; message: string };

const BACKEND_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

/** Builds `/api/clip/random` with optional season/episode/seconds params. */
export function clipUrl(filter: ClipFilter = {}): string {
  const params = new URLSearchParams();

  if (filter.season !== undefined) params.set("season", String(filter.season));
  if (filter.episode !== undefined) params.set("episode", String(filter.episode));
  if (filter.seconds !== undefined) params.set("seconds", String(filter.seconds));

  const query = params.toString();
  return `${BACKEND_URL}/api/clip/random${query ? `?${query}` : ""}`;
}

/** Fetches a random clip. Throws on network errors; caller checks res.ok. */
export async function fetchRandomClip(filter: ClipFilter = {}): Promise<Response> {
  return fetch(clipUrl(filter), { cache: "no-store" });
}

/** Re-cuts the same clip at a longer length (seconds additional). */
export async function extendClip(
  clipId: string,
  seconds: number,
): Promise<Response> {
  return fetch(
    `${BACKEND_URL}/api/clip/${clipId}/extend?seconds=${seconds}`,
    { cache: "no-store" },
  );
}

/** Submits a guess and returns the score, or a user-facing error message. */
export async function submitGuess(input: GuessInput): Promise<GuessOutcome> {
  let res: Response;

  try {
    res = await fetch(`${BACKEND_URL}/api/guess`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });
  } catch {
    return { ok: false, message: "Could not reach the backend." };
  }

  const body = (await res.json().catch(() => null)) as
    | {
        points?: number;
        maxPoints?: number;
        distanceSeconds?: number;
        insideClip?: boolean;
        correctEpisode?: boolean;
        answer?: {
          season: number;
          episode: number;
          position: number;
          duration: number;
        };
        error?: { message?: string };
      }
    | null;

  if (
    !res.ok ||
    !body ||
    typeof body.points !== "number" ||
    typeof body.maxPoints !== "number" ||
    typeof body.distanceSeconds !== "number" ||
    typeof body.insideClip !== "boolean" ||
    typeof body.correctEpisode !== "boolean" ||
    body.answer === undefined
  ) {
    return {
      ok: false,
      message: body?.error?.message ?? `Backend returned ${res.status}`,
    };
  }

  return {
    ok: true,
    points: body.points,
    maxPoints: body.maxPoints,
    distanceSeconds: body.distanceSeconds,
    insideClip: body.insideClip,
    correctEpisode: body.correctEpisode,
    answer: body.answer,
  };
}
