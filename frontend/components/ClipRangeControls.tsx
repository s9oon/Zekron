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
  onExtend: () => void;
  loading: boolean;
  extending: boolean;
  hasClip: boolean;
  clipSeconds: number;
  canExtend: boolean;
};

export function ClipRangeControls({
  season,
  episode,
  seconds,
  onSeasonChange,
  onEpisodeChange,
  onSecondsChange,
  onLoad,
  onExtend,
  loading,
  extending,
  hasClip,
  clipSeconds,
  canExtend,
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

      <button
        type="button"
        onClick={onExtend}
        disabled={!canExtend || extending}
        className="rounded border border-cream/40 px-4 py-2 text-sm font-medium text-cream hover:bg-moss disabled:opacity-40"
      >
        {extending ? "Extending…" : `Extend +${seconds}s`}
      </button>

      {hasClip && (
        <span className="text-xs text-cream/60">{clipSeconds}s / 60s</span>
      )}
    </section>
  );
}
