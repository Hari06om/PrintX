import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Field } from './Field.jsx';
import { inputClass } from './styles.js';

export function PasswordInput({ label, help, error, ...props }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field label={label} help={help} error={error}>
      {(field) => (
        <div className="relative">
          <input
            {...field}
            {...props}
            type={shown ? 'text' : 'password'}
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-control text-on-input/70 hover:text-on-input"
          >
            <Icon className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </Field>
  );
}
