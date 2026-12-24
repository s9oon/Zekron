export type JollyToggleProps = {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
};

export function JollyToggle({ enabled, onChange }: JollyToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className="ml-auto flex items-center gap-2 rounded-full border border-cream/30 bg-moss/50 px-3 py-1.5 text-sm text-cream transition-colors hover:bg-moss"
    >
      <span>Jolly</span>
      <span
        className={`flex h-4 w-8 items-center rounded-full p-0.5 transition-colors ${
          enabled ? "bg-crimson" : "bg-oxblood/70"
        }`}
      >
        <span
          className={`block h-3 w-3 rounded-full bg-cream transition-transform ${
            enabled ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
      <span className="text-xs opacity-70">{enabled ? "On" : "Off"}</span>
    </button>
  );
}
