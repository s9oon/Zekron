import type { GuessOutcome } from "@/lib/clip";
import { EPISODES, SEASONS } from "@/lib/options";
import { SelectField } from "./SelectField";

export type GuessPanelProps = {
  clipId: string | null;
  season: string;
  episode: string;
  onSeasonChange: (value: string) => void;
  onEpisodeChange: (value: string) => void;
  onSubmit: () => void;
  guessing: boolean;
  result: GuessOutcome | null;
};

export function GuessPanel({
  clipId,
  season,
  episode,
  onSeasonChange,
  onEpisodeChange,
  onSubmit,
  guessing,
  result,
}: GuessPanelProps) {
  const answered = result !== null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/15">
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

        <button
          type="button"
          onClick={onSubmit}
          disabled={!clipId || !season || !episode || guessing || answered}
          className="rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {guessing ? "Checking…" : "Submit guess"}
        </button>
      </div>

      {result &&
        (result.ok ? (
          <p
            className={`text-sm font-medium ${
              result.correct
                ? "text-green-600 dark:text-green-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {result.correct ? "Correct — " : "Not quite — "}
            it was S{result.answer.season}E{result.answer.episode}
          </p>
        ) : (
          <p className="text-sm text-red-600 dark:text-red-400">
            {result.message}
          </p>
        ))}
    </section>
  );
}
