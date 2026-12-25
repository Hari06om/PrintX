import { Minus, Plus } from 'lucide-react';
import { Field } from '../ui/Field.jsx';

const step =
  'grid w-12 shrink-0 place-items-center rounded-control text-on-input hover:bg-brand-soft hover:text-ink disabled:opacity-40';

export function CopiesStepper({ value, onChange, onBlur, inputRef, error }) {
  const number = Number(value);
  const set = (n) => onChange(String(Math.min(50, Math.max(1, n || 1))));
  return (
    <Field label="Copies" error={error}>
      {(field) => (
        <div className="flex min-h-12.5 rounded-control bg-input p-0.5">
          <button
            type="button"
            className={step}
            aria-label="One copy fewer"
            disabled={number <= 1}
            onClick={() => set(number - 1)}
          >
            <Minus className="size-5" aria-hidden="true" />
          </button>
          <input
            {...field}
            ref={inputRef}
            inputMode="numeric"
            autoComplete="off"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            className="w-full min-w-0 rounded-control bg-transparent text-center text-base font-medium text-on-input tabular-nums"
          />
          <button
            type="button"
            className={step}
            aria-label="One copy more"
            disabled={number >= 50}
            onClick={() => set(number + 1)}
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </Field>
  );
}
