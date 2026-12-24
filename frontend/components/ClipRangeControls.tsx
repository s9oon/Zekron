import { DURATIONS, EPISODES, SEASONS } from "@/lib/options";
import { SelectField } from "./SelectField";

export type ClipRangeControlsProps = {
  season: string;
  episode: string;
  seconds: string;
  onSeasonChange: (value: string) => void;
  onEpisodeChange: (value: string) => void;
  onSecondsChange: (value: string) => void;
  onLoad: () => void;
  loading: boolean;
  hasClip: boolean;
};

export function ClipRangeControls({
  season,
  episode,
  seconds,
  onSeasonChange,
  onEpisodeChange,
  onSecondsChange,
  onLoad,
  loading,
  hasClip,
}: ClipRangeControlsProps) {
  return (
    <section className="flex flex-wrap items-end gap-4">
      <SelectField
        label="Season"
        value={season}
        onChange={onSeasonChange}
        options={SEASONS}
        placeholder="Any"
      />
      <SelectField
        label="Episode"
        value={episode}
        onChange={onEpisodeChange}
        options={EPISODES}
        placeholder="Any"
      />
      <SelectField
        label="Duration"
        value={seconds}
        onChange={onSecondsChange}
        options={DURATIONS}
        formatOption={(value) => `${value}s`}
      />

      <button
        type="button"
        onClick={onLoad}
        disabled={loading}
        className="rounded bg-crimson px-4 py-2 text-sm font-medium text-cream hover:bg-oxblood disabled:opacity-50"
      >
        {loading ? "Loading…" : hasClip ? "Next clip" : "Get clip"}
      </button>
    </section>
  );
}
