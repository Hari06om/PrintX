import { useId } from 'react';

/** A small set of choices, built from real radio buttons so arrow keys work. */
export function Segmented({ label, value, onChange, options }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-ink">{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-control border border-field bg-surface p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] px-3 text-center font-semibold text-body has-checked:bg-brand has-checked:text-white has-disabled:cursor-not-allowed has-disabled:text-muted has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-link"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
