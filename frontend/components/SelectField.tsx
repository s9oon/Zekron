export type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (string | number)[];
  formatOption?: (value: string | number) => string;
  /** Rendered as the empty option. Omit for selects with no empty state. */
  placeholder?: string;
  /** Keep the placeholder visible but unselectable (e.g. "Select"). */
  placeholderDisabled?: boolean;
  disabled?: boolean;
};

export function SelectField({
  label,
  value,
  onChange,
  options,
  formatOption,
  placeholder,
  placeholderDisabled = false,
  disabled = false,
}: SelectFieldProps) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="rounded border border-black/20 bg-transparent px-3 py-2 text-sm disabled:opacity-50 dark:border-white/25"
      >
        {placeholder !== undefined && (
          <option value="" disabled={placeholderDisabled}>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option} value={option}>
            {formatOption ? formatOption(option) : option}
          </option>
        ))}
      </select>
    </label>
  );
}
