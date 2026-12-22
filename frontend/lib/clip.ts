/**
 * Client-side helper for the clip endpoint.
 *
 * The backend route (`GET /api/clip/random`) does not exist yet, so nothing
 * imports this module for now — it just sits here until the route lands.
 */

export type ClipFilter = {
  season?: number;
  episode?: number;
  seconds?: number;
};

const BACKEND_URL = "http://localhost:3000";

/** Builds `/api/clip/random` with optional season/episode query params. */
export function clipUrl(filter: ClipFilter = {}): string {
  const params = new URLSearchParams();

  if (filter.season !== undefined) params.set("season", String(filter.season));
  if (filter.episode !== undefined) params.set("episode", String(filter.episode));
  if (filter.seconds !== undefined) params.set("seconds", String(filter.seconds));

  const query = params.toString();
  return `${BACKEND_URL}/api/clip/random${query ? `?${query}` : ""}`;
}

/** Fetches a random 5s clip. Throws on network errors; caller checks res.ok. */
export async function fetchRandomClip(filter: ClipFilter = {}): Promise<Response> {
  return fetch(clipUrl(filter), { cache: "no-store" });
}
