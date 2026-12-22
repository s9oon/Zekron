/**
 * Picks a random episode number between 1 and 12 (inclusive).
 * S1 and S2 both have 12 episodes.
 */
export function pickRandomEpisode(): number {
  return Math.floor(Math.random() * 12) + 1;
}
