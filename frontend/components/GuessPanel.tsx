import type { GuessOutcome } from "@/lib/clip";
import { formatDistance, formatTime } from "@/lib/format";
import { EPISODES, SEASONS } from "@/lib/options";
import { SelectField } from "./SelectField";

export type GuessPanelProps = {
  clipId: string | null;
  duration: number;
  season: string;
  episode: string;
  position: number;
  onSeasonChange: (value: string) => void;
  onEpisodeChange: (value: string) => void;
  onPositionChange: (value: number) => void;
  onSubmit: () => void;
  guessing: boolean;
  result: GuessOutcome | null;
};

export function GuessPanel({
  clipId,
  duration,
  season,
  episode,
  position,
  onSeasonChange,
  onEpisodeChange,
  onPositionChange,
  onSubmit,
  guessing,
  result,
}: GuessPanelProps) {
  const answered = result !== null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-cream/20 bg-moss/30 p-4">
      <h2 className="text-sm font-semibold">Guess the Episode</h2>

      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label="Season"
          value={season}
          onChange={onSeasonChange}
          options={SEASONS}
          placeholder="Select"
          placeholderDisabled
          disabled={!clipId || answered}
        />
        <SelectField
          label="Episode"
          value={episode}
          onChange={onEpisodeChange}
          options={EPISODES}
          placeholder="Select"
          placeholderDisabled
          disabled={!clipId || answered}
        />
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Timestamp: {formatTime(position)}
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(duration))}
          step={1}
          value={position}
          onChange={(event) => onPositionChange(Number(event.target.value))}
          disabled={!clipId || answered}
          className="w-full accent-cream disabled:opacity-50"
        />
      </label>

      <button
        type="button"
        onClick={onSubmit}
        disabled={!clipId || !season || !episode || guessing || answered}
        className="self-start rounded bg-crimson px-4 py-2 text-sm font-medium text-cream hover:bg-oxblood disabled:opacity-50"
      >
        {guessing ? "Checking…" : "Submit guess"}
      </button>

      {result &&
        (result.ok ? (
          <div className="flex flex-col gap-1">
            <p>
              <span
                className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${
                  result.points >= result.maxPoints * 0.6
                    ? "bg-moss text-cream"
                    : "bg-oxblood text-cream"
                }`}
              >
                Score: {result.points} / {result.maxPoints}
              </span>
            </p>
            <p className="text-sm text-cream/70">
              {result.correctEpisode ? "Episode correct" : "Wrong episode"}
              {" · "}
              {formatDistance(result.distanceSeconds)}
              {" · it was S"}
              {result.answer.season}E{result.answer.episode} at{" "}
              {formatTime(result.answer.position)}
            </p>
          </div>
        ) : (
          <p className="text-sm text-cream">{result.message}</p>
        ))}
    </section>
  );
}
